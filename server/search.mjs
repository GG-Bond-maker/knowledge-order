/**
 * 服务端全站搜索索引（与 src/search/searchIndex.ts 同构、同打分规则）
 *
 * - buildSearchDocs(courses, domains)：把完整课程裁剪为轻量文档（SearchDoc）
 * - searchDocs(docs, query, perTypeLimit)：多 token AND + 标题/标签/正文加权
 *
 * 结果同时用于：
 *   1. GET /api/search（有后端时实时检索）
 *   2. dist/builtin/search-index.json（无后端时前端懒加载后调用同一套 searchIndex()）
 */

const TYPE_BOOST = { course: 10, chapter: 6, lesson: 4, exercise: 2 };
const TYPE_ORDER = { course: 0, chapter: 1, lesson: 2, exercise: 3 };
const EXERCISE_TYPE_LABEL = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  fill: '填空',
  code: '编程',
  sql: 'SQL',
  open: '简答',
};

export function stripMarkdown(input) {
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

export function tokenize(query) {
  const seen = new Set();
  const out = [];
  for (const raw of (query || '').toLocaleLowerCase('zh-CN').split(/\s+/)) {
    const t = raw.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function makeSnippet(text, tokens, maxLen = 110) {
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

function truncate(text, maxLen) {
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

function norm(text) {
  return (text || '').toLocaleLowerCase('zh-CN');
}

/** 构建搜索文档（与客户端 buildSearchIndex 输出同构） */
export function buildSearchDocs(courses, domains = []) {
  const domainTitle = new Map((domains || []).map((d) => [d.id, d.title]));
  const docs = [];

  for (const course of courses) {
    const dTitle = domainTitle.get(course.domainId ?? 'data') ?? '';
    const courseSubtitle = [dTitle, course.subtitle].filter(Boolean).join(' · ');
    const chapters = Array.isArray(course.chapters) ? course.chapters : [];
    const courseBody = [
      course.title,
      course.subtitle,
      course.description,
      course.targetAudience,
      ...chapters.map((c) => c.title),
    ].join(' ');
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

    for (const chapter of chapters) {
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

      for (const lesson of Array.isArray(chapter.lessons) ? chapter.lessons : []) {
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

      for (const ex of Array.isArray(chapter.exercises) ? chapter.exercises : []) {
        const q = stripMarkdown(ex.question);
        const typeLabel = EXERCISE_TYPE_LABEL[ex.type] ?? '习题';
        const optionsText =
          Array.isArray(ex.options) && ex.options.length ? ex.options.map((o) => o.text).join(' ') : '';
        const exBody = [
          q,
          ex.explanation ?? '',
          optionsText,
          (ex.tags ?? []).join(' '),
          chapter.title,
          course.title,
        ].join(' ');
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

function scoreDoc(doc, tokens) {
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
    if (!hit) return 0;
  }
  if (tokens.length && tokens.every((t) => doc.titleNorm.includes(t))) score += 40;
  score += TYPE_BOOST[doc.type] ?? 0;
  return score;
}

/** 在文档集合上执行查询；空查询返回空数组 */
export function searchDocs(docs, query, perTypeLimit = 8) {
  const tokens = tokenize(query);
  if (!tokens.length) return [];

  const scored = [];
  for (const doc of docs) {
    const score = scoreDoc(doc, tokens);
    if (score > 0) scored.push({ doc, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      TYPE_ORDER[a.doc.type] - TYPE_ORDER[b.doc.type] ||
      a.doc.title.localeCompare(b.doc.title, 'zh-CN'),
  );

  const counts = { course: 0, chapter: 0, lesson: 0, exercise: 0 };
  const out = [];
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
