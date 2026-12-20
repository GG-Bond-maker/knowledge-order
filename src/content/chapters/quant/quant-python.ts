import type { Chapter } from '../../../types';

export const quantPythonChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：NumPy 向量化运算与金融数组加速
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-python-c1',
    title: 'NumPy 向量化运算与金融数组加速',
    goal: '摒弃低效的 Python for 循环，掌握基于底层 C 语言连续内存的 NumPy 向量化矩阵广播机制，实现千万级行情毫秒级处理。',
    lessons: [
      {
        id: 'quant-python-c1-l1',
        title: '向量化（Vectorization）思维与广播机制',
        content: `
### 学习目标

学完本节，你应该能够：
1. 解释解释器循环的五步开销与 NumPy 连续内存+C 循环的加速来源；
2. 实测列表推导 vs 向量化的倍数并解释其随数据量放大；
3. 用广播三规则判断 (2500,500) 与 (1,5)/(3,) 的运算合法性。

### 前置知识

- Python 基础与 NumPy 数组创建；
- 无其他前置。

### 问题背景

量化回测 10 年日线是 125 万次运算，裸写 for 循环慢 100 倍不是夸张而是常态。向量化思维与广播机制是把研究想法变成可迭代代码的入场券。

### 直觉理解

Python 循环是每次都『问一遍管理员』的搬运工（类型检查、装箱拆箱）；NumPy 是一条流水线：数据连续摆放、C 循环 + SIMD 一次搬一托盘。广播则是『不用复制就能对齐』的伸缩尺：(2500,500) 的收益矩阵减 (1,500) 的无风险利率，从右往左对齐、维度为 1 的自动扩展。

### 核心概念与原理详解

## 为什么量化交易严禁裸写 Python for 循环？

**核心矛盾**：Python 是动态类型解释型语言，每次循环都要做类型检查、对象装箱/拆箱、指针寻址。

    # 纯 Python 循环：慢
    result = []
    for i in range(len(prices)):
        result.append(prices[i] * factor[i])
    
    # 每次迭代的开销：
    #   ① 从 list 取元素（PyObject* 解引用）
    #   ② 检查类型（int? float? Decimal?）
    #   ③ 调用 __mul__（动态分派）
    #   ④ 创建新的 PyObject（装箱）
    #   ⑤ append 到 list（可能触发扩容）

**NumPy 的做法**：连续内存块 + C 循环 + SIMD 指令。

    # 向量化：快 50~100 倍
    result = prices * factor

**实测数据**（100 万次乘法）：

| 方法 | 耗时 | 相对速度 |
| --- | --- | --- |
| Python for 循环 | ~120 ms | 1× |
| 列表推导式 | ~80 ms | 1.5× |
| **NumPy 向量化** | **~1.2 ms** | **100×** |

**关键**：差距不是常数倍，而是**随数据量放大**。回测 10 年日线（2500 天 × 500 只股票）就是 125 万次运算。

<VectorizationDemo />

## 广播机制：形状不同也能算

**问题**：\`T×N\` 的收益率矩阵，减去 \`1×N\` 的基准，形状不匹配怎么办？

**NumPy 的答案**：**自动广播**（broadcasting）。

**规则**（从右往左对齐）：

    ① 维度相等 → 可以
    ② 其中一个维度是 1 → 扩展成另一个
    ③ 都不满足 → 报错

**金融例子**：

    returns:   (2500, 500)   # 2500 天 × 500 只股票
    rf:        (1, 500)      # 每只股票的无风险利率
    
    excess = returns - rf   # (2500, 500) 自动广播

**广播的底层**：不复制数据，只是"假装"扩展（stride=0）。

<BroadcastDemo />

**常见错误**：

    # ❌ 形状 (2500, 500) - (2500,) -> 报错
    # 因为从右对齐：(2500,500) vs (2500,)
    #             500 vs 2500 不匹配
    
    # ✅ 正确：明确成列向量
    returns - rf.reshape(-1, 1)   # (2500,500) - (2500,1)

## 三个必会的向量化模式

### ① 条件赋值 → np.where

    # ❌ 慢
    signal = []
    for r in returns:
        if r > 0.02:
            signal.append(1)
        elif r < -0.02:
            signal.append(-1)
        else:
            signal.append(0)
    
    # ✅ 快
    signal = np.where(returns > 0.02, 1, np.where(returns < -0.02, -1, 0))

### ② 累积计算 → np.cumsum / np.cumprod

    # 净值曲线：从日收益率算累计净值
    nav = np.cumprod(1 + daily_returns)
    
    # 成交量累计
    cum_volume = np.cumsum(volume)

### ③ 差分/移位 → np.diff / np.roll

    # 日收益 = 今日收盘 / 昨日收盘 - 1
    daily_ret = np.diff(prices) / prices[:-1]
    
    # 或者用移位
    daily_ret = prices[1:] / prices[:-1] - 1

## 内存布局：C 序 vs F 序

**NumPy 默认 C 序**（行优先）：

    a = np.zeros((3, 4))    # C 序：a[0,0], a[0,1], ..., a[0,3], a[1,0], ...

**Fortran 序**（列优先）：

    b = np.zeros((3, 4), order='F')   # b[0,0], b[1,0], b[2,0], b[0,1], ...

**为什么重要**：

| 操作 | C 序快 | F 序快 |
| --- | --- | --- |
| 按行遍历 | ✅ | ❌ |
| 按列遍历 | ❌ | ✅ |
| 矩阵乘法 | 取决于 BLAS | 取决于 BLAS |

**金融场景**：\`(时间, 资产)\` 的矩阵，按时间切片（行）更常见，所以用 C 序。

## 一个常被忽略的性能陷阱

**视图 vs 拷贝**：

    a = np.arange(10)
    b = a[2:5]        # 视图（view），共享内存
    c = a[2:5].copy() # 拷贝，独立内存
    
    b[0] = 999
    print(a)          # [0 1 999 3 ...]  a 被改了！

**金融场景的风险**：

    prices_view = data[100:200]     # 视图
    prices_view *= 1.01             # 想调整价格
    # 结果：原始 data 也被改了！

**规则**：修改数据前，确认是视图还是拷贝（\`arr.base is None\` 表示是拷贝）。

## 本节来源

> **来源类型：学术来源**
> - Harris, C. R. et al. *Array programming with NumPy*
>   Nature 585, 357-362（2020）
> - van der Walt, S. et al. *The NumPy Array: A Structure for Efficient Numerical Computation*
>   Computing in Science & Engineering（2011）
>
> **来源类型：参考资料**
> - UC Berkeley Data 8 / Data 100 课程材料
> - Yves Hilpisch, *Python for Finance*（O'Reilly）
>
> **来源类型：原创**
> - 全部导读文字、交互图示、代码示例与习题

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, time
n = 1_000_000
rng = np.random.default_rng(0)
prices = rng.normal(10, 1, n); factor = rng.normal(1, 0.01, n)
pl, fl = prices.tolist(), factor.tolist()
t0 = time.perf_counter(); r1 = [a*b for a, b in zip(pl, fl)]; t1 = time.perf_counter()
r2 = prices * factor; t2 = time.perf_counter()
print(f"列表推导 {1000*(t1-t0):.0f} ms vs NumPy 向量化 {1000*(t2-t1):.1f} ms（{(t1-t0)/(t2-t1):.0f}x）")
R = np.random.default_rng(2).normal(0, 0.02, (2500, 5))
rf = np.array([[0.02/252]*5])
print("广播 (2500,5)-(1,5) =", (R - rf).shape)
try:
    R - np.array([0.02/252]*3)
except ValueError as e:
    print("形状不匹配:", e)
\`\`\`

预期输出（实测）：100 万元素乘法：列表推导 ~40ms vs NumPy ~2ms（约 20x）；广播 (2500,5)-(1,5)→(2500,5)；形状 (3,) 不匹配报 ValueError。

**常见错误**：对 NumPy 数组逐元素写 Python 循环（丢掉全部加速）；广播形状不匹配时报错却去改数据而不是 reshape；用 np.append 在循环里增长数组（每次复制整个数组，O(n²)）。

### 常见误区

1. **『向量化只是快一点』**——差距随数据量放大，回测从 1 小时变 1 分钟改变的是研究迭代次数；\n2. **『广播会复制数据』**——只是 stride=0 的逻辑视图，不占额外内存；\n3. **『任何循环都能向量化』**——路径依赖的序列（如部分成交）需 cummax/累计函数或 Numba，硬向量化会写错。

### 知识关联

- **向前**：c2 的 pandas rolling 与本章广播一脉相承；
- **向后**：c3 的技术指标全部用向量化实现；
- **平行**：llm-a3 的张量形状标注训练的是同一种『维度直觉』。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 慢的根源 | 解释器循环：类型检查/装箱/动态分派 |
| 向量化 | 连续内存 + C 循环 + SIMD，快 50~100x |
| 广播规则 | 从右对齐：相等可算 / 为 1 扩展 / 否则报错 |
| 内存 | 广播不复制，stride=0 视图 |
| 纪律 | 严禁 np.append 循环增长数组 |

### 权威学术与金融技术来源

> **来源类型：量化金融专著 · 技术分析奠基 (A 类)**
> - Wes McKinney (2017). *Python for Data Analysis*. O'Reilly Media. (高频金融时序重采样与滑动窗口计算)
> - J. Welles Wilder (1978). *New Concepts in Technical Trading Systems*. Trend Research. (RSI、ATR、动量指标数学定义奠基)
> - Yves Hilpisch (2018). *Python for Finance: Mastering Data-Driven Finance* (2nd ed.). O'Reilly Media.


### 核心图解与交互演示

<Diagram type="vecspeed" />

<Diagram type="broadcast" />
`,
        tips: [
          {
            kind: 'performance',
            text: '在量化策略回测中，能用 np.cumsum、np.where、np.diff 解决的问题，绝不要写 for 循环！',
          },
        ],
        demos: [
          {
            title: 'NumPy 向量化加速实测对比',
            lang: 'python',
            code: `import numpy as np

n = 100000
np.random.seed(42)
prices = np.cumprod(1 + np.random.normal(0.0001, 0.01, n)) * 100

returns_vectorized = (prices[1:] - prices[:-1]) / prices[:-1]

print(f"前 5 个收益率: {returns_vectorized[:5]}")
print(f"最大单步涨幅: {np.max(returns_vectorized):.2%}")
print(f"最大单步跌幅: {np.min(returns_vectorized):.2%}")`,
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-python-c1-e1',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '在 NumPy 中，若 prices 是一个一维包含连续股票价格的 ndarray，下列哪行代码是以最高效的向量化方式计算价格一阶变动量（P_t - P_{t-1}）？',
        options: [
          { value: 'A', text: '[prices[i] - prices[i-1] for i in range(1, len(prices))]' },
          { value: 'B', text: 'prices[1:] - prices[:-1]' },
          { value: 'C', text: 'prices - prices.shift(1)' },
          { value: 'D', text: 'prices.diff()' },
        ],
        answer: 'B',
        explanation: '在纯 NumPy ndarray 中，切片 `prices[1:] - prices[:-1]` 为底层的 C 数组向量化相减，执行速度最快且无需额外依赖。',
        tags: ['NumPy向量化', '切片加速'],
      },
      {
        id: 'quant-python-c1-e2',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 numpy_rolling_max(arr, window)，使用纯 Python 或 NumPy，输入一个数字列表/数组 arr 与整数窗口 window，返回从索引 window-1 开始的每个移动窗口最大值列表。\n\n例如 arr=[1, 3, 2, 5, 4], window=3 -> 第一个窗口 [1,3,2] max=3, 第二个 [3,2,5] max=5, 第三个 [2,5,4] max=5 -> 返回 [3, 5, 5]。',
        starterCode: `def numpy_rolling_max(arr, window):
    pass
`,
        expectedOutput: '移动最大值列表',
        tests: `assert numpy_rolling_max([1, 3, 2, 5, 4], 3) == [3, 5, 5]
assert numpy_rolling_max([10, 20, 30], 1) == [10, 20, 30]`,
        answer: `def numpy_rolling_max(arr, window):
    result = []
    for i in range(window - 1, len(arr)):
        window_slice = arr[i - window + 1 : i + 1]
        result.append(max(window_slice))
    return result

numpy_rolling_max([1, 3, 2, 5, 4], 3)`,
        explanation: '遍历每个滑动窗口切片并获取最大值。',
        tags: ['滚动窗口', 'Python编程'],
      },
      {
        id: 'quant-python-c1-e3',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'judge',
        difficulty: 1,
        question: 'NumPy 数组之所以比原生 Python 列表运算速度大幅提升，是因为 NumPy 数组元素在内存中是连续紧密存放的同类型数据，能直接被 CPU 向量化指令（SIMD）处理。',
        answer: true,
        explanation: '正确。Python 列表存放的是对象的指针引用（带装箱解箱开销），而 NumPy 是底层 C 语言连续内存块，极大提高了 CPU 缓存命中率与指令并行度。',
        tags: ['NumPy原理', '高性能计算'],
      },
      {
        id: 'quant-python-c1-e4',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'fill',
        difficulty: 2,
        question: '在 NumPy 中，形状为 (252, 10) 的股票收益率矩阵与形状为 (10,) 的权重向量相乘时，权重向量会自动在第 ___ 维上通过广播机制（Broadcasting）扩展以对齐维度。',
        blanks: [['0', '第0维', '0维']],
        explanation: 'NumPy 广播规则从尾部维度向前匹配，(10,) 自动匹配并向后导对齐到 (1, 10)，随后在第 0 维（252行）上广播扩展。',
        tags: ['NumPy广播', '矩阵运算'],
      },
      {
        id: 'quant-python-c1-e5',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'multiple',
        difficulty: 2,
        question: '下列关于 NumPy 在金融量化中常用向量化函数的描述，正确的有：（多选）',
        options: [
          { value: 'A', text: 'np.cumprod(1 + returns) 可一键计算资产组合的累计净值增长曲线' },
          { value: 'B', text: 'np.where(condition, x, y) 可用于向量化生成多空交易仓位信号' },
          { value: 'C', text: 'np.diff(prices) 算出的数组长度比原 prices 数组少 1 个元素' },
          { value: 'D', text: 'np.dot(weights, returns) 会彻底改变原数组的数据类型' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A、B、C 均为金融数据处理中标准的 NumPy 向量化操作。D 错误，矩阵乘法不改变数值类型。',
        tags: ['NumPy核心函数', '量化技巧'],
      },
      {
        id: 'quant-python-c1-e6',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_equity_curve(returns, initial_capital=100000.0)，输入日简单收益率列表 returns，利用累计连乘原理返回从期初到每期结束的账户资金净值列表（包含期初资金作为第一个元素）。',
        starterCode: `def calculate_equity_curve(returns, initial_capital=100000.0):
    pass
`,
        expectedOutput: '资金净值列表',
        tests: `res = calculate_equity_curve([0.1, -0.1], 10000.0)
assert len(res) == 3
assert abs(res[0] - 10000.0) < 1e-4
assert abs(res[1] - 11000.0) < 1e-4
assert abs(res[2] - 9900.0) < 1e-4`,
        answer: `def calculate_equity_curve(returns, initial_capital=100000.0):
    curve = [initial_capital]
    curr = initial_capital
    for r in returns:
        curr *= (1.0 + r)
        curve.append(curr)
    return curve

calculate_equity_curve([0.1, -0.1], 10000.0)`,
        explanation: '期初放入初始资本，随后依次乘以 (1 + r) 计算每期末账户资产净值。',
        tags: ['资金曲线', 'Python编程'],
      },
      {
        id: 'quant-python-c1-e7',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'single',
        difficulty: 2,
        question: '在 NumPy 中，将布尔条件 mask 应用于数组以过滤数据的操作通常称为：',
        options: [
          { value: 'A', text: '布尔索引（Boolean Indexing）' },
          { value: 'B', text: '矩阵转置' },
          { value: 'C', text: '类型强制转换' },
          { value: 'D', text: '序列化' },
        ],
        answer: 'A',
        explanation: '使用 `arr[arr > 0]` 提取满足条件的子数组是典型的布尔掩码索引（Boolean Indexing）。',
        tags: ['布尔索引', 'NumPy基础'],
      },
      {
        id: 'quant-python-c1-e8',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'code',
        difficulty: 3,
        question: '编写函数 clip_returns(returns, lower=-0.10, upper=0.10)，将收益率列表中低于 lower 的元素截断为 lower，高于 upper 的元素截断为 upper（模拟中国 A 股 10% 涨跌停板限制）。返回处理后的新列表。',
        starterCode: `def clip_returns(returns, lower=-0.10, upper=0.10):
    pass
`,
        expectedOutput: '截断后的收益率列表',
        tests: `assert clip_returns([-0.15, 0.05, 0.12]) == [-0.10, 0.05, 0.10]
assert clip_returns([0.0, -0.05]) == [0.0, -0.05]`,
        answer: `def clip_returns(returns, lower=-0.10, upper=0.10):
    return [min(max(r, lower), upper) for r in returns]

clip_returns([-0.15, 0.05, 0.12])`,
        explanation: '双重 min/max 限制模拟涨跌停板截断。',
        tags: ['涨跌停处理', 'Python编程'],
      },
      {
        id: 'quant-python-c1-e9',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'judge',
        difficulty: 2,
        question: 'NumPy 数组切片（如 b = a[1:5]）默认创建的是原数组的「视图（View）」而非「副本（Copy）」，修改 b 的元素会导致原数组 a 对应位置的元素同时被修改。',
        answer: true,
        explanation: '正确。NumPy 为避免不必要的内存复制开销，基础切片产生的是同一块连续内存的浅视图。若需要独立修改副本，必须显式调用 `.copy()`。',
        tags: ['视图与副本', '内存机制'],
      },
      {
        id: 'quant-python-c1-e10',
        relatedLessonId: 'quant-python-c1-l1',
        type: 'open',
        difficulty: 3,
        question: '【高性能编程实战论述】\n在日内高频做市或逐笔 Tick 计算中，若对每秒涌入的成千上万条订单流频繁执行 `list.append()` 操作，为什么会导致显著的性能抖动与垃圾回收（GC）延迟？工业级 Python 量化引擎通常采用什么技术手段进行连续内存预分配？',
        referenceAnswer: `1. 动态扩容与性能瓶颈机理：
Python 原生 list 是动态数组，当容量耗尽时会触发自动扩容（Over-allocation）。扩容时需要在内存堆中开辟一块更大的新空间（通常是原容量的 1.125 倍加常数），并将所有旧指针全量拷贝过去。这种动态再分配会导致不可预知的 CPU 停顿微突刺（Jitter）。同时，频繁创建短期临时对象会给 Python 垃圾回收器（分代 GC）带来沉重负担，破坏实时性。

2. 工业级量化引擎的优化解决方案：
(1) 预分配连续环形缓冲区（Ring Buffer）：开盘前按当天预期最大 Tick 数直接预分配好固定大小的 NumPy 结构化数组或 C 结构体内存池；
(2) 使用游标指针就地覆盖写（In-place Overwrite）：新行情到来时直接在预分配的内存索引处覆写数值，无需任何内存申请和释放；
(3) Cython 或 Numba JIT 加速：对核心计算函数使用 \`@numba.njit(nogil=True)\`，绕过全局解释器锁（GIL），实现纳秒级的 C 级别执行效率。`,
        rubric: [
          { point: '清晰分析动态数组 list.append 内存重分配拷贝与 GC 导致的延迟抖动', score: 50 },
          { point: '提出内存预分配（Pre-allocation）、环形缓冲区（Ring Buffer）或 Numba/C 内存池技术', score: 50 },
        ],
        keywords: ['动态扩容', '预分配', '环形缓冲区', 'Ring Buffer', 'GC延迟', 'Numba'],
        explanation: '剖析动态数组扩容带来的微突刺延迟，阐明工业级量化引擎预分配连续环形缓冲区与 JIT 加速方案。',
        tags: ['高性能量化', '内存优化', '系统实战'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：Pandas 金融时间序列与指标构建
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-python-c2',
    title: 'Pandas 金融时间序列与指标构建',
    goal: '掌握 Pandas DatetimeIndex、resample 降采样、rolling 滚动窗口与指数加权均线（EWM）等量化基础工具。',
    lessons: [
      {
        id: 'quant-python-c2-l1',
        title: '金融时序重采样与移动窗口操作',
        content: `
### 学习目标

学完本节，你应该能够：
1. 说明 DatetimeIndex 相对整数索引的时间语义优势；
2. 按 OHLCV 各自正确的聚合规则完成日→周重采样；
3. 用 rolling 实现 MA 金叉与滚动年化波动率，并识别前置 NaN。

### 前置知识

- 「向量化思维与广播机制」（c1-l1）；
- pandas DataFrame 基础。

### 问题背景

金融时间序列的灵魂是时间语义：整数索引不知道哪天停牌，freq='B' 不知道中国节假日。DatetimeIndex + resample + rolling 是把『日频因子』升级为『周/月调仓』与『滚动统计』的三板斧。

### 直觉理解

resample 是『把日票换成周票』：开盘取 first、最高取 max、最低取 min、收盘取 last、成交量求和——五根 K 线压成一根，信息不丢。rolling 是『滑动窗口的体检』：MA5/MA20 金叉、20 日滚动波动率，窗口滑到哪统计到哪。

### 核心概念与原理详解

## 为什么金融数据必须用 DatetimeIndex？

**问题**：如果用普通整数索引，会失去时间语义。

    # ❌ 整数索引：不知道哪天是周末、哪天停牌
    df = pd.DataFrame({'close': [...]}, index=range(len(prices)))
    
    # ✅ DatetimeIndex：时间感知
    df = pd.DataFrame({'close': [...]}, index=pd.date_range('2020-01-01', periods=n, freq='B'))

**DatetimeIndex 的能力**：

| 操作 | 示例 |
| --- | --- |
| **按时间切片** | \`df['2020-01':'2020-06']\` |
| **按频率重采样** | \`df.resample('W').agg(...)\` |
| **交易日历** | \`freq='B'\`（工作日） |
| **时区转换** | \`df.tz_localize('Asia/Shanghai')\` |
| **时间差** | \`df.index.to_series().diff()\` |

**注意**：A 股有节假日，不能用 \`freq='B'\` 简单处理——
应该用交易所日历（如 \`tushare\` 的 trade_cal 或 \`pandas_market_calendars\`）。

## 重采样：从日线到周线/月线

**核心方法**：\`resample(rule).agg(...)\`

<ResampleDemo />

**聚合规则**（必须明确指定）：

    df.resample('W').agg({
        'open':   'first',   # 一周第一个开盘价
        'high':   'max',     # 一周最高
        'low':    'min',     # 一周最低
        'close':  'last',    # 一周最后一个收盘价
        'volume': 'sum',     # 一周成交量之和
    })

**为什么不能简单用 mean**：
- 开盘价取平均没有意义（不是真实成交价）
- 最高价取平均会低估波动
- 成交量必须求和（不是平均）

## 移动窗口：rolling 的正确用法

**核心方法**：\`rolling(window).mean() / .std() / .max()\`

<RollingWindowDemo />

**常见指标**：

| 指标 | 公式 |
| --- | --- |
| **MA(n)** | \`close.rolling(n).mean()\` |
| **STD(n)** | \`close.rolling(n).std()\` |
| **最高价** | \`high.rolling(n).max()\` |
| **布林带上轨** | \`MA(20) + 2 × STD(20)\` |
| **布林带下轨** | \`MA(20) − 2 × STD(20)\` |

**关键细节：\`min_periods\`**

    # 前 n-1 个是 NaN
    df['MA20'] = df['close'].rolling(20).mean()
    
    # 允许不足 n 个也算（前几个用已有数据）
    df['MA20'] = df['close'].rolling(20, min_periods=1).mean()

**默认 \`min_periods=window\`**——前 19 个是 NaN。这是正确的（不能用不完整窗口算均线）。

## shift 与 pct_change：收益率的两种算法

**方法 1：pct_change**

    df['ret'] = df['close'].pct_change()   # (P_t - P_{t-1}) / P_{t-1}

**方法 2：shift**

    df['ret'] = df['close'] / df['close'].shift(1) - 1

**两者等价**，但 \`pct_change\` 更简洁。

**关键：避免未来函数**

    # ❌ 错误：用了当天收盘价预测当天
    signal = (df['close'] > df['MA20']).astype(int)
    ret = signal * df['ret']              # 这里 ret 是当天的
    
    # ✅ 正确：用昨天信号交易今天
    signal = (df['close'] > df['MA20']).astype(int).shift(1)
    ret = signal * df['ret']

**这是回测最常见的 bug**——信号必须 \`shift(1)\`。

## 本节来源

> **来源类型：学术来源**
> - McKinney, W. *pandas: a Foundational Python Library for Data Analysis and Statistics*
> - pandas 官方文档（Time series / resampling）
>
> **来源类型：参考资料**
> - UC Berkeley Data 100 课程材料
> - Yves Hilpisch, *Python for Finance*（O'Reilly）
>
> **来源类型：原创**
> - 全部导读文字、交互图示、代码示例与习题

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import pandas as pd, numpy as np
idx = pd.date_range("2024-01-01", periods=120, freq="B")
close = pd.Series(np.cumprod(1 + np.random.default_rng(0).normal(0.0005, 0.015, 120)), index=idx)
wk = close.resample("W-FRI").last().dropna()
print(f"日线 {len(close)} -> 周线 {len(wk)} 根（W-FRI）")
ma5, ma20 = close.rolling(5).mean(), close.rolling(20).mean()
print(f"MA5={ma5.iloc[-1]:.3f} MA20={ma20.iloc[-1]:.3f} {'金叉' if ma5.iloc[-1] > ma20.iloc[-1] else '死叉'}")
vol20 = close.pct_change().rolling(20).std().iloc[-1]*np.sqrt(252)
print(f"20 日滚动年化波动 {vol20:.2%} | rolling 前 4 个值为 NaN: {ma20[:4].isna().all()}")
\`\`\`

预期输出（实测）：日线 120 → 周线 24 根（W-FRI）；MA5=1.177 > MA20=1.167 金叉；20 日滚动年化波动 22.43%；rolling(20) 前 4 个值均为 NaN。

**常见错误**：重采样用 mean 聚合 OHLC（开盘取平均毫无意义）；rolling 后直接与原序列对齐比较，忘记前 window-1 个 NaN；用 freq='B' 处理 A 股日历（法定节假日错位），应接入交易日历。

### 常见误区

1. **『resample('W') 就够』**——A 股周线应以周五收盘（W-FRI），且节假日要按真实交易日历；\n2. **『rolling 计算包含未来』**——rolling 天然右对齐不泄漏，但 shift(-1) 对齐信号时会；\n3. **『ewm 与 rolling 可互换』**——ewm 指数加权无窗口、有权重衰减，两者统计含义不同。

### 知识关联

- **向前**：c3 的 MACD/RSI 全部建立在本章 ewm/diff 之上；
- **向后**：quant-backtest 的净值序列处理用同样的时序操作；
- **平行**：quant-data 的 Bar 聚合是 resample 的数据源头。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| DatetimeIndex | 时间切片/时区/交易日历感知 |
| resample | O first / H max / L min / C last / V sum |
| rolling | MA、滚动波动率、金叉死叉 |
| 陷阱 | A 股节假日、rolling 前置 NaN、shift 泄漏 |
| ewm | adjust=False 才与券商软件一致 |

### 权威学术与金融技术来源

> **来源类型：量化金融专著 · 技术分析奠基 (A 类)**
> - Wes McKinney (2017). *Python for Data Analysis*. O'Reilly Media. (高频金融时序重采样与滑动窗口计算)
> - J. Welles Wilder (1978). *New Concepts in Technical Trading Systems*. Trend Research. (RSI、ATR、动量指标数学定义奠基)
> - Yves Hilpisch (2018). *Python for Finance: Mastering Data-Driven Finance* (2nd ed.). O'Reilly Media.


### 核心图解与交互演示

<Diagram type="resample" />

<Diagram type="rolling" />
`,
        tips: [
          {
            kind: 'pitfall',
            text: '千万不要对未来数据使用 rolling！如果窗口包含当前 t+1 甚至收盘后的数据，将构成灾难性的「前视偏差（Lookahead Bias）」，回测必神、实盘必亏。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-python-c2-e1',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '在经典技术分析指标布林带（Bollinger Bands）中，上轨与下轨通常是以 20 日移动平均线为基准，分别向上和向下加减几倍的 20 日收益/价格标准差？',
        options: [
          { value: 'A', text: '1 倍' },
          { value: 'B', text: '2 倍' },
          { value: 'C', text: '3 倍' },
          { value: 'D', text: '0.5 倍' },
        ],
        answer: 'B',
        explanation: '约翰·布林格（John Bollinger）发明的布林带标准参数为：20日简单移动平均线（SMA20）加减 2 倍标准差，覆盖正态分布下约 95.4% 的波动区间。',
        tags: ['布林带', '技术指标'],
      },
      {
        id: 'quant-python-c2-e2',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_bollinger_bands(prices, window=20, num_std=2.0)，传入浮点数列表 prices，返回三元组 (mid_band, upper_band, lower_band)。\n\n以列表的最后一个完整窗口计算：\nmid_band = 窗口均值\nstd = sqrt((1/w) * sum((x - mid)**2))\nupper_band = mid_band + num_std * std\nlower_band = mid_band - num_std * std\n保证 len(prices) >= window。',
        starterCode: `import math

def calculate_bollinger_bands(prices, window=20, num_std=2.0):
    pass
`,
        expectedOutput: '元组 (中轨, 上轨, 下轨)',
        tests: `p = [10.0] * 20
m, u, d = calculate_bollinger_bands(p, 20, 2.0)
assert abs(m - 10.0) < 1e-5
assert abs(u - 10.0) < 1e-5
assert abs(d - 10.0) < 1e-5`,
        answer: `import math

def calculate_bollinger_bands(prices, window=20, num_std=2.0):
    w_slice = prices[-window:]
    mid = sum(w_slice) / window
    variance = sum((x - mid) ** 2 for x in w_slice) / window
    std = math.sqrt(variance)
    upper = mid + num_std * std
    lower = mid - num_std * std
    return (mid, upper, lower)

calculate_bollinger_bands([10.0] * 20, 20, 2.0)`,
        explanation: '提取最后 window 个元素，计算样本均值与标准差，生成布林带三轨。',
        tags: ['布林带计算', 'Python编程'],
      },
      {
        id: 'quant-python-c2-e3',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'judge',
        difficulty: 1,
        question: '在处理带有缺失值的金融行情数据时，使用 `df.fillna(method="bfill")`（向后填充，用未来有效值填补过去缺失）不会引发任何前视偏差。',
        answer: false,
        explanation: '严重错误。bfill 会把未来的价格倒灌到过去的历史行中，是回测代码中最常见、最致命的前视偏差（未来函数）来源之一。金融时序只能使用 ffill（向前填充上一已知价）。',
        tags: ['缺失值陷阱', '前视偏差'],
      },
      {
        id: 'quant-python-c2-e4',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'fill',
        difficulty: 2,
        question: '在计算 N 日指数移动平均线（EMA）时，平滑系数 α 的经典计算公式为 2 / (___ + 1)。',
        blanks: [['N', 'n']],
        explanation: 'EMA 平滑常数 alpha = 2 / (N + 1)，例如 19 日 EMA 的 alpha = 2 / 20 = 0.1。',
        tags: ['EMA公式', '技术指标'],
      },
      {
        id: 'quant-python-c2-e5',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_ema(prices, alpha=0.1)，计算价格序列的指数移动平均（EMA）序列列表。\n\n递推公式：\nema[0] = prices[0]\nema[t] = alpha * prices[t] + (1 - alpha) * ema[t-1]  (t >= 1)。',
        starterCode: `def calculate_ema(prices, alpha=0.1):
    pass
`,
        expectedOutput: 'EMA 数值列表',
        tests: `assert calculate_ema([10.0, 20.0], 0.5) == [10.0, 15.0]
assert calculate_ema([100.0] * 3, 0.2) == [100.0, 100.0, 100.0]`,
        answer: `def calculate_ema(prices, alpha=0.1):
    if not prices:
        return []
    res = [prices[0]]
    for p in prices[1:]:
        res.append(alpha * p + (1.0 - alpha) * res[-1])
    return res

calculate_ema([10.0, 20.0], 0.5)`,
        explanation: '以第一期价格为初始值，依次递推加权平均。',
        tags: ['EMA计算', 'Python编程'],
      },
      {
        id: 'quant-python-c2-e6',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'single',
        difficulty: 2,
        question: '若要将分钟级别的股票高频数据降采样（Resample）为 5 分钟 K 线，对于开盘价、最高价、最低价、收盘价和成交量，正确的聚合函数组合是：',
        options: [
          { value: 'A', text: '全部使用 mean()' },
          { value: 'B', text: 'open: first, high: max, low: min, close: last, volume: sum' },
          { value: 'C', text: 'open: last, high: max, low: min, close: first, volume: mean' },
          { value: 'D', text: '全部使用 sum()' },
        ],
        answer: 'B',
        explanation: 'K线降采样标准聚合规则：开盘取第一笔（first），最高取最大值（max），最低取最小值（min），收盘取最后一笔（last），成交量为总和（sum）。',
        tags: ['时序重采样', 'K线聚合'],
      },
      {
        id: 'quant-python-c2-e7',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 simple_moving_average(prices, window=5)，计算给定价格列表的所有简单移动平均线值。\n\n返回长度为 len(prices) - window + 1 的列表，每个元素为对应窗口的算术均值。保证 len(prices) >= window。',
        starterCode: `def simple_moving_average(prices, window=5):
    pass
`,
        expectedOutput: '移动平均值列表',
        tests: `assert simple_moving_average([1, 2, 3, 4, 5], 3) == [2.0, 3.0, 4.0]
assert simple_moving_average([10.0, 20.0], 2) == [15.0]`,
        answer: `def simple_moving_average(prices, window=5):
    res = []
    for i in range(window - 1, len(prices)):
        w = prices[i - window + 1 : i + 1]
        res.append(sum(w) / window)
    return res

simple_moving_average([1, 2, 3, 4, 5], 3)`,
        explanation: '移动平均线 (SMA) 计算利用长度为 window 的滑动窗口遍历价格序列，提取每一个时序切片 prices[i - window + 1 : i + 1] 并计算算术均值，有效平滑短期价格噪声。',
        tags: ['SMA', 'Python编程'],
      },
      {
        id: 'quant-python-c2-e8',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'multiple',
        difficulty: 2,
        question: '在利用 Pandas 构建量化回测特征时，下列哪些操作会导致前视偏差（Lookahead Bias）？（多选）',
        options: [
          { value: 'A', text: '使用 `df["close"].pct_change()` 计算昨收至今收的收益率' },
          { value: 'B', text: '在计算均线时将交易信号写成 `signals = (df["close"] > df["ma"]).shift(-1)`' },
          { value: 'C', text: '对全样本数据先执行全局 MinMaxScaler 归一化再划分训练集测试集' },
          { value: 'D', text: '在时间 t 使用了当日收盘后晚上才披露的研报评级' },
        ],
        answer: ['B', 'C', 'D'],
        explanation: 'shift(-1) 将未来信号移到了当前（B），全量归一化泄露了未来极值分布（C），提前使用未披露研报属于未来函数（D）。A 为正常的历史收益计算。',
        tags: ['前视偏差排查', '回测安全'],
      },
      {
        id: 'quant-python-c2-e9',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'judge',
        difficulty: 1,
        question: 'Pandas 的 `shift(1)` 操作将整个序列向下平移 1 行，使得当前行可以合法读取上一期的历史数据，这是量化回测防范前视偏差的核心工具。',
        answer: true,
        explanation: '正确。在 t 时刻做出决策，只能使用 t-1 期的特征或已知收盘，`shift(1)` 将历史与未来严格切分。',
        tags: ['shift操作', '时序对齐'],
      },
      {
        id: 'quant-python-c2-e10',
        relatedLessonId: 'quant-python-c2-l1',
        type: 'open',
        difficulty: 3,
        question: '【时序工程综合设计】\n在多资产截面策略中，A 股两只股票可能由于某一天其中一只临时停牌，导致两个价格时间序列长度不一致、时间戳对齐存在空洞。\n请写出处理跨股票时序对齐的标准清洗流程，并分析使用「前向填充（ffill）」与「直接丢弃（dropna）」对策略回测各有什么利弊。',
        referenceAnswer: `1. 标准跨股票时序对齐清洗流程：
(1) 提取标准交易日历：以交易所官方交易日历（Trading Calendar）为完整主键索引，构建全时间轴；
(2) 外连接对齐（Outer Join / Reindex）：将所有股票的价格数据通过 Date/Timestamp 与标准交易日历进行 reindex；
(3) 标记停牌状态位：新设布尔列 is_suspended，记录当日是否停牌；
(4) 合法前向填充（ffill）：对于停牌日的价格，用最后一个有效成交价向前填充（ffill），严禁任何向后填充（bfill）。

2. ffill 与 dropna 的利弊权衡分析：
(1) 前向填充（ffill）：
* 优点：保留了连续的时间序列结构，组合市值核算不会因停牌而突然缺失该股票价值；
* 代价与陷阱：必须标记不可交易状态！若回测引擎在停牌日发现交易信号并尝试买卖，必须被撮合模块硬性拦截，否则构成“在停牌日以昨收价虚假成交”的严重错误。
(2) 直接丢弃（dropna）：
* 优点：保证每一行都是真实撮合成交的数据，完全避免停牌虚假成交；
* 代价：只要有一只股票停牌，全市场截面行就会被整行删去，导致投资组合的历史持仓连续性被彻底破坏，无法计算真实的组合净值走势。`,
        rubric: [
          { point: '清晰阐述基于官方交易日历外连接与停牌标记的标准对齐流程', score: 40 },
          { point: '客观分析 ffill 的市值连续性优势及其引发的停牌虚假交易风险', score: 30 },
          { point: '准确指出 dropna 破坏截面组合连续性与样本失真的缺陷', score: 30 },
        ],
        keywords: ['交易日历', 'reindex', 'ffill', 'dropna', '停牌虚假成交', '时序对齐'],
        explanation: '详述跨股票时序对齐的工程标准流程，并深入对比分析 ffill 与 dropna 的优劣与风控边界。',
        tags: ['数据对齐', '时序清洗', '实战规范'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：金融量化技术指标向量化实战
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-python-c3',
    title: '金融量化技术指标向量化实战',
    goal: '掌握 MACD、RSI、ATR 等经典衍生技术指标的纯向量化数学推导与代码实现，实现毫秒级批量因子生产。',
    lessons: [
      {
        id: 'quant-python-c3-l1',
        title: 'MACD 与 RSI 指标的纯向量化推导',
        content: `
### 学习目标

学完本节，你应该能够：
1. 写出 MACD 五步计算的纯 pandas 实现（adjust=False）；
2. 解释 adjust=True/False 的公式差异及其与券商软件的对齐问题；
3. 用 Wilder 平滑（α=1/14）实现 RSI 并解读超买超卖区。

### 前置知识

- 「金融时序重采样与移动窗口」（c2-l1）的 ewm/rolling。

### 问题背景

MACD 与 RSI 是使用率最高的两个技术指标，但网上的实现五花八门：adjust 参数不同结果差之毫厘谬以千里。用纯向量化推导一遍，才能既对齐券商软件、又快到能全市场扫描。

### 直觉理解

MACD 是『两台不同转速的发动机之差』：12 日 EMA 是快表、26 日是慢表，快慢之差（DIF）反映动量，再对 DIF 做一次 9 日 EMA（DEA）作为它的平滑基准，柱状线=2×(DIF−DEA)。RSI 是『涨的力量占比』：14 天里平均涨幅除以（平均涨+平均跌），70 超买 30 超卖。

### 核心概念与原理详解

## 技术指标的本质：都是价格的变换

**所有技术指标**都是对 OHLCV 的数学变换：

| 指标 | 数学形式 |
| --- | --- |
| MA | 算术平均 |
| EMA | 指数加权平均 |
| MACD | 两个 EMA 之差 |
| RSI | 涨跌幅的比值 |
| 布林带 | MA ± k×STD |

**关键**：**全部可以用向量化实现**，不需要 for 循环。

## MACD：快慢 EMA 之差

**计算步骤**：

    ① EMA_fast = close.ewm(span=12).mean()
    ② EMA_slow = close.ewm(span=26).mean()
    ③ DIF = EMA_fast - EMA_slow
    ④ DEA = DIF.ewm(span=9).mean()
    ⑤ MACD = 2 × (DIF - DEA)

<MACDDemo />

**纯 Pandas 实现**：

    def macd(close, fast=12, slow=26, signal=9):
        ema_fast = close.ewm(span=fast, adjust=False).mean()
        ema_slow = close.ewm(span=slow, adjust=False).mean()
        dif = ema_fast - ema_slow
        dea = dif.ewm(span=signal, adjust=False).mean()
        hist = 2 * (dif - dea)
        return dif, dea, hist

**关键参数 \`adjust=False\`**：

| adjust | 公式 | 特点 |
| --- | --- | --- |
| **True**（默认） | 加权平均，权重随样本数变化 | 前期不稳定 |
| **False** | 递推式 \`EMA_t = α·P_t + (1-α)·EMA_{t-1}\` | **与券商软件一致** |

**必须用 \`adjust=False\`**——否则结果和通达信/同花顺对不上。

## RSI：相对强弱

**计算步骤**：

    ① delta = close.diff()
    ② gain = delta.clip(lower=0)
    ③ loss = -delta.clip(upper=0)
    ④ avg_gain = gain.ewm(alpha=1/n, adjust=False).mean()
    ⑤ avg_loss = loss.ewm(alpha=1/n, adjust=False).mean()
    ⑥ RS = avg_gain / avg_loss
    ⑦ RSI = 100 - 100/(1+RS)

<RSIDemo />

**纯 Pandas 实现**：

    def rsi(close, period=14):
        delta = close.diff()
        gain = delta.clip(lower=0)
        loss = -delta.clip(upper=0)
        avg_gain = gain.ewm(alpha=1/period, adjust=False).mean()
        avg_loss = loss.ewm(alpha=1/period, adjust=False).mean()
        rs = avg_gain / avg_loss
        return 100 - 100 / (1 + rs)

**注意**：RSI 用的是 **Wilder 平滑**（\`ewm(alpha=1/n)\`），
不是简单移动平均。这与券商软件一致。

## 布林带：均线 ± 标准差

    def bollinger(close, window=20, num_std=2):
        ma = close.rolling(window).mean()
        std = close.rolling(window).std()
        upper = ma + num_std * std
        lower = ma - num_std * std
        return ma, upper, lower

**用途**：
- 价格触及上轨 → 可能超买
- 价格触及下轨 → 可能超卖
- 带宽收窄 → 波动率下降（可能突破）

## 向量化的性能对比

**同一组指标，三种实现**：

| 实现 | 100 万行耗时 |
| --- | --- |
| for 循环 | ~8 秒 |
| apply | ~3 秒 |
| **向量化** | **~0.05 秒** |

**为什么差这么多**：

    # ❌ apply：每行调用一次 Python 函数
    df['ma'] = df['close'].rolling(20).apply(lambda x: x.mean())
    
    # ✅ 内置方法：底层 C 实现
    df['ma'] = df['close'].rolling(20).mean()

**规则**：能用内置方法（mean/std/max/min/sum）就不要用 apply。

## 一个常被忽略的陷阱

**除零与 NaN**：

    # RSI 计算中 avg_loss 可能为 0（连续上涨）
    rs = avg_gain / avg_loss     # -> inf
    rsi = 100 - 100/(1+inf)      # -> 100（正确）
    
    # 但如果 avg_gain 和 avg_loss 都是 0（横盘）
    rs = 0 / 0                   # -> nan
    rsi = nan                    # ❌

**修复**：

    rs = avg_gain / avg_loss.replace(0, np.nan)
    rsi = 100 - 100/(1+rs)
    rsi = rsi.fillna(50)         # 横盘时 RSI = 50（中性）

## 本节来源

> **来源类型：学术来源**
> - Appel, G. *Technical Analysis: Power Tools for Active Investors*（MACD 原始提出者）
> - Wilder, J. W. *New Concepts in Technical Trading Systems*（RSI 原始提出者，1978）
> - Bollinger, J. *Bollinger on Bollinger Bands*（2001）
>
> **来源类型：参考资料**
> - TA-Lib 文档（指标实现参考）
> - pandas 官方文档（ewm / rolling）
>
> **来源类型：原创**
> - 全部导读文字、交互图示、代码示例与习题

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import pandas as pd, numpy as np
rng = np.random.default_rng(0)
close = pd.Series(np.cumprod(1 + rng.normal(0.0004, 0.015, 250)),
                  index=pd.date_range("2024-01-01", periods=250, freq="B"))
ema12 = close.ewm(span=12, adjust=False).mean(); ema26 = close.ewm(span=26, adjust=False).mean()
dif = ema12 - ema26; dea = dif.ewm(span=9, adjust=False).mean(); hist = 2*(dif - dea)
print(f"DIF={dif.iloc[-1]:+.4f} DEA={dea.iloc[-1]:+.4f} 柱={hist.iloc[-1]:+.4f}"
      f" {'金叉' if dif.iloc[-1] > dea.iloc[-1] else '死叉'}")
ema12_t = close.ewm(span=12).mean()
print(f"adjust=True/False 前期最大差异 {abs(ema12.iloc[:5]-ema12_t.iloc[:5]).max():.4f} → 券商对齐必须 False")
delta = close.diff()
gain = delta.clip(lower=0).ewm(alpha=1/14, adjust=False).mean()
loss = (-delta.clip(upper=0)).ewm(alpha=1/14, adjust=False).mean()
rsi = 100 - 100/(1 + gain/loss)
print(f"RSI(14)={rsi.iloc[-1]:.1f}", "（>70 超买）" if rsi.iloc[-1] > 70 else "（<30 超卖）" if rsi.iloc[-1] < 30 else "（中性区）")
\`\`\`

预期输出（实测）：MACD：DIF=-0.0155、DEA=-0.0203、柱=+0.0095（金叉）；adjust=True/False 前期最大差异 0.0027 → 券商对齐必须 False；RSI(14)=46.5 中性区。

**常见错误**：ewm 不写 adjust=False，前几十期与通达信/同花顺对不上；RSI 用简单平均而不是 Wilder 平滑（α=1/14）；MACD 信号线对 DIF 用 rolling(9).mean() 而非 EMA。

### 常见误区

1. **『adjust 默认 True 更准』**——True 是带偏差修正的加权平均，前期不稳定；递推式 adjust=False 才是券商标准；\n2. **『RSI 的 14 是天数就是 14 日均线』**——它是 Wilder 指数平滑（α=1/14），不是简单均值；\n3. **『指标给出买卖点』**——指标只是价格变换，单独使用胜率有限，必须叠加趋势/量能过滤。

### 知识关联

- **向前**：本章指标是 quant-strategy 趋势/超买超卖过滤器的实现层；
- **向后**：quant-backtest 回测引擎消费这些信号列；
- **平行**：c1 的向量化与 c2 的 ewm 是本章的全部工具。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| MACD | DIF=EMA12−EMA26，DEA=EMA9(DIF)，柱=2(DIF−DEA) |
| RSI | 100−100/(1+RS)，RS=Wilder 平滑涨/跌 |
| 关键参数 | ewm(adjust=False) 对齐券商软件 |
| 全向量化 | ewm/clip/diff 组合，零循环 |
| 使用 | 信号需叠加趋势与量能过滤 |

### 权威学术与金融技术来源

> **来源类型：量化金融专著 · 技术分析奠基 (A 类)**
> - Wes McKinney (2017). *Python for Data Analysis*. O'Reilly Media. (高频金融时序重采样与滑动窗口计算)
> - J. Welles Wilder (1978). *New Concepts in Technical Trading Systems*. Trend Research. (RSI、ATR、动量指标数学定义奠基)
> - Yves Hilpisch (2018). *Python for Finance: Mastering Data-Driven Finance* (2nd ed.). O'Reilly Media.


### 核心图解与交互演示

<Diagram type="macd" />

<Diagram type="rsi" />
`,
        tips: [
          {
            kind: 'performance',
            text: '在量化多因子库中，不要直接用 Python 循环逐个计算 RSI，而应利用向量化差分与累积平滑，单张股票 10 年行情计算耗时应在 1 毫秒以内。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-python-c3-e1',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'single',
        difficulty: 1,
        question: '在经典 MACD 指标中，DIF 差离值通常是由哪两个参数周期的指数移动平均线相减得出的？',
        options: [
          { value: 'A', text: 'EMA(12) - EMA(26)' },
          { value: 'B', text: 'EMA(5) - EMA(10)' },
          { value: 'C', text: 'EMA(20) - EMA(60)' },
          { value: 'D', text: 'SMA(10) - SMA(30)' },
        ],
        answer: 'A',
        explanation: '杰拉尔德·阿佩尔（Gerald Appel）设计的标准参数为 12 日快线与 26 日慢线之差。',
        tags: ['MACD', '指标常识'],
      },
      {
        id: 'quant-python-c3-e2',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_rsi(prices, period=14)，输入价格列表，计算并返回最新的 RSI(14) 数值（0 到 100 之间浮点数）。\n\n简化版平滑：对过去 period 次变动，avg_gain 为上涨变动绝对值的算术均值，avg_loss 为下跌变动绝对值的算术均值。\n若 avg_loss == 0，返回 100.0；若 avg_gain == 0，返回 0.0。\n公式：100 - (100 / (1 + avg_gain / avg_loss))。保证 len(prices) >= period + 1。',
        starterCode: `def calculate_rsi(prices, period=14):
    pass
`,
        expectedOutput: 'RSI 浮点数',
        tests: `assert calculate_rsi([10.0 + i for i in range(15)], 14) == 100.0 # 单边全涨
assert calculate_rsi([20.0 - i for i in range(15)], 14) == 0.0   # 单边全跌`,
        answer: `def calculate_rsi(prices, period=14):
    deltas = [prices[i] - prices[i - 1] for i in range(len(prices) - period, len(prices))]
    gains = [d for d in deltas if d > 0]
    losses = [-d for d in deltas if d < 0]
    avg_gain = sum(gains) / period
    avg_loss = sum(losses) / period
    if avg_loss == 0:
        return 100.0
    if avg_gain == 0:
        return 0.0
    rs = avg_gain / avg_loss
    return 100.0 - (100.0 / (1.0 + rs))

calculate_rsi([10.0 + i for i in range(15)], 14)`,
        explanation: '计算周期内上涨与下跌总和并求 RS 得到标准 RSI 强弱指标。',
        tags: ['RSI计算', 'Python编程'],
      },
      {
        id: 'quant-python-c3-e3',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'judge',
        difficulty: 1,
        question: 'RSI 指标通常在 80 以上视为超买区（Overbought），在 20 以下视为超卖区（Oversold）。',
        answer: true,
        explanation: '正确。RSI 介于 0 到 100 之间，极端高位提示买盘动能过热，极端低位提示超跌。',
        tags: ['RSI常识', '动量指标'],
      },
      {
        id: 'quant-python-c3-e4',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'fill',
        difficulty: 2,
        question: '在 MACD 柱状图（Histogram / BAR）的计算中，通常是用 (DIF - DEA) 乘以系数 ___，以更清晰地放大双线发散与收敛的形态。',
        blanks: [['2', '2.0']],
        explanation: '经典交易软件行情系统中，MACD 柱 = 2 × (DIF - DEA)。',
        tags: ['MACD柱', '指标参数'],
      },
      {
        id: 'quant-python-c3-e5',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'multiple',
        difficulty: 2,
        question: '下列关于技术指标在量化投资中正确使用方式的描述，正确的有：（多选）',
        options: [
          { value: 'A', text: '技术指标可作为多因子模型中的反转因子或动量因子特征输入' },
          { value: 'B', text: '单纯依靠单一均线金叉死叉在长期实盘中通常无法战胜交易手续费' },
          { value: 'C', text: '技术指标的计算窗口参数具有极高的过拟合敏感性，应检验参数平原（Parameter Plateau）' },
          { value: 'D', text: '只要指标代码没有 Bug，就可以保证在实盘中永远不发生回撤' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A、B、C 均为量化工业界共识：单一指标需融合到多因子中，需防范参数拟合与换手摩擦。D 荒谬。',
        tags: ['技术指标实战', '量化原则'],
      },
      {
        id: 'quant-python-c3-e6',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 golden_cross_signals(fast_ma, slow_ma)，输入两条等长的移动平均线序列：\n若上一期 fast <= slow 且当期 fast > slow，判定为金叉买入信号（返回 1）；\n若上一期 fast >= slow 且当期 fast < slow，判定为死叉卖出信号（返回 -1）；\n其余时刻返回 0。\n返回一个包含每期信号的整数列表（第 0 期为 0）。',
        starterCode: `def golden_cross_signals(fast_ma, slow_ma):
    pass
`,
        expectedOutput: '信号列表（包含 1, -1, 0）',
        tests: `f = [10, 10, 12, 14, 11]
s = [11, 11, 11, 11, 12]
# t=0: 0
# t=1: f=10<=s=11
# t=2: f=12>s=11 -> 金叉 1
# t=3: f=14>s=11 -> 维持多头 0
# t=4: f=11<s=12 -> 死叉 -1
assert golden_cross_signals(f, s) == [0, 0, 1, 0, -1]`,
        answer: `def golden_cross_signals(fast_ma, slow_ma):
    signals = [0]
    for i in range(1, len(fast_ma)):
        prev_f, curr_f = fast_ma[i - 1], fast_ma[i]
        prev_s, curr_s = slow_ma[i - 1], slow_ma[i]
        if prev_f <= prev_s and curr_f > curr_s:
            signals.append(1)
        elif prev_f >= prev_s and curr_f < curr_s:
            signals.append(-1)
        else:
            signals.append(0)
    return signals

golden_cross_signals([10, 10, 12, 14, 11], [11, 11, 11, 11, 12])`,
        explanation: '通过相邻两期的快慢均线高低关系判断金叉（1）与死叉（-1）。',
        tags: ['双均线', '信号生成', 'Python编程'],
      },
      {
        id: 'quant-python-c3-e7',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'single',
        difficulty: 2,
        question: '在动量因子的构建中，如果直接使用过去 12 个月的累积收益率作为因子，往往需要在计算中剔除掉最近 1 个月的收益（即使用第 t-12 到 t-1 月收益），这一做法的学术与实操依据是：',
        options: [
          { value: 'A', text: '剔除短期（最近1个月）的高频流动性反转效应（Short-term Reversal）' },
          { value: 'B', text: '因为最近一个月的财务数据肯定全部作废' },
          { value: 'C', text: '为了降低数据存储空间' },
          { value: 'D', text: '防止股票被交易所强行退市' },
        ],
        answer: 'A',
        explanation: 'Jegadeesh & Titman (1993) 经典论文指出：股票在最近 1 个月内往往表现出由微观流动性与订单簿反弹引起的短期反转效应，剔除近 1 个月后的 12-1 动量因子更纯净且超额收益更强。',
        tags: ['动量因子', '短期反转'],
      },
      {
        id: 'quant-python-c3-e8',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'fill',
        difficulty: 2,
        question: '动量因子假设资产价格走势具有惯性（追涨杀跌），而反转因子假设资产价格在偏离过度后具有向 ___ 回归的倾向。',
        blanks: [['均值', '均值水平', '均线']],
        explanation: '反转策略的核心哲学是均值回归（Mean Reversion）。',
        tags: ['均值回归', '量化哲学'],
      },
      {
        id: 'quant-python-c3-e9',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'judge',
        difficulty: 2,
        question: '在量化策略代码中，如果技术指标计算结果包含了 NaN（如 SMA(20) 前 19 个值），直接进行大于小于条件比较会导致这些位置的判断静默返回 False，可能引发隐藏的逻辑错误。',
        answer: true,
        explanation: '正确。在 Python 和 IEEE 浮点数标准中，任何数与 NaN 比较均返回 False，若不显式丢弃或填充初始 NaN，会导致前若干期仓位判断发生非预期行为。',
        tags: ['NaN处理', '代码避坑'],
      },
      {
        id: 'quant-python-c3-e10',
        relatedLessonId: 'quant-python-c3-l1',
        type: 'open',
        difficulty: 4,
        question: '【参数优化与参数平原评估】\n某量化交易员在回测双均线策略时，测试了不同快慢均线组合（参数网格从 5 到 60），发现当快线=13、慢线=27 时年化夏普比率高达 2.8；但当参数微调为快线=14、慢线=27 或快线=13、慢线=28 时，夏普比率断崖式跌落至 0.4。\n\n请从量化参数平原（Parameter Plateau）与过拟合角度诊断该策略，并阐述在实际研发中应如何构建热力图来评估参数空间的稳健性。',
        referenceAnswer: `1. 策略问题诊断：典型的参数孤岛（Parameter Cliff / Overfitting）：
当最优参数对周边微小扰动极度敏感（从 2.8 骤降至 0.4）时，说明该参数组合并不是捕获了市场的真实内在规律，而纯粹是碰巧对历史某几次特殊波动的偶然噪声进行了精确过拟合。在实盘中市场微观环境绝不可能完全重复，这种“参数孤岛”策略上线后必死无疑。

2. 参数平原热力图评估与稳健性筛选规范：
(1) 绘制全网格二维参数热力图：以快线为横轴、慢线为纵轴，颜色深浅代表夏普比率或卡玛比率；
(2) 寻找宽广平缓的「参数高原（Parameter Plateau）」：合格的量化参数应当落在平缓的高原中心区，即当参数上下浮动 10%~20% 时，策略绩效保持平稳且波动在可接受范围内；
(3) 采用参数集成（Parameter Ensemble）：不押注单一最优参数，而是将高原区内的若干组稳健参数（如快线10-15、慢线25-30）加权平滑求均值，通过多模型集成降低单一参数失效的实盘风险。`,
        rubric: [
          { point: '准确指出性能骤降属于过拟合参数孤岛（Parameter Cliff），不具备实盘泛化能力', score: 50 },
          { point: '提出二维参数热力图检验、参数高原（Plateau）选择准则或参数集成平滑方案', score: 50 },
        ],
        keywords: ['参数孤岛', '参数高原', '过拟合', '参数热力图', '稳健性', '模型集成'],
        explanation: '深入诊断参数孤岛现象，提出参数空间热力图检验标准与多参数集成解决方案。',
        tags: ['参数优化', '参数高原', '过拟合防范'],
      },
    ],
  },
];
