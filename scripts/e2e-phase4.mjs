/**
 * Phase 4 端到端回归（子阶段 ① 基础设施）
 *
 * 用法：node scripts/e2e-phase4.mjs [baseUrl]
 * 默认 baseUrl = http://127.0.0.1:5175（Vite dev；需先 pnpm build 以启用生产预览阶段）
 *
 * 覆盖：
 *   A. 生产预览（dist，自起 vite preview 4182，无后端）：
 *        首屏 JS 传输总量 < 1 MB、首屏仅入口 + vendor-react（无 codemirror/katex/hljs/sqljs/echarts）、
 *        目录仅 1 次请求；首页 3 条主线 TrackRail，点击站点跳 /course/<id>；
 *        /cheatsheets 6 张 .cheat-card 且列表页不加载 Markdown/katex；打开第一张 → .cheat-body .katex > 0 且 pre > 0，
 *        此时才加载 vendor-katex（与 Markdown / vendor-hljs）；/cheatsheets/not-exist 显示未找到；
 *        回首页 Alt+P 打开自由演练场（role=dialog / aria-modal），打开后才加载 vendor-codemirror（尚未加载 sqljs），
 *        Esc 关闭；SQL 页签运行 SELECT 1 AS a → 表格显示 1（此时才加载 vendor-sqljs）；
 *        Python 页签运行 print(1+1) → 输出 2（Pyodide 冷启动放宽至 120s）
 *   B. 离线开发服务器（无后端，builtin 兜底）：
 *        /course/python 显示角色徽章（主线）/ 对标徽章 / 等价跳过面板；
 *        /learning-map/ai 有 .map-tracks + 1 条 TrackRail 且 .map-station 保持 10 个；/learning-map/quant 无 .map-tracks；
 *        练习页 /practice/python/python-1?exercise=py-1-e1：.hint-ladder 存在、L2/L3 初始禁用、L1→L2→L3 依次解锁、
 *        L3 含 <pre> 参考答案；答错 A → .feedback.no +「🎯 强化这个知识点」→ /weak-practice?lesson=py-l-1-1、
 *        「查看答案」仍可用 → .answer-peek →「再试一次」后反馈与答案区复位；
 *        注入 knowledge-order:state:v2（py-1-e1 错题）→ /weak-points 出现 .weak-row（lesson:py-l-1-1）且不加载课程 JSON →
 *        点「一键强化练」→ /weak-practice?lesson=py-l-1-1 → 按需加载队列涉及课程的 JSON 后 .ex-runner 渲染（首题为原错题 py-1-e1）；
 *        侧栏存在 a[href="/cheatsheets"] 与 a[href="/weak-points"]；
 *        375px 下 /、/weak-points、/cheatsheets、/learning-map/ai 无横向溢出，演练场抽屉宽度 = 视口宽，
 *        速查卡详情无横向溢出且公式无渲染错误；全程无 pageerror
 */
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] || 'http://127.0.0.1:5175';
const API = 'http://127.0.0.1:3001/api';
const PREVIEW_PORT = 4182;
const PREVIEW_BASE = `http://127.0.0.1:${PREVIEW_PORT}`;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const STATE_KEY = 'knowledge-order:state:v2';

const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

const errors = [];
const watchErrors = (page, tag) => page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const poll = async (fn, timeout = 8000, interval = 150) => {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return last;
    } catch {
      /* retry */
    }
    await sleep(interval);
  }
  return last;
};

async function backendReachable() {
  try {
    const res = await fetch(`${API}/health`, { signal: AbortSignal.timeout(800) });
    return res.ok;
  } catch {
    return false;
  }
}

let preview = null;
async function startPreview() {
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  let log = '';
  preview = spawn(process.execPath, [viteBin, 'preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  preview.stdout.on('data', (d) => (log += String(d)));
  preview.stderr.on('data', (d) => (log += String(d)));
  const ok = await poll(async () => {
    const res = await fetch(`${PREVIEW_BASE}/`, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  }, 15000, 250);
  if (!ok) throw new Error(`vite preview 未能启动：\n${log}`);
}
async function stopPreview() {
  if (!preview) return;
  const p = preview;
  preview = null;
  p.kill();
  await new Promise((res) => {
    const t = setTimeout(res, 2500);
    p.once('exit', () => {
      clearTimeout(t);
      res();
    });
  });
}

/** 注入一条 py-1-e1 的错题记录（仅当存储为空时），用于薄弱点诊断与强化练 */
const seedWrongExercise = () => {
  try {
    if (localStorage.getItem('knowledge-order:state:v2')) return;
    const now = Date.now();
    localStorage.setItem(
      'knowledge-order:state:v2',
      JSON.stringify({
        version: 2,
        mastery: {
          'py-1-e1': {
            exerciseId: 'py-1-e1',
            courseId: 'python',
            chapterId: 'python-1',
            attemptCount: 1,
            correctCount: 0,
            consecutiveCorrect: 0,
            lastCorrect: false,
            lastAttemptAt: now,
            everWrong: true,
            bookmarked: false,
            reviewStage: 0,
            nextReviewAt: now,
            reviewCount: 0,
          },
        },
        daily: {},
        lessons: {},
        notes: {},
        knowledge: {},
        streakDays: 0,
        longestStreak: 0,
      }),
    );
  } catch {
    /* ignore */
  }
};

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

try {
  /* ═══════════════════════════════════════════════════════════════
     A. 生产预览：首屏预算 + 主线/速查卡/演练场按需懒加载
     ═══════════════════════════════════════════════════════════════ */
  if (existsSync(join(root, 'dist', 'index.html'))) {
    try {
      await startPreview();
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      watchErrors(page, 'preview');
      const records = [];
      const bodyPromises = [];
      page.on('response', (r) => {
        const url = r.url();
        const rec = {
          url,
          status: r.status(),
          type: r.request().resourceType(),
          contentType: r.headers()['content-type'] ?? '',
          bytes: 0,
        };
        rec.isJsonOk = rec.status === 200 && rec.contentType.includes('json');
        records.push(rec);
        if (rec.type === 'script' && url.startsWith(PREVIEW_BASE)) {
          bodyPromises.push(
            r
              .body()
              .then((buf) => {
                rec.bytes = buf.length;
              })
              .catch(() => {
                rec.bytes = Number(r.headers()['content-length'] ?? 0) || 0;
              }),
          );
        }
      });
      const pathsSince = (idx) => records.slice(idx).map((r) => r.url.replace(PREVIEW_BASE, ''));

      await page.goto(`${PREVIEW_BASE}/`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-course-card', { timeout: 30000 });
      await page.waitForSelector('.track-rail', { timeout: 30000 });
      await page.waitForTimeout(800);
      await Promise.all(bodyPromises);

      const homeRecords = records.slice();
      const homeScripts = homeRecords.filter((r) => r.type === 'script' && r.url.startsWith(PREVIEW_BASE));
      const homeJsBytes = homeScripts.reduce((s, r) => s + r.bytes, 0);
      const homeScriptPaths = homeScripts.map((r) => r.url.replace(PREVIEW_BASE, ''));
      check(
        '预览：首屏 JS 传输总量 < 1,000,000 字节',
        homeJsBytes > 0 && homeJsBytes < 1_000_000,
        `${homeJsBytes} 字节 / ${homeScripts.length} 个脚本`,
      );
      check(
        '预览：首屏只加载入口 + vendor-react，无 echarts/codemirror/katex/hljs/sqljs',
        homeScriptPaths.some((u) => /\/assets\/index-.*\.js/.test(u)) &&
          homeScriptPaths.some((u) => /vendor-react-/.test(u)) &&
          !homeScriptPaths.some((u) => /vendor-(echarts|codemirror|katex|hljs|sqljs)/.test(u)),
        homeScriptPaths.join(', '),
      );
      const homeCatalogOk = homeRecords.filter(
        (r) => r.isJsonOk && (r.url.endsWith('/api/catalog') || r.url.endsWith('/builtin/catalog.json')),
      );
      check(
        '预览：首屏内容请求只有目录 1 次（/api/catalog 或 builtin/catalog.json）',
        homeCatalogOk.length === 1,
        homeCatalogOk.map((r) => r.url.replace(PREVIEW_BASE, '')).join(', ') || '无',
      );
      const railCount = await page.locator('.track-rail').count();
      const stepCount = await page.locator('.dash-tracks .track-step').count();
      check('预览：首页渲染 3 条主线 TrackRail', railCount === 3 && stepCount >= 20, `${railCount} 条 / ${stepCount} 站`);

      // 点击第一站 → /course/<id>
      const firstStep = page.locator('.dash-tracks .track-step').first();
      const firstHref = await firstStep.getAttribute('href');
      await firstStep.click();
      await page.waitForURL(/\/course\/[^/]+$/, { timeout: 30000 });
      await page.waitForSelector('.course-role-badge', { timeout: 30000 });
      check(
        '预览：点击主线站点 → /course/<id> 并渲染课程页角色/对标徽章',
        Boolean(firstHref) &&
          page.url().endsWith(firstHref) &&
          (await page.locator('.course-role-badge').count()) >= 1 &&
          (await page.locator('.course-uni-badge').count()) >= 1,
        page.url().replace(PREVIEW_BASE, ''),
      );

      // /cheatsheets 列表 → 打开第一张
      const idxList = records.length;
      await page.goto(`${PREVIEW_BASE}/cheatsheets`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.cheat-card', { timeout: 30000 });
      await page.waitForTimeout(400);
      check('预览：/cheatsheets 渲染 6 张 .cheat-card', (await page.locator('.cheat-card').count()) === 6);
      const listPaths = pathsSince(idxList);
      check(
        '预览：速查卡列表页不加载 vendor-katex / vendor-hljs / Markdown chunk',
        !listPaths.some((u) => /vendor-katex|vendor-hljs|\/assets\/Markdown-/.test(u)),
        listPaths.filter((u) => /vendor-|\/assets\/Markdown-/.test(u)).join(', ') || '无重依赖',
      );

      const idxDetail = records.length;
      await page.locator('.cheat-card').first().click();
      await page.waitForSelector('.cheat-body .katex', { timeout: 30000 });
      await page.waitForSelector('.cheat-body pre', { timeout: 30000 });
      await page.waitForTimeout(400);
      const detailKatex = await page.locator('.cheat-body .katex').count();
      const detailPre = await page.locator('.cheat-body pre').count();
      check(
        '预览：打开速查卡 → .cheat-body .katex > 0 且 .cheat-body pre > 0',
        detailKatex > 0 && detailPre > 0,
        `katex=${detailKatex} / pre=${detailPre}`,
      );
      const detailPaths = pathsSince(idxDetail);
      check(
        '预览：速查卡详情页按需加载 vendor-katex（与 Markdown / vendor-hljs）',
        detailPaths.some((u) => /vendor-katex-/.test(u)) &&
          detailPaths.some((u) => /\/assets\/Markdown-/.test(u) || /vendor-hljs-/.test(u)),
        detailPaths.filter((u) => /vendor-|Markdown-/.test(u)).join(', '),
      );

      // 无效 slug
      await page.goto(`${PREVIEW_BASE}/cheatsheets/not-exist`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.cheat-missing-title', { timeout: 30000 });
      check(
        '预览：/cheatsheets/not-exist 显示「未找到该速查卡」',
        (await page.locator('.cheat-missing-title').innerText()).includes('未找到该速查卡'),
      );

      // 回首页：Alt+P 打开自由演练场
      const idxDrawer = records.length;
      await page.goto(`${PREVIEW_BASE}/`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-course-card', { timeout: 30000 });
      await page.waitForTimeout(600);
      const beforeOpenPaths = pathsSince(idxDrawer);
      check(
        '预览：未打开演练场时首页不加载 vendor-codemirror / vendor-sqljs',
        !beforeOpenPaths.some((u) => /vendor-(codemirror|sqljs)/.test(u)),
        beforeOpenPaths.filter((u) => /vendor-/.test(u)).join(', ') || '无',
      );

      const idxOpen = records.length;
      await page.keyboard.press('Alt+P');
      await page.waitForSelector('.playground-drawer[role="dialog"]', { timeout: 15000 });
      await page.waitForTimeout(500);
      check(
        '预览：Alt+P 打开自由演练场抽屉（role=dialog / aria-modal=true / aria-label）',
        (await page.getAttribute('.playground-drawer', 'aria-modal')) === 'true' &&
          (await page.getAttribute('.playground-drawer', 'aria-label')) === '自由演练场',
      );
      const openPaths = pathsSince(idxOpen);
      check(
        '预览：打开抽屉后才加载 vendor-codemirror，尚未加载 vendor-sqljs',
        openPaths.some((u) => /vendor-codemirror-/.test(u)) && !openPaths.some((u) => /vendor-sqljs-/.test(u)),
        openPaths.filter((u) => /vendor-/.test(u)).join(', '),
      );

      await page.keyboard.press('Escape');
      await page.waitForSelector('.playground-drawer', { state: 'detached', timeout: 5000 });
      check('预览：Esc 关闭演练场抽屉', (await page.locator('.playground-drawer').count()) === 0);

      // 重新打开 → SQL 页签 → SELECT 1 AS a
      await page.keyboard.press('Alt+P');
      await page.waitForSelector('.playground-drawer[role="dialog"]', { timeout: 15000 });
      const idxSql = records.length;
      await page.click('[data-playground-tab="sql"]');
      await page.waitForSelector('.playground-drawer .cm-content', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.locator('.playground-drawer .cm-content').first().click();
      await page.keyboard.press('Control+A');
      await page.keyboard.type('SELECT 1 AS a', { delay: 15 });
      await page.waitForTimeout(300);
      const sqlEditorText = await page.locator('.playground-drawer .cm-content').first().innerText();
      check('预览：SQL 页签编辑器输入 SELECT 1 AS a', sqlEditorText.includes('SELECT 1 AS a'), sqlEditorText.trim().slice(0, 60));
      await page.locator('.playground-actions .btn-primary').click();
      const sqlCell = await poll(async () => {
        const txt = await page.evaluate(() => {
          const td = document.querySelector('.playground-out .data-table tbody td');
          return td ? td.textContent.trim() : '';
        });
        return txt === '1' ? '1' : null;
      }, 20000, 200);
      const sqlOutTail = sqlCell
        ? ''
        : (await page.locator('.playground-out').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120);
      check('预览：SQL 页签运行 SELECT 1 AS a → 表格显示 1', sqlCell === '1', sqlOutTail);
      const sqlPaths = pathsSince(idxSql);
      check(
        '预览：切换到 SQL 页签运行后才加载 vendor-sqljs',
        sqlPaths.some((u) => /vendor-sqljs-/.test(u)),
        `sqlJsLoaded=${sqlPaths.some((u) => /vendor-sqljs-/.test(u))}`,
      );

      // Python 页签 → print(1+1) → 输出 2
      await page.click('[data-playground-tab="python"]');
      await page.waitForSelector('.playground-drawer .cm-content', { timeout: 15000 });
      await page.waitForTimeout(400);
      await page.locator('.playground-drawer .cm-content').first().click();
      await page.keyboard.press('Control+A');
      await page.keyboard.type('print(1+1)', { delay: 15 });
      await page.waitForTimeout(300);
      await page.locator('.playground-actions .btn-primary').click();
      const pyOut = await poll(async () => {
        const info = await page.evaluate(() => {
          const out = document.querySelector('.playground-out');
          if (!out) return null;
          const err = out.querySelector('pre.console.error');
          if (err) return { err: out.innerText.replace(/\s+/g, ' ').slice(0, 200) };
          const pres = Array.from(out.querySelectorAll('pre.console:not(.value)'));
          return pres.some((p) => p.textContent.trim() === '2') ? { ok: true } : null;
        });
        if (!info) return null;
        return info.ok ? 'ok' : 'ERR: ' + info.err;
      }, 120000, 500);
      check(
        '预览：Python 页签运行 print(1+1) → 输出 2',
        pyOut === 'ok',
        pyOut === 'ok' ? '' : String(pyOut).slice(0, 160),
      );

      await ctx.close();
    } finally {
      await stopPreview();
    }
  } else {
    console.log('（跳过 A：未找到 dist/index.html，请先 pnpm build）');
  }

  /* ═══════════════════════════════════════════════════════════════
     B. 离线开发服务器：元数据展示 / 主线 / 提示阶梯 / 薄弱点 / 响应式
     ═══════════════════════════════════════════════════════════════ */
  if (await backendReachable()) {
    throw new Error('检测到 3001 端口已有后端在运行；请先停止后端再运行本脚本（B 阶段假设离线）');
  }

  /* B1. 课程页元数据徽章 + 学习地图主线 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'offline-meta');
    await page.goto(`${base}/course/python`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.course-role-badge', { timeout: 30000 });
    const roleText = await page.locator('.course-role-badge').first().innerText();
    const uniText = await page.locator('.course-uni-badge').first().innerText();
    const equivCount = await page.locator('.course-equivalent').count();
    const equivTargets = await page.locator('.course-equivalent-link').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    check(
      '离线：/course/python 显示角色徽章（主线）/ 对标徽章 / 等价跳过面板',
      roleText.includes('主线') && uniText.includes('🎓') && equivCount === 1 && equivTargets.includes('/course/python-foundations-data'),
      `${roleText.trim()} | ${uniText.trim().slice(0, 30)} | ${equivTargets.join(',')}`,
    );

    await page.goto(`${base}/learning-map/ai`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.map-station', { timeout: 30000 });
    const aiInfo = await page.evaluate(() => ({
      stations: document.querySelectorAll('.map-station').length,
      tracks: document.querySelectorAll('.map-tracks').length,
      rails: document.querySelectorAll('.map-tracks .track-rail').length,
    }));
    check(
      '离线：/learning-map/ai 有 .map-tracks + 1 条 TrackRail，.map-station 保持 10 个',
      aiInfo.tracks === 1 && aiInfo.rails === 1 && aiInfo.stations === 10,
      JSON.stringify(aiInfo),
    );

    await page.goto(`${base}/learning-map/quant`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.map-station', { timeout: 30000 });
    const quantInfo = await page.evaluate(() => ({
      stations: document.querySelectorAll('.map-station').length,
      tracks: document.querySelectorAll('.map-tracks').length,
    }));
    check(
      '离线：/learning-map/quant 无 .map-tracks（非三条主线学科），.map-station 保持 12 个',
      quantInfo.tracks === 0 && quantInfo.stations === 12,
      JSON.stringify(quantInfo),
    );
    await ctx.close();
  }

  /* B2. 三级提示阶梯 + 查看答案修复 + 再试一次 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'offline-hints');
    await page.goto(`${base}/practice/python/python-1?exercise=py-1-e1`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.ex-runner', { timeout: 30000 });
    await page.waitForSelector('.hint-ladder', { timeout: 15000 });
    check('练习页：渲染 .hint-ladder（渐进提示）', (await page.locator('.hint-ladder[role="region"]').count()) === 1);
    check(
      '练习页：L2 / L3 初始禁用',
      (await page.locator('[data-hint-btn="l2"]').isDisabled()) && (await page.locator('[data-hint-btn="l3"]').isDisabled()),
    );

    await page.click('[data-hint-btn="l1"]');
    await page.waitForSelector('.hint-level.is-l1', { timeout: 5000 });
    check(
      '练习页：点 L1 → .hint-level.is-l1 出现，L2 解锁、L3 仍禁用',
      (await page.locator('[data-hint-btn="l2"]').isEnabled()) && (await page.locator('[data-hint-btn="l3"]').isDisabled()),
    );
    await page.click('[data-hint-btn="l2"]');
    await page.waitForSelector('.hint-level.is-l2', { timeout: 5000 });
    check('练习页：点 L2 → .hint-level.is-l2 出现，L3 解锁', await page.locator('[data-hint-btn="l3"]').isEnabled());
    await page.click('[data-hint-btn="l3"]');
    await page.waitForSelector('.hint-level.is-l3', { timeout: 5000 });
    const l3Pre = await page.locator('.hint-level.is-l3 pre').first().innerText();
    check('练习页：L3 展开后含 <pre> 参考答案（B. 选项文本）', /^B\.\s/.test(l3Pre.trim()), l3Pre.trim().slice(0, 40));

    // 答错 A → 反馈 + 强化入口 + 查看答案仍可用
    await page.click('.choice[data-choice="A"]');
    await page.waitForSelector('.feedback.no', { timeout: 5000 });
    const weakLink = await page.locator('.feedback .feedback-related-lesson a.btn-primary').getAttribute('href').catch(() => null);
    check(
      '练习页：答错 → .feedback.no 且出现强化入口 /weak-practice?lesson=py-l-1-1',
      (await page.locator('.feedback.no').count()) === 1 && weakLink === '/weak-practice?lesson=py-l-1-1',
      String(weakLink),
    );
    const peekBtn = page.locator('.ex-foot button', { hasText: '查看答案' });
    check('练习页：答错后「查看答案」按钮仍可用（不再被永久锁死）', (await peekBtn.count()) === 1 && (await peekBtn.isEnabled()));
    await peekBtn.click();
    await page.waitForSelector('.answer-peek', { timeout: 5000 });
    const peekText = await page.locator('.answer-peek pre').innerText();
    check('练习页：点击查看答案 → .answer-peek 出现并显示参考答案', /^B\.\s/.test(peekText.trim()), peekText.trim().slice(0, 40));

    await page.locator('.ex-foot button', { hasText: '再试一次' }).click();
    await page.waitForTimeout(300);
    const afterRetry = await page.evaluate(() => ({
      feedback: document.querySelectorAll('.feedback').length,
      peek: document.querySelectorAll('.answer-peek').length,
      choiceDisabled: Boolean(document.querySelector('.choice[data-choice="B"]')?.disabled),
    }));
    const peekBtn2 = page.locator('.ex-foot button', { hasText: '查看答案' });
    check(
      '练习页：再试一次 → 反馈与答案区复位、选项可重新作答、查看答案恢复可用',
      afterRetry.feedback === 0 && afterRetry.peek === 0 && !afterRetry.choiceDisabled && (await peekBtn2.count()) === 1 && (await peekBtn2.isEnabled()),
      JSON.stringify(afterRetry),
    );
    await ctx.close();
  }

  /* B3. 薄弱点诊断 + 一键强化练 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(seedWrongExercise);
    const page = await ctx.newPage();
    watchErrors(page, 'offline-weak');
    const reqs = [];
    page.on('request', (r) => reqs.push(r.url()));
    await page.goto(`${base}/weak-points`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.weak-row', { timeout: 30000 });
    const weakKey = await page.locator('.weak-row').first().getAttribute('data-weak-key');
    check('薄弱点：注入 py-1-e1 错题后 /weak-points 出现 .weak-row（lesson:py-l-1-1）', weakKey === 'lesson:py-l-1-1', String(weakKey));
    const diagCourseReqs = reqs.filter((u) => /\/courses\//.test(u));
    check('薄弱点：诊断页只读目录，不加载任何课程 JSON', diagCourseReqs.length === 0, diagCourseReqs.join(', ') || '0 次');

    const idxClick = reqs.length;
    await page.locator('.weak-row .weak-practice-btn').first().click();
    await page.waitForURL(/\/weak-practice\?lesson=py-l-1-1/, { timeout: 10000 });
    await page.waitForSelector('.ex-runner', { timeout: 30000 });
    const afterClick = reqs.slice(idxClick);
    const pyCourseReqs = afterClick.filter((u) => /\/builtin\/courses\/python\.json/.test(u) || /\/api\/courses\/python(\?|$)/.test(u));
    // 队列按设计会补充「同单元 tag 相关」的未掌握题，可能涉及其他课程 → 这些课程的 JSON 也会随队列按需加载
    const builtinCourseFiles = afterClick
      .map((u) => u.match(/\/builtin\/courses\/([^/]+)\.json$/)?.[1])
      .filter(Boolean);
    const runnerInfo = await page.evaluate(() => ({
      runner: document.querySelectorAll('.ex-runner').length,
      question: document.querySelector('.ex-question')?.innerText ?? '',
      choiceA: document.querySelectorAll('.choice[data-choice="A"]').length,
    }));
    check(
      '薄弱点：点「一键强化练」→ /weak-practice?lesson=py-l-1-1 → 按需加载课程 JSON 后渲染 .ex-runner（首题为原错题 py-1-e1）',
      pyCourseReqs.length >= 1 &&
        builtinCourseFiles.includes('python') &&
        runnerInfo.runner === 1 &&
        runnerInfo.question.includes('的值是什么') &&
        runnerInfo.choiceA === 1,
      `python=${pyCourseReqs.map((u) => u.replace(base, '')).join(' , ')} | 按需课程=${[...new Set(builtinCourseFiles)].join(',')}`,
    );
    await ctx.close();
  }

  /* B4. 侧栏入口 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'offline-nav');
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.sidebar', { timeout: 30000 });
    const nav = await page.evaluate(() => ({
      cheat: Boolean(document.querySelector('.sidebar a[href="/cheatsheets"]')),
      weak: Boolean(document.querySelector('.sidebar a[href="/weak-points"]')),
    }));
    check('侧栏：存在 a[href="/cheatsheets"] 与 a[href="/weak-points"]', nav.cheat && nav.weak, JSON.stringify(nav));
    await ctx.close();
  }

  /* B5. 375px 响应式：无横向溢出 + 演练场全宽 + 速查卡详情 */
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await ctx.addInitScript(seedWrongExercise);
    const page = await ctx.newPage();
    watchErrors(page, 'mobile');
    const overflow = [];
    for (const route of ['/', '/weak-points', '/cheatsheets', '/learning-map/ai']) {
      await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForTimeout(700);
      const info = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      if (info.sw > info.iw) overflow.push(`${route}: ${info.sw} > ${info.iw}`);
    }
    check(
      '375px：/、/weak-points、/cheatsheets、/learning-map/ai 无横向溢出',
      overflow.length === 0,
      overflow.join('; ') || 'scrollWidth = 375',
    );

    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.dash-course-card', { timeout: 30000 });
    await page.click('.topbar-playground-btn');
    await page.waitForSelector('.playground-drawer[role="dialog"]', { timeout: 15000 });
    await page.waitForTimeout(300);
    const drawerW = await page.evaluate(() => document.querySelector('.playground-drawer').getBoundingClientRect().width);
    check('375px：演练场抽屉宽度 = 视口宽（375）', Math.abs(drawerW - 375) < 1, String(drawerW));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.playground-drawer', { state: 'detached', timeout: 5000 });

    await page.goto(`${base}/cheatsheets/python-advanced`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.cheat-body .katex', { timeout: 30000 });
    await page.waitForTimeout(400);
    const detailInfo = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      katex: document.querySelectorAll('.cheat-body .katex').length,
      err: document.querySelectorAll('.cheat-body .katex-error').length,
    }));
    check(
      '375px：速查卡详情页无横向溢出且公式渲染无错误',
      detailInfo.sw <= detailInfo.iw && detailInfo.katex > 0 && detailInfo.err === 0,
      JSON.stringify(detailInfo),
    );
    await ctx.close();
  }

  check('页面无未捕获异常', errors.length === 0, errors.slice(0, 3).join(' | '));

  const passed = checks.filter((c) => c.ok).length;
  console.log(`\nPhase 4 端到端：${passed}/${checks.length} 通过`);
  process.exitCode = passed === checks.length ? 0 : 1;
} finally {
  await stopPreview().catch(() => {});
  rmSync(join(root, '.tmp-user-phase4'), { recursive: true, force: true });
  await browser.close();
}
