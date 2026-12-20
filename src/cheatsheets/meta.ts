/**
 * 深度速查卡元数据（Phase 4 B6）。
 *
 * 本文件只含纯数据，不导入原始 Markdown 文本或 React 组件，可被 scripts/phase4-guards.mjs 直接打包断言；
 * 正文由 loaders.ts 按 slug 动态导入（每张卡独立成懒加载资源）。
 */

export type CheatCategory = 'python' | 'data' | 'stats' | 'dl' | 'llm';

export interface CheatSheetMeta {
  slug: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  category: CheatCategory;
  tags: string[];
  estimatedMinutes: number;
  sections: string[];
}

export const CHEAT_CATEGORY_META: Record<CheatCategory, { label: string; icon: string }> = {
  python: { label: 'Python', icon: '🐍' },
  data: { label: '数据', icon: '📊' },
  stats: { label: '统计与因果', icon: '📐' },
  dl: { label: '深度学习', icon: '🔥' },
  llm: { label: '大模型', icon: '🤖' },
};

export const CHEAT_CATEGORY_ORDER: CheatCategory[] = ['python', 'data', 'stats', 'dl', 'llm'];

export const CHEAT_SHEETS: CheatSheetMeta[] = [
  {
    slug: 'python-advanced',
    title: 'Python 进阶：对象模型、并发与性能',
    subtitle: '从数据模型协议到 GIL、asyncio、分代 GC、cProfile 与 typing 进阶，一张卡理清面试与工程高频考点',
    icon: '🐍',
    color: '#2f6bff',
    category: 'python',
    tags: ['数据模型', '魔术方法', 'GIL', 'asyncio', '性能剖析', 'typing'],
    estimatedMinutes: 14,
    sections: [
      '数据模型与魔术方法协议',
      '迭代器、生成器与 asyncio',
      'GIL 与并发选型',
      '内存管理：引用计数与分代 GC',
      '性能剖析与 O(n²) 陷阱',
      'typing 进阶：泛型、Protocol、TypedDict',
    ],
  },
  {
    slug: 'numpy-pandas',
    title: 'NumPy 与 Pandas 向量化速查',
    subtitle: 'strides 与视图复制、广播与 einsum、轴语义、索引对齐、groupby / merge 语义、缺失值与性能对照',
    icon: '🧮',
    color: '#0ea5e9',
    category: 'data',
    tags: ['NumPy', 'Pandas', '广播', 'einsum', 'groupby', 'merge', '向量化'],
    estimatedMinutes: 14,
    sections: [
      'ndarray 内存模型：strides、视图与复制',
      '广播规则与 einsum',
      '轴语义与聚合',
      '索引对齐与 loc / iloc',
      'groupby 与 merge 语义',
      '缺失值与 dtype 陷阱',
      '性能对照表与复杂度速查',
    ],
  },
  {
    slug: 'sql-execution-plan',
    title: 'SQL 与执行计划速查',
    subtitle: '逻辑执行顺序、JOIN 与 NULL 三值逻辑、窗口函数、B+Tree 索引、EXPLAIN 解读与方言差异',
    icon: '🗄️',
    color: '#f59e0b',
    category: 'data',
    tags: ['SQL', '窗口函数', 'B+Tree', 'EXPLAIN', '索引优化', '执行计划'],
    estimatedMinutes: 15,
    sections: [
      '逻辑执行顺序',
      'JOIN 语义与 NULL 三值逻辑',
      '窗口函数',
      'B+Tree 索引、覆盖索引与最左前缀',
      'EXPLAIN 字段解读与 Join 算法',
      '等价改写与 CTE',
      '复杂度表与方言差异',
    ],
  },
  {
    slug: 'probability-causal',
    title: '概率统计与因果推断速查',
    subtitle: '分布表、CLT、假设检验与样本量、A/B 实验、潜在结果与 DAG、DID / RDD / IV 识别方法对比',
    icon: '🎲',
    color: '#8b5cf6',
    category: 'stats',
    tags: ['概率分布', '假设检验', 'A/B 实验', 'CUPED', 'DAG', 'DID', '因果推断'],
    estimatedMinutes: 16,
    sections: [
      '常见分布表',
      '大数定律、中心极限定理与标准误',
      '估计、置信区间与 Bootstrap',
      '假设检验：p 值、两类错误与样本量',
      'A/B 实验实战：MDE、SRM、CUPED 与偷看问题',
      '潜在结果框架与 DAG',
      '因果识别方法对比：匹配、PSM、IPW、DID、RDD、IV',
    ],
  },
  {
    slug: 'pytorch-autograd',
    title: 'PyTorch 与自动微分速查',
    subtitle: 'stride 与 view、计算图与 autograd、常用层梯度公式、优化器更新式、显存估算与标准训练循环',
    icon: '🔥',
    color: '#ef4444',
    category: 'dl',
    tags: ['PyTorch', 'autograd', '反向传播', 'AdamW', '混合精度', '显存'],
    estimatedMinutes: 14,
    sections: [
      '张量内存：stride、view / reshape / contiguous',
      '计算图与 autograd',
      '常用层梯度公式',
      '优化器更新式：SGD、Momentum、Adam、AdamW',
      '梯度裁剪、混合精度、检查点与显存估算',
      '标准训练循环模板',
      'Attention 复杂度与 GEMM FLOPs 表',
    ],
  },
  {
    slug: 'transformer-llm',
    title: 'Transformer 与 LLM 训练/推理速查',
    subtitle: '注意力与 O(n²d)、MHA / GQA 与 KV Cache、RoPE、RMSNorm / SwiGLU、Scaling Laws、DPO / GRPO、vLLM',
    icon: '🤖',
    color: '#10b981',
    category: 'llm',
    tags: ['Transformer', 'Attention', 'RoPE', 'KV Cache', 'Scaling Laws', 'DPO', 'GRPO', 'vLLM'],
    estimatedMinutes: 16,
    sections: [
      '缩放点积注意力',
      'MHA / MQA / GQA 与 KV Cache 显存公式',
      '位置编码：正弦编码与 RoPE',
      'LayerNorm / RMSNorm、GELU / SwiGLU',
      '预训练：交叉熵、困惑度与 Scaling Laws',
      '后训练：SFT / RLHF-PPO / DPO / GRPO',
      '解码策略与推理加速：量化、PagedAttention / vLLM',
      '参数量与 FLOPs 估算表',
    ],
  },
];

export function findCheatSheet(slug: string): CheatSheetMeta | undefined {
  return CHEAT_SHEETS.find((s) => s.slug === slug);
}
