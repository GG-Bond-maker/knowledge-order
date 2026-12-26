/**
 * 阶段 2 专项自动检查脚本
 *
 * 用法：node scripts/stage2-guards.mjs
 *
 * 覆盖：
 *   1. JSON 唯一内容源：src/content 与 scripts/sync-content.mjs 已移除，无残留导入
 *   2. 课程元数据齐全：74 门课均具备合法 track / level / outcomes / prerequisites / estimatedHours / status
 *   3. 全站术语表：content-data/glossary.json 合法且 id 唯一
 *   4. 重复课程合并方案：docs/merge-plan.md 存在且覆盖关键重叠组
 *   5. Mermaid 与基础设施：mermaid 已安装、Markdown 懒加载 MermaidDiagram / StepPlayer / TermBadge
 *   6. 章节 80% 达标判定：unit test chapterMasteryStatus（79% 未达标、80% 无项目达标、80% 项目未通过未达标、80% 项目通过达标）
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
let fail = 0;

function check(name, cond, detail = '') {
  if (cond) {
    pass += 1;
    console.log(`✓ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    fail += 1;
    console.log(`✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function walkFiles(dir, exts, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkFiles(full, exts, out);
    else if (exts.some((ext) => name.endsWith(ext))) out.push(full);
  }
  return out;
}

/* ───────────── 1. JSON 唯一内容源 ───────────── */

check('JSON 唯一源：src/content 已删除', !existsSync(join(root, 'src', 'content')));
check('JSON 唯一源：scripts/sync-content.mjs 已删除', !existsSync(join(root, 'scripts', 'sync-content.mjs')));

const srcFiles = walkFiles(join(root, 'src'), ['.ts', '.tsx']);
const scriptFiles = walkFiles(join(root, 'scripts'), ['.mjs']).filter((f) => {
  const norm = f.replace(/\\/g, '/');
  return (
    !norm.includes('/scripts/maintenance/') &&
    !norm.endsWith('stage2-guards.mjs') &&
    !norm.endsWith('phase3-guards.mjs') &&
    !norm.endsWith('phase4-guards.mjs')
  );
});
const staleRefs = [];
for (const f of [...srcFiles, ...scriptFiles]) {
  const txt = readFileSync(f, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  if (/from\s+['"][^'"]*\/content(?:\/index|\/|['"])/.test(txt) || txt.includes('src/content/index.ts')) {
    staleRefs.push(f.replace(root, ''));
  }
}
check('JSON 唯一源：src/ 与 scripts/ 无残留 src/content 引用', staleRefs.length === 0, staleRefs.join(', ') || '0 files');

/* ───────────── 2. 课程元数据齐全 ───────────── */

const coursesDir = join(root, 'content-data', 'courses');
const files = readdirSync(coursesDir).filter((f) => f.endsWith('.json')).sort();
const courses = files.map((f) => JSON.parse(readFileSync(join(coursesDir, f), 'utf8')));
const courseIds = new Set(courses.map((c) => c.id));
const validTracks = new Set(['foundation', 'data-analysis', 'ai-app', 'llm-theory', 'elective']);
const validLevels = new Set(['beginner', 'intermediate', 'topic']);
const validStatuses = new Set(['published', 'draft']);

const metaIssues = [];
for (const c of courses) {
  if (!validTracks.has(c.track)) metaIssues.push(`${c.id}.track 非法: ${c.track}`);
  if (!validLevels.has(c.level)) metaIssues.push(`${c.id}.level 非法: ${c.level}`);
  if (!validStatuses.has(c.status)) metaIssues.push(`${c.id}.status 非法: ${c.status}`);
  if (!Array.isArray(c.outcomes) || c.outcomes.length === 0 || c.outcomes.some((o) => typeof o !== 'string' || !o.trim())) {
    metaIssues.push(`${c.id}.outcomes 缺失或为空`);
  }
  if (typeof c.estimatedHours !== 'number' || !(c.estimatedHours > 0)) {
    metaIssues.push(`${c.id}.estimatedHours 非法: ${c.estimatedHours}`);
  }
  for (const p of c.prerequisites ?? []) {
    if (!courseIds.has(p)) metaIssues.push(`${c.id}.prerequisites 指向不存在的课程: ${p}`);
  }
}
check(
  `课程元数据：全部 ${courses.length} 门课具备合法 track/level/outcomes/prerequisites/estimatedHours/status`,
  metaIssues.length === 0,
  metaIssues.slice(0, 5).join('；') || 'OK',
);

/* ───────────── 3. 全站术语表 ───────────── */

const glossaryPath = join(root, 'content-data', 'glossary.json');
let glossaryOk = false;
let glossaryDetail = '';
if (existsSync(glossaryPath)) {
  try {
    const g = JSON.parse(readFileSync(glossaryPath, 'utf8'));
    const ids = new Set();
    let dup = 0;
    let bad = 0;
    for (const t of g.terms ?? []) {
      if (ids.has(t.id)) dup += 1;
      ids.add(t.id);
      if (!t.id || !t.term || !t.category || !t.summary || !t.explanation) bad += 1;
    }
    glossaryOk = Array.isArray(g.terms) && g.terms.length >= 10 && dup === 0 && bad === 0;
    glossaryDetail = `terms=${g.terms?.length ?? 0}, dup=${dup}, bad=${bad}`;
  } catch (e) {
    glossaryDetail = e instanceof Error ? e.message : String(e);
  }
}
check('全站术语表：content-data/glossary.json 合法且 id 唯一', glossaryOk, glossaryDetail);

/* ───────────── 4. 合并方案文档 ───────────── */

const mergePlanPath = join(root, 'docs', 'merge-plan.md');
const mergePlan = existsSync(mergePlanPath) ? readFileSync(mergePlanPath, 'utf8') : '';
check(
  '合并方案：docs/merge-plan.md 存在且覆盖核心重叠组',
  ['python-foundations-data', 'deep-learning', 'python-agent-development', 'quant-xquant'].every((k) =>
    mergePlan.includes(k),
  ),
);

/* ───────────── 5. Mermaid 与基础设施 ───────────── */

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
check('依赖：package.json 已安装 mermaid', Boolean(pkg.dependencies?.mermaid), pkg.dependencies?.mermaid ?? 'missing');

const mdSrc = readFileSync(join(root, 'src', 'components', 'Markdown.tsx'), 'utf8');
check(
  'Markdown.tsx：懒加载 MermaidDiagram / StepPlayer / TermBadge',
  mdSrc.includes("import('./MermaidDiagram')") &&
    mdSrc.includes("import('./StepPlayer')") &&
    mdSrc.includes("import('./TermBadge')") &&
    mdSrc.includes("langLower === 'mermaid'") &&
    mdSrc.includes("langLower === 'step-trace'"),
);

const mermaidComp = readFileSync(join(root, 'src', 'components', 'MermaidDiagram.tsx'), 'utf8');
check(
  'MermaidDiagram.tsx：动态 import("mermaid") 且启用 strict 安全级别',
  mermaidComp.includes("import('mermaid')") && mermaidComp.includes("securityLevel: 'strict'"),
);

/* ───────────── 6. 章节 80% 达标判定单测 ───────────── */

const tmpDir = join(root, '.tmp-stage2-guards');
mkdirSync(tmpDir, { recursive: true });
const outFile = join(tmpDir, 'studyState.mjs');
try {
  await build({
    entryPoints: [join(root, 'src', 'store', 'studyState.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
    logLevel: 'error',
    define: { 'import.meta.env': '{}' },
  });
  const mod = await import(pathToFileURL(outFile).href);
  const { chapterMasteryStatus } = mod;

  const makeMastery = (correctCount, totalCount) => {
    const mastery = {};
    for (let i = 0; i < totalCount; i += 1) {
      mastery[`e${i}`] = {
        exerciseId: `e${i}`,
        courseId: 'test',
        chapterId: 'c1',
        attemptCount: 1,
        correctCount: i < correctCount ? 1 : 0,
        consecutiveCorrect: i < correctCount ? 1 : 0,
        lastCorrect: i < correctCount,
        lastAttemptAt: 0,
        everWrong: i >= correctCount,
        bookmarked: false,
      };
    }
    return mastery;
  };
  const baseExercises = Array.from({ length: 10 }, (_, i) => ({ id: `e${i}` }));
  const baseState = {
    version: 2,
    daily: {},
    lessons: {},
    notes: {},
    knowledge: {},
    plan: { dailyGoal: 20, activeWeekdays: [0, 1, 2, 3, 4, 5, 6], reminderEnabled: false, startDate: '2026-01-01' },
    streakDays: 0,
    longestStreak: 0,
  };

  // 70%（<80%）未达标
  const r70 = chapterMasteryStatus(
    { id: 'c1', exercises: baseExercises },
    { ...baseState, mastery: makeMastery(7, 10) },
  );
  // 80% 无小项目 → 达标
  const r80NoProj = chapterMasteryStatus(
    { id: 'c1', exercises: baseExercises },
    { ...baseState, mastery: makeMastery(8, 10) },
  );
  // 80% 有小项目但未通过 → 未达标
  const r80FailProj = chapterMasteryStatus(
    { id: 'c1', exercises: baseExercises, miniProject: { id: 'p1' } },
    { ...baseState, mastery: makeMastery(8, 10), projects: {} },
  );
  // 80% 有小项目且已通过 → 达标
  const r80PassProj = chapterMasteryStatus(
    { id: 'c1', exercises: baseExercises, miniProject: { id: 'p1' } },
    {
      ...baseState,
      mastery: makeMastery(8, 10),
      projects: { p1: { projectId: 'p1', courseId: 'test', chapterId: 'c1', passed: true, completedAt: 1 } },
    },
  );

  check(
    'chapterMasteryStatus：70% 未达标',
    !r70.quizPassed && !r70.mastered,
    JSON.stringify({ accuracy: r70.accuracy, mastered: r70.mastered }),
  );
  check(
    'chapterMasteryStatus：80% 无小项目达标',
    r80NoProj.quizPassed && r80NoProj.mastered,
    JSON.stringify({ accuracy: r80NoProj.accuracy, mastered: r80NoProj.mastered }),
  );
  check(
    'chapterMasteryStatus：80% 小项目未通过 → 未达标',
    r80FailProj.quizPassed && !r80FailProj.projectPassed && !r80FailProj.mastered,
  );
  check(
    'chapterMasteryStatus：80% 小项目已通过 → 达标',
    r80PassProj.quizPassed && r80PassProj.projectPassed && r80PassProj.mastered,
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\nStage 2 守卫：${pass} 通过，${fail} 失败`);
process.exitCode = fail === 0 ? 0 : 1;
