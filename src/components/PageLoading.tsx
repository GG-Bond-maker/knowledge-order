/**
 * 轻量页面加载占位（路由懒加载 Suspense fallback 与按需课程加载共用）。
 */

import './PageLoading.css';

export function PageLoading({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className="page-loading" role="status" aria-live="polite">
      <span className="page-loading-spinner" aria-hidden="true" />
      <span className="page-loading-label">{label}</span>
    </div>
  );
}
