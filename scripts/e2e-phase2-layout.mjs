/**
 * Phase 2 批次 ① 回归：主题 token、CSS 作用域、移动端抽屉、桌面折叠、精确路由高亮。
 *
 * 用法：node scripts/e2e-phase2-layout.mjs [baseUrl]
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

const groupByTitle = (page, title) =>
  page
    .locator('.nav-group')
    .filter({ has: page.locator('.nav-group-title', { hasText: new RegExp(`^${title}$`) }) })
    .first();

try {
  /* ─────────── 桌面端：精确高亮与折叠 ─────────── */
  const desktop = await newPage({ width: 1440, height: 900 });

  // 前缀碰撞：python-foundations-data 不应高亮 data 学科的 python
  await desktop.goto(`${base}/course/python-foundations-data`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.sidebar-nav', { timeout: 30000 });
  await desktop.waitForTimeout(400);
  const activeHrefs = await desktop.locator('.nav-sub-item.active').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  check(
    '打开 /course/python-foundations-data 仅高亮自身课程',
    activeHrefs.includes('/course/python-foundations-data') &&
      !activeHrefs.includes('/course/python'),
    activeHrefs.join(', '),
  );
  const dataGroup = groupByTitle(desktop, '数据分析');
  if (!(await dataGroup.locator('.nav-group-head').evaluate((el) => el.classList.contains('active')))) {
    await dataGroup.locator('.nav-group-head').click();
    await desktop.waitForTimeout(250);
  }
  const pythonLinkClass = await dataGroup.locator('a.nav-sub-item[href="/course/python"]').getAttribute('class');
  check('data 学科的 python 课程未被误高亮', !(pythonLinkClass ?? '').split(/\s+/).includes('active'));

  // cs146s-w1 与 cs146s-w10 前缀碰撞
  await desktop.goto(`${base}/course/cs146s-w10`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForTimeout(400);
  const activeHrefs2 = await desktop.locator('.nav-sub-item.active').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  check(
    '打开 /course/cs146s-w10 不高亮 cs146s-w1',
    activeHrefs2.includes('/course/cs146s-w10') && !activeHrefs2.includes('/course/cs146s-w1'),
    activeHrefs2.join(', '),
  );

  // /learning-map/quant 不应高亮 AI 大模型组
  await desktop.goto(`${base}/learning-map/quant`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForTimeout(400);
  const activeGroupTitles = await desktop.locator('.nav-group-head.active .nav-group-title').allInnerTexts();
  check(
    '/learning-map/quant 仅高亮量化交易分组',
    activeGroupTitles.length === 1 && activeGroupTitles[0] === '量化交易',
    activeGroupTitles.join(', '),
  );
  const llmGroup = groupByTitle(desktop, '人工智能 · 大模型');
  if (!(await llmGroup.locator('.nav-group-head').evaluate((el) => el.classList.contains('active')))) {
    await llmGroup.locator('.nav-group-head').click();
    await desktop.waitForTimeout(250);
  }
  const llmMapClass = await llmGroup.locator('a.nav-sub-map[href="/learning-map"]').getAttribute('class');
  check(
    '/learning-map/quant 不高亮「大模型学习地图」入口',
    !(llmMapClass ?? '').split(/\s+/).includes('active'),
    llmMapClass ?? '',
  );

  // 桌面折叠
  await desktop.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.sidebar-nav', { timeout: 30000 });
  const collapseBtn = desktop.locator('.topbar-menu-btn-desktop');
  check('桌面端显示折叠按钮', await collapseBtn.isVisible());
  await collapseBtn.click();
  await desktop.waitForTimeout(350);
  const collapsedClass = await desktop.locator('.app-shell').getAttribute('class');
  const collapsedWidth = await desktop.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
  check(
    '点击后侧栏折叠（宽度归零）',
    (collapsedClass ?? '').includes('sidebar-collapsed') && collapsedWidth <= 2,
    `width=${collapsedWidth}`,
  );
  await desktop.reload({ waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.sidebar-nav', { timeout: 30000 });
  const persistedClass = await desktop.locator('.app-shell').getAttribute('class');
  check('折叠状态刷新后持久化', (persistedClass ?? '').includes('sidebar-collapsed'));
  await desktop.locator('.topbar-menu-btn-desktop').click();
  await desktop.waitForTimeout(350);
  const expandedWidth = await desktop.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().width);
  check('再次点击恢复展开', expandedWidth > 150, `width=${expandedWidth}`);

  // 品牌标题可点击回首页
  await desktop.goto(`${base}/stats`, { waitUntil: 'networkidle', timeout: 90000 });
  const brandTitleTag = await desktop.locator('.topbar-title').evaluate((el) => el.tagName);
  await desktop.locator('.topbar-title').click();
  await desktop.waitForTimeout(500);
  check('顶栏标题为链接且可回首页', brandTitleTag === 'A' && new URL(desktop.url()).pathname === '/', desktop.url());

  /* ─────────── 主题：--bg-soft 与系统深色模式图示可读性 ─────────── */
  const themeInfo = await desktop.evaluate(() => {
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
  check('--bg-soft 已定义且可解析为颜色', Boolean(themeInfo.bgSoft) && themeInfo.softBg !== 'rgba(0, 0, 0, 0)', JSON.stringify(themeInfo));
  check('--db-* token 不再泄漏到 :root', themeInfo.rootDbPrimary === '', themeInfo.rootDbPrimary);

  await desktop.emulateMedia({ colorScheme: 'dark' });
  await desktop.goto(`${base}/course/algo/chapter/algo-1?lesson=algo-l-1-1`, {
    waitUntil: 'networkidle',
    timeout: 90000,
  });
  await desktop.waitForSelector('.diagram-block', { timeout: 30000 });
  const diagramStyles = await desktop.locator('.diagram-block').first().evaluate((el) => {
    const s = getComputedStyle(el);
    const title = el.querySelector('.diagram-title');
    return {
      backgroundImage: s.backgroundImage,
      backgroundColor: s.backgroundColor,
      titleColor: title ? getComputedStyle(title).color : '',
    };
  });
  const darkGradient = diagramStyles.backgroundImage.includes('rgb(19, 26, 38)') ||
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
  await desktop.emulateMedia({ colorScheme: 'light' });

  /* ─────────── CSS 作用域：首页与大屏 KPI 互不覆盖 ─────────── */
  await desktop.goto(`${base}/dashboard`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.dash-kpi', { timeout: 30000 });
  const dashKpi = await desktop.locator('.dash-kpi-value').first().evaluate((el) => {
    const s = getComputedStyle(el);
    const icon = el.closest('.dash-kpi')?.querySelector('.dash-kpi-icon');
    return {
      valueFont: s.fontSize,
      iconDisplay: icon ? getComputedStyle(icon).display : '',
      iconWidth: icon ? getComputedStyle(icon).width : '',
    };
  });
  check(
    '/dashboard 的 .dash-kpi-value 使用大屏样式（21px）',
    dashKpi.valueFont === '21px',
    JSON.stringify(dashKpi),
  );
  check(
    '/dashboard 的 .dash-kpi-icon 未被首页 32px 网格样式覆盖',
    dashKpi.iconDisplay !== 'grid' && dashKpi.iconWidth !== '32px',
    JSON.stringify(dashKpi),
  );

  await desktop.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await desktop.waitForSelector('.dark-dashboard .dash-kpi-icon', { timeout: 30000 });
  const homeKpi = await desktop.locator('.dark-dashboard .dash-kpi-value').first().evaluate((el) => {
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
  const dbTokenInHome = await desktop
    .locator('.dark-dashboard')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--db-primary').trim());
  check('--db-* token 在 .dark-dashboard 内生效', dbTokenInHome === '#6366f1', dbTokenInHome);
  await desktop.close();

  /* ─────────── 移动端抽屉 ─────────── */
  const mobile = await newPage({ width: 390, height: 844 });
  await mobile.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 90000 });
  await mobile.waitForSelector('.topbar-menu-btn-mobile', { timeout: 30000 });
  const menuBtn = mobile.locator('.topbar-menu-btn-mobile');
  check('移动端显示汉堡按钮', await menuBtn.isVisible());
  check('移动端桌面折叠按钮隐藏', !(await mobile.locator('.topbar-menu-btn-desktop').isVisible()));
  const closedBox = await mobile.locator('.sidebar').evaluate((el) => {
    const s = getComputedStyle(el);
    return { visibility: s.visibility, open: el.classList.contains('open') };
  });
  check('初始状态抽屉隐藏', !closedBox.open && closedBox.visibility === 'hidden', JSON.stringify(closedBox));

  await menuBtn.click();
  await mobile.waitForTimeout(350);
  const openBox = await mobile.locator('.sidebar').evaluate((el) => {
    const s = getComputedStyle(el);
    return { visibility: s.visibility, open: el.classList.contains('open'), x: el.getBoundingClientRect().x };
  });
  check('点击汉堡按钮抽屉滑出', openBox.open && openBox.visibility === 'visible' && openBox.x >= -1, JSON.stringify(openBox));
  check('抽屉遮罩出现', (await mobile.locator('.sidebar-backdrop').count()) === 1);
  check('抽屉打开时锁定背景滚动', (await mobile.evaluate(() => document.body.style.overflow)) === 'hidden');
  check('抽屉按钮 aria-expanded=true', (await menuBtn.getAttribute('aria-expanded')) === 'true');

  // 点击抽屉内导航项后跳转并自动关闭
  await mobile.locator('.sidebar a.nav-item[href="/stats"]').click();
  await mobile.waitForTimeout(600);
  check('抽屉内导航可正常跳转', new URL(mobile.url()).pathname === '/stats', mobile.url());
  const afterNav = await mobile.locator('.sidebar').evaluate((el) => ({
    open: el.classList.contains('open'),
    visibility: getComputedStyle(el).visibility,
  }));
  check('路由变化后抽屉自动关闭', !afterNav.open && afterNav.visibility === 'hidden', JSON.stringify(afterNav));
  check('背景滚动已恢复', (await mobile.evaluate(() => document.body.style.overflow)) !== 'hidden');

  // Esc 关闭
  await menuBtn.click();
  await mobile.waitForTimeout(300);
  await mobile.keyboard.press('Escape');
  await mobile.waitForTimeout(350);
  check('按 Esc 关闭抽屉', (await mobile.locator('.sidebar.open').count()) === 0);

  // 点遮罩关闭
  await menuBtn.click();
  await mobile.waitForTimeout(300);
  await mobile.locator('.sidebar-backdrop').click({ position: { x: 350, y: 400 } });
  await mobile.waitForTimeout(350);
  check('点击遮罩关闭抽屉', (await mobile.locator('.sidebar.open').count()) === 0);
  await mobile.close();

  check('无 JS 运行时错误', errors.length === 0, errors.slice(0, 2).join(' | '));
} finally {
  await browser.close();
}

const pass = checks.filter((item) => item.ok).length;
console.log(`\n结果：${pass}/${checks.length} 通过`);
process.exitCode = pass === checks.length ? 0 : 1;
