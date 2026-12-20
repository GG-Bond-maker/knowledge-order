/**
 * 三大主线学习路线（Phase 4）
 *
 *  - Python 主线：python-foundations-data → python-engineering-practices → python-llm-applications → python-agent-development
 *  - 数据分析主线：python → pandas → sql → stats-foundations → viz → methodology → causal-inference → biz-analysis
 *  - AI 主线：ml-math → ml-python-data → ml-foundations → ml-classical-algorithms
 *            → ml-deep-learning → deep-learning → ml-transformer-llm → llm-a1 → llm-a2 → llm-a3
 *            → llm-b4 → llm-b1 → llm-b2 → llm-b3
 *
 * 约束（由 scripts/phase4-guards.mjs 断言）：
 *  - 每条主线内 courseId 不重复、均存在于 COURSE_META 且 role === 'core'；
 *  - AI 主线中 llm-a1 的真实前置 deep-learning 位于其之前；
 *  - 只保存课程 id，不在数据里写任何展示用原始 id（标题从目录取）。
 *
 * 本文件会被 phase4-guards.mjs 单独打包，请保持纯数据、无副作用。
 */
import type { CourseId } from '../types';

export interface TrackStep {
  courseId: CourseId;
  /** 阶段分组（如「语言核心」「数理与工具地基」），在路线图上作为小标签展示 */
  group: string;
  /** 一句话说明这一站学什么 / 跳过建议 */
  note?: string;
}

export interface MainTrack {
  id: 'python' | 'data' | 'ai';
  title: string;
  icon: string;
  color: string;
  /** 这条主线最终要把你带到哪里 */
  goal: string;
  steps: TrackStep[];
}

export const MAIN_TRACKS: MainTrack[] = [
  {
    id: 'python',
    title: 'Python 主线',
    icon: '🐍',
    color: '#0ea5e9',
    goal: '从零基础语法到工程化、LLM 应用与 Agent 开发：4 站走完，具备用 Python 做 AI 开发的完整工程能力。',
    steps: [
      {
        courseId: 'python-foundations-data',
        group: '语言核心',
        note: '解释器模型、语法与数据结构、文件与异常、NumPy / pandas 数据清洗',
      },
      {
        courseId: 'python-engineering-practices',
        group: '工程化',
        note: '模块与包、类型标注、测试、日志与项目结构，把脚本写成可维护的工程',
      },
      {
        courseId: 'python-llm-applications',
        group: 'LLM 应用',
        note: 'Prompt、向量检索与 API 编排，写出可用的 LLM 应用',
      },
      {
        courseId: 'python-agent-development',
        group: 'Agent 开发',
        note: '工具调用、记忆、规划与多 Agent 协作，构建能自主完成任务的 Agent',
      },
    ],
  },
  {
    id: 'data',
    title: '数据分析主线',
    icon: '📊',
    color: '#2f6bff',
    goal: '从 Python / pandas / SQL 工具，到统计、可视化、分析方法与因果推断，最后以业务实战收官。',
    steps: [
      {
        courseId: 'python',
        group: '编程与数据',
        note: 'Python 语法与数据分析入门；已学完 Python 主线地基课可跳过',
      },
      {
        courseId: 'pandas',
        group: '编程与数据',
        note: 'DataFrame 清洗、分组聚合、多表合并与时间序列',
      },
      {
        courseId: 'sql',
        group: '数据库',
        note: 'SELECT / JOIN / 窗口函数与查询思维',
      },
      {
        courseId: 'stats-foundations',
        group: '统计与可视化',
        note: '概率分布、抽样、假设检验与置信区间',
      },
      {
        courseId: 'viz',
        group: '统计与可视化',
        note: '图表选型、视觉编码与结论表达',
      },
      {
        courseId: 'methodology',
        group: '分析方法',
        note: '问题定义、指标体系、归因与结论表达',
      },
      {
        courseId: 'causal-inference',
        group: '因果与实验',
        note: '潜在结果、DAG、A/B 实验与准实验设计',
      },
      {
        courseId: 'biz-analysis',
        group: '实战收官',
        note: '端到端业务分析项目，把前面所有工具串成一条分析链路',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI 主线',
    icon: '🧠',
    color: '#4f46e5',
    goal: '数理地基 → 经典机器学习 → 深度学习 → Transformer 与大模型 → 后训练 → 应用部署；跨越「机器学习」与「人工智能」两个学科。',
    steps: [
      {
        courseId: 'ml-math',
        group: '数理与工具地基',
        note: '线性代数、概率统计与微积分，读懂模型公式的前提',
      },
      {
        courseId: 'ml-python-data',
        group: '数理与工具地基',
        note: 'NumPy / pandas / 特征工程与防泄漏 Pipeline',
      },
      {
        courseId: 'ml-foundations',
        group: '数理与工具地基',
        note: '机器学习基本概念：假设空间、损失、泛化与偏差-方差',
      },
      {
        courseId: 'ml-classical-algorithms',
        group: '经典机器学习',
        note: '线性模型、EM、SVM、树与集成、聚类降维、学习理论与评估',
      },
      {
        courseId: 'ml-deep-learning',
        group: '深度学习',
        note: '从神经元、反向传播到 CNN / RNN / PyTorch',
      },
      {
        courseId: 'deep-learning',
        group: '深度学习',
        note: '已学完 ml-deep-learning 可跳至第 6–7 章（生成模型与 Transformer 前瞻），补前端工程与训练细节',
      },
      {
        courseId: 'ml-transformer-llm',
        group: 'Transformer 与大模型',
        note: '注意力机制、位置编码与预训练架构',
      },
      {
        courseId: 'llm-a1',
        group: 'Transformer 与大模型',
        note: '从零手写大模型：BPE、Transformer、训练与采样',
      },
      {
        courseId: 'llm-a2',
        group: 'Transformer 与大模型',
        note: '大模型训练原理：优化、并行与显存',
      },
      {
        courseId: 'llm-a3',
        group: 'Transformer 与大模型',
        note: '从 GPT-2 到 LLaMA：现代架构改进逐项拆解',
      },
      {
        courseId: 'llm-b4',
        group: '后训练与推理',
        note: 'SFT、RLHF / DPO 与推理模型',
      },
      {
        courseId: 'llm-b1',
        group: '应用与部署',
        note: 'RAG 检索增强生成',
      },
      {
        courseId: 'llm-b2',
        group: '应用与部署',
        note: 'AI Agent 工程',
      },
      {
        courseId: 'llm-b3',
        group: '应用与部署',
        note: '推理与部署工程：量化、KV Cache 与服务化',
      },
    ],
  },
];

/**
 * 学科 → 所属主线：
 *  - python-track → Python 主线
 *  - data         → 数据分析主线
 *  - ai / ml      → AI 主线（跨两个学科）
 *  - 其余学科     → 无主线
 */
export function tracksForDomain(domainId: string): MainTrack[] {
  if (domainId === 'python-track') return MAIN_TRACKS.filter((t) => t.id === 'python');
  if (domainId === 'data') return MAIN_TRACKS.filter((t) => t.id === 'data');
  if (domainId === 'ai' || domainId === 'ml') return MAIN_TRACKS.filter((t) => t.id === 'ai');
  return [];
}

export function findTrack(id: string): MainTrack | undefined {
  return MAIN_TRACKS.find((t) => t.id === id);
}
