/**
 * 全站搜索：纯前端内存索引（课程 / 章节 / 知识点 / 习题）。
 *
 * 设计：
 *  - 惰性构建并按 `courses` 引用缓存（内容更新时自动重建）；
 *  - 查询按空白切分为 token，多 token 取 AND；
 *  - 评分：标题精确 > 前缀 > 子串 > 标签 > 正文；类型有轻微权重；
 *  - 不依赖后端与第三方搜索库，结果由 UI 用 React 节点高亮。
 */

import type { Course, Domain, Exercise } from '../types';

export type SearchResultType = 'course' | 'chapter' | 'lesson' | 'exercise';

export interface SearchResult {
  id: string;
  type: SearchResultType;
  courseId: string;
  chapterId?: string;
  lessonId?: string;
  exerciseId?: string;
  title: string;
  subtitle: string;
  snippet: string;
  score: number;
}

export interface SearchDoc {
  id: string;
  type: SearchResultType;
  courseId: string;
  chapterId?: string;
  lessonId?: string;
  exerciseId?: string;
  title: string;
  subtitle: string;
  snippet: string;
  titleNorm: string;
  bodyNorm: string;
  tagsNorm: string;
}

export const TYPE_LABEL: Record<SearchResultType, string> = {
  course: '课程',
  chapter: '章节',
  lesson: '知识点',
  exercise: '习题',
};

const TYPE_BOOST: Record<SearchResultType, number> = {
  course: 10,
  chapter: 6,
  lesson: 4,
  exercise: 2,
};

const TYPE_ORDER: Record<SearchResultType, number> = {
  course: 0,
  chapter: 1,
  lesson: 2,
  exercise: 3,
};

const EXERCISE_TYPE_LABEL: Record<Exercise['type'], string> = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  fill: '填空',
  code: '编程',
  sql: 'SQL',
  open: '简答',
};

/** 去除 Markdown 语法，得到用于检索与摘要的纯文本 */
export function stripMarkdown(input: string): string {
  return (input || '')
    .replace(/```[^\n]*\n?/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 查询分词：小写归一化 + 空白切分 + 去重 */
export function tokenize(query: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of (query || '').toLocaleLowerCase('zh-CN').split(/\s+/)) {
    const t = raw.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function makeSnippet(text: string, tokens: string[], maxLen = 110): string {
  const plain = stripMarkdown(text);
  if (!plain) return '';
  if (tokens.length) {
    const lower = plain.toLocaleLowerCase('zh-CN');
    let hit = -1;
    for (const t of tokens) {
      const i = lower.indexOf(t);
      if (i >= 0 && (hit < 0 || i < hit)) hit = i;
    }
    if (hit >= 0) {
      const start = Math.max(0, hit - 28);
      const end = Math.min(plain.length, start + maxLen);
      return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
    }
  }
  return plain.length > maxLen ? `${plain.slice(0, maxLen)}…` : plain;
}

function truncate(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

function norm(text: string): string {
  return (text || '').toLocaleLowerCase('zh-CN');
}

/** 构建搜索索引（纯函数，便于测试） */
export function buildSearchIndex(courses: Course[], domains: Domain[] = []): SearchDoc[] {
  const domainTitle = new Map(domains.map((d) => [d.id, d.title]));
  const docs: SearchDoc[] = [];

  for (const course of courses) {
    const dTitle = domainTitle.get(course.domainId ?? 'data') ?? '';
    const courseSubtitle = [dTitle, course.subtitle].filter(Boolean).join(' · ');
    const courseBody = [course.title, course.subtitle, course.description, course.targetAudience, ...course.chapters.map((c) => c.title)].join(' ');
    docs.push({
      id: `course:${course.id}`,
      type: 'course',
      courseId: course.id,
      title: course.title,
      subtitle: courseSubtitle || '课程',
      snippet: makeSnippet(course.description || course.subtitle || '', []),
      titleNorm: norm(course.title),
      bodyNorm: norm(courseBody),
      tagsNorm: norm(`${course.id} ${course.seriesId ?? ''}`),
    });

    for (const chapter of course.chapters) {
      const chapterBody = [chapter.title, chapter.goal, course.title].join(' ');
      docs.push({
        id: `chapter:${course.id}:${chapter.id}`,
        type: 'chapter',
        courseId: course.id,
        chapterId: chapter.id,
        title: chapter.title,
        subtitle: course.title,
        snippet: makeSnippet(chapter.goal || '', []),
        titleNorm: norm(chapter.title),
        bodyNorm: norm(chapterBody),
        tagsNorm: norm(chapter.id),
      });

      for (const lesson of chapter.lessons) {
        const tips = (lesson.tips ?? []).map((t) => t.text).join(' ');
        const lessonBody = [lesson.title, lesson.content, tips, chapter.title, course.title].join(' ');
        docs.push({
          id: `lesson:${course.id}:${chapter.id}:${lesson.id}`,
          type: 'lesson',
          courseId: course.id,
          chapterId: chapter.id,
          lessonId: lesson.id,
          title: lesson.title,
          subtitle: `${course.title} · ${chapter.title}`,
          snippet: makeSnippet(lesson.content || tips || '', []),
          titleNorm: norm(lesson.title),
          bodyNorm: norm(lessonBody),
          tagsNorm: norm(lesson.id),
        });
      }

      for (const ex of chapter.exercises) {
        const q = stripMarkdown(ex.question);
        const typeLabel = EXERCISE_TYPE_LABEL[ex.type] ?? '习题';
        const optionsText =
          'options' in ex && Array.isArray(ex.options) ? ex.options.map((o) => o.text).join(' ') : '';
        const exBody = [q, ex.explanation ?? '', optionsText, (ex.tags ?? []).join(' '), chapter.title, course.title].join(' ');
        docs.push({
          id: `exercise:${course.id}:${chapter.id}:${ex.id}`,
          type: 'exercise',
          courseId: course.id,
          chapterId: chapter.id,
          exerciseId: ex.id,
          title: truncate(q || '习题', 46),
          subtitle: `${course.title} · ${chapter.title} · ${typeLabel}`,
          snippet: makeSnippet(q, []),
          titleNorm: norm(q),
          bodyNorm: norm(exBody),
          tagsNorm: norm((ex.tags ?? []).join(' ')),
        });
      }
    }
  }

  return docs;
}

function scoreDoc(doc: SearchDoc, tokens: string[]): number {
  let score = 0;
  for (const t of tokens) {
    let hit = false;
    if (doc.titleNorm === t) {
      score += 120;
      hit = true;
    } else if (doc.titleNorm.startsWith(t)) {
      score += 80;
      hit = true;
    } else if (doc.titleNorm.includes(t)) {
      score += 55;
      hit = true;
    }
    if (doc.tagsNorm.includes(t)) {
      score += 30;
      hit = true;
    }
    if (doc.bodyNorm.includes(t)) {
      score += 15;
      hit = true;
    }
    if (!hit) return 0; // 多 token AND
  }
  if (tokens.length && tokens.every((t) => doc.titleNorm.includes(t))) score += 40;
  score += TYPE_BOOST[doc.type];
  return score;
}

/** 在索引上执行查询；空查询返回空数组 */
export function searchIndex(index: SearchDoc[], query: string, perTypeLimit = 8): SearchResult[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [];

  const scored: { doc: SearchDoc; score: number }[] = [];
  for (const doc of index) {
    const score = scoreDoc(doc, tokens);
    if (score > 0) scored.push({ doc, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      TYPE_ORDER[a.doc.type] - TYPE_ORDER[b.doc.type] ||
      a.doc.title.localeCompare(b.doc.title, 'zh-CN'),
  );

  const counts: Record<SearchResultType, number> = { course: 0, chapter: 0, lesson: 0, exercise: 0 };
  const out: SearchResult[] = [];
  for (const { doc, score } of scored) {
    if (counts[doc.type] >= perTypeLimit) continue;
    counts[doc.type] += 1;
    out.push({
      id: doc.id,
      type: doc.type,
      courseId: doc.courseId,
      chapterId: doc.chapterId,
      lessonId: doc.lessonId,
      exerciseId: doc.exerciseId,
      title: doc.title,
      subtitle: doc.subtitle,
      snippet: makeSnippet(doc.snippet, tokens),
      score,
    });
  }
  return out;
}

/* ───────────── 惰性缓存 ───────────── */

let cache: { courses: Course[]; domains: Domain[]; index: SearchDoc[] } | null = null;

/** 获取（惰性构建的）索引；`courses` 或 `domains` 引用变化时重建 */
export function getSearchIndex(courses: Course[], domains: Domain[] = []): SearchDoc[] {
  if (cache && cache.courses === courses && cache.domains === domains) return cache.index;
  const index = buildSearchIndex(courses, domains);
  cache = { courses, domains, index };
  return index;
}

/** 一步查询（自动复用缓存索引） */
export function searchCourses(courses: Course[], query: string, domains: Domain[] = []): SearchResult[] {
  return searchIndex(getSearchIndex(courses, domains), query);
}

/** 结果跳转地址 */
export function resultHref(r: Pick<SearchResult, 'type' | 'courseId' | 'chapterId' | 'lessonId' | 'exerciseId'>): string {
  if (r.type === 'course') return `/course/${r.courseId}`;
  if (r.type === 'chapter') return `/course/${r.courseId}/chapter/${r.chapterId}`;
  if (r.type === 'lesson') return `/course/${r.courseId}/chapter/${r.chapterId}?lesson=${encodeURIComponent(r.lessonId ?? '')}`;
  return `/practice/${r.courseId}/${r.chapterId}?exercise=${encodeURIComponent(r.exerciseId ?? '')}`;
}
