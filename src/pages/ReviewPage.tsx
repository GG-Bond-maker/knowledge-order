/**
 * 错题本与收藏：跨课程复习。
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ensureCoursesLoaded, findExerciseSync, getLoadedExercise, useContent } from '../store/contentStore';
import { ExerciseRunner } from '../components/ExerciseRunner';
import { CourseIcon } from '../components/CourseIcon';
import { recordAttempt, toggleBookmark, useStudyState } from '../store/studyState';
import type { ExerciseMastery, JudgeResult } from '../types';

type Tab = 'wrong' | 'bookmarked';

export function ReviewPage() {
  const state = useStudyState();
  // 订阅内容层：完整课程按需加载完成后触发重渲染
  const content = useContent();
  const [tab, setTab] = useState<Tab>('wrong');
  const [activeId, setActiveId] = useState<string | null>(null);
  /** 作答反馈期间快照当前题与列表顺序，直到用户显式切换下一题/上一题 */
  const [snapshot, setSnapshot] = useState<{
    itemId: string;
    ids: string[];
    idx: number;
    mastery: ExerciseMastery;
  } | null>(null);

  // 错题本 / 收藏涉及的所有课程：按需批量加载完整课程（题干、选项、测试）
  useEffect(() => {
    const ids: string[] = [];
    for (const m of Object.values(state.mastery)) {
      const meta = findExerciseSync(m.exerciseId);
      if (meta) ids.push(meta.course.id);
      else if (m.courseId) ids.push(m.courseId);
    }
    if (ids.length) void ensureCoursesLoaded(ids);
  }, [state.mastery]);

  const rawItems = useMemo(
    () =>
      Object.values(state.mastery).filter((m) =>
        tab === 'wrong' ? m.everWrong && !m.lastCorrect : m.bookmarked,
      ),
    [state.mastery, tab],
  );

  const list = useMemo(() => {
    return rawItems
      .map((m) => ({ m, found: getLoadedExercise(m.exerciseId) }))
      .filter(
        (x): x is { m: ExerciseMastery; found: NonNullable<ReturnType<typeof getLoadedExercise>> } =>
          Boolean(x.found),
      )
      .sort((a, b) => b.m.lastAttemptAt - a.m.lastAttemptAt);
    // content 作为依赖：完整课程加载完成后重新计算
  }, [rawItems, content]);

  const loadingItems =
    list.length === 0 &&
    rawItems.some((m) => Boolean(findExerciseSync(m.exerciseId)) && !getLoadedExercise(m.exerciseId));

  const liveActive = list.find((x) => x.m.exerciseId === activeId) ?? list[0];
  const snapFound = snapshot ? getLoadedExercise(snapshot.itemId) : undefined;
  const snapMastery = snapshot ? state.mastery[snapshot.itemId] : undefined;
  const active =
    snapshot && snapFound
      ? { m: snapMastery ?? snapshot.mastery, found: snapFound }
      : liveActive;
  const activeIdx = snapshot ? snapshot.idx : active ? Math.max(0, list.indexOf(active)) : 0;
  const activeTotal = snapshot ? snapshot.ids.length : list.length;

  const onJudged = (result: JudgeResult, answer: unknown, durationMs: number) => {
    if (!active) return;
    if (!snapshot) {
      setSnapshot({
        itemId: active.m.exerciseId,
        ids: list.map((x) => x.m.exerciseId),
        idx: Math.max(0, list.indexOf(active)),
        mastery: active.m,
      });
    }
    recordAttempt({
      exercise: active.found!.exercise,
      courseId: active.found!.course.id,
      chapterId: active.found!.chapter.id,
      correct: result.correct,
      score: result.score,
      durationMs,
      answer,
    });
  };

  const switchTo = (id: string | null) => {
    setSnapshot(null);
    setActiveId(id);
  };

  const moveBy = (dir: 1 | -1) => {
    if (snapshot) {
      const targetId = snapshot.ids[snapshot.idx + dir];
      const target = targetId ? list.find((x) => x.m.exerciseId === targetId) : undefined;
      setSnapshot(null);
      if (target) {
        setActiveId(target.m.exerciseId);
        return;
      }
      if (!list.length) {
        setActiveId(null);
        return;
      }
      const currentPos = list.findIndex((x) => x.m.exerciseId === snapshot.itemId);
      const fallbackPos =
        currentPos >= 0
          ? currentPos + dir
          : snapshot.idx + (dir > 0 ? 0 : -1);
      setActiveId(list[Math.min(Math.max(fallbackPos, 0), list.length - 1)].m.exerciseId);
      return;
    }
    if (!liveActive || !list.length) return;
    const pos = Math.max(0, list.indexOf(liveActive));
    const next = list[Math.min(Math.max(pos + dir, 0), list.length - 1)];
    setActiveId(next.m.exerciseId);
  };

  return (
    <div>
      <h1 className="practice-title">错题本与收藏</h1>
      <p className="section-desc">
        错题本收录"曾答错且尚未答对"的题；答对后会从错题本移出，但历史记录仍保留。收藏的题目可随时回看。
      </p>

      <div className="filter-tabs" style={{ marginBottom: 16 }}>
        <button
          className={`filter-tab ${tab === 'wrong' ? 'active' : ''}`}
          onClick={() => {
            setTab('wrong');
            switchTo(null);
          }}
        >
          错题本（{Object.values(state.mastery).filter((m) => m.everWrong && !m.lastCorrect).length}）
        </button>
        <button
          className={`filter-tab ${tab === 'bookmarked' ? 'active' : ''}`}
          onClick={() => {
            setTab('bookmarked');
            switchTo(null);
          }}
        >
          收藏（{Object.values(state.mastery).filter((m) => m.bookmarked).length}）
        </button>
      </div>

      <div className="review-layout">
        <div className="panel review-list">
          {list.length === 0 && (
            <div className="loading-block">
              {loadingItems
                ? '正在加载题目…'
                : tab === 'wrong'
                  ? '🎉 没有待复习的错题，继续保持！'
                  : '还没有收藏题目，做题时点"☆ 收藏本题"即可加入。'}
            </div>
          )}
          {list.map(({ m, found }) => (
            <button
              key={m.exerciseId}
              className={`review-item ${active?.m.exerciseId === m.exerciseId ? 'active' : ''}`}
              onClick={() => switchTo(m.exerciseId)}
            >
              <div className="row" style={{ gap: 6 }}>
                <span className="badge">
                  <CourseIcon icon={found!.course.icon} courseId={found!.course.id} color={found!.course.color} size={14} />
                </span>
                <span className="review-course">{found!.chapter.title}</span>
              </div>
              <div className="review-q">{found!.exercise.question.replace(/[#*`>]/g, '').slice(0, 70)}…</div>
              <div className="muted" style={{ fontSize: 11.5 }}>
                答对 {m.correctCount}/{m.attemptCount}
                {m.lastAttemptAt ? ` · ${new Date(m.lastAttemptAt).toLocaleDateString('zh-CN')}` : ''}
              </div>
            </button>
          ))}
        </div>

        <div className="panel practice-main">
          {active ? (
            <>
              <div className="row" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                <Link to={`/course/${active.found!.course.id}/chapter/${active.found!.chapter.id}`} className="muted">
                  {active.found!.course.title} / {active.found!.chapter.title}
                </Link>
                <div className="spacer" />
                <Link className="btn btn-sm" to={`/practice/${active.found!.course.id}/${active.found!.chapter.id}`}>
                  去原章节练习
                </Link>
                <button
                  className={`btn btn-sm ${active.m.bookmarked ? 'btn-success' : ''}`}
                  onClick={() =>
                    toggleBookmark(active.m.exerciseId, active.found!.course.id, active.found!.chapter.id)
                  }
                >
                  {active.m.bookmarked ? '★ 取消收藏' : '☆ 收藏'}
                </button>
              </div>
              <ExerciseRunner
                key={active.m.exerciseId}
                exercise={active.found!.exercise}
                index={activeIdx}
                total={activeTotal}
                onJudged={onJudged}
                onNext={() => moveBy(1)}
                onPrev={() => moveBy(-1)}
                isLast={activeIdx >= activeTotal - 1}
              />
            </>
          ) : (
            <div className="loading-block">选择左侧的题目开始复习</div>
          )}
        </div>
      </div>
    </div>
  );
}
