/**
 * 把 src/data/courseMeta.ts 的课程元数据（role / equivalentTo / universityRef）
 * 定点补丁到 content-data/courses/*.json。
 *
 * 设计要点：
 *  - 只写入三个顶层键，绝不触碰 chapters、updatedAt 等任何其它内容；
 *  - 值直接取自 esbuild 编译后的 COURSE_META 对象，保证与 TS 侧 JSON.stringify 完全一致；
 *  - 文本无变化时不写盘（幂等）；
 *  - `--check` 只检查「JSON 三个键是否与 COURSE_META 一致」，漂移时退出码 1（供守卫调用）。
 *
 * 用法：
 *   node scripts/apply-course-meta.mjs            # 写入补丁
 *   node scripts/apply-course-meta.mjs --check    # 仅检查是否漂移
 */
import { build } from 'esbuild';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const tmp = join(root, '.tmp-meta');
mkdirSync(tmp, { recursive: true });
const outFile = join(tmp, 'meta.mjs');

let COURSE_META;
try {
  await build({
    entryPoints: [join(root, 'src/data/courseMeta.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
    logLevel: 'error',
    define: { 'import.meta.env': '{}' },
  });
  ({ COURSE_META } = await import(pathToFileURL(outFile).href));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const coursesDir = join(root, 'content-data', 'courses');
const files = readdirSync(coursesDir)
  .filter((f) => f.endsWith('.json'))
  .sort();
const jsonIds = new Set(files.map((f) => f.replace(/\.json$/, '')));
const metaIds = Object.keys(COURSE_META);

const missingMeta = [...jsonIds].filter((id) => !COURSE_META[id]);
const missingJson = metaIds.filter((id) => !jsonIds.has(id));
if (missingMeta.length || missingJson.length) {
  console.error('COURSE_META 与 content-data/courses/*.json 的课程集合不一致：');
  missingMeta.forEach((id) => console.error(`  JSON 有但 COURSE_META 缺失：${id}`));
  missingJson.forEach((id) => console.error(`  COURSE_META 有但 JSON 缺失：${id}`));
  process.exit(1);
}

let changed = 0;
let unchanged = 0;
const drifted = [];

for (const file of files) {
  const fp = join(coursesDir, file);
  const before = readFileSync(fp, 'utf8');
  const obj = JSON.parse(before);
  const meta = COURSE_META[obj.id];
  // 只处理这三个顶层键：先删后写，保证键序与 COURSE_META 一致且不残留旧值
  delete obj.role;
  delete obj.equivalentTo;
  delete obj.universityRef;
  obj.role = meta.role;
  if (meta.equivalentTo && meta.equivalentTo.length) obj.equivalentTo = meta.equivalentTo;
  if (meta.universityRef) obj.universityRef = meta.universityRef;
  const after = JSON.stringify(obj, null, 2);
  if (after === before) {
    unchanged += 1;
    continue;
  }
  if (checkOnly) {
    drifted.push(file);
    continue;
  }
  writeFileSync(fp, after, 'utf8');
  changed += 1;
}

if (checkOnly) {
  if (drifted.length) {
    console.error(
      `✗ ${drifted.length} 份课程 JSON 的元数据与 COURSE_META 不一致：${drifted.slice(0, 10).join(', ')}${
        drifted.length > 10 ? ' …' : ''
      }`,
    );
    console.error('  请运行：node scripts/apply-course-meta.mjs');
    process.exit(1);
  }
  console.log(`✓ ${files.length} 份课程 JSON 的元数据与 COURSE_META 一致`);
} else {
  console.log(`✓ 元数据补丁完成：更新 ${changed} 份，未变化 ${unchanged} 份（共 ${files.length} 门课程）`);
}
