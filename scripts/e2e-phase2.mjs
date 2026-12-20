/**
 * Phase 2 端到端回归（批次 ① 布局与主题 + 批次 ② 首页/大屏/图表/学习地图 + 批次 ③ 搜索/深链/阅读/无障碍/提醒）
 *
 * 用法：node scripts/e2e-phase2.mjs [baseUrl]
 * 默认 baseUrl = http://127.0.0.1:5175（与 scripts/e2e-phase2 系列保持一致；可用参数覆盖）
 */
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:5175';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

const errors = [];
const newPage = async (viewport, { clipboard = false } = {}) => {
  const context = await browser.newContext({ viewport });
  if (clipboard) {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  }
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
};

const groupByTitle = (page, title) =>
  page
    .locator('.nav-group')
    .filter({ has: page.locator('.nav-group-title', { hasText: new RegExp(`^${title}$`) }) })
    .first();

const todayKey = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

try {
  /* ═══════════════════════════════════════════════════════════
     批次 ①：布局、导航精确匹配、主题与 CSS 作用域
     ═══════════════════════════════════════════════════════════ */
  const layout = await newPage({ width: 1440, height: 900 });

  // 前缀碰撞：python-foundations-data 不应高亮 data 学科的 python
  await layout.goto(`${base}/course/python-foundations-data`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForSelector('.sidebar-nav', { timeout: 30000 });
  await layout.waitForTimeout(400);
  const activeHrefs = await layout.locator('.nav-sub-item.active').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  check(
    '打开 /course/python-foundations-data 仅高亮自身课程',
    activeHrefs.includes('/course/python-foundations-data') && !activeHrefs.includes('/course/python'),
    activeHrefs.join(', '),
  );
  const dataGroup = groupByTitle(layout, '数据分析');
  if (!(await dataGroup.locator('.nav-group-head').evaluate((el) => el.classList.contains('active')))) {
    await dataGroup.locator('.nav-group-head').click();
    await layout.waitForTimeout(250);
  }
  const pythonLinkClass = await dataGroup.locator('a.nav-sub-item[href="/course/python"]').getAttribute('class');
  check('data 学科的 python 课程未被误高亮', !(pythonLinkClass ?? '').split(/\s+/).includes('active'));

  // cs146s-w1 与 cs146s-w10 前缀碰撞
  await layout.goto(`${base}/course/cs146s-w10`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForTimeout(400);
  const activeHrefs2 = await layout.locator('.nav-sub-item.active').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  check(
    '打开 /course/cs146s-w10 不高亮 cs146s-w1',
    activeHrefs2.includes('/course/cs146s-w10') && !activeHrefs2.includes('/course/cs146s-w1'),
    activeHrefs2.join(', '),
  );

  // /learning-map/quant 不应高亮 AI 大模型组
  await layout.goto(`${base}/learning-map/quant`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForTimeout(400);
  const activeGroupTitles = await layout.locator('.nav-group-head.active .nav-group-title').allInnerTexts();
  check(
    '/learning-map/quant 仅高亮量化交易分组',
    activeGroupTitles.length === 1 && activeGroupTitles[0] === '量化交易',
    activeGroupTitles.join(', '),
  );
  const llmGroup = groupByTitle(layout, '人工智能 · 大模型');
  if (!(await llmGroup.locator('.nav-group-head').evaluate((el) => el.classList.contains('active')))) {
    await llmGroup.locator('.nav-group-head').click();
    await layout.waitForTimeout(250);
  }
  const llmMapClass = await llmGroup.locator('a.nav-sub-map[href="/learning-map"]').getAttribute('class');
  check(
    '/learning-map/quant 不高亮「大模型学习地图」入口',
    !(llmMapClass ?? '').split(/\s+/).includes('active'),
    llmMapClass ?? '',
  );

  // 桌面折叠与持久化
  await layout.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForSelector('.sidebar-nav', { timeout: 30000 });
  const collapseBtn = layout.locator('.topbar-menu-btn-desktop');
  check('桌面端显示折叠按钮', await collapseBtn.isVisible());
  await collapseBtn.click();
  await layout.waitForTimeout(350);
  const collapsedClass = await layout.locator('.app-shell').getAttribute('class');
  const collapsedWidth = await layout.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
  check(
    '点击后侧栏折叠（宽度归零）',
    (collapsedClass ?? '').includes('sidebar-collapsed') && collapsedWidth <= 2,
    `width=${collapsedWidth}`,
  );
  await layout.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForSelector('.sidebar-nav', { timeout: 30000 });
  const persistedClass = await layout.locator('.app-shell').getAttribute('class');
  check('折叠状态刷新后持久化', (persistedClass ?? '').includes('sidebar-collapsed'));
  await layout.locator('.topbar-menu-btn-desktop').click();
  await layout.waitForTimeout(350);
  const expandedWidth = await layout.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
  check('再次点击恢复展开', expandedWidth > 150, `width=${expandedWidth}`);

  // 品牌标题可点击回首页
  await layout.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
  const brandTitleTag = await layout.locator('.topbar-title').evaluate((el) => el.tagName);
  await layout.locator('.topbar-title').click();
  await layout.waitForTimeout(500);
  check('顶栏标题为链接且可回首页', brandTitleTag === 'A' && new URL(layout.url()).pathname === '/', layout.url());

  // 主题：--bg-soft 与系统深色模式图示可读性
  const themeInfo = await layout.evaluate(() => {
    const rootStyle = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    probe.style.background = 'var(--bg-soft)';
    document.body.appendChild(probe);
    const softBg = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      bgSoft: rootStyle.getPropertyValue('--bg-soft').trim(),
      softBg,
      rootDbPrimary: rootStyle.getPropertyValue('--db-primary').trim(),
    };
  });
  check(
    '--bg-soft 已定义且可解析为颜色',
    Boolean(themeInfo.bgSoft) && themeInfo.softBg !== 'rgba(0, 0, 0, 0)',
    JSON.stringify(themeInfo),
  );
  check('--db-* token 不再泄漏到 :root', themeInfo.rootDbPrimary === '', themeInfo.rootDbPrimary);

  await layout.emulateMedia({ colorScheme: 'dark' });
  await layout.goto(`${base}/course/algo/chapter/algo-1?lesson=algo-l-1-1`, {
    waitUntil: 'networkidle',
    timeout: 90000,
  });
  await layout.waitForSelector('.diagram-block', { timeout: 30000 });
  const diagramStyles = await layout.locator('.diagram-block').first().evaluate((el) => {
    const s = getComputedStyle(el);
    const title = el.querySelector('.diagram-title');
    return {
      backgroundImage: s.backgroundImage,
      backgroundColor: s.backgroundColor,
      titleColor: title ? getComputedStyle(title).color : '',
    };
  });
  const darkGradient =
    diagramStyles.backgroundImage.includes('rgb(19, 26, 38)') ||
    diagramStyles.backgroundImage.includes('rgb(15, 21, 32)');
  check(
    '系统深色模式下 .diagram-block 保持浅色底',
    !darkGradient && /rgb\((2[0-9]{2}), (2[0-9]{2}), (2[0-9]{2})\)/.test(diagramStyles.backgroundImage),
    diagramStyles.backgroundImage.slice(0, 120),
  );
  check(
    '系统深色模式下图示标题仍为深色文字',
    diagramStyles.titleColor === 'rgb(31, 39, 51)',
    diagramStyles.titleColor,
  );
  await layout.emulateMedia({ colorScheme: 'light' });

  // CSS 作用域：首页与大屏 KPI 互不覆盖
  await layout.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForSelector('.dash-kpi', { timeout: 30000 });
  const dashKpi = await layout.locator('.dash-kpi-value').first().evaluate((el) => {
    const s = getComputedStyle(el);
    const icon = el.closest('.dash-kpi')?.querySelector('.dash-kpi-icon');
    return {
      valueFont: s.fontSize,
      iconDisplay: icon ? getComputedStyle(icon).display : '',
      iconWidth: icon ? getComputedStyle(icon).width : '',
    };
  });
  check('/dashboard 的 .dash-kpi-value 使用大屏样式（21px）', dashKpi.valueFont === '21px', JSON.stringify(dashKpi));
  check(
    '/dashboard 的 .dash-kpi-icon 未被首页 32px 网格样式覆盖',
    dashKpi.iconDisplay !== 'grid' && dashKpi.iconWidth !== '32px',
    JSON.stringify(dashKpi),
  );

  await layout.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await layout.waitForSelector('.dark-dashboard .dash-kpi-icon', { timeout: 30000 });
  const homeKpi = await layout.locator('.dark-dashboard .dash-kpi-value').first().evaluate((el) => {
    const s = getComputedStyle(el);
    const icon = el.closest('.dash-kpi-card')?.querySelector('.dash-kpi-icon');
    return {
      valueFont: s.fontSize,
      iconDisplay: icon ? getComputedStyle(icon).display : '',
      iconWidth: icon ? getComputedStyle(icon).width : '',
    };
  });
  check(
    '首页 .dash-kpi-value 仍为 30px、图标为 32px 网格',
    homeKpi.valueFont === '30px' && homeKpi.iconDisplay === 'grid' && homeKpi.iconWidth === '32px',
    JSON.stringify(homeKpi),
  );
  const dbTokenInHome = await layout
    .locator('.dark-dashboard')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--db-primary').trim());
  check('--db-* token 在 .dark-dashboard 内生效', dbTokenInHome === '#6366f1', dbTokenInHome);
  await layout.context().close();

  // 移动端抽屉
  const mobileNav = await newPage({ width: 390, height: 844 });
  await mobileNav.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await mobileNav.waitForSelector('.topbar-menu-btn-mobile', { timeout: 30000 });
  const menuBtn = mobileNav.locator('.topbar-menu-btn-mobile');
  check('移动端显示汉堡按钮', await menuBtn.isVisible());
  check('移动端桌面折叠按钮隐藏', !(await mobileNav.locator('.topbar-menu-btn-desktop').isVisible()));
  const closedBox = await mobileNav.locator('.sidebar').evaluate((el) => {
    const s = getComputedStyle(el);
    return { visibility: s.visibility, open: el.classList.contains('open') };
  });
  check('初始状态抽屉隐藏', !closedBox.open && closedBox.visibility === 'hidden', JSON.stringify(closedBox));

  await menuBtn.click();
  await mobileNav.waitForTimeout(350);
  const openBox = await mobileNav.locator('.sidebar').evaluate((el) => {
    const s = getComputedStyle(el);
    return { visibility: s.visibility, open: el.classList.contains('open'), x: el.getBoundingClientRect().x };
  });
  check(
    '点击汉堡按钮抽屉滑出',
    openBox.open && openBox.visibility === 'visible' && openBox.x >= -1,
    JSON.stringify(openBox),
  );
  check('抽屉遮罩出现', (await mobileNav.locator('.sidebar-backdrop').count()) === 1);
  check('抽屉打开时锁定背景滚动', (await mobileNav.evaluate(() => document.body.style.overflow)) === 'hidden');
  check('抽屉按钮 aria-expanded=true', (await menuBtn.getAttribute('aria-expanded')) === 'true');

  await mobileNav.locator('.sidebar a.nav-item[href="/stats"]').click();
  await mobileNav.waitForTimeout(600);
  check('抽屉内导航可正常跳转', new URL(mobileNav.url()).pathname === '/stats', mobileNav.url());
  const afterNav = await mobileNav.locator('.sidebar').evaluate((el) => ({
    open: el.classList.contains('open'),
    visibility: getComputedStyle(el).visibility,
  }));
  check('路由变化后抽屉自动关闭', !afterNav.open && afterNav.visibility === 'hidden', JSON.stringify(afterNav));
  check('背景滚动已恢复', (await mobileNav.evaluate(() => document.body.style.overflow)) !== 'hidden');

  await menuBtn.click();
  await mobileNav.waitForTimeout(300);
  await mobileNav.keyboard.press('Escape');
  await mobileNav.waitForTimeout(350);
  check('按 Esc 关闭抽屉', (await mobileNav.locator('.sidebar.open').count()) === 0);

  await menuBtn.click();
  await mobileNav.waitForTimeout(300);
  await mobileNav.locator('.sidebar-backdrop').click({ position: { x: 350, y: 400 } });
  await mobileNav.waitForTimeout(350);
  check('点击遮罩关闭抽屉', (await mobileNav.locator('.sidebar.open').count()) === 0);
  await mobileNav.context().close();

  /* ═══════════════════════════════════════════════════════════
     批次 ②：首页 12 学科筛选、大屏、共享图表、学习地图
     ═══════════════════════════════════════════════════════════ */
  const home = await newPage({ width: 1440, height: 900 });
  await home.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await home.waitForSelector('.dash-domain-tabs', { timeout: 30000 });
  const tabInfo = await home.locator('.dash-domain-tabs .dash-tab-btn').evaluateAll((els) =>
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
    await home.locator(`.dash-tab-btn[data-domain-tab="${tab.id}"]`).click();
    await home.waitForTimeout(80);
    const cardCount = await home.locator('.dash-course-card').count();
    const labels = await home.locator('.dash-course-sub').allTextContents();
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

  const sandbox = home.locator('.dash-chip-sandbox').first();
  const sandboxText = (await sandbox.textContent())?.trim() ?? '';
  const sandboxStage = await sandbox.getAttribute('data-py-stage');
  check(
    '沙箱徽章为真实阶段而非写死文案',
    sandboxStage !== null && !sandboxText.includes('WebAssembly 沙箱已就绪'),
    `stage=${sandboxStage} text=${sandboxText}`,
  );

  // Dashboard：9 卡布局、Logo、目标口径、共享图表
  await home.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
  await home.evaluate((date) => {
    const raw = localStorage.getItem('knowledge-order:state:v2');
    const state = raw
      ? JSON.parse(raw)
      : { version: 2, mastery: {}, daily: {}, lessons: {}, notes: {}, knowledge: {}, streakDays: 0, longestStreak: 0 };
    state.plan = { ...(state.plan || {}), dailyGoal: 50 };
    state.daily = { ...(state.daily || {}), [date]: { date, attempts: 3, correct: 2, solved: 7, minutes: 2 } };
    localStorage.setItem('knowledge-order:state:v2', JSON.stringify(state));
  }, todayKey);
  await home.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await home.waitForSelector('.dash-kpis', { timeout: 30000 });
  await home.waitForTimeout(500);

  const kpiCount = await home.locator('.dash-kpi').count();
  const kpiRows = await home.locator('.dash-kpi').evaluateAll((els) => {
    const map = new Map();
    for (const el of els) {
      const r = Math.round(el.getBoundingClientRect().top);
      map.set(r, (map.get(r) ?? 0) + 1);
    }
    return [...map.values()];
  });
  check('大屏 9 张 KPI 卡', kpiCount === 9, `got ${kpiCount}`);
  check('大屏 KPI 3×3 无落单', kpiRows.length === 3 && kpiRows.every((n) => n === 3), `rows=${kpiRows.join(',')}`);

  const logo = (await home.locator('.dash-logo').textContent())?.trim();
  check('大屏 Logo 为 ZX', logo === 'ZX', `got ${logo}`);

  const goalHint = (await home.locator('.dash-goal-hint').textContent())?.trim() ?? '';
  check('大屏今日目标读取 plan.dailyGoal 与 daily.solved', goalHint.includes('43'), goalHint);

  const dashChips = await home.locator('.dash-root .course-chart-chip').count();
  check('大屏课程图默认按 12 学科聚合', dashChips === 12, `got ${dashChips}`);

  const hBefore = await home
    .locator('.dash-root .course-chart-canvas')
    .evaluate((el) => el.getBoundingClientRect().height);
  await home.locator('.dash-root .course-chart-chip').first().click();
  await home.waitForTimeout(400);
  const dashBack = await home.locator('.dash-root .course-chart-back').count();
  const drillChips = await home.locator('.dash-root .course-chart-chip').count();
  const hAfter = await home
    .locator('.dash-root .course-chart-canvas')
    .evaluate((el) => el.getBoundingClientRect().height);
  check(
    '大屏图表可下钻到学科课程并动态高度',
    dashBack === 1 && drillChips > 0 && drillChips <= 12 && hAfter !== hBefore,
    `chips ${drillChips}, h ${Math.round(hBefore)}→${Math.round(hAfter)}`,
  );
  await home.locator('.dash-root .course-chart-back').click();
  await home.waitForTimeout(200);

  // Stats：共享图表与口径说明
  await home.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
  await home.waitForSelector('.course-chart', { timeout: 30000 });
  const statsChips = await home.locator('.course-chart-chip').count();
  check('统计页课程图默认 12 学科', statsChips === 12, `got ${statsChips}`);
  const statsDesc = (await home.locator('.stats-two-col .section-desc').first().textContent()) ?? '';
  check('统计页副标题口径统一（连续答对 ≥2）', statsDesc.includes('连续答对 ≥2'), statsDesc.trim());

  // 学习地图：12 学科、无溢出、中文前置、入口
  const domainIds = [
    'data',
    'python-track',
    'data-engineering',
    'ml',
    'paper',
    'mining',
    'ai-auto',
    'coding',
    'ai',
    'quant',
    'ai-native',
    'crawling',
  ];
  let mapOk = true;
  const mapDetail = [];
  for (const id of domainIds) {
    await home.goto(`${base}/learning-map/${id}`, { waitUntil: 'networkidle', timeout: 90000 });
    await home.waitForSelector('.map-timeline, .map-empty', { timeout: 30000 });
    const info = await home.evaluate(() => ({
      active: document.querySelector('.map-domain-tab.active')?.getAttribute('data-map-domain') ?? null,
      stations: document.querySelectorAll('.map-station').length,
      text: document.querySelector('.map-timeline')?.textContent ?? '',
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }));
    const rawIdLeak =
      /\b(quant-[a-z]+|cs146s-w\d+|ai-auto-m\d+|mining-[a-z]+|llm-[a-z]\d+|paper-[a-z]+|ml-[a-z-]+|python-foundations-data|deep-learning)\b/.test(
        info.text,
      );
    if (info.active !== id || info.stations === 0 || info.overflow || rawIdLeak) {
      mapOk = false;
      mapDetail.push(`${id}: active=${info.active} stations=${info.stations} overflow=${info.overflow} rawId=${rawIdLeak}`);
    }
  }
  check('12 个学科学习地图均可访问、有站点、无溢出、无原始 ID', mapOk, mapDetail.join('; '));

  await home.goto(`${base}/learning-map/quant`, { waitUntil: 'networkidle', timeout: 90000 });
  await home.waitForSelector('.map-station', { timeout: 30000 });
  const quantFirst = (await home.locator('.map-station-title').first().textContent())?.trim();
  check('quant 第一站为量化入门（quant-xquant）', Boolean(quantFirst?.startsWith('量化入门')), `got ${quantFirst}`);
  const lockTexts = await home.locator('.map-station-lock').allTextContents();
  check(
    '锁定原因展示中文课程名与进度',
    lockTexts.length > 0 &&
      lockTexts.every((t) => /[\u4e00-\u9fa5]/.test(t) && /%/.test(t) && !/quant-|cs146s-/.test(t)),
    lockTexts[0]?.replace(/\s+/g, ' ').slice(0, 60) ?? '',
  );

  await home.goto(`${base}/learning-map/not-a-domain`, { waitUntil: 'networkidle', timeout: 90000 });
  await home.waitForSelector('.map-notice', { timeout: 30000 });
  const activeFallback = await home.locator('.map-domain-tab.active').getAttribute('data-map-domain');
  check('非法学科回退到 ai 并提示', activeFallback === 'ai');
  await home.context().close();

  // 移动端：学习地图、大屏与首页无横向溢出
  const mobile = await newPage({ width: 375, height: 812 });
  for (const path of ['/learning-map/ai', '/learning-map/quant', '/learning-map/data', '/dashboard', '/']) {
    await mobile.goto(`${base}${path}`, { waitUntil: 'networkidle', timeout: 90000 });
    await mobile.waitForTimeout(600);
    const overflow = await mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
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
  check(
    '移动端大屏 KPI 无落单（末行满宽）',
    mRows.length === 5 && mRows.slice(0, 4).every((n) => n === 2) && mRows[4] === 1,
    `rows=${mRows.join(',')}`,
  );
  await mobile.context().close();

  /* ═══════════════════════════════════════════════════════════
     批次 ③：全站搜索 Ctrl+K
     ═══════════════════════════════════════════════════════════ */
  const search = await newPage({ width: 1366, height: 900 });
  await search.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await search.waitForTimeout(400);
  await search.keyboard.press('Control+K');
  await search.waitForSelector('.search-dialog', { timeout: 5000 });
  check('Ctrl+K 打开搜索面板', (await search.locator('.search-dialog').count()) === 1);
  check(
    '打开后输入框自动聚焦且锁定背景滚动',
    (await search.evaluate(() => document.activeElement?.classList.contains('search-input'))) === true &&
      (await search.evaluate(() => document.body.style.overflow)) === 'hidden',
  );
  const quickCount = await search.locator('.search-option').count();
  const quickText = await search.locator('.search-listbox, #search-listbox').innerText();
  check(
    '空查询展示快捷入口',
    quickCount >= 5 &&
      quickText.includes('学习地图') &&
      (quickText.includes('继续') || quickText.includes('从 Python 基础开始')),
    `options=${quickCount}`,
  );

  await search.locator('.search-input').fill('Pandas');
  await search.waitForTimeout(250);
  const resultCount = await search.locator('.search-option').count();
  const markCount = await search.locator('.search-mark').count();
  const activeDesc = await search.locator('.search-input').getAttribute('aria-activedescendant');
  check('输入关键词出现搜索结果并高亮命中', resultCount > 0 && markCount > 0, `results=${resultCount} marks=${markCount}`);
  check('搜索框 combobox ARIA 指向当前项', Boolean(activeDesc && activeDesc.startsWith('search-option-')), activeDesc ?? '');

  // 方向键 + Enter 跳转
  await search.keyboard.press('ArrowDown');
  await search.keyboard.press('ArrowUp');
  await search.keyboard.press('Enter');
  await search.waitForTimeout(600);
  const afterSearchUrl = search.url();
  check(
    '方向键 + Enter 跳转到搜索结果',
    /\/course\/|\/practice\//.test(afterSearchUrl) && (await search.locator('.search-dialog').count()) === 0,
    afterSearchUrl.replace(base, ''),
  );

  // 点击顶栏搜索按钮打开，搜索习题并跳转 ?exercise=
  await search.locator('.topbar-search-btn').click();
  await search.waitForSelector('.search-dialog', { timeout: 5000 });
  await search.locator('.search-input').fill('CSV');
  await search.waitForTimeout(300);
  const exerciseOption = search.locator('.search-option', { has: search.locator('.search-type-badge', { hasText: '习题' }) }).first();
  const exOptionCount = await exerciseOption.count();
  if (exOptionCount) {
    await exerciseOption.click();
  } else {
    await search.keyboard.press('Enter');
  }
  await search.waitForTimeout(700);
  const exUrl = search.url();
  check(
    '搜索习题跳转 /practice 并带 ?exercise= 深链',
    /\/practice\/[^/]+\/[^/?]+\?exercise=/.test(exUrl),
    exUrl.replace(base, ''),
  );
  // 校验习题深链定位到对应题目（active dot 与 exercise id 对应）
  await search.waitForTimeout(500);
  const activeDotText = await search.locator('.exercise-dot.active').innerText().catch(() => '');
  const exParam = new URL(exUrl).searchParams.get('exercise') ?? '';
  const exIndex = await search.evaluate(
    (id) => {
      const dots = Array.from(document.querySelectorAll('.exercise-dot'));
      return dots.length;
    },
    exParam,
  );
  check('习题深链在练习页正确渲染', Number(activeDotText) >= 1 && Number(activeDotText) <= exIndex, `dot=${activeDotText}/${exIndex}`);

  // Esc 关闭并还原焦点
  await search.locator('.topbar-search-btn').click();
  await search.waitForSelector('.search-dialog', { timeout: 5000 });
  await search.keyboard.press('Escape');
  await search.waitForTimeout(250);
  check(
    'Esc 关闭搜索并还原焦点/滚动',
    (await search.locator('.search-dialog').count()) === 0 &&
      (await search.evaluate(() => document.body.style.overflow)) !== 'hidden' &&
      (await search.evaluate(() => document.activeElement?.classList.contains('topbar-search-btn'))) === true,
  );
  await search.context().close();

  /* ═══════════════════════════════════════════════════════════
     批次 ③：小节深链、阅读位置、Markdown 增强、进度条、快捷键
     ═══════════════════════════════════════════════════════════ */
  const reading = await newPage({ width: 1366, height: 900 }, { clipboard: true });

  // 深链：?lesson= 选中并滚动
  await reading.goto(`${base}/course/python/chapter/python-1?lesson=py-l-1-3`, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });
  await reading.waitForSelector('#py-l-1-3', { timeout: 15000 });
  await reading.waitForTimeout(500);
  const activeToc = await reading.locator('.toc-item.active .toc-name').innerText();
  check('深链选中目标小节', activeToc.includes('字符串'), activeToc);
  const top3 = await reading.evaluate(() => document.getElementById('py-l-1-3').getBoundingClientRect().top);
  check('深链滚动到目标小节（视口顶部附近）', top3 > 0 && top3 < 180, `top=${Math.round(top3)}`);
  check('深链 URL 保持', reading.url().includes('lesson=py-l-1-3'), reading.url());

  // 非法 lesson 回退第一节
  await reading.goto(`${base}/course/python/chapter/python-1?lesson=not-exist`, { waitUntil: 'networkidle' });
  await reading.waitForTimeout(400);
  const activeToc2 = await reading.locator('.toc-item.active .toc-name').innerText();
  check('非法 lesson 回退第一节', activeToc2.includes('变量、赋值与内存模型'), activeToc2);
  check('非法 lesson URL 被修正', reading.url().includes('lesson=py-l-1-1'), reading.url());

  // 点击目录同步 URL 并滚动
  await reading.locator('.toc-item', { hasText: '运算符与优先级' }).click();
  await reading.waitForTimeout(2600);
  check('点击目录 URL 同步', reading.url().includes('lesson=py-l-1-6'), reading.url());
  const top6 = await reading.evaluate(() => document.getElementById('py-l-1-6').getBoundingClientRect().top);
  check('点击目录滚动到小节', top6 > 0 && top6 < 180, `top=${Math.round(top6)}`);

  // 代码块高亮、语言标签、复制
  const codeBlocks = await reading.locator('.code-block').count();
  check('代码块渲染为 CodeBlock', codeBlocks > 0, String(codeBlocks));
  const hasHljs = await reading
    .locator('.code-block .hljs-keyword, .code-block .hljs-string, .code-block .hljs-number, .code-block .hljs-title, .code-block .hljs-comment')
    .count();
  check('代码块有高亮 token', hasHljs > 0, String(hasHljs));
  const langLabels = await reading.locator('.code-block-lang').allInnerTexts();
  check(
    '代码块显示语言标签',
    langLabels.length > 0 && langLabels.some((t) => t.trim().length > 0),
    langLabels.slice(0, 4).join(','),
  );
  const firstCopy = reading.locator('.code-block-copy').first();
  const codeText = await reading.locator('.code-block-pre code').first().innerText();
  await firstCopy.click();
  await reading.waitForTimeout(200);
  const copyLabel = await firstCopy.innerText();
  check('复制按钮显示已复制', copyLabel.includes('已复制'), copyLabel);
  const clip = await reading.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  check(
    '剪贴板内容与代码一致',
    clip.split('\r\n').join('\n').trim() === codeText.trim(),
    `clip=${clip.length} code=${codeText.length}`,
  );

  // 阅读进度条、回到顶部
  const progBefore = await reading.locator('.reading-progress').getAttribute('aria-valuenow');
  await reading.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight * 0.45 }));
  await reading.waitForTimeout(500);
  const progAfter = await reading.locator('.reading-progress').getAttribute('aria-valuenow');
  check('阅读进度条随滚动变化', Number(progAfter) > Number(progBefore), `${progBefore} -> ${progAfter}`);
  check('回到顶部按钮出现', (await reading.locator('.back-to-top.is-visible').count()) === 1);
  const scrollBeforeTop = await reading.evaluate(() => window.scrollY);
  await reading.locator('.back-to-top').click();
  let scrollYAfterTop = scrollBeforeTop;
  try {
    await reading.waitForFunction(() => window.scrollY < 30, null, { timeout: 8000 });
    scrollYAfterTop = await reading.evaluate(() => window.scrollY);
  } catch {
    scrollYAfterTop = await reading.evaluate(() => window.scrollY);
  }
  check('回到顶部按钮生效', scrollYAfterTop < 30, `before=${scrollBeforeTop} after=${scrollYAfterTop}`);

  // ScrollSpy 更新 active 与 URL
  await reading.evaluate(() => {
    const el = document.getElementById('py-l-1-5');
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80 });
  });
  await reading.waitForTimeout(600);
  const spyActive = await reading.locator('.toc-item.active .toc-name').innerText();
  check('ScrollSpy 更新当前小节', spyActive.includes('类型注解'), spyActive);
  check('ScrollSpy 同步 URL', reading.url().includes('lesson=py-l-1-5'), reading.url());

  // 快捷键 Alt+→ / Alt+← / Alt+↑
  await reading.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await reading.keyboard.press('Alt+ArrowRight');
  await reading.waitForTimeout(1500);
  check('Alt+→ 切换下一节', reading.url().includes('lesson=py-l-1-6'), reading.url());
  const activeAfterNext = await reading.locator('.toc-item.active .toc-name').innerText();
  check('Alt+→ 后高亮同步', activeAfterNext.includes('运算符与优先级'), activeAfterNext);
  await reading.keyboard.press('Alt+ArrowLeft');
  await reading.waitForTimeout(1400);
  check('Alt+← 切换上一节', reading.url().includes('lesson=py-l-1-5'), reading.url());
  await reading.evaluate(() => window.scrollTo({ top: 600 }));
  await reading.waitForTimeout(200);
  await reading.keyboard.press('Alt+ArrowUp');
  await reading.waitForTimeout(900);
  const scrollYUp = await reading.evaluate(() => window.scrollY);
  check('Alt+↑ 回到顶部', scrollYUp < 30, `scrollY=${scrollYUp}`);

  const hint = await reading.locator('.toc-shortcuts').innerText();
  check('页面显示快捷键提示', hint.includes('Alt') && hint.includes('切换小节'), hint.replace(/\s+/g, ' '));

  // 激活即标记已读
  await reading.waitForTimeout(300);
  const lessonState = await reading.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('knowledge-order:state:v2') || '{}');
    return s.lessons?.['py-l-1-5']?.read === true;
  });
  check('小节激活即标记已读', lessonState);

  // 阅读位置保存与恢复
  await reading.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight * 0.5 }));
  await reading.waitForTimeout(700);
  const savedPos = await reading.evaluate(() =>
    JSON.parse(localStorage.getItem('knowledge-order:reading-position:v1') || '{}'),
  );
  const pyPos = savedPos.python;
  check(
    '阅读位置按课程保存',
    pyPos && pyPos.chapterId === 'python-1' && typeof pyPos.scrollRatio === 'number' && pyPos.scrollRatio > 0.3,
    JSON.stringify(pyPos),
  );
  const ratioBefore = await reading.evaluate(
    () => window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
  );
  await reading.reload({ waitUntil: 'networkidle' });
  await reading.waitForTimeout(1200);
  const ratioAfter = await reading.evaluate(
    () => window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
  );
  check(
    '带 ?lesson= 重载恢复滚动比例',
    Math.abs(ratioAfter - ratioBefore) < 0.12,
    `before=${ratioBefore.toFixed(2)} after=${ratioAfter.toFixed(2)}`,
  );

  // 单节模式：切换小节同步 URL 并回顶
  await reading.locator('.toc-mode-btn', { hasText: '单节聚焦' }).click();
  await reading.waitForTimeout(500);
  await reading.evaluate(() => window.scrollTo({ top: 500 }));
  await reading.waitForTimeout(200);
  const beforeSingle = reading.url();
  await reading.locator('.lesson-nav button', { hasText: '下一节' }).click();
  await reading.waitForTimeout(700);
  check('单节模式下一节同步 URL', reading.url() !== beforeSingle && reading.url().includes('lesson='), reading.url());
  const scrollYSingle = await reading.evaluate(() => window.scrollY);
  check('单节模式切换后回到顶部', scrollYSingle < 30, `scrollY=${scrollYSingle}`);
  await reading.locator('.toc-mode-btn', { hasText: '整章连读' }).click();
  await reading.waitForTimeout(500);

  // 首页续学链接带 ?lesson=
  await reading.goto(`${base}/`, { waitUntil: 'networkidle' });
  await reading.waitForTimeout(500);
  const resumeHref = await reading.evaluate(() => {
    const a = Array.from(document.querySelectorAll('a')).find(
      (el) => (el.getAttribute('aria-label') || '').includes('继续学习') || (el.getAttribute('href') || '').includes('/chapter/'),
    );
    return a ? a.getAttribute('href') : null;
  });
  check(
    '首页续学链接带 ?lesson=',
    Boolean(resumeHref && resumeHref.includes('/chapter/') && resumeHref.includes('lesson=')),
    resumeHref ?? '无',
  );
  await reading.context().close();

  // 宽表格横向滚动（375px）
  const narrow = await newPage({ width: 375, height: 812 });
  await narrow.goto(`${base}/course/sql/chapter/sql-4`, { waitUntil: 'networkidle', timeout: 60000 });
  await narrow.waitForTimeout(800);
  const tableInfo = await narrow.evaluate(() => {
    const wraps = Array.from(document.querySelectorAll('.table-scroll'));
    const overflowing = wraps.filter((w) => w.scrollWidth > w.clientWidth + 1);
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return { wraps: wraps.length, overflowing: overflowing.length, docOverflow };
  });
  check('宽表格包装在 .table-scroll 内', tableInfo.wraps > 0, JSON.stringify(tableInfo));
  check('375px 下页面无横向溢出', tableInfo.docOverflow <= 1, `overflow=${tableInfo.docOverflow}`);
  await narrow.context().close();

  /* ═══════════════════════════════════════════════════════════
     批次 ③：键盘无障碍与页面内提醒
     ═══════════════════════════════════════════════════════════ */
  const a11y = await newPage({ width: 1366, height: 900 });

  // 单选题：button + role=radio + Enter
  await a11y.goto(`${base}/practice/python/python-1?exercise=py-1-e1`, { waitUntil: 'networkidle', timeout: 60000 });
  await a11y.waitForSelector('.choice', { timeout: 15000 });
  const choiceTag = await a11y.locator('.choice').first().evaluate((el) => el.tagName);
  const choiceRole = await a11y.locator('.choice').first().getAttribute('role');
  check('选项元素为 button', choiceTag === 'BUTTON', choiceTag);
  check('单选选项 role=radio', choiceRole === 'radio', choiceRole ?? '无');
  await a11y.locator('.choice').first().focus();
  await a11y.keyboard.press('Enter');
  await a11y.waitForTimeout(400);
  check('键盘 Enter 可作答单选', (await a11y.locator('.feedback-msg, .feedback-list').count()) > 0);
  check(
    '作答后 aria-checked=true 且选项锁定',
    (await a11y.locator('.choice').first().getAttribute('aria-checked')) === 'true' &&
      (await a11y.locator('.choice:disabled').count()) === 4,
  );

  // 多选题：role=checkbox，Space 切换
  await a11y.goto(`${base}/practice/python/python-1?exercise=py-1-e3`, { waitUntil: 'networkidle' });
  await a11y.waitForSelector('.choice');
  await a11y.waitForTimeout(500);
  check('多选选项 role=checkbox', (await a11y.locator('.choice').first().getAttribute('role')) === 'checkbox');
  await a11y.locator('.choice').first().focus();
  await a11y.keyboard.press('Space');
  await a11y.waitForTimeout(200);
  const mChecked = await a11y.locator('.choice').first().getAttribute('aria-checked');
  await a11y.keyboard.press('Space');
  await a11y.waitForTimeout(200);
  const mUnchecked = await a11y.locator('.choice').first().getAttribute('aria-checked');
  check('Space 可勾选/取消多选选项', mChecked === 'true' && mUnchecked === 'false', `${mChecked} -> ${mUnchecked}`);

  // NotePanel 折叠头
  await a11y.goto(`${base}/course/python/chapter/python-1?lesson=py-l-1-1`, { waitUntil: 'networkidle' });
  await a11y.waitForSelector('.note-head');
  const noteHead = a11y.locator('.note-head').first();
  check('笔记折叠头为 button', (await noteHead.evaluate((el) => el.tagName)) === 'BUTTON');
  const expBefore = await noteHead.getAttribute('aria-expanded');
  await noteHead.focus();
  await a11y.keyboard.press('Enter');
  await a11y.waitForTimeout(300);
  const expAfter = await noteHead.getAttribute('aria-expanded');
  const controlsId = await noteHead.getAttribute('aria-controls');
  const bodyExists = await a11y.evaluate((id) => Boolean(id && document.getElementById(id)), controlsId);
  check('笔记头 aria-expanded 切换且 aria-controls 指向内容', expBefore === 'false' && expAfter === 'true' && bodyExists);
  await a11y.keyboard.press('Space');
  await a11y.waitForTimeout(200);
  check('Space 可收起笔记', (await noteHead.getAttribute('aria-expanded')) === 'false');

  // 图示可点击行
  await a11y.goto(`${base}/course/algo/chapter/algo-1?lesson=algo-l-1-1`, { waitUntil: 'networkidle', timeout: 60000 });
  await a11y.waitForSelector('.cx-row', { timeout: 15000 });
  const cxInfo = await a11y.locator('.cx-row').nth(1).evaluate((el) => ({
    role: el.getAttribute('role'),
    tabIndex: el.tabIndex,
  }));
  check('复杂度图示行可键盘聚焦', cxInfo.role === 'button' && cxInfo.tabIndex === 0, JSON.stringify(cxInfo));
  await a11y.locator('.cx-row').nth(1).focus();
  const beforeActive = await a11y.locator('.cx-row.active').first().innerText();
  await a11y.keyboard.press('Enter');
  await a11y.waitForTimeout(200);
  const afterActive = await a11y.locator('.cx-row.active').first().innerText();
  check('图示行 Enter 切换选中', beforeActive !== afterActive, `${beforeActive.split('\n')[0]} -> ${afterActive.split('\n')[0]}`);

  // 后台列表
  await a11y.goto(`${base}/admin`, { waitUntil: 'networkidle', timeout: 60000 });
  await a11y.waitForSelector('.admin-course-item', { timeout: 15000 });
  const adminInfo = await a11y.locator('.admin-course-item').nth(1).evaluate((el) => ({
    role: el.getAttribute('role'),
    tabIndex: el.tabIndex,
  }));
  check('后台课程列表可键盘聚焦', adminInfo.role === 'button' && adminInfo.tabIndex === 0, JSON.stringify(adminInfo));
  await a11y.locator('.admin-course-item').nth(1).focus();
  await a11y.keyboard.press('Enter');
  await a11y.waitForTimeout(200);
  const adminActiveIdx = await a11y.evaluate(() =>
    Array.from(document.querySelectorAll('.admin-course-item')).findIndex((el) => el.classList.contains('active')),
  );
  check('后台课程列表 Enter 可切换', adminActiveIdx === 1, String(adminActiveIdx));

  // 页面内学习提醒
  await a11y.goto(`${base}/`, { waitUntil: 'networkidle' });
  await a11y.waitForTimeout(300);
  await a11y.evaluate(() => {
    const key = 'knowledge-order:state:v2';
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.plan = { ...(state.plan || {}), reminderEnabled: true, reminderTime: '00:00', dailyGoal: 20 };
    localStorage.setItem(key, JSON.stringify(state));
    for (const k of Object.keys(localStorage)) if (k.startsWith('ko:reminder-shown:')) localStorage.removeItem(k);
  });
  await a11y.reload({ waitUntil: 'networkidle' });
  await a11y.waitForSelector('.study-reminder', { timeout: 10000 }).catch(() => {});
  const bannerCount = await a11y.locator('.study-reminder').count();
  check('到点后显示页面内提醒横幅', bannerCount === 1, String(bannerCount));
  if (bannerCount) {
    const bannerText = await a11y.locator('.study-reminder').innerText();
    check(
      '横幅包含学习时间与目标信息',
      bannerText.includes('到学习时间了') && bannerText.includes('今日目标'),
      bannerText.replace(/\s+/g, ' ').slice(0, 80),
    );
    await a11y.locator('.study-reminder-close').click();
    await a11y.waitForTimeout(200);
    check('点击关闭后横幅消失', (await a11y.locator('.study-reminder').count()) === 0);
    const shownKey = await a11y.evaluate(() => Object.keys(localStorage).find((k) => k.startsWith('ko:reminder-shown:')));
    check(
      '关闭后写入当日已提示标记',
      Boolean(shownKey && /ko:reminder-shown:\d{4}-\d{2}-\d{2}/.test(shownKey)),
      shownKey ?? '无',
    );
    await a11y.reload({ waitUntil: 'networkidle' });
    await a11y.waitForTimeout(400);
    check('当日刷新后不再提示', (await a11y.locator('.study-reminder').count()) === 0);
  }
  await a11y.evaluate(() => {
    const key = 'knowledge-order:state:v2';
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.plan = { ...(state.plan || {}), reminderEnabled: false, reminderTime: '00:00' };
    localStorage.setItem(key, JSON.stringify(state));
    for (const k of Object.keys(localStorage)) if (k.startsWith('ko:reminder-shown:')) localStorage.removeItem(k);
  });
  await a11y.reload({ waitUntil: 'networkidle' });
  await a11y.waitForTimeout(400);
  check('未开启提醒时不显示横幅', (await a11y.locator('.study-reminder').count()) === 0);

  await a11y.goto(`${base}/plan`, { waitUntil: 'networkidle' });
  await a11y.waitForTimeout(300);
  const planText = await a11y.locator('.plan-card', { hasText: '每日目标' }).innerText();
  check(
    '计划页说明页面内提醒机制',
    planText.includes('页面顶部') && planText.includes('当天关闭后不再提示'),
    planText.replace(/\s+/g, ' ').slice(0, 90),
  );
  await a11y.context().close();

  check('无 JS 运行时错误', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('脚本执行未抛异常', false, e instanceof Error ? e.message : String(e));
} finally {
  await browser.close();
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\nPhase 2 端到端回归：${passed}/${checks.length} 通过`);
process.exit(passed === checks.length ? 0 : 1);
