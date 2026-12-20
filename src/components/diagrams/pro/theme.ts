/** 数据分析实战图示：共享配色与格式化工具 */

export const C = {
  primary: '#2f6bff',
  green: '#16a34a',
  orange: '#d97706',
  red: '#dc2626',
  purple: '#7c5cff',
  cyan: '#0891b2',
  slate: '#64748b',
  ink: '#1f2733',
};

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const pct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`;
