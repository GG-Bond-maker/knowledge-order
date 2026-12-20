/**
 * 路由精确匹配工具。
 *
 * 旧实现使用 pathname.includes('/course/' + id) / includes(extraLink.to)，
 * 会产生前缀碰撞（如 python 与 python-foundations-data、cs146s-w1 与 cs146s-w10、
 * /learning-map 与 /learning-map/quant）。这里统一按路径分段精确比较。
 */

function pathSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

/** 当前路由是否属于某门课程的课程页或练习页（按分段精确比较） */
export function matchCourseRoute(pathname: string, courseId: string): boolean {
  const seg = pathSegments(pathname);
  return seg.length >= 2 && (seg[0] === 'course' || seg[0] === 'practice') && seg[1] === courseId;
}

/** 当前路由是否属于某学科的学习地图；/learning-map 默认展示 ai 学科 */
export function isLearningMapActive(pathname: string, domainId: string): boolean {
  const seg = pathSegments(pathname);
  if (seg[0] !== 'learning-map') return false;
  if (seg.length === 1) return domainId === 'ai';
  return seg.length === 2 && seg[1] === domainId;
}

/** 判断导航链接目标是否与当前路径匹配（默认精确匹配，避免前缀误高亮） */
export function isNavTargetActive(pathname: string, to: string, exact = true): boolean {
  const target = to.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const current = pathname.split('?')[0].replace(/\/+$/, '') || '/';
  if (exact) return current === target;
  return current === target || current.startsWith(`${target}/`);
}
