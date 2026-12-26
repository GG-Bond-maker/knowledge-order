/**
 * 学习状态存储：localStorage 持久化 + 订阅式更新。
 *
 * 设计：单一 AppState 对象、版本号迁移、按天聚合统计，
 * 所有写入都经过这里，组件通过 useStudyState() 订阅。
 */

import { useCallback, useState, useSyncExternalStore } from 'react';
import type {
  AppState,
  CourseId,
  DailyStat,
  Exercise,
  ExerciseMastery,
  KnowledgeEntry,
  KnowledgeSource,
  LessonProgress,
  Note,
  ProjectProgress,
  StateTombstones,
  StudyPlan,
} from '../types';
import { entryFromNote } from '../knowledge/model';
import { scheduleFirst, scheduleNext } from './reviewScheduler';
import { getDraft, pruneDrafts, setDraft } from './draftStore';
import { clearStorageWarning, raiseStorageWarning } from './storageWarning';

const STATE_VERSION = 2;

export function todayStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 默认学习计划 */
export function defaultPlan(): StudyPlan {
  return {
    dailyGoal: 20,
    activeWeekdays: [1, 2, 3, 4, 5, 6, 0],
    reminderEnabled: false,
    startDate: todayStr(),
  };
}

function emptyState(): AppState {
  return {
    version: STATE_VERSION,
    mastery: {},
    daily: {},
    lessons: {},
    notes: {},
    knowledge: {},
    projects: {},
    plan: defaultPlan(),
    streakDays: 0,
    longestStreak: 0,
  };
}

/** 当前存储键（知序学院） */
export const STATE_KEY = 'knowledge-order:state:v2';
const STORAGE_KEY = STATE_KEY;

/** 历史存储键（改名前的「数析学院」），用于一次性迁移 */
const LEGACY_KEYS = {
  v2: 'data-academy:state:v2',
  v1: 'data-academy:state:v1',
} as const;

/**
 * 规范化外部读入的状态对象（localStorage / 其他标签页 / 服务端合并结果）：
 * 补全缺失字段与默认 plan；version 不为 2 时返回 null。
 */
export function normalizeState(parsed: unknown): AppState | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as Partial<AppState>;
  if (p.version !== STATE_VERSION) return null;
  return {
    ...emptyState(),
    ...p,
    mastery: p.mastery && typeof p.mastery === 'object' ? p.mastery : {},
    daily: p.daily && typeof p.daily === 'object' ? p.daily : {},
    lessons: p.lessons && typeof p.lessons === 'object' ? p.lessons : {},
    notes: p.notes ?? {},
    knowledge: p.knowledge ?? {},
    projects: p.projects && typeof p.projects === 'object' ? p.projects : {},
    plan: { ...defaultPlan(), ...(p.plan ?? {}) },
    version: STATE_VERSION,
  };
}

function loadState(): AppState {
  try {
    // 1) 优先读新键
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeState(JSON.parse(raw));
      if (parsed) return parsed;
    }

    // 2) 从旧 v2 键迁移（仅改名，结构不变）
    const legacyV2 = localStorage.getItem(LEGACY_KEYS.v2);
    if (legacyV2) {
      const migrated = normalizeState(JSON.parse(legacyV2));
      if (migrated) {
        // 写入新键并清理旧键，避免下次重复迁移
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        localStorage.removeItem(LEGACY_KEYS.v2);
        return migrated;
      }
    }

    // 3) 从旧 v1 键迁移（结构较老，需要补 notes / plan 字段）
    const legacyV1 = localStorage.getItem(LEGACY_KEYS.v1);
    if (legacyV1) {
      const old = JSON.parse(legacyV1) as Partial<AppState>;
      const migrated: AppState = {
        ...emptyState(),
        mastery: old.mastery ?? {},
        daily: old.daily ?? {},
        lessons: old.lessons ?? {},
        streakDays: old.streakDays ?? 0,
        longestStreak: old.longestStreak ?? 0,
        lastActiveDate: old.lastActiveDate,
        favoriteCourse: old.favoriteCourse,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      localStorage.removeItem(LEGACY_KEYS.v1);
      return migrated;
    }

    return emptyState();
  } catch {
    return emptyState();
  }
}

let state: AppState = loadState();
const listeners = new Set<() => void>();

/** 本地状态变更钩子（由 persistence.ts 注册，用于触发防抖同步） */
let changeHook: (() => void) | null = null;
export function setStateChangeHook(fn: (() => void) | null): void {
  changeHook = fn;
}

/* ─────────────────── 存储配额告警（实现见 storageWarning.ts，此处保持导出路径不变） ─────────────────── */

export {
  clearStorageWarning,
  getStorageWarning,
  subscribeStorageWarning,
  useStorageWarning,
} from './storageWarning';

function persist(): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    clearStorageWarning();
    return true;
  } catch {
    // 存储已满：先淘汰旧草稿后重试一次；仍失败则告警（内存态继续可用）
    try {
      pruneDrafts();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      clearStorageWarning();
      return true;
    } catch {
      raiseStorageWarning();
      return false;
    }
  }
}

function emit(): void {
  listeners.forEach((fn) => fn());
}

function commit(next: AppState) {
  state = { ...next, updatedAt: Date.now() };
  persist();
  emit();
  changeHook?.();
}

/**
 * 用外部状态（服务端合并结果 / 其他标签页写入）替换内存态。
 * 默认同时镜像到 localStorage；storage 事件路径传 mirror=false 避免回写。
 * 不触发变更钩子（不需要再把同一份数据推回服务端）。
 */
export function applyExternalState(next: AppState, options: { mirror?: boolean } = {}): void {
  state = { ...next, version: STATE_VERSION };
  if (options.mirror !== false) persist();
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getState(): AppState {
  return state;
}

export function useStudyState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/** 连续打卡：与 lastActiveDate 相差 1 天则 +1，同日不变，其他重置为 1 */
function touchStreak(s: AppState, date: string): AppState {
  if (s.lastActiveDate === date) return s;
  let streak = 1;
  if (s.lastActiveDate) {
    const d1 = new Date(`${s.lastActiveDate}T00:00:00`);
    const d2 = new Date(`${date}T00:00:00`);
    const diff = Math.round((d2.getTime() - d1.getTime()) / 86400000);
    if (diff === 1) streak = s.streakDays + 1;
  }
  return {
    ...s,
    lastActiveDate: date,
    streakDays: streak,
    longestStreak: Math.max(s.longestStreak, streak),
  };
}

/**
 * 读取时的“有效连续打卡天数”：
 * - lastActiveDate 为今天或昨天 → 返回已存储的 streakDays（昨天打卡今天还没答仍算连续）；
 * - 否则视为已断签 → 返回 0。
 * 只影响展示，不修改存储值；下次答题时 touchStreak 会按原规则重置为 1。
 */
export function effectiveStreak(
  s: Pick<AppState, 'streakDays' | 'lastActiveDate'>,
  now = new Date(),
): number {
  if (!s.lastActiveDate || s.streakDays <= 0) return 0;
  const today = todayStr(now);
  if (s.lastActiveDate === today) return s.streakDays;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (s.lastActiveDate === todayStr(yesterday)) return s.streakDays;
  return 0;
}

export interface SubmitArgs {
  exercise: Exercise;
  courseId: CourseId;
  chapterId: string;
  correct: boolean;
  score: number;
  durationMs: number;
  answer: unknown;
}

/** 记录一次作答（会同时更新连续打卡、当日统计与复习调度） */
export function recordAttempt(args: SubmitArgs): void {
  const { exercise, correct, durationMs, answer, courseId, chapterId } = args;
  const now = Date.now();
  const date = todayStr();
  const prev = state.mastery[exercise.id];

  // 复习调度：只有首次答对或“到期复习”才重排；未到期重复提交保持原调度不变
  const hasSchedule = prev?.nextReviewAt !== undefined;
  const wasDue = hasSchedule && prev!.nextReviewAt! <= now;
  let schedule: { stage: number; nextReviewAt: number | undefined; reviewCount: number };
  if (!hasSchedule) {
    // 首次进入队列：只有答对才排复习
    schedule = correct
      ? scheduleFirst(prev?.reviewCount ?? 0)
      : { stage: -1, nextReviewAt: undefined, reviewCount: prev?.reviewCount ?? 0 };
  } else if (wasDue) {
    schedule = scheduleNext(prev!.reviewStage ?? -1, correct, prev!.reviewCount ?? 0);
  } else {
    schedule = {
      stage: prev!.reviewStage ?? -1,
      nextReviewAt: prev!.nextReviewAt,
      reviewCount: prev!.reviewCount ?? 0,
    };
  }

  const mastery: ExerciseMastery = {
    exerciseId: exercise.id,
    courseId,
    chapterId,
    attemptCount: (prev?.attemptCount ?? 0) + 1,
    correctCount: (prev?.correctCount ?? 0) + (correct ? 1 : 0),
    consecutiveCorrect: correct ? (prev?.consecutiveCorrect ?? 0) + 1 : 0,
    lastCorrect: correct,
    lastAttemptAt: now,
    everWrong: (prev?.everWrong ?? false) || !correct,
    bookmarked: prev?.bookmarked ?? false,
    reviewStage: schedule.stage,
    nextReviewAt: schedule.nextReviewAt,
    reviewCount: schedule.reviewCount,
    lastReviewAt: wasDue ? now : prev?.lastReviewAt,
  };

  const daily: DailyStat = state.daily[date] ?? { date, attempts: 0, correct: 0, solved: 0, minutes: 0, reviews: 0 };
  // 当日完成题数：只计答对，且按 solvedIds 去重；旧记录没有 solvedIds 时保留原 solved 值作基线
  const solvedIds = daily.solvedIds ? [...daily.solvedIds] : [];
  let solved = daily.solved;
  if (correct && !solvedIds.includes(exercise.id)) {
    solvedIds.push(exercise.id);
    solved += 1;
  }
  const nextDaily: DailyStat = {
    ...daily,
    attempts: daily.attempts + 1,
    correct: daily.correct + (correct ? 1 : 0),
    solved,
    solvedIds,
    minutes: Math.round((daily.minutes + Math.min(durationMs, 10 * 60_000) / 60_000) * 10) / 10,
    reviews: (daily.reviews ?? 0) + (wasDue ? 1 : 0),
  };

  commit(
    touchStreak(
      {
        ...state,
        mastery: { ...state.mastery, [exercise.id]: mastery },
        daily: { ...state.daily, [date]: nextDaily },
      },
      date,
    ),
  );
}

export function toggleBookmark(exerciseId: string, courseId: CourseId, chapterId: string): void {
  const prev = state.mastery[exerciseId];
  const mastery = prev
    ? { ...prev, bookmarked: !prev.bookmarked }
    : {
        exerciseId,
        courseId,
        chapterId,
        attemptCount: 0,
        correctCount: 0,
        consecutiveCorrect: 0,
        lastCorrect: false,
        lastAttemptAt: 0,
        everWrong: false,
        bookmarked: true,
      };
  commit({ ...state, mastery: { ...state.mastery, [exerciseId]: mastery } });
}

export function markLessonRead(lesson: LessonProgress): void {
  const prev = state.lessons[lesson.lessonId];
  if (prev?.read) return;
  commit({
    ...state,
    lessons: { ...state.lessons, [lesson.lessonId]: { ...lesson, read: true, readAt: Date.now() } },
  });
}

/** 批量将某章的所有小节标记为已读 */
export function markChapterLessonsRead(courseId: CourseId, chapterId: string, lessonIds: string[]): void {
  const now = Date.now();
  const nextLessons = { ...state.lessons };
  let changed = false;
  for (const lid of lessonIds) {
    if (!nextLessons[lid]?.read) {
      nextLessons[lid] = { lessonId: lid, courseId, chapterId, read: true, readAt: now };
      changed = true;
    }
  }
  if (changed) {
    commit({ ...state, lessons: nextLessons });
  }
}

/**
 * 清空学习进度（mastery / daily / lessons / streak），保留学习计划、笔记与知识库。
 * 同时写入 resetAt 墓碑：同步合并时早于该时间的进度记录视为已删除，避免冲突合并时被远端“复活”。
 */
export function resetProgress(): void {
  commit({
    ...emptyState(),
    plan: state.plan,
    knowledge: state.knowledge,
    notes: state.notes,
    tombstones: { ...(state.tombstones ?? {}), resetAt: Date.now() },
  });
}

export function exportState(): string {
  return JSON.stringify(state, null, 2);
}

export function importState(json: string): void {
  const parsed = JSON.parse(json) as AppState;
  if (!parsed || typeof parsed !== 'object' || !parsed.mastery) throw new Error('文件格式不正确');
  commit({
    ...emptyState(),
    ...parsed,
    notes: parsed.notes ?? {},
    knowledge: parsed.knowledge ?? {},
    plan: { ...defaultPlan(), ...(parsed.plan ?? {}) },
    version: STATE_VERSION,
  });
}

/* ─────────────────── 笔记 ─────────────────── */

export interface UpsertNoteArgs {
  targetType: Note['targetType'];
  targetId: string;
  courseId: CourseId;
  chapterId: string;
  targetTitle: string;
  content: string;
  color?: string;
}

/** 写入删除墓碑（删除笔记 / 知识库条目时调用，供同步合并识别删除） */
function withTombstone(
  tombstones: StateTombstones | undefined,
  kind: 'notes' | 'knowledge',
  id: string,
  ts: number,
): StateTombstones {
  const prev = tombstones?.[kind] ?? {};
  return { ...(tombstones ?? {}), [kind]: { ...prev, [id]: ts } };
}

/** 清除删除墓碑（重建 / 更新记录时调用） */
function withoutTombstone(
  tombstones: StateTombstones | undefined,
  kind: 'notes' | 'knowledge',
  id: string,
): StateTombstones | undefined {
  const map = tombstones?.[kind];
  if (!map || map[id] === undefined) return tombstones;
  const nextMap = { ...map };
  delete nextMap[id];
  return { ...(tombstones ?? {}), [kind]: nextMap };
}

/** 新建或更新笔记（同一 targetId 只保留一条） */
export function upsertNote(args: UpsertNoteArgs): string {
  const now = Date.now();
  const existing = Object.values(state.notes).find(
    (n) => n.targetId === args.targetId && n.targetType === args.targetType,
  );
  const id = existing?.id ?? `note_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const note: Note = {
    id,
    ...args,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  commit({
    ...state,
    notes: { ...state.notes, [id]: note },
    tombstones: withoutTombstone(state.tombstones, 'notes', id),
  });
  return id;
}

export function deleteNote(noteId: string): void {
  const next = { ...state.notes };
  const existed = Boolean(next[noteId]);
  delete next[noteId];
  commit({
    ...state,
    notes: next,
    tombstones: existed ? withTombstone(state.tombstones, 'notes', noteId, Date.now()) : state.tombstones,
  });
}

export function getNoteFor(targetType: Note['targetType'], targetId: string): Note | undefined {
  return Object.values(state.notes).find((n) => n.targetType === targetType && n.targetId === targetId);
}

/* ─────────────────── 知识库 ─────────────────── */

export interface CreateKnowledgeEntryArgs {
  title: string;
  content: string;
  tags?: string[];
  links?: string[];
  source?: KnowledgeSource;
}

export function createKnowledgeEntry(args: CreateKnowledgeEntryArgs): string {
  const now = Date.now();
  const id = `kb_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const entry: KnowledgeEntry = {
    id,
    title: args.title.trim() || '未命名条目',
    content: args.content.trim(),
    tags: args.tags ?? [],
    links: args.links ?? [],
    source: args.source,
    createdAt: now,
    updatedAt: now,
  };
  commit({
    ...state,
    knowledge: { ...state.knowledge, [id]: entry },
    tombstones: withoutTombstone(state.tombstones, 'knowledge', id),
  });
  return id;
}

export function updateKnowledgeEntry(
  id: string,
  patch: Partial<Pick<KnowledgeEntry, 'title' | 'content' | 'tags' | 'links'>>,
): void {
  const prev = state.knowledge[id];
  if (!prev) return;
  const next: KnowledgeEntry = {
    ...prev,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() || '未命名条目' : prev.title,
    content: patch.content !== undefined ? patch.content.trim() : prev.content,
    links: (patch.links ?? prev.links).filter((link) => link !== id),
    updatedAt: Date.now(),
  };
  commit({
    ...state,
    knowledge: { ...state.knowledge, [id]: next },
    tombstones: withoutTombstone(state.tombstones, 'knowledge', id),
  });
}

export function deleteKnowledgeEntry(id: string): void {
  const next = { ...state.knowledge };
  const existed = Boolean(next[id]);
  delete next[id];
  for (const [entryId, entry] of Object.entries(next)) {
    if (entry.links.includes(id)) {
      next[entryId] = { ...entry, links: entry.links.filter((link) => link !== id), updatedAt: Date.now() };
    }
  }
  commit({
    ...state,
    knowledge: next,
    tombstones: existed ? withTombstone(state.tombstones, 'knowledge', id, Date.now()) : state.tombstones,
  });
}

export function knowledgeEntryForNote(noteId: string): KnowledgeEntry | undefined {
  return Object.values(state.knowledge).find((entry) => entry.originNoteId === noteId);
}

export function createKnowledgeFromNote(note: Note): string | undefined {
  const existing = knowledgeEntryForNote(note.id);
  if (existing) return existing.id;
  const entry = entryFromNote(note);
  commit({
    ...state,
    knowledge: { ...state.knowledge, [entry.id]: entry },
    tombstones: withoutTombstone(state.tombstones, 'knowledge', entry.id),
  });
  return entry.id;
}

export function importNotesToKnowledge(): number {
  const next = { ...state.knowledge };
  let tombstones = state.tombstones;
  let added = 0;
  for (const note of Object.values(state.notes)) {
    if (Object.values(next).some((entry) => entry.originNoteId === note.id)) continue;
    const entry = entryFromNote(note);
    next[entry.id] = entry;
    tombstones = withoutTombstone(tombstones, 'knowledge', entry.id);
    added += 1;
  }
  if (added) commit({ ...state, knowledge: next, tombstones });
  return added;
}

/* ─────────────────── 学习计划 ─────────────────── */

export function updatePlan(patch: Partial<StudyPlan>): void {
  commit({ ...state, plan: { ...state.plan, ...patch } });
}

/* ─────────────────── 派生指标（读取当前快照） ─────────────────── */

/**
 * 「已掌握」唯一判定口径：同一题连续答对 ≥ 2 次。
 *
 * 全站所有「已掌握 / 掌握度 / 掌握率」指标必须通过本函数或其聚合 `countMastered` 计算，
 * 不要直接读取 `lastCorrect`（`lastCorrect` 只表示「最近一次答对」，用于错题本与完成进度）。
 */
export function isMasteredRecord(m?: Pick<ExerciseMastery, 'consecutiveCorrect'> | null): boolean {
  return Boolean(m && m.consecutiveCorrect >= 2);
}

/** 单题掌握度（读取当前快照）：连续答对 ≥2 次视为"已掌握" */
export function isMastered(exerciseId: string): boolean {
  return isMasteredRecord(state.mastery[exerciseId]);
}

/** 统计已掌握题数（唯一口径，见 isMasteredRecord） */
export function countMastered(mastery: Record<string, ExerciseMastery>): number {
  let n = 0;
  for (const m of Object.values(mastery)) {
    if (isMasteredRecord(m)) n += 1;
  }
  return n;
}

/** 单题是否已答对（章节进度/完成度的判定标准，不等同于“已掌握”） */
export function isSolved(exerciseId: string): boolean {
  return Boolean(state.mastery[exerciseId]?.lastCorrect);
}

/**
 * 章节完成进度：按「已答对过的题 / 总题数」计算（不等同于「已掌握」）。
 * 用于进度条、侧栏计数与学习地图解锁。
 */
export function chapterProgress(chapter: { exercises: { id: string }[] }): {
  done: number;
  total: number;
  ratio: number;
} {
  const total = chapter.exercises.length;
  const done = chapter.exercises.filter((e) => isSolved(e.id)).length;
  return { done, total, ratio: total ? done / total : 0 };
}

/** 记录章节小项目或结课项目完成结果 */
export function recordProjectResult(project: ProjectProgress): void {
  const prev = state.projects ?? {};
  commit({
    ...state,
    projects: {
      ...prev,
      [project.projectId]: project,
    },
  });
}

/**
 * 章节达标判定（阶段 2 标准）：
 * 测验正确率 ≥ 80% 且本章小项目通过（若本章配置了小项目）。
 */
export function chapterMasteryStatus(
  chapter: {
    id: string;
    exercises: { id: string }[];
    miniProject?: { id: string };
    hasMiniProject?: boolean;
  },
  s: AppState = state,
): {
  correct: number;
  total: number;
  accuracy: number;
  quizPassed: boolean;
  projectRequired: boolean;
  projectPassed: boolean;
  mastered: boolean;
} {
  const total = chapter.exercises.length;
  const correct = chapter.exercises.filter((e) => Boolean(s.mastery[e.id]?.lastCorrect)).length;
  const accuracy = total ? correct / total : 1;
  const quizPassed = accuracy >= 0.8;
  const projectRequired = Boolean(chapter.miniProject || chapter.hasMiniProject);
  const projectId = chapter.miniProject?.id ?? `${chapter.id}-project`;
  const projectPassed = !projectRequired || Boolean(s.projects?.[projectId]?.passed);
  return {
    correct,
    total,
    accuracy,
    quizPassed,
    projectRequired,
    projectPassed,
    mastered: quizPassed && projectPassed,
  };
}

/** 近 N 天的学习统计（含空白日，便于画折线） */
export function recentDays(n: number): DailyStat[] {
  const out: DailyStat[] = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = todayStr(d);
    out.push(state.daily[key] ?? { date: key, attempts: 0, correct: 0, solved: 0, minutes: 0 });
  }
  return out;
}

export function overallAccuracy(s: AppState = state): number {
  let a = 0;
  let c = 0;
  Object.values(s.daily).forEach((d) => {
    a += d.attempts;
    c += d.correct;
  });
  return a ? c / a : 0;
}

export function totalAttempts(s: AppState = state): number {
  return Object.values(s.daily).reduce((x, d) => x + d.attempts, 0);
}

/**
 * 草稿保存（代码编辑器内容、填空草稿），与主状态分离。
 * 底层走 draftStore（单键聚合 + LRU 上限），签名保持不变。
 */
export function useLocalDraft<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const stored = getDraft<T>(key);
    return stored.found ? (stored.value as T) : initial;
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      setDraft(key, v);
    },
    [key],
  );
  return [value, set];
}
