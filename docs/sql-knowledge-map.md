# SQL 数据库查询与分析（`/course/sql`）知识地图

> 状态：**已完成并发布（2026-12-27）**。7 章 · 23 节 · 167 题 · 7 个 SQL 小项目 + 1 个 SQL 结课项目已全部落盘 `content-data/courses/sql.json` 并通过实测验证。  
> 运行基线：站内 `sql.js` **SQLite `3.54.0`**（实测支持窗口函数、`FILTER (WHERE ...)`、`RIGHT / FULL OUTER JOIN`、`WITH RECURSIVE`、`EXPLAIN QUERY PLAN`）；凡涉及方言差异均显式标注 **PostgreSQL** 与 **MySQL** 对应写法。

## 1. 课程定位与验证策略

- **路线**：数据分析（第 2 门：`Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法`）
- **级别**：入门 → 进阶衔接
- **前置课程**：无（零基础可学；建议了解第 1 门 Excel 的“一维明细表”直觉）
- **预计时长**：22 小时（7 章 · 23 节 · 7 个可自动判分的 SQL 章节小项目 + 1 个 SQL 结课项目）
- **内置数据集**：`retail` 零售经营库（`customers` 15 行含 `NULL`、`products` 12 行、`orders` 45 行含“已取消”、`order_items` 订单明细表）
- **实测验证机制**：每节所有 `lang: "sql"` `demos` 均通过 `sql.js`（SQLite `3.54.0`）实跑并嵌入真实输出；全部 `sql` 习题、7 个 `miniProject` 与 1 个 `capstoneProject` 均在浏览器内真实执行 SQLite 判分（校验参考 SQL 通过、初始模板与空 SQL 失败）。

## 2. 权威来源与许可核对

| 编号 | 来源 | 核对地址 | 许可说明 | 使用方式 |
| --- | --- | --- | --- | --- |
| S1 | SQLite 官方文档（语言参考、窗口函数、执行计划） | https://www.sqlite.org/docs.html | **Public Domain（公共领域 / 等价 CC0）** | 核对语法、函数与 `EXPLAIN QUERY PLAN` 行为，用自己的话编写 |
| S2 | PostgreSQL 官方文档（当前版教程与 SQL 参考） | https://www.postgresql.org/docs/current/ | **PostgreSQL License**（类 BSD/MIT 宽松许可） | 对照标准 SQL 语义、窗口帧与方言差异，延伸阅读链接 |
| S3 | CMU 15-445/645 Intro to Database Systems（Modern SQL 讲义） | https://15445.courses.cs.cmu.edu/ | 高校公开课程资料（保留版权） | 仅对照知识点大纲与现代 SQL 体系，不抄写原文 |

> 说明：外部链接仅作延伸阅读，移除所有外链后课程内容依然完整独立。

## 3. 完整章节与知识点地图（7 章 · 23 节 · 7 小项目 + 1 结课项目）

| 章节 / 小项目 | 节 ID | 小节标题 | 核心知识点 | 级别 | 先修 | 配图 / 交互 | 来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **第 1 章 `sql-1`**：关系数据库、`SELECT` 基础与逻辑执行顺序（`sql-proj-1`） | `sql-l-1-1` | 数据库、关系表、主外键与环境说明 | 数据库/表/行/列、主键/外键、ER 关系、站内 SQLite 3.54 与本地环境 | 核心 | 无 | `<SqlSvg name="retail-er-schema" />` | S1, S3 |
| | `sql-l-1-2` | `SELECT` 基础、别名、表达式与整数除法 | `SELECT`/`FROM`、`AS`、算术与 `CAST`、`1/2=0` 陷阱、`\|\|` vs `CONCAT`、注释 | 核心 | `sql-l-1-1` | `<SqlSvg name="sql-types-cast" />` | S1, S2 |
| | `sql-l-1-3` | SQL 逻辑执行顺序与 `NULL` 三值逻辑 | 书写顺序 vs 执行顺序（别名可见性）、`TRUE/FALSE/UNKNOWN`、`IS NULL`、`COALESCE` | 核心 | `sql-l-1-2` | `step-trace`（逻辑执行顺序）+ `<SqlSvg name="null-three-valued" />` | S1, S2 |
| **第 2 章 `sql-2`**：行级筛选、排序分页与条件分支（`sql-proj-2`） | `sql-l-2-1` | `WHERE` 筛选、逻辑优先级与 `NOT IN` 陷阱 | `AND`/`OR`/`NOT` 括号、`BETWEEN` 闭区间、`IN`、`NOT IN` 遇 `NULL` 返回空集陷阱 | 核心 | `sql-l-1-3` | `<SqlSvg name="where-not-in-null" />` | S1, S2 |
| | `sql-l-2-2` | 模糊匹配 `LIKE`、去重与排序分页 | `%`/`_` 通配与转义、`DISTINCT`、`ORDER BY` 与 `NULLS LAST`、`LIMIT/OFFSET` | 核心 | `sql-l-2-1` | Mermaid（筛选→去重→排序→分页流） | S1, S2 |
| | `sql-l-2-3` | `CASE WHEN` 条件分支、字符串与日期函数 | 搜索/简单 `CASE WHEN`、`STRFTIME` vs `DATE_TRUNC`、`TRIM`/`SUBSTR`、`NULLIF` 防除零 | 核心 | `sql-l-2-1` | Mermaid（`CASE WHEN` 短路分支） | S1, S2 |
| **第 3 章 `sql-3`**：聚合函数、分组统计与业务口径（`sql-proj-3`） | `sql-l-3-1` | 五大聚合函数与 `COUNT` / `NULL` 陷阱 | `COUNT(*)` vs `COUNT(列)` vs `COUNT(DISTINCT)`、`SUM`/`AVG`/`MIN`/`MAX` 对 `NULL` 行为 | 核心 | `sql-l-1-3` | `<SqlSvg name="count-null-trap" />` | S1, S2 |
| | `sql-l-3-2` | `GROUP BY` 装桶机制与 `WHERE` vs `HAVING` | 分组规则、非聚合列陷阱、`WHERE` 分组前 vs `HAVING` 分组后、多列分组 | 核心 | `sql-l-3-1` | `step-trace`（`GROUP BY` 装桶与 `HAVING`） | S1, S2 |
| | `sql-l-3-3` | 条件聚合（行转列）与精确指标口径 | `SUM(CASE WHEN ...)` 与 `FILTER (WHERE ...)`、先聚后除毛利率/客单价、剔除取消单 | 核心 | `sql-l-3-2` | `<SqlSvg name="cond-agg-pivot" />` | S1, S2, S3 |
| **第 4 章 `sql-4`**：多表连接（`JOIN`）、反连接与集合运算（`sql-proj-4`） | `sql-l-4-1` | `INNER`、`LEFT`、`RIGHT` 与 `FULL OUTER JOIN` | 四种连接匹配规则、多表表别名、SQLite 3.39+ / PostgreSQL / MySQL 差异 | 核心 | `sql-l-1-1`, `sql-l-2-1` | `<SqlJoinDemo />` + `<SqlSvg name="join-venn-rows" />` | S1, S2 |
| | `sql-l-4-2` | `JOIN` 两大杀手：行数放大与 `ON` vs `WHERE` | 一对多/多对多扇出金额翻倍、`LEFT JOIN` 右表条件误放 `WHERE` 退化为内连接 | 核心 | `sql-l-4-1`, `sql-l-3-2` | `<SqlSvg name="join-fanout-trap" />` | S1, S2 |
| | `sql-l-4-3` | 自连接、反连接与四表星型关联 | `LEFT JOIN ... IS NULL` 反连接找未下单客户、四表零售库串联计算口径 | 核心 | `sql-l-4-2` | Mermaid（反连接与四表串联路径） | S1, S2 |
| | `sql-l-4-4` | 集合运算：`UNION`、`UNION ALL`、`INTERSECT`、`EXCEPT` | 纵向合并列对齐、`UNION ALL` 性能优势、交集与差集对账 | 进阶 | `sql-l-4-1` | `<SqlSvg name="set-operations" />` | S1, S2 |
| **第 5 章 `sql-5`**：子查询、CTE 与窗口函数（`sql-proj-5`） | `sql-l-5-1` | 子查询：标量、派生表与 `EXISTS` | 独立 vs 相关子查询、`EXISTS` 免疫 `NULL`、派生表先聚合再连接防扇出 | 核心 | `sql-l-3-2`, `sql-l-4-2` | Mermaid（独立 vs 相关子查询流） | S1, S2, S3 |
| | `sql-l-5-2` | `WITH` 公用表表达式（CTE）与递归 CTE | 分步拆解复杂查询、多段 CTE 串联、`WITH RECURSIVE` 生成连续日期维度 | 核心/进阶 | `sql-l-5-1` | Mermaid（多段 CTE 管道） | S1, S2, S3 |
| | `sql-l-5-3` | 窗口函数基础：`OVER`、`PARTITION BY` 与排名 | 保留明细行的聚合、`ROW_NUMBER`/`RANK`/`DENSE_RANK` 对比、分组 Top N 模板 | 核心 | `sql-l-5-2` | `<SqlSvg name="window-rank-compare" />` | S1, S2, S3 |
| | `sql-l-5-4` | 窗口函数进阶：`LAG`/`LEAD`、累计与滑动帧 | `LAG`/`LEAD` 算环比留存、累计和、`ROWS BETWEEN ...` 移动平均与帧边界差异 | 进阶 | `sql-l-5-3` | `step-trace`（滑动窗口帧）+ `<SqlSvg name="window-frame-slide" />` | S1, S2, S3 |
| **第 6 章 `sql-6`**：表结构设计、DDL/DML 与事务安全（`sql-proj-6`） | `sql-l-6-1` | `CREATE TABLE`、完整性约束与范式直觉 | `PRIMARY KEY`、`FOREIGN KEY`、`NOT NULL`、`UNIQUE`、`CHECK`、`DEFAULT`、减少冗余 | 核心 | `sql-l-1-1` | Mermaid（约束拦截非法写入） | S1, S2 |
| | `sql-l-6-2` | 安全的 `INSERT`、`UPDATE`、`DELETE` | 批量写入、改删前先用同 `WHERE` 做 `SELECT` 演练、防无 `WHERE` 误删全表 | 核心 | `sql-l-2-1`, `sql-l-6-1` | Mermaid（先查后改安全流） | S1, S2 |
| | `sql-l-6-3` | 事务（ACID）与视图（`VIEW`） | `BEGIN`/`COMMIT`/`ROLLBACK` 原子性、ACID 直觉、用 `CREATE VIEW` 固化指标口径 | 核心/进阶 | `sql-l-6-2` | Mermaid（事务提交与回滚状态机） | S1, S2, S3 |
| **第 7 章 `sql-7`**：索引原理、执行计划与综合业务实战（`sql-proj-7` + `sql-capstone`） | `sql-l-7-1` | B-Tree 索引原理、最左前缀与覆盖索引 | 全表扫描 vs 索引查找、联合索引列顺序与最左前缀、回表与覆盖索引 | 核心/进阶 | `sql-l-4-1`, `sql-l-6-1` | `<SqlSvg name="btree-index-lookup" />` | S1, S2, S3 |
| | `sql-l-7-2` | `EXPLAIN QUERY PLAN` 与索引失效避坑 | 读懂 `SCAN`/`SEARCH USING INDEX`、索引列套函数/隐式转换/前导 `%`、游标分页 | 核心/进阶 | `sql-l-7-1` | Mermaid（执行计划诊断决策流） | S1, S2 |
| | `sql-l-7-3` | 端到端零售经营分析实战与衔接 Pandas | RFM 客户价值分层、复购率、品类毛利与月度环比综合 SQL 报告 + 权威延伸阅读 | 核心 | 第 1–6 章全部 | Mermaid（端到端 SQL 分析闭环） | S1, S2, S3 |

## 4. 新增 SVG 图解清单（12 张，`SqlDiagrams.tsx`）

1. `retail-er-schema`（`sql-l-1-1`）：`retail` 零售库 4 表 ER 关系图
2. `sql-types-cast`（`sql-l-1-2`）：整数除法 `1/2=0` 与 `CAST(1 AS REAL)/2=0.5` 及类型 affinity 图解
3. `null-three-valued`（`sql-l-1-3`）：`NULL` 三值逻辑（`TRUE/FALSE/UNKNOWN`）`AND/OR/NOT` 速查矩阵
4. `where-not-in-null`（`sql-l-2-1`）：`NOT IN` 遇到 `NULL` 退化为空集的逻辑链条图解
5. `count-null-trap`（`sql-l-3-1`）：`COUNT(*)` vs `COUNT(列)` vs `COUNT(DISTINCT 列)` 对比图示
6. `cond-agg-pivot`（`sql-l-3-3`）：条件聚合（`SUM(CASE WHEN ...)` / `FILTER`）行转列展开示意
7. `join-venn-rows`（`sql-l-4-1`）：`INNER`/`LEFT`/`RIGHT`/`FULL OUTER JOIN` 集合与结果行对照
8. `join-fanout-trap`（`sql-l-4-2`）：1:N 连接行数扇出（金额翻倍）vs 先聚合后连接
9. `set-operations`（`sql-l-4-4`）：`UNION` / `UNION ALL` / `INTERSECT` / `EXCEPT` 集合对照图
10. `window-rank-compare`（`sql-l-5-3`）：`ROW_NUMBER` / `RANK` / `DENSE_RANK` 并列分数对比图
11. `window-frame-slide`（`sql-l-5-4`）：`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` 滑动窗口帧示意
12. `btree-index-lookup`（`sql-l-7-1`）：B-Tree 索引查找 vs 全表扫描 `SCAN` 与覆盖索引示意
