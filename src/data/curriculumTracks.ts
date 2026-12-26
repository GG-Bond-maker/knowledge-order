/**
 * 首页五大学习路线蓝图（阶段 2）
 *
 * 按任务书第五节组织：
 *   1. 公共基础：Python
 *   2. 数据分析：Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法（进阶：因果推断、业务实战）
 *   3. AI 应用开发：Python 工程实践 → 大模型调用 → RAG → Agent → 部署与评测
 *   4. 大模型原理：数学基础 → 机器学习 → 深度学习 → Transformer → 手写大模型
 *   5. 选修：量化、爬虫、算法、数据挖掘、论文导读等
 */
import type { CourseId, CourseTrack } from '../types';

export interface CurriculumTrackDef {
  id: CourseTrack;
  title: string;
  icon: string;
  color: string;
  description: string;
  /** 推荐顺序展示的课程 id */
  courseIds: CourseId[];
}

export const CURRICULUM_TRACKS: CurriculumTrackDef[] = [
  {
    id: 'foundation',
    title: '公共基础',
    icon: '🧱',
    color: '#0ea5e9',
    description: '所有技术方向的起点：零基础学透 Python 语言、调试与测试基础（阶段 3 样板课）。',
    courseIds: ['python'],
  },
  {
    id: 'data-analysis',
    title: '数据分析',
    icon: '📊',
    color: '#2f6bff',
    description: 'Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法，进阶衔接因果推断与电商实战。',
    courseIds: ['excel', 'sql', 'pandas', 'viz', 'stats-foundations', 'methodology', 'causal-inference', 'biz-analysis'],
  },
  {
    id: 'ai-app',
    title: 'AI 应用开发',
    icon: '⚡',
    color: '#f97316',
    description: 'Python 工程实践 → 大模型调用 → RAG → Agent → 部署与评测，从脚本到可上线应用。',
    courseIds: ['python-engineering-practices', 'python-llm-applications', 'llm-b1', 'llm-b2', 'llm-b3'],
  },
  {
    id: 'llm-theory',
    title: '大模型原理',
    icon: '🧠',
    color: '#6366f1',
    description: '数学基础 → 机器学习 → 深度学习 → Transformer → 手写大模型，透彻理解底层机制。',
    courseIds: ['ml-math', 'ml-foundations', 'ml-classical-algorithms', 'ml-deep-learning', 'ml-transformer-llm', 'llm-a1'],
  },
  {
    id: 'elective',
    title: '选修',
    icon: '🧭',
    color: '#10b981',
    description: '量化、爬虫、算法、数据挖掘、论文导读、数据工程与 AI 原生软件工程等专题方向。',
    courseIds: [
      'quant-xquant',
      'web-crawling',
      'algo',
      'mining-prep',
      'paper-foundation',
      'dbt-analytics-engineering',
      'airflow-data-engineering',
      'financial-statements',
      'cs146s-w1',
    ],
  },
];
