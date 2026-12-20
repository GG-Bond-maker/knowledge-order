/**
 * Phase 3 端到端回归（性能 / 存储 / 算法底座）
 *
 * 用法：node scripts/e2e-phase3.mjs [baseUrl]
 * 默认 baseUrl = http://127.0.0.1:5175（Vite dev；需先 pnpm build 以启用生产预览阶段）
 *
 * 覆盖：
 *   A. 生产预览（dist，自起 vite preview 4181，无后端）：
 *        首屏 JS 传输总量 < 1 MB、首屏仅入口 + vendor-react、首屏不加载课程 JSON / 重依赖、
 *        进入章节按需加载 1 个课程 JSON + Markdown/katex、进入大屏才加载 echarts
 *   B. 离线开发服务器（无后端，builtin 兜底）：
 *        首页内容 API 仅 1 次目录请求、builtin/catalog.json 兜底、不加载课程 JSON / 重依赖、侧栏课程来自目录、
 *        进入章节按需 1 次课程 JSON；离线搜索走 builtin/search-index.json；草稿旧键迁移 + 500 键 LRU 上限；
 *        复习/打卡 UI（未到期不重排、今日已复习只认 lastReviewAt、22:00 日历日分桶、断签显示 0 且不改存储值）
 *   C. 在线持久化（脚本自起后端 3001 + 临时 USER_DATA_DIR）：首次上传、清空 localStorage 刷新后恢复、
 *        修改计划自动同步、resetProgress 保留笔记、409 冲突合并重试、旧键 data-academy:state:v2 迁移后上传
 */
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] || 'http://127.0.0.1:5175';
const API = 'http://127.0.0.1:3001/api';
const PREVIEW_PORT = 4181;
const PREVIEW_BASE = `http://127.0.0.1:${PREVIEW_PORT}`;
const TMP_DIR_NAME = '.tmp-user-phase3';
const TMP_DIR = join(root, TMP_DIR_NAME);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

const errors = [];
const watchErrors = (page, tag) => page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 取页面实际加载的模块 URL（Vite dev 在文件热更新后会给模块加 ?t= 查询串，必须复用同一实例） */
/**
 * 在 Node 侧记录页面发出的请求 URL。
 * 注意：page.clock.install 后 performance resource timing 为空，不能依赖 getEntriesByType('resource')。
 */
const captureRequests = (page) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url()));
  return (re) => urls.find((u) => re.test(u)) ?? null;
};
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

async function apiState() {
  const res = await fetch(`${API}/user/state`);
  return res.json();
}

let backend = null;
async function startBackend() {
  rmSync(TMP_DIR, { recursive: true, force: true });
  let log = '';
  backend = spawn(process.execPath, ['server/index.mjs'], {
    cwd: root,
    env: { ...process.env, PORT: '3001', USER_DATA_DIR: TMP_DIR_NAME },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (d) => (log += String(d)));
  backend.stderr.on('data', (d) => (log += String(d)));
  const ok = await poll(async () => (await fetch(`${API}/health`)).ok, 15000, 200);
  if (!ok) throw new Error(`后端未能启动：\n${log}`);
}
async function stopBackend() {
  if (!backend) return;
  const b = backend;
  backend = null;
  b.kill();
  await new Promise((res) => {
    const t = setTimeout(res, 2500);
    b.once('exit', () => {
      clearTimeout(t);
      res();
    });
  });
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

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

try {
  /* ═══════════════════════════════════════════════════════════════
     A. 生产预览：首屏体积、请求数与按需懒加载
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

      await page.goto(`${PREVIEW_BASE}/`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-course-card', { timeout: 30000 });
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
        '预览：首屏只加载入口 + vendor-react（含少量首屏依赖），无 echarts/codemirror/katex/hljs/sqljs',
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
      const homeCourseReqs = homeRecords.filter((r) => /\/courses\//.test(r.url));
      check('预览：首屏不请求任何课程 JSON', homeCourseReqs.length === 0, homeCourseReqs.map((r) => r.url).join(', '));
      const previewCards = await page.locator('.dash-course-card').count();
      check('预览：目录驱动首页课程卡片渲染', previewCards >= 6, `${previewCards} 门`);
      const previewSidebar = await page.locator('.sidebar-summary').innerText();
      check('预览：侧栏课程数来自目录', /课程 74 门/.test(previewSidebar), previewSidebar.split('\n')[2] ?? '');

      // 进入章节：按需加载 1 个课程 JSON + Markdown/katex
      const idxChapter = records.length;
      await page.goto(`${PREVIEW_BASE}/course/python/chapter/python-1`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.chapter-main-title', { timeout: 30000 });
      await page.waitForSelector('.lesson-section-card', { timeout: 30000 });
      await page.waitForTimeout(600);
      await Promise.all(bodyPromises);
      const chapterRecords = records.slice(idxChapter);
      const chapterPaths = chapterRecords.map((r) => r.url.replace(PREVIEW_BASE, ''));
      const pyCourseReqs = chapterPaths.filter((u) => /\/courses\/python(\.json)?(\?|$)/.test(u));
      const otherCourseReqs = chapterPaths.filter((u) => /\/courses\//.test(u) && !/\/courses\/python(\.json)?(\?|$)/.test(u));
      check('预览：进入章节按需加载 python 课程 JSON 恰好 1 次', pyCourseReqs.length === 1 && otherCourseReqs.length === 0, pyCourseReqs.join(', '));
      check(
        '预览：章节按需加载 Markdown chunk 与 vendor-katex',
        chapterPaths.some((u) => /\/assets\/Markdown-.*\.js/.test(u)) && chapterPaths.some((u) => /vendor-katex-.*\.js/.test(u)),
      );
      const chapterTitle = await page.locator('.chapter-main-title').innerText();
      check('预览：章节正文渲染成功', chapterTitle.length > 0 && (await page.locator('.lesson-section-card').count()) >= 1, chapterTitle.trim());

      // 进入大屏才加载 echarts
      const idxDash = records.length;
      await page.goto(`${PREVIEW_BASE}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-root', { timeout: 30000 });
      await page.waitForTimeout(800);
      const dashPaths = records.slice(idxDash).map((r) => r.url.replace(PREVIEW_BASE, ''));
      check(
        '预览：大屏按需加载 vendor-echarts chunk',
        dashPaths.some((u) => /\/assets\/vendor-echarts-.*\.js/.test(u)),
        dashPaths.filter((u) => /vendor-/.test(u)).join(', '),
      );
      await ctx.close();
    } finally {
      await stopPreview();
    }
  } else {
    console.log('（未找到 dist/，跳过生产预览阶段；请先 pnpm build）');
  }

  /* ═══════════════════════════════════════════════════════════════
     B. 离线开发服务器（无后端，builtin 兜底）
     ═══════════════════════════════════════════════════════════════ */
  if (await backendReachable()) {
    throw new Error('检测到 3001 端口已有后端在运行；请先停止后端再运行本脚本（B 阶段假设离线）');
  }

  /* B1. 首屏请求数 / 懒加载 / 侧栏目录 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'offline-home');
    const reqs = [];
    page.on('request', (r) => reqs.push({ url: r.url(), type: r.resourceType() }));
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.dash-course-card', { timeout: 30000 });
    await page.waitForTimeout(1200);

    const apiReqs = reqs.filter((r) => r.url.includes('/api/'));
    const catalogApi = apiReqs.filter((r) => /\/api\/catalog(\?|$)/.test(r.url));
    const coursesApi = apiReqs.filter((r) => /\/api\/courses/.test(r.url));
    const userStateApi = apiReqs.filter((r) => /\/api\/user\/state/.test(r.url));
    const builtinCatalog = reqs.filter((r) => /\/builtin\/catalog\.json/.test(r.url));
    const builtinCourses = reqs.filter((r) => /\/builtin\/courses\//.test(r.url));
    check('离线首页：内容 API 仅请求 /api/catalog 1 次，不请求 /api/courses*', catalogApi.length === 1 && coursesApi.length === 0, `catalog=${catalogApi.length} courses=${coursesApi.length}`);
    check('离线首页：/api/user/state 探测 ≤ 1 次（无后端静默降级）', userStateApi.length <= 1, `userState=${userStateApi.length}`);
    check('离线首页：回退 builtin/catalog.json 恰好 1 次', builtinCatalog.length === 1, `builtinCatalog=${builtinCatalog.length}`);
    check('离线首页：不加载任何课程 JSON（课程按需）', builtinCourses.length === 0, builtinCourses.map((r) => r.url).join(', '));
    const heavy = reqs.filter((r) => /(echarts|codemirror|katex|sql\.js)/i.test(r.url));
    check('离线首页：未加载 echarts / codemirror / katex / sql.js', heavy.length === 0, heavy.slice(0, 3).map((r) => r.url).join(', '));
    check('离线首页：目录驱动课程卡片渲染', (await page.locator('.dash-course-card').count()) >= 6);
    const sidebarText = await page.locator('.sidebar-summary').innerText();
    check('离线首页：侧栏课程数来自目录（74 门）', /课程 74 门/.test(sidebarText), sidebarText.split('\n')[2] ?? '');

    // 进入章节：按需 1 次课程 JSON
    const chapterPage = await ctx.newPage();
    watchErrors(chapterPage, 'offline-chapter');
    const reqs2 = [];
    chapterPage.on('request', (r) => reqs2.push(r.url()));
    await chapterPage.goto(`${base}/course/python/chapter/python-1`, { waitUntil: 'networkidle', timeout: 90000 });
    await chapterPage.waitForSelector('.chapter-main-title', { timeout: 30000 });
    await chapterPage.waitForTimeout(600);
    const courseJsonReqs = reqs2.filter((u) => /\/courses\/[^/]+(\/|\.json|\?|$)/.test(u) && !/\/api\/courses(\?|$)/.test(u));
    check(
      '离线章节：按需加载 python 课程 JSON 恰好 1 次，无其他课程',
      reqs2.filter((u) => /\/builtin\/courses\/python\.json/.test(u)).length === 1 &&
        courseJsonReqs.filter((u) => !/python(\.json|\?|$|\/)/.test(u)).length === 0,
      courseJsonReqs.map((u) => u.replace(base, '')).join(', '),
    );
    check('离线章节：章节正文与图示渲染', (await chapterPage.locator('.lesson-section-card').count()) >= 1);
    const chapterSidebar = await chapterPage.locator('.sidebar-summary').innerText();
    const navGroupCount = await chapterPage.locator('.sidebar-nav .nav-group').count();
    check('离线章节：侧栏课程仍完整来自目录（74 门）', /课程 74 门/.test(chapterSidebar) && navGroupCount >= 5, `${navGroupCount} 个学科分组`);
    await ctx.close();
  }

  /* B2. 离线搜索：builtin index 兜底 */
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'offline-search');
    const reqs = [];
    page.on('request', (r) => reqs.push(r.url()));
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForTimeout(400);
    await page.keyboard.press('Control+K');
    await page.waitForSelector('.search-dialog', { timeout: 5000 });
    await page.locator('.search-input').fill('Pandas');
    const gotResults = await poll(async () => (await page.locator('.search-option').count()) > 0, 30000, 250);
    check(
      '离线搜索：/api/search 失败后懒加载 builtin/search-index.json 并返回结果',
      Boolean(gotResults) &&
        reqs.some((u) => /\/api\/search\?q=/.test(u)) &&
        reqs.some((u) => /\/builtin\/search-index\.json/.test(u)),
      `results=${await page.locator('.search-option').count()}`,
    );
    check('离线搜索：结果命中高亮', (await page.locator('.search-mark').count()) > 0);
    await ctx.close();
  }

  /* B3. 草稿旧键一次性迁移（含 demo 原始字符串） */
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('__p3_draft_seed')) return;
      sessionStorage.setItem('__p3_draft_seed', '1');
      localStorage.setItem('knowledge-order:code:d1', JSON.stringify('print("legacy code")'));
      localStorage.setItem('knowledge-order:sql:d2', JSON.stringify('SELECT 1'));
      localStorage.setItem('knowledge-order:open:d3', JSON.stringify('简答草稿'));
      localStorage.setItem('knowledge-order:demo:py:d4', 'raw demo\nline2');
    });
    const page = await ctx.newPage();
    watchErrors(page, 'drafts');
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    const raw = await poll(() => page.evaluate(() => localStorage.getItem('knowledge-order:drafts:v1')), 8000, 200);
    const info = await page.evaluate(() => ({
      file: localStorage.getItem('knowledge-order:drafts:v1'),
      legacyLeft: ['knowledge-order:code:d1', 'knowledge-order:sql:d2', 'knowledge-order:open:d3', 'knowledge-order:demo:py:d4'].map((k) => localStorage.getItem(k)),
      keys: Object.keys(localStorage),
    }));
    const entries = raw ? JSON.parse(raw).entries : {};
    check(
      '草稿迁移：4 个旧键聚合进 knowledge-order:drafts:v1，值无损（含 demo 原始字符串）',
      Boolean(raw) &&
        Object.keys(entries).length === 4 &&
        entries['knowledge-order:code:d1']?.v === 'print("legacy code")' &&
        entries['knowledge-order:sql:d2']?.v === 'SELECT 1' &&
        entries['knowledge-order:open:d3']?.v === '简答草稿' &&
        entries['knowledge-order:demo:py:d4']?.raw === true &&
        entries['knowledge-order:demo:py:d4']?.v === 'raw demo\nline2',
      `entries=${Object.keys(entries).length}`,
    );
    check(
      '草稿迁移：旧键已清理，仅剩聚合键（+ 学习状态键）',
      info.legacyLeft.every((v) => v === null) && info.keys.every((k) => k === 'knowledge-order:drafts:v1' || k === 'knowledge-order:state:v2' || k.startsWith('knowledge-order:state:v2')),
      info.keys.join(', '),
    );
    await ctx.close();
  }

  /* B4. 草稿 LRU：500 个旧键迁移后保留最新 300 条 */
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('__p3_draft_cap_seed')) return;
      sessionStorage.setItem('__p3_draft_cap_seed', '1');
      for (let i = 0; i < 500; i += 1) {
        localStorage.setItem(`knowledge-order:code:e-${String(i).padStart(3, '0')}`, JSON.stringify(`code-${i}`));
      }
    });
    const page = await ctx.newPage();
    watchErrors(page, 'drafts-cap');
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    const raw = await poll(() => page.evaluate(() => localStorage.getItem('knowledge-order:drafts:v1')), 15000, 250);
    const entries = raw ? JSON.parse(raw).entries : {};
    const entryKeys = Object.keys(entries);
    const legacyLeft = await page.evaluate(
      () => localStorage.getItem('knowledge-order:code:e-499') !== null || localStorage.getItem('knowledge-order:code:e-000') !== null,
    );
    const valuesIntact = entryKeys.every((k) => {
      const m = /^knowledge-order:code:e-(\d{3})$/.exec(k);
      return Boolean(m) && entries[k].v === `code-${Number(m[1])}`;
    });
    check(
      '草稿 LRU：500 个旧键聚合后保留 300 条（淘汰 200 条）且剩余条目值与键一一对应',
      Boolean(raw) && entryKeys.length === 300 && valuesIntact,
      `entries=${entryKeys.length}`,
    );
    check('草稿 LRU：全部旧键已清理', legacyLeft === false);
    await ctx.close();
  }

  /* B5. 复习 / 打卡 UI（假时钟固定 22:00，注入断签与复习数据） */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watchErrors(page, 'review-ui');
    const findReviewRequest = captureRequests(page);
    await page.clock.install({ time: new Date(2026, 11, 20, 22, 0, 0) });
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('__p3_review_seed')) return;
      sessionStorage.setItem('__p3_review_seed', '1');
      const now = Date.now();
      const mk = (id, next, extra = {}) => ({
        exerciseId: id,
        courseId: 'python',
        chapterId: 'python-1',
        attemptCount: 1,
        correctCount: 1,
        consecutiveCorrect: 1,
        lastCorrect: true,
        lastAttemptAt: now,
        everWrong: false,
        bookmarked: false,
        reviewStage: 1,
        nextReviewAt: next,
        reviewCount: 2,
        ...extra,
      });
      const state = {
        version: 2,
        mastery: {
          'py-1-e1': mk('py-1-e1', now - 3600000),
          'py-1-e2': mk('py-1-e2', now - 2 * 86400000),
          'py-1-e3': mk('py-1-e3', new Date(2026, 11, 21, 8, 0, 0).getTime()),
          'py-1-e4': mk('py-1-e4', new Date(2026, 11, 21, 10, 0, 0).getTime(), { lastReviewAt: now }),
          'py-1-e5': mk('py-1-e5', new Date(2026, 11, 22, 0, 0, 0).getTime()),
        },
        daily: {},
        lessons: {},
        notes: {},
        knowledge: {},
        plan: { dailyGoal: 20, activeWeekdays: [1, 2, 3, 4, 5, 6, 0], reminderEnabled: false, startDate: '2026-01-01' },
        streakDays: 9,
        longestStreak: 12,
        lastActiveDate: '2026-01-01',
      };
      localStorage.setItem('knowledge-order:state:v2', JSON.stringify(state));
    });
    await page.goto(`${base}/spaced-review`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.review-hero', { timeout: 30000 });
    await page.waitForTimeout(400);
    const statValues = await page.locator('.review-stat .review-stat-value').allInnerTexts();
    check(
      '复习页：今日待复习=2、今日已复习=1（未到期提交不算复习）、队列 5 题',
      statValues.join(',') === '2,1,5,0',
      statValues.join(','),
    );
    const barNums = await page.locator('.load-bar-col .load-bar-num').allInnerTexts();
    const barLabels = await page.locator('.load-bar-col .load-bar-label').allInnerTexts();
    check(
      '复习负荷：22:00 按日历日分桶（今天 2 / 明天 2 / 12-22 起 1,0,0,0,0），明早 8 点不算今天',
      barNums.join(',') === '2,2,1,0,0,0,0',
      barNums.join(','),
    );
    check(
      '复习负荷：标签为 今天 / 明天 / M/D',
      barLabels.slice(0, 4).join('|') === '今天|明天|12/22|12/23',
      barLabels.join('|'),
    );
    const sidebar = await page.locator('.sidebar-summary').innerText();
    check('断签：侧栏显示 连续打卡 0 天 · 最长 12 天', sidebar.includes('连续打卡 0 天') && sidebar.includes('最长 12 天'), sidebar.split('\n')[1]);
    const topBadge = await page.locator('.topbar-right .badge-blue').first().innerText();
    check('断签：顶栏徽标显示 连续 0 天', topBadge.includes('连续 0 天'), topBadge);
    const storedStreak = await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-order:state:v2')).streakDays);
    check('断签：读取时衰减不改写存储值（streakDays 仍为 9）', storedStreak === 9, `stored=${storedStreak}`);

    // 首页 / 统计页的打卡展示同样为 0（在提交作答之前检查，避免 touchStreak 把今天记为打卡第 1 天）
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
    const streakCard = page.locator('.dash-kpi-card').filter({ hasText: '连续打卡学力' }).first();
    await streakCard.waitFor({ timeout: 30000 });
    const homeStreak = await streakCard.locator('.dash-kpi-value').innerText();
    const homeFooter = await streakCard.locator('.dash-kpi-footer').innerText();
    check('首页：连续打卡学力显示 0 天、历史最高保持 12 天', homeStreak.trim() === '0' && homeFooter.includes('历史最高连续：12'), `${homeStreak.trim()} / ${homeFooter}`);
    await page.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.stat-card', { timeout: 20000 });
    const statsStreak = await page
      .locator('.stat-card')
      .filter({ hasText: '当前连续打卡' })
      .first()
      .locator('.stat-value')
      .innerText();
    check('统计页：当前连续打卡显示 0 天', statsStreak.trim() === '0', statsStreak);

    // 回到复习页，通过应用同一 studyState 模块实例提交：未到期题不重排；到期题进入下一阶段并计入今日已复习
    await page.goto(`${base}/spaced-review`, { waitUntil: 'networkidle', timeout: 90000 });
    await page.waitForSelector('.review-hero', { timeout: 30000 });
    const stateModuleUrl = findReviewRequest(/\/src\/store\/studyState\.ts(\?.*)?$/) || '/src/store/studyState.ts';
    const moduleRes = await page.evaluate(async (url) => {
      const m = await import(/* @vite-ignore */ url);
      const before = JSON.parse(JSON.stringify(m.getState().mastery['py-1-e3']));
      const ex = (id) => ({ id, type: 'single', difficulty: 1, question: 'q', options: [{ value: 'A', text: 'A' }], answer: 'A' });
      m.recordAttempt({ exercise: ex('py-1-e3'), courseId: 'python', chapterId: 'python-1', correct: true, score: 1, durationMs: 1000, answer: 'A' });
      const afterNotDue = JSON.parse(JSON.stringify(m.getState().mastery['py-1-e3']));
      m.recordAttempt({ exercise: ex('py-1-e1'), courseId: 'python', chapterId: 'python-1', correct: true, score: 1, durationMs: 1000, answer: 'A' });
      const afterDue = JSON.parse(JSON.stringify(m.getState().mastery['py-1-e1']));
      return { before, afterNotDue, afterDue };
    }, stateModuleUrl);
    check(
      '未到期提交：reviewStage / nextReviewAt / reviewCount 不变，不写 lastReviewAt',
      moduleRes.afterNotDue.reviewStage === moduleRes.before.reviewStage &&
        moduleRes.afterNotDue.nextReviewAt === moduleRes.before.nextReviewAt &&
        moduleRes.afterNotDue.reviewCount === moduleRes.before.reviewCount &&
        moduleRes.afterNotDue.lastReviewAt === undefined,
      JSON.stringify({ stage: moduleRes.afterNotDue.reviewStage, reviewCount: moduleRes.afterNotDue.reviewCount }),
    );
    check(
      '到期答对：reviewStage 升到 2、reviewCount=3、写入 lastReviewAt',
      moduleRes.afterDue.reviewStage === 2 && moduleRes.afterDue.reviewCount === 3 && typeof moduleRes.afterDue.lastReviewAt === 'number',
      JSON.stringify({ stage: moduleRes.afterDue.reviewStage, reviewCount: moduleRes.afterDue.reviewCount }),
    );
    await page.waitForTimeout(500);
    const statAfter = await page.locator('.review-stat .review-stat-value').allInnerTexts();
    check('到期复习后：今日已复习变为 2、今日待复习减为 1（页面实时更新）', statAfter[0] === '1' && statAfter[1] === '2', statAfter.join(','));
    await ctx.close();
  }

  /* ═══════════════════════════════════════════════════════════════
     C. 在线持久化（自起后端 3001 + 临时 USER_DATA_DIR）
     ═══════════════════════════════════════════════════════════════ */
  await startBackend();
  try {
    /* C1. 首次上传 → 清空恢复 → 修改同步 → resetProgress → 409 合并 */
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(() => {
        if (sessionStorage.getItem('__p3_seed_state')) return;
        sessionStorage.setItem('__p3_seed_state', '1');
        const now = Date.now();
        const d = new Date();
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const state = {
          version: 2,
          mastery: {
            'py-1-e1': {
              exerciseId: 'py-1-e1',
              courseId: 'python',
              chapterId: 'python-1',
              attemptCount: 2,
              correctCount: 2,
              consecutiveCorrect: 2,
              lastCorrect: true,
              lastAttemptAt: now,
              everWrong: false,
              bookmarked: false,
              reviewStage: 0,
              nextReviewAt: now + 86400000,
              reviewCount: 0,
            },
          },
          daily: { [today]: { date: today, attempts: 2, correct: 2, solved: 1, minutes: 1, reviews: 0, solvedIds: ['py-1-e1'] } },
          lessons: {},
          notes: {
            note_seed: {
              id: 'note_seed',
              targetType: 'lesson',
              targetId: 'py-1-l1',
              courseId: 'python',
              chapterId: 'python-1',
              targetTitle: '变量',
              content: '种子笔记：同步保留',
              createdAt: now,
              updatedAt: now,
            },
          },
          knowledge: {},
          plan: { dailyGoal: 33, activeWeekdays: [1, 2, 3, 4, 5, 6, 0], reminderEnabled: false, startDate: today },
          streakDays: 2,
          longestStreak: 5,
          lastActiveDate: today,
        };
        localStorage.setItem('knowledge-order:state:v2', JSON.stringify(state));
      });
      const page = await ctx.newPage();
      watchErrors(page, 'online');
      const findOnlineRequest = captureRequests(page);
      await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-course-card', { timeout: 30000 });

      const uploaded = await poll(async () => {
        const s = await apiState();
        return s.progress?.revision >= 1 && s.notes?.revision >= 1 ? s : null;
      }, 10000, 200);
      check(
        '在线：首次连接自动上传本地 progress 与 notes（mastery / dailyGoal 33 / 笔记）',
        Boolean(uploaded) &&
          uploaded.progress.data.mastery?.['py-1-e1']?.consecutiveCorrect === 2 &&
          uploaded.progress.data.plan?.dailyGoal === 33 &&
          uploaded.notes.data.notes?.note_seed?.content === '种子笔记：同步保留',
        `progress rev=${uploaded?.progress?.revision} notes rev=${uploaded?.notes?.revision}`,
      );
      const lsKept = await page.evaluate(() => Boolean(localStorage.getItem('knowledge-order:state:v2')));
      check('在线：首次上传不删除 localStorage（离线兜底保留）', lsKept === true);

      // 清空 localStorage 后刷新 → 从服务端恢复
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'networkidle', timeout: 90000 });
      const restored = await poll(
        () =>
          page.evaluate(() => {
            try {
              const s = JSON.parse(localStorage.getItem('knowledge-order:state:v2') || 'null');
              return s && s.mastery?.['py-1-e1'] && s.plan?.dailyGoal === 33 && s.notes?.note_seed ? s : null;
            } catch {
              return null;
            }
          }),
        10000,
        200,
      );
      check(
        '在线：清空 localStorage 刷新后从服务端恢复 mastery / plan / notes',
        Boolean(restored) && restored.notes.note_seed.content === '种子笔记：同步保留',
        restored ? `dailyGoal=${restored.plan.dailyGoal}` : '未恢复',
      );

      // 修改学习计划 → 防抖自动同步
      await page.goto(`${base}/plan`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.plan-grid', { timeout: 20000 });
      await page.locator('.plan-card input[type="number"]').first().fill('44');
      const pushedPlan = await poll(async () => {
        const s = await apiState();
        return s.progress?.data?.plan?.dailyGoal === 44 ? s : null;
      }, 8000, 200);
      check(
        '在线：修改学习计划后自动同步到后端',
        Boolean(pushedPlan) && pushedPlan.progress.revision >= 2,
        `revision=${pushedPlan?.progress?.revision}`,
      );
      await page.reload({ waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.plan-card input[type="number"]', { timeout: 20000 });
      const reloadedGoal = await page.locator('.plan-card input[type="number"]').first().inputValue();
      check('在线：刷新后计划保留', reloadedGoal === '44', reloadedGoal);

      // resetProgress：清空进度、保留笔记（本地 + 后端）
      await page.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.stat-card', { timeout: 20000 });
      const beforeResetState = await apiState();
      const revBeforeReset = beforeResetState.progress.revision;
      page.once('dialog', (d) => d.accept());
      await page.locator('button', { hasText: '清空记录' }).click();
      const localAfterReset = await poll(
        () =>
          page.evaluate(() => {
            const s = JSON.parse(localStorage.getItem('knowledge-order:state:v2') || 'null');
            return s && Object.keys(s.mastery || {}).length === 0 && s.notes?.note_seed ? s : null;
          }),
        5000,
        150,
      );
      check(
        '在线：resetProgress 清空进度但笔记保留在本地',
        Boolean(localAfterReset) && localAfterReset.streakDays === 0 && localAfterReset.notes.note_seed.content === '种子笔记：同步保留',
      );
      const serverAfterReset = await poll(async () => {
        const s = await apiState();
        const p = s.progress;
        return p?.revision > revBeforeReset && Object.keys(p.data.mastery ?? {}).length === 0 ? s : null;
      }, 8000, 200);
      check(
        '在线：resetProgress 后后端 progress 清空、notes 仍保留',
        Boolean(serverAfterReset) &&
          Object.keys(serverAfterReset.progress.data.mastery ?? {}).length === 0 &&
          serverAfterReset.notes?.data?.notes?.note_seed?.content === '种子笔记：同步保留',
        `progress rev=${serverAfterReset?.progress?.revision} notes rev=${serverAfterReset?.notes?.revision}`,
      );

      // 409 冲突合并：另一端先写入（revision+1），本页以旧 revision 提交 → 合并远端记录并重试成功
      const current = await apiState();
      const rev = current.progress.revision;
      const remoteData = JSON.parse(JSON.stringify(current.progress.data));
      remoteData.mastery = remoteData.mastery ?? {};
      remoteData.mastery['py-1-e2'] = {
        exerciseId: 'py-1-e2',
        courseId: 'python',
        chapterId: 'python-1',
        attemptCount: 1,
        correctCount: 1,
        consecutiveCorrect: 1,
        lastCorrect: true,
        lastAttemptAt: Date.now(),
        everWrong: false,
        bookmarked: false,
      };
      const putRes = await fetch(`${API}/user/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseRevision: rev, data: remoteData }),
      });
      const putJson = await putRes.json();
      check('在线：模拟另一端写入进度（revision+1）', putRes.status === 200 && putJson.revision === rev + 1, `rev=${putJson.revision}`);

      const stateModuleUrl = findOnlineRequest(/\/src\/store\/studyState\.ts(\?.*)?$/) || '/src/store/studyState.ts';
      await page.evaluate(async (url) => {
        const m = await import(/* @vite-ignore */ url);
        m.updatePlan({ dailyGoal: 47 });
      }, stateModuleUrl);
      const mergedServer = await poll(async () => {
        const s = await apiState();
        const p = s.progress;
        return p?.data?.mastery?.['py-1-e2'] && p?.data?.plan?.dailyGoal === 47 && p.revision >= rev + 2 ? s : null;
      }, 10000, 200);
      check(
        '在线：409 冲突后合并远端 mastery 并以服务端 revision 重试成功',
        Boolean(mergedServer),
        `revision=${mergedServer?.progress?.revision}（期望 ≥ ${rev + 2}）`,
      );
      const mergedLocal = await page.evaluate(() => JSON.parse(localStorage.getItem('knowledge-order:state:v2') || 'null'));
      check(
        '在线：409 合并结果写回本地（远端 mastery + 本地新计划 47）',
        Boolean(mergedLocal?.mastery?.['py-1-e2']) && mergedLocal?.plan?.dailyGoal === 47,
      );
      await ctx.close();
    }

    /* C2. 旧键 data-academy:state:v2 迁移后上传（重置后端临时目录） */
    await stopBackend();
    await startBackend();
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(() => {
        if (sessionStorage.getItem('__p3_seed_legacy')) return;
        sessionStorage.setItem('__p3_seed_legacy', '1');
        const legacy = {
          version: 2,
          mastery: {
            'py-1-e3': {
              exerciseId: 'py-1-e3',
              courseId: 'python',
              chapterId: 'python-1',
              attemptCount: 3,
              correctCount: 3,
              consecutiveCorrect: 3,
              lastCorrect: true,
              lastAttemptAt: Date.now(),
              everWrong: false,
              bookmarked: false,
            },
          },
          daily: { '2026-01-01': { date: '2026-01-01', attempts: 5, correct: 4, solved: 5, minutes: 10 } },
          lessons: {},
          notes: {},
          plan: { dailyGoal: 42, activeWeekdays: [1, 2, 3], reminderEnabled: true, startDate: '2026-01-01' },
          streakDays: 7,
          longestStreak: 12,
        };
        localStorage.setItem('data-academy:state:v2', JSON.stringify(legacy));
      });
      const page = await ctx.newPage();
      watchErrors(page, 'online-legacy');
      await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForSelector('.dash-course-card', { timeout: 30000 });
      const localMigrated = await poll(
        () =>
          page.evaluate(() => ({
            newKey: localStorage.getItem('knowledge-order:state:v2'),
            oldKey: localStorage.getItem('data-academy:state:v2'),
          })),
        5000,
        150,
      );
      const migratedState = localMigrated?.newKey ? JSON.parse(localMigrated.newKey) : null;
      check(
        '在线：旧键 data-academy:state:v2 迁移到新键并清理旧键',
        Boolean(migratedState) && migratedState.mastery?.['py-1-e3'] && localMigrated.oldKey === null,
      );
      const uploadedLegacy = await poll(async () => {
        const s = await apiState();
        return s.progress?.data?.mastery?.['py-1-e3'] &&
          s.progress.data.plan?.dailyGoal === 42 &&
          s.progress.data.streakDays === 7
          ? s
          : null;
      }, 10000, 200);
      check(
        '在线：旧数据迁移后自动上传到后端（mastery / dailyGoal 42 / streakDays 7）',
        Boolean(uploadedLegacy),
        `revision=${uploadedLegacy?.progress?.revision}`,
      );
      await ctx.close();
    }
  } finally {
    await stopBackend();
    rmSync(TMP_DIR, { recursive: true, force: true });
  }

  check('页面无未捕获异常', errors.length === 0, errors.slice(0, 3).join(' | '));

  const passed = checks.filter((c) => c.ok).length;
  console.log(`\nPhase 3 端到端：${passed}/${checks.length} 通过`);
  process.exitCode = passed === checks.length ? 0 : 1;
} finally {
  await stopPreview().catch(() => {});
  await stopBackend().catch(() => {});
  rmSync(TMP_DIR, { recursive: true, force: true });
  await browser.close();
}
