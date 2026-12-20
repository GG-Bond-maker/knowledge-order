/**
 * 薄弱点诊断页（Phase 4 B4，路由 /weak-points）
 *
 * 只读「轻目录 + studyState.mastery」：
 *  - 把目录里的题目元数据（id / 难度 / relatedLessonId / 有效 tags）摊平为 ExerciseRef；
 *  - computeWeakPoints 按小节（或有效标签）聚合错题并打分；
 *  - 每个薄弱点可「温习小节」或「一键强化练」（跳转 /weak-practice?lesson=… / ?tag=…）。
 * 本页不加载任何课程 JSON。
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCourses, useContent } from '../store/contentStore';
import { useStudyState } from '../store/studyState';
import {
  buildReinforcementQueue,
  computeWeakPoints,
  computeWrongTags,
  REINFORCEMENT_DEFAULT_LIMIT,
  type ExerciseRef,
  type LessonLocation,
  type WeakPoint,
} from '../store/weakPoints';
import './weak-points.css';

export function WeakPointsPage() {
  const content = useContent();
  const state = useStudyState();
  const courses = useMemo(() => getCourses(), [content]);

  // 把目录摊平为诊断所需的题目元数据（不加载课程正文）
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

  const points = useMemo(
    () =>
      computeWeakPoints({
        mastery: state.mastery,
        exercises: refs,
        lessonTitles,
        lessonLocations,
        limit: 500,
      }),
    [state.mastery, refs, lessonTitles, lessonLocations],
  );

  const wrongTags = useMemo(
    () => computeWrongTags({ mastery: state.mastery, exercises: refs, limit: 12 }),
    [state.mastery, refs],
  );

  const [domainId, setDomainId] = useState('all');
  const [courseId, setCourseId] = useState('all');

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  // 筛选选项：只列出当前薄弱点涉及的学科 / 课程
  const domainOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const p of points) {
      const c = p.courseId ? courseById.get(p.courseId) : undefined;
      if (c) ids.add(c.domainId ?? 'data');
    }
    return content.domains.filter((d) => ids.has(d.id));
  }, [points, courseById, content.domains]);

  const courseOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const p of points) {
      if (!p.courseId) continue;
      const c = courseById.get(p.courseId);
      if (!c) continue;
      if (domainId !== 'all' && (c.domainId ?? 'data') !== domainId) continue;
      ids.add(c.id);
    }
    return courses.filter((c) => ids.has(c.id));
  }, [points, courseById, courses, domainId]);

  const filtered = useMemo(() => {
    return points.filter((p) => {
      if (!p.courseId) return domainId === 'all' && courseId === 'all';
      if (courseId !== 'all') return p.courseId === courseId;
      if (domainId !== 'all') {
        const c = courseById.get(p.courseId);
        return Boolean(c && (c.domainId ?? 'data') === domainId);
      }
      return true;
    });
  }, [points, domainId, courseId, courseById]);

  // 每个薄弱点的强化练队列长度（与 WeakPracticePage 同一构建函数）
  const queueLengthByKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of filtered) {
      map.set(
        p.key,
        buildReinforcementQueue(p, refs, state.mastery, { limit: REINFORCEMENT_DEFAULT_LIMIT }).length,
      );
    }
    return map;
  }, [filtered, refs, state.mastery]);

  const totalWrong = useMemo(() => points.reduce((s, p) => s + p.wrong, 0), [points]);
  const totalUnresolved = useMemo(() => points.reduce((s, p) => s + p.unresolved, 0), [points]);
  const involvedExercises = useMemo(() => points.reduce((s, p) => s + p.exerciseIds.length, 0), [points]);

  const practiceHref = (p: WeakPoint) =>
    p.kind === 'lesson'
      ? `/weak-practice?lesson=${encodeURIComponent(p.lessonId ?? '')}`
      : `/weak-practice?tag=${encodeURIComponent(p.tag ?? '')}`;

  const reviewHref = (p: WeakPoint): string | null => {
    if (!p.courseId || !p.chapterId) return null;
    if (p.kind === 'lesson' && p.lessonId) {
      return `/course/${p.courseId}/chapter/${p.chapterId}?lesson=${encodeURIComponent(p.lessonId)}`;
    }
    return `/course/${p.courseId}/chapter/${p.chapterId}`;
  };

  return (
    <div className="weak-page">
      <div className="row-wrap weak-head">
        <h1 className="practice-title weak-title">🎯 薄弱点诊断</h1>
        <span className="badge badge-blue">错题聚合 · 一键强化</span>
        <div className="spacer" />
        <Link to="/review" className="btn btn-sm">
          📕 错题本
        </Link>
        <Link to="/spaced-review" className="btn btn-sm">
          ⏰ 今日复习
        </Link>
      </div>
      <p className="section-desc weak-desc">
        根据作答记录自动聚合最需要巩固的知识点：答错 ×2、未解决 ×3、正确率缺口 ×4、已掌握 −1。诊断只读取目录与学习状态，不加载课程正文。
      </p>

      <div className="weak-summary">
        <div className="weak-stat weak-stat--red">
          <div className="weak-stat-value">{points.length}</div>
          <div className="weak-stat-label">薄弱知识点</div>
        </div>
        <div className="weak-stat weak-stat--orange">
          <div className="weak-stat-value">{totalWrong}</div>
          <div className="weak-stat-label">累计错题次数</div>
        </div>
        <div className="weak-stat weak-stat--purple">
          <div className="weak-stat-value">{totalUnresolved}</div>
          <div className="weak-stat-label">待攻克（未解决）</div>
        </div>
        <div className="weak-stat weak-stat--blue">
          <div className="weak-stat-value">{involvedExercises}</div>
          <div className="weak-stat-label">参与诊断的已作答题目</div>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="panel panel-pad weak-empty">
          <div className="weak-empty-icon" aria-hidden="true">
            🧭
          </div>
          <h2 className="weak-empty-title">先做几道题，系统会自动找出你的薄弱知识点</h2>
          <p className="muted">
            答错的题会按小节（或标签）聚合成薄弱点，并给出针对性的强化练习队列。
          </p>
          <div className="weak-empty-actions">
            <Link to="/" className="btn btn-primary">
              去首页开始学习
            </Link>
            <Link to="/learning-map/ai" className="btn">
              查看 AI 主线路线
            </Link>
          </div>
        </div>
      ) : (
        <>
          {wrongTags.length > 0 && (
            <section className="panel panel-pad weak-tags" aria-label="常错标签">
              <div className="section-title">常错标签</div>
              <p className="muted weak-tags-sub">按答错次数排序（已过滤题型与章节 id 等噪声标签），点选直接开始强化练。</p>
              <div className="weak-tag-list">
                {wrongTags.map((t) => (
                  <Link
                    key={t.tag}
                    to={`/weak-practice?tag=${encodeURIComponent(t.tag)}`}
                    className="weak-tag-chip"
                    title={`答错 ${t.wrong} 次 · 未解决 ${t.unresolved} 题`}
                  >
                    <span>{t.tag}</span>
                    <span className="weak-tag-count">{t.wrong}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="weak-filters" role="search" aria-label="筛选薄弱知识点">
            <label className="weak-filter">
              <span>学科</span>
              <select
                className="weak-select"
                value={domainId}
                onChange={(e) => {
                  setDomainId(e.target.value);
                  setCourseId('all');
                }}
              >
                <option value="all">全部学科</option>
                {domainOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.icon} {d.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="weak-filter">
              <span>课程</span>
              <select className="weak-select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="all">全部课程</option>
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted weak-filter-count">
              当前显示 {filtered.length} / {points.length} 个薄弱点
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="panel panel-pad weak-empty weak-empty--small">
              <p className="muted">当前筛选条件下没有薄弱知识点，换个学科或课程看看。</p>
            </div>
          ) : (
            <ul className="weak-list" aria-label="薄弱知识点列表">
              {filtered.map((p) => {
                const review = reviewHref(p);
                const queueLen = queueLengthByKey.get(p.key) ?? 0;
                const pct = Math.round(p.accuracy * 100);
                const who = p.courseId ? courseById.get(p.courseId) : undefined;
                return (
                  <li key={p.key} className="weak-row panel" data-weak-key={p.key}>
                    <div className="weak-row-main">
                      <div className="weak-row-title-line">
                        <h2 className="weak-row-title">{p.title}</h2>
                        <span className="weak-kind-badge">{p.kind === 'lesson' ? '小节' : '标签'}</span>
                        <span
                          className={`weak-score-badge${p.unresolved > 0 ? ' is-hot' : ''}`}
                          title="薄弱分 = 答错×2 + 未解决×3 + (1−正确率)×4 − 已掌握"
                        >
                          {Math.round(p.score * 10) / 10} 分
                        </span>
                        {p.unresolved > 0 && <span className="badge badge-red">{p.unresolved} 题未解决</span>}
                        {p.mastered > 0 && <span className="badge badge-green">{p.mastered} 题已掌握</span>}
                      </div>
                      <div className="weak-row-loc">
                        {p.courseId && (
                          <>
                            <span className="weak-row-course">
                              {who?.icon} {p.courseTitle ?? who?.title ?? p.courseId}
                            </span>
                            {p.chapterTitle && <span className="weak-row-sep">·</span>}
                          </>
                        )}
                        {p.chapterTitle && <span>{p.chapterTitle}</span>}
                      </div>
                      <div className="weak-row-stats">
                        <span>
                          作答 <strong>{p.attempts}</strong> 次
                        </span>
                        <span>
                          答错 <strong className="weak-wrong-num">{p.wrong}</strong> 次
                        </span>
                        <span>
                          正确率 <strong>{pct}%</strong>
                        </span>
                        <div
                          className="weak-accuracy-bar"
                          role="progressbar"
                          aria-label={`${p.title} 正确率`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={pct}
                        >
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                    <div className="weak-row-actions">
                      {review && (
                        <Link to={review} className="btn btn-sm weak-review-btn">
                          温习小节 →
                        </Link>
                      )}
                      <Link to={practiceHref(p)} className="btn btn-primary btn-sm weak-practice-btn">
                        一键强化练（{queueLen}）
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
