/**
 * 学习状态同步层（本地 Express 后端 + localStorage 镜像 / 离线兜底）
 *
 * 设计：
 *  - localStorage（knowledge-order:state:v2）仍是同步真相源与离线兜底：studyState.commit() 每次都同步写入；
 *  - 本地后端（/api/user/*）按 progress / notes 两个分片保存到 content-data/user/{progress,notes}.json；
 *  - 每次本地写入后 800ms 防抖推送；PUT 携带 baseRevision（乐观并发），409 时与服务端当前内容按
 *    stateMerge 规则合并后以服务端 revision 为 base 重试一次；
 *  - 首次连接：服务端为空时自动上传本地状态（无损迁移，不删除 localStorage）；
 *    服务端有数据时按「本地是否自上次同步后改动过」决定采用服务端还是合并上传；
 *  - 无后端（离线）时完全静默，仅使用 localStorage；网络失败保留 dirty，online / 下次写入 / 30s 定时器重试；
 *  - 跨标签页：监听 storage 事件同步内存态。
 */

import type { AppState, StateTombstones, StudyPlan } from '../types';
import {
  STATE_KEY,
  applyExternalState,
  defaultPlan,
  getState,
  normalizeState,
  setStateChangeHook,
} from './studyState';
import {
  hashNotes,
  hashProgress,
  mergeNotes,
  mergeProgress,
  splitNotes,
  splitProgress,
  type NotesData,
  type ProgressData,
} from './stateMerge';

export const SYNC_META_KEY = 'knowledge-order:state:v2:sync';
const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const DEBOUNCE_MS = 800;
const RETRY_MS = 30_000;

interface PartMeta {
  revision: number;
  hash: string;
}

export interface SyncMeta {
  progress: PartMeta;
  notes: PartMeta;
  lastSyncAt?: number;
}

interface StoredPart<T> {
  version: number;
  revision: number;
  updatedAt: number;
  data: T;
}

interface ServerState {
  progress: StoredPart<ProgressData> | null;
  notes: StoredPart<NotesData> | null;
}

type PartKind = 'progress' | 'notes';

/* ─────────────────── 同步元数据 ─────────────────── */

function normalizePartMeta(p: unknown): PartMeta {
  if (!p || typeof p !== 'object') return { revision: 0, hash: '' };
  const o = p as Record<string, unknown>;
  return {
    revision: typeof o.revision === 'number' && Number.isInteger(o.revision) && o.revision >= 0 ? o.revision : 0,
    hash: typeof o.hash === 'string' ? o.hash : '',
  };
}

export function readSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Record<string, unknown>;
      const meta: SyncMeta = {
        progress: normalizePartMeta(p?.progress),
        notes: normalizePartMeta(p?.notes),
      };
      if (typeof p?.lastSyncAt === 'number') meta.lastSyncAt = p.lastSyncAt;
      return meta;
    }
  } catch {
    /* ignore */
  }
  return { progress: { revision: 0, hash: '' }, notes: { revision: 0, hash: '' } };
}

function writeSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

/* ─────────────────── 网络 ─────────────────── */

function isStoredPart(v: unknown): v is StoredPart<unknown> {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.revision === 'number' && Number.isInteger(o.revision) && Boolean(o.data) && typeof o.data === 'object';
}

async function fetchServerState(): Promise<ServerState | null> {
  try {
    const res = await fetch(`${API_BASE}/user/state`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const body = (await res.json()) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') return null;
    return {
      progress: isStoredPart(body.progress) ? (body.progress as StoredPart<ProgressData>) : null,
      notes: isStoredPart(body.notes) ? (body.notes as StoredPart<NotesData>) : null,
    };
  } catch {
    return null;
  }
}

type PutOutcome<T> =
  | { kind: 'ok'; revision: number; updatedAt: number }
  | { kind: 'conflict'; current: StoredPart<T> | null }
  | { kind: 'error' };

async function putPart<T>(kind: PartKind, baseRevision: number, data: T): Promise<PutOutcome<T>> {
  try {
    const res = await fetch(`${API_BASE}/user/${kind}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseRevision, data }),
    });
    if (res.status === 409) {
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      const current = body?.[kind];
      return { kind: 'conflict', current: isStoredPart(current) ? (current as StoredPart<T>) : null };
    }
    if (!res.ok) return { kind: 'error' };
    const body = (await res.json()) as { revision?: unknown; updatedAt?: unknown };
    if (typeof body?.revision !== 'number') return { kind: 'error' };
    return {
      kind: 'ok',
      revision: body.revision,
      updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
    };
  } catch {
    return { kind: 'error' };
  }
}

/* ─────────────────── 分片应用 ─────────────────── */

function patchTombstones(
  cur: StateTombstones | undefined,
  patch: Partial<StateTombstones>,
): StateTombstones | undefined {
  const next: Record<string, unknown> = { ...(cur ?? {}) };
  for (const key of ['notes', 'knowledge', 'mastery', 'resetAt'] as const) {
    if (!(key in patch)) continue;
    const v = patch[key];
    if (v === undefined) delete next[key];
    else next[key] = v;
  }
  return Object.keys(next).length ? (next as StateTombstones) : undefined;
}

function applyProgressData(data: ProgressData): void {
  const cur = getState();
  applyExternalState({
    ...cur,
    mastery: data.mastery ?? {},
    daily: data.daily ?? {},
    lessons: data.lessons ?? {},
    plan: { ...defaultPlan(), ...(data.plan ?? {}) },
    streakDays: data.streakDays ?? 0,
    longestStreak: data.longestStreak ?? 0,
    lastActiveDate: data.lastActiveDate,
    favoriteCourse: data.favoriteCourse,
    updatedAt: data.updatedAt,
    tombstones: patchTombstones(cur.tombstones, {
      mastery: data.tombstones?.mastery,
      resetAt: data.tombstones?.resetAt,
    }),
  });
}

function applyNotesData(data: NotesData): void {
  const cur = getState();
  applyExternalState({
    ...cur,
    notes: data.notes ?? {},
    knowledge: data.knowledge ?? {},
    tombstones: patchTombstones(cur.tombstones, {
      notes: data.tombstones?.notes,
      knowledge: data.tombstones?.knowledge,
    }),
  });
}

interface PartOps<T> {
  split: (s: AppState) => T;
  merge: (local: T, remote: T) => T;
  apply: (data: T) => void;
  hash: (data: T) => string;
}

const PROGRESS_OPS: PartOps<ProgressData> = {
  split: splitProgress,
  merge: mergeProgress,
  apply: applyProgressData,
  hash: hashProgress,
};

const NOTES_OPS: PartOps<NotesData> = {
  split: splitNotes,
  merge: mergeNotes,
  apply: applyNotesData,
  hash: hashNotes,
};

/* ─────────────────── 内容判定 ─────────────────── */

function isDefaultPlan(plan: StudyPlan | undefined): boolean {
  if (!plan) return true;
  const d = defaultPlan();
  return (
    plan.dailyGoal === d.dailyGoal &&
    (plan.activeWeekdays ?? []).join(',') === d.activeWeekdays.join(',') &&
    Boolean(plan.reminderEnabled) === d.reminderEnabled &&
    (plan.reminderTime ?? '') === (d.reminderTime ?? '') &&
    plan.startDate === d.startDate &&
    (plan.note ?? '') === (d.note ?? '')
  );
}

function hasProgressContent(p: ProgressData): boolean {
  if (Object.keys(p.mastery).length || Object.keys(p.daily).length || Object.keys(p.lessons).length) return true;
  if ((p.streakDays ?? 0) > 0 || (p.longestStreak ?? 0) > 0) return true;
  if (p.lastActiveDate || p.favoriteCourse) return true;
  if (p.tombstones && (p.tombstones.resetAt || Object.keys(p.tombstones.mastery ?? {}).length)) return true;
  return !isDefaultPlan(p.plan);
}

function hasNotesContent(n: NotesData): boolean {
  if (Object.keys(n.notes).length || Object.keys(n.knowledge).length) return true;
  return Boolean(
    n.tombstones && (Object.keys(n.tombstones.notes ?? {}).length || Object.keys(n.tombstones.knowledge ?? {}).length),
  );
}

/* ─────────────────── 推送（含 409 合并重试） ─────────────────── */

/**
 * 以 baseRevision 推送当前本地分片；遇到 409 时与服务端当前内容合并、应用到本地后
 * 以服务端 revision 为 base 重试一次。成功返回 true 并更新 meta。
 */
async function pushWithMerge<T>(kind: PartKind, ops: PartOps<T>, baseRevision: number, meta: SyncMeta): Promise<boolean> {
  let base = baseRevision;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const data = ops.split(getState());
    const res = await putPart<T>(kind, base, data);
    if (res.kind === 'ok') {
      meta[kind] = { revision: res.revision, hash: ops.hash(data) };
      writeSyncMeta(meta);
      return true;
    }
    if (res.kind === 'error' || !res.current) return false;
    // 409：合并远端当前内容后重试
    const merged = ops.merge(ops.split(getState()), res.current.data);
    ops.apply(merged);
    base = res.current.revision;
  }
  return false;
}

/* ─────────────────── 调度 ─────────────────── */

let started = false;
let dirty = false;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<void> = Promise.resolve();

/** 串行执行同步任务，避免初始同步与防抖推送并发写入同一 baseRevision */
function exclusive(task: () => Promise<void>): Promise<void> {
  const p = chain.then(task);
  chain = p.catch(() => undefined);
  return p;
}

function scheduleSync(delay: number): void {
  if (debounceTimer !== undefined) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = undefined;
    void flush();
  }, delay);
}

function scheduleRetry(): void {
  if (retryTimer !== undefined) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    if (dirty) void flush();
  }, RETRY_MS);
}

/** 本地状态发生写入（studyState.commit 调用） */
export function notifyLocalChange(): void {
  if (!started) return;
  dirty = true;
  scheduleSync(DEBOUNCE_MS);
}

async function doFlush(): Promise<void> {
  if (retryTimer !== undefined) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  if (!dirty) return;
  dirty = false;
  const meta = readSyncMeta();
  const pOk = await pushWithMerge('progress', PROGRESS_OPS, meta.progress.revision, meta);
  const nOk = await pushWithMerge('notes', NOTES_OPS, meta.notes.revision, meta);
  if (pOk && nOk) {
    meta.lastSyncAt = Date.now();
    writeSyncMeta(meta);
    if (dirty) scheduleSync(DEBOUNCE_MS);
  } else {
    dirty = true;
    scheduleRetry();
  }
}

/** 立即执行一次同步（若有未同步修改） */
export function flush(): Promise<void> {
  if (debounceTimer !== undefined) {
    clearTimeout(debounceTimer);
    debounceTimer = undefined;
  }
  return exclusive(doFlush);
}

/* ─────────────────── 首次连接 / 无损迁移 ─────────────────── */

/** 把服务端分片应用到本地后，按本地实际状态计算指纹（保证与 split(getState()) 一致） */
function appliedHash<T>(ops: PartOps<T>): string {
  return ops.hash(ops.split(getState()));
}

/**
 * 首次同步单个分片。
 * 返回 false 表示网络/写入失败，需要稍后重试。
 */
async function syncInitialPart<T>(
  kind: PartKind,
  ops: PartOps<T>,
  stored: StoredPart<T> | null,
  meta: SyncMeta,
  hasContent: (data: T) => boolean,
): Promise<boolean> {
  const localData = ops.split(getState());
  const localHash = ops.hash(localData);

  if (!stored) {
    // 服务端为空：本地有内容则首次上传（无损迁移，不删除 localStorage）；本地空则不写
    if (!hasContent(localData)) return true;
    return pushWithMerge(kind, ops, 0, meta);
  }

  if (meta[kind].hash !== '' && localHash === meta[kind].hash) {
    // 本地自上次同步后未改动
    const serverHash = ops.hash(stored.data);
    if (stored.revision > meta[kind].revision) {
      // 其他端更新过 → 采用服务端
      ops.apply(stored.data);
      meta[kind] = { revision: stored.revision, hash: appliedHash(ops) };
    } else if (stored.revision === meta[kind].revision) {
      // 同 revision：若内容不同（服务端被外部恢复/改写）以服务端为准
      if (serverHash !== meta[kind].hash) {
        ops.apply(stored.data);
        meta[kind] = { revision: stored.revision, hash: appliedHash(ops) };
      }
    } else {
      // 服务端 revision 更小（被重置/恢复）→ 以本地为准重新上传
      const ok = await pushWithMerge(kind, ops, stored.revision, meta);
      if (!ok) return false;
    }
    writeSyncMeta(meta);
    return true;
  }

  if (meta[kind].hash === '' && !hasContent(localData)) {
    // 全新浏览器且本地为空 → 直接采用服务端
    ops.apply(stored.data);
    meta[kind] = { revision: stored.revision, hash: appliedHash(ops) };
    writeSyncMeta(meta);
    return true;
  }

  // 本地有未同步修改 / 首次升级 / 本地被直接改写 → 合并后以服务端 revision 为 base 上传
  const merged = ops.merge(ops.split(getState()), stored.data);
  ops.apply(merged);
  return pushWithMerge(kind, ops, stored.revision, meta);
}

async function doInitialSync(): Promise<void> {
  const remote = await fetchServerState();
  if (!remote) return; // 无后端：离线模式，仅使用 localStorage
  const meta = readSyncMeta();
  const pOk = await syncInitialPart('progress', PROGRESS_OPS, remote.progress, meta, hasProgressContent);
  const nOk = await syncInitialPart('notes', NOTES_OPS, remote.notes, meta, hasNotesContent);
  if (pOk && nOk) {
    meta.lastSyncAt = Date.now();
    writeSyncMeta(meta);
    if (dirty) scheduleSync(DEBOUNCE_MS);
  } else {
    dirty = true;
    scheduleRetry();
  }
}

/* ─────────────────── 跨标签页 ─────────────────── */

function onStorage(e: StorageEvent): void {
  if (e.key !== STATE_KEY || !e.newValue) return;
  try {
    const next = normalizeState(JSON.parse(e.newValue));
    if (next) applyExternalState(next, { mirror: false });
  } catch {
    /* ignore */
  }
}

/**
 * 初始化同步层（幂等）。在首屏空闲时执行首次同步，避免与内容请求争抢。
 * 无后端时静默降级为纯 localStorage。
 */
export function initPersistence(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  setStateChangeHook(notifyLocalChange);
  window.addEventListener('storage', onStorage);
  window.addEventListener('online', () => {
    if (dirty) void flush();
  });
  const run = () => {
    void exclusive(doInitialSync);
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (typeof ric === 'function') ric(run, { timeout: 1500 });
  else setTimeout(run, 300);
}
