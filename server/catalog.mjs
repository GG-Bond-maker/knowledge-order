/**
 * 轻目录（Catalog）构建器
 *
 * 只包含前端渲染「首页 / 侧栏 / 大屏 / 统计 / 学习地图 / 计划 / 复习队列」所需的
 * 元数据：课程信息、章节标题与目标、小节标题、习题 id / 类型 / 难度。
 * 不包含小节正文、题干、解析、选项与测试脚本（这些由按需加载的完整课程 JSON 提供）。
 *
 * 被 server/index.mjs（GET /api/catalog）与 Vite 内置兜底插件共同使用，
 * 保证「后端 API」与「无后端离线兜底」的目录完全同源。
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 课程 id 只允许安全字符（与 server/index.mjs 保持一致） */
export const COURSE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,99}$/i;

export const CATALOG_VERSION = 2;

/* ─────────────────── 题目标签过滤（与 src/utils/tagFilter.ts 同口径） ───────────────────
 * 服务端 ESM 无法直接加载 TS 模块，这里内联同一套规则；
 * scripts/phase4-guards.mjs 会在同一组样例上逐项比对两处结果，防止口径漂移。
 * ─────────────────────────────────────────────────────────────────────────────── */

const GENERIC_TAGS = new Set([
  '开放题', '填空题', '判断题', '多选题', '单选题', '选择题', '简答题', '代码题', '编程题', '计算题',
  '分析题', '应用题', '概念题', '综合题', '基础题', '练习', '习题', '题目', '好问题', '单选', '多选',
  '判断', '填空', '简答', '编程', '代码', '综合', '综合分析', '综合操作', '综合大作业', '端到端实战',
  '概念', '概念辨析', '基础', '基础概念', '基本概念', '核心概念', '基础知识', '编程实操', '编程实战',
  '代码实战', '代码实现', '算法实战', 'python编程', 'sql', 'sql题', 'open', 'code', 'single',
  'multiple', 'judge', 'fill', 'other', 'misc', 'question', 'exercise',
]);

/** 有效标签：去空白后长度 2–32，非纯数字/标点，非题型通用词，非章节 id（如 web-crawling-c11） */
export function isUsefulTag(tag) {
  if (typeof tag !== 'string') return false;
  const t = tag.trim();
  if (t.length < 2 || t.length > 32) return false;
  if (GENERIC_TAGS.has(t) || GENERIC_TAGS.has(t.toLowerCase())) return false;
  if (/^[\d\s.,%/+-]+$/.test(t)) return false;
  if (/^[a-z][a-z0-9-]*-(?:c|ch|l|e|ex|q)\d+$/i.test(t)) return false;
  return true;
}

/** 过滤出有效标签（去重、保持原顺序、最多 limit 个） */
export function filterUsefulTags(tags, limit = 3) {
  if (!Array.isArray(tags)) return [];
  const out = [];
  for (const tag of tags) {
    if (!isUsefulTag(tag)) continue;
    const t = tag.trim();
    if (out.includes(t)) continue;
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

/** 题目目录投影：id / 类型 / 难度 + 归一小节 id（兼容旧蛇形键）+ 最多 3 个有效 tag */
export function toCatalogExercise(e) {
  const proj = { id: e.id, type: e.type, difficulty: e.difficulty };
  const rawLesson = e.relatedLessonId ?? e.related_lesson_id;
  if (typeof rawLesson === 'string' && rawLesson.trim()) proj.relatedLessonId = rawLesson.trim();
  const tags = filterUsefulTags(e.tags, 3);
  if (tags.length) proj.tags = tags;
  return proj;
}

/** 读取学科列表；文件缺失或损坏时返回空数组 */
export function readDomains(domainsFile) {
  try {
    if (!existsSync(domainsFile)) return [];
    const parsed = JSON.parse(readFileSync(domainsFile, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error(`学科文件解析失败：${domainsFile}`, e instanceof Error ? e.message : e);
    return [];
  }
}

/** 把一门完整课程裁剪为目录条目 */
export function toCatalogCourse(c) {
  const byType = {};
  let lessons = 0;
  let exercises = 0;
  const chapters = (Array.isArray(c.chapters) ? c.chapters : []).map((ch, idx) => {
    const chLessons = (Array.isArray(ch.lessons) ? ch.lessons : []).map((l) => ({ id: l.id, title: l.title }));
    lessons += chLessons.length;
    const chExercises = (Array.isArray(ch.exercises) ? ch.exercises : []).map((e) => {
      exercises += 1;
      byType[e.type] = (byType[e.type] ?? 0) + 1;
      return toCatalogExercise(e);
    });
    return {
      id: ch.id,
      order: typeof ch.order === 'number' ? ch.order : idx,
      title: ch.title,
      goal: ch.goal ?? '',
      lessons: chLessons,
      exercises: chExercises,
      ...(ch.miniProject && typeof ch.miniProject === 'object' ? { hasMiniProject: true } : {}),
    };
  });
  return {
    id: c.id,
    title: c.title,
    subtitle: c.subtitle ?? '',
    description: c.description ?? '',
    icon: c.icon,
    color: c.color,
    domainId: c.domainId,
    seriesId: c.seriesId,
    prerequisites: Array.isArray(c.prerequisites) ? c.prerequisites : [],
    targetAudience: c.targetAudience ?? '',
    estimatedHours: c.estimatedHours ?? 0,
    role: c.role,
    track: c.track,
    level: c.level,
    outcomes: Array.isArray(c.outcomes) ? c.outcomes : undefined,
    status: c.status === 'published' || c.status === 'draft' ? c.status : 'published',
    ...(c.capstoneProject && typeof c.capstoneProject === 'object' ? { hasCapstone: true } : {}),
    equivalentTo: Array.isArray(c.equivalentTo) ? c.equivalentTo : undefined,
    universityRef: c.universityRef && typeof c.universityRef === 'object' ? c.universityRef : undefined,
    source: c.source,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    stats: { lessons, exercises, byType },
    chapters,
  };
}

/**
 * 从 content-data 目录构建目录。
 * 解析失败的课程文件会被跳过并记录日志（与 GET /api/courses 的 broken 标记语义一致）。
 */
export function buildCatalog({ coursesDir, domainsFile }) {
  const domains = readDomains(domainsFile);
  const courses = [];
  if (existsSync(coursesDir)) {
    for (const f of readdirSync(coursesDir).filter((name) => name.endsWith('.json'))) {
      try {
        const c = JSON.parse(readFileSync(join(coursesDir, f), 'utf8'));
        if (!c || typeof c !== 'object' || !c.id) {
          console.error(`课程文件缺少 id：${f}`);
          continue;
        }
        courses.push(toCatalogCourse(c));
      } catch (e) {
        console.error(`课程文件解析失败：${f}`, e instanceof Error ? e.message : e);
      }
    }
  }
  return { version: CATALOG_VERSION, generatedAt: Date.now(), domains, courses };
}
