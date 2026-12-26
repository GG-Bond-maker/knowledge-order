# Excel 数据处理与分析（`/course/excel`）知识地图

> 状态：已完成并发布（2026-12-26），全 8 章 24 节、8 个小项目与 1 个结课项目均已通过结构、实跑及真实 Chrome + Pyodide 3.13.2 验收。  
> 版本基线：**Microsoft 365 / Excel 2021+**；凡涉及新函数（如 `XLOOKUP`、`FILTER`、`UNIQUE`、`SORT`、`LET`、`TEXTBEFORE` / `TEXTAFTER`），正文均标注版本并给出 Excel 2019 / WPS / Google Sheets 的替代写法。

## 1. 课程定位与验证策略

- **路线**：数据分析（第 1 门：`Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法`）
- **级别**：入门 → 进阶衔接
- **前置课程**：无（零基础可学，仅默认会使用电脑）
- **预计时长**：18–24 小时（8 章 · 24 节 · 8 个章节小项目 + 1 个结课项目）
- **双轨验证模式**：浏览器无原生 Excel 应用，因此每节包含至少 2 个 `demos`：
  1. 原生 Excel 公式与操作步骤（`lang: "text"`）
  2. 可在站内 Pyodide 3.13.2 / 本地 Python 实跑的计算核对脚本（`lang: "python"`），输出以实测为准
- 所有 `code` 练习、8 个 `miniProject` 与 1 个 `capstoneProject` 均采用可自动判分的 Python 指标/公式逻辑函数，并附 4–6 组边界测试。

## 2. 权威来源与许可核对

| 编号 | 来源 | 核对 URL | 许可说明 | 使用方式 |
| --- | --- | --- | --- | --- |
| S1 | Microsoft Excel 官方函数文档（按字母 / 按分类） | https://support.microsoft.com/en-us/office/excel-functions-alphabetical-b3944172-3323-4c89-955a-b2f143c09e53 <br> https://support.microsoft.com/en-us/office/excel-functions-by-category-5f91f4e9-7b42-46d2-9bd1-63f26a86c0eb | Microsoft 使用条款（保留版权） | 仅核对函数签名、行为与版本兼容性，不照抄原文 |
| S2 | Microsoft Excel 官方文档：Power Query 与 Power Pivot 入门 | https://support.microsoft.com/en-us/office/learn-to-use-power-query-and-power-pivot-in-excel-fea2eaed-ae57-4ebc-8e52-f32103af0a2d | Microsoft 使用条款（保留版权） | 仅核对概念与操作路径，延伸阅读链接 |
| S3 | Microsoft Learn：Power Query & DAX | https://learn.microsoft.com/en-us/power-query/ <br> https://learn.microsoft.com/en-us/dax/ | 文档 **CC BY 4.0**，代码示例 **MIT** | 参考概念与术语体系，自行重写中文讲解 |
| S4 | OpenStax《Workplace Software and Skills》Ch9–Ch11 | https://openstax.org/books/workplace-software-skills/pages/1-chapter-scenario | **CC BY-NC-SA 4.0**（非商业性相同方式共享） | 仅对照基础电子表格教学大纲，不搬运正文 |

> 说明：外部链接仅作延伸阅读，移除所有外链后课程内容依然完整独立。

## 3. 完整章节与知识点地图（8 章 · 24 节 · 8 小项目 + 1 结课项目）

### 第 1 章 `excel-1`：Excel 工作台、一维表与引用基础（小项目 `excel-proj-1`）

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-1-1` | 界面结构、公式输入与工作簿管理 | 工作簿/工作表/单元格、编辑栏、公式以 `=` 开头、运算优先级、保存格式 `.xlsx` vs `.csv`、显示公式（`Ctrl + \``）、冻结窗格 | 核心 | 无 | Mermaid（公式计算与重算流程） | S1, S4 |
| `excel-l-1-2` | 一维明细表规范与超级表 `Ctrl+T` | 一维表 vs 二维表、五条建表硬规则、合并单元格危害、超级表结构化引用与自动扩展 | 核心 | `excel-l-1-1` | `<ExcelSvg name="tidy-vs-messy-table" />` | S1, S4 |
| `excel-l-1-3` | 相对、绝对与混合引用（含名称管理） | `A1` / `$A$1` / `A$1` / `$A1`、`F4` 切换、交叉汇总矩阵、定义名称与全局作用域 | 核心 | `excel-l-1-2` | `<ExcelRefDemo />` + `<ExcelSvg name="cell-ref-grid" />` | S1, S4 |

- **小项目 `excel-proj-1`**：销售订单一维表校验与跨币种报价计算器（结构体检 + 绝对/混合引用平移验证）。

### 第 2 章 `excel-2`：数据类型、常见错误值与数据清洗（小项目 `excel-proj-2`）

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-2-1` | 数据类型陷阱：文本型数字、日期序列号与时间 | 左对齐/绿三角、分列与乘 1 转换、1900 vs 1904 日期系统（1462 天差）、时间小数、`DATE`/`EOMONTH`/`DATEDIF` | 核心 | `excel-l-1-2` | `<ExcelSvg name="excel-date-serial" />` | S1, S4 |
| `excel-l-2-2` | 八大错误值排查与容错函数 | `#N/A`、`#VALUE!`、`#REF!`、`#DIV/0!`、`#NAME?`、`#NUM!`、`#####`、`#SPILL!`、`IFERROR` vs `IFNA` | 核心 | `excel-l-2-1` | `<ExcelSvg name="excel-errors-map" />` | S1 |
| `excel-l-2-3` | 文本清洗、定位填充与数据验证 | `TRIM`/`CLEAN`/`SUBSTITUTE`/`LEFT`/`MID`/`RIGHT`/`FIND`/`TEXTBEFORE`（365）、`Ctrl+G` 定位空值、删除重复值、下拉验证 | 核心 | `excel-l-2-1` | Mermaid（5 步脏数据清洗流水线） | S1, S4 |

- **小项目 `excel-proj-2`**：原始导单文本清洗与日期/错误值体检管线。

### 第 3 章 `excel-3`：逻辑判断、条件统计与数组乘积（小项目 `excel-proj-3`）

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-3-1` | 逻辑判断：`IF`、`AND`/`OR`/`NOT` 与 `IFS` | 真假值与短路、`IF` 嵌套、`IFS`（2019+/365）与区段边界顺序、布尔转 0/1 | 核心 | `excel-l-2-2` | Mermaid（嵌套 `IF` 与 `IFS` 决策流） | S1, S4 |
| `excel-l-3-2` | 多条件聚合：`SUMIFS`、`COUNTIFS`、`AVERAGEIFS` | 参数顺序陷阱、通配符 `*`/`?`/`~`、日期区间条件、混合引用批量生成报表 | 核心 | `excel-l-1-3`, `excel-l-3-1` | `<ExcelSvg name="sumifs-regions" />` | S1 |
| `excel-l-3-3` | 权重汇总与多条件利器：`SUMPRODUCT` | 逐元素相乘再求和、布尔条件数组 `--(条件)`、加权平均、替代复杂 `SUMIFS` 与避坑 | 核心/进阶 | `excel-l-3-2` | `step-trace`（`SUMPRODUCT` 逐行演算） | S1 |

- **小项目 `excel-proj-3`**：多维度销售业绩分级与加权达成率汇总引擎。

### 第 4 章 `excel-4`：查找引用与动态数组公式（小项目 `excel-proj-4`）

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-4-1` | `VLOOKUP` 原理、精确匹配与五大翻车现场 | 四参数解剖、第四参数必写 `FALSE`/`0`、左查限制、类型不匹配、重复键只返第一条 | 核心 | `excel-l-2-2` | `<ExcelSvg name="vlookup-anatomy" />` | S1 |
| `excel-l-4-2` | `INDEX + MATCH` 双向查找与 `XLOOKUP` | `MATCH` 定位 + `INDEX` 取值、左查与插列不崩、二维矩阵查询、`XLOOKUP`（365/2021+） | 核心 | `excel-l-4-1` | `step-trace`（`INDEX+MATCH` 双向定位） | S1 |
| `excel-l-4-3` | 动态数组溢出：`FILTER`、`UNIQUE`、`SORT`、`LET` | 溢出区域与 `#` 引用、`#SPILL!` 处理、`FILTER` 多条件、`UNIQUE`/`SORT`、2019/WPS 替代方案 | 进阶 | `excel-l-4-2` | `<ExcelSvg name="dynamic-array-spill" />` | S1 |

- **小项目 `excel-proj-4`**：商品 SKU 双向价格查询、缺失核对与动态筛选报表器。

### 第 5 章 `excel-5`：数据透视表与切片器交互

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-5-1` | 透视表四象限与值汇总/显示方式 | 行/列/值/筛选、求和与计数陷阱、行/列百分比、差异与累计 | 核心 | `excel-l-1-2`, `excel-l-3-2` | `<ExcelSvg name="pivot-quadrants" />` | S1, S4 |
| `excel-l-5-2` | 分组、计算字段与计算项 | 日期按年月季分组、数值分箱、计算字段陷阱（先聚合后算比率） | 核心 | `excel-l-5-1` | Mermaid（透视聚合顺序） | S1 |
| `excel-l-5-3` | 切片器、日程表与联动看板设计 | 报表连接、同步刷新、布局规范、性能注意 | 进阶 | `excel-l-5-2` | Mermaid（切片器联动拓扑） | S1 |

- **小项目 `excel-proj-5`**：Python 模拟透视表聚合、分箱与占比/环比计算。

### 第 6 章 `excel-6`：Power Query 与多表数据模型

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-6-1` | Power Query 自动化清洗与逆透视 | 查询编辑器、应用步骤、二维表转一维表（逆透视列）、拆分与类型指定 | 核心 | `excel-l-2-3` | Mermaid（PQ 清洗步骤管道） | S2, S3 |
| `excel-l-6-2` | 追加查询、合并查询与文件夹批量导入 | `Append` vs `Merge`、连接类型（Left/Inner）、从文件夹合并月度 CSV | 进阶 | `excel-l-6-1` | Mermaid（Append vs Merge） | S2, S3 |
| `excel-l-6-3` | Power Pivot 关系模型与 DAX 度量值入门 | 事实表/维度表星型模型、一对多关系、显式度量值、`CALCULATE` 直觉 | 进阶 | `excel-l-5-1`, `excel-l-6-2` | `<ExcelSvg name="star-schema-excel" />` | S2, S3 |

- **小项目 `excel-proj-6`**：逆透视 + 多表合并 + 星型模型 DAX 度量模拟。

### 第 7 章 `excel-7`：图表选择、条件格式与打印汇报

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-7-1` | 选对图表：对比、趋势、构成、分布与关系 | 柱状/折线/散点/直方图/组合图、避免误导性双轴与截断零点 | 核心 | `excel-l-5-1` | Mermaid（图表选择决策树） | S4 |
| `excel-l-7-2` | 条件格式：公式驱动规则与数据条/色阶 | 相对/混合引用公式规则、整行高亮、Top/Bottom、优先级与停用 | 核心 | `excel-l-1-3`, `excel-l-3-1` | `<ExcelSvg name="cond-format-row" />` | S1, S4 |
| `excel-l-7-3` | 专业表格排版与一页打印汇报规范 | 字体对齐层次、千分位与自定义数字格式、打印标题行与页脚 | 核心 | `excel-l-7-1` | Mermaid（报表视觉检查清单） | S4 |

- **小项目 `excel-proj-7`**：异常预警规则引擎与报表格式化摘要生成。

### 第 8 章 `excel-8`：假设分析、工作流自动化与结课实战

| 节 ID | 标题 | 核心知识点 | 级别 | 先修 | 配图 | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `excel-l-8-1` | 假设分析：单变量求解、模拟运算表与方案管理器 | Goal Seek 反推盈亏平衡、单/双变量敏感性矩阵、方案对比 | 进阶 | `excel-l-1-3`, `excel-l-3-1` | `step-trace`（敏感性矩阵推演） | S1, S4 |
| `excel-l-8-2` | Excel 与 SQL / Python 协作边界与排错清单 | 什么时候用 Excel / PQ / SQL / Pandas、大文件卡顿治理、审计公式链 | 核心 | `excel-l-6-2` | Mermaid（工具选型边界图） | S2, S3 |
| `excel-l-8-3` | 端到端月度经营分析报表复盘 | 原始导入 → 清洗 → 建模 → 汇总 → 预警 → 汇报自检清单 | 核心 | 第 1–7 章全部 | Mermaid（端到端分析闭环） | S1–S4 |

- **小项目 `excel-proj-8`**：盈亏平衡反推与定价×销量双变量敏感性分析。
- **结课项目 `excel-capstone`**：零售企业月度经营分析工作簿（Python 端到端自动化核对实现：脏订单清洗 + SKU 关联 + 渠道/城市透视指标 + 毛利与预警 + 敏感性矩阵）。

## 4. 新增 SVG 图解清单（10 张，`ExcelDiagrams.tsx`）

1. `tidy-vs-messy-table`（`excel-l-1-2`）：二维合并报表 vs 一维明细表结构对比
2. `cell-ref-grid`（`excel-l-1-3`）：`A1` / `$A$1` / `A$1` / `$A1` 四格拖拽平移箭头图
3. `excel-date-serial`（`excel-l-2-1`）：1900 / 1904 日期序列号与时间小数轴
4. `excel-errors-map`（`excel-l-2-2`）：八大错误值定位与排查决策地图
5. `sumifs-regions`（`excel-l-3-2`）：`SUMIFS` 求和区域与条件区域一一对应图
6. `vlookup-anatomy`（`excel-l-4-1`）：`VLOOKUP` 四参数解剖与左查限制图示
7. `dynamic-array-spill`（`excel-l-4-3`）：动态数组溢出区域与 `#SPILL!` 阻塞示意
8. `pivot-quadrants`（`excel-l-5-1`）：数据透视表四象限与交叉输出映射
9. `star-schema-excel`（`excel-l-6-3`）：事实表与维度表一对多星型模型
10. `cond-format-row`（`excel-l-7-2`）：`=$E2>1000` 混合引用驱动整行高亮示意
