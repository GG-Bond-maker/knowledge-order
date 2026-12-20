/**
 * 三级渐进提示阶梯（Hint Ladder，Phase 4 B3）
 *
 * 「L1 思路 → L2 关键步骤 → L3 参考答案」按顺序解锁：
 *  - L2 需先展开 L1，L3 需先展开 L2；已展开的层级可收起 / 再展开；
 *  - 显式 hints 逐字展示；存量题走确定性兜底并标注「自动生成」；
 *  - 参考答案只在 L3 展开后才进入 DOM（初始 DOM 不含 answer）。
 */
import { useEffect, useMemo, useState } from 'react';
import type { Exercise } from '../types';
import { findLessonSync } from '../store/contentStore';
import { getRelatedLessonId, resolveHints, type HintLevelKey } from '../utils/hints';
import { Markdown } from './Markdown';
import './HintLadder.css';

const LEVEL_ICON: Record<HintLevelKey, string> = { l1: '💡', l2: '🧭', l3: '🔑' };

export function HintLadder({ exercise }: { exercise: Exercise }) {
  // revealed = 已解锁的层数（0..3）
  const [revealed, setRevealed] = useState(0);
  const [collapsed, setCollapsed] = useState<Partial<Record<HintLevelKey, boolean>>>({});

  useEffect(() => {
    setRevealed(0);
    setCollapsed({});
  }, [exercise.id]);

  const lessonTitle = useMemo(() => {
    const lessonId = getRelatedLessonId(exercise);
    if (!lessonId) return undefined;
    return findLessonSync(lessonId)?.lesson.title;
  }, [exercise]);

  const resolved = useMemo(() => resolveHints(exercise, { lessonTitle }), [exercise, lessonTitle]);

  return (
    <section className="hint-ladder" role="region" aria-label="渐进提示" data-hint-source={resolved.source}>
      <div className="hint-ladder-head">
        <span className="hint-ladder-title">💡 渐进提示</span>
        <span className="hint-ladder-sub">先自己想，再逐级展开；每展开一级会多给一点线索</span>
        {resolved.source === 'fallback' && (
          <span className="hint-source-badge" title="由题型与解析自动生成，未人工撰写">
            自动生成
          </span>
        )}
      </div>

      <ol className="hint-steps">
        {resolved.levels.map((level, i) => {
          const unlocked = i < revealed;
          const isNext = i === revealed;
          const disabled = i > revealed;
          const open = unlocked && !collapsed[level.key];
          const bodyId = `hint-${exercise.id}-${level.key}`;
          const stateLabel = open ? '收起' : unlocked ? '展开' : disabled ? '先展开上一级' : '查看';

          return (
            <li key={level.key} className={`hint-step${open ? ' is-open' : ''}${unlocked ? ' is-revealed' : ''}`}>
              <button
                type="button"
                className={`hint-btn is-${level.key}${open ? ' is-open' : ''}`}
                data-hint-btn={level.key}
                disabled={disabled}
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => {
                  if (isNext) {
                    setRevealed(i + 1);
                    setCollapsed((c) => ({ ...c, [level.key]: false }));
                  } else if (unlocked) {
                    setCollapsed((c) => ({ ...c, [level.key]: !c[level.key] }));
                  }
                }}
              >
                <span className="hint-btn-icon" aria-hidden="true">
                  {LEVEL_ICON[level.key]}
                </span>
                <span className="hint-btn-label">{level.label}</span>
                <span className="hint-btn-state">{stateLabel}</span>
              </button>

              {open && (
                <div className={`hint-level is-${level.key}`} id={bodyId} data-hint-level={level.key}>
                  <Markdown text={level.text} />
                  {level.key === 'l3' && (
                    <div className="hint-answer">
                      <div className="out-value-label">参考答案</div>
                      <pre className="console value">{resolved.answer}</pre>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
