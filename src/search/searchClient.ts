/**
 * 全站搜索客户端（Phase 3）：
 *  1. 在线：请求 `GET /api/search?q=&limit=`（服务端缓存索引，见 server/search.mjs）；
 *  2. 离线 / 无后端：懒加载一次 `${BASE_URL}builtin/search-index.json`（Vite 插件在
 *     dev 提供、build 输出到 dist/builtin/），再复用既有 `searchIndex()` 打分逻辑。
 *
 * 两条路径返回同构的 SearchResult[]（id/type/courseId/…/title/subtitle/snippet/score）。
 */

import type { SearchDoc, SearchResult } from './searchIndex';
import { searchIndex } from './searchIndex';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const BASE_URL = import.meta.env.BASE_URL || '/';
const ASSET_BASE = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;

let builtinDocsPromise: Promise<SearchDoc[]> | null = null;

/** 离线全文索引（首次搜索 / 打开搜索面板时懒加载一次，约 5MB gzip） */
export function loadBuiltinSearchDocs(): Promise<SearchDoc[]> {
  if (!builtinDocsPromise) {
    const p = (async () => {
      const res = await fetch(`${ASSET_BASE}builtin/search-index.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { docs?: SearchDoc[] };
      if (!Array.isArray(data.docs)) throw new Error('搜索索引格式错误');
      return data.docs;
    })();
    builtinDocsPromise = p;
    p.catch(() => {
      if (builtinDocsPromise === p) builtinDocsPromise = null;
    });
  }
  return builtinDocsPromise;
}

/** 离线模式下预热全文索引（失败静默，搜索时仍会重试） */
export function prefetchOfflineSearchIndex(): void {
  if (builtinDocsPromise) return;
  loadBuiltinSearchDocs().catch(() => {
    /* ignore */
  });
}

export function isBuiltinSearchLoaded(): boolean {
  return builtinDocsPromise !== null;
}

export interface SearchOptions {
  /** 每种类型最多返回条数（1~20，默认 8） */
  limit?: number;
  signal?: AbortSignal;
}

function isAbortError(e: unknown): boolean {
  return Boolean(e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError');
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    const err = new Error('Aborted');
    err.name = 'AbortError';
    throw err;
  }
}

/** 搜索：优先服务端索引，失败时回退离线全文索引 */
export async function searchRemote(query: string, opts: SearchOptions = {}): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q || q.length > 200) return [];
  const { limit = 8, signal } = opts;
  throwIfAborted(signal);

  try {
    const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(q)}&limit=${limit}`, { signal });
    if (res.ok) {
      const data = (await res.json()) as { results?: SearchResult[] };
      if (Array.isArray(data.results)) return data.results;
    }
  } catch (e) {
    if (isAbortError(e)) throw e;
    // 无后端 / 网络错误 → 走离线兜底
  }

  throwIfAborted(signal);
  const docs = await loadBuiltinSearchDocs();
  throwIfAborted(signal);
  return searchIndex(docs, q, limit);
}
