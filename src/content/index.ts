/**
 * 课程内容访问入口（内置 TS 内容，供 Node 校验 / 同步脚本使用）。
 *
 * 注意（Phase 3）：应用运行时已改为 `src/store/contentStore.ts` 的轻目录 +
 * 按需加载完整课程（数据源为 content-data JSON），应用代码不再导入本文件，
 * 以免把 ~20MB 课程内容打进首屏 JS。
 */

import type { Course, CourseId, Chapter, Domain, Exercise, Lesson } from '../types';
import { applyCourseMeta } from '../data/courseMeta';
import {
  pythonCourse,
  pandasCourse,
  sqlCourse,
  excelCourse,
  vizCourse,
  methodologyCourse,
  bizAnalysisCourse,
  algoCourse,
  LLM_COURSES,
  MINING_COURSES,
  AI_AUTO_COURSES,
  PAPER_COURSES,
  QUANT_COURSES,
  CS146S_COURSES,
  webCrawlingCourse,
} from './courses';
import statsFoundationsJson from '../../content-data/courses/stats-foundations.json';
import domainsJson from '../../content-data/domains.json';
import causalInferenceJson from '../../content-data/courses/causal-inference.json';
import financialStatementsJson from '../../content-data/courses/financial-statements.json';
import dbtAnalyticsEngineeringJson from '../../content-data/courses/dbt-analytics-engineering.json';
import airflowDataEngineeringJson from '../../content-data/courses/airflow-data-engineering.json';
import pythonFoundationsDataJson from '../../content-data/courses/python-foundations-data.json';
import pythonEngineeringPracticesJson from '../../content-data/courses/python-engineering-practices.json';
import pythonLlmApplicationsJson from '../../content-data/courses/python-llm-applications.json';
import pythonAgentDevelopmentJson from '../../content-data/courses/python-agent-development.json';
import mlFoundationsJson from '../../content-data/courses/ml-foundations.json';
import mlMathJson from '../../content-data/courses/ml-math.json';
import mlPythonDataJson from '../../content-data/courses/ml-python-data.json';
import { mlClassicalAlgorithmsCourse } from './chapters/ml-classical';
import mlEngineeringJson from '../../content-data/courses/ml-engineering.json';
import mlDeepLearningJson from '../../content-data/courses/ml-deep-learning.json';
import mlTransformerLlmJson from '../../content-data/courses/ml-transformer-llm.json';
import mlLlmApplicationsJson from '../../content-data/courses/ml-llm-applications.json';

const FOUNDATION_COURSES: Course[] = [
  statsFoundationsJson as unknown as Course,
  causalInferenceJson as unknown as Course,
  financialStatementsJson as unknown as Course,
  dbtAnalyticsEngineeringJson as unknown as Course,
  airflowDataEngineeringJson as unknown as Course,
  pythonFoundationsDataJson as unknown as Course,
  pythonEngineeringPracticesJson as unknown as Course,
  pythonLlmApplicationsJson as unknown as Course,
  pythonAgentDevelopmentJson as unknown as Course,
  mlFoundationsJson as unknown as Course,
  mlMathJson as unknown as Course,
  mlPythonDataJson as unknown as Course,
  // Phase 4 子阶段 ②：ml-classical-algorithms 改由 TS 章节源组装（src/content/chapters/ml-classical）
  mlClassicalAlgorithmsCourse,
  mlEngineeringJson as unknown as Course,
  mlDeepLearningJson as unknown as Course,
  mlTransformerLlmJson as unknown as Course,
  mlLlmApplicationsJson as unknown as Course,
];

/** 组装阶段的内置课程（尚未合并课程元数据） */
const RAW_COURSES: Course[] = [
  pythonCourse,
  pandasCourse,
  sqlCourse,
  excelCourse,
  vizCourse,
  methodologyCourse,
  bizAnalysisCourse,
  algoCourse,
  ...MINING_COURSES,
  ...AI_AUTO_COURSES,
  ...PAPER_COURSES,
  ...LLM_COURSES,
  ...QUANT_COURSES,
  ...FOUNDATION_COURSES,
  ...CS146S_COURSES,
  webCrawlingCourse,
];

/** 内置课程（离线回退与校验脚本使用）：统一合并 src/data/courseMeta.ts 的 role / equivalentTo / universityRef */
export const COURSES: Course[] = RAW_COURSES.map(applyCourseMeta);

/** 全部课程（内置 TS 内容） */
export function getCourses(): Course[] {
  return COURSES;
}

export function getCourseMap(): Record<CourseId, Course> {
  return getCourses().reduce(
    (acc, c) => {
      acc[c.id] = c;
      return acc;
    },
    {} as Record<CourseId, Course>,
  );
}

export function findCourse(id: string | undefined): Course | undefined {
  return id ? COURSES.find((c) => c.id === id) : undefined;
}

export function findChapter(courseId: string, chapterId: string): Chapter | undefined {
  return findCourse(courseId)?.chapters.find((c) => c.id === chapterId);
}

export function findLesson(lessonId: string): { course: Course; chapter: Chapter; lesson: Lesson } | undefined {
  for (const course of getCourses()) {
    for (const chapter of course.chapters) {
      const lesson = chapter.lessons.find((l) => l.id === lessonId);
      if (lesson) return { course, chapter, lesson };
    }
  }
  return undefined;
}

export function findExercise(exerciseId: string): { course: Course; chapter: Chapter; exercise: Exercise } | undefined {
  for (const course of getCourses()) {
    for (const chapter of course.chapters) {
      const exercise = chapter.exercises.find((e) => e.id === exerciseId);
      if (exercise) return { course, chapter, exercise };
    }
  }
  return undefined;
}

export interface Stats {
  lessons: number;
  exercises: number;
  byType: Record<string, number>;
}

export function courseStats(course: Course): Stats {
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

export function siteStats() {
  return getCourses().reduce(
    (acc, c) => {
      const s = courseStats(c);
      acc.lessons += s.lessons;
      acc.exercises += s.exercises;
      acc.chapters += c.chapters.length;
      Object.entries(s.byType).forEach(([k, v]) => (acc.byType[k] = (acc.byType[k] ?? 0) + v));
      return acc;
    },
    { lessons: 0, exercises: 0, chapters: 0, byType: {} as Record<string, number> },
  );
}

/** 按学科对课程分组 */
export function coursesByDomain(): { domainId: string; courses: Course[] }[] {
  const domains = domainsJson as unknown as Domain[];
  const map = new Map<string, Course[]>();
  for (const c of getCourses()) {
    const d = c.domainId ?? 'data';
    if (!map.has(d)) map.set(d, []);
    map.get(d)!.push(c);
  }
  return domains
    .filter((d) => map.has(d.id))
    .map((d) => ({ domainId: d.id, courses: map.get(d.id)! }));
}

/** 内容校验（脚本与后台使用） */
export function validateContent(courses: Course[] = getCourses()): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const add = (id: string, label: string) => {
    if (ids.has(id)) errors.push(`${label} id 重复：${id}`);
    ids.add(id);
  };
  const courseIds = new Set(courses.map((c) => c.id));
  const validRoles = new Set(['core', 'track', 'quick']);
  for (const course of courses) {
    add(course.id, '课程');
    // 课程元数据（可选字段；出现时必须合法）
    if (course.role !== undefined && !validRoles.has(course.role)) {
      errors.push(`课程 role 非法：${course.id}（${String(course.role)}）`);
    }
    if (course.equivalentTo !== undefined) {
      if (!Array.isArray(course.equivalentTo) || course.equivalentTo.length === 0) {
        errors.push(`课程 equivalentTo 必须是非空数组：${course.id}`);
      } else {
        const seen = new Set<string>();
        for (const eq of course.equivalentTo) {
          const target = eq?.courseId;
          if (typeof target !== 'string' || !courseIds.has(target)) {
            errors.push(`课程 ${course.id}.equivalentTo 指向不存在的课程：${String(target)}`);
          } else if (target === course.id) {
            errors.push(`课程 ${course.id}.equivalentTo 不能指向自身`);
          } else if (seen.has(target)) {
            errors.push(`课程 ${course.id}.equivalentTo 重复：${target}`);
          }
          if (typeof target === 'string') seen.add(target);
          if (eq?.reason !== undefined && (typeof eq.reason !== 'string' || !eq.reason.trim())) {
            errors.push(`课程 ${course.id}.equivalentTo 的 reason 必须是非空字符串`);
          }
        }
      }
    }
    if (course.universityRef !== undefined) {
      const ref = course.universityRef;
      if (!ref || typeof ref !== 'object' || Array.isArray(ref)) {
        errors.push(`课程 universityRef 必须是对象：${course.id}`);
      } else {
        if (typeof ref.university !== 'string' || !ref.university.trim()) {
          errors.push(`课程 ${course.id}.universityRef.university 不能为空`);
        }
        if (typeof ref.course !== 'string' || !ref.course.trim()) {
          errors.push(`课程 ${course.id}.universityRef.course 不能为空`);
        }
        if (ref.textbook !== undefined && (typeof ref.textbook !== 'string' || !ref.textbook.trim())) {
          errors.push(`课程 ${course.id}.universityRef.textbook 必须是非空字符串`);
        }
        if (ref.url !== undefined && (typeof ref.url !== 'string' || !/^https:\/\//.test(ref.url))) {
          errors.push(`课程 ${course.id}.universityRef.url 必须以 https:// 开头`);
        }
      }
    }
    course.chapters.forEach((ch) => {
      add(ch.id, '章节');
      ch.lessons.forEach((l) => add(l.id, '小节'));
      ch.exercises.forEach((e) => {
        add(e.id, '习题');
        if (e.type === 'fill' && !e.blanks?.length) errors.push(`填空题缺少答案：${e.id}`);
        if (e.type === 'code' && !e.tests) errors.push(`编程题缺少测试：${e.id}`);
        if (e.type === 'sql' && !e.referenceSql) errors.push(`SQL 题缺少参考查询：${e.id}`);
        if ((e.type === 'single' || e.type === 'multiple') && !e.options?.length) errors.push(`选择题缺少选项：${e.id}`);
        if (
          (e.type === 'single' || e.type === 'multiple') &&
          e.options?.some((o) => typeof o?.text !== 'string' || !o.text.trim())
        ) {
          errors.push(`选择题选项缺少 text：${e.id}`);
        }
        if (
          e.hints !== undefined &&
          (!Array.isArray(e.hints) ||
            e.hints.length !== 3 ||
            e.hints.some((h) => typeof h !== 'string' || !h.trim() || h.length > 2000))
        ) {
          errors.push(`习题 hints 必须是 3 条非空且不超过 2000 字的提示：${e.id}`);
        }
      });
    });
  }
  return errors;
}
