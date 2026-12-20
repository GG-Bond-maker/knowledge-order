/**
 * 题型展示元数据（纯数据，独立成模块）。
 *
 * 抽离自 ExerciseRunner.tsx：首页 / 课程页 / 大屏 / 统计 / 后台等只需题型标签与配色，
 * 不应因此把整个作答器（Markdown、CodeMirror、判分引擎）拉入首屏 chunk。
 */

import type { ExerciseType } from '../types';

export const TYPE_META: Record<ExerciseType, { label: string; icon: string; color: string }> = {
  single: { label: '单选题', icon: '○', color: '#2f6bff' },
  multiple: { label: '多选题', icon: '☑', color: '#7c3aed' },
  judge: { label: '判断题', icon: '⚖', color: '#0891b2' },
  fill: { label: '填空题', icon: '✎', color: '#d97706' },
  code: { label: '编程题', icon: '</>', color: '#16a34a' },
  sql: { label: 'SQL 题', icon: '▤', color: '#db2777' },
  open: { label: '简答题', icon: '✍', color: '#4b5563' },
};
