/**
 * Phase 4 回归守卫（子阶段 ① 基础设施）
 *
 * 用法：node scripts/phase4-guards.mjs
 *
 * B1 覆盖：
 *   - 课程元数据：COURSE_META 覆盖全部 74 份 JSON 课程；role / equivalentTo / universityRef 合法；
 *     apply-course-meta.mjs --check 无漂移；applyCourseMeta / getCourseRole 行为正确
 *   - 目录透传：server/catalog.mjs CATALOG_VERSION === 2，toCatalogCourse 透传三个元数据字段
 *   - 静态断言：content/index.ts、sync-content.mjs、phase1-content-checks.mjs、contentStore.ts、
 *     CoursePage.tsx、package.json 中与元数据相关的接线存在
 *   - llm-a1.json 仍为 16 章 / 44 节 / 313 题（元数据补丁不得触碰章节）
 *
 * B5/B7 覆盖（静态接线）：
 *   - App.tsx：lazy 路由 ≥ 18 个且含 /weak-points、/weak-practice、/cheatsheets、/cheatsheets/:slug，无静态页面导入
 *   - AppLayout.tsx：PlaygroundDrawer 懒加载 + 条件挂载 + Alt+P 快捷键 + 顶栏按钮；
 *     顶层静态导入不得包含 PlaygroundDrawer / CodeEditor / sqlRunner / hybridRunner / SQL_DATASETS / Markdown / playground.css；
 *     仍含 <SearchPalette、<StudyReminder、effectiveStreak(
 *   - PlaygroundDrawer.tsx：runPythonSmart(namespace playground, 30s)、runSql、SQL_DATASETS、草稿键、dialog/Esc 契约
 *   - playground.css：不定义 --db-*，含 ≤820px 全宽与 prefers-reduced-motion
 *   - package.json：audit 纳入 phase4-guards，提供 meta:apply 与 test:phase4
 *
 * B6 覆盖：
 *   - 速查卡：meta.ts 6 张卡 ↔ 6 份 .md 一一对应；每张 ≥ 3000 字、含「常见坑 / 自检清单 / 延伸阅读」、
 *     ≥ 4 个 $$ 公式块、≥ 1 张表、≥ 1 个代码围栏、常见坑 ≥ 5 条、无控制字符、无未转义货币 $；
 *     loaders.ts 仅含显式动态 import(...?raw)、meta.ts 不引用 ?raw；两个页面与路由/侧栏接线
 *
 * 子阶段 ② 覆盖（ml-classical-algorithms 重写质量）：
 *   - 已重写章节（ML_CLASSICAL_REWRITTEN_CHAPTERS，逐批扩充）：每节正文 ≥ 3,000 字（> 6,000 软告警）、
 *     六段式标题齐全、每题显式 3 级 hints + explanation + 合法 relatedLessonId、每章 ≥ 12 题且 ≥ 3 道
 *     code/sql 动手题、每节至少 1 个 demo；全课程禁止 import umap / shap / xgboost / lightgbm
 */
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  CATALOG_VERSION,
  toCatalogCourse,
  toCatalogExercise,
  isUsefulTag as isUsefulTagServer,
  filterUsefulTags as filterUsefulTagsServer,
} from '../server/catalog.mjs';
import { findCurrencyDollarIssues } from './phase1-content-checks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.tmp-phase4-guards');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'guards.mjs');

const read = (rel) => readFileSync(join(root, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

try {
  await build({
    stdin: {
      contents: `
export { COURSE_META, COURSE_ROLE_META, getCourseRole, applyCourseMeta } from './src/data/courseMeta.ts';
export { MAIN_TRACKS, tracksForDomain, findTrack } from './src/data/tracks.ts';
export { answerText, getRelatedLessonId, buildFallbackHints, resolveHints, stripSpoilerPrefixes, explanationClue, isValidHints } from './src/utils/hints.ts';
export { isUsefulTag, filterUsefulTags } from './src/utils/tagFilter.ts';
export { computeWeakPoints, buildReinforcementQueue, computeWrongTags, aggregateWeakPoint, lessonIdOf, usefulTagsOf, isMasteredMastery } from './src/store/weakPoints.ts';
export { CHEAT_SHEETS, CHEAT_CATEGORY_META, CHEAT_CATEGORY_ORDER, findCheatSheet } from './src/cheatsheets/meta.ts';
`,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
    logLevel: 'error',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: { 'import.meta.env': JSON.stringify({ BASE_URL: '/', VITE_API_BASE: '/api' }) },
    external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom'],
  });

  const m = await import(pathToFileURL(outFile).href);
  const {
    COURSE_META,
    COURSE_ROLE_META,
    getCourseRole,
    applyCourseMeta,
    MAIN_TRACKS,
    tracksForDomain,
    findTrack,
    answerText,
    getRelatedLessonId,
    buildFallbackHints,
    resolveHints,
    stripSpoilerPrefixes,
    explanationClue,
    isValidHints,
    isUsefulTag: isUsefulTagTs,
    filterUsefulTags: filterUsefulTagsTs,
    computeWeakPoints,
    buildReinforcementQueue,
    computeWrongTags,
    aggregateWeakPoint,
    lessonIdOf,
    usefulTagsOf,
    isMasteredMastery,
    CHEAT_SHEETS,
    CHEAT_CATEGORY_META,
    CHEAT_CATEGORY_ORDER,
    findCheatSheet,
  } = m;

  let pass = 0;
  let fail = 0;
  const check = (name, cond, detail = '') => {
    if (cond) {
      pass += 1;
      console.log(`✓ ${name}${detail ? ` — ${detail}` : ''}`);
    } else {
      fail += 1;
      console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
    }
  };

  /* ─────────────────── B1：课程元数据 ─────────────────── */

  const coursesDir = join(root, 'content-data', 'courses');
  const jsonIds = readdirSync(coursesDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
  const metaIds = Object.keys(COURSE_META).sort();
  check(
    'COURSE_META 覆盖全部 JSON 课程（74 门，id 集合一致）',
    jsonIds.length === 74 && jsonIds.length === metaIds.length && jsonIds.every((id, i) => id === metaIds[i]),
    `JSON ${jsonIds.length} / meta ${metaIds.length}`,
  );

  const validRoles = new Set(['core', 'track', 'quick']);
  const badRoles = metaIds.filter((id) => !validRoles.has(COURSE_META[id]?.role));
  check('COURSE_META：每门课程 role ∈ core / track / quick', badRoles.length === 0, badRoles.join(',') || '74/74 合法');

  const roleCounts = { core: 0, track: 0, quick: 0 };
  for (const id of metaIds) roleCounts[COURSE_META[id].role] += 1;
  check(
    '角色分布：core 26 / track 36 / quick 12',
    roleCounts.core === 26 && roleCounts.track === 36 && roleCounts.quick === 12,
    JSON.stringify(roleCounts),
  );

  const badEquiv = [];
  for (const id of metaIds) {
    const eqs = COURSE_META[id].equivalentTo;
    if (eqs === undefined) continue;
    if (!Array.isArray(eqs) || eqs.length === 0) {
      badEquiv.push(`${id}: 非数组或为空`);
      continue;
    }
    const seen = new Set();
    for (const eq of eqs) {
      if (!eq || typeof eq !== 'object' || typeof eq.courseId !== 'string') {
        badEquiv.push(`${id}: 条目结构非法`);
        continue;
      }
      if (!COURSE_META[eq.courseId]) badEquiv.push(`${id} → ${eq.courseId}: 目标课程不存在`);
      if (eq.courseId === id) badEquiv.push(`${id}: 指向自身`);
      if (seen.has(eq.courseId)) badEquiv.push(`${id} → ${eq.courseId}: 重复`);
      seen.add(eq.courseId);
      if (eq.reason !== undefined && (typeof eq.reason !== 'string' || !eq.reason.trim())) {
        badEquiv.push(`${id} → ${eq.courseId}: reason 为空`);
      }
    }
  }
  check('equivalentTo：目标存在、不等于自身、无重复、reason 非空', badEquiv.length === 0, badEquiv.slice(0, 5).join('; ') || 'OK');
  check(
    'ml-python-data 也指向 python-foundations-data（用户批注 1）',
    (COURSE_META['ml-python-data']?.equivalentTo ?? []).some((eq) => eq.courseId === 'python-foundations-data'),
  );

  const badUni = [];
  let uniCount = 0;
  for (const id of metaIds) {
    const ref = COURSE_META[id].universityRef;
    if (!ref) {
      badUni.push(`${id}: 缺少 universityRef`);
      continue;
    }
    uniCount += 1;
    if (typeof ref.university !== 'string' || !ref.university.trim()) badUni.push(`${id}: university 为空`);
    if (typeof ref.course !== 'string' || !ref.course.trim()) badUni.push(`${id}: course 为空`);
    if (ref.textbook !== undefined && (typeof ref.textbook !== 'string' || !ref.textbook.trim())) {
      badUni.push(`${id}: textbook 为空`);
    }
    if (ref.url !== undefined && !/^https:\/\//.test(String(ref.url))) badUni.push(`${id}: url 非 https`);
  }
  check('universityRef：74 门全部填写且字段合法（url 若存在必须 https://）', badUni.length === 0, badUni.slice(0, 5).join('; ') || `${uniCount}/74`);

  let checkOk = false;
  let checkOut = '';
  try {
    checkOut = execFileSync(process.execPath, [join(root, 'scripts', 'apply-course-meta.mjs'), '--check'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    checkOk = true;
  } catch (e) {
    checkOut = `${e?.stdout ?? ''}${e?.stderr ?? ''}`.trim() || String(e);
  }
  check('apply-course-meta.mjs --check：JSON 三键与 COURSE_META 无漂移', checkOk, checkOut.split('\n').slice(-1)[0] || '');

  check(
    'getCourseRole：缺省 / 非法值回退为 track，合法值原样返回',
    getCourseRole(undefined) === 'track' && getCourseRole('bogus') === 'track' && getCourseRole('core') === 'core' && getCourseRole('quick') === 'quick',
  );

  const merged = applyCourseMeta({ id: 'ml-classical-algorithms', title: 't', chapters: [] });
  check(
    'applyCourseMeta：合并 role / universityRef，未提供 equivalentTo 时不注入该键',
    merged.role === 'core' &&
      merged.universityRef?.university === 'Stanford University' &&
      merged.universityRef?.course === 'CS229: Machine Learning' &&
      !('equivalentTo' in merged),
  );
  const deep = applyCourseMeta({ id: 'deep-learning', title: 't', chapters: [] });
  check(
    'applyCourseMeta：deep-learning 带 equivalentTo → ml-deep-learning',
    deep.role === 'core' && deep.equivalentTo?.[0]?.courseId === 'ml-deep-learning',
  );
  const custom = applyCourseMeta({ id: 'my-custom-course', title: 't', chapters: [] });
  check('applyCourseMeta：未登记的自定义课程原样返回（无 role 注入）', custom.role === undefined && custom.equivalentTo === undefined);

  const llmA1 = readJson('content-data/courses/llm-a1.json');
  const llmA1Lessons = llmA1.chapters.reduce((s, ch) => s + ch.lessons.length, 0);
  const llmA1Ex = llmA1.chapters.reduce((s, ch) => s + ch.exercises.length, 0);
  check(
    'llm-a1.json 保持 16 章 / 44 节 / 313 题（元数据补丁只动 3 个顶层键）',
    llmA1.chapters.length === 16 && llmA1Lessons === 44 && llmA1Ex === 313 && llmA1.role === 'core',
    `${llmA1.chapters.length}/${llmA1Lessons}/${llmA1Ex}`,
  );

  /* ─────────────────── 目录透传 ─────────────────── */

  check('server/catalog.mjs：CATALOG_VERSION === 2', CATALOG_VERSION === 2, String(CATALOG_VERSION));
  const sample = toCatalogCourse({
    id: 'sample',
    title: 'S',
    icon: '📘',
    color: '#123456',
    prerequisites: [],
    targetAudience: '',
    estimatedHours: 1,
    role: 'quick',
    equivalentTo: [{ courseId: 'x', reason: 'r' }],
    universityRef: { university: 'MIT', course: '6.006' },
    chapters: [],
  });
  check(
    'toCatalogCourse：透传 role / equivalentTo / universityRef',
    sample.role === 'quick' &&
      sample.equivalentTo?.[0]?.courseId === 'x' &&
      sample.universityRef?.course === '6.006',
  );
  const bare = toCatalogCourse({ id: 'b', title: 'B', icon: '', color: '', prerequisites: [], targetAudience: '', estimatedHours: 0, chapters: [] });
  check('toCatalogCourse：缺省元数据为 undefined（JSON 中不出现）', bare.role === undefined && bare.equivalentTo === undefined && bare.universityRef === undefined);
  check('COURSE_ROLE_META：三种角色均有 label / icon', validRoles.size === 3 && [...validRoles].every((r) => COURSE_ROLE_META[r]?.label && COURSE_ROLE_META[r]?.icon));

  /* ─────────────────── B2：三大主线 ─────────────────── */

  check(
    'MAIN_TRACKS：3 条主线（python / data / ai）',
    Array.isArray(MAIN_TRACKS) && MAIN_TRACKS.length === 3 && MAIN_TRACKS.map((t) => t.id).join(',') === 'python,data,ai',
  );
  check(
    '主线站数：Python 4 / 数据分析 8 / AI 14',
    MAIN_TRACKS[0].steps.length === 4 && MAIN_TRACKS[1].steps.length === 8 && MAIN_TRACKS[2].steps.length === 14,
    MAIN_TRACKS.map((t) => t.steps.length).join(' / '),
  );
  const trackIssues = [];
  for (const t of MAIN_TRACKS) {
    const seen = new Set();
    if (!t.title || !t.icon || !t.goal) trackIssues.push(`${t.id}: 缺少 title/icon/goal`);
    for (const s of t.steps) {
      if (seen.has(s.courseId)) trackIssues.push(`${t.id}: 重复 ${s.courseId}`);
      seen.add(s.courseId);
      const meta = COURSE_META[s.courseId];
      if (!meta) trackIssues.push(`${t.id}: 课程不存在 ${s.courseId}`);
      else if (meta.role !== 'core') trackIssues.push(`${t.id}: ${s.courseId} role=${meta.role}`);
      if (!s.group) trackIssues.push(`${t.id}: ${s.courseId} 缺少 group`);
    }
  }
  check(
    '主线步骤：无重复、均存在于 COURSE_META、role === core、含分组',
    trackIssues.length === 0,
    trackIssues.slice(0, 5).join('; ') || 'OK',
  );

  const aiTrack = MAIN_TRACKS.find((t) => t.id === 'ai');
  const aiIds = aiTrack.steps.map((s) => s.courseId);
  check(
    'AI 主线：deep-learning 位于 llm-a1 之前（真实前置）',
    aiIds.indexOf('deep-learning') >= 0 && aiIds.indexOf('deep-learning') < aiIds.indexOf('llm-a1'),
  );
  const dlStep = aiTrack.steps.find((s) => s.courseId === 'deep-learning');
  check(
    'AI 主线 deep-learning 节点 note 写明「已学完 ml-deep-learning 可跳至第 6–7 章」（用户批注 1）',
    Boolean(dlStep?.note && dlStep.note.includes('已学完 ml-deep-learning 可跳至第 6–7 章')),
    dlStep?.note ?? '',
  );

  check(
    'tracksForDomain：python-track→python，data→data，ai/ml→ai，其余→[]',
    tracksForDomain('python-track').map((t) => t.id).join(',') === 'python' &&
      tracksForDomain('data').map((t) => t.id).join(',') === 'data' &&
      tracksForDomain('ai').map((t) => t.id).join(',') === 'ai' &&
      tracksForDomain('ml').map((t) => t.id).join(',') === 'ai' &&
      tracksForDomain('quant').length === 0 &&
      tracksForDomain('not-a-domain').length === 0,
  );
  check('findTrack：按 id 查找', findTrack('data') === MAIN_TRACKS[1] && findTrack('nope') === undefined);

  /* ─────────────────── B3：三级提示阶梯（Hint Ladder） ─────────────────── */

  const base = { difficulty: 2, question: '题干？' };
  const hintFixtures = {
    single: {
      ...base,
      id: 'f-single',
      type: 'single',
      answer: 'B',
      options: [
        { value: 'A', text: '甲' },
        { value: 'B', text: '乙' },
      ],
      explanation: '正确答案是 B。因为乙最贴合定义。',
      relatedLessonId: 'lesson-1',
    },
    multiple: {
      ...base,
      id: 'f-multiple',
      type: 'multiple',
      answer: ['A', 'C'],
      options: [
        { value: 'A', text: '甲' },
        { value: 'B', text: '乙' },
        { value: 'C', text: '丙' },
      ],
      explanation: 'A、C 正确。B 与定义矛盾。',
      related_lesson_id: 'lesson-2',
    },
    judge: {
      ...base,
      id: 'f-judge',
      type: 'judge',
      answer: false,
      explanation: '错误。`dropna()` 会静默删除含缺失值的行。',
    },
    fill: {
      ...base,
      id: 'f-fill',
      type: 'fill',
      blanks: [['/^dropna$/i'], ['axis=0']],
      explanation: '正确做法是把缺失值按行删除。',
    },
    code: {
      ...base,
      id: 'f-code',
      type: 'code',
      starterCode: 'def f(x):\n    return ___',
      expectedOutput: '1',
      tests: 'assert out == 1',
      answer: 'def f(x):\n    return x',
      explanation: '**维护成本是隐形杀手**：先保持函数纯粹。',
    },
    sql: {
      ...base,
      id: 'f-sql',
      type: 'sql',
      referenceSql: 'SELECT 1',
      explanation: '先过滤再聚合，注意 LEFT JOIN 与 NULL。',
    },
    open: {
      ...base,
      id: 'f-open',
      type: 'open',
      referenceAnswer: '参考要点：偏差、方差与噪声。',
      rubric: [{ point: '覆盖三要素', score: 1 }],
      explanation: '这道题的核心是讲清偏差与方差。',
    },
  };

  const hintTypes = ['single', 'multiple', 'judge', 'fill', 'code', 'sql', 'open'];
  const hintProblems = [];
  for (const t of hintTypes) {
    const ex = hintFixtures[t];
    const r = resolveHints(ex, { lessonTitle: '梯度下降' });
    if (r.source !== 'fallback') hintProblems.push(`${t}: source=${r.source}`);
    if (r.levels.length !== 3) hintProblems.push(`${t}: levels=${r.levels.length}`);
    const keys = r.levels.map((l) => l.key).join(',');
    if (keys !== 'l1,l2,l3') hintProblems.push(`${t}: keys=${keys}`);
    const labels = r.levels.map((l) => l.label).join('|');
    if (labels !== 'L1 思路|L2 关键步骤|L3 参考答案') hintProblems.push(`${t}: labels=${labels}`);
    for (const lv of r.levels) {
      if (typeof lv.text !== 'string' || !lv.text.trim()) hintProblems.push(`${t}: ${lv.key} 为空`);
    }
    if (!r.levels[0].text.includes('先回想知识点「梯度下降」：')) hintProblems.push(`${t}: L1 缺 lessonTitle`);
    if (r.answer !== answerText(ex)) hintProblems.push(`${t}: answer ≠ answerText`);
    const again = resolveHints(ex, { lessonTitle: '梯度下降' });
    if (JSON.stringify(again) !== JSON.stringify(r)) hintProblems.push(`${t}: 非确定性`);
  }
  check(
    'resolveHints：7 种题型兜底均得 3 级非空提示（label / key 正确、L1 含 lessonTitle、answer === answerText、确定性）',
    hintProblems.length === 0,
    hintProblems.slice(0, 5).join('; ') || '7/7 OK',
  );

  const authoredEx = {
    ...hintFixtures.single,
    hints: ['先看定义域', '排除 A 与 D 后只剩两个', '答案是 B：乙'],
  };
  const authored = resolveHints(authoredEx);
  check(
    'resolveHints：合法 hints 逐字采用（source=authored）',
    authored.source === 'authored' &&
      authored.levels.every((l) => l.source === 'authored') &&
      authored.levels[0].text === '先看定义域' &&
      authored.levels[1].text === '排除 A 与 D 后只剩两个' &&
      authored.levels[2].text === '答案是 B：乙',
  );

  const badHintsFixtures = [
    { ...hintFixtures.judge, hints: ['只有一条'] },
    { ...hintFixtures.judge, hints: ['a', '', 'c'] },
    { ...hintFixtures.judge, hints: ['a', 'b', 'c', 'd'] },
    { ...hintFixtures.judge, hints: ['a', '   ', 'c'] },
    { ...hintFixtures.judge, hints: 'not-an-array' },
  ];
  check(
    'resolveHints：非法 hints（长度≠3 / 空串 / 空白 / 非数组）整体回退 fallback',
    badHintsFixtures.every((ex) => resolveHints(ex).source === 'fallback') &&
      !isValidHints(['a']) &&
      isValidHints(['a', 'b', 'c']),
  );

  const snake = { hints: undefined, related_lesson_id: ' ml-algo-l1-1 ' };
  check(
    'getRelatedLessonId：蛇形键 related_lesson_id 归一化、trim、空白视为缺失、camelCase 优先',
    getRelatedLessonId(snake) === 'ml-algo-l1-1' &&
      getRelatedLessonId({ relatedLessonId: ' a ', related_lesson_id: 'b' }) === 'a' &&
      getRelatedLessonId({ relatedLessonId: '   ', related_lesson_id: 'b' }) === 'b' &&
      getRelatedLessonId({ relatedLessonId: '  ' }) === undefined &&
      getRelatedLessonId({}) === undefined,
  );

  const stripCases = [
    ['错误。dropna() 会静默删除含缺失值的行。', 'dropna() 会静默删除含缺失值的行。'],
    ['正确答案是 B。因为乙最贴合定义。', '因为乙最贴合定义。'],
    ['答案：C', ''],
    ['故选 A，因为方差更小。', '因为方差更小。'],
    ['正确答案为 42。由公式可得。', '由公式可得。'],
    ['恰恰相反。L1 不是 L2 的子集。', 'L1 不是 L2 的子集。'],
    ['恰恰相反——输出维度等于输入序列长度。', '输出维度等于输入序列长度。'],
    ['全选。', ''],
    ['正确做法是把税率单元格锁定为绝对引用。', '正确做法是把税率单元格锁定为绝对引用。'],
    ['正确实现是 22.55%。', '正确实现是 22.55%。'],
    ['答案不在任何单个段落里，需要跨全库综合。', '答案不在任何单个段落里，需要跨全库综合。'],
    ['正确性奖励是主奖励。', '正确性奖励是主奖励。'],
    ['A、B、C 正确。D 错误，因为条件缺失。', 'A、B、C 正确。D 错误，因为条件缺失。'],
  ];
  const stripBad = stripCases.filter(([input, expected]) => stripSpoilerPrefixes(input) !== expected);
  check(
    'stripSpoilerPrefixes：剥离句首结论/答案剧透词，且不误伤「正确做法是…」「正确实现是…」「答案不在…」「A、B、C 正确。」',
    stripBad.length === 0,
    stripBad.map(([i, e]) => `「${i}」→「${stripSpoilerPrefixes(i)}」(期望「${e}」)`).slice(0, 3).join('; ') || `${stripCases.length}/${stripCases.length}`,
  );

  const clueJudge = explanationClue(hintFixtures.judge.explanation);
  const longClue = explanationClue('这是一个非常长的解析句子，'.repeat(20));
  check(
    'explanationClue：去剧透 + 去 Markdown + 约 90 字截断（优先句读处收尾）',
    clueJudge.startsWith('dropna() 会静默删除') &&
      !clueJudge.includes('错误。') &&
      longClue.length <= 91 &&
      longClue.endsWith('…') &&
      explanationClue(hintFixtures.fill.explanation).startsWith('正确做法是把缺失值按行删除'),
    clueJudge.slice(0, 24),
  );

  const judgeHints = buildFallbackHints(hintFixtures.judge);
  const fillHints = buildFallbackHints(hintFixtures.fill);
  check(
    'buildFallbackHints：L2 含步骤 + 去剧透线索；L3 为固定核对引导语',
    judgeHints[1].includes('关键步骤：') &&
      judgeHints[1].includes('解析线索：dropna()') &&
      judgeHints[2] === '对照下方参考答案与完整解析逐条核对：先确认答案，再看解析中的关键推理。' &&
      fillHints[1].startsWith('关键步骤：') &&
      buildFallbackHints({ ...hintFixtures.judge, explanation: '错误。' })[1] === '关键步骤：① 拆出题干的主语、条件与结论；② 检查条件是否缺失、是否存在反例；③ 再判断命题真假。',
  );
  check(
    'answerText：7 种题型参考答案文本（fill 正则空 → 见解析）',
    answerText(hintFixtures.single) === 'B. 乙' &&
      answerText(hintFixtures.multiple) === 'A. 甲\nC. 丙' &&
      answerText(hintFixtures.judge) === '错误' &&
      answerText(hintFixtures.fill) === '空 1：见解析\n空 2：axis=0' &&
      answerText(hintFixtures.code) === 'def f(x):\n    return x' &&
      answerText(hintFixtures.sql) === 'SELECT 1' &&
      answerText(hintFixtures.open) === '参考要点：偏差、方差与噪声。',
  );

  /* ─────────────────── B4：薄弱点诊断 + 一键强化练 ─────────────────── */

  const mWrong = (over = {}) => ({
    attemptCount: 1,
    correctCount: 0,
    consecutiveCorrect: 0,
    lastCorrect: false,
    everWrong: true,
    lastAttemptAt: 1000,
    ...over,
  });
  const wpExercises = [
    { id: 'e1', difficulty: 3, relatedLessonId: 'L1', tags: ['梯度下降', '开放题'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e2', difficulty: 1, relatedLessonId: 'L1', tags: ['梯度下降'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e3', difficulty: 2, relatedLessonId: 'L1', tags: ['学习率'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e4', difficulty: 1, relatedLessonId: 'L1', tags: ['梯度下降'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e5', difficulty: 2, related_lesson_id: 'L2', tags: ['过拟合'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e6', difficulty: 2, relatedLessonId: 'L2', tags: ['过拟合'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e7', difficulty: 2, tags: ['正则化', '开放题'], courseId: 'c1', chapterId: 'ch2' },
    { id: 'e8', difficulty: 2, tags: ['U', 'K', '开放题'], courseId: 'c1', chapterId: 'ch2' },
    { id: 'e9', difficulty: 1, relatedLessonId: 'L1', tags: ['梯度下降'], courseId: 'c1', chapterId: 'ch1' },
    { id: 'e10', difficulty: 5, relatedLessonId: 'L9', tags: ['学习率'], courseId: 'c2', chapterId: 'ch9' },
    { id: 'e11', difficulty: 2, relatedLessonId: 'L9', tags: ['梯度下降'], courseId: 'c2', chapterId: 'ch9' },
  ];
  const wpMastery = {
    e1: mWrong({ attemptCount: 1, correctCount: 0, lastAttemptAt: 5000 }),
    e2: mWrong({ attemptCount: 2, correctCount: 1, consecutiveCorrect: 1, lastCorrect: true }),
    e3: mWrong({ attemptCount: 1, correctCount: 0, lastAttemptAt: 7000 }),
    e5: mWrong({ attemptCount: 1, correctCount: 0 }),
    e7: mWrong({ attemptCount: 2, correctCount: 0 }),
    e9: { attemptCount: 3, correctCount: 2, consecutiveCorrect: 2, lastCorrect: true, everWrong: true, lastAttemptAt: 9000 },
  };
  const wpMeta = {
    lessonTitles: { L1: '梯度下降', L2: '过拟合' },
    lessonLocations: {
      L1: { courseId: 'c1', courseTitle: '机器学习', chapterId: 'ch1', chapterTitle: '优化', lessonTitle: '梯度下降' },
      L2: { courseId: 'c1', courseTitle: '机器学习', chapterId: 'ch1', chapterTitle: '优化', lessonTitle: '过拟合' },
    },
  };
  const wp = computeWeakPoints({ mastery: wpMastery, exercises: wpExercises, ...wpMeta });
  const pL1 = wp.find((p) => p.key === 'lesson:L1');
  const pL2 = wp.find((p) => p.key === 'lesson:L2');
  const pTag = wp.find((p) => p.key === 'tag:正则化');
  check(
    'computeWeakPoints：同 lesson 多题聚合（score 降序 lesson:L1 → tag:正则化 → lesson:L2），仅保留 score > 0',
    wp.map((p) => p.key).join(',') === 'lesson:L1,tag:正则化,lesson:L2' && wp.every((p) => p.score > 0),
    wp.map((p) => `${p.key}:${p.score.toFixed(2)}`).join(' | '),
  );
  check(
    'computeWeakPoints：L1 聚合字段正确（attempts 7 / correct 3 / wrong 4 / unresolved 2 / mastered 1 / 标题与位置来自目录）',
    Boolean(pL1) &&
      pL1.attempts === 7 &&
      pL1.correct === 3 &&
      pL1.wrong === 4 &&
      pL1.unresolved === 2 &&
      pL1.mastered === 1 &&
      Math.abs(pL1.accuracy - 3 / 7) < 1e-9 &&
      pL1.exerciseIds.join(',') === 'e1,e2,e3,e9' &&
      pL1.title === '梯度下降' &&
      pL1.courseId === 'c1' &&
      pL1.chapterId === 'ch1' &&
      pL1.chapterTitle === '优化' &&
      Math.abs(pL1.score - (4 * 2 + 2 * 3 + (1 - 3 / 7) * 4 - 1)) < 1e-9,
    pL1 ? JSON.stringify({ a: pL1.attempts, c: pL1.correct, w: pL1.wrong, u: pL1.unresolved, m: pL1.mastered, s: Number(pL1.score.toFixed(3)) }) : 'missing',
  );
  check(
    'computeWeakPoints：错后答对（everWrong && lastCorrect）unresolved = 0；蛇形键 related_lesson_id 归组正确',
    Boolean(pL2) && pL2.unresolved === 1 && pL2.attempts === 1 && pL2.wrong === 1 && pL2.exerciseIds.join(',') === 'e5' && pL1.unresolved === 2,
  );
  check(
    'computeWeakPoints：无 lesson 的题按首个有效 tag 归组；无有效 tag 的题（e8: U/K/开放题）被丢弃',
    Boolean(pTag) &&
      pTag.kind === 'tag' &&
      pTag.tag === '正则化' &&
      pTag.title === '正则化' &&
      pTag.exerciseIds.join(',') === 'e7' &&
      pTag.unresolved === 1 &&
      !wp.some((p) => p.exerciseIds.includes('e8')),
  );
  const masteredOnly = computeWeakPoints({
    mastery: { e9: wpMastery.e9 },
    exercises: wpExercises,
    ...wpMeta,
  });
  const singleMastered = computeWeakPoints({
    mastery: { e1: { attemptCount: 3, correctCount: 2, consecutiveCorrect: 2, lastCorrect: true, everWrong: true, lastAttemptAt: 1 } },
    exercises: [wpExercises[0]],
  });
  check(
    'computeWeakPoints：已掌握题（consecutiveCorrect ≥ 2）不成项；空 mastery → []；limit 生效',
    masteredOnly.length === 0 &&
      singleMastered.length === 0 &&
      computeWeakPoints({ mastery: {}, exercises: wpExercises, ...wpMeta }).length === 0 &&
      computeWeakPoints({ mastery: wpMastery, exercises: wpExercises, ...wpMeta, limit: 2 }).length === 2,
  );

  const qL1 = buildReinforcementQueue({ kind: 'lesson', lessonId: 'L1' }, wpExercises, wpMastery);
  check(
    'buildReinforcementQueue：未解决错题 → 已解决错题 → 同单元未掌握（未作答）→ tag 相关题；难度升序 / id 升序；排除已掌握；无重复',
    qL1.join(',') === 'e3,e1,e2,e4,e11,e10' &&
      !qL1.includes('e9') &&
      new Set(qL1).size === qL1.length,
    qL1.join(','),
  );
  check(
    'buildReinforcementQueue：limit 生效（limit 4 / 2），默认 10；tag 单元队列只含同 tag 题',
    buildReinforcementQueue({ kind: 'lesson', lessonId: 'L1' }, wpExercises, wpMastery, { limit: 4 }).join(',') === 'e3,e1,e2,e4' &&
      buildReinforcementQueue({ kind: 'lesson', lessonId: 'L1' }, wpExercises, wpMastery, { limit: 2 }).join(',') === 'e3,e1' &&
      buildReinforcementQueue({ kind: 'tag', tag: '正则化' }, wpExercises, wpMastery).join(',') === 'e7',
  );

  const tagPool = [
    { id: 't1', difficulty: 2, relatedLessonId: 'LT', tags: ['独角兽'] },
    { id: 'u1', difficulty: 1, relatedLessonId: 'LU', tags: ['普通'] },
    { id: 'u2', difficulty: 1, relatedLessonId: 'LU', tags: ['普通'] },
    ...Array.from({ length: 31 }, (_, i) => ({ id: `g${String(i).padStart(2, '0')}`, difficulty: 1, relatedLessonId: 'LG', tags: ['太泛'] })),
    { id: 'v1', difficulty: 2, relatedLessonId: 'LV', tags: ['太泛'] },
    { id: 'w1', difficulty: 2, relatedLessonId: 'LW', tags: ['普通'] },
  ];
  const tagPoolMastery = { t1: mWrong(), v1: mWrong(), w1: mWrong() };
  const qRare = buildReinforcementQueue({ kind: 'lesson', lessonId: 'LT' }, tagPool, tagPoolMastery);
  const qBroad = buildReinforcementQueue({ kind: 'lesson', lessonId: 'LV' }, tagPool, tagPoolMastery);
  const qOk = buildReinforcementQueue({ kind: 'lesson', lessonId: 'LW' }, tagPool, tagPoolMastery);
  check(
    'buildReinforcementQueue：tag 相关题只在「该 tag 全局出现 2–30 题」时补充（1 题过窄、32 题过泛都不补；3 题正常补充）',
    qRare.join(',') === 't1' && qBroad.join(',') === 'v1' && qOk.join(',') === 'w1,u1,u2',
    `rare=${qRare.join(',')} broad=${qBroad.join(',')} ok=${qOk.join(',')}`,
  );

  const capPool = Array.from({ length: 25 }, (_, i) => ({
    id: `cap-${String(i).padStart(2, '0')}`,
    difficulty: 1,
    relatedLessonId: 'LCAP',
  }));
  const qCap = buildReinforcementQueue({ kind: 'lesson', lessonId: 'LCAP' }, capPool, {}, { limit: 100 });
  check(
    'buildReinforcementQueue：硬上限 20（limit 100 → 20 题），同难度按 id 升序',
    qCap.length === 20 && qCap[0] === 'cap-00' && qCap[19] === 'cap-19',
    String(qCap.length),
  );

  const wrongTags = computeWrongTags({ mastery: wpMastery, exercises: wpExercises });
  check(
    'computeWrongTags：按答错次数降序（2,2,1,1），只含有效 tag（无 开放题 / U / K），排除已掌握题',
    wrongTags.map((t) => t.wrong).join(',') === '2,2,1,1' &&
      wrongTags.length === 4 &&
      wrongTags.some((t) => t.tag === '正则化' && t.wrong === 2) &&
      wrongTags.some((t) => t.tag === '梯度下降' && t.wrong === 2) &&
      !wrongTags.some((t) => ['开放题', 'U', 'K'].includes(t.tag)),
    wrongTags.map((t) => `${t.tag}:${t.wrong}`).join(', '),
  );

  check(
    'lessonIdOf / usefulTagsOf / isMasteredMastery：基础谓词正确',
    lessonIdOf({ relatedLessonId: ' a ', related_lesson_id: 'b' }) === 'a' &&
      lessonIdOf({ related_lesson_id: ' b ' }) === 'b' &&
      lessonIdOf({}) === undefined &&
      usefulTagsOf({ tags: ['U', '梯度下降', '开放题', 'RoPE', 'SwiGLU', '第四条'] }).join(',') === '梯度下降,RoPE,SwiGLU' &&
      isMasteredMastery({ consecutiveCorrect: 2 }) &&
      !isMasteredMastery({ consecutiveCorrect: 1 }) &&
      !isMasteredMastery(undefined),
  );

  const usefulAccept = ['梯度下降', 'RoPE', 'SwiGLU', 'GROUP BY', 'NULL', '过拟合', 'LayerNorm', 'SHA-256', 'data-engineering-principles', '窗口函数'];
  const usefulReject = ['U', 'K', 'D', 'x', '编程', '综合', '开放题', '填空题', '判断题', '多选题', '单选题', '简答题', 'SQL', 'sql', '429', '200', 'web-crawling-c11', 'llm-a1-c2', '  编程 ', '', ' ', '综合题', '代码实现'];
  const tagBad = [
    ...usefulAccept.filter((t) => !isUsefulTagTs(t)),
    ...usefulReject.filter((t) => isUsefulTagTs(t)),
  ];
  check(
    'isUsefulTag：拒绝单字母 / 纯数字 / 章节 id / 题型通用词，接受真实知识点标签',
    tagBad.length === 0,
    tagBad.join(',') || `${usefulAccept.length} 接受 / ${usefulReject.length} 拒绝`,
  );

  // 真实数据标签口径一致性：TS（src/utils/tagFilter.ts）与 server/catalog.mjs 内联实现逐项一致
  const realTagSources = [readJson('content-data/courses/llm-a1.json'), readJson('content-data/courses/ml-classical-algorithms.json')];
  const realTags = new Set([...usefulAccept, ...usefulReject]);
  const realExerciseTagLists = [];
  for (const c of realTagSources) {
    for (const ch of c.chapters ?? []) {
      for (const e of ch.exercises ?? []) {
        if (Array.isArray(e.tags) && e.tags.length) {
          realExerciseTagLists.push(e.tags);
          for (const t of e.tags) realTags.add(t);
        }
      }
    }
  }
  const tagParityBad = [...realTags].filter((t) => isUsefulTagTs(t) !== isUsefulTagServer(t));
  const filterParityBad = realExerciseTagLists.filter((tags) => {
    const a = filterUsefulTagsTs(tags, 3).join('|');
    const b = filterUsefulTagsServer(tags, 3).join('|');
    return a !== b;
  });
  check(
    'tagFilter 口径一致：TS isUsefulTag / filterUsefulTags 与 server/catalog.mjs 内联实现在真实标签上逐项相同',
    tagParityBad.length === 0 && filterParityBad.length === 0,
    `realTags=${realTags.size} exercises=${realExerciseTagLists.length}${tagParityBad.length ? ` 分歧:${tagParityBad.slice(0, 5).join(',')}` : ''}`,
  );

  const proj1 = toCatalogExercise({
    id: 'x1',
    type: 'single',
    difficulty: 2,
    related_lesson_id: ' l1 ',
    tags: ['U', '编程', '梯度下降', 'RoPE', '过拟合', '第四条'],
  });
  const proj2 = toCatalogExercise({ id: 'x2', type: 'judge', difficulty: 1, tags: ['U', 'K', 'D', '编程'] });
  check(
    'toCatalogExercise：归一 relatedLessonId（蛇形键 + trim）、有效 tag 去噪去重且最多 3 个；无有效字段时不输出该键',
    proj1.relatedLessonId === 'l1' &&
      proj1.tags.join(',') === '梯度下降,RoPE,过拟合' &&
      !('relatedLessonId' in proj2) &&
      !('tags' in proj2) &&
      proj2.id === 'x2' &&
      proj2.type === 'judge' &&
      proj2.difficulty === 1,
    JSON.stringify(proj1),
  );
  const catalogSample = toCatalogCourse({
    id: 'sample-b4',
    title: 'S',
    icon: '',
    color: '',
    prerequisites: [],
    targetAudience: '',
    estimatedHours: 0,
    chapters: [
      {
        id: 'ch1',
        title: 'Ch',
        goal: '',
        lessons: [{ id: 'l1', title: 'L' }],
        exercises: [
          { id: 'ex1', type: 'single', difficulty: 2, related_lesson_id: 'l1', tags: ['开放题', '梯度下降'] },
          { id: 'ex2', type: 'code', difficulty: 3, relatedLessonId: 'l1', tags: [] },
        ],
      },
    ],
  });
  const catEx = catalogSample.chapters[0].exercises;
  check(
    'toCatalogCourse：章节题目投影带 relatedLessonId + 有效 tags（≤3）',
    catEx.length === 2 &&
      catEx[0].relatedLessonId === 'l1' &&
      catEx[0].tags.join(',') === '梯度下降' &&
      catEx[1].relatedLessonId === 'l1' &&
      !('tags' in catEx[1]),
    JSON.stringify(catEx),
  );

  /* ─────────────────── 静态断言：接线 ─────────────────── */

  check(
    'JSON 唯一内容源：src/content 与 scripts/sync-content.mjs 已移除',
    !existsSync(join(root, 'src/content')) && !existsSync(join(root, 'scripts/sync-content.mjs')),
  );
  const auditSrc = read('scripts/content-audit.mjs');
  check(
    'content-audit.mjs：直接校验 content-data/courses/*.json 且校验 role / equivalentTo / universityRef / hints',
    auditSrc.includes("join(root, 'content-data', 'courses')") &&
      ['role', 'equivalentTo', 'universityRef', 'hints'].every((k) => auditSrc.includes(k)) &&
      auditSrc.includes('https://'),
  );
  const loaderSrc = read('scripts/lib/load-courses.mjs');
  check(
    'scripts/lib/load-courses.mjs：共享 JSON 课程加载器存在',
    loaderSrc.includes('loadAllCourses') && loaderSrc.includes("'content-data', 'courses'"),
  );

  const p1 = read('scripts/phase1-content-checks.mjs');
  check(
    'phase1-content-checks：B5 比较元数据字段、导出 findCurrencyDollarIssues、新增 B12 / B13',
    p1.includes("'role'") &&
      p1.includes("'equivalentTo'") &&
      p1.includes("'universityRef'") &&
      p1.includes('export function findCurrencyDollarIssues') &&
      p1.includes('B12 课程元数据') &&
      p1.includes('B13 三级提示') &&
      p1.includes('e.hints'),
  );

  const storeSrc = read('src/store/contentStore.ts');
  check(
    'contentStore.ts：CatalogCourse 镜像 role / equivalentTo / universityRef',
    storeSrc.includes('role?: CourseRole') &&
      storeSrc.includes('equivalentTo?: CourseEquivalent[]') &&
      storeSrc.includes('universityRef?: UniversityRef'),
  );

  const coursePage = read('src/pages/CoursePage.tsx');
  check(
    'CoursePage.tsx：角色徽章、对标徽章、等价课程面板、sanitizeHref',
    coursePage.includes('course-role-badge') &&
      coursePage.includes('course-uni-badge') &&
      coursePage.includes('course-equivalent') &&
      coursePage.includes('COURSE_ROLE_META') &&
      coursePage.includes('sanitizeHref(') &&
      coursePage.includes("'./course-meta.css'"),
  );

  const typesSrc = read('src/types.ts');
  check(
    'types.ts：CourseRole / CourseEquivalent / UniversityRef / ExerciseHints 契约齐全',
    typesSrc.includes("export type CourseRole = 'core' | 'track' | 'quick'") &&
      typesSrc.includes('export interface CourseEquivalent') &&
      typesSrc.includes('export interface UniversityRef') &&
      typesSrc.includes('export type ExerciseHints = [string, string, string]'),
  );

  const homeSrc = read('src/pages/HomePage.tsx');
  check(
    'HomePage.tsx：渲染 .dash-tracks + 3 个 TrackRail，课程卡片带 .dash-role-badge',
    homeSrc.includes('dash-tracks') && homeSrc.includes('<TrackRail') && homeSrc.includes('MAIN_TRACKS.map') && homeSrc.includes('dash-role-badge'),
  );
  const mapSrc = read('src/pages/LearningMapPage.tsx');
  check(
    'LearningMapPage.tsx：渲染 .map-tracks + TrackRail（tracksForDomain 驱动）',
    mapSrc.includes('tracksForDomain(') && mapSrc.includes('map-tracks') && mapSrc.includes('<TrackRail'),
  );
  const tracksCss = read('src/styles/tracks.css');
  check(
    'tracks.css：不定义任何 --db-* token（只消费 .dark-dashboard 作用域内的变量）',
    !/^\s*--db-[\w-]+\s*:/m.test(tracksCss) && tracksCss.includes('.dark-dashboard .track-rail--dark'),
  );

  const runnerSrc = read('src/components/ExerciseRunner.tsx');
  check(
    'ExerciseRunner.tsx：接入 <HintLadder>，查看答案仅在答对后禁用/隐藏（不再被答错永久锁死）',
    runnerSrc.includes('<HintLadder exercise={exercise} />') &&
      runnerSrc.includes("from '../utils/hints'") &&
      runnerSrc.includes('export { answerText }') &&
      runnerSrc.includes('disabled={Boolean(result?.correct)}') &&
      runnerSrc.includes('!result?.correct &&') &&
      !runnerSrc.includes('disabled={Boolean(result)}') &&
      !runnerSrc.includes('parseRegexBlank'),
  );
  check(
    'ExerciseRunner.tsx：保留既有字面量（allowedModules / 查看答案 / answer-peek / .feedback）',
    runnerSrc.includes('allowedModules: exercise.allowedModules') &&
      runnerSrc.includes('查看答案') &&
      runnerSrc.includes('answer-peek') &&
      runnerSrc.includes('feedback'),
  );

  const hintLadderSrc = read('src/components/HintLadder.tsx');
  check(
    'HintLadder.tsx：resolveHints + findLessonSync 取小节标题、顺序解锁、L3 才渲染参考答案、标注「自动生成」',
    hintLadderSrc.includes('resolveHints(exercise') &&
      hintLadderSrc.includes('findLessonSync(') &&
      hintLadderSrc.includes('role="region"') &&
      hintLadderSrc.includes('aria-label="渐进提示"') &&
      hintLadderSrc.includes('<pre className="console value">{resolved.answer}</pre>') &&
      hintLadderSrc.includes('自动生成') &&
      hintLadderSrc.includes('data-hint-btn') &&
      hintLadderSrc.includes("import './HintLadder.css'"),
  );

  const hintsSrc = read('src/utils/hints.ts');
  check(
    'utils/hints.ts：纯函数（不 import judge / store / React），导出契约完整',
    !/from\s+['"][^'"]*(engine\/judge|store\/|react)/.test(hintsSrc) &&
      !/from\s+['"]\.\.\/engine/.test(hintsSrc) &&
      ['export function answerText', 'export function getRelatedLessonId', 'export function buildFallbackHints', 'export function resolveHints', 'export function stripSpoilerPrefixes'].every((s) =>
        hintsSrc.includes(s),
      ),
  );

  const appSrc = read('src/App.tsx');
  check(
    'App.tsx：/weak-points 与 /weak-practice 懒加载路由',
    appSrc.includes("import('./pages/WeakPointsPage')") &&
      appSrc.includes("import('./pages/WeakPracticePage')") &&
      appSrc.includes('path="/weak-points"') &&
      appSrc.includes('path="/weak-practice"'),
  );
  const layoutSrc = read('src/components/AppLayout.tsx');
  check(
    'AppLayout.tsx：「复盘与计划」新增 /weak-points 入口（薄弱点诊断）',
    layoutSrc.includes('to="/weak-points"') && layoutSrc.includes('薄弱点诊断'),
  );
  check(
    'ExerciseRunner.tsx：答错时 Feedback 显示「强化这个知识点」→ /weak-practice?lesson=…',
    runnerSrc.includes('强化这个知识点') &&
      runnerSrc.includes('/weak-practice?lesson=') &&
      runnerSrc.includes('getRelatedLessonId(exercise)'),
  );
  check('HomePage.tsx：提醒条包含 /weak-points 链接', homeSrc.includes('to="/weak-points"'));

  const wpPageSrc = read('src/pages/WeakPointsPage.tsx');
  const wpPracticeSrc = read('src/pages/WeakPracticePage.tsx');
  check(
    '薄弱点页面：WeakPointsPage 渲染 .weak-row + 一键强化练；WeakPracticePage 懒加载课程 + 冻结队列快照',
    wpPageSrc.includes('weak-row') &&
      wpPageSrc.includes('computeWeakPoints') &&
      wpPageSrc.includes('/weak-practice?lesson=') &&
      wpPageSrc.includes('/weak-practice?tag=') &&
      wpPracticeSrc.includes('ensureCoursesLoaded') &&
      wpPracticeSrc.includes('setFrozen') &&
      wpPracticeSrc.includes('<ExerciseRunner') &&
      wpPracticeSrc.includes('recordAttempt('),
  );
  check(
    'weak-points.css：不定义任何 --db-* token（浅色页面）',
    !/^\s*--db-[\w-]+\s*:/m.test(read('src/pages/weak-points.css')),
  );
  check(
    'contentStore.ts：CatalogExercise 镜像 relatedLessonId / tags',
    storeSrc.includes('relatedLessonId?: string') && storeSrc.includes('tags?: string[]'),
  );

  const pkg = JSON.parse(read('package.json'));
  check(
    'package.json：audit 纳入 phase4-guards，提供 meta:apply 与 test:phase4',
    String(pkg.scripts.audit).includes('phase4-guards') &&
      Boolean(pkg.scripts['meta:apply']) &&
      String(pkg.scripts['test:phase4'] ?? '').includes('e2e-phase4'),
  );

  /* ─────────────────── B6：速查卡 ─────────────────── */

  const expectedSlugs = [
    'python-advanced',
    'numpy-pandas',
    'sql-execution-plan',
    'probability-causal',
    'pytorch-autograd',
    'transformer-llm',
  ];
  const sheetSlugs = CHEAT_SHEETS.map((s) => s.slug);
  check(
    'CHEAT_SHEETS：6 张速查卡，slug 与顺序符合约定且唯一',
    CHEAT_SHEETS.length === 6 && sheetSlugs.every((s, i) => s === expectedSlugs[i]) && new Set(sheetSlugs).size === 6,
    sheetSlugs.join(', '),
  );
  const catSet = new Set(CHEAT_CATEGORY_ORDER);
  check(
    'CHEAT_SHEETS：分类合法（python/data/stats/dl/llm），元数据字段完整',
    CHEAT_CATEGORY_ORDER.length === 5 &&
      ['python', 'data', 'stats', 'dl', 'llm'].every((c) => catSet.has(c) && Boolean(CHEAT_CATEGORY_META[c]?.label)) &&
      CHEAT_SHEETS.every(
        (s) =>
          catSet.has(s.category) &&
          typeof s.title === 'string' &&
          s.title.trim() &&
          typeof s.subtitle === 'string' &&
          s.subtitle.trim() &&
          typeof s.icon === 'string' &&
          s.icon.trim() &&
          /^#[0-9a-fA-F]{6}$/.test(s.color) &&
          Array.isArray(s.tags) &&
          s.tags.length >= 3 &&
          Number.isFinite(s.estimatedMinutes) &&
          s.estimatedMinutes > 0 &&
          Array.isArray(s.sections) &&
          s.sections.length >= 4,
      ),
  );
  check(
    'findCheatSheet：命中返回元数据，未知 slug 返回 undefined',
    findCheatSheet('transformer-llm')?.slug === 'transformer-llm' && findCheatSheet('not-exist') === undefined,
  );

  const sheetsDir = join(root, 'src', 'cheatsheets', 'sheets');
  const mdFiles = readdirSync(sheetsDir)
    .filter((f) => f.endsWith('.md'))
    .sort();
  const sortedSlugs = [...sheetSlugs].sort();
  check(
    '速查卡文件：6 份 .md 与 CHEAT_SHEETS[].slug 一一对应',
    mdFiles.length === 6 && mdFiles.every((f, i) => f === `${sortedSlugs[i]}.md`),
    mdFiles.join(', '),
  );

  /** 统计一份速查卡 Markdown：$$ 块数、代码围栏、表格分隔行、常见坑条目数 */
  const analyzeSheet = (text) => {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    let inFence = false;
    let openMath = false;
    let mathBlocks = 0;
    let fences = 0;
    let tableSep = false;
    let inPitfalls = false;
    let pitfallItems = 0;
    let inChecklist = false;
    let checklistItems = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();
      if (/^\s*(```|~~~)/.test(line)) {
        if (!inFence) fences += 1;
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      if (trimmed.startsWith('$$')) {
        if (openMath) {
          openMath = false;
          mathBlocks += 1;
        } else if (trimmed.length > 4 && trimmed.endsWith('$$')) {
          mathBlocks += 1;
        } else {
          openMath = true;
        }
        continue;
      }
      if (/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(line) && line.includes('-') && line.includes('|')) tableSep = true;
      if (/^##\s+/.test(trimmed)) {
        inPitfalls = /^##\s*常见坑\s*$/.test(trimmed);
        inChecklist = /^##\s*自检清单\s*$/.test(trimmed);
        continue;
      }
      if (inPitfalls && /^\d+\.\s+/.test(trimmed)) pitfallItems += 1;
      if (inChecklist && /^- (?:□|\[ \])\s+/.test(trimmed)) checklistItems += 1;
    }
    return { mathBlocks, fences, tableSep, pitfallItems, checklistItems, openMath };
  };

  const sheetIssues = [];
  const sheetStats = [];
  for (const sheet of CHEAT_SHEETS) {
    const text = read(`src/cheatsheets/sheets/${sheet.slug}.md`);
    const stat = analyzeSheet(text);
    sheetStats.push(`${sheet.slug}:${text.length}字/${stat.mathBlocks}公式/${stat.pitfallItems}坑/${stat.checklistItems}清单`);
    if (text.length < 3000) sheetIssues.push(`${sheet.slug} 字数 ${text.length} < 3000`);
    for (const heading of ['## 常见坑', '## 自检清单', '## 延伸阅读']) {
      if (!new RegExp(`^${heading}\\s*$`, 'm').test(text)) sheetIssues.push(`${sheet.slug} 缺少「${heading}」`);
    }
    if (stat.checklistItems < 6) sheetIssues.push(`${sheet.slug} 自检清单仅 ${stat.checklistItems} 条（< 6）`);
    if (stat.mathBlocks < 4) sheetIssues.push(`${sheet.slug} $$ 公式块仅 ${stat.mathBlocks} 个（< 4）`);
    if (stat.openMath) sheetIssues.push(`${sheet.slug} $$ 块未闭合`);
    if (!stat.tableSep) sheetIssues.push(`${sheet.slug} 缺少 Markdown 表格`);
    if (stat.fences < 1) sheetIssues.push(`${sheet.slug} 缺少代码围栏`);
    if (stat.pitfallItems < 5) sheetIssues.push(`${sheet.slug} 常见坑仅 ${stat.pitfallItems} 条（< 5）`);
    if (!/\$[^$\n]+\$/.test(text.replace(/\$\$[\s\S]*?\$\$/g, ''))) sheetIssues.push(`${sheet.slug} 缺少行内公式`);
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      const isCrlf = code === 13 && text.charCodeAt(i + 1) === 10;
      if ((code < 32 && code !== 10 && !isCrlf) || code === 127) {
        sheetIssues.push(`${sheet.slug} 含控制字符 0x${code.toString(16)}`);
        break;
      }
    }
    for (const issue of findCurrencyDollarIssues(text)) sheetIssues.push(`${sheet.slug}: ${issue}`);
  }
  check(
    '速查卡正文：6 张均 ≥3000 字、≥4 个 $$ 公式块、含表格/代码/≥5 条常见坑/自检清单/延伸阅读、无控制字符与货币 $ 误配对',
    sheetIssues.length === 0,
    sheetIssues.slice(0, 5).join('; ') || sheetStats.join(' | '),
  );

  const metaSrc = read('src/cheatsheets/meta.ts');
  check(
    'meta.ts：不引用 ?raw / React / loaders，可被守卫直接打包',
    !metaSrc.includes('?raw') &&
      !/from\s+['"](react|.*loaders)/.test(metaSrc) &&
      metaSrc.includes('export function findCheatSheet'),
  );
  const loadersSrc = read('src/cheatsheets/loaders.ts');
  const rawImports = [...loadersSrc.matchAll(/import\('\.\/sheets\/([a-z-]+)\.md\?raw'\)/g)].map((mm) => mm[1]);
  check(
    'loaders.ts：每个 slug 一条显式动态 import(...?raw)，无静态导入',
    rawImports.length === 6 &&
      expectedSlugs.every((s) => rawImports.includes(s)) &&
      !/^import\s/m.test(loadersSrc) &&
      loadersSrc.includes('export async function loadCheatSheetBody'),
    rawImports.join(', '),
  );

  const cheatListSrc = read('src/pages/CheatSheetsPage.tsx');
  const cheatDetailSrc = read('src/pages/CheatSheetPage.tsx');
  check(
    '速查卡页面：列表页渲染 .cheat-card + .cheat-filter-tab 且不导入 Markdown；详情页懒加载正文 + Markdown + 打印 + 未找到兜底',
    cheatListSrc.includes('cheat-card') &&
      cheatListSrc.includes('cheat-filter-tab') &&
      !cheatListSrc.includes('components/Markdown') &&
      cheatDetailSrc.includes("from '../components/Markdown'") &&
      cheatDetailSrc.includes('loadCheatSheetBody') &&
      cheatDetailSrc.includes('className="cheat-body') &&
      cheatDetailSrc.includes('window.print()') &&
      cheatDetailSrc.includes('未找到该速查卡'),
  );
  check(
    'App.tsx：/cheatsheets 与 /cheatsheets/:slug 懒加载路由',
    appSrc.includes("import('./pages/CheatSheetsPage')") &&
      appSrc.includes("import('./pages/CheatSheetPage')") &&
      appSrc.includes('path="/cheatsheets"') &&
      appSrc.includes('path="/cheatsheets/:slug"'),
  );
  check(
    'AppLayout.tsx：「学习」分组新增 /cheatsheets 入口（速查卡）',
    layoutSrc.includes('to="/cheatsheets"') && layoutSrc.includes('速查卡') && layoutSrc.includes('📇'),
  );
  const cheatCss = read('src/pages/cheatsheets.css');
  check(
    'cheatsheets.css：不定义 --db-* token，包含打印样式',
    !/^\s*--db-[\w-]+\s*:/m.test(cheatCss) && cheatCss.includes('@media print'),
  );

  /* ─────────────────── B5/B7：懒加载接线与演练场静态契约 ─────────────────── */

  const appLazyCount = (appSrc.match(/lazy\(\(/g) ?? []).length;
  check(
    'App.tsx：懒加载页面 ≥ 18 个，含 /weak-points、/weak-practice 路由，仍无静态页面导入',
    appLazyCount >= 18 &&
      appSrc.includes('path="/weak-points"') &&
      appSrc.includes('path="/weak-practice"') &&
      !appSrc.includes("from './pages/"),
    `lazy=${appLazyCount}`,
  );

  // AppLayout 顶层静态导入（文件开头连续的 import 语句）不得拉入演练场/编辑器/重依赖
  const layoutTopImports = [];
  for (const line of layoutSrc.split('\n')) {
    if (/^\s*import\s/.test(line)) layoutTopImports.push(line);
    else if (layoutTopImports.length > 0 && line.trim() !== '' && !/^\s*\*/.test(line) && !line.trim().startsWith('/*')) break;
  }
  const layoutTopImportText = layoutTopImports.join('\n');
  const forbiddenTopImports = ['PlaygroundDrawer', 'CodeEditor', 'sqlRunner', 'hybridRunner', 'SQL_DATASETS', 'Markdown', 'playground.css'];
  const leakedTopImports = forbiddenTopImports.filter((t) => layoutTopImportText.includes(t));
  check(
    'AppLayout.tsx：顶层静态导入不含演练场/编辑器/重依赖（PlaygroundDrawer 等 7 项）',
    layoutTopImports.length >= 8 && leakedTopImports.length === 0,
    leakedTopImports.join(', ') || `${layoutTopImports.length} 条静态导入`,
  );
  check(
    'AppLayout.tsx：PlaygroundDrawer 懒加载 + 条件挂载 + Alt+P（KeyP）开关 + 顶栏按钮',
    layoutSrc.includes("const PlaygroundDrawer = lazy(() => import('./PlaygroundDrawer')") &&
      layoutSrc.includes('playgroundOpen &&') &&
      layoutSrc.includes('setPlaygroundOpen((v) => !v)') &&
      layoutSrc.includes("e.code === 'KeyP'") &&
      layoutSrc.includes('e.altKey') &&
      layoutSrc.includes('topbar-playground-btn') &&
      layoutSrc.includes('<PlaygroundDrawer'),
  );
  check(
    'AppLayout.tsx：既有钉死字面量仍在（<SearchPalette、<StudyReminder、effectiveStreak(）',
    layoutSrc.includes('<SearchPalette') && layoutSrc.includes('<StudyReminder') && layoutSrc.includes('effectiveStreak('),
  );

  const pgSrc = read('src/components/PlaygroundDrawer.tsx');
  check(
    'PlaygroundDrawer.tsx：Python Hybrid（namespace playground / 30s）+ SQL（runSql / SQL_DATASETS）契约',
    pgSrc.includes('runPythonSmart(') &&
      pgSrc.includes("namespace: 'playground'") &&
      pgSrc.includes('timeoutMs: 30_000') &&
      pgSrc.includes('runSql(') &&
      pgSrc.includes('SQL_DATASETS') &&
      pgSrc.includes('PLAYGROUND_DRAFT_KEYS') &&
      pgSrc.includes('getDraftRaw(') &&
      pgSrc.includes('setDraftRaw('),
  );
  check(
    'PlaygroundDrawer.tsx：对话框语义（role=dialog / aria-modal / Esc 关闭）并自导入 playground.css',
    pgSrc.includes('role="dialog"') &&
      pgSrc.includes('aria-modal="true"') &&
      pgSrc.includes("e.key === 'Escape'") &&
      pgSrc.includes("import './playground.css'"),
  );
  const pgCss = read('src/components/playground.css');
  check(
    'playground.css：不定义 --db-* token，含 ≤820px 全宽与 prefers-reduced-motion',
    !/^\s*--db-[\w-]+\s*:/m.test(pgCss) &&
      pgCss.includes('@media (max-width: 820px)') &&
      pgCss.includes('prefers-reduced-motion'),
  );

  /* ─────────────────── 子阶段 ②：ml-classical-algorithms 重写质量守卫 ─────────────────── */

  // 重写进度清单：每完成一章（每次只写 1 章，共 8 批）把章节 id 加入此列表。
  // 已重写章节须满足：每节正文 3,000–6,000 字（> 6,000 仅软告警）、六段式标题齐全、每题显式 3 级 hints、
  // 每章 ≥ 12 题且 ≥ 3 道 code/sql 动手题、每节至少 1 个可运行 demo；全课程禁止 import 缺失包。
  const ML_CLASSICAL_REWRITTEN_CHAPTERS = ['ml-algo-c1'];
  const mlClassicalJson = readJson('content-data/courses/ml-classical-algorithms.json');
  const mlChaptersById = new Map((mlClassicalJson.chapters ?? []).map((c) => [c.id, c]));
  const mlSoftWarnings = [];
  const mlLenIssues = [];
  const mlHintIssues = [];
  const mlShapeIssues = [];
  const mlCountIssues = [];
  const mlDemoIssues = [];
  const mlForbiddenHits = [];

  const mlForbiddenRe = /\b(?:import|from)\s+(?:umap|shap|xgboost|lightgbm)\b/;
  const scanMlText = (where, text) => {
    if (typeof text !== 'string') return;
    if (mlForbiddenRe.test(text)) mlForbiddenHits.push(where);
  };

  for (const cid of ML_CLASSICAL_REWRITTEN_CHAPTERS) {
    const ch = mlChaptersById.get(cid);
    if (!ch) {
      mlShapeIssues.push(`缺少章节 ${cid}`);
      continue;
    }
    const lessonIds = new Set((ch.lessons ?? []).map((l) => l.id));
    for (const l of ch.lessons ?? []) {
      const len = (l.content ?? '').length;
      if (len < 3000) mlLenIssues.push(`${l.id} 仅 ${len} 字（< 3000）`);
      if (len > 6000) mlSoftWarnings.push(`${l.id} 为 ${len} 字（> 6000 软上限）`);
      const six = ((l.content ?? '').match(/^## [一二三四五六]、/gm) ?? []).length;
      if (six !== 6) mlShapeIssues.push(`${l.id} 六段式标题数 ${six} ≠ 6`);
      if (!Array.isArray(l.demos) || l.demos.length < 1) mlDemoIssues.push(`${l.id} 缺少可运行 demo`);
      scanMlText(`${l.id}.content`, l.content);
      for (const t of l.tips ?? []) scanMlText(`${l.id}.tips`, t.text);
      for (const d of l.demos ?? []) scanMlText(`${l.id}.demo`, d.code);
    }
    const exs = ch.exercises ?? [];
    const handsOn = exs.filter((e) => e.type === 'code' || e.type === 'sql').length;
    if (exs.length < 12) mlCountIssues.push(`${cid} 仅 ${exs.length} 题（< 12）`);
    if (handsOn < 3) mlCountIssues.push(`${cid} 仅 ${handsOn} 道 code/sql 动手题（< 3）`);
    for (const e of exs) {
      const hs = e.hints;
      if (!Array.isArray(hs) || hs.length !== 3 || hs.some((h) => typeof h !== 'string' || !h.trim() || h.length > 2000)) {
        mlHintIssues.push(`${e.id} 缺少显式 3 级 hints`);
      }
      if (!e.explanation || !String(e.explanation).trim()) mlShapeIssues.push(`${e.id} 缺少 explanation`);
      if (!e.relatedLessonId || !lessonIds.has(e.relatedLessonId)) mlShapeIssues.push(`${e.id} relatedLessonId 非法`);
      if (!(Number.isInteger(e.difficulty) && e.difficulty >= 1 && e.difficulty <= 5)) mlShapeIssues.push(`${e.id} difficulty 非法`);
      scanMlText(`${e.id}.question`, e.question);
      scanMlText(`${e.id}.explanation`, e.explanation);
      for (const h of Array.isArray(hs) ? hs : []) scanMlText(`${e.id}.hints`, h);
      if (e.type === 'code') {
        scanMlText(`${e.id}.starterCode`, e.starterCode);
        scanMlText(`${e.id}.answer`, e.answer);
        scanMlText(`${e.id}.tests`, e.tests);
        if (!Array.isArray(e.allowedModules) || e.allowedModules.length === 0) mlShapeIssues.push(`${e.id} 缺少 allowedModules`);
      }
      if (e.type === 'open') scanMlText(`${e.id}.referenceAnswer`, e.referenceAnswer);
    }
  }
  check(
    `ml-classical-algorithms：已重写章节（${ML_CLASSICAL_REWRITTEN_CHAPTERS.join(', ')}）每节正文 ≥ 3,000 字`,
    mlLenIssues.length === 0,
    mlLenIssues.join('；') || '全部达标',
  );
  check(
    'ml-classical-algorithms：已重写章节六段式标题齐全、每题含 explanation / relatedLessonId / difficulty，code 题含 allowedModules',
    mlShapeIssues.length === 0,
    mlShapeIssues.join('；') || '结构完整',
  );
  check(
    'ml-classical-algorithms：已重写章节每题均含显式 3 级 hints（3 个非空字符串，≤ 2000 字）',
    mlHintIssues.length === 0,
    mlHintIssues.join('；') || '全部显式 hints',
  );
  check(
    'ml-classical-algorithms：已重写章节每章 ≥ 12 题且 ≥ 3 道 code/sql 动手题',
    mlCountIssues.length === 0,
    mlCountIssues.join('；') || '题量与动手题达标',
  );
  check(
    'ml-classical-algorithms：已重写章节每节至少 1 个可运行 demo',
    mlDemoIssues.length === 0,
    mlDemoIssues.join('；') || 'demo 齐全',
  );
  check(
    'ml-classical-algorithms：全课程禁止 import umap / shap / xgboost / lightgbm',
    mlForbiddenHits.length === 0,
    mlForbiddenHits.join('；') || '无缺失包导入',
  );
  if (mlSoftWarnings.length) {
    console.log(`⚠ 软上限告警（> 6,000 字，不计失败）：${mlSoftWarnings.join('；')}`);
  }

  console.log(`\nPhase 4 守卫：${pass} 通过，${fail} 失败`);
  process.exitCode = fail === 0 ? 0 : 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
