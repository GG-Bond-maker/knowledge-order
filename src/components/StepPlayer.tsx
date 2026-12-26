/**
 * 可复用单步执行播放器（阶段 2 基础设施）
 * 用于演示循环、函数调用栈、递归、排序等执行过程。
 * Markdown 中使用 ```step-trace JSON 围栏嵌入。
 */
import { useEffect, useState } from 'react';
import './StepPlayer.css';

export interface StepFrame {
  /** 1-indexed 行号 */
  line: number;
  note: string;
  vars?: Record<string, string>;
  stack?: string[];
  stdout?: string;
}

export interface StepTraceSpec {
  title?: string;
  caption?: string;
  alt?: string;
  code: string[];
  frames: StepFrame[];
}

export function isValidStepTrace(value: unknown): value is StepTraceSpec {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<StepTraceSpec>;
  return (
    Array.isArray(v.code) &&
    v.code.length > 0 &&
    Array.isArray(v.frames) &&
    v.frames.length > 0
  );
}

export function StepPlayer({ spec }: { spec: StepTraceSpec }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const total = spec.frames.length;
  const current = spec.frames[Math.min(step, total - 1)];

  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStep((s) => Math.min(total - 1, s + 1)), 1200);
    return () => window.clearTimeout(timer);
  }, [playing, step, total]);

  const reset = () => {
    setPlaying(false);
    setStep(0);
  };

  return (
    <figure className="step-player" aria-label={spec.alt || spec.title || '代码单步执行演示'}>
      <div className="step-player-head">
        <div className="step-player-title">{spec.title || '单步执行演示'}</div>
        <div className="step-player-counter">
          第 {step + 1} / {total} 步
        </div>
      </div>

      <div className="step-player-body">
        <div className="step-player-code" role="region" aria-label="代码区">
          {spec.code.map((line, i) => {
            const lineNo = i + 1;
            const active = lineNo === current.line;
            return (
              <div key={lineNo} className={`sp-line ${active ? 'is-active' : ''}`}>
                <span className="sp-ln">{lineNo}</span>
                <span className="sp-txt">{line || ' '}</span>
              </div>
            );
          })}
        </div>

        <div className="step-player-state" role="region" aria-label="运行状态">
          <div className="sp-panel">
            <div className="sp-panel-title">当前说明</div>
            <div className="sp-note">{current.note}</div>
          </div>

          {current.vars && Object.keys(current.vars).length > 0 && (
            <div className="sp-panel">
              <div className="sp-panel-title">变量状态</div>
              <div className="sp-vars">
                {Object.entries(current.vars).map(([k, v]) => (
                  <div key={k} className="sp-var-row">
                    <span className="sp-var-name">{k}</span>
                    <span className="sp-var-val">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {current.stack && current.stack.length > 0 && (
            <div className="sp-panel">
              <div className="sp-panel-title">调用栈（顶 → 底）</div>
              <div className="sp-stack">
                {current.stack.map((frame, i) => (
                  <div key={i} className={`sp-stack-item ${i === 0 ? 'is-top' : ''}`}>
                    {frame}
                  </div>
                ))}
              </div>
            </div>
          )}

          {current.stdout !== undefined && current.stdout !== '' && (
            <div className="sp-panel">
              <div className="sp-panel-title">输出</div>
              <pre className="sp-stdout">{current.stdout}</pre>
            </div>
          )}
        </div>
      </div>

      <div className="step-player-controls">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.max(0, s - 1));
          }}
          disabled={step === 0}
        >
          ← 上一步
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            if (step >= total - 1) setStep(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? '⏸ 暂停' : step >= total - 1 ? '↻ 重播' : '▶ 自动播放'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.min(total - 1, s + 1));
          }}
          disabled={step >= total - 1}
        >
          下一步 →
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
          重置
        </button>
        <input
          type="range"
          min={0}
          max={total - 1}
          value={step}
          aria-label="跳转到指定步骤"
          className="sp-slider"
          onChange={(e) => {
            setPlaying(false);
            setStep(Number(e.target.value));
          }}
        />
      </div>

      {spec.caption && <figcaption className="step-player-caption">{spec.caption}</figcaption>}
    </figure>
  );
}
