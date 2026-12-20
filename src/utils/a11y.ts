import type { KeyboardEvent } from 'react';

export interface ClickableOptions {
  /** 无障碍名称（内容已足够描述时可省略） */
  label?: string;
  /** 当前是否选中 / 按下（对应 aria-pressed） */
  pressed?: boolean;
  role?: string;
}

/**
 * 为无法改为 <button> 的可点击容器（图示行、后台列表项等）补全键盘可达性：
 * role="button" + tabIndex=0 + Enter/Space 触发，保持原有 DOM 结构与样式不变。
 */
export function clickableProps(onClick: () => void, opts: ClickableOptions = {}) {
  return {
    role: opts.role ?? 'button',
    tabIndex: 0,
    'aria-label': opts.label,
    'aria-pressed': opts.pressed,
    onClick,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }
    },
  };
}
