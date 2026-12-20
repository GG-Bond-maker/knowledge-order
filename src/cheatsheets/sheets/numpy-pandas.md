# NumPy 与 Pandas 向量化速查

> 一张卡覆盖 ndarray 内存模型（strides、视图与复制、dtype）、广播规则与 einsum、轴语义、Pandas 索引对齐与 loc / iloc、groupby 与 merge 语义、缺失值陷阱、性能对照与复杂度速查。所有代码片段均可直接复制到演练场运行（NumPy 走浏览器 Pyodide，Pandas 自动路由到本地 `.venv-pytorch`）。

## ndarray 内存模型：strides、视图与复制

`ndarray` 由三段元数据描述一块**连续或带步长的内存缓冲区**：

- `shape`：每个维度的大小，例如 `(行数, 列数)`；
- `dtype`：每个元素的字节数与解释方式（`int64` 为 8 字节、`float64` 为 8 字节、`bool_` 为 1 字节）；
- `strides`：沿每个维度前进一步需要跨过的**字节数**。元素 `a[i, j]` 的地址偏移为 $i \cdot s_0 + j \cdot s_1$。

$$ \text{offset}(i, j) = \text{base} + i \cdot \text{stride}_0 + j \cdot \text{stride}_1 $$

对 C 连续（行优先）的 `(m, n)` float64 数组，`strides = (8n, 8)`。**转置** `a.T` 不搬数据，只是把 `shape` 换成 `(n, m)`、把 `strides` 换成 `(8, 8n)`；**切片** `a[::2]` 同样只是把对应 stride 乘 2。这类共享底层缓冲区的对象叫**视图（view）**，修改视图会同步修改原数组。

**花式索引**（整数数组索引、布尔掩码 `a[a > 0]`）无法用「固定步长」表达，返回的是**副本（copy）**。`reshape` 在步长允许时返回视图，否则抛错；`ravel` 尽量返回视图、必要时复制；`flatten` 永远复制；`np.ascontiguousarray(a)` 在非连续时复制为 C 连续。`a.copy()` 是深拷贝。

```python
import numpy as np

a = np.arange(12, dtype=np.int64).reshape(3, 4)
t = a.T
print('shape', t.shape, '| strides', t.strides, '| contiguous', t.flags.c_contiguous)
v = a[::2]                 # 视图：stride 翻倍
v[0, 0] = 999
print('原数组被视图修改:', a[0, 0])
mask = a > 5
c = a[mask]                # 副本
c[0] = -1
print('副本不影响原数组:', a[1, 1], '| 提取出', mask.sum(), '个元素')
w = np.lib.stride_tricks.sliding_window_view(np.arange(6), 3)
print('滑动窗口视图:', w.shape, w.strides)
```

dtype 规则：Python 整数与 `np.int64` 混合时按 `np.result_type` 提升（int + float → float64）；`a.astype(np.float32)` 除非 `copy=False` 且 dtype 相同，否则**总是复制**。注意 `int64` 能精确表示的最大整数是 $2^{63}-1$，而 `float64` 尾数只有 53 位，超过 $2^{53}$ 的整数转 float 会静默丢精度：

$$ \text{float64 精确整数范围}: \quad |n| \le 2^{53} \approx 9.0 \times 10^{15} $$

## 广播规则与 einsum

广播从**尾部维度**对齐：两个维度相等，或其中一个为 1，则可广播；结果维度取两者较大值，被拉伸的维度等价于 stride 为 0（不真正复制内存）。

$$ (m, n) \;\text{与}\; (n,) \to (m, n); \qquad (m, 1) \;\text{与}\; (1, n) \to (m, n) $$

```python
x = np.array([1.0, 2.0, 3.0])
y = np.array([[10.0], [20.0]])          # (2, 1)
print((y + x).shape)                    # (2, 3) 外和
print((x[:, None] - x[None, :]).shape)  # (3, 3) 成对差
w = np.array([0.2, 0.3, 0.5])
data = np.random.default_rng(0).normal(size=(4, 3))
z = (data - data.mean(axis=0, keepdims=True)) / data.std(axis=0, keepdims=True)
print(np.round(z.mean(axis=0), 6), np.allclose(z.var(axis=0), 1.0))
```

**不要滥用二维广播**：`x[:, None] - x[None, :]` 的形状是 $O(n^2)$，$n = 10^5$ 时需要约 80 GB 内存。需要成对统计量时按块分批，或使用 `scipy.spatial.distance.cdist`。

**`np.einsum`** 用下标字符串显式写出求和与转置，是矩阵乘、迹、对角、外积与批量收缩的统一记法：

| 表达式 | 含义 | 等价写法 |
| --- | --- | --- |
| `'ij,jk->ik'` | 矩阵乘 | `A @ B` |
| `'ij->ji'` | 转置（视图级） | `A.T` |
| `'ii->i'` | 取对角线 | `np.diag(A)` |
| `'i,i->'` | 向量内积 | `np.dot(a, b)` |
| `'ij,ij->ij'` | 逐元素积 | `A * B` |
| `'ij,ij->i'` | 逐行内积 | `(A * B).sum(axis=1)` |
| `'ij,kj->ik'` | 与另一矩阵的转置相乘 | `A @ B.T` |

`@` 运算符即 `np.matmul`：二维时是标准矩阵乘，高维时把最后两维当矩阵、前面的维度按广播规则批量处理；`np.dot` 在超过二维时行为不同，容易混淆，新代码统一用 `@`。

$$\text{FLOPs}(A_{m\times k} B_{k\times n}) = 2\, m\, k\, n \quad (\text{一次乘加按 2 次浮点运算计})$$

多个操作数（≥ 3）的 `einsum` 存在不同的收缩顺序，加 `optimize='optimal'` 让 NumPy 自动选代价最小的路径，否则按从左到右顺序收缩，可能产生中间大张量。

## 轴语义与聚合

**`axis` 指定的是「被消去的轴」**，而不是「保留的轴」：`axis=0` 沿行方向跨行求值，对每一列得到一个结果；`axis=1` 沿列方向跨列求值，对每一行得到一个结果。加 `keepdims=True` 保留长度为 1 的轴，便于直接广播回去。

| 调用 | 输入形状 | `axis` | 输出形状 | 常见用途 |
| --- | --- | --- | --- | --- |
| `a.sum(axis=0)` | `(m, n)` | 0 | `(n,)` | 每列求和 |
| `a.sum(axis=1)` | `(m, n)` | 1 | `(m,)` | 每行求和 |
| `a.mean(axis=0, keepdims=True)` | `(m, n)` | 0 | `(1, n)` | 列均值，用于中心化 |
| `a.max(axis=-1)` | `(..., n)` | −1 | `(...)` | 最后一维最大值 |
| `a.argmax(axis=1)` | `(m, n)` | 1 | `(m,)` | 每行最大值的列下标 |

- **`std` 的 ddof 差异**：`np.std` 默认 `ddof=0`（总体标准差），`pandas.Series.std` 默认 `ddof=1`（样本标准差），同一个数组两者结果是 $\sqrt{n / (n-1)}$ 倍关系。要一致就显式写 `np.std(x, ddof=1)`。
- **NaN 传播**：`np.sum([1.0, np.nan])` 得 `nan`；要「跳过缺失」用 `np.nansum`、`np.nanmean`、`np.nanstd`（全 NaN 切片会给出警告并返回 `nan`）。
- `np.cumsum`、`np.cumprod`、`np.argmax`、`np.argsort`、`np.any` / `np.all` 同样接受 `axis`；`np.percentile(a, [25, 50, 75], axis=0)` 一次算多分位数。
- 高维数组的「前面若干轴」可写成元组：`a.sum(axis=(1, 2))` 一次消去多个轴（如对 `(batch, h, w)` 图像求每个样本的总和）。

## 索引对齐与 loc / iloc

Pandas 的核心特性是**按标签自动对齐**：两个 `Series` 或 `DataFrame` 做算术运算时，按索引取并集，任一侧缺失的位置结果记为 `NaN`。这既是防止错位的保护，也是意外产生大量 `NaN` 的根源。

```python
import pandas as pd

s1 = pd.Series([1.0, 2.0, 3.0], index=['a', 'b', 'c'])
s2 = pd.Series([10.0, 20.0, 30.0], index=['b', 'c', 'd'])
print(s1 + s2)                                  # a/c 对齐，a、d 为 NaN
print(s1.add(s2, fill_value=0).to_dict())       # 缺失位置按 0 处理
df = pd.DataFrame({'x': [1, 2, 3, 4], 'y': ['a', 'b', 'a', 'b']})
print(df.loc[df['x'] > 2, 'x'].tolist())        # 布尔掩码 + 列名
print(df.iloc[1:3, 0].tolist())                 # 位置切片，左闭右开，仅整数
print(df.query('x > 1 and y == "b"').shape)     # 表达式查询
```

| 索引器 | 依据 | 切片语义 | 标量访问 | 说明 |
| --- | --- | --- | --- | --- |
| `[]` | 列名（DataFrame） | 行切片时按位置 | 否 | 语义混杂，读代码时需结合对象类型判断 |
| `.loc` | 标签 | **两端闭区间** | 允许 | `df.loc['a':'c']` 包含 `'c'` |
| `.iloc` | 整数位置 | 左闭右开 | 允许 | 只能是整数或布尔数组 |
| `.at` / `.iat` | 标签 / 位置 | 仅标量 | 是 | 单值读写比 `loc` / `iloc` 快 |
| `.query` | 列名表达式 | — | 否 | 字符串条件，配合 `@变量` 引用外部变量 |

多级索引（`MultiIndex`）用 `set_index(['k1', 'k2'])` 创建，`reset_index()` 还原为列；`stack` / `unstack` 在宽表与长表之间互转；`xs(key, level=...)` 取子表；`swaplevel` 交换层级；`reindex` 补全或重排索引（缺失填 `NaN`）。索引允许重复：`.loc['a']` 在重复标签时返回多行；写入前用 `index.is_unique` 或 `duplicated(keep=False)` 检查。

**链式赋值** `df[df['x'] > 2]['y'] = 'z'` 在 pandas 2.x 的 Copy-on-Write（CoW）下不会写回原表，pandas 3.0 默认启用 CoW，布尔索引得到的临时对象被赋值时只会改到一份马上丢弃的副本。正确写法永远是单次 `.loc` 调用：`df.loc[df['x'] > 2, 'y'] = 'z'`。

```python
# 错误：链式赋值（CoW 下静默不生效）
# df[df['x'] > 2]['y'] = 'z'
# 正确：单次 .loc 写回原表
df.loc[df['x'] > 2, 'y'] = 'z'
print(df['y'].tolist())
```

## groupby 与 merge 语义

**groupby 是 split-apply-combine**：按键把行拆分（split），对每组独立计算（apply），再把结果拼回（combine）。三种「应用」结果形状不同：

- `agg`：每组返回**标量**，结果行数等于组数；命名聚合 `agg(avg=('v', 'mean'), n=('v', 'size'))` 可读性最好。
- `transform`：每组返回**与原组等长**的结果，拼回后与原表同形同索引，适合做组内标准化 `df['z'] = df.groupby('g')['v'].transform(lambda s: (s - s.mean()) / s.std())`。
- `filter`：返回满足条件的**整组**原始行。

```python
rng = np.random.default_rng(1)
sales = pd.DataFrame({
    'region': rng.choice(['华东', '华北', '华南'], size=300),
    'category': rng.choice(['电子', '服装'], size=300),
    'qty': rng.integers(1, 10, size=300),
    'price': rng.uniform(10, 100, size=300).round(2),
})
sales['amount'] = sales['qty'] * sales['price']
summary = sales.groupby(['region', 'category'], observed=True).agg(
    total=('amount', 'sum'), orders=('qty', 'size'), avg=('amount', 'mean'),
).reset_index().sort_values('total', ascending=False)
print(summary.head(3).to_string(index=False))
sales['share'] = sales['amount'] / sales.groupby('region')['amount'].transform('sum')
print(sales.groupby('region', observed=True)['share'].sum().round(6).to_dict())
```

**merge 的语义**由 `how` 与两侧键的匹配关系决定：

| `how` | 保留的键 | 不匹配的一侧 | 典型用途 |
| --- | --- | --- | --- |
| `inner` | 两侧都有的键 | 丢弃 | 只保留成交记录 |
| `left` | 左表全部键 | 右表列填 `NaN` | 主表补维度（订单补客户城市） |
| `right` | 右表全部键 | 左表列填 `NaN` | 与 `left` 对称 |
| `outer` | 并集 | 两侧都补 `NaN` | 对账、找差异 |
| `cross` | 笛卡尔积 | — | 生成所有组合 |

**一对多 / 多对多会放大行数**：若左表某键在右表匹配 $k$ 行，结果就产生 $k$ 行；两侧同一键分别有 $r$ 与 $s$ 行（多对多），则该键产生 $r \times s$ 行笛卡尔积，这是「merge 后数据翻倍」的最常见原因。用 `validate='one_to_one' | 'one_to_many' | 'many_to_one' | 'many_to_many'` 让 pandas 在不满足时直接抛错，用 `indicator=True` 生成 `_merge` 列（`left_only` / `right_only` / `both`）来核对匹配率：

$$ \text{输出行数} = \sum_{k \in K} r_k \cdot s_k $$

其他关联工具：`df.join(other)` 按索引连接；`pd.concat([df1, df2], axis=0, ignore_index=True)` 纵向拼接（不设 `ignore_index` 会保留重复索引）；`pd.merge_asof` 按时间最近邻做「向后 / 向前」匹配（要求左表按时间排序）；`combine_first` 用右表非空值填补左表的空值。

## 缺失值与 dtype 陷阱

NumPy 与 Pandas 对「缺失」有多套表示，顺手混用是线上 bug 的高发区：

| 表示 | 所在 dtype | 判空 | 备注 |
| --- | --- | --- | --- |
| `np.nan` | 浮点（`float64`） | `np.isnan` / `pd.isna` | `nan != nan`，不能用 `==` 判断 |
| `None` | `object` | `pd.isna` | 进入数值列后常被转成 `nan` |
| `pd.NA` | 可空扩展类型 `Int64`、`boolean`、`string` | `pd.isna` | Kleene 三值逻辑，`pd.NA == pd.NA` 得 `pd.NA` |
| `pd.NaT` | `datetime64` / `timedelta64` | `pd.isna` | 时间缺失专用 |

- **整数列一旦出现缺失会变成浮点**：`int64` 列里插入 `np.nan`，整列被提升为 `float64`。如果数值超过 $2^{53}$ 会丢精度，应改用可空整数 `Int64`、`Float64`、`boolean` 或 `string` 扩展 dtype。
- **`groupby` 默认丢弃键为 NaN 的组**（`dropna=True`），需要保留时显式传 `dropna=False`；pandas 的 `merge` 则会让两侧的 NaN 键互相匹配，和 SQL 的 `NULL != NULL` 恰好相反。
- `fillna` 支持按列传字典或 `method='ffill'` / `'bfill'`；`interpolate()` 做线性插值；`dropna(subset=[...], how='all')` 按行或列删除。
- 时间列用 `pd.to_datetime(col, errors='coerce')`（非法值转 `NaT` 而不是抛错），注意时区：带时区（tz-aware）与不带时区（naive）不能直接比较；`dt.strftime`、`dt.to_period` 用于按月聚合。
- pandas 3.0 起字符串列默认使用 `str` dtype（底层可用 PyArrow），`object` dtype 主要用于混合类型；纯字符串列保留 `object` 是内存浪费。

## 性能对照表与复杂度速查

Pandas 的向量化算子最终在 C 层循环，比 Python 层逐行快一到两个数量级。优先顺序：**NumPy / pandas 内置向量化方法 → `to_numpy()` 后的 NumPy 运算 → `itertuples()` → `apply()` → `iterrows()`（避免）**。

| 写法 | 10 万行相对耗时（量级） | 说明 |
| --- | --- | --- |
| 列间向量化 `df['a'] + df['b']` | 1× | 走 C 循环 |
| `np.where(cond, a, b)` | 1–2× | 向量化三元表达式 |
| `df.groupby(...).agg(...)` | 1–3× | Cython 实现的聚合 |
| `df.itertuples()` 循环 | 30–80× | 具名元组，逐行可接受的上限 |
| `df.iterrows()` | 200–500× | 每行构造一个 `Series`，最慢 |
| `df.apply(func, axis=1)` | 100–300× | 本质是 Python 逐行调用 |

```python
import time

n = 200_000
rng = np.random.default_rng(7)
frame = pd.DataFrame({'a': rng.normal(size=n), 'b': rng.normal(size=n)})
t0 = time.perf_counter()
vec = frame['a'] * 2 + frame['b']
t1 = time.perf_counter()
loop = np.empty(n)
for idx, (a, b) in enumerate(zip(frame['a'].to_numpy(), frame['b'].to_numpy())):
    loop[idx] = a * 2 + b
t2 = time.perf_counter()
print(f'vector={1e3 * (t1 - t0):.1f} ms, loop={1e3 * (t2 - t1):.1f} ms, 一致={np.allclose(vec, loop)}')
```

| 操作 | 复杂度 | 说明 |
| --- | --- | --- |
| ndarray 整数索引 / `.iloc` 单元素 | $O(1)$ | 直接按 strides 计算地址 |
| `.loc` 单标签查找 | $O(1)$ 平均 | 索引为哈希表（`Index` 唯一时） |
| 布尔掩码 `df[mask]` | $O(n)$ | 必须扫描整列 |
| `sort_values` | $O(n \log n)$ | 默认快速排序不稳定，要稳定用 `kind='stable'` |
| `groupby(...).agg` | $O(n)$ 平均 | 哈希分组；结果排序为 $O(g \log g)$ |
| `merge`（哈希连接） | $O(n + m)$ 平均 | 若一侧已排序可走排序合并 |
| `concat` 纵向拼接 | $O(n)$ 复制 | 拼接 $k$ 次小块应收集成列表后一次 `concat` |

省内存：低基数字符串列转 `category`（`df['region'].astype('category')`），`groupby(..., observed=True)` 避免生成无观测的类别组合；`pd.to_numeric(col, downcast='integer')`；大表只读需要的列 `pd.read_csv(..., usecols=[...], dtype={...})`，用 `nrows` 先抽样预览。

## 常见坑

1. **链式赋值**：`df[mask]['col'] = v` 在 Copy-on-Write 下静默不生效（旧版本发 `SettingWithCopyWarning`）。改为 `df.loc[mask, 'col'] = v`；需要副本时显式 `.copy()`。
2. **切片是视图、花式索引是副本**：`b = a[:2]; b[0] = 9` 会改到 `a`；`b = a[[0, 2]]; b[0] = 9` 不会。对视图做批量更新时以为在改副本、或反之，都是经典 bug。
3. **`axis` 理解反了**：`df.mean(axis=1)` 是每行均值（结果长度为行数），不是每列；记住「axis 是被消去的轴」。
4. **`np.std` 与 `pd.Series.std` 的 ddof 不同**：前者默认 0、后者默认 1；混用时数值对不上。统一显式传 `ddof`。
5. **NaN 的 `==` 判断**：`s == np.nan` 恒为 `False`，`df[df['x'] == np.nan]` 永远是空表；用 `s.isna()` / `s.notna()` 或 `np.isnan`。
6. **`df.values` 的混合 dtype 提升**：一列 `int64` 加一列 `float64`，`df.values` 整体变成 `float64`；加一列字符串变成 `object`，数值都成了 Python 对象。
7. **`merge` 行数膨胀**：多对多键产生笛卡尔积；加 `validate=...` 与 `indicator=True` 在开发期尽早暴露。
8. **`concat` 后索引重复**：不传 `ignore_index=True` 时多个子表索引叠在一起，后续 `.loc[0]` 会取到多行，`.iloc` 与索引错位。
9. **`groupby` 默认吞掉 NaN 组**：`dropna=True` 是默认值，统计口径比预期少了缺失键对应的数据，对账时务必核对。
10. **`object` dtype 与 `inplace=True`**：`object` 列是 Python 对象指针数组，内存占用约为 `str` / `category` 的数倍；`inplace=True` 往往并不省内存，多数情况返回副本，还会破坏链式调用。

## 自检清单

- □ 能画出 `(m, n)` 行优先数组的 strides，并解释 `a.T`、`a[::2]`、`a[mask]` 哪些是视图哪些是副本
- □ 能用广播规则手算 `(3, 1, 5)` 与 `(4, 5)` 的结果形状
- □ 能说出 `np.std` 与 `pd.Series.std` 的默认 ddof 差异并给出换算
- □ 能区分 `loc` / `iloc` 的切片开闭与适用键类型，能写出避免链式赋值的正确写法
- □ 能预测 `merge` 的行数（含多对多）以及 `validate`、`indicator` 的用途
- □ 能解释为什么整数列出现缺失会变成 float64，以及什么场景必须用 `Int64`
- □ 能列出至少 4 种比 `iterrows()` 快一个数量级的替代写法
- □ 能逐条复现「常见坑」中 10 条各自的最小例子

## 延伸阅读

- NumPy 官方文档：*Array objects — Data type objects (dtype)*、*Broadcasting*、*Indexing on ndarrays*、*numpy.einsum*、*NumPy: the absolute basics for beginners*
- pandas 官方文档：*Indexing and selecting data*、*Merge, join, concatenate and compare*、*Group by: split-apply-combine*、*Copy-on-Write*、*Working with missing data*
- Wes McKinney, *Python for Data Analysis*（3rd ed., 2022）：第 4–5 章（NumPy 基础与数组运算）、第 7 章（数据清洗）、第 8–10 章（规整、聚合、合并）
- Wes McKinney, *Data Structures for Statistical Computing in Python*（SciPy 2010）
- Jake VanderPlas, *Python Data Science Handbook*：第 2 章（NumPy 数组的 strides、结构化数组与向量化）
