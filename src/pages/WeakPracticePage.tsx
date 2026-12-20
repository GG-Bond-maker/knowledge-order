/**
 * 一键强化练（Phase 4 B4，路由 /weak-practice?lesson=… 或 ?tag=…[&course=…]）
 *
 *  - 用「轻目录 + studyState.mastery」重建目标薄弱单元与强化练队列；
 *  - 队列涉及的课程经 ensureCoursesLoaded 懒加载后，用完整题渲染 ExerciseRunner；
 *  - 首次判题后冻结队列快照（照搬 SpacedReviewPage 的 snapshot 模式），
 *    避免 recordAttempt 改变队列导致当前题跳动；
 *  - 每题 onJudged → recordAttempt；全部完成后显示本轮正确率与「再来一轮」。
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExerciseRunner } from '../components/ExerciseRunner';
import { CourseIcon } from '../components/CourseIcon';
import {
  ensureCoursesLoaded,
  findExerciseSync,
  findLessonSync,
  getCourses,
  getLoadedExercise,
  useContent,
} from '../store/contentStore';
import { recordAttempt, useStudyState } from '../store/studyState';
import {
  aggregateWeakPoint,
  buildReinforcementQueue,
  REINFORCEMENT_DEFAULT_LIMIT,
  type ExerciseRef,
  type LessonLocation,
  type WeakPointKind,
} from '../store/weakPoints';
import type { JudgeResult } from '../types';
import './weak-points.css';

export function WeakPracticePage() {
  const [params] = useSearchParams();
  const lessonParam = params.get('lesson')?.trim() ?? '';
  const tagParam = params.get('tag')?.trim() ?? '';
  const courseParam = params.get('course')?.trim() ?? '';
  const kind: WeakPointKind | null = lessonParam ? 'lesson' : tagParam ? 'tag' : null;
  const targetId = lessonParam || tagParam;

  const content = useContent();
  const state = useStudyState();
  const courses = useMemo(() => getCourses(), [content]);

  const { refs, lessonTitles, lessonLocations } = useMemo(() => {
    const outRefs: ExerciseRef[] = [];
    const titles: Record<string, string> = {};
    const locations: Record<string, LessonLocation> = {};
    for (const course of courses) {
      for (const chapter of course.chapters) {
        for (const lesson of chapter.lessons) {
          titles[lesson.id] = lesson.title;
          locations[lesson.id] = {
            courseId: course.id,
            courseTitle: course.title,
            chapterId: chapter.id,
            chapterTitle: chapter.title,
            lessonTitle: lesson.title,
          };
        }
        for (const ex of chapter.exercises) {
          outRefs.push({
            id: ex.id,
            difficulty: ex.difficulty,
            relatedLessonId: ex.relatedLessonId,
            tags: ex.tags,
            courseId: course.id,
            chapterId: chapter.id,
          });
        }
      }
    }
    return { refs: outRefs, lessonTitles: titles, lessonLocations: locations };
  }, [courses]);

  // 目标薄弱单元（当前 mastery 下的聚合结果；无作答记录时为 null）
  const target = useMemo(() => {
    if (!kind || !targetId) return null;
    return aggregateWeakPoint(kind, targetId, refs, state.mastery, { lessonTitles, lessonLocations });
  }, [kind, targetId, refs, state.mastery, lessonTitles, lessonLocations]);

  // 实时队列：首次判题前随 mastery 变化；判题后使用冻结快照
  const liveQueue = useMemo(() => {
    if (!kind || !targetId) return [];
    const weak = kind === 'lesson' ? { kind, lessonId: targetId } : { kind, tag: targetId };
    return buildReinforcementQueue(weak, refs, state.mastery, {
      limit: REINFORCEMENT_DEFAULT_LIMIT,
      courseId: courseParam || undefined,
    });
  }, [kind, targetId, refs, state.mastery, courseParam]);

  const [frozen, setFrozen] = useState<string[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  const [roundResults, setRoundResults] = useState<Record<string, boolean>>({});

  // 切换目标 / 课程时重置本轮状态
  useEffect(() => {
    setFrozen(null);
    setIdx(0);
    setCompleted({});
    setAnswered({});
    setRoundResults({});
  }, [kind, targetId, courseParam]);

  const baseQueue = frozen ?? liveQueue;
  const pending = baseQueue.filter((qid) => !completed[qid]);
  const safeIdx = Math.min(idx, Math.max(pending.length - 1, 0));
  const currentId = pending[safeIdx];
  const current = currentId ? getLoadedExercise(currentId) : undefined;
  const started = frozen !== null || Object.keys(completed).length > 0;

  // 懒加载队列涉及的课程（目录里可查到每题所属课程）
  const courseIdsKey = useMemo(() => {
    const ids = new Set<string>();
    for (const qid of baseQueue) {
      const meta = findExerciseSync(qid);
      if (meta) ids.add(meta.course.id);
    }
    return Array.from(ids).sort().join(',');
  }, [baseQueue]);

  useEffect(() => {
    if (!courseIdsKey) return;
    void ensureCoursesLoaded(courseIdsKey.split(','));
  }, [courseIdsKey, content]);

  // 头部信息（来自目录，不依赖队列是否已冻结）
  const header = useMemo(() => {
    if (!kind || !targetId) return null;
    if (kind === 'lesson') {
      const found = findLessonSync(targetId);
      const loc = lessonLocations[targetId];
      return {
        title: found?.lesson.title ?? loc?.lessonTitle ?? target?.title ?? targetId,
        courseId: loc?.courseId ?? found?.course.id,
        courseTitle: loc?.courseTitle ?? found?.course.title,
        courseIcon: found?.course.icon,
        courseColor: found?.course.color,
        chapterTitle: loc?.chapterTitle ?? found?.chapter.title,
        chip: '小节强化',
        reviewHref: loc?.courseId && loc?.chapterId
          ? `/course/${loc.courseId}/chapter/${loc.chapterId}?lesson=${encodeURIComponent(targetId)}`
          : null,
      };
    }
    const firstId = baseQueue[0];
    const fe = firstId ? findExerciseSync(firstId) : undefined;
    return {
      title: `标签「${targetId}」`,
      courseId: fe?.course.id,
      courseTitle: fe?.course.title,
      courseIcon: fe?.course.icon,
      courseColor: fe?.course.color,
      chapterTitle: fe?.chapter.title,
      chip: '标签强化',
      reviewHref: fe ? `/course/${fe.course.id}/chapter/${fe.chapter.id}` : null,
    };
  }, [kind, targetId, lessonLocations, target, baseQueue]);

  const onJudged = (result: JudgeResult, answer: unknown, durationMs: number) => {
    if (!current || !currentId) return;
    // 首次判题冻结队列快照：答对后 mastery 变化可能让队列收缩，本轮仍按原队列走完
    setFrozen((prev) => prev ?? liveQueue);
    setAnswered((prev) => ({ ...prev, [currentId]: true }));
    setRoundResults((prev) => ({ ...prev, [currentId]: result.correct }));
    recordAttempt({
      exercise: current.exercise,
      courseId: current.course.id,
      chapterId: current.chapter.id,
      correct: result.correct,
      score: result.score,
      durationMs,
      answer,
    });
  };

  const finishCurrent = () => {
    if (!currentId) return;
    setFrozen((prev) => prev ?? liveQueue);
    setCompleted((prev) => ({ ...prev, [currentId]: true }));
    setIdx(() => {
      const remaining = pending.length - 1;
      return remaining <= 0 ? 0 : Math.min(safeIdx, remaining - 1);
    });
  };

  const goNext = () => {
    if (!currentId) return;
    if (answered[currentId]) finishCurrent();
    else setIdx((v) => Math.min(v + 1, Math.max(pending.length - 1, 0)));
  };

  const restart = () => {
    setFrozen(null);
    setIdx(0);
    setCompleted({});
    setAnswered({});
    setRoundResults({});
  };

  const totalCount = baseQueue.length;
  const correctCount = baseQueue.filter((qid) => roundResults[qid]).length;
  const roundPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  /* ─────────── 无参数 / 无题目 ─────────── */
  if (!kind || !targetId) {
    return (
      <div className="weak-page">
        <div className="panel panel-pad weak-empty">
          <div className="weak-empty-icon" aria-hidden="true">
            🎯
          </div>
          <h2 className="weak-empty-title">缺少强化练目标</h2>
          <p className="muted">请从薄弱点诊断页选择一个知识点，或在答错后点击「强化这个知识点」。</p>
          <div className="weak-empty-actions">
            <Link to="/weak-points" className="btn btn-primary">
              前往薄弱点诊断
            </Link>
            <Link to="/" className="btn">
              返回首页
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ─────────── 完成页 ─────────── */
  if (started && pending.length === 0) {
    return (
      <div className="weak-page weak-practice-page">
        <div className="weak-practice-head">
          <Link to="/weak-points" className="btn btn-sm btn-ghost">
            ← 薄弱点诊断
          </Link>
          <h1 className="practice-title weak-practice-title">{header?.title ?? targetId}</h1>
          <span className="badge badge-blue">{header?.chip ?? '强化练'}</span>
        </div>
        <div className="panel panel-pad weak-empty weak-done" aria-live="polite">
          <div className="weak-empty-icon" aria-hidden="true">
            🎉
          </div>
          <h2 className="weak-empty-title">本轮强化完成！</h2>
          <p className="weak-done-stats">
            共 <strong>{totalCount}</strong> 题 · 答对 <strong>{correctCount}</strong> 题 · 正确率{' '}
            <strong>{roundPct}%</strong>
          </p>
          <p className="muted">
            {roundPct >= 80
              ? '掌握得不错！连续答对 2 次即视为已掌握，已掌握的题不会再进入强化队列。'
              : '连续答对 2 次即视为已掌握；错题会保留在薄弱点中，可随时再来一轮。'}
          </p>
          <div className="weak-empty-actions">
            <Link to="/weak-points" className="btn btn-primary">
              回到薄弱点
            </Link>
            <button type="button" className="btn" onClick={restart}>
              ↺ 再来一轮
            </button>
            {header?.reviewHref && (
              <Link to={header.reviewHref} className="btn">
                温习小节 →
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ─────────── 空队列 ─────────── */
  if (!started && liveQueue.length === 0) {
    return (
      <div className="weak-page weak-practice-page">
        <div className="weak-practice-head">
          <Link to="/weak-points" className="btn btn-sm btn-ghost">
            ← 薄弱点诊断
          </Link>
          <h1 className="practice-title weak-practice-title">{header?.title ?? targetId}</h1>
          <span className="badge badge-blue">{header?.chip ?? '强化练'}</span>
        </div>
        <div className="panel panel-pad weak-empty">
          <div className="weak-empty-icon" aria-hidden="true">
            ✅
          </div>
          <h2 className="weak-empty-title">这个知识点当前没有需要强化的题</h2>
          <p className="muted">
            {content.status === 'loading'
              ? '正在加载目录…'
              : '相关题目都已连续答对 2 次（已掌握），或者还没有作答记录。'}
          </p>
          <div className="weak-empty-actions">
            <Link to="/weak-points" className="btn btn-primary">
              回到薄弱点
            </Link>
            <Link to="/" className="btn">
              去学习新内容
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ─────────── 强化练主体 ─────────── */
  return (
    <div className="weak-page weak-practice-page">
      <div className="weak-practice-head">
        <Link to="/weak-points" className="btn btn-sm btn-ghost">
          ← 薄弱点诊断
        </Link>
        <h1 className="practice-title weak-practice-title">{header?.title ?? targetId}</h1>
        <span className="badge badge-blue">{header?.chip ?? '强化练'}</span>
        {target && target.unresolved > 0 && <span className="badge badge-red">{target.unresolved} 题未解决</span>}
        <div className="spacer" />
        {header?.reviewHref && (
          <Link to={header.reviewHref} className="btn btn-sm">
            温习小节 →
          </Link>
        )}
      </div>
      <p className="section-desc weak-desc">
        队列按「未解决错题 → 同知识点未掌握题 → 相关标签题」排序；首次作答后队列固定，本轮内不会跳动。
      </p>

      <div className="practice-layout">
        <div className="practice-side">
          <div className="panel panel-pad" style={{ padding: 14 }}>
            <div className="out-value-label" style={{ marginBottom: 8 }}>
              强化练队列（剩余 {pending.length} / {totalCount} 题）
            </div>
            <div className="exercise-nav weak-queue-nav">
              {baseQueue.map((qid) => {
                const pendingIndex = pending.indexOf(qid);
                const isDone = Boolean(completed[qid]);
                const isActive = !isDone && pendingIndex === safeIdx;
                return (
                  <button
                    key={qid}
                    type="button"
                    className={`exercise-dot weak-queue-dot${isActive ? ' active' : ''}${isDone ? ' is-done' : ''}`}
                    onClick={() => {
                      if (isDone) return;
                      setIdx(Math.max(pendingIndex, 0));
                    }}
                    disabled={isDone}
                    title={isDone ? '本轮已完成' : `第 ${pendingIndex + 1} 题`}
                    style={{ width: 32, height: 32, fontSize: 11 }}
                  >
                    {isDone ? (roundResults[qid] ? '✓' : '↺') : pendingIndex + 1}
                  </button>
                );
              })}
            </div>
            <div className="weak-queue-legend muted">
              ✓ 本轮答对 · ↺ 本轮答错（错题会重新回到薄弱点）
            </div>
          </div>
          {target && (
            <div className="panel panel-pad weak-side-stats" style={{ padding: 14 }}>
              <div className="out-value-label">这个知识点</div>
              <div className="weak-side-row">
                <span>历史作答</span>
                <strong>{target.attempts} 次</strong>
              </div>
              <div className="weak-side-row">
                <span>历史答错</span>
                <strong className="weak-wrong-num">{target.wrong} 次</strong>
              </div>
              <div className="weak-side-row">
                <span>正确率</span>
                <strong>{Math.round(target.accuracy * 100)}%</strong>
              </div>
              <div className="weak-side-row">
                <span>未解决</span>
                <strong>{target.unresolved} 题</strong>
              </div>
            </div>
          )}
        </div>

        <div className="panel practice-main">
          {current ? (
            <>
              <div className="row" style={{ marginBottom: 10 }}>
                <span className="muted weak-practice-crumb" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {header?.courseId && (
                    <CourseIcon
                      icon={header.courseIcon ?? '📘'}
                      courseId={header.courseId}
                      color={header.courseColor ?? '#2f6bff'}
                      size={15}
                    />
                  )}
                  <span>
                    {[header?.courseTitle, header?.chapterTitle].filter(Boolean).join(' / ')}
                  </span>
                </span>
                <div className="spacer" />
                <span className="badge badge-orange">
                  第 {safeIdx + 1} / {pending.length} 题
                </span>
              </div>
              <ExerciseRunner
                key={currentId}
                exercise={current.exercise}
                index={safeIdx}
                total={pending.length}
                onJudged={onJudged}
                onNext={goNext}
                onPrev={() => setIdx((v) => Math.max(v - 1, 0))}
                onFinish={finishCurrent}
                finishLabel="完成本轮"
                isLast={safeIdx >= pending.length - 1}
              />
            </>
          ) : (
            <div className="loading-block weak-loading" role="status">
              正在加载强化练题目…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
