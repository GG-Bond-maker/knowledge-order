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
 */
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CATALOG_VERSION, toCatalogCourse } from '../server/catalog.mjs';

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

  /* ─────────────────── 静态断言：接线 ─────────────────── */

  const contentIndex = read('src/content/index.ts');
  check(
    'content/index.ts：RAW_COURSES 统一经 applyCourseMeta 合并元数据',
    contentIndex.includes("from '../data/courseMeta'") && contentIndex.includes('RAW_COURSES.map(applyCourseMeta)'),
  );
  check(
    'content/index.ts：validateContent 校验 role / equivalentTo / universityRef / hints',
    ['role', 'equivalentTo', 'universityRef', 'hints'].every((k) => contentIndex.includes(k)) &&
      contentIndex.includes('https://'),
  );

  const syncSrc = read('scripts/sync-content.mjs');
  check(
    'sync-content.mjs：课程白名单保留 role / equivalentTo / universityRef',
    syncSrc.includes('role: c.role') && syncSrc.includes('equivalentTo: c.equivalentTo') && syncSrc.includes('universityRef: c.universityRef'),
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

  const pkg = JSON.parse(read('package.json'));
  check('package.json：audit 纳入 phase4-guards，提供 meta:apply', String(pkg.scripts.audit).includes('phase4-guards') && Boolean(pkg.scripts['meta:apply']));

  console.log(`\nPhase 4 守卫：${pass} 通过，${fail} 失败`);
  process.exitCode = fail === 0 ? 0 : 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
