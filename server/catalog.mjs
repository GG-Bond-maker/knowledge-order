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
      return { id: e.id, type: e.type, difficulty: e.difficulty };
    });
    return {
      id: ch.id,
      order: typeof ch.order === 'number' ? ch.order : idx,
      title: ch.title,
      goal: ch.goal ?? '',
      lessons: chLessons,
      exercises: chExercises,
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
