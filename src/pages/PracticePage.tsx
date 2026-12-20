/**
 * 练习页：习题导航 + 作答 + 进度保存。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useCourse } from '../store/contentStore';
import { ExerciseRunner } from '../components/ExerciseRunner';
import { TYPE_META } from '../components/exerciseMeta';
import { PageLoading } from '../components/PageLoading';
import { NotePanel } from '../components/NotePanel';
import { recordAttempt, toggleBookmark, useStudyState } from '../store/studyState';
import type { Exercise, JudgeResult } from '../types';
import { chapterDifficulty, orderByTier, tierOf, TIERS, type TierKey } from '../content/difficulty';
import { NotFoundPage } from './NotFoundPage';

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'todo', label: '未完成' },
  { key: 'wrong', label: '错题' },
  { key: 'bookmark', label: '收藏' },
] as const;

export function PracticePage() {
  const { courseId, chapterId } = useParams();
  const [searchParams] = useSearchParams();
  const exerciseParam = searchParams.get('exercise');
  const { course, loading } = useCourse(courseId);
  const chapter = course && chapterId ? course.chapters.find((c) => c.id === chapterId) : undefined;
  const state = useStudyState();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  /** 难度档位：all = 不过滤；其余三档按难度筛选 */
  const [tier, setTier] = useState<'all' | TierKey>('all');
  /** 难度递进模式：按 基础 → 进阶 → 挑战 顺序出题 */
  const [ladder, setLadder] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [sessionResult, setSessionResult] = useState<Record<string, JudgeResult>>({});
  const [startTime, setStartTime] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  /** 作答反馈期间冻结可见题目列表，避免 mastery 更新导致当前题/解析瞬间消失 */
  const [frozenList, setFrozenList] = useState<Exercise[] | null>(null);

  const profile = useMemo(() => (chapter ? chapterDifficulty(chapter) : null), [chapter]);

  const visible = useMemo(() => {
    if (!chapter) return [];
    let list = chapter.exercises.filter((e) => {
      const m = state.mastery[e.id];
      if (filter === 'todo') return !m?.lastCorrect;
      if (filter === 'wrong') return Boolean(m?.everWrong && !m.lastCorrect);
      if (filter === 'bookmark') return Boolean(m?.bookmarked);
      return true;
    });
    if (tier !== 'all') list = list.filter((e) => tierOf(e) === tier);
    if (ladder) list = orderByTier(list);
    return list;
  }, [chapter, filter, tier, ladder, state.mastery]);

  // 切换课程/章节（或从搜索深链 ?exercise= 进入）时重置整轮练习状态
  useEffect(() => {
    setFilter('all');
    setTier('all');
    setLadder(false);
    const targetIdx = exerciseParam
      ? (chapter?.exercises.findIndex((e) => e.id === exerciseParam) ?? -1)
      : -1;
    setCursor(targetIdx >= 0 ? targetIdx : 0);
    setSessionResult({});
    setFrozenList(null);
    setFinished(false);
    setStartTime(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, chapterId, exerciseParam, chapter?.id]);

  const prevFiltersRef = useRef({ filter, tier, ladder });
  useEffect(() => {
    // 仅在筛选/难度档位真正变化时回到第一题（首次挂载不重置，避免覆盖 ?exercise= 深链定位）
    const prev = prevFiltersRef.current;
    prevFiltersRef.current = { filter, tier, ladder };
    if (prev.filter === filter && prev.tier === tier && prev.ladder === ladder) return;
    setCursor(0);
    setFrozenList(null);
  }, [filter, tier, ladder]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [cursor]);

  const shown = frozenList ?? visible;
  const safeCursor = Math.min(cursor, Math.max(shown.length - 1, 0));
  const current = shown[safeCursor];

  const onJudged = useCallback(
    (result: JudgeResult, answer: unknown, durationMs: number) => {
      if (!chapter || !course || !current) return;
      setFrozenList((prev) => prev ?? visible);
      recordAttempt({
        exercise: current,
        courseId: course.id,
        chapterId: chapter.id,
        correct: result.correct,
        score: result.score,
        durationMs,
        answer,
      });
      setSessionResult((prev) => ({ ...prev, [current.id]: result }));
    },
    [chapter, course, current, visible],
  );

  /** 显式切换题目时解除冻结，并按最新 mastery 刷新列表与游标 */
  const selectExercise = (id: string, fallbackIdx: number) => {
    setFrozenList(null);
    const idx = visible.findIndex((e) => e.id === id);
    if (idx >= 0) setCursor(idx);
    else setCursor(Math.min(fallbackIdx, Math.max(visible.length - 1, 0)));
  };

  const moveExercise = (dir: 1 | -1) => {
    const base = frozenList ?? visible;
    const baseIdx = Math.min(cursor, Math.max(base.length - 1, 0));
    const targetId = base[baseIdx + dir]?.id;
    setFrozenList(null);
    if (!visible.length) {
      setCursor(0);
      return;
    }
    if (targetId) {
      const idx = visible.findIndex((e) => e.id === targetId);
      if (idx >= 0) {
        setCursor(idx);
        return;
      }
    }
    const currentId = base[baseIdx]?.id;
    const latestCurrent = currentId ? visible.findIndex((e) => e.id === currentId) : -1;
    const nextCursor = latestCurrent >= 0 ? latestCurrent + dir : baseIdx + (dir > 0 ? 0 : -1);
    setCursor(Math.min(Math.max(nextCursor, 0), visible.length - 1));
  };

  if (loading) return <PageLoading label="正在加载练习内容…" />;
  if (!course || !chapter) return <NotFoundPage />;

  const solved = chapter.exercises.filter((e) => state.mastery[e.id]?.lastCorrect).length;
  const rate = chapter.exercises.length ? solved / chapter.exercises.length : 0;
  const correctCount = Object.values(sessionResult).filter((r) => r.correct).length;
  const wrongCount = Object.values(sessionResult).filter((r) => !r.correct).length;
  const allDone = solved === chapter.exercises.length;

  if (finished) {
    const minutes = Math.max(1, Math.round((Date.now() - startTime) / 60000));
    return (
      <div className="panel panel-pad" style={{ maxWidth: 720, margin: '40px auto', textAlign: 'center' }}>
        <div style={{ fontSize: 48 }}>{allDone ? '🎉' : '📋'}</div>
        <h2 style={{ margin: '10px 0' }}>{allDone ? '本章全部掌握！' : '本次练习结束'}</h2>
        <div className="result-grid">
          <div>
            <div className="stat-value">{sessionResult ? Object.keys(sessionResult).length : 0}</div>
            <div className="stat-label">本次作答</div>
          </div>
          <div>
            <div className="stat-value" style={{ color: 'var(--success)' }}>
              {correctCount}
            </div>
            <div className="stat-label">答对</div>
          </div>
          <div>
            <div className="stat-value" style={{ color: 'var(--danger)' }}>
              {wrongCount}
            </div>
            <div className="stat-label">答错</div>
          </div>
          <div>
            <div className="stat-value">{solved}</div>
            <div className="stat-label">本章已答对 / {chapter.exercises.length}</div>
          </div>
          <div>
            <div className="stat-value">{minutes}</div>
            <div className="stat-label">用时（分钟）</div>
          </div>
        </div>
        <div className="row" style={{ justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setFinished(false)}>
            ← 继续练习
          </button>
          <Link className="btn" to={`/review`}>
            查看错题本
          </Link>
          <Link className="btn btn-primary" to={`/course/${course.id}`}>
            返回课程
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="practice-head">
        <div>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <Link to={`/course/${course.id}`} className="muted" style={{ fontSize: 12 }}>
              ← {course.title}
            </Link>
            <Link to={`/course/${course.id}/chapter/${chapterId}`} className="muted" style={{ fontSize: 12 }}>
              ← 返回本章知识点
            </Link>
          </div>
          <h1 className="practice-title">
            练习：{chapter.title}
          </h1>
        </div>
        <div className="row">
          <span className="badge badge-blue">
            已答对 {solved}/{chapter.exercises.length}
          </span>
          <span className="badge">
            本次正确 {correctCount} · 错误 {wrongCount}
          </span>
          <button className="btn btn-sm" onClick={() => setFinished(true)}>
            结束本次练习
          </button>
        </div>
      </div>

      <div className="progress-outer" style={{ marginBottom: 16 }}>
        <div className="progress-inner" style={{ width: `${rate * 100}%`, background: 'var(--primary)' }} />
      </div>

      {/* 章节难度画像 + 分层出题 */}
      {profile && (
        <div className="diff-panel">
          <div className="diff-head">
            <div className="diff-badge" style={{ background: `${profile.levelColor}16`, color: profile.levelColor, borderColor: `${profile.levelColor}44` }}>
              <span className="diff-badge-label">本章难度</span>
              <span className="diff-badge-level">{profile.level}</span>
              <span className="diff-badge-score">{profile.score} / 5</span>
            </div>
            <div className="diff-meta">
              <span>
                共 <b>{profile.total}</b> 题 · 建议完成 <b>{profile.recommended}</b> 题
              </span>
              <span className="muted">
                基础 {profile.counts.basic} · 进阶 {profile.counts.advanced} · 挑战 {profile.counts.challenge}
              </span>
            </div>
            <div className="spacer" />
            <button
              className={`btn btn-sm ${ladder ? 'btn-primary' : ''}`}
              onClick={() => setLadder((v) => !v)}
              title="按 基础 → 进阶 → 挑战 的顺序递进出题"
            >
              {ladder ? '✓ 难度递进中' : '📈 难度递进模式'}
            </button>
          </div>

          <div className="tier-tabs">
            <button
              className={`tier-tab ${tier === 'all' ? 'active' : ''}`}
              onClick={() => setTier('all')}
              style={{ ['--tier-color' as string]: '#64748b' }}
            >
              <span className="tier-tab-title">全部难度</span>
              <span className="tier-tab-count">{profile.total} 题</span>
            </button>
            {TIERS.map((t) => {
              const n = profile.counts[t.key];
              const done = chapter.exercises.filter((e) => tierOf(e) === t.key && state.mastery[e.id]?.lastCorrect).length;
              return (
                <button
                  key={t.key}
                  className={`tier-tab ${tier === t.key ? 'active' : ''}`}
                  onClick={() => setTier(t.key)}
                  style={{ ['--tier-color' as string]: t.color }}
                  title={t.desc}
                  disabled={n === 0}
                >
                  <span className="tier-tab-title">{t.label}</span>
                  <span className="tier-tab-count">
                    {done}/{n} 题
                  </span>
                  <span className="tier-tab-bar">
                    <i style={{ width: `${n ? (done / n) * 100 : 0}%`, background: t.color }} />
                  </span>
                </button>
              );
            })}
          </div>
          {tier !== 'all' && (
            <div className="diff-tip">{TIERS.find((t) => t.key === tier)?.desc}</div>
          )}
        </div>
      )}

      <div className="practice-layout">
        <div className="practice-side">
          <div className="filter-tabs">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`filter-tab ${filter === f.key ? 'active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="exercise-nav">
            {shown.map((e, i) => {
              const m = state.mastery[e.id];
              let cls = 'exercise-dot';
              if (m?.lastCorrect) cls += ' solved';
              else if (m?.everWrong) cls += ' wrong';
              if (e.id === current?.id) cls += ' active';
              return (
                <button
                  key={e.id}
                  className={cls}
                  onClick={() => selectExercise(e.id, i)}
                  title={`${TYPE_META[e.type].label} · 难度 ${e.difficulty}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>

          {shown.length === 0 && <div className="muted" style={{ padding: 12 }}>该分类下没有题目 🎉</div>}

          <div className="side-note">
            <div className="out-value-label">图例</div>
            <div className="legend-row">
              <span className="exercise-dot solved" style={{ width: 22, height: 22, fontSize: 10 }}>
                ✓
              </span>
              已答对
            </div>
            <div className="legend-row">
              <span className="exercise-dot wrong" style={{ width: 22, height: 22, fontSize: 10 }}>
                !
              </span>
              待复习
            </div>
            <div className="legend-row">
              <span className="exercise-dot" style={{ width: 22, height: 22, fontSize: 10 }} />
              未作答
            </div>
            <p className="muted" style={{ marginTop: 10, fontSize: 11.5 }}>
              连续答对 2 次视为"真正掌握"，错题会自动进入错题本。
            </p>
          </div>
        </div>

        <div className="panel practice-main">
          {current ? (
            <>
              <ExerciseRunner
                key={current.id}
                exercise={current}
                index={safeCursor}
                total={shown.length}
                onJudged={onJudged}
                onNext={() => moveExercise(1)}
                onPrev={() => moveExercise(-1)}
                isLast={safeCursor >= shown.length - 1}
              />
              <div className="practice-actions">
                <button
                  className={`btn btn-sm ${state.mastery[current.id]?.bookmarked ? 'btn-success' : ''}`}
                  onClick={() => toggleBookmark(current.id, course.id, chapter.id)}
                >
                  {state.mastery[current.id]?.bookmarked ? '★ 已收藏' : '☆ 收藏本题'}
                </button>
                {state.mastery[current.id] && (
                  <span className="muted">
                    历史作答 {state.mastery[current.id].attemptCount} 次 · 答对 {state.mastery[current.id].correctCount} 次 ·
                    连续答对 {state.mastery[current.id].consecutiveCorrect}
                    {state.mastery[current.id].nextReviewAt
                      ? ` · 下次复习 ${new Date(state.mastery[current.id].nextReviewAt!).toLocaleDateString('zh-CN')}`
                      : ''}
                  </span>
                )}
              </div>
              <div style={{ marginTop: 14 }}>
                <NotePanel
                  targetType="exercise"
                  targetId={current.id}
                  courseId={course.id}
                  chapterId={chapter.id}
                  targetTitle={`第 ${safeCursor + 1} 题`}
                />
              </div>
            </>
          ) : (
            <div className="loading-block">没有符合条件的题目</div>
          )}
        </div>
      </div>
    </div>
  );
}
