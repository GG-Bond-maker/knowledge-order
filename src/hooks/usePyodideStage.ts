/**
 * Pyodide 运行时阶段（未加载 / 加载中 / 就绪 / 加载失败）。
 * 供顶栏状态按钮与首页状态徽章共用，保证展示的是真实状态而非写死文案。
 */

import { useEffect, useState } from 'react';
import { getPyodideStage, onPyodideStage } from '../engine/pyodideRunner';

export interface PyodideStageInfo {
  /** 原始阶段文案（来自 pyodideRunner） */
  stage: string;
  ready: boolean;
  failed: boolean;
  loading: boolean;
  /** 面向用户的一句话状态 */
  label: string;
  /** 徽章色调：ok / loading / fail / idle */
  tone: 'ok' | 'loading' | 'fail' | 'idle';
}

export function usePyodideStage(): PyodideStageInfo {
  const [stage, setStage] = useState<string>(() => getPyodideStage());

  useEffect(() => onPyodideStage(setStage), []);

  const ready = stage === '就绪';
  const failed = stage === '加载失败';
  const loading = !ready && !failed && stage !== '未加载';

  let label = 'Python 沙箱未加载';
  let tone: PyodideStageInfo['tone'] = 'idle';
  if (ready) {
    label = 'Python 沙箱已就绪';
    tone = 'ok';
  } else if (failed) {
    label = 'Python 沙箱加载失败';
    tone = 'fail';
  } else if (loading) {
    label = stage || 'Python 沙箱加载中…';
    tone = 'loading';
  }

  return { stage, ready, failed, loading, label, tone };
}
