# Pandas 数据清洗与分析（`/course/pandas`）知识地图

> 状态：**已完成并发布（2026-12-27）**。8 章 · 25 节 · 177 题 · 8 个可自动判分的 Python/Pandas 小项目 + 1 个结课项目已全部落盘 `content-data/courses/pandas.json` 并通过双端（本地 `pandas 3.0.6` 与浏览器 Pyodide `pandas 2.3.3`）全量实测验收。  
> 运行基线：双端实测验证——浏览器 Pyodide **Python `3.13.2` + `pandas 2.3.3` + `numpy 2.2.5`**；本地 `.venv-pytorch` **Python `3.11.15` + `pandas 3.0.6` + `numpy 2.4.6`**。全课统一采用兼容 **pandas 2.3 与 3.0** 的现代写法（`'ME'`/`'QE'`/`'YE'`、`.ffill()`/`.bfill()`、`df.loc[mask, col] = ...`、显式 `observed=True`），并显式标注 2.x 与 3.0 差异（Copy-on-Write 默认开启与 `str` dtype 演进）。

## 1. 课程定位、合并边界与验证策略

- **路线**：数据分析第 3 门（`Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法`），`role: 'core'`
- **先修课程**：`python`（`/course/python`）
- **合并吸收**（按 `docs/merge-plan.md` 组 1）：吸收 `python-foundations-data`（Ch10–Ch12 NumPy/Pandas/清洗）与 `ml-python-data`（Ch1–Ch2 向量化与索引）核心内容；原草稿保留文件并维持 `draft` 隐藏
- **预计规模**：24 小时（**8 章 · 25 节 · 8 个可自动判分的 Python/Pandas 章节小项目 + 1 个结课项目**）
- **实测验证机制**：每节所有 `lang: "python"` `demos` 均通过真实 Python（pandas + numpy）执行并嵌入真实输出；全部 `code` 习题、8 个 `miniProject` 与 1 个 `capstoneProject` 均在本地 **pandas 3.0.6** 与浏览器 Pyodide **pandas 2.3.3** 双端实跑验证（参考答案通过、初始模板与空代码失败、含未见边界用例防硬编码）。

## 2. 权威来源与许可核对

| 编号 | 来源 | 核对地址 | 许可说明 | 使用方式 |
| --- | --- | --- | --- | --- |
| S1 | pandas 官方用户指南与 API 文档 | https://pandas.pydata.org/docs/user_guide/index.html | **BSD 3-Clause License** | 核对 API 行为、dtype、Copy-on-Write 与 2.x/3.0 变更，用自己的话编写 |
| S2 | UC Berkeley Data 100（Principles and Techniques of Data Science） | https://ds100.org/ | 课程仓库 BSD-2/3-Clause 或 MIT；教材 *Learning Data Science* CC BY-NC-ND 4.0 | 对照数据科学生命周期与 EDA/清洗/分组大纲，不照抄原文，仅作延伸外链 |
| S3 | Wes McKinney《Python for Data Analysis》第 3 版在线开放版 | https://wesmckinney.com/book/ | O'Reilly 版权（作者开放免费在线阅读） | 对照核心主题覆盖与工程最佳实践，不照抄原文，仅作延伸外链 |

> 外部链接仅作延伸阅读，移除所有外链后课程内容依然 100% 完整独立。

## 3. 完整章节与知识点地图（8 章 · 25 节 · 8 小项目 + 1 结课项目）

| 章节 / 章节小项目 | 节 ID | 小节标题 | 核心知识点 | 级别 | 先修 | 关键图解 / 交互 | 来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **第 1 章 `pandas-1`**：NumPy 向量化基石与核心数据结构（`pandas-proj-1`） | `pandas-l-1-1` | 为什么用 Pandas？本地环境与 NumPy 向量化直觉 | 表格式分析痛点、本地 `venv + pip install pandas`、ndarray 向量化与广播机制 | 核心 | `python` | `<PandasSvg name="numpy-broadcast-grid" />` | S1, S3 |
| | `pandas-l-1-2` | `Series`、`DataFrame`、数据类型与索引对齐 | `Series`/`DataFrame` 构建、`dtypes`/`shape`/`index`/`columns`、按索引自动对齐产生 `NaN` | 核心 | `pandas-l-1-1` | `<PandasSvg name="series-df-alignment" />` | S1, S2, S3 |
| | `pandas-l-1-3` | 读写 CSV/JSON/Excel 与首分钟数据体检 | `read_csv`/`to_csv`（`encoding`/`dtype`/`parse_dates`/`StringIO`）、`head`/`info`/`describe`/`value_counts` | 核心 | `pandas-l-1-2` | Mermaid（数据读入与体检流水线） | S1, S3 |
| **第 2 章 `pandas-2`**：精准索引、条件筛选与安全赋值（`pandas-proj-2`） | `pandas-l-2-1` | `loc` 与 `iloc`：标签索引与位置索引彻底分清 | `df[col]` vs `loc[行标签, 列名]`（闭区间）vs `iloc[行号, 列号]`（左闭右开）、`at`/`iat` | 核心 | `pandas-l-1-2` | `<PandasIndexDemo />` + `<PandasSvg name="loc-iloc-slice" />` | S1, S2 |
| | `pandas-l-2-2` | 布尔掩码、`isin`/`between` 与 `query` 筛选 | 向量化布尔运算 `&`/`|`/`~` 与括号优先级、`isin`/`between`/`query`、`nlargest`/`sort_values` | 核心 | `pandas-l-2-1` | `step-trace`（布尔掩码逐行过滤过程） | S1, S2 |
| | `pandas-l-2-3` | 链式赋值陷阱、Copy-on-Write 与索引重设 | `SettingWithCopyWarning` 根因、`df.loc[mask, col] = ...`、pandas 2.x/3.0 CoW、`set_index`/`reset_index` | 核心 | `pandas-l-2-2` | `<PandasSvg name="cow-assignment-trap" />` | S1, S3 |
| **第 3 章 `pandas-3`**：数据清洗：缺失、重复、类型与异常值（`pandas-proj-3`） | `pandas-l-3-1` | 缺失值全景与删除/填充策略 | `NaN`/`None`/`pd.NA`/`NaT`、`isna().sum()`、`dropna(subset=...)`、`fillna`/`.ffill()`/`.bfill()` | 核心 | `pandas-l-2-2` | `<MissingValueDemo />` + `<PandasSvg name="missing-decision-tree" />` | S1, S2, S3 |
| | `pandas-l-3-2` | 重复值识别、业务主键去重与数据审计 | `duplicated(subset=..., keep=...)`、`drop_duplicates`、排序后保留最新记录、`nunique` 审计 | 核心 | `pandas-l-2-2` | Mermaid（主键去重与冲突排查流） | S1, S2 |
| | `pandas-l-3-3` | 脏类型清洗、异常值识别与截断修复 | `to_numeric(errors='coerce')`、`astype`、`replace`、箱线图 IQR / 分位数异常值定位与 `.clip()` | 核心 | `pandas-l-3-1` | Mermaid（脏数据清洗诊断决策树） | S1, S2, S3 |
| **第 4 章 `pandas-4`**：列派生、文本清洗与分类类型（`pandas-proj-4`） | `pandas-l-4-1` | 特征派生、`np.where`/`np.select` 与分箱 | `assign` 链式派生、二分支 `np.where` / 多分支 `np.select`、等宽 `pd.cut` 与等频 `pd.qcut` | 核心 | `pandas-l-2-3`, `pandas-l-3-3` | `<PandasSvg name="cut-qcut-bins" />` | S1, S3 |
| | `pandas-l-4-2` | 向量化文本处理 `.str` 与 `explode` 拆行 | `.str.strip()`/`.lower()`/`.contains()`/`.replace()`/`.extract()` 正则捕获、`split` + `explode` | 核心 | `pandas-l-3-1` | Mermaid（脏文本链式清洗管道） | S1, S2, S3 |
| | `pandas-l-4-3` | `map`/`apply` 边界与 `Categorical` 有序分类 | `Series.map` 字典映射、何时避免 `apply(axis=1)`、`pd.Categorical(..., ordered=True)` 排序与省内存 | 核心/进阶 | `pandas-l-4-1` | `step-trace`（向量化 vs `apply` 执行对比） | S1, S3 |
| **第 5 章 `pandas-5`**：分组聚合：Split-Apply-Combine 核心范式（`pandas-proj-5`） | `pandas-l-5-1` | `groupby` 拆分-应用-合并与命名聚合 | `groupby` 装桶机制、`NamedAgg`（`新列名=(原列, 聚合函数)`）、多列分组与 `as_index=False` | 核心 | `pandas-l-3-1`, `pandas-l-4-1` | `<PandasSvg name="groupby-sac-flow" />` | S1, S2, S3 |
| | `pandas-l-5-2` | `agg` vs `transform` vs `filter` 三剑客 | `agg` 降维汇总、`transform` 原行数广播（组内占比 / 组内均值补缺）、`filter` 整组筛选 | 核心 | `pandas-l-5-1` | `<PandasSvg name="agg-transform-filter" />` | S1, S2, S3 |
| | `pandas-l-5-3` | 组内排名、分组 Top N 与 `groupby` 常见坑 | `groupby().rank(method=...)`、分组 Top N、`dropna=False` 保留缺失组、`observed=True` 分类陷阱 | 核心/进阶 | `pandas-l-5-2` | `step-trace`（分组 Top N 与 `transform` 回填） | S1, S3 |
| **第 6 章 `pandas-6`**：多表合并与长宽表重塑（`pandas-proj-6`） | `pandas-l-6-1` | `pd.merge` 四大连接、防扇出与对账 | `inner`/`left`/`right`/`outer`（对照 SQL JOIN）、`validate='many_to_one'` 防行数爆炸、`indicator=True` | 核心 | `pandas-l-3-2`, `pandas-l-5-1` | `<PandasSvg name="merge-validate-fanout" />` | S1, S2, S3 |
| | `pandas-l-6-2` | `pd.concat` 纵向/横向拼接与多表汇总 | `axis=0`/`axis=1`、`ignore_index=True`、`keys` 保留来源标签、列不齐时 `join='inner'/'outer'` | 核心 | `pandas-l-6-1` | Mermaid（多月报表纵向拼接与对齐流） | S1, S3 |
| | `pandas-l-6-3` | Tidy Data、`pivot_table` 透视与 `melt` 长宽转换 | 整洁数据三原则、`pivot` vs `pivot_table`（`margins`/`fill_value`）、`melt` 宽转长、`stack`/`unstack` | 核心/进阶 | `pandas-l-5-1`, `pandas-l-6-1` | `<PivotDiagram />` + `<PandasSvg name="melt-pivot-tidy" />` | S1, S2, S3 |
| **第 7 章 `pandas-7`**：时间序列：日期解析、重采样与滚动窗口（`pandas-proj-7`） | `pandas-l-7-1` | `DatetimeIndex`、`.dt` 提取与时区入门 | `pd.to_datetime(format=...)`、`.dt.year`/`month`/`dayofweek`、`date_range`、`tz_localize`/`tz_convert` | 核心 | `pandas-l-3-3` | Mermaid（原始日期串 → 时间索引解析流） | S1, S3 |
| | `pandas-l-7-2` | 重采样 `resample`、补齐断档与 `merge_asof` | 降频 `resample('ME'/'W')`、升频 `asfreq` + `.ffill()`、时间区间切片、近邻匹配 `pd.merge_asof` | 核心/进阶 | `pandas-l-7-1`, `pandas-l-6-1` | `<ResampleDemo />` | S1, S3 |
| | `pandas-l-7-3` | `shift`/`pct_change` 同比环比与 `rolling` 窗口 | `shift` 错位对比、`pct_change` 环比同比、`rolling(window, min_periods)` 移动均值、`expanding`/`ewm` | 核心/进阶 | `pandas-l-7-2` | `<RollingWindowDemo />` + `<PandasSvg name="resample-rolling-shift" />` | S1, S3 |
| **第 8 章 `pandas-8`**：工程化管道、性能优化与综合实战（`pandas-proj-8` + `pandas-capstone`） | `pandas-l-8-1` | 方法链与 `.pipe()` 构建可复现清洗管道 | 无副作用纯函数设计、`assign` + `query` + `.pipe()` 串联、告别碎片化临时变量 `df1/df2/df3` | 核心 | 第 1–7 章 | Mermaid（端到端 `.pipe()` 清洗管道） | S1, S2 |
| | `pandas-l-8-2` | 向量化性能原则、内存体检与分块处理 | `memory_usage(deep=True)`、数值降精度与 `category` 瘦身、`iterrows` 反模式、大文件 `chunksize` | 进阶 | `pandas-l-4-3`, `pandas-l-8-1` | `<PandasSvg name="pipe-memory-opt" />` | S1, S3 |
| | `pandas-l-8-3` | 数据质量断言与衔接 SQL / 可视化输出 | 主键唯一/非空/值域/金额守恒断言、从 SQLite 读入 `read_sql`、导出干净宽/长表供下游图表使用 | 核心 | `pandas-l-8-1` | Mermaid（数据质量门禁检查流） | S1, S2 |
| | `pandas-l-8-4` | 端到端零售经营分析实战 | 串联脏表清洗、四表合并、品类毛利、月度环比趋势与 RFM 客户分层全流程 + 权威延伸阅读 | 核心 | 第 1–7 章全部 | Mermaid（电商分析闭环架构图） | S1, S2, S3 |

## 4. 新增 SVG 图解清单（12 张，`PandasDiagrams.tsx`）

1. `numpy-broadcast-grid`（`pandas-l-1-1`）：NumPy `ndarray` 向量化计算与广播维度扩展网格
2. `series-df-alignment`（`pandas-l-1-2`）：`Series` / `DataFrame` 按索引自动对齐产生 `NaN` 图解
3. `loc-iloc-slice`（`pandas-l-2-1`）：`loc`（标签闭区间）与 `iloc`（位置左闭右开）切片对照
4. `cow-assignment-trap`（`pandas-l-2-3`）：链式赋值 vs `df.loc[mask, col] = ...` 与 Copy-on-Write 机制
5. `missing-decision-tree`（`pandas-l-3-1`）：缺失值处理决策树（保留 / 删除 / 均值中位数 / 前后向填充）
6. `cut-qcut-bins`（`pandas-l-4-1`）：`pd.cut`（等宽）vs `pd.qcut`（等频）分箱边界对比
7. `groupby-sac-flow`（`pandas-l-5-1`）：`groupby` Split-Apply-Combine 三阶段流水线
8. `agg-transform-filter`（`pandas-l-5-2`）：`agg`（降维）/ `transform`（等长广播）/ `filter`（整组筛选）行数对比
9. `merge-validate-fanout`（`pandas-l-6-1`）：`pd.merge` 扇出行数爆炸 vs `validate='many_to_one'` 护栏
10. `melt-pivot-tidy`（`pandas-l-6-3`）：宽表 `melt` 转长表与 `pivot_table` 透视双向变形
11. `resample-rolling-shift`（`pandas-l-7-3`）：`resample` 降频、`shift` 错位与 `rolling(3)` 滑动窗口图解
12. `pipe-memory-opt`（`pandas-l-8-2`）：方法链 `.pipe()` 管道与 dtype 降精度内存瘦身对比
