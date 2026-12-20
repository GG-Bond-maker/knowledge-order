/**
 * 学习状态拆分、指纹与合并（纯函数，供同步层与守卫测试使用）。
 *
 * 状态被拆成两个独立同步的分片：
 *  - progress：mastery / daily / lessons / plan / streakDays / longestStreak / ...
 *  - notes   ：notes / knowledge / tombstones
 *
 * 合并规则（本地与远端冲突时）：
 *  - mastery：按 id 取 lastAttemptAt 更大者（相同取本地）
 *  - lessons：按 id 取 readAt 更大者（相同取本地）
 *  - daily  ：按日期取 attempts 更大者（相同取本地）；solvedIds 取并集、solved 取较大值
 *  - plan / streakDays / longestStreak / lastActiveDate / favoriteCourse：取 updatedAt 更新的一侧（相同取本地）
 *  - notes / knowledge：按 id 取 updatedAt 更大者（相同取本地）
 *  - 删除墓碑：tombstones.notes[id] / tombstones.knowledge[id] 大于记录 updatedAt 则删除；
 *    resetAt 之后（时间戳 ≤ resetAt）来自尚未感知重置的一侧的 mastery / lessons / daily 记录视为已删除
 */

import type {
  AppState,
  DailyStat,
  ExerciseMastery,
  KnowledgeEntry,
  LessonProgress,
  Note,
  StateTombstones,
  StudyPlan,
} from '../types';

/** 进度分片（对应服务端 progress.json 的 data） */
export interface ProgressData {
  mastery: Record<string, ExerciseMastery>;
  daily: Record<string, DailyStat>;
  lessons: Record<string, LessonProgress>;
  plan: StudyPlan;
  streakDays: number;
  longestStreak: number;
  lastActiveDate?: string;
  favoriteCourse?: string;
  updatedAt?: number;
  tombstones?: Pick<StateTombstones, 'mastery' | 'resetAt'>;
}

/** 笔记分片（对应服务端 notes.json 的 data） */
export interface NotesData {
  notes: Record<string, Note>;
  knowledge: Record<string, KnowledgeEntry>;
  tombstones?: Pick<StateTombstones, 'notes' | 'knowledge'>;
}

/* ─────────────────── 拆分 ─────────────────── */

export function splitProgress(s: AppState): ProgressData {
  const out: ProgressData = {
    mastery: s.mastery ?? {},
    daily: s.daily ?? {},
    lessons: s.lessons ?? {},
    plan: s.plan,
    streakDays: s.streakDays ?? 0,
    longestStreak: s.longestStreak ?? 0,
  };
  if (s.lastActiveDate !== undefined) out.lastActiveDate = s.lastActiveDate;
  if (s.favoriteCourse !== undefined) out.favoriteCourse = s.favoriteCourse;
  if (s.updatedAt !== undefined) out.updatedAt = s.updatedAt;
  if (s.tombstones?.mastery || s.tombstones?.resetAt !== undefined) {
    const tombstones: NonNullable<ProgressData['tombstones']> = {};
    if (s.tombstones.mastery) tombstones.mastery = s.tombstones.mastery;
    if (s.tombstones.resetAt !== undefined) tombstones.resetAt = s.tombstones.resetAt;
    out.tombstones = tombstones;
  }
  return out;
}

export function splitNotes(s: AppState): NotesData {
  const out: NotesData = {
    notes: s.notes ?? {},
    knowledge: s.knowledge ?? {},
  };
  if (s.tombstones?.notes || s.tombstones?.knowledge) {
    const tombstones: NonNullable<NotesData['tombstones']> = {};
    if (s.tombstones.notes) tombstones.notes = s.tombstones.notes;
    if (s.tombstones.knowledge) tombstones.knowledge = s.tombstones.knowledge;
    out.tombstones = tombstones;
  }
  return out;
}

/* ─────────────────── 稳定序列化与指纹 ─────────────────── */

/** 键名排序后的稳定 JSON 序列化（与对象键插入顺序无关） */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) {
    return `[${value.map((v) => (v === undefined ? 'null' : stableStringify(v))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

/** FNV-1a 32 位哈希（十六进制 8 位） */
export function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function hashProgress(p: ProgressData): string {
  return fnv1a(stableStringify(p));
}

export function hashNotes(n: NotesData): string {
  return fnv1a(stableStringify(n));
}

/* ─────────────────── 合并 ─────────────────── */

function maxMap(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined,
): Record<string, number> | undefined {
  if (!a && !b) return undefined;
  const out: Record<string, number> = {};
  for (const m of [a, b]) {
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) {
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      out[k] = Math.max(out[k] ?? 0, v);
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function dayStr(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function mergeProgress(local: ProgressData, remote: ProgressData): ProgressData {
  const localReset = local.tombstones?.resetAt ?? 0;
  const remoteReset = remote.tombstones?.resetAt ?? 0;
  const resetAt = Math.max(localReset, remoteReset);
  // 尚未感知最近一次重置的一侧：其重置前的记录在合并时视为已删除
  const localStale = resetAt > 0 && localReset < resetAt;
  const remoteStale = resetAt > 0 && remoteReset < resetAt;
  const resetDay = resetAt > 0 ? dayStr(resetAt) : '';

  // mastery：按 lastAttemptAt 取新（相同取本地）
  const mastery: Record<string, ExerciseMastery> = {};
  for (const id of new Set([...Object.keys(local.mastery), ...Object.keys(remote.mastery)])) {
    const l = local.mastery[id];
    const r = remote.mastery[id];
    let pick: ExerciseMastery | undefined;
    if (l && r) pick = (r.lastAttemptAt ?? 0) > (l.lastAttemptAt ?? 0) ? r : l;
    else pick = l ?? r;
    if (!pick) continue;
    const fromRemote = pick === r && pick !== l;
    if (resetAt > 0 && (pick.lastAttemptAt ?? 0) <= resetAt && (fromRemote ? remoteStale : localStale)) continue;
    mastery[id] = pick;
  }

  // lessons：按 readAt 取新（相同取本地）
  const lessons: Record<string, LessonProgress> = {};
  for (const id of new Set([...Object.keys(local.lessons), ...Object.keys(remote.lessons)])) {
    const l = local.lessons[id];
    const r = remote.lessons[id];
    let pick: LessonProgress | undefined;
    if (l && r) pick = (r.readAt ?? 0) > (l.readAt ?? 0) ? r : l;
    else pick = l ?? r;
    if (!pick) continue;
    const fromRemote = pick === r && pick !== l;
    if (resetAt > 0 && (pick.readAt ?? 0) <= resetAt && (fromRemote ? remoteStale : localStale)) continue;
    lessons[id] = pick;
  }

  // daily：按日期取 attempts 更大者（相同取本地）；solvedIds 并集、solved 取较大值
  const daily: Record<string, DailyStat> = {};
  for (const date of new Set([...Object.keys(local.daily), ...Object.keys(remote.daily)])) {
    const cands: DailyStat[] = [];
    const l = local.daily[date];
    const r = remote.daily[date];
    if (l && !(localStale && date <= resetDay)) cands.push(l);
    if (r && !(remoteStale && date <= resetDay)) cands.push(r);
    if (!cands.length) continue;
    let pick = cands[0];
    if (cands.length === 2 && (cands[1].attempts ?? 0) > (cands[0].attempts ?? 0)) pick = cands[1];
    const merged: DailyStat = { ...pick };
    merged.solved = Math.max(...cands.map((c) => c.solved ?? 0));
    let hasIds = false;
    const ids = new Set<string>();
    for (const c of cands) {
      if (Array.isArray(c.solvedIds)) {
        hasIds = true;
        c.solvedIds.forEach((x) => ids.add(x));
      }
    }
    if (hasIds) merged.solvedIds = [...ids];
    if (cands.some((c) => c.reviews !== undefined)) {
      merged.reviews = Math.max(...cands.map((c) => c.reviews ?? 0));
    }
    daily[date] = merged;
  }

  // plan / streak：取 updatedAt 更新的一侧（相同取本地）
  const base = (local.updatedAt ?? 0) >= (remote.updatedAt ?? 0) ? local : remote;
  const updatedAt = Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0);

  const out: ProgressData = {
    mastery,
    daily,
    lessons,
    plan: base.plan,
    streakDays: base.streakDays ?? 0,
    longestStreak: base.longestStreak ?? 0,
  };
  if (base.lastActiveDate !== undefined) out.lastActiveDate = base.lastActiveDate;
  if (base.favoriteCourse !== undefined) out.favoriteCourse = base.favoriteCourse;
  if (updatedAt > 0) out.updatedAt = updatedAt;

  const masteryTomb = maxMap(local.tombstones?.mastery, remote.tombstones?.mastery);
  const tombstones: NonNullable<ProgressData['tombstones']> = {};
  if (masteryTomb) tombstones.mastery = masteryTomb;
  if (resetAt > 0) tombstones.resetAt = resetAt;
  if (tombstones.mastery || tombstones.resetAt !== undefined) out.tombstones = tombstones;
  return out;
}

function mergeRecordMap<T extends { updatedAt?: number }>(
  localMap: Record<string, T>,
  remoteMap: Record<string, T>,
  tombstones: Record<string, number> | undefined,
): Record<string, T> {
  const out: Record<string, T> = {};
  for (const id of new Set([...Object.keys(localMap), ...Object.keys(remoteMap)])) {
    const l = localMap[id];
    const r = remoteMap[id];
    let pick: T | undefined;
    if (l && r) pick = (r.updatedAt ?? 0) > (l.updatedAt ?? 0) ? r : l;
    else pick = l ?? r;
    if (!pick) continue;
    const tomb = tombstones?.[id];
    if (tomb !== undefined && tomb > (pick.updatedAt ?? 0)) continue;
    out[id] = pick;
  }
  return out;
}

/** 删除墓碑比活记录旧（记录已重建/更新）时清理该墓碑 */
function pruneTombstones(
  tomb: Record<string, number> | undefined,
  live: Record<string, { updatedAt?: number }>,
): Record<string, number> | undefined {
  if (!tomb) return undefined;
  const out: Record<string, number> = {};
  for (const [id, ts] of Object.entries(tomb)) {
    const rec = live[id];
    if (rec && (rec.updatedAt ?? 0) >= ts) continue;
    out[id] = ts;
  }
  return Object.keys(out).length ? out : undefined;
}

export function mergeNotes(local: NotesData, remote: NotesData): NotesData {
  const notesTomb = maxMap(local.tombstones?.notes, remote.tombstones?.notes);
  const knowledgeTomb = maxMap(local.tombstones?.knowledge, remote.tombstones?.knowledge);
  const notes = mergeRecordMap(local.notes, remote.notes, notesTomb);
  const knowledge = mergeRecordMap(local.knowledge, remote.knowledge, knowledgeTomb);
  const prunedNotes = pruneTombstones(notesTomb, notes);
  const prunedKnowledge = pruneTombstones(knowledgeTomb, knowledge);
  const out: NotesData = { notes, knowledge };
  if (prunedNotes || prunedKnowledge) {
    const tombstones: NonNullable<NotesData['tombstones']> = {};
    if (prunedNotes) tombstones.notes = prunedNotes;
    if (prunedKnowledge) tombstones.knowledge = prunedKnowledge;
    out.tombstones = tombstones;
  }
  return out;
}
