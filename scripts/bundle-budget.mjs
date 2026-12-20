/**
 * 首屏 JS 体积预算：读取 dist/index.html，统计入口脚本与全部 modulepreload 的 JS 体积。
 *
 * 用法：node scripts/bundle-budget.mjs
 * 断言：首屏 JS 原始字节合计 < BUDGET（1,000,000 字节，约 0.95 MiB）。
 * 依赖：先执行 `pnpm build` 生成 dist/。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');
const indexPath = join(distDir, 'index.html');
const BUDGET = 1_000_000;

if (!existsSync(indexPath)) {
  console.error('未找到 dist/index.html，请先运行 pnpm build');
  process.exit(1);
}

const html = readFileSync(indexPath, 'utf8');
const urls = new Set();
for (const m of html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)) urls.add(m[1]);
for (const m of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)) {
  if (/\.m?js(\?|$)/.test(m[1])) urls.add(m[1]);
}

const rows = [];
let total = 0;
for (const url of urls) {
  const rel = url.replace(/^\//, '').split('?')[0];
  const file = join(distDir, rel);
  if (!existsSync(file)) {
    console.error(`index.html 引用的文件不存在：${rel}`);
    process.exit(1);
  }
  const size = statSync(file).size;
  total += size;
  rows.push({ rel, size });
}
rows.sort((a, b) => b.size - a.size);

console.log('首屏 JS（index.html 入口 + modulepreload）：');
for (const r of rows) {
  console.log(`  ${r.rel.padEnd(52)} ${String(r.size).padStart(10)} 字节  (${(r.size / 1024).toFixed(1)} KiB)`);
}
console.log(`  ${'合计'.padEnd(50)} ${String(total).padStart(10)} 字节  (${(total / 1024).toFixed(1)} KiB)`);
console.log(`预算上限：${BUDGET} 字节`);

if (total >= BUDGET) {
  console.error(`✗ 首屏 JS 超出预算：${total} >= ${BUDGET}`);
  process.exit(1);
}
console.log(`✓ 首屏 JS 在预算内：${total} < ${BUDGET}`);
