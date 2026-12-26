import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { PageLoading } from './components/PageLoading';

/* 路由级懒加载：每个页面独立成 chunk，首屏只加载 AppLayout 外壳 + 当前页面 */
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const CoursePage = lazy(() => import('./pages/CoursePage').then((m) => ({ default: m.CoursePage })));
const ChapterPage = lazy(() => import('./pages/ChapterPage').then((m) => ({ default: m.ChapterPage })));
const PracticePage = lazy(() => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })));
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const SpacedReviewPage = lazy(() =>
  import('./pages/SpacedReviewPage').then((m) => ({ default: m.SpacedReviewPage })),
);
const PlanPage = lazy(() => import('./pages/PlanPage').then((m) => ({ default: m.PlanPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const LearningMapPage = lazy(() =>
  import('./pages/LearningMapPage').then((m) => ({ default: m.LearningMapPage })),
);
const KnowledgePage = lazy(() => import('./pages/KnowledgePage').then((m) => ({ default: m.KnowledgePage })));
const WeakPointsPage = lazy(() =>
  import('./pages/WeakPointsPage').then((m) => ({ default: m.WeakPointsPage })),
);
const WeakPracticePage = lazy(() =>
  import('./pages/WeakPracticePage').then((m) => ({ default: m.WeakPracticePage })),
);
const CheatSheetsPage = lazy(() =>
  import('./pages/CheatSheetsPage').then((m) => ({ default: m.CheatSheetsPage })),
);
const CheatSheetPage = lazy(() =>
  import('./pages/CheatSheetPage').then((m) => ({ default: m.CheatSheetPage })),
);
const GlossaryPage = lazy(() =>
  import('./pages/GlossaryPage').then((m) => ({ default: m.GlossaryPage })),
);
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const GuppyProjectPage = lazy(() =>
  import('./pages/GuppyProjectPage').then((m) => ({ default: m.GuppyProjectPage })),
);

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route
          path="/"
          element={
            <Suspense fallback={<PageLoading label="正在加载首页…" />}>
              <HomePage />
            </Suspense>
          }
        />
        <Route
          path="/dashboard"
          element={
            <Suspense fallback={<PageLoading label="正在加载首页大屏…" />}>
              <DashboardPage />
            </Suspense>
          }
        />
        <Route
          path="/course/:courseId"
          element={
            <Suspense fallback={<PageLoading label="正在加载课程…" />}>
              <CoursePage />
            </Suspense>
          }
        />
        <Route
          path="/course/:courseId/chapter/:chapterId"
          element={
            <Suspense fallback={<PageLoading label="正在加载章节…" />}>
              <ChapterPage />
            </Suspense>
          }
        />
        <Route
          path="/practice/:courseId/:chapterId"
          element={
            <Suspense fallback={<PageLoading label="正在加载练习…" />}>
              <PracticePage />
            </Suspense>
          }
        />
        <Route
          path="/spaced-review"
          element={
            <Suspense fallback={<PageLoading label="正在加载今日复习…" />}>
              <SpacedReviewPage />
            </Suspense>
          }
        />
        <Route
          path="/plan"
          element={
            <Suspense fallback={<PageLoading label="正在加载学习计划…" />}>
              <PlanPage />
            </Suspense>
          }
        />
        <Route
          path="/review"
          element={
            <Suspense fallback={<PageLoading label="正在加载错题本…" />}>
              <ReviewPage />
            </Suspense>
          }
        />
        <Route
          path="/stats"
          element={
            <Suspense fallback={<PageLoading label="正在加载学习统计…" />}>
              <StatsPage />
            </Suspense>
          }
        />
        <Route
          path="/learning-map"
          element={
            <Suspense fallback={<PageLoading label="正在加载学习地图…" />}>
              <LearningMapPage />
            </Suspense>
          }
        />
        <Route
          path="/learning-map/:domain"
          element={
            <Suspense fallback={<PageLoading label="正在加载学习地图…" />}>
              <LearningMapPage />
            </Suspense>
          }
        />
        <Route
          path="/knowledge"
          element={
            <Suspense fallback={<PageLoading label="正在加载知识库…" />}>
              <KnowledgePage />
            </Suspense>
          }
        />
        <Route
          path="/weak-points"
          element={
            <Suspense fallback={<PageLoading label="正在加载薄弱点诊断…" />}>
              <WeakPointsPage />
            </Suspense>
          }
        />
        <Route
          path="/weak-practice"
          element={
            <Suspense fallback={<PageLoading label="正在加载强化练…" />}>
              <WeakPracticePage />
            </Suspense>
          }
        />
        <Route
          path="/cheatsheets"
          element={
            <Suspense fallback={<PageLoading label="正在加载速查卡…" />}>
              <CheatSheetsPage />
            </Suspense>
          }
        />
        <Route
          path="/cheatsheets/:slug"
          element={
            <Suspense fallback={<PageLoading label="正在加载速查卡…" />}>
              <CheatSheetPage />
            </Suspense>
          }
        />
        <Route
          path="/glossary"
          element={
            <Suspense fallback={<PageLoading label="正在加载术语表…" />}>
              <GlossaryPage />
            </Suspense>
          }
        />
        <Route
          path="/project/guppylm"
          element={
            <Suspense fallback={<PageLoading label="正在加载项目…" />}>
              <GuppyProjectPage />
            </Suspense>
          }
        />
        <Route
          path="/admin"
          element={
            <Suspense fallback={<PageLoading label="正在加载内容管理…" />}>
              <AdminPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <Suspense fallback={<PageLoading />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  );
}
