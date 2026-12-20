/**
 * 本地存储写入失败告警（localStorage 配额不足 / 被禁用）。
 * 独立成无依赖模块，供 studyState（进度写入）与 draftStore（草稿写入）共用，
 * 避免两者互相引用形成循环依赖。
 */

import { useSyncExternalStore } from 'react';

let storageWarning = false;
const warningListeners = new Set<() => void>();

function emitWarning(): void {
  warningListeners.forEach((fn) => fn());
}

export function getStorageWarning(): boolean {
  return storageWarning;
}

export function subscribeStorageWarning(fn: () => void): () => void {
  warningListeners.add(fn);
  return () => {
    warningListeners.delete(fn);
  };
}

/** 关闭告警横幅（下一次写入失败会再次触发） */
export function clearStorageWarning(): void {
  if (!storageWarning) return;
  storageWarning = false;
  emitWarning();
}

/** 标记本地存储写入失败（AppLayout 显示可关闭的告警横幅） */
export function raiseStorageWarning(): void {
  if (storageWarning) return;
  storageWarning = true;
  emitWarning();
}

/** 订阅「本地存储写入失败」告警（AppLayout 横幅用） */
export function useStorageWarning(): boolean {
  return useSyncExternalStore(subscribeStorageWarning, getStorageWarning, getStorageWarning);
}
