/**
 * 全站 74 门课程的新体系元数据（阶段 2）
 *
 * 字段说明：
 *  - track: 5 大路线（foundation / data-analysis / ai-app / llm-theory / elective）
 *  - level: 难度层级（beginner 入门 / intermediate 进阶 / topic 专题）
 *  - outcomes: 学完能做什么（2~3 条具体能力描述）
 *  - status: 发布状态（按决策 2，未达新标准的 74 门旧课先统一设为 draft 隐藏，验收一门再发布一门）
 *
 * 本文件会被 scripts/apply-course-meta.mjs 与守卫脚本单独打包，请保持纯数据、无副作用。
 */
import type { CourseId, CourseLevel, CourseStatus, CourseTrack } from '../types';

export interface CurriculumMetaEntry {
  track: CourseTrack;
  level: CourseLevel;
  outcomes: string[];
  status: CourseStatus;
}

export const COURSE_TRACK_META: Record<CourseTrack, { label: string; icon: string; color: string; desc: string }> = {
  foundation: {
    label: '公共基础',
    icon: '🧱',
    color: '#0ea5e9',
    desc: '所有路线的共同起点：从零掌握 Python 语言、调试与测试基础。',
  },
  'data-analysis': {
    label: '数据分析',
    icon: '📊',
    color: '#2f6bff',
    desc: 'Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法，进阶衔接因果推断与业务实战。',
  },
  'ai-app': {
    label: 'AI 应用开发',
    icon: '⚡',
    color: '#f97316',
    desc: 'Python 工程实践 → 大模型调用 → RAG → Agent → 部署与评测，打造可靠 AI 应用。',
  },
  'llm-theory': {
    label: '大模型原理',
    icon: '🧠',
    color: '#6366f1',
    desc: '数学基础 → 机器学习 → 深度学习 → Transformer → 手写大模型，透彻理解底层原理。',
  },
  elective: {
    label: '选修',
    icon: '🧭',
    color: '#10b981',
    desc: '量化、爬虫、算法、数据挖掘、论文导读、数据工程与 AI 原生软件工程等专题方向。',
  },
};

export const COURSE_LEVEL_META: Record<CourseLevel, { label: string }> = {
  beginner: { label: '入门' },
  intermediate: { label: '进阶' },
  topic: { label: '专题' },
};

export const CURRICULUM_META: Record<CourseId, CurriculumMetaEntry> = {
  /* ────────── 1. 公共基础（2 门：python 为唯一主干，其余为待吸收草稿） ────────── */
  python: {
    track: 'foundation',
    level: 'beginner',
    outcomes: [
      '从零独立搭建并运行 Python 脚本，读懂常见报错 Traceback 并用调试与分级日志定位问题',
      '熟练掌握变量引用、精确小数 Decimal、字符串清洗、控制流、四大容器、推导式、函数/作用域与标准库/venv',
      '独立编写容错的文件/CSV/JSON 清洗管道、面向对象 @dataclass 模型及 unittest 自动化回归测试套件',
    ],
    status: 'published',
  },
  'python-foundations-data': {
    track: 'foundation',
    level: 'beginner',
    outcomes: [
      '掌握 Python 解释执行模型、基础语法、数据结构与异常处理',
      '使用 NumPy 与 pandas 完成基础数据清洗与统计（待并入 python / pandas）',
    ],
    status: 'draft',
  },

  /* ────────── 2. 数据分析（8 门） ────────── */
  excel: {
    track: 'data-analysis',
    level: 'beginner',
    outcomes: [
      '从零掌握工作簿管理、一维明细表规范（Ctrl+T 超级表）、相对/绝对/混合引用与类型/错误值/清洗全流程',
      '熟练运用 IF/IFS、SUMIFS、SUMPRODUCT、VLOOKUP/INDEX+MATCH/XLOOKUP、动态数组及透视表切片器完成多维汇总分析',
      '使用 Power Query 逆透视与合并防膨胀、星型模型 DAX 度量值、专业图表条件格式与假设分析交付经勾稽校验的经营分析报表',
    ],
    status: 'published',
  },
  sql: {
    track: 'data-analysis',
    level: 'beginner',
    outcomes: [
      '零基础独立编写包含筛选、NULL 安全判断、条件聚合、多表 JOIN 防扇出与集合运算的 SQL 查询',
      '熟练运用子查询、递归 CTE、窗口函数（排名/同比环比/滑动均值）与 DDL/DML/事务完成业务建模与指标口径固化',
      '能够阅读 EXPLAIN QUERY PLAN 执行计划定位全表扫描，并合理设计单列/复合 B-Tree 索引优化查询性能',
    ],
    status: 'published',
  },
  pandas: {
    track: 'data-analysis',
    level: 'beginner',
    outcomes: [
      '熟练运用 NumPy 向量化、Series/DataFrame 索引对齐、loc/iloc 与 Copy-on-Write 编写无警告的数据操作代码',
      '独立完成缺失值、重复主键、脏金额文本、IQR 异常值清洗以及 groupby 聚合、pd.merge 防扇出与长宽表重塑',
      '掌握现代时间序列重采样（resample("ME")）、安全环比与 .pipe() 无副作用分析管道，独立交付端到端电商分析项目',
    ],
    status: 'published',
  },
  viz: {
    track: 'data-analysis',
    level: 'intermediate',
    outcomes: [
      '根据视觉编码精度阶梯与分析任务（比较/趋势/分布/关系）正确选型，避开饼图、截断 Y 轴、彩虹 jet 与双轴操纵等常见误导陷阱',
      '熟练使用 Matplotlib 面向对象 API（Figure/Axes、subplot_mosaic、GridSpec、FuncFormatter）编写可复用（ax=None）并兼容双端版本的绘图函数',
      '独立完成涵盖趋势、构成、分布、关系四视角的 4 面板电商经营月报仪表盘，并通过自动化基线与框线合规审计',
    ],
    status: 'published',
  },
  'stats-foundations': {
    track: 'data-analysis',
    level: 'intermediate',
    outcomes: [
      '理解概率分布、抽样波动、置信区间与假设检验的核心原理与误区',
      '为指标波动、实验对比和回归关系提供严谨的统计判断依据',
    ],
    status: 'draft',
  },
  methodology: {
    track: 'data-analysis',
    level: 'intermediate',
    outcomes: [
      '将模糊业务问题拆解为可回答的数据问题、北极星指标与指标树',
      '完成异常归因、变化贡献度分析与基本的 A/B 实验方案设计',
    ],
    status: 'draft',
  },
  'causal-inference': {
    track: 'data-analysis',
    level: 'topic',
    outcomes: [
      '用潜在结果与因果图（DAG）识别混杂偏误与碰撞体偏误',
      '掌握 A/B 实验、DID、IV、RDD 等常见因果识别方法及适用边界',
    ],
    status: 'draft',
  },
  'biz-analysis': {
    track: 'data-analysis',
    level: 'intermediate',
    outcomes: [
      '综合运用 SQL、Pandas 与分析框架完成端到端电商增长分析项目',
      '产出面向决策的结构化分析报告与指标复盘结论',
    ],
    status: 'draft',
  },

  /* ────────── 3. AI 应用开发（12 门） ────────── */
  'python-engineering-practices': {
    track: 'ai-app',
    level: 'intermediate',
    outcomes: [
      '使用类型注解、虚拟环境、pytest、日志与异常处理组织可维护的 Python 工程',
      '运用面向对象设计、生成器、装饰器与异步并发构建稳定服务脚本',
    ],
    status: 'draft',
  },
  'python-llm-applications': {
    track: 'ai-app',
    level: 'intermediate',
    outcomes: [
      '通过 API 调用大模型，完成结构化输出、Prompt 编排与基础错误重试',
      '构建带上下文管理与基础检索能力的 LLM 应用原型',
    ],
    status: 'draft',
  },
  'llm-b1': {
    track: 'ai-app',
    level: 'intermediate',
    outcomes: [
      '设计分块、向量嵌入、混合检索与重排流程，搭建完整 RAG 系统',
      '定位召回失败、引用溯源与幻觉问题并进行针对性调优',
    ],
    status: 'draft',
  },
  'llm-b2': {
    track: 'ai-app',
    level: 'intermediate',
    outcomes: [
      '理解并实现 ReAct 循环、工具调用、记忆管理与失败恢复机制',
      '设计可评测、可限制权限边界的可靠 AI Agent 工作流',
    ],
    status: 'draft',
  },
  'llm-b3': {
    track: 'ai-app',
    level: 'intermediate',
    outcomes: [
      '掌握 KV Cache、量化、批处理与推理服务化等部署优化核心概念',
      '搭建可观测的大模型服务评测、延迟与成本监控链路',
    ],
    status: 'draft',
  },
  'python-agent-development': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '用 Python 实现工具编排、规划与多 Agent 协作流程（待与 llm-b2 合并）',
    ],
    status: 'draft',
  },
  'ml-llm-applications': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '快速总览 RAG、微调与智能体应用链路（重复速通课，待隐藏）',
    ],
    status: 'draft',
  },
  'ai-auto-m1': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '理解 AI 自动化风险分级与规则/模型/Agent 选型框架（待合并整理）',
    ],
    status: 'draft',
  },
  'ai-auto-m2': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '掌握工具 schema 约束与常见 Agent 工作流模式（待合并整理）',
    ],
    status: 'draft',
  },
  'ai-auto-m3': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '理解 RPA 与 API 边界并设计业务流程自动化方案（待合并整理）',
    ],
    status: 'draft',
  },
  'ai-auto-m4': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '掌握代码重构上下文组装与长文档分块摘要方法（待合并整理）',
    ],
    status: 'draft',
  },
  'ai-auto-m5': {
    track: 'ai-app',
    level: 'topic',
    outcomes: [
      '建立固定评估集、提示注入防线与自动化运维监控意识（待合并整理）',
    ],
    status: 'draft',
  },

  /* ────────── 4. 大模型原理（14 门） ────────── */
  'ml-math': {
    track: 'llm-theory',
    level: 'beginner',
    outcomes: [
      '掌握矩阵运算、特征分解、微积分梯度与概率统计等机器学习必备数学直觉',
      '能够独立推导并读懂线性模型、损失函数与反向传播中的常见公式',
    ],
    status: 'draft',
  },
  'ml-python-data': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '掌握 NumPy/pandas 特征预处理与防数据泄漏 Pipeline（待拆分并入主线）',
    ],
    status: 'draft',
  },
  'ml-foundations': {
    track: 'llm-theory',
    level: 'beginner',
    outcomes: [
      '理解假设空间、经验风险、泛化误差、偏差-方差权衡与正则化原理',
      '掌握训练集/验证集/测试集切分与防数据泄漏评估流程',
    ],
    status: 'draft',
  },
  'ml-classical-algorithms': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '掌握线性模型、逻辑回归、SVM、决策树、集成学习与聚类的核心推导与实现',
      '能根据数据规模、特征类型与可解释性要求选型并评估经典算法',
    ],
    status: 'draft',
  },
  'ml-engineering': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '构建完整的特征工程、超参调优、类别不平衡处理与离线评估流水线',
    ],
    status: 'draft',
  },
  'ml-deep-learning': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '掌握感知机、多层网络、自动微分与反向传播的数学和代码实现',
      '能够用 PyTorch 搭建并训练 CNN、RNN 等基础神经网络模型',
    ],
    status: 'draft',
  },
  'deep-learning': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '理解神经网络优化、正则化、生成模型与 Transformer 前瞻（待与 ml-deep-learning 合并）',
    ],
    status: 'draft',
  },
  'ml-transformer-llm': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '理解自注意力、多头注意力、位置编码与预训练架构的完整张量变换',
      '能够从输入 Token 到输出概率分布追踪 Transformer 的前向流程',
    ],
    status: 'draft',
  },
  'llm-a1': {
    track: 'llm-theory',
    level: 'intermediate',
    outcomes: [
      '从零实现分词、Embedding、Transformer Block、训练循环与文本采样',
      '理解预训练、指令微调与可验证奖励后训练的核心机制',
    ],
    status: 'draft',
  },
  'llm-a2': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '理解大模型优化器、显存占用估算、分布式并行与数据去重（MinHash）原理',
    ],
    status: 'draft',
  },
  'llm-a3': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '逐项拆解 GPT-2 到 LLaMA 的核心架构演进（RMSNorm、SwiGLU、RoPE、GQA/MLA）',
    ],
    status: 'draft',
  },
  'llm-a4': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '理解混合专家（MoE）路由、容量因子与无辅助损失负载均衡机制',
    ],
    status: 'draft',
  },
  'llm-a5': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '掌握预训练语料清洗、去重、质量过滤与配比策略基础',
    ],
    status: 'draft',
  },
  'llm-b4': {
    track: 'llm-theory',
    level: 'topic',
    outcomes: [
      '理解 SFT、RLHF/DPO 偏好对齐与推理模型的训练范式与评测要点',
    ],
    status: 'draft',
  },

  /* ────────── 5. 选修（38 门） ────────── */
  algo: {
    track: 'elective',
    level: 'intermediate',
    outcomes: [
      '掌握常用数据结构、时间/空间复杂度分析与高频算法模板（双指针、二分、DP 等）',
      '能够独立拆解编码问题、分析边界条件并写出正确高效的实现',
    ],
    status: 'draft',
  },
  'web-crawling': {
    track: 'elective',
    level: 'intermediate',
    outcomes: [
      '掌握 HTTP 请求、DOM 解析、规范化 URL 与结构化字段抽取方法',
      '理解限速、断点恢复、增量采集与可观测监控的工程实践',
    ],
    status: 'draft',
  },
  'quant-xquant': {
    track: 'elective',
    level: 'intermediate',
    outcomes: [
      '从零理解量化研究流程：假设提出、回测验证、风险回撤与过拟合防范',
      '能辨别前视偏差、幸存者偏差与交易成本对策略表现的影响',
    ],
    status: 'draft',
  },
  'financial-statements': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '读懂资产负债表、利润表、现金流量表及其勾稽关系与关键财务指标',
      '识别常见财务粉饰线索并理解基础企业估值乘数适用场景',
    ],
    status: 'draft',
  },
  'quant-market': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '理解 A 股股票与 ETF 现货制度差异（ETF 免印花税、T+1/T+0、IOPV 折溢价与整手取整）',
      '能构建覆盖显性费用、买卖价差、滑点与流动性冲击的交易成本计算器',
    ],
    status: 'draft',
  },
  'quant-math': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '理解金融收益率厚尾偏度与夏普比率抽样误差（Lo 2002），能评估策略收益显著性',
      '掌握多重检验校正（DSR/PBO/BHY）、Newey-West 稳健回归与 ADF/协整检验',
    ],
    status: 'draft',
  },
  'quant-python': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '掌握金融简单/对数收益率、交易日历对齐、重采样与滚动窗口防前视写法',
      '能用 NumPy 与 pandas 封装可复用、经数值核对的向量化技术指标函数库',
    ],
    status: 'draft',
  },
  'quant-data': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '能基于 AKShare 与 SQLite/Parquet 搭建可增量更新和自动化质检的本地行情库',
      '掌握前/后复权精算算法并能识别与清洗幸存者、前视、PIT 与回填四大偏差',
    ],
    status: 'draft',
  },
  'quant-strategy': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '掌握趋势动量、均值回归、波动率突破与协整配对等经典策略的机制与失效边界',
      '能在宽池横截面上完成因子预处理、IC/Rank IC/IR 体检、分层回测与多因子合成',
    ],
    status: 'draft',
  },
  'quant-backtest': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '能手写含成本、T+1 与整手约束的回测引擎，并计算回撤、夏普与归因指标',
      '能使用样本外与 Walk-Forward 验证过拟合，并完成自写引擎与 backtrader 的逐笔对账',
    ],
    status: 'draft',
  },
  'quant-portfolio': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '理解均值方差有效前沿与 1/N 悖论，掌握 Ledoit-Wolf 协方差收缩与风险平价配置',
      '能实现 VaR/CVaR 风险度量、动态回撤控制规则与极端历史场景压力测试',
    ],
    status: 'draft',
  },
  'quant-ml': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '掌握金融时序三重屏障标签、样本唯一性权重与 Purged & Embargoed K-Fold/CPCV 防泄漏验证',
      '能用 LightGBM 完成 MDA/SFI 特征重要性归因，并了解 Qlib 标准研究流水线',
    ],
    status: 'draft',
  },
  'quant-live': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '能搭建日频盘后 ETF 模拟盘闭环（拉数、信号、虚拟撮合、账本与执行落差日志）',
      '理解 OMS/EMS 架构、事前硬风控、TWAP/VWAP 拆单、断线容灾与程序化交易合规红线',
    ],
    status: 'draft',
  },
  'quant-project': {
    track: 'elective',
    level: 'topic',
    outcomes: [
      '能从经济学假设与实验规格书出发，完成宽池数据、策略组合、样本外与压力测试全流程',
      '能持续跟踪日频模拟盘并输出结构完整、可完全复现的机构级量化研究报告',
    ],
    status: 'draft',
  },
  'mining-prep': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握数据挖掘场景下的数据预处理与特征构造基础'],
    status: 'draft',
  },
  'mining-freq': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握频繁项集与关联规则挖掘的核心指标与剪枝思想'],
    status: 'draft',
  },
  'mining-cluster': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握 K-Means、层次/密度聚类与 PCA 降维的直觉及评估方法'],
    status: 'draft',
  },
  'mining-recsys': {
    track: 'elective',
    level: 'topic',
    outcomes: ['理解协同过滤、召回排序链路与推荐系统常见评估指标'],
    status: 'draft',
  },
  'mining-graph': {
    track: 'elective',
    level: 'topic',
    outcomes: ['理解图结构特征、PageRank 与常见异常检测算法'],
    status: 'draft',
  },
  'paper-foundation': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读奠定现代深度学习表征学习基础的经典论文'],
    status: 'draft',
  },
  'paper-transformer': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读 Transformer 家族经典论文与架构演进脉络'],
    status: 'draft',
  },
  'paper-vision': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读计算机视觉经典网络架构与核心创新'],
    status: 'draft',
  },
  'paper-theory': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读深度学习理论、复杂度与 MDL 等基础思想论文'],
    status: 'draft',
  },
  'paper-reasoning': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读神经网络记忆机制与推理能力相关经典论文'],
    status: 'draft',
  },
  'paper-training': {
    track: 'elective',
    level: 'topic',
    outcomes: ['研读大模型缩放定律、优化与训练规模经典论文'],
    status: 'draft',
  },
  'dbt-analytics-engineering': {
    track: 'elective',
    level: 'intermediate',
    outcomes: [
      '掌握 dbt 分层建模、增量物化、测试约束与维度建模核心实践',
      '理解分析工程中的度量可加性、DAG 依赖与 CI 流程',
    ],
    status: 'draft',
  },
  'airflow-data-engineering': {
    track: 'elective',
    level: 'intermediate',
    outcomes: [
      '掌握 Airflow DAG 编排、幂等任务设计、依赖算子与生命周期概念',
      '理解生产数据管道调度、重试告警与可观测性要点',
    ],
    status: 'draft',
  },
  'cs146s-w1': {
    track: 'elective',
    level: 'topic',
    outcomes: ['了解 AI 编程能力分级与基于测试集的提示词迭代流程'],
    status: 'draft',
  },
  'cs146s-w2': {
    track: 'elective',
    level: 'topic',
    outcomes: ['理解 Coding Agent 执行循环、权限策略与错误熔断设计'],
    status: 'draft',
  },
  'cs146s-w3': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握仓库级上下文工程、Spec 规范与可验证验收标准'],
    status: 'draft',
  },
  'cs146s-w4': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握人机协作开发、任务委托边界与增量代码审查方法'],
    status: 'draft',
  },
  'cs146s-w5': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握现代终端自动化、管道退出码与 Agent CLI 集成要点'],
    status: 'draft',
  },
  'cs146s-w6': {
    track: 'elective',
    level: 'topic',
    outcomes: ['理解 AI 生成代码的安全扫描、供应链风险与自动化测试防线'],
    status: 'draft',
  },
  'cs146s-w7': {
    track: 'elective',
    level: 'topic',
    outcomes: ['建立 AI 辅助代码审查、根因定位与调试协作流程'],
    status: 'draft',
  },
  'cs146s-w8': {
    track: 'elective',
    level: 'topic',
    outcomes: ['理解自动化应用构建中的设计一致性与最小可观测埋点'],
    status: 'draft',
  },
  'cs146s-w9': {
    track: 'elective',
    level: 'topic',
    outcomes: ['掌握 AI 应用上线后的内容级监控、告警与注入防御'],
    status: 'draft',
  },
  'cs146s-w10': {
    track: 'elective',
    level: 'topic',
    outcomes: ['梳理 AI 软件工程演进趋势与验证自动化核心条件'],
    status: 'draft',
  },
  'cs146s-final': {
    track: 'elective',
    level: 'topic',
    outcomes: ['完成软件工厂综合毕业项目并建立可复用验收流水线'],
    status: 'draft',
  },
};
