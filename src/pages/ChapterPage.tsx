/**
 * 章节学习页：支持整章在一个界面平铺连读（默认）或单节聚焦阅读。
 *
 * - 小节级深链：?lesson=<lessonId> 定位小节并同步 URL（replace），支持分享与前进/后退；
 * - 阅读位置：节流写入 localStorage（readingPosition.ts），命中同一小节时恢复滚动比例；
 * - 阅读进度条（顶栏下方）、回到顶部按钮、Alt+←/→ 切换小节、Alt+↑ 回到顶部；
 * - 滚动监听（ScrollSpy）使用 getBoundingClientRect + rAF 节流，显式点击滚动期间短暂锁定。
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Markdown } from '../components/Markdown';
import { DemoBox, TipBox } from '../components/LessonView';
import { NotePanel } from '../components/NotePanel';
import { PageLoading } from '../components/PageLoading';
import { useCourse } from '../store/contentStore';
import { chapterMasteryStatus, chapterProgress, markLessonRead, markChapterLessonsRead, useStudyState } from '../store/studyState';
import { isDraftCourse, setShowDrafts, useShowDrafts } from '../utils/draftMode';
import { getReadingPosition, saveReadingPosition } from '../utils/readingPosition';
import { NotFoundPage } from './NotFoundPage';
import '../styles/curriculum-blueprint.css';

const ProjectCard = lazy(() =>
  import('../components/ProjectCard').then((m) => ({ default: m.ProjectCard })),
);

function getTopbarOffset(): number {
  const topbar = document.querySelector<HTMLElement>('.topbar');
  const height = topbar ? topbar.getBoundingClientRect().height : 60;
  return height + 16;
}

function scrollToLessonEl(id: string, behavior: ScrollBehavior = 'smooth'): void {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - getTopbarOffset();
  window.scrollTo({ top: Math.max(0, top), behavior });
}

export function ChapterPage() {
  const { courseId, chapterId } = useParams();
  const { course, loading } = useCourse(courseId);
  const showDrafts = useShowDrafts();
  const chapter = course && chapterId ? course.chapters.find((c) => c.id === chapterId) : undefined;
  const state = useStudyState();
  const [searchParams, setSearchParams] = useSearchParams();
  const lessonParam = searchParams.get('lesson');

  const [activeId, setActiveId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [showBackTop, setShowBackTop] = useState(false);

  const activeIdRef = useRef<string | null>(null);
  const lessonParamRef = useRef<string | null>(lessonParam);
  lessonParamRef.current = lessonParam;
  const internalParamRef = useRef<string | null>(null);
  const lastChapterRef = useRef<string | null>(null);
  const lockUntilRef = useRef(0);
  const idleTimerRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const ratioRef = useRef(0);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // 默认阅读模式：'all'（整章平铺连读在一个界面），支持切换为 'single'（单节聚焦）
  const [mode, setMode] = useState<'all' | 'single'>(() => {
    const saved = localStorage.getItem('chapter_view_mode');
    return saved === 'single' ? 'single' : 'all';
  });

  const syncUrl = useCallback(
    (lessonId: string) => {
      setSearchParams(
        (prev) => {
          if (prev.get('lesson') === lessonId) return prev;
          const next = new URLSearchParams(prev);
          next.set('lesson', lessonId);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleModeChange = (newMode: 'all' | 'single') => {
    setMode(newMode);
    localStorage.setItem('chapter_view_mode', newMode);
    if (newMode === 'single') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      const target = activeIdRef.current ?? chapter?.lessons[0]?.id;
      lockUntilRef.current = Date.now() + 6000;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (target) scrollToLessonEl(target, 'auto');
        }),
      );
    }
  };

  const goLesson = (
    lessonId: string,
    opts: { scroll?: boolean; behavior?: ScrollBehavior } = {},
  ) => {
    const { scroll = true, behavior = 'smooth' } = opts;
    activeIdRef.current = lessonId;
    setActiveId(lessonId);
    if (lessonParamRef.current !== lessonId) {
      internalParamRef.current = lessonId;
      syncUrl(lessonId);
    }
    if (scroll) {
      // 显式滚动期间锁定 ScrollSpy；滚动停止后由 idle 定时器解锁（见滚动 effect）
      lockUntilRef.current = Date.now() + 6000;
      if (mode === 'all') {
        scrollToLessonEl(lessonId, behavior);
      } else {
        // 单节模式切换内容后直接回到顶部（无长距离滚动动画）
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  };
  const goLessonRef = useRef(goLesson);
  goLessonRef.current = goLesson;

  // 深链初始化：?lesson= 合法则选中，否则第一节；命中阅读位置时恢复滚动比例
  useEffect(() => {
    if (!chapter || !chapter.lessons.length) return;
    const ids = chapter.lessons.map((l) => l.id);
    const valid = lessonParam && ids.includes(lessonParam) ? lessonParam : null;
    const desired = valid ?? ids[0];

    if (lastChapterRef.current !== chapter.id) {
      lastChapterRef.current = chapter.id;
      internalParamRef.current = null;
    }

    // 内部（点击 / ScrollSpy）同步 URL 触发的参数变化：只同步 active，不重复滚动
    if (lessonParam && internalParamRef.current === lessonParam) {
      internalParamRef.current = null;
      activeIdRef.current = desired;
      setActiveId(desired);
      return;
    }

    activeIdRef.current = desired;
    setActiveId(desired);

    if (lessonParam !== desired) {
      internalParamRef.current = desired;
      syncUrl(desired);
    }

    const stored = courseId ? getReadingPosition(courseId) : undefined;
    const canRestore = Boolean(
      valid &&
        stored &&
        stored.chapterId === chapter.id &&
        stored.lessonId === valid &&
        stored.scrollRatio > 0.02,
    );
    if (canRestore && stored) {
      const ratio = stored.scrollRatio;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          window.scrollTo({ top: Math.max(0, ratio * max), behavior: 'auto' });
        }),
      );
      return;
    }

    window.scrollTo({ top: 0 });
    if (valid) {
      lockUntilRef.current = Date.now() + 500;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => scrollToLessonEl(valid, 'auto')),
      );
    }
  }, [chapter?.id, courseId, lessonParam, syncUrl]);

  // 小节激活即标记已读（保持 state.lessons 结构不变）
  const active = useMemo(
    () => chapter?.lessons.find((l) => l.id === activeId) ?? chapter?.lessons[0],
    [chapter, activeId],
  );

  useEffect(() => {
    if (!course || !chapter || !active) return;
    if (!state.lessons[active.id]?.read) {
      markLessonRead({
        lessonId: active.id,
        courseId: course.id,
        chapterId: chapter.id,
        read: true,
      });
    }
  }, [course, chapter, active, state.lessons]);

  // 滚动处理：阅读进度、回到顶部、ScrollSpy 与阅读位置节流保存
  useEffect(() => {
    if (!chapter || !chapter.lessons.length || !courseId) return;
    const lessonIds = chapter.lessons.map((l) => l.id);
    const chId = chapter.id;
    const cid = courseId;

    ratioRef.current = 0;
    dirtyRef.current = false;

    const persist = () => {
      const lessonId = activeIdRef.current ?? lessonIds[0];
      if (lessonId) saveReadingPosition(cid, { chapterId: chId, lessonId, scrollRatio: ratioRef.current });
    };

    const scheduleSave = () => {
      if (saveTimerRef.current) return;
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        persist();
      }, 350);
    };

    const compute = (allowSpy: boolean) => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      ratioRef.current = ratio;
      setProgress((prev) => (Math.abs(prev - ratio) < 0.002 ? prev : ratio));
      const shouldShowTop = window.scrollY > 400;
      setShowBackTop((prev) => (prev === shouldShowTop ? prev : shouldShowTop));

      if (allowSpy && mode === 'all' && Date.now() >= lockUntilRef.current) {
        const offset = getTopbarOffset() + 24;
        let current = lessonIds[0];
        for (const id of lessonIds) {
          const el = document.getElementById(id);
          if (!el) continue;
          if (el.getBoundingClientRect().top <= offset) current = id;
          else break;
        }
        if (current && current !== activeIdRef.current) {
          activeIdRef.current = current;
          setActiveId(current);
          if (lessonParamRef.current !== current) {
            internalParamRef.current = current;
            syncUrl(current);
          }
        }
      }

      if (dirtyRef.current) scheduleSave();
    };

    const onScroll = () => {
      dirtyRef.current = true;
      // 滚动停止约 180ms 后解除程序化滚动锁，并按最终位置重算当前小节
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        idleTimerRef.current = null;
        if (lockUntilRef.current) {
          lockUntilRef.current = 0;
          compute(true);
        }
      }, 180);
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        compute(true);
      });
    };

    const onResize = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        compute(false);
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    compute(false);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (dirtyRef.current) persist();
    };
  }, [chapter?.id, courseId, mode, syncUrl]);

  // 键盘快捷键：Alt+← / Alt+→ 切换小节，Alt+↑ 回到顶部
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp') return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
        if (target.closest('.cm-editor, .CodeMirror, [role="textbox"]')) return;
      }
      if (!chapter || !chapter.lessons.length) return;
      const lessons = chapter.lessons;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const curIdx = lessons.findIndex((l) => l.id === activeIdRef.current);
      if (e.key === 'ArrowLeft' && curIdx > 0) {
        e.preventDefault();
        goLessonRef.current(lessons[curIdx - 1].id);
      } else if (e.key === 'ArrowRight' && curIdx < lessons.length - 1) {
        e.preventDefault();
        goLessonRef.current(lessons[curIdx + 1].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chapter]);

  if (loading) return <PageLoading label="正在加载章节内容…" />;
  if (!course || !chapter || !active) return <NotFoundPage />;

  if (isDraftCourse(course) && !showDrafts) {
    return (
      <div className="draft-gate-card">
        <div className="badge badge-orange">草稿 · 升级建设中</div>
        <h1>{course.title}</h1>
        <p className="muted">本课程尚未按新标准验收发布，已设为草稿并默认隐藏。</p>
        <div className="draft-gate-actions">
          <Link to="/" className="btn btn-primary">
            ← 返回五大学习路线
          </Link>
          <button type="button" className="btn" onClick={() => setShowDrafts(true)}>
            开启草稿预览查看内容
          </button>
        </div>
      </div>
    );
  }

  const idx = course.chapters.findIndex((c) => c.id === chapter.id);
  const prev = course.chapters[idx - 1];
  const next = course.chapters[idx + 1];
  const p = chapterProgress(chapter);
  const mastery = chapterMasteryStatus(chapter, state);
  const activeIdx = chapter.lessons.findIndex((l) => l.id === active.id);
  const readLessonsCount = chapter.lessons.filter((l) => Boolean(state.lessons[l.id]?.read)).length;
  const allLessonsRead = readLessonsCount === chapter.lessons.length;
  const progressPct = Math.round(progress * 100);

  const handleMarkAllRead = () => {
    markChapterLessonsRead(
      course.id,
      chapter.id,
      chapter.lessons.map((l) => l.id),
    );
  };

  return (
    <>
      {/* 阅读进度条（顶栏下方） */}
      <div
        className={`reading-progress ${progress > 0.005 ? 'is-visible' : ''}`}
        role="progressbar"
        aria-label="阅读进度"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-valuetext={`${progressPct}%`}
      >
        <i style={{ width: `${progressPct}%` }} />
      </div>

      <div className="chapter-layout">
        {/* 左侧悬浮目录 */}
        <aside className="chapter-toc">
          <div className="toc-head">
            <Link to={`/course/${course.id}`} className="muted" style={{ fontSize: 12 }}>
              ← {course.title}
            </Link>
            <div className="toc-chapter-title">
              第 {idx + 1} 章 · {chapter.title}
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              阅读：{readLessonsCount}/{chapter.lessons.length} 节 · 练习：已答对 {p.done}/{p.total} 题
            </div>
            <div style={{ marginTop: 6 }}>
              <span className={`badge ${mastery.mastered ? 'badge-green' : 'badge-orange'}`} style={{ fontSize: 11 }}>
                {mastery.mastered
                  ? '本章已达标'
                  : `达标线：正确率 ${Math.round(mastery.accuracy * 100)}%/80%${mastery.projectRequired ? (mastery.projectPassed ? ' · 小项目已通过' : ' · 小项目待完成') : ''}`}
              </span>
            </div>
          </div>

          {/* 模式切换器 */}
          <div className="toc-mode-toggle">
            <button
              type="button"
              className={`toc-mode-btn ${mode === 'all' ? 'active' : ''}`}
              onClick={() => handleModeChange('all')}
              title="将本章所有知识点连贯平铺在一个界面中直接滚动阅读"
            >
              📑 整章连读 (单页)
            </button>
            <button
              type="button"
              className={`toc-mode-btn ${mode === 'single' ? 'active' : ''}`}
              onClick={() => handleModeChange('single')}
              title="每次只看一个小节，点击按钮切换下一节"
            >
              📄 单节聚焦
            </button>
          </div>

          <div className="toc-list">
            {chapter.lessons.map((l, i) => (
              <button
                key={l.id}
                type="button"
                className={`toc-item ${l.id === active.id ? 'active' : ''}`}
                aria-current={l.id === active.id ? 'true' : undefined}
                onClick={() => goLesson(l.id)}
              >
                <span className="toc-num">{i + 1}</span>
                <span className="toc-name">{l.title}</span>
                {state.lessons[l.id]?.read && <span className="toc-check">✓</span>}
              </button>
            ))}
          </div>

          <div className="toc-shortcuts muted">
            <span>
              <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> 切换小节
            </span>
            <span>
              <kbd>Alt</kbd>+<kbd>↑</kbd> 回到顶部
            </span>
          </div>

          <div style={{ padding: '8px 12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleMarkAllRead}
              disabled={allLessonsRead}
              style={{ width: '100%', fontSize: 12 }}
            >
              {allLessonsRead ? '✓ 本章已全部学习' : '✓ 标记全章已读'}
            </button>
            <Link
              to={`/practice/${course.id}/${chapter.id}`}
              className="btn btn-primary btn-sm"
              style={{ width: '100%', textAlign: 'center' }}
            >
              ✏️ 做本章 {chapter.exercises.length} 道练习
            </Link>
          </div>
        </aside>

        {/* 右侧核心内容区 */}
        <div className="chapter-main-container">
          {mode === 'all' ? (
            /* ═══ 模式一：整章在一个界面平铺连读（无需点击下一节） ═══ */
            <div className="chapter-continuous-view">
              {/* 章节顶部导航与概览横幅 */}
              <div className="chapter-header-banner">
                <div className="chapter-banner-top">
                  <span className="badge badge-blue">
                    第 {idx + 1} 章 / 共 {course.chapters.length} 章
                  </span>
                  <div className="chapter-banner-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${allLessonsRead ? 'btn-success' : 'btn-ghost'}`}
                      onClick={handleMarkAllRead}
                      disabled={allLessonsRead}
                    >
                      {allLessonsRead ? '✓ 本章已全部学习' : '✓ 标记本章全部已读'}
                    </button>
                    <Link to={`/practice/${course.id}/${chapter.id}`} className="btn btn-primary btn-sm">
                      ✏️ 做练习 ({chapter.exercises.length} 题)
                    </Link>
                  </div>
                </div>

                <h1 className="chapter-main-title">{chapter.title}</h1>
                <p className="chapter-main-goal">{chapter.goal}</p>

                <div className="chapter-progress-bar-wrap">
                  <div className="progress-outer" style={{ height: 6, flex: 1 }}>
                    <div
                      className="progress-inner"
                      style={{
                        width: `${(readLessonsCount / chapter.lessons.length) * 100}%`,
                        background: course.color || 'var(--primary)',
                      }}
                    />
                  </div>
                  <span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>
                    已学 {readLessonsCount} / {chapter.lessons.length} 节 ({Math.round((readLessonsCount / chapter.lessons.length) * 100)}%)
                  </span>
                </div>
              </div>

              {/* 本章所有小节流式平铺渲染 */}
              <div className="chapter-lessons-flow">
                {chapter.lessons.map((lesson, lessonIdx) => {
                  const isLessonRead = Boolean(state.lessons[lesson.id]?.read);
                  const diff = lesson.difficulty ?? 1;
                  return (
                    <section key={lesson.id} id={lesson.id} className="lesson-section-card">
                      <div className="lesson-section-head">
                        <div className="lesson-section-title-wrap">
                          <span className="lesson-section-badge">
                            {idx + 1}.{lessonIdx + 1}
                          </span>
                          <h2 className="lesson-section-title">{lesson.title}</h2>
                          <span
                            className="badge"
                            style={{
                              fontSize: 11.5,
                              background:
                                diff <= 1
                                  ? '#e0f2fe'
                                  : diff === 2
                                  ? '#dcfce7'
                                  : diff === 3
                                  ? '#fef3c7'
                                  : '#fee2e2',
                              color:
                                diff <= 1
                                  ? '#0369a1'
                                  : diff === 2
                                  ? '#15803d'
                                  : diff === 3
                                  ? '#b45309'
                                  : '#b91c1c',
                            }}
                          >
                            {diff <= 1
                              ? '基础'
                              : diff === 2
                              ? '入门'
                              : diff === 3
                              ? '进阶'
                              : '挑战'}
                          </span>
                        </div>

                        <button
                          type="button"
                          className={`btn btn-sm ${isLessonRead ? 'btn-success' : 'btn-ghost'}`}
                          onClick={() =>
                            markLessonRead({
                              lessonId: lesson.id,
                              courseId: course.id,
                              chapterId: chapter.id,
                              read: true,
                            })
                          }
                        >
                          {isLessonRead ? '✓ 已学习' : '标记已学'}
                        </button>
                      </div>

                      <div className="lesson-body">
                        <Markdown text={lesson.content} />

                        {lesson.tips?.map((t, i) => (
                          <TipBox key={i} tip={t} />
                        ))}

                        {lesson.demos?.map((d, i) => (
                          <DemoBox key={`${lesson.id}-demo-${i}`} demo={d} />
                        ))}
                      </div>

                      <NotePanel
                        targetType="lesson"
                        targetId={lesson.id}
                        courseId={course.id}
                        chapterId={chapter.id}
                        targetTitle={lesson.title}
                      />
                    </section>
                  );
                })}
              </div>

              {chapter.miniProject && (
                <Suspense fallback={<PageLoading label="正在加载本章小项目…" />}>
                  <ProjectCard spec={chapter.miniProject} courseId={course.id} chapterId={chapter.id} kind="mini" />
                </Suspense>
              )}

              {/* 本章学完提示横幅 */}
              <div className="chapter-complete-card">
                <div className="complete-card-left">
                  <div className="complete-card-icon">🎉</div>
                  <div>
                    <div className="complete-card-title">第 {idx + 1} 章全章知识点已阅读完毕</div>
                    <div className="complete-card-desc">
                      本章共 {chapter.lessons.length} 个知识点，趁热打铁，通过 {chapter.exercises.length} 道阶梯式习题巩固强化所学！
                    </div>
                  </div>
                </div>
                <Link to={`/practice/${course.id}/${chapter.id}`} className="btn btn-primary">
                  ✏️ 开始本章练习 ({chapter.exercises.length} 题) →
                </Link>
              </div>

              {/* 跨章跳转导航 */}
              <div className="chapter-footer" style={{ marginTop: 20 }}>
                {prev ? (
                  <Link
                    to={`/course/${course.id}/chapter/${prev.id}`}
                    className="btn"
                    onClick={() => window.scrollTo({ top: 0 })}
                  >
                    ← 上一章：{prev.title}
                  </Link>
                ) : (
                  <span />
                )}
                {next ? (
                  <Link
                    to={`/course/${course.id}/chapter/${next.id}`}
                    className="btn btn-primary"
                    onClick={() => window.scrollTo({ top: 0 })}
                  >
                    下一章：{next.title} →
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            </div>
          ) : (
            /* ═══ 模式二：单节聚焦阅读（传统逐节切换） ═══ */
            <div className="chapter-content">
              <div className="lesson-head">
                <div>
                  <h1 className="lesson-title">{active.title}</h1>
                  <div className="muted">
                    第 {idx + 1} 章 · 小节 {activeIdx + 1}/{chapter.lessons.length}
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn ${Boolean(state.lessons[active.id]?.read) ? 'btn-success' : ''}`}
                  onClick={() =>
                    markLessonRead({ lessonId: active.id, courseId: course.id, chapterId: chapter.id, read: true })
                  }
                  disabled={Boolean(state.lessons[active.id]?.read)}
                >
                  {Boolean(state.lessons[active.id]?.read) ? '✓ 已学习' : '标记为已学习'}
                </button>
              </div>

              <div className="lesson-body">
                <Markdown text={active.content} />

                {active.tips?.map((t, i) => (
                  <TipBox key={i} tip={t} />
                ))}

                {active.demos?.map((d, i) => (
                  <DemoBox key={`${active.id}-demo-${i}`} demo={d} />
                ))}
              </div>

              <div className="lesson-nav">
                {activeIdx > 0 ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => goLesson(chapter.lessons[activeIdx - 1].id)}
                  >
                    ← 上一节：{chapter.lessons[activeIdx - 1].title}
                  </button>
                ) : (
                  <span />
                )}
                {activeIdx < chapter.lessons.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => goLesson(chapter.lessons[activeIdx + 1].id)}
                  >
                    下一节：{chapter.lessons[activeIdx + 1].title} →
                  </button>
                ) : (
                  <Link
                    to={`/practice/${course.id}/${chapter.id}`}
                    className="btn btn-primary"
                    onClick={() => {
                      if (!Boolean(state.lessons[active.id]?.read)) {
                        markLessonRead({ lessonId: active.id, courseId: course.id, chapterId: chapter.id, read: true });
                      }
                    }}
                  >
                    学完了，去做练习 →
                  </Link>
                )}
              </div>

              <NotePanel
                targetType="lesson"
                targetId={active.id}
                courseId={course.id}
                chapterId={chapter.id}
                targetTitle={active.title}
              />

              <div className="chapter-footer">
                {prev ? (
                  <Link
                    to={`/course/${course.id}/chapter/${prev.id}`}
                    className="btn btn-sm"
                    onClick={() => window.scrollTo({ top: 0 })}
                  >
                    ← {prev.title}
                  </Link>
                ) : (
                  <span />
                )}
                {next ? (
                  <Link
                    to={`/course/${course.id}/chapter/${next.id}`}
                    className="btn btn-sm"
                    onClick={() => window.scrollTo({ top: 0 })}
                  >
                    {next.title} →
                  </Link>
                ) : (
                  <span />
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 回到顶部 */}
      <button
        type="button"
        className={`back-to-top ${showBackTop ? 'is-visible' : ''}`}
        aria-label="回到顶部"
        aria-hidden={!showBackTop}
        tabIndex={showBackTop ? 0 : -1}
        title="回到顶部 (Alt+↑)"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        ↑
      </button>
    </>
  );
}
