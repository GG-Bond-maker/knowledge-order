/**
 * Python 运行时状态指示器：点击可预加载。
 */

import { useState } from 'react';
import { preloadPython } from '../engine/pyodideRunner';
import { usePyodideStage } from '../hooks/usePyodideStage';
import './PyodideStatus.css';

export function PyodideStatus() {
  const { ready, failed, loading, label } = usePyodideStage();
  const [preloading, setPreloading] = useState(false);

  const busy = preloading || loading;

  const onClick = async () => {
    if (busy || ready) return;
    setPreloading(true);
    try {
      await preloadPython();
    } finally {
      setPreloading(false);
    }
  };

  return (
    <button
      className={`py-status ${ready ? 'ok' : failed ? 'fail' : busy ? 'loading' : ''}`}
      onClick={onClick}
      title={
        ready
          ? 'Python 运行时就绪（numpy / pandas 可用）'
          : failed
            ? '加载失败，点击重试'
            : '点击预加载 Python 运行时'
      }
      type="button"
    >
      <span className="dot" />
      {ready ? 'Python 已就绪' : failed ? '加载失败，点击重试' : busy ? label : '预加载 Python'}
    </button>
  );
}
