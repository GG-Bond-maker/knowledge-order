/**
 * 草稿存储：单一聚合键 + 容量上限 + LRU 淘汰。
 *
 * 旧实现按 `knowledge-order:code:<id>` / `sql:` / `open:` / `demo:` 每份草稿一个键，
 * 全站 2600+ 键永不清理，容易撑爆 localStorage 配额。现改为单键：
 *   knowledge-order:drafts:v1 = { version: 1, entries: { [key]: { v, t, raw? } } }
 *  - t 为最近写入时间，超限时按 t 升序淘汰最旧条目；
 *  - demo 原始字符串以 { v: string, raw: true } 无损保存；
 *  - 首次读取时一次性迁移旧版分散键（先迁移 demo 再迁移练习草稿，使超预算时优先保留练习草稿），
 *    迁移成功后删除旧键；
 *  - 配额失败时先淘汰一半最旧条目重试，仍失败只保留当前条目并触发存储告警。
 */

import { raiseStorageWarning } from './storageWarning';

export const DRAFTS_KEY = 'knowledge-order:drafts:v1';
export const MAX_ENTRIES = 300;
export const MAX_BYTES = 1_500_000;

const LEGACY_PRACTICE_PREFIXES = ['knowledge-order:code:', 'knowledge-order:sql:', 'knowledge-order:open:'];
const LEGACY_DEMO_PREFIX = 'knowledge-order:demo:';

export interface DraftEntry {
  v: unknown;
  /** 最近写入时间（毫秒），LRU 淘汰依据 */
  t: number;
  /** true 表示 v 是原始字符串（demo 代码），读取时原样返回 */
  raw?: boolean;
}

export interface DraftFile {
  version: 1;
  entries: Record<string, DraftEntry>;
}

export interface DraftRead<T> {
  found: boolean;
  value?: T;
}

let cache: DraftFile | null = null;
let lastMigrationCount = 0;

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
}

function emptyFile(): DraftFile {
  return { version: 1, entries: {} };
}

function byteLength(s: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
  return s.length;
}

function entryBytes(key: string, entry: DraftEntry): number {
  return byteLength(JSON.stringify(key)) + 1 + byteLength(JSON.stringify(entry)) + 1;
}

function readFile(): DraftFile {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return emptyFile();
    const parsed = JSON.parse(raw) as Partial<DraftFile> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.entries || typeof parsed.entries !== 'object') {
      return emptyFile();
    }
    const entries: Record<string, DraftEntry> = {};
    for (const [k, e] of Object.entries(parsed.entries)) {
      if (!e || typeof e !== 'object') continue;
      const entry = e as Partial<DraftEntry>;
      entries[k] = {
        v: entry.v,
        t: typeof entry.t === 'number' && Number.isFinite(entry.t) ? entry.t : 0,
        ...(entry.raw ? { raw: true } : {}),
      };
    }
    return { version: 1, entries };
  } catch {
    return emptyFile();
  }
}

function persistFile(file: DraftFile): boolean {
  if (!hasStorage()) return false;
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

/** 按最近写入时间升序（最旧在前） */
function keysByAge(file: DraftFile): string[] {
  return Object.keys(file.entries).sort((a, b) => (file.entries[a].t ?? 0) - (file.entries[b].t ?? 0));
}

/** 淘汰最旧的 count 条（原地修改） */
function evictOldest(file: DraftFile, count: number): number {
  const keys = keysByAge(file);
  const n = Math.min(Math.max(0, count), keys.length);
  for (let i = 0; i < n; i += 1) delete file.entries[keys[i]];
  return n;
}

/** 按条数上限与字节上限淘汰最旧条目（原地修改） */
function enforceLimits(file: DraftFile): void {
  const keys = keysByAge(file);
  let total = byteLength('{"version":1,"entries":{}}');
  for (const k of keys) total += entryBytes(k, file.entries[k]);
  let idx = 0;
  while (keys.length - idx > MAX_ENTRIES) {
    total -= entryBytes(keys[idx], file.entries[keys[idx]]);
    delete file.entries[keys[idx]];
    idx += 1;
  }
  while (total > MAX_BYTES && idx < keys.length) {
    total -= entryBytes(keys[idx], file.entries[keys[idx]]);
    delete file.entries[keys[idx]];
    idx += 1;
  }
}

function isLegacyKey(key: string): boolean {
  return key.startsWith(LEGACY_DEMO_PREFIX) || LEGACY_PRACTICE_PREFIXES.some((p) => key.startsWith(p));
}

/**
 * 把旧版分散键迁移进聚合文件（原地修改 file），成功后删除旧键。
 * 顺序：先 demo 再练习草稿 → demo 时间戳更旧，超预算时优先淘汰 demo、保留练习草稿。
 */
function migrateLegacyInto(file: DraftFile): number {
  let legacyKeys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && isLegacyKey(k)) legacyKeys.push(k);
    }
  } catch {
    return 0;
  }
  if (!legacyKeys.length) return 0;

  const demoKeys = legacyKeys.filter((k) => k.startsWith(LEGACY_DEMO_PREFIX));
  const practiceKeys = legacyKeys.filter((k) => !k.startsWith(LEGACY_DEMO_PREFIX));
  const ordered = [...demoKeys, ...practiceKeys];
  let ts = Date.now() - ordered.length;
  let migrated = 0;
  for (const k of ordered) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(k);
    } catch {
      raw = null;
    }
    if (raw === null) continue;
    ts += 1;
    if (file.entries[k]) continue; // 聚合键已有同名条目（更新），保留聚合里的
    if (k.startsWith(LEGACY_DEMO_PREFIX)) {
      file.entries[k] = { v: raw, raw: true, t: ts };
    } else {
      try {
        file.entries[k] = { v: JSON.parse(raw) as unknown, t: ts };
      } catch {
        file.entries[k] = { v: raw, t: ts };
      }
    }
    migrated += 1;
  }
  enforceLimits(file);
  if (persistFile(file)) {
    for (const k of legacyKeys) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
  }
  return migrated;
}

function load(): DraftFile {
  if (cache) return cache;
  if (!hasStorage()) return emptyFile();
  const file = readFile();
  lastMigrationCount = migrateLegacyInto(file);
  cache = file;
  return file;
}

/** 清空内存缓存（测试用 / 需要重新从 localStorage 读取时） */
export function resetDraftCache(): void {
  cache = null;
}

/**
 * 应用启动后在空闲时执行旧键迁移（幂等）。
 * 不依赖用户是否再次打开练习页，确保旧版分散草稿键能及时清理、释放配额。
 */
export function initDraftStore(): void {
  if (!hasStorage()) return;
  const run = () => {
    load();
  };
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (typeof ric === 'function') ric(run, { timeout: 2000 });
  else setTimeout(run, 400);
}

/** 手动执行旧键迁移（首次读取时已自动执行）；返回本次迁移条数 */
export function migrateLegacyDrafts(): number {
  resetDraftCache();
  load();
  return lastMigrationCount;
}

function setEntry(key: string, entry: DraftEntry): void {
  const file = load();
  file.entries[key] = entry;
  enforceLimits(file);
  if (persistFile(file)) return;
  // 配额不足：先淘汰一半最旧条目重试；仍失败则只保留当前条目并告警
  evictOldest(file, Math.ceil(Object.keys(file.entries).length / 2));
  if (persistFile(file)) return;
  evictOldest(file, Object.keys(file.entries).length - 1);
  if (!persistFile(file)) raiseStorageWarning();
}

/** 读取结构化草稿（found=false 表示从未保存过） */
export function getDraft<T = unknown>(key: string): DraftRead<T> {
  const entry = load().entries[key];
  if (!entry) return { found: false };
  return { found: true, value: entry.v as T };
}

/** 写入结构化草稿（更新最近写入时间并执行 LRU 上限） */
export function setDraft(key: string, value: unknown): void {
  setEntry(key, { v: value, t: Date.now() });
}

/** 读取原始字符串草稿（demo 代码），不存在返回 null */
export function getDraftRaw(key: string): string | null {
  const entry = load().entries[key];
  if (!entry) return null;
  if (entry.raw) return typeof entry.v === 'string' ? entry.v : String(entry.v ?? '');
  return typeof entry.v === 'string' ? entry.v : JSON.stringify(entry.v);
}

/** 写入原始字符串草稿（demo 代码），无损保存 */
export function setDraftRaw(key: string, raw: string): void {
  setEntry(key, { v: raw, raw: true, t: Date.now() });
}

export function removeDraft(key: string): void {
  const file = load();
  if (!(key in file.entries)) return;
  delete file.entries[key];
  persistFile(file);
}

export function getDraftKeys(): string[] {
  return Object.keys(load().entries);
}

/**
 * 配额恢复：淘汰最旧的 ratio 比例条目（至少 1 条）。
 * 由 studyState.persist() 在主状态写入失败时调用。返回淘汰条数。
 */
export function pruneDrafts(ratio = 0.5): number {
  if (!hasStorage()) return 0;
  const file = load();
  const total = Object.keys(file.entries).length;
  if (!total) return 0;
  const clamped = Math.min(Math.max(ratio, 0), 1);
  const removed = evictOldest(file, Math.max(1, Math.floor(total * clamped)));
  persistFile(file);
  return removed;
}
