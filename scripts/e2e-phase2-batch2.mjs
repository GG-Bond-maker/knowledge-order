/**
 * Phase 2 批次 ② 临时回归：首页 12 学科筛选、大屏布局/目标、共享图表、学习地图 12 学科。
 *
 * 用法：node scripts/e2e-phase2-batch2.mjs [baseUrl]
 */
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:5175';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});

const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

const errors = [];
const newPage = async (viewport) => {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
};

try {
  const desktop = await newPage({ width: 1440, height: 900 });

  /* ─────────── 首页：13 个 Tab、精确筛选、沙箱状态 ─────────── */
  await desktop.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.dash-domain-tabs', { timeout: 30000 });
  const tabInfo = await desktop.locator('.dash-domain-tabs .dash-tab-btn').evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-domain-tab'),
      label: [...el.querySelectorAll(':scope > span')][1]?.textContent?.trim() ?? '',
      count: Number(el.querySelector('.dash-tab-count')?.textContent ?? '0'),
    })),
  );
  check('首页学科 Tab 共 13 个（全部 + 12 学科）', tabInfo.length === 13, `got ${tabInfo.length}`);
  check(
    '学科 Tab 覆盖 paper / ai-auto / crawling',
    ['paper', 'ai-auto', 'crawling'].every((id) => tabInfo.some((t) => t.id === id)),
  );

  let filterOk = true;
  const filterDetail = [];
  for (const tab of tabInfo) {
    if (tab.id === 'all') continue;
    await desktop.locator(`.dash-tab-btn[data-domain-tab="${tab.id}"]`).click();
    await desktop.waitForTimeout(80);
    const cardCount = await desktop.locator('.dash-course-card').count();
    const labels = await desktop.locator('.dash-course-sub').allTextContents();
    // 每个 tab 的课程数 = tab 上显示的数量；且不再出现无 domainId 的串课
    if (cardCount !== tab.count) {
      filterOk = false;
      filterDetail.push(`${tab.id}: cards ${cardCount} != tab ${tab.count}`);
    }
    if (tab.id === 'ai' && cardCount !== 10) {
      filterOk = false;
      filterDetail.push(`ai: expected 10, got ${cardCount}`);
    }
    if (tab.id === 'data') {
      const prefix = tab.label;
      if (labels.some((l) => !l.startsWith(`${prefix} ·`))) {
        filterOk = false;
        filterDetail.push(`data 混入其他学科: ${labels.filter((l) => !l.startsWith(`${prefix} ·`))[0] ?? ''}`);
      }
    }
  }
  check('首页每个学科 Tab 精确过滤（课程数一致，ai=10）', filterOk, filterDetail.join('; '));

  const sandbox = await desktop.locator('.dash-chip-sandbox').first();
  const sandboxText = (await sandbox.textContent())?.trim() ?? '';
  const sandboxStage = await sandbox.getAttribute('data-py-stage');
  check(
    '沙箱徽章为真实阶段而非写死文案',
    sandboxStage !== null && !sandboxText.includes('WebAssembly 沙箱已就绪'),
    `stage=${sandboxStage} text=${sandboxText}`,
  );

  /* ─────────── Dashboard：9 卡布局、Logo、目标口径、共享图表 ─────────── */
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  await desktop.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.evaluate(
    ({ key, date }) => {
      const raw = localStorage.getItem('knowledge-order:state:v2');
      const state = raw ? JSON.parse(raw) : { version: 2, mastery: {}, daily: {}, lessons: {}, notes: {}, knowledge: {}, streakDays: 0, longestStreak: 0 };
      state.plan = { ...(state.plan || {}), dailyGoal: 50 };
      state.daily = { ...(state.daily || {}), [date]: { date, attempts: 3, correct: 2, solved: 7, minutes: 2 } };
      localStorage.setItem('knowledge-order:state:v2', JSON.stringify(state));
    },
    { key: 'knowledge-order:state:v2', date: todayKey },
  );
  await desktop.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.dash-kpis', { timeout: 30000 });
  await desktop.waitForTimeout(500);

  const kpiCount = await desktop.locator('.dash-kpi').count();
  const rows = await desktop.locator('.dash-kpi').evaluateAll((els) => {
    const map = new Map();
    for (const el of els) {
      const r = Math.round(el.getBoundingClientRect().top);
      map.set(r, (map.get(r) ?? 0) + 1);
    }
    return [...map.values()];
  });
  check('大屏 9 张 KPI 卡', kpiCount === 9, `got ${kpiCount}`);
  check('大屏 KPI 3×3 无落单', rows.length === 3 && rows.every((n) => n === 3), `rows=${rows.join(',')}`);

  const logo = (await desktop.locator('.dash-logo').textContent())?.trim();
  check('大屏 Logo 为 ZX', logo === 'ZX', `got ${logo}`);

  const goalHint = (await desktop.locator('.dash-goal-hint').textContent())?.trim() ?? '';
  check('大屏今日目标读取 plan.dailyGoal 与 daily.solved', goalHint.includes('43'), goalHint);

  const dashChips = await desktop.locator('.dash-root .course-chart-chip').count();
  check('大屏课程图默认按 12 学科聚合', dashChips === 12, `got ${dashChips}`);

  const hBefore = await desktop.locator('.dash-root .course-chart-canvas').evaluate((el) => el.getBoundingClientRect().height);
  await desktop.locator('.dash-root .course-chart-chip').first().click();
  await desktop.waitForTimeout(400);
  const dashBack = await desktop.locator('.dash-root .course-chart-back').count();
  const drillChips = await desktop.locator('.dash-root .course-chart-chip').count();
  const hAfter = await desktop.locator('.dash-root .course-chart-canvas').evaluate((el) => el.getBoundingClientRect().height);
  check(
    '大屏图表可下钻到学科课程并动态高度',
    dashBack === 1 && drillChips > 0 && drillChips <= 12 && hAfter !== hBefore,
    `chips ${drillChips}, h ${Math.round(hBefore)}→${Math.round(hAfter)}`,
  );
  await desktop.locator('.dash-root .course-chart-back').click();
  await desktop.waitForTimeout(200);

  /* ─────────── Stats：共享图表与口径说明 ─────────── */
  await desktop.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.course-chart', { timeout: 30000 });
  const statsChips = await desktop.locator('.course-chart-chip').count();
  check('统计页课程图默认 12 学科', statsChips === 12, `got ${statsChips}`);
  const statsDesc = (await desktop.locator('.stats-two-col .section-desc').first().textContent()) ?? '';
  check('统计页副标题口径统一（连续答对 ≥2）', statsDesc.includes('连续答对 ≥2'), statsDesc.trim());

  /* ─────────── 学习地图：12 学科、无溢出、中文前置、入口 ─────────── */
  const domainIds = ['data', 'python-track', 'data-engineering', 'ml', 'paper', 'mining', 'ai-auto', 'coding', 'ai', 'quant', 'ai-native', 'crawling'];
  let mapOk = true;
  const mapDetail = [];
  for (const id of domainIds) {
    await desktop.goto(`${base}/learning-map/${id}`, { waitUntil: 'networkidle', timeout: 90000 });
    await desktop.waitForSelector('.map-timeline, .map-empty', { timeout: 30000 });
    const info = await desktop.evaluate(() => ({
      active: document.querySelector('.map-domain-tab.active')?.getAttribute('data-map-domain') ?? null,
      stations: document.querySelectorAll('.map-station').length,
      text: document.querySelector('.map-timeline')?.textContent ?? '',
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }));
    const rawIdLeak = /\b(quant-[a-z]+|cs146s-w\d+|ai-auto-m\d+|mining-[a-z]+|llm-[a-z]\d+|paper-[a-z]+|ml-[a-z-]+|python-foundations-data|deep-learning)\b/.test(info.text);
    if (info.active !== id || info.stations === 0 || info.overflow || rawIdLeak) {
      mapOk = false;
      mapDetail.push(`${id}: active=${info.active} stations=${info.stations} overflow=${info.overflow} rawId=${rawIdLeak}`);
    }
  }
  check('12 个学科学习地图均可访问、有站点、无溢出、无原始 ID', mapOk, mapDetail.join('; '));

  await desktop.goto(`${base}/learning-map/quant`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.map-station', { timeout: 30000 });
  const quantFirst = (await desktop.locator('.map-station-title').first().textContent())?.trim();
  check('quant 第一站为量化入门（quant-xquant）', Boolean(quantFirst?.startsWith('量化入门')), `got ${quantFirst}`);
  const lockTexts = await desktop.locator('.map-station-lock').allTextContents();
  check(
    '锁定原因展示中文课程名与进度',
    lockTexts.length > 0 && lockTexts.every((t) => /[\u4e00-\u9fa5]/.test(t) && /%/.test(t) && !/quant-|cs146s-/.test(t)),
    lockTexts[0]?.replace(/\s+/g, ' ').slice(0, 60) ?? '',
  );

  await desktop.goto(`${base}/learning-map/not-a-domain`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.map-notice', { timeout: 30000 });
  const activeFallback = await desktop.locator('.map-domain-tab.active').getAttribute('data-map-domain');
  check('非法学科回退到 ai 并提示', activeFallback === 'ai');

  /* ─────────── 移动端：学习地图与首页无横向溢出 ─────────── */
  const mobile = await newPage({ width: 375, height: 812 });
  for (const path of ['/learning-map/ai', '/learning-map/quant', '/learning-map/data', '/dashboard', '/']) {
    await mobile.goto(`${base}${path}`, { waitUntil: 'networkidle', timeout: 90000 });
    await mobile.waitForTimeout(600);
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`375px ${path} 无横向溢出`, overflow <= 1, `overflow=${overflow}px`);
  }
  await mobile.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
  await mobile.waitForSelector('.dash-kpi', { timeout: 30000 });
  const mRows = await mobile.locator('.dash-kpi').evaluateAll((els) => {
    const map = new Map();
    for (const el of els) {
      const r = Math.round(el.getBoundingClientRect().top);
      map.set(r, (map.get(r) ?? 0) + 1);
    }
    return [...map.values()];
  });
  check('移动端大屏 KPI 无落单（末行满宽）', mRows.length === 5 && mRows.slice(0, 4).every((n) => n === 2) && mRows[4] === 1, `rows=${mRows.join(',')}`);

  check('无页面运行时错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('脚本执行未抛异常', false, e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\n批次 ② 临时回归：${passed} 通过，${checks.length - passed} 失败`);
process.exit(passed === checks.length ? 0 : 1);
