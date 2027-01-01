/**
 * 全局布局：左侧课程导航 + 顶部状态栏。
 */

import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { getCourses, siteStats, useContent } from '../store/contentStore';
import { dueExerciseIds } from '../store/reviewScheduler';
import { chapterProgress, clearStorageWarning, countMastered, effectiveStreak, useStorageWarning, useStudyState } from '../store/studyState';
import { isLearningMapActive, matchCourseRoute } from '../utils/navMatch';
import { filterVisibleCourses, useShowDrafts } from '../utils/draftMode';
import { DomainNavGroup } from './DomainNavGroup';
import { CourseIcon } from './CourseIcon';
import { SearchPalette } from './SearchPalette';
import { StudyReminder } from './StudyReminder';

/** Python 运行时状态按钮依赖 pyodideRunner（含大段 Python 辅助代码），按需懒加载 */
const PyodideStatus = lazy(() => import('./PyodideStatus').then((m) => ({ default: m.PyodideStatus })));
/** 自由演练场抽屉：CodeMirror / sqlRunner / hybridRunner 随该懒加载块进入，仅在打开时挂载 */
const PlaygroundDrawer = lazy(() => import('./PlaygroundDrawer').then((m) => ({ default: m.PlaygroundDrawer })));

export function AppLayout() {
  const state = useStudyState();
  const storageWarning = useStorageWarning();
  const location = useLocation();
  const navigate = useNavigate();
  const { courses, status, domains } = useContent();
  const showDrafts = useShowDrafts();
  const courseList = useMemo(() => filterVisibleCourses(getCourses(), showDrafts), [courses, status, showDrafts]);

  /* ─────────── 移动端抽屉与桌面端侧栏折叠 ─────────── */
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ko:sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const sidebarRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpenRef = useRef(false);

  // 路由变化时关闭移动端抽屉
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, location.search]);

  // 抽屉打开：锁定背景滚动、Esc 关闭、焦点移入侧栏；关闭后还原焦点
  useEffect(() => {
    if (!mobileNavOpen) {
      if (drawerWasOpenRef.current) {
        drawerWasOpenRef.current = false;
        menuBtnRef.current?.focus();
      }
      return;
    }
    drawerWasOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector<HTMLElement>('.sidebar-brand')?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileNavOpen]);

  // 从窄屏切回桌面宽度时自动收起抽屉
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 820px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setMobileNavOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // 全局快捷键：Ctrl/Cmd + K 开关全站搜索；Alt + P 开关自由演练场
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyP') {
        e.preventDefault();
        setPlaygroundOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem('ko:sidebar-collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  /** 各学科内部的课程展示顺序 */
  const DOMAIN_COURSE_ORDER: Record<string, string[]> = {
    data: ['python', 'pandas', 'sql', 'excel', 'viz', 'methodology', 'stats-foundations', 'causal-inference'],
    'python-track': [
      'python-foundations-data',
      'python-engineering-practices',
      'python-llm-applications',
      'python-agent-development',
    ],
    'data-engineering': ['dbt-analytics-engineering', 'airflow-data-engineering'],
    ml: [
      'ml-math',
      'ml-python-data',
      'ml-foundations',
      'ml-classical-algorithms',
      'ml-engineering',
      'ml-deep-learning',
      'ml-transformer-llm',
      'ml-llm-applications',
    ],
    mining: ['mining-prep', 'mining-freq', 'mining-cluster', 'mining-recsys', 'mining-graph'],
    'ai-auto': ['ai-auto-m1', 'ai-auto-m2', 'ai-auto-m3', 'ai-auto-m4', 'ai-auto-m5'],
    coding: ['algo'],
    crawling: ['web-crawling'],
    quant: [
      'quant-xquant',
      'quant-python',
      'quant-market',
      'quant-data',
      'quant-backtest',
      'quant-math',
      'quant-strategy',
      'quant-portfolio',
      'quant-ml',
      'quant-live',
      'quant-project',
      'financial-statements',
    ],
  };

  /**
   * 通用学科分组：任何有课程的学科都渲染成一个可折叠的一级菜单。
   *
   * 注意：只有「人工智能」学科下的 series 课程会走单独的大模型导航，
   * 其他学科（如数据挖掘）即使课程带 seriesId，也归入该学科分组，
   * 并由 useSeriesSubgroups 在分组内部按系列再分层。
   */
  const domainGroups = useMemo(() => {
    const list = domains
      .map((d) => {
        const courses = courseList
          .filter((c) => {
            if ((c.domainId ?? 'data') !== d.id) return false;
            // 大模型系列由独立导航渲染，避免重复
            if (d.id === 'ai' && c.seriesId) return false;
            return true;
          })
          .slice()
          .sort((a, b) => {
            const order = DOMAIN_COURSE_ORDER[d.id] ?? [];
            const ia = order.indexOf(a.id);
            const ib = order.indexOf(b.id);
            return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
          });
        return { domain: d, courses };
      })
      .filter((g) => g.courses.length > 0)
      .sort((a, b) => a.domain.order - b.domain.order);
    return list;
  }, [domains, courseList]);

  /** 大模型系列：ai 学科下带 seriesId 的课程 */
  const llmCourses = useMemo(
    () => courseList.filter((c) => c.seriesId && (c.domainId ?? 'data') === 'ai'),
    [courseList],
  );

  // 大模型组是否应展开：只在本组课程页 或 「大模型学习地图」时展开
  // 注意：不能简单用 includes('/learning-map')，否则其他学科的路线图也会展开本组
  const isLlmActive =
    llmCourses.some((c) => matchCourseRoute(location.pathname, c.id)) ||
    isLearningMapActive(location.pathname, 'ai');
  const dueCount = useMemo(() => dueExerciseIds(state.mastery).length, [state.mastery]);
  const stats = useMemo(() => siteStats(), [courses, status]);

  // 「已掌握」唯一口径：连续答对 ≥2 次
  const masteredCount = useMemo(() => countMastered(state.mastery), [state.mastery]);
  const bookmarks = useMemo(() => Object.values(state.mastery).filter((m) => m.bookmarked).length, [state.mastery]);
  const wrongCount = useMemo(
    () => Object.values(state.mastery).filter((m) => m.everWrong && !m.lastCorrect).length,
    [state.mastery],
  );

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileNavOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        id="app-sidebar"
        ref={sidebarRef}
        className={`sidebar ${mobileNavOpen ? 'open' : ''}`}
        aria-label="课程导航"
      >
        <Link to="/" className="sidebar-brand" style={{ textDecoration: 'none' }}>
          <div className="logo">ZX</div>
          <div>
            <div className="name">知序学院</div>
            <div className="sub">KNOWLEDGE ORDER</div>
          </div>
        </Link>

        <nav className="sidebar-nav">
          <div className="sidebar-section-title">学习</div>
          <NavLink to="/dashboard" className={({ isActive }) => `nav-item nav-dashboard ${isActive ? 'active' : ''}`}>
            <span className="emoji">🖥️</span>
            <span>首页大屏</span>
            <span className="nav-tag-live">LIVE</span>
          </NavLink>
          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">🏠</span>
            <span>课程主页</span>
          </NavLink>
          <NavLink to="/knowledge" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">📚</span>
            <span>知识库</span>
            <span className="progress-mini">{Object.keys(state.knowledge).length}</span>
          </NavLink>
          <NavLink to="/cheatsheets" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">📇</span>
            <span>速查卡</span>
          </NavLink>
          <NavLink to="/glossary" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">📖</span>
            <span>术语表</span>
          </NavLink>
          {/* 各学科：一级导航，下挂该学科的全部课程（通用渲染，新增学科无需改代码） */}
          {domainGroups.map(({ domain, courses: groupCourses }) => {
            // 本组是否处于活跃状态：课程页 / 练习页 / 该学科的学习地图（按路径分段精确匹配）
            const active =
              groupCourses.some((c) => matchCourseRoute(location.pathname, c.id)) ||
              isLearningMapActive(location.pathname, domain.id);
            // 单门课程的学科直接平铺（如算法），避免多一层点击；
            // 但「论文导读」即使只有 1 门课也走分组，以显示学科名
            if (
              groupCourses.length === 1 &&
              domain.id !== 'paper' &&
              domain.id !== 'data-engineering' &&
              domain.id !== 'crawling'
            ) {
              const c = groupCourses[0];
              const total = c.chapters.reduce((s, ch) => s + ch.exercises.length, 0);
              const done = c.chapters.reduce((s, ch) => s + chapterProgress(ch).done, 0);
              return (
                <NavLink key={c.id} to={`/course/${c.id}`} className={`nav-item ${active ? 'active' : ''}`}>
                  <span className="emoji">
                    <CourseIcon icon={c.icon} courseId={c.id} color={c.color} size={16} />
                  </span>
                  <span>{c.title}</span>
                  <span className="progress-mini">
                    {done}/{total}
                  </span>
                </NavLink>
              );
            }
            return (
              <DomainNavGroup
                key={domain.id}
                title={domain.title}
                icon={domain.icon}
                courses={groupCourses}
                pathname={location.pathname}
                defaultOpen={active}
                // 数据挖掘走得也是「系列 + 学习地图」的结构
                useSeriesSubgroups={
                  domain.id === 'mining' ||
                  domain.id === 'ai-auto' ||
                  domain.id === 'quant' ||
                  domain.id === 'paper' ||
                  domain.id === 'ai-native' ||
                  domain.id === 'ml'
                }
                extraLink={{
                  to: `/learning-map/${domain.id}`,
                  label: '学习地图',
                  tag: '路线',
                  color: domain.color,
                }}
              />
            );
          })}

          {/* 大模型：一级导航，下挂 9 门子课程（按地基/进阶/应用分组） */}
          <DomainNavGroup
            title="人工智能 · 大模型"
            icon="🤖"
            courses={llmCourses}
            pathname={location.pathname}
            defaultOpen={isLlmActive}
            useSeriesSubgroups
            extraLink={{ to: '/learning-map', label: '学习地图', tag: '路线', color: '#7c5cff' }}
          />

          <div className="sidebar-section-title">复盘与计划</div>
          <NavLink to="/spaced-review" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">⏰</span>
            <span>今日复习</span>
            {dueCount > 0 && <span className="nav-badge-due">{dueCount}</span>}
          </NavLink>
          <NavLink to="/review" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">🔁</span>
            <span>错题本与收藏</span>
            <span className="progress-mini">{wrongCount + bookmarks}</span>
          </NavLink>
          <NavLink to="/weak-points" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">🎯</span>
            <span>薄弱点诊断</span>
          </NavLink>
          <NavLink to="/plan" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">📅</span>
            <span>学习计划与笔记</span>
            <span className="progress-mini">{Object.keys(state.notes).length}</span>
          </NavLink>
          <NavLink to="/stats" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">📊</span>
            <span>学习统计</span>
          </NavLink>

          <div className="sidebar-section-title">管理</div>
          <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="emoji">✏️</span>
            <span>内容管理</span>
            <span className="progress-mini">{courseList.length} 门</span>
          </NavLink>

          <div className="sidebar-section-title">概览</div>
          <div className="sidebar-summary">
            <div>
              <strong>{masteredCount}</strong> / {stats.exercises} 题已掌握
            </div>
            <div>
              连续打卡 <strong>{effectiveStreak(state)}</strong> 天 · 最长 {state.longestStreak} 天
            </div>
            <div>
              课程 {courseList.length} 门 · 章节 {stats.chapters} 个 · 知识点 {stats.lessons} 节
            </div>
          </div>
        </nav>
      </aside>

      <div className="main-area">
        <header
          className={`topbar ${location.pathname === '/' || location.pathname === '/dashboard' ? 'topbar-dark' : ''}`}
        >
          <button
            ref={menuBtnRef}
            type="button"
            className="topbar-menu-btn topbar-menu-btn-mobile"
            onClick={() => setMobileNavOpen(true)}
            aria-label="打开导航菜单"
            aria-controls="app-sidebar"
            aria-expanded={mobileNavOpen}
          >
            ☰
          </button>
          <button
            type="button"
            className="topbar-menu-btn topbar-menu-btn-desktop"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
            aria-controls="app-sidebar"
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
          >
            {sidebarCollapsed ? '»' : '«'}
          </button>
          <Link to="/" className="topbar-title">
            知序学院 · Knowledge Order
          </Link>

          <div className="topbar-right">
            <button
              type="button"
              className="topbar-playground-btn"
              onClick={() => setPlaygroundOpen(true)}
              aria-label="打开自由演练场"
              title="自由演练场（Alt+P）"
            >
              <span aria-hidden="true">🧪</span>
              <span className="topbar-playground-label">演练场</span>
              <kbd>Alt P</kbd>
            </button>
            <button
              type="button"
              className="topbar-search-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="打开全站搜索"
              title="搜索课程、章节、知识点与习题（Ctrl+K）"
            >
              <span aria-hidden="true">🔍</span>
              <span className="topbar-search-label">搜索</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="badge badge-blue">🔥 连续 {effectiveStreak(state)} 天</span>
            <Suspense fallback={<span className="py-status" aria-hidden="true"><span className="dot" />预加载 Python</span>}>
              <PyodideStatus />
            </Suspense>
            <button className="btn btn-sm btn-ghost" onClick={() => navigate('/knowledge')}>
              📚 知识库
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => navigate('/spaced-review')}>
              ⏰ 复习{dueCount > 0 ? ` (${dueCount})` : ''}
            </button>
            <button
              className="btn btn-sm btn-dashboard"
              onClick={() => navigate('/dashboard')}
              title="打开学习数据大屏"
            >
              🖥️ 首页大屏
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => navigate('/stats')}>
              📈 统计
            </button>
          </div>
        </header>
        <main
          className={`content ${location.pathname === '/' || location.pathname === '/dashboard' ? 'content-wide' : ''}`}
        >
          {storageWarning && (
            <div className="storage-warning-banner" role="alert">
              <span>本地存储空间不足，进度可能无法保存到浏览器；请连接本地后端或导出备份。</span>
              <button
                type="button"
                className="storage-warning-close"
                onClick={clearStorageWarning}
                aria-label="关闭存储空间警告"
              >
                ✕
              </button>
            </div>
          )}
          <StudyReminder />
          <Outlet />
        </main>
      </div>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      {playgroundOpen && (
        <Suspense fallback={null}>
          <PlaygroundDrawer open onClose={() => setPlaygroundOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
