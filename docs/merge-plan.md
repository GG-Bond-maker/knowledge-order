# 重复课程合并与体系整理方案（待用户确认）

> 状态：**提案待确认**（阶段 2 仅输出方案与元数据归类，**不执行任何课程内容合并，不删除任何课程文件**）。
> 目标：分门别类、层层递进、去除无意义重复，同时保留全部优质知识点、练习与项目，确保知识点足够全面且详细。

---

## 一、五大学习路线总架构

1. **公共基础（foundation）**：`python`（唯一零基础起点，阶段 3 样板课）
2. **数据分析（data-analysis）**：`excel` → `sql` → `pandas` → `viz` → `stats-foundations` → `methodology`（进阶：`causal-inference`、`biz-analysis`）
3. **AI 应用开发（ai-app）**：`python-engineering-practices` → `python-llm-applications` → `llm-b1`（RAG）→ `llm-b2`（Agent）→ `llm-b3`（部署与评测）
4. **大模型原理（llm-theory）**：`ml-math` → `ml-foundations` → `ml-classical-algorithms` → `ml-deep-learning` → `ml-transformer-llm` → `llm-a1`（手写大模型）
5. **选修（elective）**：量化、爬虫、算法、数据挖掘、论文导读、数据工程、AI 原生软件工程等

---

## 二、逐组重复课程合并方案

### 组 1：Python 4 门重叠（**主干 ID `python` 已在 `/grill-me` 拍板**）

| 课程 ID | 现状规模 | 拟处置 | 吸收/剥离明细 |
| :--- | :--- | :--- | :--- |
| `python` | 6 章 / 34 节 / 195 题 | **保留为唯一主干** | 作为公共基础 Python 样板课，融合优质练习并补齐虚拟环境、OOP 基础、调试与测试基础 |
| `python-foundations-data` | 12 章 / 32 节 / 96 题 | 吸收后保持 `draft` 隐藏 | Ch1–Ch9 零基础结构（解释器模型、引用、控制流、函数 LEGB、异常/Traceback、文件 CSV/JSON、pathlib/datetime/re）并入 `python`；Ch10–Ch12（NumPy/pandas/清洗）移交 `pandas` |
| `ml-python-data` | 5 章 / 15 节 / 36 题 | 吸收后保持 `draft` 隐藏 | Ch1–Ch2 向量化与索引并入 `pandas`；Ch3–Ch5 缺失/异常值治理、EDA 与防泄漏 Pipeline 移交 `ml-foundations` / `ml-engineering` |
| `quant-python` | 3 章 / 3 节 / 30 题 | 吸收后保持 `draft` 隐藏 | 金融时序重采样、MACD/RSI 向量化案例吸收进 `quant-xquant` 对应章节 |

> 下游先修同步：阶段 3 验收 `python` 后，统一把下游依赖 `python-foundations-data` 的前置改为 `python`。

---

### 组 2：深度学习 2 门重叠（待确认主干）

| 课程 ID | 现状规模 | 推荐处置 | 说明 |
| :--- | :--- | :--- | :--- |
| `ml-deep-learning` | 6 章 / 12 节 / 42 题 | **推荐为主干** | 体系从神经元、反向传播到 CNN/RNN/PyTorch，与大模型原理主线衔接更自然 |
| `deep-learning` | 7 章 / 21 节 / 84 题 | 吸收后保持 `draft` 隐藏 | 将其更丰富的练习题、优化/正则化与生成模型前瞻章节吸收到 `ml-deep-learning` 后隐藏（或若你更偏好 `deep-learning` 作为 ID 亦可对调） |

---

### 组 3：机器学习 3 门衔接（建议明确分层，减少重复）

| 课程 ID | 现状规模 | 推荐处置 | 边界划分 |
| :--- | :--- | :--- | :--- |
| `ml-foundations` | 5 章 / 16 节 / 36 题 | 保留（入门） | 问题定义、数据切分、泛化/偏差方差、防泄漏基线流程 |
| `ml-classical-algorithms` | 5 章 / 15 节 / 43 题 | 保留（进阶） | 线性模型、SVM、树与集成、聚类降维、概率图/EM 推导与动手实现（Ch1 已深度重写） |
| `ml-engineering` | 5 章 / 12 节 / 35 题 | 拟合并或留作专题 | 若合并：特征工程与评估产线并入 `ml-foundations` / `ml-classical-algorithms` 尾章；若保留：作为「机器学习工程化」进阶选修 |

---

### 组 4：LLM / Agent / AI 自动化重叠

| 课程 ID | 现状规模 | 推荐处置 | 说明 |
| :--- | :--- | :--- | :--- |
| `python-llm-applications` | 8 章 / 16 节 / 64 题 | 保留为主干（大模型调用） | 聚焦 API 调用、结构化输出、Prompt 工程与基础应用编排 |
| `llm-b1` | 6 章 / 7 节 / 55 题 | 保留为主干（RAG） | 剥离与 `python-llm-applications` 重复的 API 入门，深挖分块、召回、重排与评测 |
| `llm-b2` | 6 章 / 12 节 / 65 题 | **保留为主干（Agent）** | 吸收 `python-agent-development` 的多 Agent/工具工程实战 |
| `python-agent-development` | 8 章 / 16 节 / 64 题 | 吸收后保持 `draft` 隐藏 | 避免两门独立 Agent 课割裂路径 |
| `llm-b3` | 4 章 / 8 节 / 46 题 | 保留为主干（部署与评测） | 补充应用侧评测集、延迟/成本监控与上线清单 |
| `ml-llm-applications` | 5 章 / 11 节 / 30 题 | 保持 `draft` 隐藏 | 与 `llm-b1`/`b2`/`b3` 高度重叠的速通课 |
| `ai-auto-m1`~`m5` | 21 章 / 21 节 / 213 题 | 精华吸收后 `draft` 隐藏 | 将风险分级、RPA vs API、上下文组装、固定评估集与提示注入防线等亮点并入 `llm-b2`/`llm-b3` 或保留为独立专题 |

---

### 组 5：Transformer 与大模型原理细分

| 课程 ID | 现状规模 | 推荐处置 | 说明 |
| :--- | :--- | :--- | :--- |
| `ml-transformer-llm` | 5 章 / 15 节 / 31 题 | 保留为主干（Transformer） | 从注意力张量变换讲透架构 |
| `llm-a1` | 16 章 / 44 节 / 313 题 | 保留为主干（手写大模型） | 仓库内质量最厚实的大模型主干课，阶段 4 按新标准升级 |
| `llm-a2`、`llm-a3`、`llm-a4`、`llm-a5`、`llm-b4` | 26 章 / 52 节 / 316 题 | 保留为大模型进阶专题 | 训练原理、LLaMA 演进、MoE、语料工程、后训练与推理模型，主干完成后按需深入 |

---

### 组 6：量化交易 12 门重叠

| 课程 ID | 现状规模 | 推荐处置 | 说明 |
| :--- | :--- | :--- | :--- |
| `quant-xquant` | 10 章 / 43 节 / 438 题 | **保留为量化主干** | 实证深度极佳，作为量化选修唯一主干 |
| `financial-statements` | 18 章 / 126 节 / 240 题 | 保留为独立专题 | 财务报表与企业估值，定位清晰不与 `quant-xquant` 冲突 |
| `quant-market` / `quant-math` / `quant-data` / `quant-strategy` / `quant-backtest` / `quant-portfolio` / `quant-ml` / `quant-live` / `quant-project`（+ `quant-python`） | 10 门共 30 章 / 82 节 / 300 题 | 精华吸收后保持 `draft` 隐藏 | 均为固定 3 章 30 题的模板化速通课，补充衍生品/微结构等独有概念后隐藏 |

---

### 组 7：其他选修课程整理

- **`algo`**（8 章 / 22 节 / 94 题）：保留为选修主干，阶段 4 补齐回溯、贪心、并查集、Trie、KMP 等高频缺口。
- **`web-crawling`**（12 章 / 36 节 / 349 题）：保留为选修主干，体系扎实。
- **`mining-prep` ~ `mining-graph`**（5 门各 4 章 4 节）：当前为「1 章 1 巨篇」，升级时建议合并为 1 门完整《数据挖掘实战》或拆小节降低认知负荷。
- **`paper-foundation` ~ `paper-training`**（6 门各 3–6 章 1 节/章）：保留为「论文导读」专题选修，升级时拆小节并核实每篇论文原始链接与许可。
- **`dbt-analytics-engineering` / `airflow-data-engineering`**：保留为「数据工程」选修，各补齐真实实操与边界练习。
- **`cs146s-w1` ~ `w10` + `cs146s-final`**（11 门）：属于同一门课的 11 个周次，建议后续整合为 1 门完整专题课（`cs146s`）或保留为折叠系列，避免首页/侧边栏过于碎散。

---

## 三、全站 74 门课程总览（核对覆盖 74/74）

| 目标路线 | 数量 | 课程 ID |
| :--- | :---: | :--- |
| **公共基础** | 2 | `python`（主干）, `python-foundations-data`（待并入后隐藏） |
| **数据分析** | 8 | `excel`, `sql`, `pandas`, `viz`, `stats-foundations`, `methodology`, `causal-inference`, `biz-analysis` |
| **AI 应用开发** | 12 | `python-engineering-practices`, `python-llm-applications`, `llm-b1`, `llm-b2`, `llm-b3`, `python-agent-development`（待并入 `llm-b2`）, `ml-llm-applications`（重复隐藏）, `ai-auto-m1`~`m5`（待吸收隐藏） |
| **大模型原理** | 14 | `ml-math`, `ml-python-data`（待拆分吸收）, `ml-foundations`, `ml-classical-algorithms`, `ml-engineering`, `ml-deep-learning`, `deep-learning`（待与 `ml-deep-learning` 合并）, `ml-transformer-llm`, `llm-a1`, `llm-a2`, `llm-a3`, `llm-a4`, `llm-a5`, `llm-b4` |
| **选修** | 38 | `algo`, `web-crawling`, `quant-xquant`, `financial-statements`, `quant-market`~`quant-project`（10 门待吸收隐藏）, `mining-prep`/`freq`/`cluster`/`recsys`/`graph`（5 门）, `paper-foundation`/`transformer`/`vision`/`theory`/`reasoning`/`training`（6 门）, `dbt-analytics-engineering`, `airflow-data-engineering`, `cs146s-w1`~`w10` + `cs146s-final`（11 门） |
| **合计** | **74** | 全部保留文件，无删除；达标前统一 `status: draft` |

---

## 四、需要你确认的 4 个合并决定

1. 深度学习主干：选 `ml-deep-learning` 还是 `deep-learning`？
2. `ml-engineering`：并入 `ml-foundations` / `ml-classical-algorithms`，还是保留为独立进阶课？
3. `ai-auto-m1`~`m5` 与 `python-agent-development`：是否同意将精华并入 `llm-b2` / `llm-b3` 后隐藏？
4. `mining-*`（5 门）与 `cs146s-*`（11 门）：升级时是否同意分别合并成 1 门完整课程以减少碎片化？
