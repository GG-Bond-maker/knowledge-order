/**
 * 课程元数据单一事实源（Phase 4）
 *
 * 每门内置课程在这里标注三项元数据：
 *  - role         主线 core / 专题 track / 速通 quick
 *  - equivalentTo 等价主干课（单向：只写在「可被跳过」的课上）
 *  - universityRef 对标的一门真实公开高校课程 / 经典教材（不编造链接，不确定就省略 url）
 *
 * 生效链路：
 *  - JSON 侧：运行 `pnpm run meta:apply` 把元数据定点补丁到 `content-data/courses/*.json`；
 *  - JSON 侧：`node scripts/apply-course-meta.mjs` 只把这三个顶层键定点写入
 *    content-data/courses/*.json（不触碰 chapters 与 updatedAt）；
 *  - 目录侧：server/catalog.mjs 的 toCatalogCourse 透传三个字段到 /api/catalog。
 *
 * 注意：本文件会被 scripts/phase4-guards.mjs 单独打包，请保持纯数据、无副作用。
 */
import type { Course, CourseId, CourseEquivalent, CourseRole, UniversityRef } from '../types';

export interface CourseMeta {
  role: CourseRole;
  equivalentTo?: CourseEquivalent[];
  universityRef?: UniversityRef;
}

export const COURSE_ROLE_META: Record<CourseRole, { label: string; icon: string; hint: string }> = {
  core: { label: '主线', icon: '🧭', hint: 'Python / 数据分析 / AI 三条主线的必经主干课' },
  track: { label: '专题', icon: '🧩', hint: '按需选修的专题课或非主攻学科课程' },
  quick: { label: '速通', icon: '⚡', hint: '与主干课高度重叠，可凭等价主干课跳过' },
};

const VALID_ROLES: CourseRole[] = ['core', 'track', 'quick'];

/** 量化速通课共用：学完 quant-xquant 即可跳过 */
const QUANT_XQUANT: CourseEquivalent[] = [
  {
    courseId: 'quant-xquant',
    reason: '量化入门（10 章 / 43 节 / 438 题）已系统覆盖本课核心内容，完成 quant-xquant 后可跳过本课',
  },
];

const CS146S_REF: UniversityRef = { university: 'Stanford University', course: 'CS146S: The Modern Software Developer' };

const MINING_REF: UniversityRef = {
  university: 'Stanford University',
  course: 'CS246: Mining Massive Data Sets',
  textbook: 'Mining of Massive Datasets (Leskovec, Rajaraman & Ullman)',
};

export const COURSE_META: Record<CourseId, CourseMeta> = {
  /* ─────────────── python-track（4 门，全部主线） ─────────────── */
  'python-foundations-data': {
    role: 'core',
    universityRef: {
      university: 'MIT',
      course: '6.100L Introduction to Computer Science and Programming in Python',
      textbook: 'Fluent Python (Luciano Ramalho)',
    },
  },
  'python-engineering-practices': {
    role: 'core',
    universityRef: {
      university: 'MIT',
      course: '6.005 Software Construction',
      textbook: 'Architecture Patterns with Python (Percival & Gregory)',
    },
  },
  'python-llm-applications': {
    role: 'core',
    universityRef: { university: 'DeepLearning.AI', course: 'LangChain for LLM Application Development' },
  },
  'python-agent-development': {
    role: 'core',
    universityRef: { university: 'Anthropic', course: 'Building Effective Agents (engineering guide)' },
  },

  /* ─────────────── data 数据分析（9 门） ─────────────── */
  python: {
    role: 'core',
    universityRef: {
      university: 'MIT / Harvard',
      course: 'MIT 6.100L & Harvard CS50P (Python 3.13 Official Docs)',
      url: 'https://docs.python.org/3.13/tutorial/',
    },
  },
  pandas: {
    role: 'core',
    universityRef: {
      university: 'UC Berkeley / pandas',
      course: 'Data 100 & pandas Official User Guide',
      textbook: 'Python for Data Analysis, 3rd Edition (Wes McKinney)',
      url: 'https://pandas.pydata.org/docs/user_guide/index.html',
    },
  },
  sql: {
    role: 'core',
    universityRef: {
      university: 'CMU / SQLite / PostgreSQL',
      course: 'CMU 15-445/645 & SQLite 3.54 / PostgreSQL Official Docs',
      url: 'https://www.sqlite.org/docs.html',
    },
  },
  'stats-foundations': {
    role: 'core',
    universityRef: {
      university: 'MIT',
      course: '18.05 Introduction to Probability and Statistics',
      textbook: 'Introduction to Probability (Bertsekas & Tsitsiklis)',
    },
  },
  viz: {
    role: 'core',
    universityRef: {
      university: 'University of Washington',
      course: 'CSE 412: Introduction to Data Visualization',
      textbook: 'Fundamentals of Data Visualization (Claus O. Wilke)',
      url: 'https://matplotlib.org/stable/users/index.html',
    },
  },
  methodology: {
    role: 'core',
    universityRef: { university: 'Google', course: 'Ask Questions to Make Data-Driven Decisions (Google Data Analytics)' },
  },
  'causal-inference': {
    role: 'core',
    universityRef: {
      university: 'MIT',
      course: '14.310x Data Analysis for Social Scientists',
      textbook: 'Mostly Harmless Econometrics (Angrist & Pischke)',
    },
  },
  'biz-analysis': {
    role: 'core',
    universityRef: { university: 'Google', course: 'Data Analytics Capstone: Complete a Case Study (Google Data Analytics)' },
  },
  excel: {
    role: 'quick',
    universityRef: {
      university: 'Microsoft / OpenStax',
      course: 'Microsoft Excel 365 Docs, Power Query/DAX & OpenStax Workplace Software',
      url: 'https://support.microsoft.com/en-us/office/excel-functions-by-category-5f91f4e9-7b42-46d2-9bd1-63f26a86c0eb',
    },
  },

  /* ─────────────── ml 机器学习（8 门） ─────────────── */
  'ml-math': {
    role: 'core',
    universityRef: {
      university: 'MIT',
      course: '18.06SC Linear Algebra',
      textbook: 'Mathematics for Machine Learning (Deisenroth, Faisal & Ong)',
    },
  },
  'ml-python-data': {
    role: 'core',
    equivalentTo: [
      {
        courseId: 'python-foundations-data',
        reason: '已完成 Python 主线地基课（含 NumPy/pandas 数据清洗），可直接从本课的防泄漏 Pipeline 章节开始',
      },
    ],
    universityRef: {
      university: 'UC Berkeley',
      course: 'Data 100: Principles and Techniques of Data Science',
      textbook: 'Python Data Science Handbook (Jake VanderPlas)',
    },
  },
  'ml-foundations': {
    role: 'core',
    universityRef: {
      university: 'Carnegie Mellon University',
      course: '10-601 Introduction to Machine Learning',
      textbook: 'Understanding Machine Learning (Shalev-Shwartz & Ben-David)',
    },
  },
  'ml-classical-algorithms': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS229: Machine Learning',
      textbook: 'The Elements of Statistical Learning (Hastie, Tibshirani & Friedman)',
    },
  },
  'ml-engineering': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS329S: Machine Learning Systems Design',
      textbook: 'Designing Machine Learning Systems (Chip Huyen)',
    },
  },
  'ml-deep-learning': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS231n: Deep Learning for Computer Vision',
      textbook: 'Deep Learning (Goodfellow, Bengio & Courville)',
    },
  },
  'ml-transformer-llm': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS224n: Natural Language Processing with Deep Learning',
      textbook: 'Speech and Language Processing (Jurafsky & Martin)',
    },
  },
  'ml-llm-applications': {
    role: 'quick',
    equivalentTo: [
      { courseId: 'llm-b1', reason: 'RAG 检索增强已由 llm-b1 系统覆盖，学完可跳过本课对应章节' },
      { courseId: 'llm-b2', reason: 'AI Agent 工程已由 llm-b2 系统覆盖，学完可跳过本课对应章节' },
      { courseId: 'llm-b3', reason: '推理与部署已由 llm-b3 系统覆盖，学完可跳过本课对应章节' },
    ],
    universityRef: { university: 'Stanford University', course: 'CS25: Transformers United' },
  },

  /* ─────────────── ai 人工智能（10 门） ─────────────── */
  'deep-learning': {
    role: 'core',
    equivalentTo: [
      {
        courseId: 'ml-deep-learning',
        reason:
          '已学完 ml 体系的深度学习（MLP / 反向传播 / 优化器 / CNN / RNN / PyTorch），可跳过第 1–5 章，从第 6 章生成模型与第 7 章 Transformer 前瞻开始',
      },
    ],
    universityRef: {
      university: 'DeepLearning.AI',
      course: 'Deep Learning Specialization',
      textbook: 'Deep Learning (Goodfellow, Bengio & Courville)',
    },
  },
  'llm-a1': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS336: Language Modeling from Scratch',
      textbook: 'Build a Large Language Model (From Scratch) (Sebastian Raschka)',
    },
  },
  'llm-a2': {
    role: 'core',
    universityRef: { university: 'Carnegie Mellon University', course: '11-868 Large Language Models: Methods and Applications' },
  },
  'llm-a3': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS25: Transformers United',
      textbook: 'LLaMA: Open and Efficient Foundation Language Models (Touvron et al., 2023)',
    },
  },
  'llm-a4': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS25: Transformers United',
      textbook: 'Switch Transformers (Fedus et al., 2022); Mixtral of Experts (Jiang et al., 2024)',
    },
  },
  'llm-a5': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS336: Language Modeling from Scratch (Data & Tokenization)',
      textbook: 'The FineWeb Datasets (Penedo et al., 2024)',
    },
  },
  'llm-b1': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS25: Transformers United',
      textbook: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (Lewis et al., 2020)',
    },
  },
  'llm-b2': {
    role: 'core',
    universityRef: {
      university: 'Carnegie Mellon University',
      course: '11-868 Large Language Models: Methods and Applications',
      textbook: 'ReAct: Synergizing Reasoning and Acting in Language Models (Yao et al., 2022)',
    },
  },
  'llm-b3': {
    role: 'core',
    universityRef: {
      university: 'Stanford University',
      course: 'CS336: Language Modeling from Scratch (Inference & Scaling)',
      textbook: 'Efficient Memory Management for Large Language Model Serving with PagedAttention (Kwon et al., 2023)',
    },
  },
  'llm-b4': {
    role: 'core',
    universityRef: {
      university: 'University of California, Berkeley',
      course: 'CS 285: Deep Reinforcement Learning',
      textbook: 'Training Language Models to Follow Instructions with Human Feedback (Ouyang et al., 2022); DeepSeek-R1 (2025)',
    },
  },

  /* ─────────────── ai-auto AI 自动化（5 门，全部专题） ─────────────── */
  'ai-auto-m1': {
    role: 'track',
    universityRef: { university: 'DeepLearning.AI', course: 'Generative AI for Everyone' },
  },
  'ai-auto-m2': {
    role: 'track',
    universityRef: { university: 'DeepLearning.AI', course: 'Multi AI Agent Systems with crewAI' },
  },
  'ai-auto-m3': {
    role: 'track',
    universityRef: { university: 'Microsoft', course: 'Automate a business process using Power Automate (Microsoft Learn)' },
  },
  'ai-auto-m4': {
    role: 'track',
    universityRef: { university: 'GitHub', course: 'GitHub Copilot & GitHub Skills courses' },
  },
  'ai-auto-m5': {
    role: 'track',
    universityRef: { university: 'NIST', course: 'AI Risk Management Framework (AI RMF 1.0)' },
  },

  /* ─────────────── paper 论文导读（6 门，全部专题） ─────────────── */
  'paper-foundation': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS224n: Natural Language Processing with Deep Learning',
      textbook: 'Attention Is All You Need (Vaswani et al., 2017)',
    },
  },
  'paper-vision': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS231n: Deep Learning for Computer Vision',
      textbook: 'Deep Residual Learning for Image Recognition (He et al., 2016)',
    },
  },
  'paper-transformer': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS25: Transformers United',
      textbook: 'The Annotated Transformer (Rush et al., 2018)',
    },
  },
  'paper-reasoning': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS25: Transformers United (Reasoning & Memory)',
      textbook: 'Neural Turing Machines (Graves et al., 2014)',
    },
  },
  'paper-training': {
    role: 'track',
    universityRef: {
      university: 'Stanford University',
      course: 'CS336: Language Modeling from Scratch',
      textbook: 'Scaling Laws for Neural Language Models (Kaplan et al., 2020); GPipe (Huang et al., 2019)',
    },
  },
  'paper-theory': {
    role: 'track',
    universityRef: {
      university: 'MIT',
      course: '6.441 Information Theory',
      textbook: 'An Introduction to Kolmogorov Complexity and Its Applications (Li & Vitányi)',
    },
  },

  /* ─────────────── ai-native CS146S（11 门，全部专题） ─────────────── */
  'cs146s-w1': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w2': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w3': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w4': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w5': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w6': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w7': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w8': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w9': { role: 'track', universityRef: CS146S_REF },
  'cs146s-w10': { role: 'track', universityRef: CS146S_REF },
  'cs146s-final': { role: 'track', universityRef: CS146S_REF },

  /* ─────────────── mining 数据挖掘（5 门，全部专题） ─────────────── */
  'mining-prep': { role: 'track', universityRef: MINING_REF },
  'mining-freq': { role: 'track', universityRef: MINING_REF },
  'mining-cluster': { role: 'track', universityRef: MINING_REF },
  'mining-recsys': { role: 'track', universityRef: MINING_REF },
  'mining-graph': { role: 'track', universityRef: MINING_REF },

  /* ─────────────── quant 量化交易（12 门） ─────────────── */
  'quant-xquant': {
    role: 'track',
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Advances in Financial Machine Learning (Marcos López de Prado)',
    },
  },
  'financial-statements': {
    role: 'track',
    universityRef: {
      university: 'University of Pennsylvania (Wharton)',
      course: 'Introduction to Financial Accounting',
      textbook: 'Financial Statement Analysis and Security Valuation (Stephen Penman)',
    },
  },
  'quant-market': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'Yale University',
      course: 'ECON 252: Financial Markets',
      textbook: 'Investments (Bodie, Kane & Marcus)',
    },
  },
  'quant-math': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Options, Futures, and Other Derivatives (John C. Hull)',
    },
  },
  'quant-python': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'CFA Institute',
      course: 'Quantitative Methods (CFA Program)',
      textbook: 'Python for Finance (Yves Hilpisch)',
    },
  },
  'quant-data': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'CFA Institute',
      course: 'Quantitative Methods (CFA Program)',
      textbook: 'Python for Data Analysis (Wes McKinney)',
    },
  },
  'quant-strategy': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Active Portfolio Management (Grinold & Kahn)',
    },
  },
  'quant-backtest': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Advances in Financial Machine Learning (Marcos López de Prado)',
    },
  },
  'quant-portfolio': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'Yale University',
      course: 'ECON 252: Financial Markets',
      textbook: 'Investments (Bodie, Kane & Marcus)',
    },
  },
  'quant-ml': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Advances in Financial Machine Learning (Marcos López de Prado)',
    },
  },
  'quant-live': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'CFA Institute',
      course: 'CFA Program: Trading and Execution',
      textbook: 'Algorithmic Trading (Ernest P. Chan)',
    },
  },
  'quant-project': {
    role: 'quick',
    equivalentTo: QUANT_XQUANT,
    universityRef: {
      university: 'MIT',
      course: '15.450 Analytics of Finance',
      textbook: 'Active Portfolio Management (Grinold & Kahn)',
    },
  },

  /* ─────────────── data-engineering 数据工程（2 门，全部专题） ─────────────── */
  'airflow-data-engineering': {
    role: 'track',
    universityRef: {
      university: 'Apache Software Foundation',
      course: 'Apache Airflow Documentation & Tutorials',
      textbook: 'Data Pipelines with Apache Airflow (Harenslak & de Ruiter)',
    },
  },
  'dbt-analytics-engineering': {
    role: 'track',
    universityRef: {
      university: 'dbt Labs',
      course: 'dbt Learn: dbt Fundamentals',
      textbook: 'The Data Warehouse Toolkit (Kimball & Ross)',
    },
  },

  /* ─────────────── coding 编程开发（1 门，专题） ─────────────── */
  algo: {
    role: 'track',
    universityRef: {
      university: 'MIT',
      course: '6.006 Introduction to Algorithms',
      textbook: 'Introduction to Algorithms (CLRS, 4th ed.)',
    },
  },

  /* ─────────────── crawling 网络爬虫（1 门，专题） ─────────────── */
  'web-crawling': {
    role: 'track',
    universityRef: {
      university: 'Scrapy',
      course: 'Scrapy 官方教程与最佳实践',
      textbook: 'Web Scraping with Python (Ryan Mitchell)',
    },
  },
};

/** 缺省按「专题」展示（自定义课程 / 后台新建课程无需填写元数据） */
export function getCourseRole(role?: CourseRole): CourseRole {
  return role && VALID_ROLES.includes(role) ? role : 'track';
}

/** 合并 COURSE_META 中的元数据；未登记的课程原样返回 */
export function applyCourseMeta<T extends Course>(course: T): T {
  const meta = COURSE_META[course.id];
  if (!meta) return course;
  return {
    ...course,
    role: meta.role,
    ...(meta.equivalentTo ? { equivalentTo: meta.equivalentTo } : {}),
    ...(meta.universityRef ? { universityRef: meta.universityRef } : {}),
  };
}
