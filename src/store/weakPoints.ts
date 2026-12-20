/**
 * 薄弱知识点诊断与一键强化练（Phase 4 B4）
 *
 * 纯函数模块：只读取 `studyState.mastery` 快照与目录提供的题目元数据
 * （id / difficulty / relatedLessonId / tags），不依赖 store、React 或完整课程 JSON。
 * 诊断可在首页 / 弱网下直接运行；只有进入强化练页面才按队列懒加载课程。
 *
 * 分组口径：
 *  - 有 relatedLessonId（兼容旧蛇形键 related_lesson_id）→ `lesson:{lessonId}`（主口径）
 *  - 无 lesson id → 首个有效 tag → `tag:{tag}`（兜底覆盖 llm-a1-c2-e1..e8 这类题）
 *  - 无可用 tag → 丢弃
 *
 * 评分：`score = wrong * 2 + unresolved * 3 + (1 - accuracy) * 4 - mastered`，仅保留 score > 0。
 */
import { filterUsefulTags, isUsefulTag } from '../utils/tagFilter';

export { isUsefulTag };

/** 与目录投影一致：每题最多保留 3 个有效 tag */
export const MAX_EXERCISE_TAGS = 3;

export interface MasteryLike {
  attemptCount: number;
  correctCount: number;
  consecutiveCorrect: number;
  lastCorrect: boolean;
  everWrong: boolean;
  lastAttemptAt: number;
}

export interface ExerciseRef {
  id: string;
  difficulty?: number;
  relatedLessonId?: string;
  related_lesson_id?: string;
  tags?: string[];
  /** 可选：目录展开时附带的课程 / 章节上下文 */
  courseId?: string;
  chapterId?: string;
}

export interface LessonLocation {
  courseId?: string;
  courseTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  lessonTitle?: string;
}

export type WeakPointKind = 'lesson' | 'tag';

export interface WeakPoint {
  /** `lesson:{id}` 或 `tag:{tag}` */
  key: string;
  kind: WeakPointKind;
  lessonId?: string;
  tag?: string;
  title: string;
  courseId?: string;
  courseTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  attempts: number;
  correct: number;
  wrong: number;
  /** 0..1 */
  accuracy: number;
  /** 曾答错且最近一次仍错（未解决）的题数 */
  unresolved: number;
  /** 连续答对 ≥ 2 次（已掌握）的题数 */
  mastered: number;
  lastAttemptAt: number;
  score: number;
  /** 该单元内已作答（attemptCount > 0）的题 id（升序） */
  exerciseIds: string[];
}

export interface ComputeWeakPointsInput {
  mastery: Record<string, MasteryLike | undefined>;
  exercises: ExerciseRef[];
  /** lessonId → 小节标题（来自目录） */
  lessonTitles?: Record<string, string>;
  /** lessonId → 课程 / 章节 / 小节位置（来自目录） */
  lessonLocations?: Record<string, LessonLocation>;
  limit?: number;
}

/* ─────────────────── 基础判定 ─────────────────── */

/** 与 studyState.isMasteredRecord 同口径：同一题连续答对 ≥ 2 次视为已掌握 */
export function isMasteredMastery(m?: Pick<MasteryLike, 'consecutiveCorrect'> | null): boolean {
  return Boolean(m && m.consecutiveCorrect >= 2);
}

/** 关联小节 id 归一化（兼容旧蛇形键 related_lesson_id；空白视为缺失） */
export function lessonIdOf(ex: Pick<ExerciseRef, 'relatedLessonId' | 'related_lesson_id'>): string | undefined {
  const raw = ex.relatedLessonId ?? ex.related_lesson_id;
  if (typeof raw !== 'string') return undefined;
  const t = raw.trim();
  return t || undefined;
}

/** 题目携带的有效 tag（去噪、去重、最多 3 个） */
export function usefulTagsOf(ex: Pick<ExerciseRef, 'tags'>): string[] {
  return filterUsefulTags(ex.tags, MAX_EXERCISE_TAGS);
}

function unitKeyOf(ex: ExerciseRef): { kind: WeakPointKind; id: string } | null {
  const lid = lessonIdOf(ex);
  if (lid) return { kind: 'lesson', id: lid };
  const tag = usefulTagsOf(ex)[0];
  return tag ? { kind: 'tag', id: tag } : null;
}

/* ─────────────────── 聚合 ─────────────────── */

function aggregateFromMembers(
  kind: WeakPointKind,
  id: string,
  members: ExerciseRef[],
  mastery: Record<string, MasteryLike | undefined>,
  meta: { lessonTitles?: Record<string, string>; lessonLocations?: Record<string, LessonLocation> },
): WeakPoint | null {
  let attempts = 0;
  let correct = 0;
  let wrong = 0;
  let unresolved = 0;
  let mastered = 0;
  let lastAttemptAt = 0;
  let anyAttempt = false;
  const exerciseIds: string[] = [];

  for (const ex of members) {
    const m = mastery[ex.id];
    if (!m || !(m.attemptCount > 0)) continue;
    anyAttempt = true;
    const c = Math.max(0, Math.min(m.correctCount, m.attemptCount));
    attempts += m.attemptCount;
    correct += c;
    wrong += m.attemptCount - c;
    if (m.everWrong && !m.lastCorrect) unresolved += 1;
    if (isMasteredMastery(m)) mastered += 1;
    if (typeof m.lastAttemptAt === 'number' && m.lastAttemptAt > lastAttemptAt) lastAttemptAt = m.lastAttemptAt;
    exerciseIds.push(ex.id);
  }
  if (!anyAttempt) return null;

  const accuracy = attempts > 0 ? correct / attempts : 0;
  const score = wrong * 2 + unresolved * 3 + (1 - accuracy) * 4 - mastered;
  exerciseIds.sort();

  const loc = kind === 'lesson' ? meta.lessonLocations?.[id] : undefined;
  const firstTagged = kind === 'tag' ? members.find((e) => e.courseId || e.chapterId) : undefined;
  const title = kind === 'lesson' ? (meta.lessonTitles?.[id] ?? loc?.lessonTitle ?? id) : id;

  return {
    key: `${kind}:${id}`,
    kind,
    lessonId: kind === 'lesson' ? id : undefined,
    tag: kind === 'tag' ? id : undefined,
    title,
    courseId: kind === 'lesson' ? loc?.courseId : firstTagged?.courseId,
    courseTitle: kind === 'lesson' ? loc?.courseTitle : undefined,
    chapterId: kind === 'lesson' ? loc?.chapterId : firstTagged?.chapterId,
    chapterTitle: kind === 'lesson' ? loc?.chapterTitle : undefined,
    attempts,
    correct,
    wrong,
    accuracy,
    unresolved,
    mastered,
    lastAttemptAt,
    score,
    exerciseIds,
  };
}

/** 按给定单元（lesson 或 tag）聚合出当前薄弱点；没有任何作答记录时返回 null（不判断 score） */
export function aggregateWeakPoint(
  kind: WeakPointKind,
  id: string,
  exercises: ExerciseRef[],
  mastery: Record<string, MasteryLike | undefined>,
  meta: { lessonTitles?: Record<string, string>; lessonLocations?: Record<string, LessonLocation> } = {},
): WeakPoint | null {
  const members = exercises.filter((ex) => {
    const uk = unitKeyOf(ex);
    return Boolean(uk && uk.kind === kind && uk.id === id);
  });
  return aggregateFromMembers(kind, id, members, mastery, meta);
}

/** 薄弱知识点诊断：聚合 → 打分 → 排序（score 降序、lastAttemptAt 降序、key 升序）→ 取前 limit 个 */
export function computeWeakPoints({
  mastery,
  exercises,
  lessonTitles,
  lessonLocations,
  limit = 12,
}: ComputeWeakPointsInput): WeakPoint[] {
  const buckets = new Map<string, { kind: WeakPointKind; id: string; members: ExerciseRef[] }>();
  for (const ex of exercises) {
    const m = mastery[ex.id];
    if (!m || !(m.attemptCount > 0)) continue;
    const uk = unitKeyOf(ex);
    if (!uk) continue;
    const key = `${uk.kind}:${uk.id}`;
    let b = buckets.get(key);
    if (!b) {
      b = { kind: uk.kind, id: uk.id, members: [] };
      buckets.set(key, b);
    }
    b.members.push(ex);
  }

  const points: WeakPoint[] = [];
  const meta = { lessonTitles, lessonLocations };
  for (const b of buckets.values()) {
    const wp = aggregateFromMembers(b.kind, b.id, b.members, mastery, meta);
    // 已掌握题不成项：单元内已作答的题全部连续答对 ≥ 2 次时，不再列为薄弱点
    if (wp && wp.score > 0 && wp.mastered < wp.exerciseIds.length) points.push(wp);
  }
  points.sort(
    (a, b) =>
      b.score - a.score ||
      b.lastAttemptAt - a.lastAttemptAt ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
  return limit >= 0 ? points.slice(0, limit) : points;
}

/* ─────────────────── 常错标签 ─────────────────── */

export interface WrongTagStat {
  tag: string;
  /** 含该 tag 且答错过的未掌握题数 */
  exercises: number;
  wrong: number;
  attempts: number;
  unresolved: number;
}

/** 常错标签：仅统计有效 tag，按答错次数降序 */
export function computeWrongTags({
  mastery,
  exercises,
  limit = 12,
}: {
  mastery: Record<string, MasteryLike | undefined>;
  exercises: ExerciseRef[];
  limit?: number;
}): WrongTagStat[] {
  const acc = new Map<string, WrongTagStat>();
  for (const ex of exercises) {
    const m = mastery[ex.id];
    if (!m || !(m.attemptCount > 0)) continue;
    if (isMasteredMastery(m)) continue;
    const wrong = Math.max(0, m.attemptCount - Math.max(0, Math.min(m.correctCount, m.attemptCount)));
    if (wrong <= 0) continue;
    for (const tag of usefulTagsOf(ex)) {
      let cur = acc.get(tag);
      if (!cur) {
        cur = { tag, exercises: 0, wrong: 0, attempts: 0, unresolved: 0 };
        acc.set(tag, cur);
      }
      cur.exercises += 1;
      cur.wrong += wrong;
      cur.attempts += m.attemptCount;
      if (m.everWrong && !m.lastCorrect) cur.unresolved += 1;
    }
  }
  return [...acc.values()]
    .sort((a, b) => b.wrong - a.wrong || b.unresolved - a.unresolved || (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0))
    .slice(0, limit);
}

/* ─────────────────── 强化练队列 ─────────────────── */

export const REINFORCEMENT_DEFAULT_LIMIT = 10;
export const REINFORCEMENT_HARD_CAP = 20;
const TAG_RELATED_MIN = 2;
const TAG_RELATED_MAX = 30;

export interface ReinforcementOptions {
  limit?: number;
  /** 可选：仅从该课程中选题（/weak-practice?course=…） */
  courseId?: string;
}

/**
 * 为一个薄弱单元生成强化练队列（硬上限 20 题，默认 10 题）：
 *  ① 该单元的已作答错题：未解决优先 → 已答对但未掌握
 *  ② 同单元其余未掌握题：已作答的次之 → 未作答的再次
 *  ③ 与单元内题目有效 tag 相交的题（仅当该 tag 全局出现 2–30 题之间）
 * 全程排除已掌握题（consecutiveCorrect ≥ 2），去重；同优先级按 difficulty 升序、id 升序。
 */
export function buildReinforcementQueue(
  weak: Pick<WeakPoint, 'kind' | 'lessonId' | 'tag'>,
  all: ExerciseRef[],
  mastery: Record<string, MasteryLike | undefined>,
  options: ReinforcementOptions = {},
): string[] {
  const limit = Math.max(0, Math.min(options.limit ?? REINFORCEMENT_DEFAULT_LIMIT, REINFORCEMENT_HARD_CAP));
  if (limit === 0) return [];
  const pool = options.courseId ? all.filter((e) => e.courseId === options.courseId) : all;
  if (!weak || (weak.kind === 'lesson' ? !weak.lessonId : !weak.tag)) return [];

  const unitMembers = pool.filter((ex) => {
    const uk = unitKeyOf(ex);
    if (!uk || uk.kind !== weak.kind) return false;
    return weak.kind === 'lesson' ? uk.id === weak.lessonId : uk.id === weak.tag;
  });

  const isMastered = (id: string) => isMasteredMastery(mastery[id]);
  const attempted = (id: string) => {
    const m = mastery[id];
    return Boolean(m && m.attemptCount > 0);
  };
  const byDifficultyThenId = (a: ExerciseRef, b: ExerciseRef) =>
    (a.difficulty ?? 99) - (b.difficulty ?? 99) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  const picked: string[] = [];
  const pickedSet = new Set<string>();
  const push = (list: ExerciseRef[]) => {
    for (const ex of list) {
      if (picked.length >= limit) return;
      if (pickedSet.has(ex.id) || isMastered(ex.id)) continue;
      pickedSet.add(ex.id);
      picked.push(ex.id);
    }
  };

  // ① 已作答错题（未解决优先）
  const wrongInUnit = unitMembers.filter((ex) => {
    if (isMastered(ex.id)) return false;
    const m = mastery[ex.id];
    if (!m || !(m.attemptCount > 0)) return false;
    return m.attemptCount - m.correctCount > 0 || m.everWrong;
  });
  const isUnresolved = (ex: ExerciseRef) => {
    const m = mastery[ex.id];
    return Boolean(m && m.everWrong && !m.lastCorrect);
  };
  push(wrongInUnit.filter(isUnresolved).sort(byDifficultyThenId));
  push(wrongInUnit.filter((ex) => !isUnresolved(ex)).sort(byDifficultyThenId));

  // ② 同单元其余未掌握题：已作答的次之，未作答的再次
  if (picked.length < limit) {
    const rest = unitMembers.filter((ex) => !pickedSet.has(ex.id) && !isMastered(ex.id));
    push(rest.filter((ex) => attempted(ex.id)).sort(byDifficultyThenId));
    push(rest.filter((ex) => !attempted(ex.id)).sort(byDifficultyThenId));
  }

  // ③ 与单元内题目有效 tag 相交的题（tag 全局出现 2–30 题才参与）
  if (picked.length < limit) {
    const unitTags = new Set<string>();
    for (const ex of unitMembers) for (const t of usefulTagsOf(ex)) unitTags.add(t);
    if (unitTags.size > 0) {
      const tagCount = new Map<string, number>();
      for (const ex of pool) {
        for (const t of usefulTagsOf(ex)) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
      }
      const usable = new Set<string>();
      for (const t of unitTags) {
        const n = tagCount.get(t) ?? 0;
        if (n >= TAG_RELATED_MIN && n <= TAG_RELATED_MAX) usable.add(t);
      }
      if (usable.size > 0) {
        const related = pool
          .filter((ex) => usefulTagsOf(ex).some((t) => usable.has(t)))
          .sort(byDifficultyThenId);
        push(related);
      }
    }
  }

  return picked.slice(0, limit);
}
