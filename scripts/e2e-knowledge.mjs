import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:5173';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

const checks = [];
const check = (name, condition, detail = '') => {
  checks.push({ name, ok: Boolean(condition) });
  console.log(`${condition ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

const saveButton = () => page.getByRole('button', { name: '保存条目' });
const newButton = () => page.getByRole('button', { name: /新建条目/ }).first();

await page.goto(`${base}/knowledge`, { waitUntil: 'networkidle', timeout: 90000 });
await page.waitForSelector('.knowledge-page', { timeout: 30000 });
check('知识库页面渲染', (await page.locator('.knowledge-page').count()) > 0);
check('空状态提供新建入口', (await page.locator('.knowledge-empty').count()) > 0);
check('侧边栏有知识库入口', (await page.locator('a[href="/knowledge"]').count()) > 0);

await newButton().click();
await page.waitForSelector('.knowledge-editor');
await page.locator('.knowledge-title-input').fill('Attention 速记');
await page
  .locator('.knowledge-editor-textarea')
  .fill('Self-attention 的核心是 query 与 key 的相似度。\n\n- QK 点积\n- softmax 归一化');
await page.locator('#knowledge-tags').fill('Transformer, 注意力');
await saveButton().click();
await page.waitForTimeout(350);
check('新建知识条目', (await page.locator('.knowledge-list-title', { hasText: 'Attention 速记' }).count()) > 0);
check('标签已保存', (await page.locator('.knowledge-detail-meta .knowledge-tag').count()) === 2);

const search = page.getByRole('searchbox', { name: '搜索知识条目' });
await search.fill('softmax');
check('按正文搜索命中', (await page.locator('.knowledge-list-item').count()) === 1);
await search.fill('不存在的关键词');
check('空搜索结果有恢复提示', (await page.getByText('没有匹配的条目').count()) > 0);
await page.locator('.knowledge-list-empty').getByRole('button', { name: '清除筛选' }).click();
await page.waitForTimeout(200);

await newButton().click();
await page.locator('.knowledge-title-input').fill('KV Cache');
await page
  .locator('.knowledge-editor-textarea')
  .fill('推理时缓存历史 key/value，避免每生成一个 token 都重复计算历史注意力。');
await page.locator('#knowledge-tags').fill('推理优化');
await page.locator('.knowledge-check').filter({ hasText: 'Attention 速记' }).locator('input').check();
await saveButton().click();
await page.waitForTimeout(350);
check('关联条目已保存', (await page.locator('.knowledge-relation-item', { hasText: 'Attention 速记' }).count()) > 0);

await page.locator('.knowledge-relation-item').filter({ hasText: 'Attention 速记' }).click();
await page.waitForTimeout(250);
const backlinkSection = page.locator('.knowledge-relation').filter({ hasText: '被引用' });
check('反向链接可见', (await backlinkSection.getByText('KV Cache').count()) > 0);

await page.goto(`${base}/course/python/chapter/python-1`, { waitUntil: 'networkidle', timeout: 90000 });
await page.waitForSelector('.note-panel', { timeout: 30000 });
const notePanel = page.locator('.note-panel').first();
await notePanel.locator('.note-head').click();
await notePanel.locator('.note-textarea').fill('变量名是标签，不是盒子；真正的内容在内存对象里。');
await notePanel.getByRole('button', { name: /保存笔记/ }).click();
await page.waitForTimeout(500);
await notePanel.getByRole('button', { name: '存入知识库' }).click();
await page.waitForTimeout(500);
check('学习笔记可存入知识库', (await notePanel.getByText('已存入知识库').count()) > 0);

await page.goto(`${base}/knowledge`, { waitUntil: 'networkidle' });
await page.waitForSelector('.knowledge-list-item');
const imported = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('knowledge-order:state:v2') || '{}');
  return Object.values(state.knowledge || {}).find((entry) => entry.originNoteId);
});
check('知识库保存了笔记来源', Boolean(imported?.source?.courseId === 'python'));
if (imported) {
  await page.locator('.knowledge-list-item').filter({ hasText: imported.title }).first().click();
  await page.waitForTimeout(250);
  const sourceHref = await page.locator('.knowledge-source-banner a').getAttribute('href');
  const sourceText = await page.locator('.knowledge-source-banner a').innerText();
  check(
    '课程回链可用',
    Boolean(sourceHref && sourceHref.startsWith('/course/python/chapter/python-1')),
    sourceHref ?? '无',
  );
  check('课程回链显示课程标题', sourceText.includes('Python 数据分析基础'), sourceText);
}

const countBeforeReload = await page.locator('.knowledge-list-item').count();
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.knowledge-list-item');
check('刷新后条目仍在', (await page.locator('.knowledge-list-item').count()) === countBeforeReload);
check('无 JS 运行时错误', errors.length === 0, errors.slice(0, 2).join(' | '));

await page.screenshot({ path: 'qa/45-knowledge.png', fullPage: true });
await browser.close();
const pass = checks.filter((item) => item.ok).length;
console.log(`\n结果：${pass}/${checks.length} 通过`);
process.exitCode = pass === checks.length ? 0 : 1;
