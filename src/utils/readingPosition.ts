/**
 * 阅读位置（按课程保存最近阅读的章节 / 小节 / 滚动比例）。
 *
 * - 独立 localStorage key，不修改 knowledge-order:state:v2 结构；
 * - 写入失败（隐私模式 / 配额）静默忽略，读取损坏数据回退为空对象；
 * - 供 ChapterPage 节流写入，HomePage / DashboardPage 续学入口读取。
 */

export const READING_POSITION_KEY = 'knowledge-order:reading-position:v1';

export interface ReadingPosition {
  chapterId: string;
  lessonId: string;
  /** 页面滚动比例 0~1 */
  scrollRatio: number;
  updatedAt: number;
}

export type ReadingPositions = Record<string, ReadingPosition>;

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizePosition(raw: unknown): ReadingPosition | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.chapterId !== 'string' || !obj.chapterId) return null;
  if (typeof obj.lessonId !== 'string' || !obj.lessonId) return null;
  const ratio = typeof obj.scrollRatio === 'number' && Number.isFinite(obj.scrollRatio) ? obj.scrollRatio : 0;
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0;
  return {
    chapterId: obj.chapterId,
    lessonId: obj.lessonId,
    scrollRatio: Math.min(1, Math.max(0, ratio)),
    updatedAt,
  };
}

export function loadReadingPositions(): ReadingPositions {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(READING_POSITION_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: ReadingPositions = {};
    for (const [courseId, value] of Object.entries(parsed as Record<string, unknown>)) {
      const pos = sanitizePosition(value);
      if (pos) out[courseId] = pos;
    }
    return out;
  } catch {
    return {};
  }
}

export function getReadingPosition(courseId: string): ReadingPosition | undefined {
  if (!courseId) return undefined;
  return loadReadingPositions()[courseId];
}

export function saveReadingPosition(
  courseId: string,
  pos: { chapterId: string; lessonId: string; scrollRatio: number },
): ReadingPosition | null {
  const storage = getStorage();
  if (!storage || !courseId) return null;
  const next: ReadingPosition = {
    chapterId: pos.chapterId,
    lessonId: pos.lessonId,
    scrollRatio: Math.min(1, Math.max(0, Number.isFinite(pos.scrollRatio) ? pos.scrollRatio : 0)),
    updatedAt: Date.now(),
  };
  try {
    const all = loadReadingPositions();
    all[courseId] = next;
    storage.setItem(READING_POSITION_KEY, JSON.stringify(all));
  } catch {
    // 忽略写入失败
  }
  return next;
}

/** 全站最近一次阅读位置（按 updatedAt 倒序取第一条） */
export function latestReadingPosition(): { courseId: string; position: ReadingPosition } | undefined {
  const entries = Object.entries(loadReadingPositions());
  if (!entries.length) return undefined;
  const [courseId, position] = entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt)[0];
  return { courseId, position };
}

export function clearReadingPosition(courseId: string): void {
  const storage = getStorage();
  if (!storage || !courseId) return;
  try {
    const all = loadReadingPositions();
    if (!(courseId in all)) return;
    delete all[courseId];
    storage.setItem(READING_POSITION_KEY, JSON.stringify(all));
  } catch {
    // 忽略
  }
}
