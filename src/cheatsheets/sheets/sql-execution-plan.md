# SQL 与执行计划速查

> 一张卡覆盖逻辑执行顺序、JOIN 与 NULL 三值逻辑、窗口函数、B+Tree 索引与最左前缀、EXPLAIN 字段解读、Join 算法、等价改写与方言差异。示例在浏览器演练场的 `retail` / `biz` 数据集（SQLite 方言）或 PostgreSQL / MySQL 上均可对照理解。

## 逻辑执行顺序

写 SQL 时从 `SELECT` 开始，但数据库**逻辑上**按下面的顺序处理一条查询（优化器可以在等价前提下重排物理执行）：

```text
FROM / JOIN  →  ON  →  WHERE  →  GROUP BY  →  HAVING  →  SELECT（含窗口函数）
             →  DISTINCT  →  ORDER BY  →  LIMIT / OFFSET
```

由此推出几条高频结论：

- `WHERE` 在 `SELECT` 之前执行，**不能引用 SELECT 中定义的列别名**；`ORDER BY` 在 `SELECT` 之后，可以引用别名。
- 聚合函数不能写在 `WHERE` 里，过滤聚合结果要用 `HAVING`；`HAVING` 在分组之后执行，能下推到 `WHERE` 的条件尽量写在 `WHERE`（少聚合一批行）。
- **窗口函数在 `GROUP BY` 与 `HAVING` 之后、`ORDER BY` 与 `DISTINCT` 之前计算**，所以窗口函数不能出现在 `WHERE` / `HAVING` 中，需要包一层子查询或 CTE；BigQuery、Snowflake、DuckDB 提供 `QUALIFY` 子句专门过滤窗口结果。
- `LIMIT` 最后执行，`ORDER BY` 缺失时行序未定义，分页必须带确定性排序（加上唯一键打破并列）。

## JOIN 语义与 NULL 三值逻辑

| 连接 | 保留的行 | 未匹配侧的列 | 口诀 |
| --- | --- | --- | --- |
| `INNER JOIN` | 两侧都有匹配 | 丢弃 | 只留交集 |
| `LEFT JOIN` | 左表全部 | 右侧填 `NULL` | 左表为准 |
| `RIGHT JOIN` | 右表全部 | 左侧填 `NULL` | 右表为准 |
| `FULL OUTER JOIN` | 两侧全部 | 各自填 `NULL` | 并集 |
| `CROSS JOIN` | 笛卡尔积 | — | 行数为 $n \times m$ |

LEFT JOIN 的输出行数只取决于左表每一行在右表的匹配次数 $m_i$：没有匹配时用一行 `NULL` 占位，匹配 $m_i$ 行时展开成 $m_i$ 行。于是

$$ \text{rows}(\text{LEFT JOIN}) = \sum_{i \in L} \max(1, m_i), \qquad \text{rows}(\text{INNER JOIN}) = \sum_{i \in L} m_i $$

这解释了两件事：LEFT JOIN 至少保留 $|L|$ 行；若右表连接键不唯一（一对多），左表每行会被复制多份，计数与求和会被「放大」。

**LEFT JOIN 的经典错误**：把「只保留右表满足条件的行」写进 `WHERE`，会把右表为 `NULL` 的行全部滤掉，LEFT JOIN 退化成 INNER JOIN。右表过滤条件必须写在 `ON` 子句中：

```sql
-- 错误：WHERE 过滤右表列，未匹配组的 NULL 被滤掉 → 等价于 INNER JOIN
-- SELECT c.customer_id, COUNT(o.order_id)
-- FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
-- WHERE o.status = '已完成' GROUP BY c.customer_id;

-- 正确：右表条件放进 ON，左表行全部保留
SELECT c.customer_id, COUNT(o.order_id) AS done_orders
FROM customers c
LEFT JOIN orders o
  ON o.customer_id = c.customer_id AND o.status = '已完成'
GROUP BY c.customer_id;
```

**NULL 的三值逻辑**：`NULL` 表示未知，任何与它的比较结果为 `UNKNOWN`，只有 `WHERE` 条件求值为 `TRUE` 的行才会输出。

| `x` | `y` | `x AND y` | `x OR y` |
| --- | --- | --- | --- |
| `TRUE` | `UNKNOWN` | `UNKNOWN` | `TRUE` |
| `FALSE` | `UNKNOWN` | `FALSE` | `UNKNOWN` |
| `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` |

- `NULL = NULL` 得 `UNKNOWN` 而不是 `TRUE`，判断空值只能用 `IS NULL` / `IS NOT NULL`，或用 `COALESCE(col, '')`、`NULLIF(a, b)` 做转换。
- `COUNT(*)` 统计行数，`COUNT(col)` **跳过 `col` 为 `NULL` 的行**；`SUM` / `AVG` 同样忽略 `NULL`（`AVG` 的分母是非空个数）。
- **`NOT IN` 的 NULL 陷阱**：`x NOT IN (1, NULL)` 等价于 `x <> 1 AND x <> NULL`，后者永远是 `UNKNOWN`，整个条件永不成立、返回空集。子查询可能含 NULL 时改用 `NOT EXISTS`：

```sql
-- 找出从未下过单的客户（NOT EXISTS 对 NULL 安全）
SELECT c.customer_id, c.city
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
);
```

- `INNER JOIN` 的 `ON a.id = b.id` 同样不匹配 `NULL`（`NULL = NULL` 不成立），而 `EXCEPT` / `UNION` 等集合运算会把两个 `NULL` 视为「不重复」（`DISTINCT` 也认为 `NULL` 彼此相等），两套语义不要混淆。

## 窗口函数

窗口函数的语法是 `函数() OVER (PARTITION BY ... ORDER BY ... 帧子句)`：它**不折叠行**，而是在每一行上计算「与该行相关的分组窗口」上的值。

```sql
-- 每个品类销售额最高的 3 个商品（Top-N per group）
WITH item_sales AS (
  SELECT p.category, p.product_name,
         SUM(oi.quantity * oi.unit_price) AS sales
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  JOIN products p ON p.product_id = oi.product_id
  WHERE o.status = '已完成'
  GROUP BY p.category, p.product_name
)
SELECT category, product_name, ROUND(sales, 2) AS sales, rn
FROM (
  SELECT category, product_name, sales,
         ROW_NUMBER() OVER (PARTITION BY category ORDER BY sales DESC) AS rn
  FROM item_sales
)
WHERE rn <= 3
ORDER BY category, rn;
```

**排名函数**：`ROW_NUMBER()` 给出 1, 2, 3, 4（永不并列）；`RANK()` 并列后跳号 1, 1, 3；`DENSE_RANK()` 并列不跳号 1, 1, 2。取「每组前 N」且允许并列时用 `RANK`，要求恰好 N 行用 `ROW_NUMBER`。

**偏移函数**：`LAG(col, 1, 0)` 取上一行（`offset` 默认 1，`default` 默认 `NULL`）、`LEAD` 取下一行；`FIRST_VALUE` / `LAST_VALUE` / `NTH_VALUE` 取自帧内首尾；`PERCENT_RANK`、`NTILE(4)` 用于分桶。

**聚合窗口**：`SUM(amount) OVER (PARTITION BY dept ORDER BY dt)` 是组内累计；移动平均写成 `AVG(amount) OVER (ORDER BY dt ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`。

**帧（frame）语义**：

$$ \text{默认帧（带 ORDER BY）}: \quad \text{RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW} $$

- 带 `ORDER BY` 时默认帧是 `RANGE ... CURRENT ROW`：所有 **`ORDER BY` 键值相等**的同行（peers）会被一起纳入，所以日期相同、金额并列时累计值会一次性跳变；要逐行累计必须显式写 `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`。
- 不带 `ORDER BY` 时默认帧是整个分区；`LAST_VALUE` 配合默认帧只会取到当前行，需要写 `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`。
- `ROWS` 按物理行数偏移，`RANGE` 按 `ORDER BY` 的值域偏移（如 `RANGE BETWEEN INTERVAL '7' DAY PRECEDING AND CURRENT ROW`）。

## B+Tree 索引、覆盖索引与最左前缀

关系型数据库（InnoDB、PostgreSQL 默认、SQL Server）的常规索引是 **B+Tree**：非叶节点只存键与子节点指针，所有行指针 / 行数据都在叶子层，叶子之间用双向链表相连 —— 因此等值查找、范围扫描、排序与最左前缀匹配都走一棵树。

$$ \text{扇出} \approx \frac{\text{页大小}}{\text{键长} + \text{指针长}}, \qquad \text{高度 } h \approx \lceil \log_{\text{扇出}} N \rceil $$

以 InnoDB 默认 16 KB 页、主键 `BIGINT`（8 字节）加 6 字节页号为例，单个内部节点可容纳约 1100 个子节点，两三层就能索引上亿行，一次点查只需 3–4 次页读取（其中根节点常驻内存）。

- **聚簇索引（clustered index）**：InnoDB 按主键组织整张表，叶子节点直接存放整行数据；没有主键则选第一个非空唯一索引，否则建隐藏 `rowid`。二级索引叶子存的是「索引列 + 主键值」，按二级索引查整行需要再按主键查一次聚簇索引，称为**回表**。
- **覆盖索引（covering index）**：查询需要的所有列都在索引里，无需回表。MySQL `EXPLAIN` 的 `Extra` 出现 `Using index`，PostgreSQL 显示 `Index Only Scan`。
- **最左前缀**：联合索引 `(a, b, c)` 按字典序 $(a, b, c)$ 排序。等值查询可命中 `a`、`(a, b)`、`(a, b, c)`；**范围条件之后的列不能再用于索引定位**（`WHERE a = 1 AND b > 2 AND c = 3` 中 `c` 只能靠索引条件下推在回表前过滤）；跳过 `a` 直接查 `b` 用不上这棵索引。把等值列放前面、范围列放最后、高区分度列放前面是设计联合索引的基本原则。
- **索引失效场景**：对索引列套函数或表达式（`WHERE YEAR(created_at) = 2024`、`WHERE price * 2 > 100`）→ 改写为范围条件 `created_at >= '2024-01-01' AND created_at < '2025-01-01'`；隐式类型转换（字符串列与数字比较 `WHERE phone = 13800000000`，或字符集 / 排序规则不一致的 JOIN）；前导模糊 `LIKE '%abc'`；`OR` 连接的某个分支无索引；`NOT IN` / `!=` 低选择性时优化器直接放弃索引走全表扫描；统计信息过期导致估算行数失真，需 `ANALYZE TABLE` / `ANALYZE`。
- 索引不是越多越好：每个二级索引都随写入同步维护，增加存储与写放大；低区分度列（如性别）单独建索引几乎无收益，应作为联合索引的后置列或过滤列。

## EXPLAIN 字段解读与 Join 算法

**MySQL `EXPLAIN`** 的关键列：

| 列 | 含义 | 关注点 |
| --- | --- | --- |
| `type` | 访问类型 | 从好到差：`system > const > eq_ref > ref > range > index > ALL`；出现 `ALL`（全表扫描）或 `index`（全索引扫描）要警惕 |
| `key` | 实际选用的索引 | 对比 `possible_keys`，为 `NULL` 说明没用索引 |
| `key_len` | 用到的索引长度 | 判断联合索引用到了几列 |
| `rows` | 预估扫描行数 | 优化器基于统计信息的估计值，不是精确值 |
| `filtered` | 过滤后剩余行百分比 | `rows × filtered%` 估算最终参与 JOIN 的行数 |
| `Extra` | 补充信息 | `Using index`（覆盖索引）、`Using where`（Server 层过滤）、`Using index condition`（索引条件下推）、`Using filesort`（无法利用索引排序）、`Using temporary`（分组或去重用临时表） |

`EXPLAIN ANALYZE`（MySQL 8.0.18+ / PostgreSQL）会真正执行并给出实际耗时与行数，用来对照「优化器估算 vs 真实值」；PostgreSQL 的 `EXPLAIN (ANALYZE, BUFFERS)` 还能看到缓存命中与读页数。计划节点名称：`Seq Scan`（全表扫描）、`Index Scan` / `Index Only Scan`、`Bitmap Heap Scan`、`Nested Loop`、`Hash Join`、`Merge Join`。

**Join 算法**：

| 算法 | 时间复杂度 | 内存 | 适用条件 |
| --- | --- | --- | --- |
| Nested Loop（嵌套循环） | $O(n \cdot m)$；内表有索引时 $O(n \log m)$ | $O(1)$ | 外表很小、内表连接键有索引、支持任意连接条件（含 `<`、`>`） |
| Block Nested Loop | $O(\frac{n}{B} \cdot m)$ | 一块缓冲 | 无索引时的退化方案，现代优化器多用哈希连接替代 |
| Hash Join（哈希连接） | $O(n + m)$ 平均 | 较小表建哈希表，需放得进内存 | 仅等值连接；大表可 Grace 分区落盘 |
| Sort-Merge Join（排序合并） | $O(n \log n + m \log m + n + m)$ | 排序缓冲 | 两路输入已按连接键有序（或需要输出有序），支持等值与非等值 |

$$ \text{Hash Join}: \quad T(n, m) = \underbrace{O(n)}_{\text{建表}} + \underbrace{O(m)}_{\text{探测}} \text{；} \qquad \text{Nested Loop（内表有索引）}: \quad T(n, m) = O(n \log m) $$

`semi-join`（`EXISTS` / `IN` 的语义）与 `anti-join`（`NOT EXISTS`）只关心左表行是否匹配、不重复输出右表列，优化器会把它们改写成半连接 / 反连接，避免 `DISTINCT` 去重。

## 等价改写与 CTE

- **`EXISTS` 对比 `IN`**：`EXISTS` 只要找到第一行即可短路，是相关子查询；`IN` 对子查询结果做半连接，若子查询可能返回 `NULL` 要格外小心（见 `NOT IN` 陷阱）。现代优化器常把 `IN (SELECT ...)` 与 `EXISTS` 改写成同一种半连接计划，真正的性能差异来自可空性与子查询是否相关，而不是关键字本身。**反连接一律优先 `NOT EXISTS`**。
- **相关子查询改写为 JOIN 或窗口函数**：逐行相关子查询（尤其是 `SELECT (SELECT ... WHERE b.id = a.id)`）在无索引时是 $O(n \cdot m)$，改写为聚合子查询 + JOIN，或直接用 `SUM(...) OVER (PARTITION BY ...)`。
- **CTE（`WITH`）**：PostgreSQL 12 起，非递归且只被引用一次的 CTE 默认内联展开，被多次引用或含易变函数时物化；需要强制物化写 `WITH x AS MATERIALIZED (...)`，需要强制内联写 `NOT MATERIALIZED`。MySQL 8 对 CTE 视成本决定合并或物化。递归 CTE 必须写 `WITH RECURSIVE`，要有终止条件，否则无限循环。
- **`UNION` 对比 `UNION ALL`**：`UNION` 对合并结果去重（哈希或排序，$O(N \log N)$ 或 $O(N)$ 哈希内存），`UNION ALL` 直接拼接。确定两侧无重复时一律用 `UNION ALL`。
- **大表去重**：`SELECT DISTINCT a, b FROM t` 需要对整个列集合排序 / 哈希；如果每个键只关心存在性，`GROUP BY key` 或 `EXISTS` 往往更省内存。
- **深分页优化**：`LIMIT 20 OFFSET 100000` 要先扫出并丢弃 10 万行，代价 $O(\text{offset} + \text{limit})$。改成**键集分页（keyset pagination）**，利用 `(created_at, id)` 索引直接定位：

```sql
-- 深分页：OFFSET 越大越慢
SELECT order_id, created_at FROM orders ORDER BY created_at DESC, id DESC LIMIT 20 OFFSET 100000;

-- 键集分页：从上一页最后一行的 (created_at, id) 之后继续，走索引范围扫描
SELECT order_id, created_at
FROM orders
WHERE (created_at, id) < ('2025-06-01 12:00:00', 880123)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

- `COUNT(*)` 与 `COUNT(1)` 等价（都数行），`COUNT(col)` 跳过 `NULL`；`COUNT(DISTINCT col)` 要排序或哈希去重，在亿级表上代价不可忽视，应尽量在预聚合表或近似基数（HyperLogLog）里完成。

## 复杂度表与方言差异

| 操作 | 复杂度 | 说明 |
| --- | --- | --- |
| 全表扫描 `Seq Scan` | $O(n)$ | 顺序 IO，SSD 上高带宽 |
| B+Tree 等值查找 | $O(\log_{\text{扇出}} n)$ | 通常 3–4 次页读取 |
| B+Tree 范围扫描（返回 $k$ 行） | $O(\log n + k)$ | 叶子链表顺序遍历 |
| 排序 `ORDER BY` / `Sort-Merge` | $O(n \log n)$ | 内存不够时落盘外部归并 |
| 哈希分组 / 去重 / Hash Join | $O(n)$ 平均 | 需要内存容纳哈希表 |
| 嵌套循环连接 | $O(n \cdot m)$ | 内表有索引时降为 $O(n \log m)$ |
| `LIMIT offset, k` | $O(\text{offset} + k)$ | 需扫描并跳过前 offset 行 |

**方言差异速查**：

| 主题 | SQLite | PostgreSQL | MySQL 8 |
| --- | --- | --- | --- |
| 查看计划 | `EXPLAIN QUERY PLAN`（`SCAN` / `SEARCH ... USING INDEX`） | `EXPLAIN (ANALYZE, BUFFERS)` | `EXPLAIN` / `EXPLAIN ANALYZE`（8.0.18+） |
| 日期截断到月 | `strftime('%Y-%m', ts)` | `DATE_TRUNC('month', ts)` | `DATE_FORMAT(ts, '%Y-%m')` |
| 字符串拼接 | `||` | `||` 或 `CONCAT()` | `CONCAT()`（`||` 默认是逻辑或） |
| 大小写不敏感匹配 | `LIKE` 对 ASCII 默认不敏感 | `ILIKE` | 默认排序规则 `_ci` 不敏感 |
| 整数除法 | `5 / 2 = 2` | `5 / 2 = 2`（`/` 整数相除截断，`5.0 / 2 = 2.5`） | `5 / 2 = 2.5`（`/` 返回小数） |
| 除零 | 返回 `NULL` | 报错 `division by zero` | 返回 `NULL` |
| `NULL` 在 `ORDER BY` 中的位置 | 视为最小值（ASC 在前） | ASC 默认 `NULLS LAST`，DESC 默认 `NULLS FIRST` | ASC 默认在前 |
| 条件聚合 `FILTER` | 不支持，用 `CASE WHEN` | `COUNT(*) FILTER (WHERE ...)` | 用 `CASE WHEN` 或 `SUM(cond)` |
| 右连接 / 全连接 | 3.39+ 才支持 `RIGHT` / `FULL` | 支持 | 支持 |
| 自增 / 冲突处理 | `AUTOINCREMENT`、`ON CONFLICT DO NOTHING/UPDATE` | `GENERATED ... AS IDENTITY`、`ON CONFLICT` | `AUTO_INCREMENT`、`ON DUPLICATE KEY UPDATE` |

字符串日期（ISO 8601，如 `2025-06-15`）可以直接用 `SUBSTR(order_date, 1, 7)` 截出月份，这在 SQLite 与任意方言上都可用，本平台 `biz` 数据集的月度趋势示例即采用此写法。

## 常见坑

1. **LEFT JOIN 后在 WHERE 过滤右表列**：右表未匹配行的列为 `NULL`，被 `WHERE col = ...` 滤掉，LEFT JOIN 退化为 INNER JOIN。把右表条件写进 `ON`。
2. **`NOT IN` 遇到 `NULL`**：子查询结果含 `NULL` 时 `x NOT IN (...)` 永不成立、返回空集。改用 `NOT EXISTS`，或在子查询中显式 `WHERE col IS NOT NULL`。
3. **`COUNT(col)` 与 `COUNT(*)` 混用**：前者跳过 `NULL`，统计「有值的行数」；后者统计所有行。
4. **`WHERE` 中引用 SELECT 别名**：逻辑执行顺序中 `WHERE` 先于 `SELECT`，大多数方言报错（MySQL 的 `HAVING` 可引用别名，但不建议依赖）。
5. **在 `WHERE` 中使用窗口函数**：窗口函数在 `GROUP BY` / `HAVING` 之后才计算，必须包一层子查询或 CTE 再过滤。
6. **对索引列施加函数或隐式类型转换**：`WHERE DATE(created_at) = ...`、字符串列与数字比较都会让索引失效，改成范围条件或统一类型。
7. **`SELECT *`**：多读无用的列、破坏覆盖索引、`ORDER BY` 与缓冲池收益下降；明确列出需要的列。
8. **深分页 `OFFSET`**：offset 越大越慢，使用键集分页。
9. **`GROUP BY` 的非聚合列**：`ONLY_FULL_GROUP_BY` 下会报错；即使方言允许（SQLite / 旧版 MySQL），取到的也是不确定的任意一行值。
10. **`UNION` 与 `UNION ALL` 混用**：`UNION` 隐式去重开销大且可能把不同来源的相同行合并掉，确认无重复时用 `UNION ALL`。
11. **默认帧的累计陷阱**：`SUM(x) OVER (ORDER BY dt)` 在 `dt` 并列时按 `RANGE` 把同行一起累加；逐行累计要显式写 `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`。
12. **统计信息过期**：`EXPLAIN` 的 `rows` 估算严重偏低会导致选错连接顺序与算法，定期 `ANALYZE`。

## 自检清单

- □ 能默写逻辑执行顺序，并解释为什么 `WHERE` 不能引用列别名、窗口函数不能写在 `WHERE`
- □ 能手写「LEFT JOIN + 右表条件放 ON」与 `NOT EXISTS` 反连接的等价写法
- □ 能解释 `NULL = NULL`、`NOT IN (1, NULL)`、`COUNT(col)` 的求值过程
- □ 能说出 `ROW_NUMBER` / `RANK` / `DENSE_RANK` 的差异并写出每组 Top-N
- □ 能解释带 `ORDER BY` 的窗口默认帧，以及为何移动平均要显式写 `ROWS`
- □ 能画出 B+Tree 扇出与高度关系，解释回表、覆盖索引与最左前缀
- □ 能列出至少 5 种索引失效场景并给出改写
- □ 能读懂 MySQL `EXPLAIN` 的 `type` / `key` / `rows` / `Extra` 与 PostgreSQL 的计划节点
- □ 能对比 Nested Loop / Hash Join / Sort-Merge 的复杂度与适用条件
- □ 能说出 SQLite / PostgreSQL / MySQL 在日期函数、整数除法、NULL 排序上的差异

## 延伸阅读

- Abraham Silberschatz, Henry Korth, S. Sudarshan, *Database System Concepts*（7th ed.）：第 14 章 *Indexing*、第 15 章 *Query Processing*、第 16 章 *Query Optimization*
- CMU 15-445/645 *Database Systems*（Andy Pavlo）课程讲义：B+Tree、Hash Join、Query Planning & Optimization
- PostgreSQL 官方文档：*Using EXPLAIN*、*Performance Tips*、*WITH Queries (Common Table Expressions)*
- MySQL 8.0 Reference Manual：*Optimization*、*EXPLAIN Output Format*、*Index Condition Pushdown Optimization*
- SQLite 官方文档：*EXPLAIN QUERY PLAN*、*Query Planning*、*Indexes*
- Markus Winand, *Use The Index, Luke!*（SQL 索引与分页的系统教程）；*SQL Performance Explained*
