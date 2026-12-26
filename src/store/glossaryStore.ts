/**
 * 全站术语表加载与索引（阶段 2）
 * 数据源：GET /api/glossary，无后端时回退 /builtin/glossary.json。
 */
import { useEffect, useSyncExternalStore } from 'react';
import type { GlossaryTerm } from '../types';

interface GlossaryFile {
  version: number;
  updatedAt?: string | null;
  terms: GlossaryTerm[];
}

export interface GlossaryState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  terms: GlossaryTerm[];
  updatedAt?: string | null;
}

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const BASE_URL = import.meta.env.BASE_URL || '/';
const ASSET_BASE = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;

let state: GlossaryState = { status: 'idle', terms: [] };
let byId = new Map<string, GlossaryTerm>();
let byName = new Map<string, GlossaryTerm>();
let inflight: Promise<GlossaryState> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function applyTerms(data: GlossaryFile) {
  const terms = Array.isArray(data.terms) ? data.terms : [];
  byId = new Map();
  byName = new Map();
  for (const t of terms) {
    byId.set(t.id, t);
    byName.set(t.term.toLowerCase(), t);
    for (const a of t.aliases ?? []) byName.set(a.toLowerCase(), t);
  }
  state = { status: 'ready', terms, updatedAt: data.updatedAt ?? null };
  emit();
}

export function loadGlossary(): Promise<GlossaryState> {
  if (state.status === 'ready') return Promise.resolve(state);
  if (inflight) return inflight;
  state = { ...state, status: 'loading' };
  emit();

  inflight = (async () => {
    for (const url of [`${API_BASE}/glossary`, `${ASSET_BASE}builtin/glossary.json`]) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = (await res.json()) as GlossaryFile;
        if (data && Array.isArray(data.terms)) {
          applyTerms(data);
          return state;
        }
      } catch {
        /* try next */
      }
    }
    state = { status: 'error', terms: [] };
    emit();
    return state;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

export function findTerm(idOrName: string): GlossaryTerm | undefined {
  return byId.get(idOrName) ?? byName.get(idOrName.toLowerCase());
}

export function useGlossary(): GlossaryState {
  const snap = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    if (snap.status === 'idle') void loadGlossary();
  }, [snap.status]);
  return snap;
}
