/**
 * Phase 3 回归守卫（纯逻辑 + 静态断言）
 *
 * 用法：node scripts/phase3-guards.mjs
 *
 * 覆盖：
 *   - 复习调度：未到期提交不重排 / 到期答对升级 / 到期答错回退 / lastReviewAt 只在到期写入
 *   - daily.solved：只计答对、按 solvedIds 去重、旧记录基线保留
 *   - effectiveStreak：今天 / 昨天保留，断签衰减为 0（不改存储值）
 *   - upcomingLoad：按本地日历日分桶（22:00 不把明早算进今天）；todayReviewStats 只认 lastReviewAt
 *   - stateMerge：mastery / lessons / daily / notes / knowledge 合并、墓碑、resetAt
 *   - draftStore：聚合键读写、旧键迁移、LRU 上限、配额降级、pruneDrafts
 *   - modulePolicy：isModuleAllowed 边界、错误文案、wrapPythonWithModulePolicy
 *   - 静态断言：路由懒加载、manualChunks、内容不入 JS、图示懒加载与全覆盖、resetProgress 保留笔记、
 *     Pyodide 无顶层 window/document、后端目录/搜索/用户态端点存在
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.tmp-phase3-guards');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'guards.mjs');

/* ─────────────────── 模拟 localStorage（需在导入模块前就位：studyState 顶层会读一次） ─────────────────── */
function createMockStorage() {
  const map = new Map();
  const store = {
    quota: Number.POSITIVE_INFINITY,
    failAlways: false,
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      const key = String(k);
      return map.has(key) ? map.get(key) : null;
    },
    setItem(k, v) {
      const s = String(v);
      if (store.failAlways || s.length > store.quota) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(String(k), s);
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
    _keys() {
      return [...map.keys()];
    },
  };
  return store;
}
const mockStorage = createMockStorage();
globalThis.localStorage = mockStorage;

await build({
  stdin: {
    contents: `
export {
  recordAttempt,
  getState,
  applyExternalState,
  effectiveStreak,
  todayStr,
  defaultPlan,
  resetProgress,
  upsertNote,
} from './src/store/studyState.ts';
export {
  upcomingLoad,
  todayReviewStats,
  scheduleNext,
  scheduleFirst,
  isDue,
} from './src/store/reviewScheduler.ts';
export {
  mergeProgress,
  mergeNotes,
  splitProgress,
  splitNotes,
  stableStringify,
  fnv1a,
  hashProgress,
  hashNotes,
} from './src/store/stateMerge.ts';
export {
  DRAFTS_KEY,
  MAX_ENTRIES,
  MAX_BYTES,
  resetDraftCache,
  migrateLegacyDrafts,
  getDraft,
  setDraft,
  getDraftRaw,
  setDraftRaw,
  removeDraft,
  getDraftKeys,
  pruneDrafts,
} from './src/store/draftStore.ts';
export { getStorageWarning, clearStorageWarning } from './src/store/storageWarning.ts';
export {
  isModuleAllowed,
  formatAllowedModulesError,
  wrapPythonWithModulePolicy,
} from './src/engine/modulePolicy.ts';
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
  define: {
    'import.meta.env': JSON.stringify({ BASE_URL: '/', VITE_API_BASE: '/api' }),
  },
  external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom'],
});

const m = await import(pathToFileURL(outFile).href);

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
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const exists = (rel) => existsSync(join(root, rel));

const emptyState = () => ({
  version: 2,
  mastery: {},
  daily: {},
  lessons: {},
  notes: {},
  knowledge: {},
  plan: { ...m.defaultPlan(), dailyGoal: 20 },
  streakDays: 0,
  longestStreak: 0,
});
const fakeExercise = (id) => ({
  id,
  type: 'single',
  difficulty: 1,
  question: 'guard',
  options: [{ value: 'A', text: 'A' }],
  answer: 'A',
});
const attempt = (id, correct) =>
  m.recordAttempt({
    exercise: fakeExercise(id),
    courseId: 'guard-course',
    chapterId: 'guard-ch',
    correct,
    score: correct ? 1 : 0,
    durationMs: 1000,
    answer: 'A',
  });

try {
  /* ═══════════ 1. 复习调度：只在到期时重排 ═══════════ */
  const today = m.todayStr();
  m.applyExternalState(emptyState());
  attempt('rv-1', true);
  let rv = m.getState().mastery['rv-1'];
  const firstNext = rv.nextReviewAt;
  check(
    '首次答对进入复习队列：stage=0、1 天后到期、reviewCount=0、lastReviewAt 未写入',
    rv.reviewStage === 0 && firstNext > Date.now() && rv.reviewCount === 0 && rv.lastReviewAt === undefined,
    JSON.stringify({ stage: rv.reviewStage, reviewCount: rv.reviewCount }),
  );
  attempt('rv-1', true);
  attempt('rv-1', true);
  rv = m.getState().mastery['rv-1'];
  check(
    '未到期重复答对：reviewStage / nextReviewAt / reviewCount 保持不变',
    rv.reviewStage === 0 && rv.nextReviewAt === firstNext && rv.reviewCount === 0,
    JSON.stringify({ stage: rv.reviewStage, reviewCount: rv.reviewCount }),
  );
  check(
    '未到期重复答对：不写 lastReviewAt、不计入 daily.reviews',
    rv.lastReviewAt === undefined && (m.getState().daily[today].reviews ?? 0) === 0,
  );
  attempt('rv-1', false);
  rv = m.getState().mastery['rv-1'];
  check(
    '未到期答错：不重排、不回退、不计复习',
    rv.reviewStage === 0 && rv.nextReviewAt === firstNext && rv.reviewCount === 0 && rv.lastReviewAt === undefined,
  );

  // 到期答对
  const dueBase = m.getState();
  m.applyExternalState({
    ...dueBase,
    mastery: { ...dueBase.mastery, 'rv-1': { ...dueBase.mastery['rv-1'], nextReviewAt: Date.now() - 2000 } },
  });
  const beforeDue = Date.now();
  attempt('rv-1', true);
  rv = m.getState().mastery['rv-1'];
  check(
    '到期答对：stage 升到 1、reviewCount=1、nextReviewAt 后移、lastReviewAt=本次时间、daily.reviews=1',
    rv.reviewStage === 1 &&
      rv.reviewCount === 1 &&
      rv.nextReviewAt > Date.now() &&
      typeof rv.lastReviewAt === 'number' &&
      rv.lastReviewAt >= beforeDue &&
      m.getState().daily[today].reviews === 1,
    JSON.stringify({ stage: rv.reviewStage, reviewCount: rv.reviewCount, reviews: m.getState().daily[today].reviews }),
  );
  const keptReviewAt = rv.lastReviewAt;
  attempt('rv-1', false);
  rv = m.getState().mastery['rv-1'];
  check(
    '到期复习后再未到期提交：lastReviewAt 保留上次到期时间、reviews 不增',
    rv.lastReviewAt === keptReviewAt && m.getState().daily[today].reviews === 1,
  );

  // 到期答错：阶段回退 2（stage=3 → 1）
  const backBase = m.getState();
  m.applyExternalState({
    ...backBase,
    mastery: {
      ...backBase.mastery,
      'rv-1': { ...backBase.mastery['rv-1'], reviewStage: 3, reviewCount: 4, nextReviewAt: Date.now() - 5000 },
    },
  });
  attempt('rv-1', false);
  rv = m.getState().mastery['rv-1'];
  check(
    '到期答错：阶段回退 2（3 → 1）、reviewCount+1、nextReviewAt 安排在 2 天后',
    rv.reviewStage === 1 && rv.reviewCount === 5 && rv.nextReviewAt > Date.now() + 86400000 && rv.lastReviewAt >= beforeDue,
    JSON.stringify({ stage: rv.reviewStage, reviewCount: rv.reviewCount }),
  );
  check('isDue：未到期返回 false', m.isDue(rv) === false);

  /* ═══════════ 2. daily.solved：只计答对且去重 ═══════════ */
  m.applyExternalState(emptyState());
  attempt('sv-1', false);
  check(
    '答错不增加 solved（solved=0, solvedIds=[]）',
    m.getState().daily[today].solved === 0 && Array.isArray(m.getState().daily[today].solvedIds) && m.getState().daily[today].solvedIds.length === 0,
  );
  attempt('sv-1', true);
  check(
    '当天先错后对：首次答对计 1',
    m.getState().daily[today].solved === 1 && m.getState().daily[today].solvedIds.join() === 'sv-1',
  );
  attempt('sv-1', true);
  attempt('sv-1', false);
  attempt('sv-1', true);
  check(
    '同日重复答对 / 答错不重复计数',
    m.getState().daily[today].solved === 1 && m.getState().daily[today].solvedIds.length === 1,
    JSON.stringify(m.getState().daily[today]),
  );
  attempt('sv-2', true);
  check('另一题答对 +1', m.getState().daily[today].solved === 2 && m.getState().daily[today].solvedIds.length === 2);

  // 旧记录没有 solvedIds：保留 solved 原值作基线
  const legacyBase = m.getState();
  m.applyExternalState({
    ...legacyBase,
    daily: { ...legacyBase.daily, [today]: { date: today, attempts: 3, correct: 2, solved: 7, minutes: 1, reviews: 0 } },
  });
  attempt('sv-3', false);
  check('旧记录（无 solvedIds）答错：保留原 solved=7', m.getState().daily[today].solved === 7 && m.getState().daily[today].solvedIds.length === 0);
  attempt('sv-3', true);
  check(
    '旧记录基线 + 首次答对 = 8',
    m.getState().daily[today].solved === 8 && m.getState().daily[today].solvedIds.join() === 'sv-3',
    JSON.stringify(m.getState().daily[today]),
  );

  /* ═══════════ 3. effectiveStreak ═══════════ */
  const refNow = new Date(2026, 11, 20, 10, 0, 0);
  const minus2 = new Date(refNow);
  minus2.setDate(minus2.getDate() - 2);
  check('有效打卡：今天 → streakDays', m.effectiveStreak({ streakDays: 5, lastActiveDate: '2026-12-20' }, refNow) === 5);
  check('有效打卡：昨天 → streakDays', m.effectiveStreak({ streakDays: 5, lastActiveDate: '2026-12-19' }, refNow) === 5);
  check('有效打卡：前天 → 断签为 0', m.effectiveStreak({ streakDays: 5, lastActiveDate: m.todayStr(minus2) }, refNow) === 0);
  check(
    '有效打卡：缺少 lastActiveDate 或 streakDays=0 → 0',
    m.effectiveStreak({ streakDays: 7 }, refNow) === 0 && m.effectiveStreak({ streakDays: 0, lastActiveDate: '2026-12-20' }, refNow) === 0,
  );
  check(
    '有效打卡：跨年边界（12/31 在 1/1 视为昨天；12/30 视为断签）',
    m.effectiveStreak({ streakDays: 3, lastActiveDate: '2025-12-31' }, new Date(2026, 0, 1, 0, 30)) === 3 &&
      m.effectiveStreak({ streakDays: 3, lastActiveDate: '2025-12-30' }, new Date(2026, 0, 1, 0, 30)) === 0,
  );
  // 读取时不改写存储值
  const streakBase = m.getState();
  m.applyExternalState({ ...streakBase, streakDays: 9, longestStreak: 12, lastActiveDate: '2025-01-01' });
  const eff = m.effectiveStreak(m.getState());
  check(
    'effectiveStreak 不修改存储值（getState().streakDays 仍为 9）',
    eff === 0 && m.getState().streakDays === 9 && JSON.parse(localStorage.getItem('knowledge-order:state:v2')).streakDays === 9,
  );

  /* ═══════════ 4. upcomingLoad / todayReviewStats ═══════════ */
  const mkM = (id, t, extra = {}) => ({
    exerciseId: id,
    courseId: 'c',
    chapterId: 'ch',
    attemptCount: 1,
    correctCount: 1,
    consecutiveCorrect: 1,
    lastCorrect: true,
    lastAttemptAt: 1,
    everWrong: false,
    bookmarked: false,
    nextReviewAt: t,
    ...extra,
  });
  const fixed2200 = new Date(2026, 11, 20, 22, 0, 0).getTime();
  const mastery = {
    overdue: mkM('o', fixed2200 - 2 * 86400000),
    todayLate: mkM('t', new Date(2026, 11, 20, 23, 30, 0).getTime()),
    tomorrowEarly: mkM('m', new Date(2026, 11, 21, 8, 0, 0).getTime()),
    day2: mkM('d2', new Date(2026, 11, 22, 0, 0, 0).getTime()),
    day3: mkM('d3', new Date(2026, 11, 23, 12, 0, 0).getTime()),
  };
  const load = m.upcomingLoad(mastery, 5, fixed2200);
  check(
    'upcomingLoad 22:00 按本地日历日分桶：今天含逾期+今日。[2,1,1,1,0]',
    JSON.stringify(load.map((x) => x.count)) === '[2,1,1,1,0]',
    JSON.stringify(load),
  );
  check(
    'upcomingLoad 标签：今天 / 明天 / M/D',
    load.map((x) => x.date).join('|') === '今天|明天|12/22|12/23|12/24',
    load.map((x) => x.date).join('|'),
  );
  const loadMonth = m.upcomingLoad(
    { x: mkM('x', new Date(2026, 11, 1, 0, 0, 0).getTime()) },
    3,
    new Date(2026, 10, 30, 23, 0, 0).getTime(),
  );
  check(
    'upcomingLoad 跨月：11/30 23:00 的「明天」为 12/1 且计入第 2 桶',
    loadMonth.map((x) => x.date).join('|') === '今天|明天|12/2' && loadMonth[1].count === 1 && loadMonth[0].count === 0,
    JSON.stringify(loadMonth),
  );

  const statNow = Date.now();
  const tenAmToday = new Date();
  tenAmToday.setHours(10, 0, 0, 0);
  const dayAgo = statNow - 2 * 86400000;
  const reviewStats = m.todayReviewStats(
    {
      dueNow: mkM('a', statNow - 1000),
      notDueSubmitted: mkM('b', statNow + 86400000, { reviewCount: 2, lastAttemptAt: tenAmToday.getTime() }),
      reviewedToday: mkM('c', statNow + 86400000, {
        reviewCount: 1,
        lastAttemptAt: tenAmToday.getTime(),
        lastReviewAt: tenAmToday.getTime(),
      }),
      reviewedOld: mkM('d', statNow + 86400000, { reviewCount: 1, lastAttemptAt: dayAgo, lastReviewAt: dayAgo }),
    },
    statNow,
  );
  check(
    'todayReviewStats：due 只计到期；reviewedToday 只认 lastReviewAt 在今天（未到期提交不算）',
    reviewStats.due === 1 && reviewStats.reviewedToday === 1,
    JSON.stringify(reviewStats),
  );

  /* ═══════════ 5. stateMerge ═══════════ */
  check(
    'stableStringify：键顺序无关',
    m.stableStringify({ b: 1, a: { y: 2, x: 1 } }) === m.stableStringify({ a: { x: 1, y: 2 }, b: 1 }),
  );
  check(
    'fnv1a：确定且与顺序有关',
    m.fnv1a('hello') === m.fnv1a('hello') && m.fnv1a('ab') !== m.fnv1a('ba') && /^[0-9a-f]{8}$/.test(m.fnv1a('knowledge')),
  );
  check(
    'hashProgress：字段顺序改变指纹不变',
    m.hashProgress({ mastery: {}, daily: {}, lessons: {}, plan: { dailyGoal: 20 }, streakDays: 1, longestStreak: 2 }) ===
      m.hashProgress({ longestStreak: 2, streakDays: 1, plan: { dailyGoal: 20 }, lessons: {}, daily: {}, mastery: {} }),
  );

  const planA = { dailyGoal: 20, activeWeekdays: [1, 2, 3, 4, 5, 6, 0], reminderEnabled: false, startDate: '2026-01-01' };
  const planB = { ...planA, dailyGoal: 50 };
  const localP = {
    mastery: {
      same: { ...mkM('same', 100), lastAttemptAt: 500, correctCount: 1 },
      differ: { ...mkM('differ', 100), lastAttemptAt: 500, correctCount: 1 },
      onlyLocal: { ...mkM('onlyLocal', 100), lastAttemptAt: 300 },
    },
    daily: {
      '2026-01-01': { date: '2026-01-01', attempts: 2, correct: 1, solved: 1, minutes: 1, solvedIds: ['a'] },
      '2026-01-02': { date: '2026-01-02', attempts: 1, correct: 1, solved: 1, minutes: 1 },
    },
    lessons: {
      same: { lessonId: 'same', courseId: 'c', chapterId: 'ch', read: true, readAt: 100 },
      newer: { lessonId: 'newer', courseId: 'c', chapterId: 'ch', read: true, readAt: 900 },
    },
    plan: planA,
    streakDays: 2,
    longestStreak: 3,
    updatedAt: 1000,
  };
  const remoteP = {
    mastery: {
      same: { ...mkM('same', 100), lastAttemptAt: 500, correctCount: 9 },
      differ: { ...mkM('differ', 100), lastAttemptAt: 800, correctCount: 7 },
      onlyRemote: { ...mkM('onlyRemote', 100), lastAttemptAt: 300 },
    },
    daily: {
      '2026-01-01': { date: '2026-01-01', attempts: 3, correct: 3, solved: 2, minutes: 5, solvedIds: ['b'] },
      '2026-01-03': { date: '2026-01-03', attempts: 1, correct: 0, solved: 0, minutes: 1, solvedIds: [] },
    },
    lessons: {
      same: { lessonId: 'same', courseId: 'c', chapterId: 'ch', read: true, readAt: 100 },
      newer: { lessonId: 'newer', courseId: 'c', chapterId: 'ch', read: false, readAt: 200 },
    },
    plan: planB,
    streakDays: 8,
    longestStreak: 8,
    updatedAt: 2000,
  };
  const mergedP = m.mergeProgress(localP, remoteP);
  check(
    'mergeProgress mastery：按 lastAttemptAt 取新、相同取本地、并集',
    mergedP.mastery.same.correctCount === 1 &&
      mergedP.mastery.differ.correctCount === 7 &&
      Boolean(mergedP.mastery.onlyLocal) &&
      Boolean(mergedP.mastery.onlyRemote),
  );
  check(
    'mergeProgress daily：attempts 大者胜出，solved 取大、solvedIds 取并集',
    mergedP.daily['2026-01-01'].attempts === 3 &&
      mergedP.daily['2026-01-01'].solved === 2 &&
      mergedP.daily['2026-01-01'].solvedIds.slice().sort().join() === 'a,b' &&
      Boolean(mergedP.daily['2026-01-02']) &&
      Boolean(mergedP.daily['2026-01-03']),
    JSON.stringify(mergedP.daily['2026-01-01']),
  );
  check('mergeProgress lessons：按 readAt 取新', mergedP.lessons.newer.read === true && mergedP.lessons.newer.readAt === 900);
  check(
    'mergeProgress plan/streak：取 updatedAt 更新一侧（远端 2000 > 本地 1000）',
    mergedP.plan.dailyGoal === 50 && mergedP.streakDays === 8 && mergedP.longestStreak === 8 && mergedP.updatedAt === 2000,
  );
  const mergedP2 = m.mergeProgress({ ...localP, updatedAt: 500 }, { ...remoteP, updatedAt: 500 });
  check('mergeProgress plan/streak：updatedAt 相同取本地', mergedP2.plan.dailyGoal === 20 && mergedP2.streakDays === 2);

  // resetAt 墓碑：重置前的远端记录不复活，重置后的保留（使用真实量级时间戳，按日历日判断 daily）
  const resetAt = statNow - 60_000;
  const resetDay = m.todayStr(new Date(resetAt));
  const resetP = {
    mastery: {},
    daily: {},
    lessons: {},
    plan: planA,
    streakDays: 0,
    longestStreak: 0,
    updatedAt: resetAt + 10_000,
    tombstones: { resetAt },
  };
  const staleRemote = {
    mastery: {
      oldOne: { ...mkM('oldOne', 100), lastAttemptAt: resetAt - 86_400_000 },
      freshOne: { ...mkM('freshOne', 100), lastAttemptAt: resetAt + 5000 },
    },
    daily: { [resetDay]: { date: resetDay, attempts: 1, correct: 1, solved: 1, minutes: 1 } },
    lessons: { oldLesson: { lessonId: 'oldLesson', courseId: 'c', chapterId: 'ch', read: true, readAt: resetAt - 86_400_000 } },
    plan: planA,
    streakDays: 1,
    longestStreak: 1,
    updatedAt: resetAt - 1000,
  };
  const resetMerged = m.mergeProgress(resetP, staleRemote);
  check(
    'mergeProgress resetAt 墓碑：早于重置的远端 mastery/lessons/daily 不复活，晚于重置的保留',
    !resetMerged.mastery.oldOne &&
      Boolean(resetMerged.mastery.freshOne) &&
      !resetMerged.lessons.oldLesson &&
      !resetMerged.daily[resetDay],
    JSON.stringify({ mastery: Object.keys(resetMerged.mastery), daily: Object.keys(resetMerged.daily) }),
  );

  const note = (id, updatedAt, content) => ({
    id,
    targetType: 'lesson',
    targetId: `t-${id}`,
    courseId: 'c',
    chapterId: 'ch',
    targetTitle: 't',
    content,
    createdAt: 1,
    updatedAt,
  });
  const localN = {
    notes: { n1: note('n1', 100, 'local'), n2: note('n2', 500, 'local-new'), nDel: note('nDel', 100, 'local-old') },
    knowledge: { k1: { id: 'k1', title: 'local', updatedAt: 100 } },
    tombstones: { notes: { nDel: 400 }, knowledge: {} },
  };
  const remoteN = {
    notes: { n1: note('n1', 300, 'remote-new'), n2: note('n2', 200, 'remote-old'), nDel: note('nDel', 450, 'remote-rebuilt') },
    knowledge: { k1: { id: 'k1', title: 'remote', updatedAt: 200 }, kDel: { id: 'kDel', title: 'x', updatedAt: 100 } },
    tombstones: { knowledge: { kDel: 300 } },
  };
  const mergedN = m.mergeNotes(localN, remoteN);
  check(
    'mergeNotes：按 updatedAt 取新（相同取本地）',
    mergedN.notes.n1.content === 'remote-new' && mergedN.notes.n2.content === 'local-new' && mergedN.knowledge.k1.title === 'remote',
  );
  check(
    'mergeNotes：删除墓碑优先于更旧的记录；重建记录（updatedAt ≥ 墓碑）保留并清理墓碑',
    mergedN.notes.nDel.content === 'remote-rebuilt' && !mergedN.knowledge.kDel,
    JSON.stringify({ nDel: mergedN.notes.nDel?.content, tombstones: mergedN.tombstones }),
  );
  check(
    'mergeNotes：被清理的墓碑不再残留（nDel 墓碑已移除）',
    !mergedN.tombstones?.notes?.nDel && Boolean(mergedN.tombstones?.knowledge?.kDel),
  );
  const mergedDel = m.mergeNotes(localN, { notes: { nDel: note('nDel', 300, 'remote-older-than-tomb') }, knowledge: {} });
  check('mergeNotes：墓碑时间戳大于记录 updatedAt → 记录被删除', !mergedDel.notes.nDel);

  /* ═══════════ 6. draftStore ═══════════ */
  mockStorage.clear();
  mockStorage.quota = Number.POSITIVE_INFINITY;
  mockStorage.failAlways = false;
  m.clearStorageWarning();
  m.resetDraftCache();

  m.setDraft('knowledge-order:code:x1', { code: 'print(1)' });
  m.setDraftRaw('knowledge-order:demo:py:abc', 'raw demo code\nwith newline');
  check('draftStore：聚合键读写往返', m.getDraft('knowledge-order:code:x1').found === true && m.getDraft('knowledge-order:code:x1').value.code === 'print(1)');
  check('draftStore：demo 原始字符串无损保存', m.getDraftRaw('knowledge-order:demo:py:abc') === 'raw demo code\nwith newline');
  check(
    'draftStore：只写聚合键，不产生分散键',
    mockStorage._keys().join() === m.DRAFTS_KEY && Object.keys(JSON.parse(localStorage.getItem(m.DRAFTS_KEY)).entries).length === 2,
  );
  m.removeDraft('knowledge-order:code:x1');
  check('draftStore：removeDraft 删除条目', m.getDraft('knowledge-order:code:x1').found === false && m.getDraftKeys().length === 1);

  // 旧键一次性迁移
  mockStorage.clear();
  m.resetDraftCache();
  localStorage.setItem('knowledge-order:code:legacy-code', JSON.stringify({ v: 'x = 1' }));
  localStorage.setItem('knowledge-order:sql:legacy-sql', JSON.stringify({ v: 'SELECT 1' }));
  localStorage.setItem('knowledge-order:open:legacy-open', JSON.stringify({ v: '我的简答' }));
  localStorage.setItem('knowledge-order:demo:py:legacy', 'raw legacy demo');
  const legacyLeft = ['knowledge-order:code:legacy-code', 'knowledge-order:sql:legacy-sql', 'knowledge-order:open:legacy-open', 'knowledge-order:demo:py:legacy'];
  const migrated = m.migrateLegacyDrafts();
  check('draftStore：旧键迁移 4 条', migrated === 4, `migrated=${migrated}`);
  check(
    'draftStore：迁移后值无损（结构化 JSON + demo 原始字符串）',
    m.getDraft('knowledge-order:code:legacy-code').value.v === 'x = 1' &&
      m.getDraft('knowledge-order:sql:legacy-sql').value.v === 'SELECT 1' &&
      m.getDraft('knowledge-order:open:legacy-open').value.v === '我的简答' &&
      m.getDraftRaw('knowledge-order:demo:py:legacy') === 'raw legacy demo',
  );
  check(
    'draftStore：迁移后旧键已删除、仅剩聚合键',
    legacyLeft.every((k) => localStorage.getItem(k) === null) && mockStorage._keys().join() === m.DRAFTS_KEY,
    mockStorage._keys().join(', '),
  );
  check('draftStore：迁移幂等（再次迁移返回 0）', m.migrateLegacyDrafts() === 0);

  // LRU 条数上限
  mockStorage.clear();
  m.resetDraftCache();
  for (let i = 0; i < m.MAX_ENTRIES + 5; i += 1) m.setDraft(`k-${String(i).padStart(4, '0')}`, i);
  const keysAfterCap = m.getDraftKeys();
  check(
    `draftStore：条数上限 ${m.MAX_ENTRIES}，淘汰最旧 5 条`,
    keysAfterCap.length === m.MAX_ENTRIES && !keysAfterCap.includes('k-0000') && !keysAfterCap.includes('k-0004') && keysAfterCap.includes('k-0005') && keysAfterCap.includes('k-0304'),
    `len=${keysAfterCap.length}`,
  );
  check('draftStore：MAX_BYTES 常量存在', m.MAX_BYTES === 1_500_000);

  // 配额降级：超配额先淘汰一半最旧条目重试
  mockStorage.clear();
  m.resetDraftCache();
  for (let i = 0; i < 10; i += 1) m.setDraft(`q-${i}`, 'x'.repeat(200));
  const sizeBefore = localStorage.getItem(m.DRAFTS_KEY).length;
  mockStorage.quota = sizeBefore + 250;
  m.setDraft('q-big', 'y'.repeat(400));
  const keysAfterQuota = m.getDraftKeys();
  check(
    'draftStore：配额不足时淘汰一半最旧条目后重试成功，新条目保留',
    keysAfterQuota.length < 11 && keysAfterQuota.includes('q-big') && !keysAfterQuota.includes('q-0') && !m.getStorageWarning(),
    `len=${keysAfterQuota.length} keys=${keysAfterQuota.join(',')}`,
  );

  // 始终失败：保留当前条目并触发存储告警
  mockStorage.quota = Number.POSITIVE_INFINITY;
  mockStorage.failAlways = true;
  m.setDraft('q-final', 'z');
  check('draftStore：持续配额失败触发存储告警', m.getStorageWarning() === true);
  mockStorage.failAlways = false;
  m.clearStorageWarning();

  // pruneDrafts
  mockStorage.clear();
  m.resetDraftCache();
  for (let i = 0; i < 10; i += 1) m.setDraft(`p-${i}`, i);
  const pruned = m.pruneDrafts(0.5);
  check('draftStore：pruneDrafts(0.5) 淘汰一半最旧条目', pruned === 5 && m.getDraftKeys().length === 5 && !m.getDraftKeys().includes('p-0'));
  mockStorage.clear();
  m.resetDraftCache();

  /* ═══════════ 7. modulePolicy ═══════════ */
  check(
    'isModuleAllowed：undefined 不限制；[] 拒绝一切',
    m.isModuleAllowed('os', undefined) === true && m.isModuleAllowed('math', undefined) === true && m.isModuleAllowed('math', []) === false,
  );
  check(
    'isModuleAllowed：精确匹配 + 子模块前缀 + from 父包规则',
    m.isModuleAllowed('math', ['math', 'random']) === true &&
      m.isModuleAllowed('math.sqrt', ['math']) === true &&
      m.isModuleAllowed('urllib.parse.quote', ['urllib.parse']) === true &&
      m.isModuleAllowed('urllib.request', ['urllib.parse']) === false &&
      m.isModuleAllowed('urllib', ['urllib.parse']) === true &&
      m.isModuleAllowed('os', ['math']) === false,
  );
  check(
    'isModuleAllowed：空模块名拒绝、空规则忽略、去空白',
    m.isModuleAllowed('', ['math']) === false &&
      m.isModuleAllowed('math', ['', ' math ']) === true &&
      m.isModuleAllowed('html.parser', ['html.parser']) === true &&
      m.isModuleAllowed('collections', ['collections.abc']) === true,
  );
  const errEmpty = m.formatAllowedModulesError([], ['os', 'os', 'sys']);
  check('formatAllowedModulesError：[] 文案 + 去重', errEmpty === '本题不允许导入任何模块；检测到不允许的导入：os、sys', errEmpty);
  const errList = m.formatAllowedModulesError(['math', 'random'], ['os']);
  check(
    'formatAllowedModulesError：列表文案',
    errList === '本题仅允许导入模块：math、random；检测到不允许的导入：os',
    errList,
  );
  check('formatAllowedModulesError：空违规列表回退为未知模块', m.formatAllowedModulesError(['math'], []).includes('未知模块'));
  const rawCode = 'import math\nprint("hi")\n';
  check('wrapPythonWithModulePolicy：undefined 原样返回', m.wrapPythonWithModulePolicy(rawCode, undefined) === rawCode);
  const wrapped = m.wrapPythonWithModulePolicy(rawCode, ['math']);
  check(
    'wrapPythonWithModulePolicy：包含静态预检 + 运行时钩子 + 用户代码字面量',
    wrapped.includes('_da_check_imports(__da_user_code, __da_allowed_modules)') &&
      wrapped.includes('_da_import_guard(__da_allowed_modules, __da_user_ns)') &&
      wrapped.includes(`__da_user_code = ${JSON.stringify(rawCode)}`) &&
      wrapped.includes('__da_allowed_modules = ["math"]') &&
      wrapped.includes('exec(compile(__da_user_code, "<solution>", "exec"), globals())'),
  );
  check(
    'wrapPythonWithModulePolicy：[] 生成 ["..."]=[] 的检查',
    m.wrapPythonWithModulePolicy('x = 1', []).includes('__da_allowed_modules = []'),
  );

  /* ═══════════ 8. resetProgress 保留笔记（运行时） ═══════════ */
  m.applyExternalState(emptyState());
  attempt('keep-1', true);
  m.markLessonRead?.({ lessonId: 'l1', courseId: 'c', chapterId: 'ch', read: true });
  const noteId = m.upsertNote({
    targetType: 'lesson',
    targetId: 'py-l-1',
    courseId: 'python',
    chapterId: 'python-1',
    targetTitle: '变量',
    content: '重置进度后这条笔记必须还在',
  });
  m.resetProgress();
  const afterReset = m.getState();
  check(
    'resetProgress：清空 mastery/daily/lessons/streak，但保留 notes/knowledge/plan',
    Object.keys(afterReset.mastery).length === 0 &&
      Object.keys(afterReset.daily).length === 0 &&
      Object.keys(afterReset.lessons).length === 0 &&
      afterReset.streakDays === 0 &&
      Boolean(afterReset.notes[noteId]) &&
      afterReset.notes[noteId].content === '重置进度后这条笔记必须还在' &&
      afterReset.plan.dailyGoal === 20,
    `notes=${Object.keys(afterReset.notes).length}`,
  );

  /* ═══════════ 9. 静态断言 ═══════════ */
  const appTsx = read('src/App.tsx');
  const lazyPages = (appTsx.match(/lazy\(\(\) =>/g) ?? []).length;
  check(
    'App.tsx：全部 14 个页面使用 React.lazy 懒加载',
    lazyPages >= 14 && appTsx.includes('<Suspense') && !/from '\.\/pages\//.test(appTsx),
    `lazy=${lazyPages}`,
  );
  const viteCfg = read('vite.config.ts');
  check(
    'vite.config.ts：无 catch-all vendor，仅固定 vendor-react 等已知依赖',
    !/return\s+['"]vendor['"]/.test(viteCfg) &&
      viteCfg.includes("return 'vendor-react'") &&
      viteCfg.includes('return undefined') &&
      viteCfg.includes('chunkSizeWarningLimit'),
  );
  const walkTs = (dir, out = []) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walkTs(full, out);
      else if (/\.(ts|tsx)$/.test(name)) out.push(full);
    }
    return out;
  };
  const appFiles = walkTs(join(root, 'src')).filter((f) => !f.replace(/\\/g, '/').includes('/src/content/'));
  const contentImporters = appFiles.filter((f) => /\bfrom\s+['"](?:\.\.?\/)+content(?:\/index)?['"]/.test(readFileSync(f, 'utf8')));
  check(
    'src 应用代码（除 src/content 自身）不再导入 src/content',
    contentImporters.length === 0,
    contentImporters.map((f) => f.replace(root, '')).join(', ') || '0 files',
  );
  const contentStore = read('src/store/contentStore.ts');
  check(
    'contentStore：使用 Map 索引、按需 loadCourse / useCourse、不再静态导入内容',
    contentStore.includes('new Map<') && contentStore.includes('export function loadCourse') && contentStore.includes('export function useCourse') && !/from '\.\.\/content'/.test(contentStore),
  );
  check(
    'contentStore：in-flight 去重与 /api/catalog + builtin 回退',
    contentStore.includes('inflight') && contentStore.includes('/catalog`') && contentStore.includes('builtin/catalog.json'),
  );

  const md = read('src/components/Markdown.tsx');
  check(
    'Markdown.tsx：不再静态导入 pro demo 组件（改走 proRegistry）',
    !/from '\.\/diagrams\/pro\/[A-Z]/.test(md) && md.includes("from './diagrams/pro/proRegistry'") && md.includes('PRO_COMPONENTS') && md.includes('PRO_TAGS'),
  );
  check(
    'Markdown.tsx：AttentionWorkbench / CrossEntropyLab 懒加载',
    /const AttentionWorkbench = lazy\(/.test(md) && /const CrossEntropyLab = lazy\(/.test(md) && !/^import \{ AttentionWorkbench \}/m.test(md),
  );
  const diagramRenderer = read('src/components/diagrams/DiagramRenderer.tsx');
  check(
    'DiagramRenderer：不再静态导入图示组件模块，外部 kind 走 DIAGRAM_GROUPS + Suspense',
    diagramRenderer.includes("from './diagramGroups.generated'") &&
      !/from '\.\/(PaperDiagrams|DeepLearningDiagrams|DataDiagrams|QuantDiagrams|LlmDiagrams|MlMathDiagrams)/.test(diagramRenderer) &&
      diagramRenderer.includes('<Suspense') &&
      diagramRenderer.includes('DIAGRAM_GROUPS[kind]'),
  );
  const genPath = 'src/components/diagrams/diagramGroups.generated.ts';
  check('diagramGroups.generated.ts 存在且带自动生成头', exists(genPath) && read(genPath).includes('AUTO-GENERATED by scripts/gen-diagram-groups.mjs'));
  const gen = exists(genPath) ? read(genPath) : '';
  const groupKeys = new Set([...gen.matchAll(/^\s{2}"([^"]+)":\s*\{/gm)].map((x) => x[1]));
  const unionMatch = diagramRenderer.match(/export type DiagramKind =([\s\S]*?);\n/);
  const unionKinds = new Set([...(unionMatch?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]));
  const webKindsFile = read('src/components/diagrams/webCrawlingDiagramKinds.ts');
  const webKinds = new Set([...webKindsFile.matchAll(/'([^']+)':\s*\[/g)].map((x) => x[1]));
  const coreKinds = new Set(['arch', 'tensor', 'heatmap', 'slider']);
  const allKinds = new Set([...unionKinds, ...webKinds]);
  const uncovered = [...allKinds].filter((k) => !coreKinds.has(k) && !groupKeys.has(k));
  const staleGroups = [...groupKeys].filter((k) => !allKinds.has(k));
  check(
    'DiagramKind 全覆盖：核心内置 + 懒加载映射 + WebCrawling kind',
    allKinds.size > 100 && uncovered.length === 0 && staleGroups.length === 0,
    `kinds=${allKinds.size} groups=${groupKeys.size} uncovered=${uncovered.slice(0, 5).join(',') || '无'} stale=${staleGroups.slice(0, 5).join(',') || '无'}`,
  );
  const lazyGroupEntries = (gen.match(/lazy\(\(\) => import\(/g) ?? []).length;
  check('diagramGroups.generated.ts：每个分组条目均为 React.lazy', lazyGroupEntries === groupKeys.size && groupKeys.size > 0, `${lazyGroupEntries}/${groupKeys.size}`);
  const proReg = read('src/components/diagrams/pro/proRegistry.ts');
  check(
    'proRegistry：PRO_COMPONENTS 全部 lazy 且导出 PRO_TAGS',
    proReg.includes('export const PRO_COMPONENTS') && proReg.includes('export const PRO_TAGS') && (proReg.match(/lazy\(\(\) => import\(/g) ?? []).length >= 30 && !/^import .* from '\.\/[A-Z]/m.test(proReg),
  );

  const studySrc = read('src/store/studyState.ts');
  check(
    'studyState：含 effectiveStreak / lastReviewAt / solvedIds 逻辑',
    studySrc.includes('export function effectiveStreak') && studySrc.includes('lastReviewAt: wasDue ? now : prev?.lastReviewAt') && studySrc.includes('solvedIds.includes(exercise.id)'),
  );
  const uiStreakFiles = [
    'src/components/AppLayout.tsx',
    'src/pages/HomePage.tsx',
    'src/pages/DashboardPage.tsx',
    'src/pages/PlanPage.tsx',
    'src/pages/StatsPage.tsx',
  ];
  const streakLeaks = uiStreakFiles.filter((f) => /state\.streakDays/.test(read(f)));
  check(
    'UI 打卡展示全部改用 effectiveStreak（AppLayout/Home/Dashboard/Plan/Stats）',
    streakLeaks.length === 0 && uiStreakFiles.every((f) => read(f).includes('effectiveStreak(')),
    streakLeaks.join(', ') || '5 files',
  );
  const schedulerSrc = read('src/store/reviewScheduler.ts');
  check(
    'reviewScheduler：upcomingLoad 按本地日历日（setHours(0,0,0,0)）且 todayReviewStats 认 lastReviewAt',
    schedulerSrc.includes('setHours(0, 0, 0, 0)') && schedulerSrc.includes('m.lastReviewAt') && !schedulerSrc.includes('now + i * DAY_MS'),
  );
  const draftSrc = read('src/store/draftStore.ts');
  check(
    'draftStore：聚合键 + 上限 + LRU + 旧键迁移；useLocalDraft / useDemoRunner 均走 draftStore',
    draftSrc.includes("DRAFTS_KEY = 'knowledge-order:drafts:v1'") &&
      studySrc.includes("from './draftStore'") &&
      studySrc.includes('setDraft(key') &&
      read('src/hooks/useDemoRunner.ts').includes('setDraftRaw('),
  );

  const pyRunner = read('src/engine/pyodideRunner.ts');
  const pyRunnerCode = pyRunner.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  check(
    'pyodideRunner：无顶层 window/document 引用且仍导出 getPyodide',
    !/\b(window|document)\b/.test(pyRunnerCode) && /export\s+(async\s+)?function\s+getPyodide/.test(pyRunner),
  );
  const pyClient = read('src/engine/pyodideWorkerClient.ts');
  check(
    'pyodideWorkerClient：通过 ?worker 创建 Worker，超时 terminate 熔断',
    pyClient.includes("from './pyodideWorker?worker'") && pyClient.includes('.terminate()') && pyClient.includes('terminateOnTimeout'),
  );
  const pyWorker = read('src/engine/pyodideWorker.ts');
  check(
    'pyodideWorker：加载 pyodide.js 并执行 HELPER_CODE / PANDAS_SETUP_CODE',
    pyWorker.includes('loadPyodide') && pyWorker.includes('HELPER_CODE') && pyWorker.includes('PANDAS_SETUP_CODE'),
  );
  const judgeSrc = read('src/engine/judge.ts');
  check(
    'judge.ts / hybridRunner / ExerciseRunner 接入 allowedModules',
    judgeSrc.includes('allowedModules') &&
      judgeSrc.includes('wrapPythonWithModulePolicy') &&
      read('src/engine/hybridRunner.ts').includes('wrapPythonWithModulePolicy') &&
      read('src/components/ExerciseRunner.tsx').includes('allowedModules: exercise.allowedModules'),
  );

  const mainSrc = read('src/main.tsx');
  check(
    'main.tsx：启动时调用 loadContent / initPersistence / initDraftStore',
    mainSrc.includes('loadContent()') && mainSrc.includes('initPersistence()') && mainSrc.includes('initDraftStore()'),
  );
  const persistenceSrc = read('src/store/persistence.ts');
  check(
    'persistence：同步元数据键、首次同步与 409 合并重试逻辑存在',
    persistenceSrc.includes("SYNC_META_KEY = 'knowledge-order:state:v2:sync'") &&
      persistenceSrc.includes('doInitialSync') &&
      persistenceSrc.includes('res.status === 409') &&
      persistenceSrc.includes('pushWithMerge'),
  );

  check('server/catalog.mjs 存在', exists('server/catalog.mjs'));
  check('server/search.mjs 存在', exists('server/search.mjs'));
  check('server/userStore.mjs 存在', exists('server/userStore.mjs'));
  const serverSrc = read('server/index.mjs');
  check(
    'server/index.mjs：注册 /api/catalog、/api/search、/api/user/{state,progress,notes}',
    ['/api/catalog', '/api/search', '/api/user/state', '/api/user/progress', '/api/user/notes'].every((p) => serverSrc.includes(p)),
  );
  check('scripts/vite-plugin-builtin-content.mjs 存在', exists('scripts/vite-plugin-builtin-content.mjs'));
  check('scripts/bundle-budget.mjs 存在', exists('scripts/bundle-budget.mjs'));
  const pkg = JSON.parse(read('package.json'));
  check(
    'package.json：audit 纳入 phase3-guards，提供 test:phase3 / test:user-api / budget',
    String(pkg.scripts.audit).includes('phase3-guards') &&
      Boolean(pkg.scripts['test:phase3']) &&
      Boolean(pkg.scripts['test:user-api']) &&
      Boolean(pkg.scripts.budget),
  );
  const searchClient = read('src/search/searchClient.ts');
  check(
    'searchClient：在线 /api/search + 离线 builtin/search-index.json 懒加载兜底',
    searchClient.includes('/search?q=') && searchClient.includes('builtin/search-index.json'),
  );

  console.log(`\nPhase 3 守卫：${pass} 通过，${fail} 失败`);
  process.exitCode = fail === 0 ? 0 : 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
