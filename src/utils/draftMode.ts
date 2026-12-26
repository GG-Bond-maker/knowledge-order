/**
 * 草稿课程可见性控制（阶段 2）
 *
 * - 未达新标准的课程标记为 status: 'draft'，默认对学习者隐藏（不删除文件）；
 * - 作者可通过 URL 参数 `?drafts=1` / `?drafts=0` 或界面切换按钮开启/关闭草稿预览；
 * - 偏好保存在 localStorage（key: 'ko:showDrafts'），默认 false。
 */
import { useSyncExternalStore } from 'react';
import type { CourseStatus } from '../types';

const STORAGE_KEY = 'ko:showDrafts';

function readInitial(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('drafts') === '1') {
      localStorage.setItem(STORAGE_KEY, '1');
      return true;
    }
    if (params.get('drafts') === '0') {
      localStorage.setItem(STORAGE_KEY, '0');
      return false;
    }
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let showDraftsState = readInitial();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getShowDrafts(): boolean {
  return showDraftsState;
}

export function setShowDrafts(next: boolean): void {
  if (showDraftsState === next) return;
  showDraftsState = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    /* ignore */
  }
  emit();
}

export function useShowDrafts(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getShowDrafts,
    () => false,
  );
}

export function isDraftCourse(course: { status?: CourseStatus } | undefined): boolean {
  return course?.status === 'draft';
}

export function filterVisibleCourses<T extends { status?: CourseStatus }>(
  courses: T[],
  showDrafts = showDraftsState,
): T[] {
  return showDrafts ? courses : courses.filter((c) => !isDraftCourse(c));
}
