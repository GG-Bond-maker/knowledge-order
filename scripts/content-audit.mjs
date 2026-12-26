/**
 * 直接读取 content-data/courses/*.json 进行全量结构统计与内容防回归检查。
 * 用法：node scripts/content-audit.mjs
 */
import { build } from 'esbuild';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runPhase1Checks } from './phase1-content-checks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.tmp-audit');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'datasets.mjs');

await build({
  stdin: {
    contents: `
export { RETAIL_DATASET } from './src/engine/datasets.ts';
export { BIZ_DATASET } from './src/engine/bizData.ts';
`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
  logLevel: 'error',
  define: { 'import.meta.env': '{}' },
  external: [],
});

const mod = await import(pathToFileURL(outFile).href);
const { RETAIL_DATASET, BIZ_DATASET } = mod;

const coursesDir = join(root, 'content-data', 'courses');
const COURSES = readdirSync(coursesDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(coursesDir, f), 'utf8')));

function validateContent(courses = COURSES) {
  const errors = [];
  const ids = new Set();
  const add = (id, label) => {
    if (ids.has(id)) errors.push(`${label} id 重复：${id}`);
    ids.add(id);
  };
  const courseIds = new Set(courses.map((c) => c.id));
  const validRoles = new Set(['core', 'track', 'quick']);
  for (const course of courses) {
    add(course.id, '课程');
    if (course.role !== undefined && !validRoles.has(course.role)) {
      errors.push(`课程 role 非法：${course.id}（${String(course.role)}）`);
    }
    if (course.equivalentTo !== undefined) {
      if (!Array.isArray(course.equivalentTo) || course.equivalentTo.length === 0) {
        errors.push(`课程 equivalentTo 必须是非空数组：${course.id}`);
      } else {
        const seen = new Set();
        for (const eq of course.equivalentTo) {
          const target = eq?.courseId;
          if (typeof target !== 'string' || !courseIds.has(target)) {
            errors.push(`课程 ${course.id}.equivalentTo 指向不存在的课程：${String(target)}`);
          } else if (target === course.id) {
            errors.push(`课程 ${course.id}.equivalentTo 不能指向自身`);
          } else if (seen.has(target)) {
            errors.push(`课程 ${course.id}.equivalentTo 重复：${target}`);
          }
          if (typeof target === 'string') seen.add(target);
          if (eq?.reason !== undefined && (typeof eq.reason !== 'string' || !eq.reason.trim())) {
            errors.push(`课程 ${course.id}.equivalentTo 的 reason 必须是非空字符串`);
          }
        }
      }
    }
    if (course.universityRef !== undefined) {
      const ref = course.universityRef;
      if (!ref || typeof ref !== 'object' || Array.isArray(ref)) {
        errors.push(`课程 universityRef 必须是对象：${course.id}`);
      } else {
        if (typeof ref.university !== 'string' || !ref.university.trim()) {
          errors.push(`课程 ${course.id}.universityRef.university 不能为空`);
        }
        if (typeof ref.course !== 'string' || !ref.course.trim()) {
          errors.push(`课程 ${course.id}.universityRef.course 不能为空`);
        }
        if (ref.textbook !== undefined && (typeof ref.textbook !== 'string' || !ref.textbook.trim())) {
          errors.push(`课程 ${course.id}.universityRef.textbook 必须是非空字符串`);
        }
        if (ref.url !== undefined && (typeof ref.url !== 'string' || !/^https:\/\//.test(ref.url))) {
          errors.push(`课程 ${course.id}.universityRef.url 必须以 https:// 开头`);
        }
      }
    }
    (course.chapters ?? []).forEach((ch) => {
      add(ch.id, '章节');
      (ch.lessons ?? []).forEach((l) => add(l.id, '小节'));
      (ch.exercises ?? []).forEach((e) => {
        add(e.id, '习题');
        if (e.type === 'fill' && !e.blanks?.length) errors.push(`填空题缺少答案：${e.id}`);
        if (e.type === 'code' && !e.tests) errors.push(`编程题缺少测试：${e.id}`);
        if (e.type === 'code' && (typeof e.answer !== 'string' || !e.answer.trim())) {
          errors.push(`编程题缺少参考答案 answer：${e.id}`);
        }
        if (e.type === 'judge' && typeof e.answer !== 'boolean') {
          errors.push(`判断题 answer 必须是布尔值：${e.id}`);
        }
        if ((e.type === 'single' || e.type === 'multiple') && !e.options?.length) errors.push(`选择题缺少选项：${e.id}`);
        if (
          (e.type === 'single' || e.type === 'multiple') &&
          e.options?.some((o) => !o || 'label' in o || typeof o.text !== 'string' || !o.text.trim())
        ) {
          errors.push(`选择题选项字段不合法（禁止 label，必须含非空 text）：${e.id}`);
        }
        if (e.type === 'sql' && !e.referenceSql) errors.push(`SQL 题缺少参考查询：${e.id}`);
        if (
          e.hints !== undefined &&
          (!Array.isArray(e.hints) ||
            e.hints.length !== 3 ||
            e.hints.some((h) => typeof h !== 'string' || !h.trim() || h.length > 2000))
        ) {
          errors.push(`习题 hints 必须是 3 条非空且不超过 2000 字的提示：${e.id}`);
        }
      });
    });
  }
  return errors;
}

const TYPE_LABEL = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  fill: '填空',
  code: '编程',
  sql: 'SQL',
  open: '简答',
};

let totalCh = 0;
let totalLesson = 0;
let totalEx = 0;
const grandTypes = {};
const rows = [];

for (const c of COURSES) {
  const types = {};
  let lessons = 0;
  let exercises = 0;
  for (const ch of c.chapters) {
    lessons += ch.lessons.length;
    exercises += ch.exercises.length;
    for (const e of ch.exercises) types[e.type] = (types[e.type] ?? 0) + 1;
  }
  Object.entries(types).forEach(([k, v]) => (grandTypes[k] = (grandTypes[k] ?? 0) + v));
  totalCh += c.chapters.length;
  totalLesson += lessons;
  totalEx += exercises;
  rows.push({ title: c.title, chapters: c.chapters.length, lessons, exercises, types });
}

const pad = (s, n, right = false) => {
  // 中文按 2 个宽度计算
  const width = (str) => [...str].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
  const gap = Math.max(0, n - width(s));
  return right ? ' '.repeat(gap) + s : s + ' '.repeat(gap);
};

console.log('\n课程规模统计');
console.log('─'.repeat(96));
console.log(pad('课程', 22) + pad('章节', 6, true) + pad('知识点', 8, true) + pad('习题', 6, true) + '   题型分布');
for (const r of rows) {
  const dist = Object.entries(r.types)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${TYPE_LABEL[k] ?? k}${v}`)
    .join(' · ');
  console.log(
    pad(r.title, 22) + pad(String(r.chapters), 6, true) + pad(String(r.lessons), 8, true) + pad(String(r.exercises), 6, true) + '   ' + dist,
  );
}
console.log('─'.repeat(96));
console.log(
  `合计：${COURSES.length} 门课程 · ${totalCh} 章 · ${totalLesson} 个知识点 · ${totalEx} 道习题`,
);
console.log(
  '题型合计：' + Object.entries(grandTypes).map(([k, v]) => `${TYPE_LABEL[k] ?? k} ${v}`).join(' · '),
);

const errors = validateContent();
console.log('');
if (errors.length) {
  console.log(`⚠ 内容校验发现 ${errors.length} 个问题：`);
  errors.slice(0, 30).forEach((e) => console.log('  - ' + e));
  process.exitCode = 1;
} else {
  console.log('✓ 内容校验通过（id 唯一、必填字段齐全）');
}

// 额外体检：每题是否有解析、选择题答案是否在选项中
const issues = [];
for (const c of COURSES) {
  for (const ch of c.chapters) {
    for (const e of ch.exercises) {
      if (!e.explanation) issues.push(`${e.id} 缺少 explanation`);
      if (e.type === 'single' && !e.options.some((o) => o.value === e.answer)) issues.push(`${e.id} 单选答案不在选项中`);
      if (e.type === 'multiple') {
        const bad = e.answer.filter((a) => !e.options.some((o) => o.value === a));
        if (bad.length) issues.push(`${e.id} 多选答案 ${bad.join(',')} 不在选项中`);
        if (!e.answer.length) issues.push(`${e.id} 多选答案为空`);
      }
      if (e.type === 'fill' && (!e.blanks || !e.blanks.length)) issues.push(`${e.id} 填空缺少答案`);
      if (e.type === 'code' && !e.tests) issues.push(`${e.id} 编程题缺少测试`);
      if (e.type === 'sql' && !e.referenceSql) issues.push(`${e.id} SQL 题缺少参考查询`);
    }
  }
}
if (issues.length) {
  console.log(`\n⚠ 题目体检发现 ${issues.length} 个问题：`);
  issues.slice(0, 30).forEach((i) => console.log('  - ' + i));
} else {
  console.log('✓ 题目体检通过（解析齐全、答案合法）');
}

console.log('\nPhase 1 防回归检查');
console.log('─'.repeat(96));
await runPhase1Checks({ root, COURSES, RETAIL_DATASET, BIZ_DATASET });

rmSync(outDir, { recursive: true, force: true });
