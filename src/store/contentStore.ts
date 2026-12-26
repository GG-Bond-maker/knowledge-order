/**
 * 内容加载层（Phase 3：轻目录 + Map 索引 + 按需课程加载）
 *
 *  - 启动只请求轻目录 `GET /api/catalog`（无后端时回退 Vite 插件提供的
 *    `/builtin/catalog.json`，数据同源于 content-data/courses/*.json）；
 *  - 目录到达后建立 Map 索引：courseMap / chapterMap / lessonMap / exerciseMap；
 *  - 小节正文、题干、选项与测试脚本等完整内容通过 `loadCourse(id)` 按需加载，
 *    页面用 `useCourse(courseId)` 订阅加载状态；
 *  - 应用代码不再静态导入 `src/content`（避免把 20MB 课程内容打进首屏 JS）。
 */

import { useEffect, useSyncExternalStore } from 'react';
import type {
  Course,
  CourseId,
  Chapter,
  Exercise,
  ExerciseType,
  Difficulty,
  Lesson,
  Domain,
  CourseRole,
  CourseTrack,
  CourseLevel,
  CourseStatus,
  CourseEquivalent,
  UniversityRef,
} from '../types';

/* ─────────────────── 目录（轻量元数据）类型 ─────────────────── */

export interface CatalogLesson {
  id: string;
  title: string;
}

export interface CatalogExercise {
  id: string;
  type: ExerciseType;
  difficulty: Difficulty;
  /** 归一小节 id（由目录构建器兼容 related_lesson_id 蛇形键后输出），用于薄弱点诊断分组 */
  relatedLessonId?: string;
  /** 有效 tag（目录侧已用 isUsefulTag 过滤噪声，每题最多 3 个） */
  tags?: string[];
}

export interface CatalogChapter {
  id: string;
  order: number;
  title: string;
  goal: string;
  lessons: CatalogLesson[];
  exercises: CatalogExercise[];
  hasMiniProject?: boolean;
}

export interface CatalogStats {
  lessons: number;
  exercises: number;
  byType: Record<string, number>;
}

export interface CatalogCourse {
  id: CourseId;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  domainId?: string;
  seriesId?: string;
  prerequisites: CourseId[];
  targetAudience: string;
  estimatedHours: number;
  role?: CourseRole;
  track?: CourseTrack;
  level?: CourseLevel;
  outcomes?: string[];
  status?: CourseStatus;
  hasCapstone?: boolean;
  equivalentTo?: CourseEquivalent[];
  universityRef?: UniversityRef;
  source?: 'builtin' | 'custom';
  createdAt?: number;
  updatedAt?: number;
  stats: CatalogStats;
  chapters: CatalogChapter[];
}

export interface Catalog {
  version: number;
  generatedAt: number;
  domains: Domain[];
  courses: CatalogCourse[];
}

export interface ContentState {
  status: 'loading' | 'ready' | 'fallback' | 'error';
  domains: Domain[];
  courses: CatalogCourse[];
  error?: string;
  /** 内容来源说明，用于界面提示 */
  source: 'api' | 'builtin';
  /** 完整课程缓存版本号：按需加载/失败时递增，驱动 useSyncExternalStore 订阅者重渲染 */
  loadedRevision: number;
}

const DEFAULT_DOMAINS: Domain[] = [
  { id: 'data', title: '数据分析', description: 'Python、Pandas、SQL、Excel、可视化与方法论', icon: '📊', color: '#2f6bff', order: 1 },
  {
    id: 'python-track',
    title: 'Python',
    description: '从零基础入门、核心数据结构与现代数据清洗，到工程实践、大模型应用与自主 Agent 开发',
    icon: '🐍',
    color: '#0ea5e9',
    order: 2,
  },
  {
    id: 'data-engineering',
    title: '数据工程与分析工程',
    description: 'dbt 现代数仓转换、Apache Airflow 调度编排、维度建模与生产数据管道',
    icon: '🛠️',
    color: '#0284c7',
    order: 3,
  },
  {
    id: 'ml',
    title: '机器学习',
    description: '从数理基础、数据工程到经典算法、深度学习与现代大语言模型的高质量自包含课程体系',
    icon: '🧠',
    color: '#4f46e5',
    order: 4,
  },
  {
    id: 'paper',
    title: '人工智能基础-论文导读',
    description: '30 篇奠定现代 AI 的经典论文，配可运行代码与交互图示',
    icon: '📚',
    color: '#6366f1',
    order: 5,
  },
  {
    id: 'mining',
    title: '数据挖掘',
    description: '频繁模式、聚类降维、推荐系统、图挖掘与异常检测',
    icon: '⛏️',
    color: '#f59e0b',
    order: 6,
  },
  {
    id: 'ai-auto',
    title: 'AI 自动化',
    description: '用 LLM 与 Agent 自动化业务流程、软件开发与文档处理',
    icon: '⚡',
    color: '#f97316',
    order: 7,
  },
  { id: 'coding', title: '编程开发', description: '算法与数据结构、工程实践', icon: '💻', color: '#7c5cff', order: 8 },
  { id: 'ai', title: '人工智能', description: 'LLM、Transformer 与 AI Agent', icon: '🤖', color: '#0891b2', order: 9 },
  {
    id: 'quant',
    title: '量化交易',
    description: '财务报表、市场机制、金融数理、策略研究、风险管理与实盘系统',
    icon: '📈',
    color: '#10b981',
    order: 10,
  },
  {
    id: 'ai-native',
    title: 'AI 原生软件工程',
    description: 'Stanford CS146S：编程智能体、MCP、规范驱动开发与 AI 代码验证流水线',
    icon: '🧑‍💻',
    color: '#8C1515',
    order: 11,
  },
  {
    id: 'crawling',
    title: '网络爬虫',
    description: '从 HTTP、DOM 与字段抽取到限速、恢复、增量和可观测采集系统',
    icon: '🕷️',
    color: '#0f766e',
    order: 12,
  },
];

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const BASE_URL = import.meta.env.BASE_URL || '/';
const ASSET_BASE = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
const COURSE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,99}$/i;

let state: ContentState = {
  status: 'loading',
  domains: DEFAULT_DOMAINS,
  courses: [],
  source: 'builtin',
  loadedRevision: 0,
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

/** 完整课程缓存变化：生成新的 state 引用并通知订阅者 */
function touchLoaded() {
  state = { ...state, loadedRevision: state.loadedRevision + 1 };
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function getSnapshot(): ContentState {
  return state;
}

export function useContent(): ContentState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** 同步读取（用于非 React 的工具函数） */
export function getContent(): ContentState {
  return state;
}

/* ─────────────────── Map 索引（目录 + 完整课程） ─────────────────── */

let courseMap = new Map<string, CatalogCourse>();
let chapterMap = new Map<string, { course: CatalogCourse; chapter: CatalogChapter }>();
let lessonMap = new Map<string, { course: CatalogCourse; chapter: CatalogChapter; lesson: CatalogLesson }>();
let exerciseMap = new Map<string, { course: CatalogCourse; chapter: CatalogChapter; exercise: CatalogExercise }>();

function rebuildIndexes(courses: CatalogCourse[]) {
  courseMap = new Map();
  chapterMap = new Map();
  lessonMap = new Map();
  exerciseMap = new Map();
  for (const course of courses) {
    courseMap.set(course.id, course);
    for (const chapter of course.chapters) {
      chapterMap.set(chapter.id, { course, chapter });
      for (const lesson of chapter.lessons) {
        lessonMap.set(lesson.id, { course, chapter, lesson });
      }
      for (const exercise of chapter.exercises) {
        exerciseMap.set(exercise.id, { course, chapter, exercise });
      }
    }
  }
}

const fullCourses = new Map<string, Course>();
const fullCoursePromises = new Map<string, Promise<Course | null>>();
const failedCourses = new Set<string>();
const fullLessonMap = new Map<string, { course: Course; chapter: Chapter; lesson: Lesson }>();
const fullExerciseMap = new Map<string, { course: Course; chapter: Chapter; exercise: Exercise }>();

function registerFullCourse(course: Course) {
  fullCourses.set(course.id, course);
  failedCourses.delete(course.id);
  for (const chapter of course.chapters ?? []) {
    for (const lesson of chapter.lessons ?? []) {
      fullLessonMap.set(lesson.id, { course, chapter, lesson });
    }
    for (const exercise of chapter.exercises ?? []) {
      fullExerciseMap.set(exercise.id, { course, chapter, exercise });
    }
  }
}

function clearFullCourses() {
  fullCourses.clear();
  fullCoursePromises.clear();
  failedCourses.clear();
  fullLessonMap.clear();
  fullExerciseMap.clear();
}

/* ─────────────────── 目录加载 ─────────────────── */

function isCatalog(value: unknown): value is Catalog {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Catalog>;
  return Array.isArray(v.courses) && Array.isArray(v.domains);
}

function applyCatalog(catalog: Catalog, source: 'api' | 'builtin'): ContentState {
  const rawDomains = catalog.domains.length ? catalog.domains : DEFAULT_DOMAINS;
  const domains = rawDomains.slice().sort((a, b) => a.order - b.order);
  const domainIndex = new Map(domains.map((d, i) => [d.id, i]));
  const courses = catalog.courses.slice().sort((a, b) => {
    const da = domainIndex.get(a.domainId ?? 'data') ?? -1;
    const db = domainIndex.get(b.domainId ?? 'data') ?? -1;
    return da - db;
  });
  rebuildIndexes(courses);
  state = {
    status: source === 'api' ? 'ready' : 'fallback',
    domains,
    courses,
    source,
    loadedRevision: state.loadedRevision + 1,
  };
  emit();
  return state;
}

let inflight: Promise<ContentState> | null = null;

/** 从后端加载轻目录；失败则回退 builtin 静态目录（无后端 / 离线） */
export function loadContent(force = false): Promise<ContentState> {
  if (!force && state.status !== 'loading') return Promise.resolve(state);
  if (inflight && !force) return inflight;

  const run = (async (): Promise<ContentState> => {
    let apiError = '';
    try {
      const res = await fetch(`${API_BASE}/catalog`);
      if (!res.ok) throw new Error(`API ${res.status}`);
      const data: unknown = await res.json();
      if (!isCatalog(data)) throw new Error('目录格式错误');
      return applyCatalog(data, 'api');
    } catch (e) {
      apiError = e instanceof Error ? e.message : String(e);
      console.warn('[content] 后端目录不可用，尝试内置目录：', apiError);
    }
    try {
      const res = await fetch(`${ASSET_BASE}builtin/catalog.json`);
      if (!res.ok) throw new Error(`builtin ${res.status}`);
      const data: unknown = await res.json();
      if (!isCatalog(data)) throw new Error('内置目录格式错误');
      return applyCatalog(data, 'builtin');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      state = {
        status: 'error',
        domains: DEFAULT_DOMAINS,
        courses: [],
        source: 'builtin',
        error: `${apiError}; ${msg}`,
        loadedRevision: state.loadedRevision + 1,
      };
      emit();
      return state;
    }
  })();

  inflight = run;
  run.finally(() => {
    if (inflight === run) inflight = null;
  });
  return run;
}

/** 重新加载目录（后台保存内容后调用）：只重拉轻目录并清空完整课程缓存 */
export function reloadContent(): Promise<ContentState> {
  clearFullCourses();
  return loadContent(true);
}

/* ─────────────────── 完整课程按需加载 ─────────────────── */

async function fetchCourseJson(courseId: string): Promise<unknown | null> {
  if (!COURSE_ID_RE.test(courseId)) return null;
  const encoded = encodeURIComponent(courseId);
  if (state.source === 'api') {
    try {
      const res = await fetch(`${API_BASE}/courses/${encoded}`);
      if (res.ok) return await res.json();
    } catch {
      /* 后端不可用 → 回退 builtin */
    }
  }
  try {
    const res = await fetch(`${ASSET_BASE}builtin/courses/${encoded}.json`);
    if (res.ok) return await res.json();
  } catch {
    /* ignore */
  }
  return null;
}

/** 加载一门完整课程（小节正文、题干、选项、测试）；结果按课程 id 缓存并去重 */
export function loadCourse(courseId: string | undefined | null): Promise<Course | null> {
  if (!courseId) return Promise.resolve(null);
  const cached = fullCourses.get(courseId);
  if (cached) return Promise.resolve(cached);
  if (failedCourses.has(courseId)) return Promise.resolve(null);
  const pending = fullCoursePromises.get(courseId);
  if (pending) return pending;

  const task = (async (): Promise<Course | null> => {
    // 目录尚未就绪时先等目录（决定数据来源：后端 API 或 builtin 静态资产）
    if (state.status === 'loading') {
      try {
        await loadContent();
      } catch {
        /* ignore */
      }
    }
    const data = await fetchCourseJson(courseId);
    if (!data || typeof data !== 'object' || !Array.isArray((data as Course).chapters)) {
      failedCourses.add(courseId);
      touchLoaded();
      return null;
    }
    const course = data as Course;
    registerFullCourse(course);
    touchLoaded();
    return course;
  })()
    .catch(() => {
      failedCourses.add(courseId);
      touchLoaded();
      return null;
    })
    .finally(() => {
      if (fullCoursePromises.get(courseId) === task) fullCoursePromises.delete(courseId);
    });

  fullCoursePromises.set(courseId, task);
  return task;
}

/** 批量确保课程已加载（如错题本按 mastery.courseId 预取） */
export async function ensureCoursesLoaded(courseIds: string[]): Promise<void> {
  const unique = Array.from(new Set(courseIds.filter(Boolean)));
  await Promise.all(unique.map((id) => loadCourse(id)));
}

export function getLoadedCourse(courseId: string | undefined): Course | undefined {
  return courseId ? fullCourses.get(courseId) : undefined;
}

/** 已加载完整课程中的习题（未加载返回 undefined） */
export function getLoadedExercise(
  exerciseId: string,
): { course: Course; chapter: Chapter; exercise: Exercise } | undefined {
  return fullExerciseMap.get(exerciseId);
}

/** 已加载完整课程中的小节（未加载返回 undefined） */
export function getLoadedLesson(
  lessonId: string,
): { course: Course; chapter: Chapter; lesson: Lesson } | undefined {
  return fullLessonMap.get(lessonId);
}

export interface CourseLoadResult {
  course: Course | null;
  meta: CatalogCourse | undefined;
  loading: boolean;
  error: boolean;
}

/**
 * 订阅并触发单门完整课程的按需加载。
 * - 目录尚在加载：loading=true（避免把「还没加载」误判为 404）
 * - 目录中不存在该课程：meta=undefined、loading=false（调用方渲染 NotFound）
 */
export function useCourse(courseId: string | undefined): CourseLoadResult {
  const content = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const meta = courseId ? courseMap.get(courseId) : undefined;
  const course = courseId ? fullCourses.get(courseId) ?? null : null;

  useEffect(() => {
    if (!courseId || fullCourses.has(courseId) || failedCourses.has(courseId)) return;
    void loadCourse(courseId);
  }, [courseId, content]);

  const error = Boolean(courseId && failedCourses.has(courseId));
  const loading = !course && !error && (content.status === 'loading' || Boolean(meta));
  return { course, meta, loading, error };
}

/* ─────────────────── 同步查询工具（目录 Map 索引） ─────────────────── */

export function getCourses(): CatalogCourse[] {
  return state.courses;
}

export function findCourseSync(id: string | undefined): CatalogCourse | undefined {
  return id ? courseMap.get(id) : undefined;
}

export function findChapterSync(courseId: string, chapterId: string): CatalogChapter | undefined {
  const entry = chapterMap.get(chapterId);
  if (entry && entry.course.id === courseId) return entry.chapter;
  return courseMap.get(courseId)?.chapters.find((c) => c.id === chapterId);
}

export function findLessonSync(
  lessonId: string,
): { course: CatalogCourse; chapter: CatalogChapter; lesson: CatalogLesson } | undefined {
  return lessonMap.get(lessonId);
}

export function findExerciseSync(
  exerciseId: string,
): { course: CatalogCourse; chapter: CatalogChapter; exercise: CatalogExercise } | undefined {
  return exerciseMap.get(exerciseId);
}

export function courseStatsSync(course: CatalogCourse | Course): CatalogStats {
  if ('stats' in course && course.stats) return course.stats;
  const byType: Record<string, number> = {};
  let lessons = 0;
  let exercises = 0;
  for (const ch of course.chapters) {
    lessons += ch.lessons.length;
    exercises += ch.exercises.length;
    for (const ex of ch.exercises) byType[ex.type] = (byType[ex.type] ?? 0) + 1;
  }
  return { lessons, exercises, byType };
}

export interface SiteStats {
  lessons: number;
  exercises: number;
  chapters: number;
  byType: Record<string, number>;
}

let siteStatsCache: { courses: CatalogCourse[]; value: SiteStats } | null = null;

export function siteStats(): SiteStats {
  if (siteStatsCache && siteStatsCache.courses === state.courses) return siteStatsCache.value;
  const acc: SiteStats = { lessons: 0, exercises: 0, chapters: 0, byType: {} };
  for (const c of state.courses) {
    const s = courseStatsSync(c);
    acc.lessons += s.lessons;
    acc.exercises += s.exercises;
    acc.chapters += c.chapters.length;
    for (const [k, v] of Object.entries(s.byType)) acc.byType[k] = (acc.byType[k] ?? 0) + v;
  }
  siteStatsCache = { courses: state.courses, value: acc };
  return acc;
}

/* ─────────────────── 后台写入 API ─────────────────── */

async function jsonFetch(url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.details?.length ? data.details.join('；') : data?.error || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export async function apiListCourses() {
  return jsonFetch(`${API_BASE}/courses`);
}

export async function apiGetCourse(id: string): Promise<Course> {
  return jsonFetch(`${API_BASE}/courses/${encodeURIComponent(id)}`);
}

export async function apiSaveCourse(course: Course): Promise<Course> {
  const data = await jsonFetch(`${API_BASE}/courses/${encodeURIComponent(course.id)}`, {
    method: 'PUT',
    body: JSON.stringify(course),
  });
  await reloadContent();
  return data.course as Course;
}

export async function apiCreateCourse(course: Course): Promise<Course> {
  const data = await jsonFetch(`${API_BASE}/courses`, {
    method: 'POST',
    body: JSON.stringify(course),
  });
  await reloadContent();
  return data.course as Course;
}

export async function apiDeleteCourse(id: string): Promise<void> {
  await jsonFetch(`${API_BASE}/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await reloadContent();
}

export async function apiSaveDomains(domains: Domain[]): Promise<void> {
  await jsonFetch(`${API_BASE}/domains`, { method: 'PUT', body: JSON.stringify(domains) });
  await reloadContent();
}

export async function apiExportContent() {
  return jsonFetch(`${API_BASE}/export`);
}

export async function apiImportContent(payload: unknown) {
  const data = await jsonFetch(`${API_BASE}/import`, { method: 'POST', body: JSON.stringify(payload) });
  await reloadContent();
  return data;
}

export type { CourseId };
