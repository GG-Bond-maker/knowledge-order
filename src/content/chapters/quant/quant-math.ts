import type { Chapter } from '../../../types';

export const quantMathChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：资金时间价值、连续复利与厚尾分布检验
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-math-c1',
    title: '资金时间价值、连续复利与厚尾分布检验',
    goal: '掌握连续复利计算、金融收益率厚尾（Fat Tails）与尖峰偏度检验，理解正态假设在极端风险下的失效。',
    lessons: [
      {
        id: 'quant-math-c1-l1',
        title: '复利终值、连续复利与时间价值',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用复利公式 $FV = P_0(1 + r/m)^{mt}$ 手算任意计息频次下的终值；
2. 从极限出发**亲手推导**连续复利公式 $FV = P_0 e^{rt}$，而不是死记它；
3. 区分名义年利率（APR）与实际年利率（EAR），并完成两者互换；
4. 用对数收益率把价格序列转换为可加总的收益率序列——这是整门量化课程的基础工具。

## 前置知识

- **指数与对数互逆**：$e^x$ 与 $\\ln x$ 互为反函数；$\\ln(ab) = \\ln a + \\ln b$。
- **一个重要极限**：$\\lim_{n \\to \\infty}(1 + 1/n)^n = e \\approx 2.71828$。本节的推导核心就是把复利公式“凑”成这个形状。
- 百分数的常规运算。不需要任何金融背景。

## 问题背景：为什么“今天的 1 元 > 明年的 1 元”？

假设银行一年期利率 8%。今天把 100 元存入银行，一年后确定性地拿到 108 元。反过来说，一年后的 108 元与今天的 100 元**等价**。这三条推论构成了全部金融数学的地基：

1. **终值（FV）**：现在的钱按利率滚算到未来值多少；
2. **现值（PV）**：未来的钱按利率折算回今天值多少——定价债券、股票、项目投资，本质都是在算现值；
3. **收益率**：连接两个时点财富的百分比桥梁。

如果连复利都算不平，后续的债券定价、期权定价（Black-Scholes）、回测年化全都无从谈起。

## 核心概念：离散复利三要素

设本金 $P_0$，**名义年利率** $r$（APR），每年计息 $m$ 次，期限 $t$ 年：

$$FV = P_0 \\left(1 + \\frac{r}{m}\\right)^{m \\cdot t}$$

三要素：本金、每期利率 $r/m$、总期数 $m \\cdot t$。注意“名义”二字：名义利率 8% 按月计息时，你每个周期只拿 $0.08/12 \\approx 0.667\\%$，但因为**利滚利**，一年下来实际涨幅高于 8%。

**实际年利率（Effective Annual Rate, EAR）** 就是把一年到头的真实涨幅折算成年百分比：

$$EAR = \\left(1 + \\frac{r}{m}\\right)^m - 1$$

## 数学推导一：离散到连续的极限

银行每分每秒都在结息（$m \\to \\infty$）会怎样？做变量代换 $n = m/r$（即 $m = nr$）：

$$\\left(1 + \\frac{r}{m}\\right)^{mt} = \\left(1 + \\frac{1}{n}\\right)^{nrt} = \\left[\\left(1 + \\frac{1}{n}\\right)^n\\right]^{rt}$$

当 $m \\to \\infty$ 时 $n \\to \\infty$，方括号内的部分趋于 $e$，于是：

$$FV = \\lim_{m \\to \\infty} P_0\\left(1 + \\frac{r}{m}\\right)^{mt} = P_0 e^{rt}$$

这就是**连续复利**。相应地，连续口径下的 EAR 为 $e^r - 1$。把 $t$ 年后的现金流折回今天：

$$PV = FV \\cdot e^{-rt}$$

**为什么要引入它？** 不是因为银行真会每秒结息，而是 $e^{rt}$ 求导、积分都极其方便——期权定价、利率模型全部建立在连续复利之上（见本课面试贴士）。

## 数学推导二：对数收益率与可加性

用连续复利的语言，$t$ 期的对数收益率（log return）定义为：

$$r_t = \\ln \\frac{P_t}{P_{t-1}} \\quad\\Longleftrightarrow\\quad P_t = P_{t-1} \\, e^{r_t}$$

它的杀手锏是**跨期可加**：

$$\\ln\\frac{P_T}{P_0} = \\sum_{t=1}^{T} \\ln\\frac{P_t}{P_{t-1}} = r_1 + r_2 + \\cdots + r_T$$

而简单收益率 $R_t = P_t/P_{t-1} - 1$ 只能连乘 $(1+R_1)(1+R_2)\\cdots$，不可加。这就是为什么统计建模（均值、方差、回归）一律使用对数收益率。

## 完整案例：手算一遍收敛过程

本金 $P_0 = 10{,}000$ 元，$r = 8\\%$，$t = 1$ 年：

| 计息方式 | 计算 | 终值（元） | EAR |
| --- | --- | --- | --- |
| 年计息 $m=1$ | $10000 \\times 1.08^1$ | 10800.00 | 8.000% |
| 季计息 $m=4$ | $10000 \\times 1.02^4$ | 10824.32 | 8.243% |
| 月计息 $m=12$ | $10000 \\times (1+0.08/12)^{12}$ | 10830.00 | 8.300% |
| 日计息 $m=365$ | $10000 \\times (1+0.08/365)^{365}$ | 10832.78 | 8.328% |
| **连续复利** | $10000 \\times e^{0.08}$ | **10832.87** | 8.329% |

观察两点：① 每一档 EAR 都高于名义的 8%，且随 $m$ 单调上升；② 差距有上界——连续复利就是天花板，月计息已经拿到 99.7% 的增益。

**折现案例**：一年后确定收到 100 万元分红，无风险连续复利利率 5%，今天的价值 $PV = 100 \\times e^{-0.05 \\times 1} = 100 \\times 0.95123 \\approx 95.12$ 万元。注意这不是“损失”，而是机会成本：今天的 95.12 万存入无风险资产，一年后恰好变成 100 万。

## 代码实践

下面的演示（本页可直接运行）逐档提高计息频次，亲眼看终值如何逼近 $P_0 e^{rt}$ 这个上界；拖动参数验证“利率越高、期限越长，连续与离散的差距越大”：

<CompoundInterestDemo />

用 NumPy 复算上表并检查月计息与连续复利的差距：

\`\`\`python
import numpy as np

p0, r, t = 10000.0, 0.08, 1.0
for m in [1, 4, 12, 365]:
    fv = p0 * (1 + r / m) ** (m * t)
    print(f"m={m:4d}: FV={fv:8.2f}, EAR={(1 + r/m)**m - 1:.4%}")
fv_cont = p0 * np.exp(r * t)
print(f"连续复利: FV={fv_cont:8.2f}, EAR={np.exp(r) - 1:.4%}")
\`\`\`

预期输出：m=12 时 FV≈10830.00，连续复利 FV≈10832.87。**常见错误**：把 $(1+r/m)^{mt}$ 写成 $(1+r)^{mt}$——忘了每期利率要除以 $m$；以及把 $e^r-1$ 当成 $r$（8.329% ≠ 8%）。

## 常见误区

1. **把 APR 当成真实收益**。信用卡“年利率 18% 按月计息”，真实成本 $EAR = (1+0.18/12)^{12} - 1 \\approx 19.56\\%$，比宣传数字高 1.5 个百分点以上。
2. **以为连续复利会“爆炸性增多”**。它只是离散复利的**上界**，短期低利率下与月计息几乎无差；但在高利率长期限（如 30 年、8%）下，差距是实实在在的真金白银（$e^{2.4}$ 比 $1.08^{30}$ 高约 10%）。验算：$e^{0.08 \\times 30} \\approx 11.02$，$1.08^{30} \\approx 10.06$。
3. **混淆简单收益率与对数收益率的下界**。简单收益率最小是 $-100\\%$（价格归零），对数收益率无下界；当 $|r| < 5\\%$ 时两者近似相等，危机级别的 $-30\\%$ 对数收益对应简单收益 $e^{-0.3}-1 \\approx -26\\%$，差异不可忽略。
4. **折现率随手选**。折现率是无风险利率加上风险补偿，选错贴现率，现值全盘皆错——这是估值的第一个自由度，第 3 章与《财务报表分析》课程会反复回到这一点。

## 知识关联

- **向前**：本课下一节的收益率分布检验（尖峰厚尾）直接作用在对数收益率序列上；
- **向后**：协整与配对交易（第 3 章）要求对**对数价格** $\\ln P_t$ 做检验，因为对数价格恰好把连续收益率的累加变成价格的可加结构；
- **全局**：Black-Scholes 期权定价（面试贴士）中无风险利率 $r$ 一律是连续复利口径；《金融数据获取与处理》课程计算复权价格时同样以对数收益率为工具。

## 本节总结

| 结论 | 公式 |
| --- | --- |
| 离散复利终值 | $FV = P_0(1+r/m)^{mt}$ |
| 实际年利率 | $EAR = (1+r/m)^m - 1$（连续口径 $e^r-1$） |
| 连续复利终值 / 现值 | $FV = P_0 e^{rt}$，$PV = FV e^{-rt}$ |
| 对数收益率（可加） | $r_t = \\ln(P_t/P_{t-1})$，$\\ln(P_T/P_0) = \\sum r_t$ |

必须记住的两件事：**EAR ≥ APR，等号仅在 $m=1$ 时成立**；**对数收益率可加、简单收益率可乘**。

## 参考资料

- MIT OpenCourseWare **18.S096 Topics in Mathematics with Applications in Finance**（Fall 2013），Lecture 1 "Introduction, Financial Terms and Concepts"：复利频次、EAR 与连续复利的标准讲法。ocw.mit.edu/courses/18-s096-topics-in-mathematics-with-applications-in-finance-fall-2013（2024 秋更新版课程号为 18.642）
- MIT OpenCourseWare **15.401 Finance Theory I**：现值与折现的正式框架。
- Ruey S. Tsay, *Analysis of Financial Time Series*（Wiley，3rd ed., 2010）：资产收益率与对数收益率的统计处理约定。


### 核心图解与交互演示

<Diagram type="compound" />
`,
        tips: [
          {
            kind: 'interview',
            text: '连续复利是期权定价（Black-Scholes-Merton 模型）与利率衍生品建模的标准假设，因为求导与积分具有无与伦比的解析便利性。',
          },
        ],
        demos: [
          {
            title: '离散复利向连续复利的收敛模拟',
            lang: 'python',
            code: `import numpy as np

p0 = 10000.0  # 本金 1 万元
r = 0.08      # 年利率 8%
t = 1.0       # 1 年

frequencies = {"年计息 (m=1)": 1, "季计息 (m=4)": 4, "月计息 (m=12)": 12, "日计息 (m=365)": 365}
for name, m in frequencies.items():
    fv = p0 * ((1 + r / m) ** (m * t))
    print(f"{name:15}: {fv:.4f} 元")

fv_cont = p0 * np.exp(r * t)
print(f"{'连续复利极限':15}: {fv_cont:.4f} 元")`,
          },
        ],
      },
      {
        id: 'quant-math-c1-l2',
        title: '金融资产收益率的「尖峰厚尾」与非正态性',
        content: `
## 学习目标

学完本节，你应该能够：
1. 计算并解释样本偏度与峰度（绝对/超额），读懂它们的符号与大小；
2. 手算 Jarque–Bera 统计量，说明它为什么渐近服从 $\\chi^2(2)$；
3. 阐述厚尾假设失效对 VaR、杠杆与期权定价的三条连锁后果，并说出至少两个历史案例。

## 前置知识

- **矩**的阶梯：均值是一阶原点矩，方差是二阶中心矩——本节把它们推广到三阶（偏度）与四阶（峰度）；
- 标准化变换 $z = (x - \\mu)/\\sigma$（上一节）；
- $\\chi^2$ 分布：$k$ 个独立标准正态变量的平方和服从 $\\chi^2(k)$。

## 问题背景：两家巨头的同一种死法

1998 年，长期资本管理公司（LTCM）——诺奖得主坐镇的顶级对冲基金——在俄罗斯违约引发的市场连锁反应中数月内损失约 90% 资产；其风险模型的默认假设里，类似幅度的市场冲击几乎不可能同时发生。2008 年金融危机中，基于高斯 Copula（正态相关结构）的 CDO 定价同样系统性低估了尾部联动。两次灾难的共同数学根源之一：**把厚尾世界装进了正态分布的框里**。Cont（2001）把"重尾、波动率聚集、杠杆效应"等列为资产收益的典型化事实（stylized facts）——它们不是异象，而是常态。

## 直觉理解：平时赚小钱，危机亏大钱

正态收益像"温和的钟形"：日常波动中等，极端日罕见。真实市场更像**卖保险收保费**：
- **尖峰（中段更高）**：大多数交易日波动极小、行情寡淡，比正态更"挤"在均值附近；
- **厚尾（两端更重）**：暴涨暴跌日出现的频率是正态模型的几十到上千倍；
- **负偏（左尾更长）**：巨亏比同幅度巨赚更常见——市场恐慌时流动性蒸发，跌幅有"加速度"（挤兑、强平、熔断），而上涨缺少对称的放大机制。

把日对数收益的直方图与同均值同方差的正态密度叠画：中间冒尖、肩膀内收、尾部翘起、左尾拖长——这就是"尖峰厚尾"的全貌。

## 核心概念：三阶矩与四阶矩

对随机变量 $X$（均值 $\\mu$，标准差 $\\sigma$）：

$$\\text{偏度 } S = E\\left[\\left(\\frac{X - \\mu}{\\sigma}\\right)^3\\right], \\qquad \\text{峰度 } K = E\\left[\\left(\\frac{X - \\mu}{\\sigma}\\right)^4\\right]$$

标准正态分布：$S = 0$，$K = 3$。**超额峰度**定义为 $K - 3$，以便"正态 = 0"：
- $S < 0$：左偏（长尾在亏损侧），"慢牛急跌"；
- $K - 3 > 0$：厚尾。经验上，股指日收益的超额峰度普遍在 3 以上（含 1987 时段甚至 20+）——尾部不是模型瑕疵，是数据的主旋律。

正态模型认为日跌幅超过 5 个标准差的事件平均**几千年**才一遇（双边 $P(|Z|>5) \\approx 5.7 \\times 10^{-7}$，252 交易日/年折算约 7000 年）；而真实市场每隔几年就会来一次。1987 年 10 月 19 日道指单日 −22%，按此前日常波动折算超过 15 个标准差——正态模型下这几乎是宇宙年龄级的小概率事件，但它就是发生了。

## 数学推导：JB 统计量为什么是 χ²(2)

在正态原假设下，样本偏度 $\\hat{S}$ 与超额峰度 $\\hat{K}-3$ 的渐近分布为：

$$\\hat{S} \\overset{a}{\\sim} N\\left(0, \\frac{6}{n}\\right), \\qquad \\hat{K} - 3 \\overset{a}{\\sim} N\\left(0, \\frac{24}{n}\\right)$$

且二者渐近独立（正态分布各阶矩的正交性）。标准化、平方、相加——两个独立标准正态的平方和正是 $\\chi^2(2)$：

$$JB = n\\left(\\frac{\\hat{S}^2}{6} + \\frac{(\\hat{K} - 3)^2}{24}\\right) = \\frac{n}{6}\\left(\\hat{S}^2 + \\frac{(\\hat{K}-3)^2}{4}\\right) \\sim \\chi^2(2)$$

两种写法完全等价（把 $n/6$ 提出来即可）。$\\chi^2(2)$ 的 5% 临界值为 **5.99**：$JB > 5.99$ 即拒绝正态。

## 完整案例：一年的日线体检

某股指年收益率样本 $n = 252$，算得 $\\hat{S} = -0.8$、$\\hat{K} = 5.2$：

$$JB = 252 \\times \\left(\\frac{0.64}{6} + \\frac{(5.2 - 3)^2}{24}\\right) = 252 \\times \\left(0.1067 + 0.2017\\right) = 252 \\times 0.3083 \\approx 77.7$$

$77.7 \\gg 5.99$——**断然拒绝正态**。解读：偏度项贡献 $0.64/6 = 0.107$，超额峰度项贡献 $4.84/24 = 0.202$，峰度项约为偏度项的 1.9 倍——典型的"厚尾主导、左偏辅助"。

## 代码实践

\`\`\`python
import math, random

def moments(r):
    n = len(r)
    mu = sum(r) / n
    m2 = sum((x - mu) ** 2 for x in r) / n
    m3 = sum((x - mu) ** 3 for x in r) / n
    m4 = sum((x - mu) ** 4 for x in r) / n
    return m3 / m2 ** 1.5, m4 / m2 ** 2   # (偏度, 绝对峰度)

def jarque_bera(r):
    n = len(r)
    s, k = moments(r)
    return n / 6 * (s * s + (k - 3) ** 2 / 4)

rng = random.Random(0)
normal = [rng.gauss(0.0005, 0.01) for _ in range(252)]   # 模拟正态日收益
s, k = moments(normal)
print(f"正态样本: S={s:.2f}, K={k:.2f}, JB={jarque_bera(normal):.1f}")
print("JB 5% 临界值 = 5.99（chi2(2)）")
\`\`\`

预期输出：正态样本的 $\\hat{S}$ 接近 0、$\\hat{K}$ 接近 3、JB 通常小于 5.99。把生成器换成厚尾数据（如自由度 3 的 t 分布采样）再跑，JB 会立即爆表。**常见错误**：矩的分母误用 $n-1$（矩估计用 $n$）；把超额峰度与绝对峰度混用，导致 JB 平白多出 3 个单位的系统偏差。

## 图示与交互

拖动下面的演示，直观对比正态与厚尾分布的尾部面积差异——注意尾部概率相差的数量级：

<FatTailDemo />

## 常见误区

1. **"峰度高是因为顶更尖"**。四阶矩由极端值主导：峰度衡量的是**尾部**权重，即使分布中段更平坦，只要尾部够重，峰度照样高。"尖峰"是伴生现象而非原因。
2. **"JB 拒绝正态 = 一定厚尾"**。JB 同时检验偏度与峰度，纯左偏（峰度正常）也会被拒绝。看拒绝原因要分解 JB 的两项贡献（如上例）。
3. **用正态 VaR 外推极端分位数**。99% VaR 之外的区域恰是正态失灵最严重的地方；实务改用历史模拟、EVT（极值理论）或 t 分布假设（见《投资组合与风险管理》课程）。
4. **把无条件厚尾当成条件厚尾**。相当一部分厚尾来自**波动率聚集**（GARCH 效应）：条件分布接近正态，但条件方差本身在变。这是"先建模波动、再谈分布"的动机。

## 知识关联

- **向前**：上一节的对数收益率正是本节的检验对象；下一节的假设检验框架（原假设、p 值）是 JB 的推理骨架；
- **向后**：《投资组合与风险管理》的 VaR/CVaR 与《机器学习与量化交易》的 t 分布创新全部建立在"拒绝正态"之上；
- **平行**：市场微观结构视角下，负偏的来源是恐慌时的流动性螺旋（挤兑、强平、做市商撤退）。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 偏度 $S$ / 峰度 $K$ | 三/四阶标准化中心矩；正态基准 $S=0, K=3$ |
| JB 统计量 | $\\frac{n}{6}(\\hat{S}^2 + (\\hat{K}-3)^2/4) \\sim \\chi^2(2)$，5% 临界值 5.99 |
| 典型化事实 | 重尾 + 波动聚集 + 负偏（Cont 2001） |
| 风控含义 | 正态假设系统性低估极端风险（LTCM 1998 / 2008 危机 / 1987 黑色星期一） |

## 参考资料

- Cont, R. (2001). "Empirical Properties of Asset Returns: Stylized Facts and Statistical Issues." *Quantitative Finance*, 1(2), 223–236 —— 资产收益典型化事实的系统清单。
- Jarque, C. M., & Bera, A. K. (1980). "Efficient Tests for Normality, Homoscedasticity and Serial Independence of Regression Residuals." *Economics Letters*, 6(3), 255–259 —— JB 检验原始论文。
- Ruey S. Tsay, *Analysis of Financial Time Series*（Wiley，3rd ed., 2010）：收益分布、高峰度与正态性检验的系统处理。


### 核心图解与交互演示

<Diagram type="fattail" />
`,
        tips: [
          {
            kind: 'pitfall',
            text: '长期资本管理公司（LTCM）1998年濒临破产的致命根源之一，就是模型基于正态分布假设，认为其持仓发生 10 个标准差波动的概率几乎为零，但现实中厚尾市场引发流动性挤兑彻底击穿了模型。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-math-c1-e1',
        relatedLessonId: 'quant-math-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '本金 100 万元，年利率 6%，按照连续复利计算，3 年后的终值最接近：',
        options: [
          { value: 'A', text: '118.00 万元' },
          { value: 'B', text: '119.10 万元' },
          { value: 'C', text: '119.72 万元' },
          { value: 'D', text: '125.00 万元' },
        ],
        answer: 'C',
        explanation: '连续复利终值 FV = P0 × e^(r×t) = 100 × e^(0.06 × 3) = 100 × e^(0.18) ≈ 100 × 1.197217 = 119.72 万元。',
        tags: ['复利计算', '金融数学'],
      },
      {
        id: 'quant-math-c1-e2',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'judge',
        difficulty: 2,
        question: '如果某股票日收益率序列的峰度（Kurtosis）计算结果为 6.2，说明该收益率序列具有典型的尖峰厚尾特征，极端收益发生的概率显著高于正态分布。',
        answer: true,
        explanation: '正确。标准正态分布的绝对峰度为 3。峰度为 6.2（超额峰度达 3.2），表明收益率分布具有更高的尖顶和更厚重的尾部，极端风险暴露显著。',
        tags: ['峰度', '分布检验'],
      },
      {
        id: 'quant-math-c1-e3',
        relatedLessonId: 'quant-math-c1-l1',
        type: 'fill',
        difficulty: 2,
        question: '若某股票一年后将确定性支付 100 万元分红，市场无风险连续复利年利率为 5%，则该笔分红当前的折现现值为 ___ 万元。（保留两位小数）',
        blanks: [['95.12', '95.12万元']],
        explanation: 'PV = FV × e^(-rt) = 100 × e^(-0.05 × 1) = 100 × 0.951229 ≈ 95.12 万元。',
        tags: ['连续折现', '现值计算'],
      },
      {
        id: 'quant-math-c1-e4',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calc_skew_kurt(returns)，输入一个浮点数列表（长度 >= 4），返回包含 (样本偏度, 样本峰度) 的元组。\n\n提示：\n偏度公式：(1/n) * sum(((x - mean)/std)**3)\n峰度公式：(1/n) * sum(((x - mean)/std)**4)\n其中 std 使用总体标准差 sqrt((1/n)*sum((x - mean)**2))。',
        starterCode: `import math

def calc_skew_kurt(returns):
    pass
`,
        expectedOutput: '元组 (skewness, kurtosis)',
        tests: `data = [1.0, 2.0, 3.0, 4.0, 5.0]
s, k = calc_skew_kurt(data)
assert abs(s - 0.0) < 1e-4
assert k > 0`,
        answer: `import math

def calc_skew_kurt(returns):
    n = len(returns)
    mean = sum(returns) / n
    variance = sum((x - mean) ** 2 for x in returns) / n
    std = math.sqrt(variance)
    skew = sum(((x - mean) / std) ** 3 for x in returns) / n
    kurt = sum(((x - mean) / std) ** 4 for x in returns) / n
    return (skew, kurt)

calc_skew_kurt([1.0, 2.0, 3.0, 4.0, 5.0])`,
        explanation: '计算中心化矩与标准差标准化后的 3 阶与 4 阶矩。',
        tags: ['统计矩计算', 'Python编程'],
      },
      {
        id: 'quant-math-c1-e5',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'single',
        difficulty: 2,
        question: 'Jarque-Bera (JB) 正态性检验在原假设（H0: 序列服从正态分布）成立时，统计量渐近服从什么分布？',
        options: [
          { value: 'A', text: '自由度为 1 的 t 分布' },
          { value: 'B', text: '自由度为 2 的卡方分布 χ²(2)' },
          { value: 'C', text: 'F(2, N) 分布' },
          { value: 'D', text: '标准正态分布 N(0, 1)' },
        ],
        answer: 'B',
        explanation: 'JB 统计量由标准化偏度平方与超额峰度平方构成，两个渐近独立标准正态平方和渐近服从自由度为 2 的卡方分布。',
        tags: ['JB检验', '概率分布'],
      },
      {
        id: 'quant-math-c1-e6',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'multiple',
        difficulty: 3,
        question: '在量化金融中，为了更好地刻画资产收益率的「厚尾」特征，研究人员常用下列哪些分布替代标准正态分布？（多选）',
        options: [
          { value: 'A', text: '学生 t 分布（Student’s t-distribution）' },
          { value: 'B', text: '极值分布（Generalized Extreme Value Distribution, GEV）' },
          { value: 'C', text: '偏斜 t 分布（Skewed Student’s t-distribution）' },
          { value: 'D', text: '标准均匀分布 U(0, 1)' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '学生 t 分布具有厚尾参数（自由度越小尾部越厚），GEV 专用于极端黑天鹅建模，偏斜 t 分布同时兼顾负偏度与厚尾。均匀分布无厚尾特征。',
        tags: ['厚尾分布', '极值理论'],
      },
      {
        id: 'quant-math-c1-e7',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'fill',
        difficulty: 2,
        question: '标准正态分布的绝对峰度值为 ___，超额峰度（Excess Kurtosis）值为 ___。',
        blanks: [
          ['3', '3.0'],
          ['0', '0.0'],
        ],
        explanation: '标准正态分布的四阶中心标准化矩绝对峰度为 3，超额峰度定义为峰度减去 3，故为 0。',
        tags: ['峰度概念', '统计基础'],
      },
      {
        id: 'quant-math-c1-e8',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 jarque_bera_stat(returns)，输入收益率列表（长度 >= 4），返回 Jarque-Bera 统计量数值。\n\n公式：JB = (N/6) * (S^2 + ((K - 3)^2) / 4)，其中 S 为偏度，K 为绝对峰度。',
        starterCode: `import math

def jarque_bera_stat(returns):
    pass
`,
        expectedOutput: 'JB 统计量浮点数',
        tests: `r = [0.01, -0.02, 0.03, -0.01, 0.005, -0.005, 0.02, -0.03]
jb = jarque_bera_stat(r)
assert jb >= 0.0`,
        answer: `import math

def jarque_bera_stat(returns):
    n = len(returns)
    mean = sum(returns) / n
    var = sum((x - mean) ** 2 for x in returns) / n
    std = math.sqrt(var)
    s = sum(((x - mean) / std) ** 3 for x in returns) / n
    k = sum(((x - mean) / std) ** 4 for x in returns) / n
    return (n / 6.0) * (s ** 2 + ((k - 3.0) ** 2) / 4.0)

jarque_bera_stat([0.01, -0.02, 0.03, -0.01, 0.005, -0.005, 0.02, -0.03])`,
        explanation: '结合样本偏度与超额峰度计算 JB 统计量。',
        tags: ['JB统计量', 'Python编程'],
      },
      {
        id: 'quant-math-c1-e9',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'judge',
        difficulty: 1,
        question: '资产收益率的「负偏度（Negative Skewness）」意味着该资产在历史上出现大幅暴跌的概率显著高于同等幅度大幅暴涨的概率。',
        answer: true,
        explanation: '正确。负偏度分布长尾朝左，表现为日常微幅慢牛上涨而极端时刻急跌暴跌（左侧极值）。',
        tags: ['偏度', '风险特征'],
      },
      {
        id: 'quant-math-c1-e10',
        relatedLessonId: 'quant-math-c1-l2',
        type: 'open',
        difficulty: 4,
        question: '【数学推导与论述】\n若资产连续复利收益率服从正态分布 r ~ N(μ, σ²)，试利用对数正态分布性质推导其对应的单期简单收益率 R = exp(r) - 1 的期望值 E(R)，并解释为什么量化研究中必须加入凸性调整项（Convexity Adjustment / 1/2 σ²）。',
        referenceAnswer: `1. 数学推导：
因为 r 服从正态分布 r ~ N(μ, σ²)，则价格比值 1 + R = exp(r) 服从对数正态分布。
根据对数正态分布期望公式或正态分布的矩母函数（Moment Generating Function）M_r(t) = E[exp(t*r)] = exp(t*μ + 1/2 * t² * σ²)，取 t = 1：
E[1 + R] = E[exp(r)] = exp(μ + 1/2 * σ²)
因此，简单收益率期望值为：
E[R] = exp(μ + 1/2 * σ²) - 1 ≈ μ + 1/2 * σ² （利用一阶泰勒近似）。

2. 凸性调整项（1/2 σ²）的经济学与风控含义：
由于 exp(x) 是严格凸函数（Convex Function），由 Jensen 不等式 E[exp(r)] > exp(E[r])。
波动率 σ 越高，由于复利非线性的几何效应，即使对数收益率均值 μ = 0，单期简单收益率的期望值仍然大于 0。在衍生品定价（如 Black-Scholes 模型中的漂移率调整）以及长期资产积累模拟中，必须加入该 1/2 σ² 凸性调整项，否则会系统性低估资产净值的真实增值期望。`,
        rubric: [
          { point: '正确利用对数正态分布期望公式或矩母函数推导出 E[R] = exp(μ + 1/2 σ²) - 1', score: 50 },
          { point: '利用 Jensen 不等式或凸性调整原理解释 1/2 σ² 项在量化金融中的作用', score: 50 },
        ],
        keywords: ['对数正态', '矩母函数', 'Jensen不等式', '凸性调整', '漂移项'],
        explanation: '利用矩母函数推导对数正态期望，并阐明 Jensen 不等式带来的凸性调整项意义。',
        tags: ['数学推导', '对数正态', '高级数理'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：统计推断、假设检验与相关性度量
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-math-c2',
    title: '统计推断、假设检验与相关性度量',
    goal: '掌握 p 值与两类错误、t 检验与 F 检验、皮尔逊/斯皮尔曼/肯德尔相关系数，警惕伪相关与多重测试陷阱。',
    lessons: [
      {
        id: 'quant-math-c2-l1',
        title: '假设检验、显著性与两类错误',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出两类错误的定义与概率符号，解释 α 与 β 的跷跷板关系；
2. 用一句话说清 p 值是什么、不是什么（能识破三种经典误读）；
3. 用 $t \\approx SR \\times \\sqrt{T}$ 手算"检验一个夏普比率需要多少年数据"；
4. 区分统计显著与经济显著，并解释多重检验为何让 p < 0.05 在因子挖掘中失效。

## 前置知识

- 本课上一章的均值、标准差与 Z-Score 标准化；
- 上一节 JB 检验已经用过"原假设 + 拒绝域"的骨架，本节把这套逻辑正式化；
- 不需要先学过正式的数理统计，本节从直觉讲起。

## 问题背景：量化研究的第一道安检门

任何一个策略、任何一个因子在上实盘前，都必须回答同一个问题：**"这业绩是真本事还是运气？"** 假设检验就是把这句模糊的质疑变成可计算的数学问题：先假设"纯粹是运气"（原假设），再计算"如果是运气，看到这么好的业绩概率有多小"。概率够小，我们就拒绝运气解释。整个量化研究的有效性门槛，都压在这套逻辑上。

## 直觉理解：法庭审判

刑事审判的制度设计与假设检验惊人地同构：
- **无罪推定 = 原假设 $H_0$**（被告无罪 / 策略无效）；
- **定罪证据标准 = 显著性水平 $\\alpha$**："排除合理怀疑"大约对应很小的 α；
- **冤枉好人 = 第一类错误**（$H_0$ 为真却拒绝）——法律宁可容忍漏判，也要压制冤案，相当于把 α 压得很小；
- **放走真凶 = 第二类错误**（$H_0$ 为假却没拒绝）。

关键洞察：**在证据量（样本量）固定时，冤案率与放凶率只能此消彼长**——想同时降低两者，唯一的办法是收集更多证据（更长的数据）。

## 核心概念：两类错误与功效

| 错误类型 | 含义 | 概率符号 | 量化中的后果 |
| --- | --- | --- | --- |
| **第一类错误** | $H_0$ 为真但拒绝了（假阳性） | $\\alpha$ | 上线了无效策略，实盘亏钱 |
| **第二类错误** | $H_0$ 为假但未拒绝（假阴性） | $\\beta$ | 错过了有效策略，机会成本 |

**统计功效 Power $= 1 - \\beta$**：策略真有效时被正确发现的概率。

量化例子：$H_0$：策略真实收益 = 0；$H_1$：真实收益 > 0。设 $\\alpha = 5\\%$（冤案率）、$\\beta = 20\\%$（漏判率，功效 80%——实证研究的常用配置）。

**为什么量化特别容易犯第一类错误**：测试 100 个因子，即使全部无效，在 $\\alpha = 5\\%$ 下平均仍有 5 个"显著"——这就是多重检验问题（Harvey, Liu & Zhu 2016 的核心论点，详见本节参考）。

## p 值的正确理解

**p 值**：在 $H_0$ 为真的前提下，观察到"至少这么极端"的结果的概率——它是 $P(\\text{数据} \\mid H_0)$，**不是** $P(H_0 \\mid \\text{数据})$。

| ❌ 错误理解 | ✅ 正确理解 |
| --- | --- |
| "p=0.03 说明 H₁ 有 97% 概率为真" | "如果 H₀ 为真，只有 3% 概率看到这么极端的结果" |
| "p<0.05 说明效应很大" | "只说明不太可能是偶然，不说明效应大小" |
| "p>0.05 说明 H₀ 为真" | "证据不足，不能拒绝——不等于证明了无效" |

条件概率的方向是统计学中被误读最多的地方：p 值是"给定无效应时数据的概率"，而人们想要的"给定数据时无效应的概率"需要贝叶斯先验才能算（《概率统计》课程贝叶斯一节）。

## 完整案例：手算"需要几年数据才能证明策略有效"

对年化夏普比率为 $SR$ 的策略，其 t 统计量近似为：

$$t \\approx SR \\times \\sqrt{T} \\quad (T \\text{ 为年数}) \\qquad \\Rightarrow \\qquad T \\approx \\left(\\frac{t}{SR}\\right)^2$$

要单侧 5% 显著（$t \\approx 1.64$），留些余量取 $t = 2$：

| 策略夏普 | 手算 | 需要样本 |
| --- | --- | --- |
| SR = 0.5 | $(2/0.5)^2 = 16$ | **16 年** |
| SR = 1.0 | $(2/1)^2 = 4$ | **4 年** |
| SR = 2.0 | $(2/2)^2 = 1$ | **1 年** |

这解释了两条行业常识的数学根源：①"策略至少要 3 年实盘"不是玄学，是 SR≈1 时统计功效的要求；②**回测期只有几个月的高夏普策略，t 值根本不可能达标**——短期内超高的 SR 反而更像过拟合（Bailey & López de Prado 2014 的 Deflated Sharpe Ratio 即据此思想）。

## 统计显著 vs 经济显著

**这是量化中最重要的一课**：

| 概念 | 含义 | 判断标准 |
| --- | --- | --- |
| **统计显著** | 不太可能是偶然 | p < 0.05 |
| **经济显著** | 扣费后还能赚钱 | 扣除成本后夏普仍 > 0（理想 > 1） |

数值例子：某高频策略日均收益 0.01%，t = 3.5（p < 0.001）——统计上极显著。但单边手续费 0.02% + 滑点 0.01%，换手一次成本 0.03%，是日均毛收益的 3 倍——**扣费后是亏钱的**。样本量越大，越微小的效应也会"显著"；显著性回答的是"有没有"，赚钱回答的是"值不值"。

## 常见误区

1. **p 值当后验概率用**（见上表第一行）——最普遍、也最致命。
2. **"不显著 = 无效"**。功效不足时（小样本、低 SR），真效应也检不出。"未能拒绝"是悬置判断，不是无罪判决。
3. **多重检验不校正**。跑 1000 个因子变体，纯噪声也会贡献约 50 个 t > 2——Bonferroni（压低单检验阈值）或 BH-FDR（控制错误发现率）是必备动作（对应练习 c2-e4 与 c2-e10）。
4. **把统计显著直接当成上线依据**。上线门槛 = 统计显著 ∧ 经济显著 ∧ 样本外验证通过，三者缺一不可。

## 知识关联

- **向前**：上一章的分布与矩为 t 统计量提供分布基础；本章下一节把检验思想用于三个相关系数（IC 显著性）；
- **向后**：第 3 章的 ADF、协整检验都是假设检验的实例（各自的 $H_0$ 方向不同）；《策略回测》课程的 Deflated Sharpe Ratio 是本节思想在绩效评估中的工业化版本；
- **平行**：《因果推断》课程的安慰剂检验、置换检验是同一逻辑的因果版。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 两类错误 | α：冤枉无效策略（第一类）；β：放过有效策略（第二类） |
| 功效 | $1-\\beta$；固定样本量下 α 与 β 此消彼长 |
| p 值 | $P(\\text{数据至少这么极端} \\mid H_0)$，不是 $P(H_0 \\mid \\text{数据})$ |
| 样本量公式 | $t \\approx SR\\sqrt{T}$：SR=1 需约 4 年，SR=0.5 需约 16 年 |
| 上线三条件 | 统计显著 ∧ 经济显著 ∧ 样本外验证 |

## 参考资料

> **来源类型：学术来源**
> - Harvey, C. R., Liu, Y., & Zhu, H. (2016). "...and the Cross-Section of Expected Returns." *Review of Financial Studies*, 29(1), 5–68 —— 数百个"显著"因子中的多重检验假阳性分析。
> - Bailey, D. H., & López de Prado, M. (2014). "The Deflated Sharpe Ratio." *Journal of Portfolio Management*, 40(5), 94–107。
>
> **来源类型：参考资料**
> - Casella, G., & Berger, R. L., *Statistical Inference*（Duxbury, 2nd ed., 2001）：Neyman–Pearson 框架与功效理论的教材标准。
>
> **来源类型：原创**
> - 法庭类比、手算案例与习题改编。
`,
        tips: [
          {
            kind: 'interview',
            text: '为什么在金融数据挖掘中 p < 0.05 往往不够用？因为如果研究员测试了 1000 个随机因子，在 α = 0.05 下纯凭运气就会产生 50 个“伪显著”因子！必须采用 Bonferroni 校正或 FDR 控制多重测试膨胀。',
          },
        ],
      },
      {
        id: 'quant-math-c2-l2',
        title: '三类相关系数：Pearson, Spearman 与 Kendall',
        content: `
## 学习目标

学完本节，你应该能够：
1. 手算皮尔逊（Pearson）相关系数，并说出它的两个软肋（非线性、离群值）；
2. 说明斯皮尔曼（Spearman）秩相关“先排序再算”为什么天然抗离群值；
3. 用一致对/不一致对手算肯德尔 τ，并解释它与 Spearman 数值差异的含义；
4. 在因子 IC 分析、相关性体检等量化场景中做出正确的选型。

## 前置知识

- 均值、方差、协方差的计算（本课第 1 章与《概率统计》课程前几章）；
- “参数 vs 非参数”的直观区别：参数方法依赖分布假设（如正态），非参数方法只依赖数据的**秩序（rank）**而非数值本身。

## 问题背景：为什么量化研究离不开“相关”却不敢轻信它？

因子选股的核心问题是：**因子值与下期收益之间有没有稳定的关联？** 度量关联的第一反应就是相关系数。但金融数据有三个恶劣特性——分布厚尾（上一节刚讲）、离群值满天飞、大量关系是单调而非线性的——恰好逐条击中皮尔逊相关系数的软肋。于是实践中必须备齐三把尺子，按场景切换。

## 核心概念：三把尺子的定义

**1. 皮尔逊相关系数（Pearson r）**——线性关联度：

$$r = \\frac{\\sum_{i=1}^{n}(x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum (x_i - \\bar{x})^2} \\sqrt{\\sum (y_i - \\bar{y})^2}} = \\frac{\\text{cov}(x, y)}{\\sigma_x \\sigma_y}$$

取值 $[-1, 1]$：$\\pm 1$ 当且仅当 $y$ 是 $x$ 的**精确线性函数**。分子是协方差，除以两个标准差把它“无量纲化”——这让它跨越量纲可比（市盈率与收益率也能算），但也埋下祸根：分子分母都对极端值敏感。

**2. 斯皮尔曼秩相关（Spearman ρs）**——单调关联度：把每个变量的数值替换成其**排序位次** $R(x_i), R(y_i)$，再对位次计算皮尔逊相关：

$$\\rho_s = \\frac{\\text{cov}(R(x), R(y))}{\\sigma_{R(x)} \\sigma_{R(y)}}$$

因为排序后任何“极端大”的值只是“第 1 名”，数值上的爆炸增长不再有特权。$\\rho_s = 1$ 当且仅当两变量**严格单调递增**相关（线性与否无所谓）。

**3. 肯德尔 τ（Kendall's Tau）**——一致对比例：任取两个样本点 $(x_i, y_i)$ 与 $(x_j, y_j)$，若 $x_i < x_j$ 且 $y_i < y_j$（或两个都反向），称为**一致对（concordant）**；一升一降称为**不一致对（discordant）**：

$$\\tau = \\frac{C - D}{\\binom{n}{2}}$$

其中 $C$、$D$ 是一致/不一致对的数量，分母是全部点对数 $n(n-1)/2$。τ 回答的是一个非常朴素的问题：“随便挑两只股票，因子值高的那只收益也高的概率，比反过来的概率高出多少？”

## 原理详解：为什么三把尺子会给出三个不同答案？

用一个 $y = x^3$ 的例子（$x = 1..5$，$y = 1, 8, 27, 64, 125$）：

- Spearman：$y$ 随 $x$ 严格递增，位次完全同步，$\\rho_s = 1.0$；
- Pearson：手算协方差项 $\\sum (x-\\bar{x})(y-\\bar{y}) = 88+37+0+19+160 = 304$，$\\sum(x-\\bar{x})^2 = 10$，$\\sum(y-\\bar{y})^2 = 1936+1369+324+361+6400 = 10390$，得 $r = 304/\\sqrt{10 \\times 10390} \\approx 0.94$。

**关系是完美的，皮尔逊却只给了 0.94**——它度量的是“直线贴合度”，曲线关系天然吃亏。

再看离群值：把 $y = (1,2,3,4,5)$ 改成 $(1,2,3,4,50)$，只动最后一个点：
- Pearson 从 1.0 暴跌到约 0.74（一个点扭曲了均值、标准差与协方差全部三样）；
- Spearman 依然是 1.0（位次 1,2,3,4,5 完全没变）。

这正是金融数据需要秩相关的原因：一只当天暴涨 15% 的股票在皮尔逊眼里的“话语权”是在秩相关眼里的数倍。

**Spearman 与 τ 的分工**：两者都基于秩序、都抗离群值，但 τ 基于所有点对的一致性判断（更稳健、解释更直白），Spearman 本质仍是位次上的皮尔逊（对位次差距的大小更敏感）。同向非严格单调的数据上 τ 的绝对值通常略小于 $\\rho_s$，这是正常现象而非矛盾。

## 完整案例：一份小样本全流程

五天的因子值 $x = (1, 2, 3, 4, 5)$ 与次日超额收益 $y = (2, 1, 4, 3, 5)$（单位随意，只看秩序）。

**第一步：算 τ。** 枚举全部 $\\binom{5}{2} = 10$ 个点对（按 $x$ 从小到大，只看 $y$ 的升降）：$(2,1)$ 不一致、$(2,4)(2,3)(2,5)(1,4)(1,3)(1,5)(4,5)(3,5)$ 一致 8 对、$(4,3)$ 不一致。$C = 8, D = 2$：

$$\\tau = \\frac{8 - 2}{10} = 0.6$$

**第二步：算 Spearman。** $y$ 的位次 $(2,1,4,3,5)$ 与 $x$ 位次 $(1,2,3,4,5)$ 之差 $d = (-1, 1, -1, 1, 0)$，$\\sum d^2 = 4$：

$$\\rho_s = 1 - \\frac{6\\sum d_i^2}{n(n^2-1)} = 1 - \\frac{24}{120} = 0.8$$

**解读**：秩相关 0.8 > τ 0.6，说明“大致同向但局部乱序”——如果这是因子检验，结论是“有弱单调预测力，但噪声不小”，两种秩方法从不同角度逼近同一判断。

## 代码实践

\`\`\`python
import math

def pearson(x, y):
    n, mx, my = len(x), sum(x)/len(x), sum(y)/len(y)
    cov = sum((a-mx)*(b-my) for a, b in zip(x, y))
    vx  = sum((a-mx)**2 for a in x)
    vy  = sum((b-my)**2 for b in y)
    return cov / math.sqrt(vx * vy)

def ranks(v):
    sorted_v = sorted(v)
    return [sorted_v.index(a) + 1 for a in v]   # 小样本用 1 起始位次即可

def spearman(x, y):
    return pearson(ranks(x), ranks(y))

def kendall_tau(x, y):
    pairs = list(zip(x, y))
    n, C, D = len(pairs), 0, 0
    for i in range(n):
        for j in range(i+1, n):
            dx = pairs[j][0] - pairs[i][0]
            dy = pairs[j][1] - pairs[i][1]
            if dx * dy > 0:   C += 1
            elif dx * dy < 0: D += 1
    return (C - D) / (n*(n-1)/2)

x = [1, 2, 3, 4, 5]
print("线性   y=2x   :", round(pearson(x, [2*a for a in x]), 3))
print("非线性 y=x^3  :", round(pearson(x, [a**3 for a in x]), 3),
      round(spearman(x, [a**3 for a in x]), 3))
print("离群值 y=(1,2,3,4,50):", round(pearson(x, [1,2,3,4,50]), 3),
      round(spearman(x, [1,2,3,4,50]), 3))
print("局部乱序:", round(kendall_tau(x, [2,1,4,3,5]), 3),
      round(spearman(x, [2,1,4,3,5]), 3))
\`\`\`

预期输出：$y=2x$ 时三者都为 1.0；$y=x^3$ 时 Pearson≈0.943、Spearman=1.0；含离群值时 Pearson≈0.744、Spearman=1.0；局部乱序时 τ=0.6、$\\rho_s$=0.8——与手算完全一致。**常见错误**：\`sorted_v.index(a)\` 在有并列值时会取到第一个匹配位次（并列应取平均位次），生产代码请用 \`scipy.stats.rankdata\`；\`scipy.stats.spearmanr\` 与 \`scipy.stats.kendalltau\` 是工程实现的直接来源。

## 图示与交互

拖动下面的演示，观察同一个“底层关系”在加入离群点、或从线性弯成曲线时，三把尺子各自的读数变化：

<CorrelationDemo />

## 常见误区

1. **相关 ≠ 因果**。冰淇淋销量与溺水人数高度相关，共同原因是气温。因子与收益相关只是“选股有效的必要条件”，因果解释需要经济学逻辑（《因果推断》课程整门课都在讲怎么跨过这一步）。
2. **两个趋势项的相关系数几乎必然虚高（伪相关）**。两条都持续上涨的价格序列，Pearson 可以到 0.99，但价差可能越走越宽。对非平稳的价格水平算相关是无意义的，正确做法是对收益率（平稳序列）算相关，或直接做第 3 章的协整检验。
3. **看见 Spearman 高就以为关系强**。秩相关只保证“同向”，不保证幅度。因子值前 10% 与后 10% 的收益差（多空价差）才是赚钱能力的度量，IC 只是粗筛。
4. **忽略并列值（ties）**。大量股票因子值相同（如行业哑变量）时，τ-b 等并列修正版本才是正确选择，标准 τ 会低估。

## 知识关联

- **向前**：上一节的假设检验给出“IC 是否显著非零”的 t 检验框架（IC 的标准误约为 $1/\\sqrt{N}$，N 为截面股票数）；
- **向后**：第 3 章 ADF 检验与协整将“相关性”升级为“均衡关系”，是配对交易的理论地基；
- **平行**：《量化策略与因子研究》课程的 RankIC 与分层回测，就是本节 Spearman 思想在生产中的放大版。

## 本节总结

| 尺子 | 度量什么 | 软肋 | 量化首选场景 |
| --- | --- | --- | --- |
| Pearson | 线性关联 | 非线性、离群值、非平稳 | 干净收益率之间的线性关系 |
| Spearman | 单调关联（基于位次） | 只看方向不看幅度 | 因子 RankIC、含离群值数据 |
| Kendall τ | 点对一致性概率 | 计算量 $O(n^2)$、并列敏感 | 小样本稳健检验、一致性评估 |

一句话记忆：**皮尔逊看直线，斯皮尔曼看方向，肯德尔数对子。**

## 参考资料

- Spearman, C. (1904). "The Proof and Measurement of Association between Two Things." *American Journal of Psychology*, 15(1), 72–101 —— 秩相关的原始论文。
- Kendall, M. G. (1938). "A New Measure of Rank Correlation." *Biometrika*, 30(1/2), 81–93 —— τ 的原始定义。
- Grinold, R. C., & Kahn, R. N., *Active Portfolio Management: A Quantitative Approach for Producing Superior Returns and Controlling Risk*（McGraw-Hill, 2nd ed., 2000）：信息系数（IC）作为主动管理核心变量的完整理论。
- SciPy 官方文档 \`scipy.stats.spearmanr\` / \`scipy.stats.kendalltau\`：工程实现与并列值处理。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '相关不等于因果！两个同时具有时间趋势的不平稳变量，其相关系数可以高达 0.99，但这纯粹是「伪相关（Spurious Correlation）」。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-math-c2-e1',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '在量化策略因子的假设检验中，如果原假设 H0 为「该因子未来预期超额收益等于 0」，研究员将本无超额收益的假因子错误判定为有效因子并投入实盘，犯了：',
        options: [
          { value: 'A', text: '第一类错误（Type I Error，假阳性）' },
          { value: 'B', text: '第二类错误（Type II Error，假阴性）' },
          { value: 'C', text: '前视偏差' },
          { value: 'D', text: '幸存者偏差' },
        ],
        answer: 'A',
        explanation: '第一类错误（弃真 / 假阳性）指原假设为真却被错误拒绝。在投资中表现为把无收益的噪声误判为有效 Alpha。',
        tags: ['假设检验', '两类错误'],
      },
      {
        id: 'quant-math-c2-e2',
        relatedLessonId: 'quant-math-c2-l2',
        type: 'judge',
        difficulty: 1,
        question: '斯皮尔曼秩相关系数（Spearman Rank Correlation）相比皮尔逊相关系数（Pearson Correlation），对数据中的极端离群值具有更高的鲁棒性。',
        answer: true,
        explanation: '正确。Spearman 基于数值的排序位次而非绝对数值，因此极端离群值无法扭曲排序差值，在金融因子评价中更加稳健。',
        tags: ['相关系数', '统计基础'],
      },
      {
        id: 'quant-math-c2-e3',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'multiple',
        difficulty: 2,
        question: '关于 p 值（p-value）在统计推断中的含义，下列描述正确的有：（多选）',
        options: [
          { value: 'A', text: 'p 值是在原假设为真的前提下，观察到当前样本统计量或更极端统计量的概率' },
          { value: 'B', text: 'p 值越小，表明在原假设下发生当前结果的概率越低，越有理由拒绝原假设' },
          { value: 'C', text: 'p = 0.03 意味着原假设有 97% 的概率是错误的' },
          { value: 'D', text: '多重假设检验（如测试上千个因子）会导致实际假阳性率远高于单次设定的 p 阈值' },
        ],
        answer: ['A', 'B', 'D'],
        explanation: 'C 选项是经典的统计学误解：p 值是在原假设为真时的数据条件概率 P(Data|H0)，绝不是原假设本身的后验概率 P(H0|Data)。A、B、D 均正确。',
        tags: ['p值含义', '假设检验'],
      },
      {
        id: 'quant-math-c2-e4',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'fill',
        difficulty: 2,
        question: '在多重假设检验中，若研究人员同时测试了 100 个互不相关的因子，希望将整体族错误率（FWER）控制在 0.05 以内，按照 Bonferroni 校正，每个单个因子必须满足的临界 p 值应为 ___。',
        blanks: [['0.0005', '0.00050']],
        explanation: 'Bonferroni 校正临界值 alpha_adjusted = alpha / M = 0.05 / 100 = 0.0005。',
        tags: ['多重测试', 'Bonferroni校正'],
      },
      {
        id: 'quant-math-c2-e5',
        relatedLessonId: 'quant-math-c2-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 pearson_correlation(x, y)，计算两个等长数值列表之间的皮尔逊相关系数。\n\n公式：cov(x, y) / (std(x) * std(y))。保证标准差均大于零。',
        starterCode: `import math

def pearson_correlation(x, y):
    pass
`,
        expectedOutput: '皮尔逊相关系数浮点数',
        tests: `assert abs(pearson_correlation([1, 2, 3], [2, 4, 6]) - 1.0) < 1e-5
assert abs(pearson_correlation([1, 2, 3], [3, 2, 1]) - (-1.0)) < 1e-5`,
        answer: `import math

def pearson_correlation(x, y):
    n = len(x)
    mx = sum(x) / n
    my = sum(y) / n
    cov = sum((xi - mx) * (yi - my) for xi, yi in zip(x, y))
    vx = sum((xi - mx) ** 2 for xi in x)
    vy = sum((yi - my) ** 2 for yi in y)
    return cov / math.sqrt(vx * vy)

pearson_correlation([1, 2, 3], [2, 4, 6])`,
        explanation: '标准离差积和除以各自离差平方和的几何均值。',
        tags: ['Pearson', 'Python编程'],
      },
      {
        id: 'quant-math-c2-e6',
        relatedLessonId: 'quant-math-c2-l2',
        type: 'single',
        difficulty: 2,
        question: '两变量 X 与 Y 的关系为 Y = X³，X 在区间 [-10, 10] 上均匀分布。X 与 Y 的皮尔逊相关系数与斯皮尔曼相关系数最可能的情况是：',
        options: [
          { value: 'A', text: '两者均为 1.0' },
          { value: 'B', text: '斯皮尔曼相关系数为 1.0，而皮尔逊相关系数小于 1.0' },
          { value: 'C', text: '两者均为 0.0' },
          { value: 'D', text: '皮尔逊相关系数为 1.0，斯皮尔曼为 0.0' },
        ],
        answer: 'B',
        explanation: 'Y = X³ 是严格单调递增关系，因此排名位次完全一致，Spearman 秩相关系数严格等于 1.0；但因为是非线性关系，Pearson 线性相关系数严格小于 1.0。',
        tags: ['相关系数对比', '单调性'],
      },
      {
        id: 'quant-math-c2-e7',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 t_statistic_one_sample(samples, mu0=0.0)，计算单样本均值的 t 统计量。\n\nt = (mean(samples) - mu0) / (std_sample / sqrt(n))，其中 std_sample 为无偏样本标准差 sqrt(sum((x-mean)**2)/(n-1))。保证 n >= 2。',
        starterCode: `import math

def t_statistic_one_sample(samples, mu0=0.0):
    pass
`,
        expectedOutput: 't 统计量浮点数',
        tests: `assert abs(t_statistic_one_sample([1.0, 1.0, 1.0], 1.0) - 0.0) < 1e-5
res = t_statistic_one_sample([2.0, 4.0], 0.0) # mean=3, std=sqrt(2), t=3/(sqrt(2)/sqrt(2))=3.0
assert abs(res - 3.0) < 1e-4`,
        answer: `import math

def t_statistic_one_sample(samples, mu0=0.0):
    n = len(samples)
    mean = sum(samples) / n
    unbiased_var = sum((x - mean) ** 2 for x in samples) / (n - 1)
    se = math.sqrt(unbiased_var / n)
    if se == 0:
        return 0.0
    return (mean - mu0) / se

t_statistic_one_sample([2.0, 4.0], 0.0)`,
        explanation: '利用样本均值、样本标准差与样本量计算标准误差 SE 并求出 t 统计量。',
        tags: ['t检验', '假设检验'],
      },
      {
        id: 'quant-math-c2-e8',
        relatedLessonId: 'quant-math-c2-l2',
        type: 'judge',
        difficulty: 2,
        question: '如果在两个不平稳的价格序列之间做线性回归，高 R²（决定系数）足以证明两个资产之间存在长期稳定的套利均衡关系。',
        answer: false,
        explanation: '错误。不平稳序列回归极易产生「伪回归（Spurious Regression）」，R² 虚高但残差非平稳，无法用于统计套利。必须进行严格的协整（Cointegration）检验。',
        tags: ['伪回归', '时序检验'],
      },
      {
        id: 'quant-math-c2-e9',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'multiple',
        difficulty: 3,
        question: '在量化策略研发中，防范数据挖掘（Data Snooping）导致假阳性因子的有效方法包括：（多选）',
        options: [
          { value: 'A', text: '先确立经济学或行为金融学直觉，不盲目跑全排列数据穷举' },
          { value: 'B', text: '提高显著性阈值（如采用 Harvey-Liu-Bickel 建议的 t > 3.0 准则）' },
          { value: 'C', text: '在跨市场（如美股、A股、港股）和跨资产类别中检验因子的普遍有效性' },
          { value: 'D', text: '只在回测效果最完美的那个年份单独跑测试' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A、B、C 均为学术界与工业界认可的防范数据窥探的科学方法。D 属于严重挑选子样本的舞弊行为。',
        tags: ['数据窥探', '多重检验防范'],
      },
      {
        id: 'quant-math-c2-e10',
        relatedLessonId: 'quant-math-c2-l1',
        type: 'open',
        difficulty: 3,
        question: '【实战方法论论述】\nHarvey, Liu & Zhu (2016) 在《...and the Cross-Section of Expected Returns》中指出，过去金融学文献中发现的 300 多个所谓 Alpha 异象因子，绝大多数都是由于多重测试未校正导致的假阳性（False Discoveries）。\n\n试阐述为什么传统的临界值 t > 2.0（对应单次测试 p < 0.05）在现代多因子挖掘中完全失效，并说明现代量化团队应如何利用 FDR（错误发现率）控制多重测试膨胀。',
        referenceAnswer: `1. 传统 t > 2.0 失效的数理原因：
传统 t > 2.0（p < 0.05）假设研究员只做了一次独立检验。但在现代多因子挖掘中，研究人员凭借算力优势在同一份数据库上测试了成千上万个因子变体。假定测试了 1000 个纯随机噪声因子，纯凭偶然性就会有 1000 × 0.05 = 50 个因子的 t 统计量大于 2.0！如果继续以 t > 2.0 作为录用标准，筛选出的因子库将绝大部分充斥着虚假假阳性（Type I Error）。

2. FDR（False Discovery Rate）控制机制：
相比过于保守导致错失真实 Alpha 的 Bonferroni 校正，现代量化团队更推荐采用 Benjamini-Hochberg (BH) 的 FDR 控制法：
(1) 将测试的所有 M 个因子的 p 值按从小到大排序：p_(1) <= p_(2) <= ... <= p_(M)；
(2) 找到满足 p_(k) <= (k / M) * q* 的最大位次 k（q* 为目标错误发现率，如 0.10）；
(3) 将前 k 个因子判定为显著。
该方法保证在最终入选的因子池中，预期被误判的假因子比例被严格控制在 q* 以内，在控制假阳性风险与保留有效 Alpha 之间达成了最佳平衡。`,
        rubric: [
          { point: '清晰分析大规模测试下偶然假阳性累积导致传统 t > 2.0 失效的机理', score: 50 },
          { point: '准确陈述 Benjamini-Hochberg (BH) 算法或 FDR 排序校正流程及其优势', score: 50 },
        ],
        keywords: ['多重测试', '假阳性', 't统计量', 'FDR', 'Benjamini-Hochberg'],
        explanation: '阐明海量测试下假阳性膨胀机理，并详述 Benjamini-Hochberg FDR 校正算法与流程。',
        tags: ['多重测试', '学术前沿', 'FDR'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：时间序列分析：平稳性、ARIMA 与协整
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-math-c3',
    title: '时间序列分析：平稳性、ARIMA 与协整',
    goal: '理解弱平稳性定义、单位根检验（ADF）、自相关函数（ACF/PACF）及配对交易的数学基础——协整（Cointegration）。',
    lessons: [
      {
        id: 'quant-math-c3-l1',
        title: '平稳时间序列与单位根检验（ADF）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用“锚”的直觉解释平稳序列与非平稳序列的本质区别，并写出弱平稳的三个条件；
2. 证明随机游走的方差随时间发散，从而理解它为什么不是平稳的；
3. 读懂 ADF 检验的回归方程、原假设与“统计量 vs 临界值”的判定规则；
4. 说明“价格通常 I(1)、收益率通常 I(0)”，以及过度差分的代价。

## 前置知识

- 期望、方差、协方差（本课第 1 章）；
- 假设检验的基本逻辑：原假设、p 值、显著性水平（上一节）；
- 一元线性回归（OLS）的最小二乘估计思想——ADF 本质上是跑一个回归再看系数的 t 统计量。

## 问题背景：对非平稳数据做统计，等于在流沙上盖楼

1974 年，Granger 和 Newbold 做了一个恶作剧式的实验：让计算机生成**两组完全独立的随机游走序列**，互不相干，然后对它们做回归。按理说独立变量之间的回归应该毫无意义（$R^2 \\approx 0$），结果却反复得到很高的 $R^2$ 和“高度显著”的 t 统计量——**伪回归（spurious regression）**由此成名。这意味着：如果你直接拿两只股票的**价格**做回归、算相关、建模型，哪怕两者毫无经济联系，统计软件也会一脸严肃地告诉你“关系极其显著”。判别平稳性是所有时间序列分析的第一道安检门。

## 直觉理解：有没有“锚”的区别

- **平稳序列像一个拴着弹性绳散步的人**：不管走多远，弹性绳总把他拉回营地附近。他的位置有均值（营地）、有大致稳定的波动幅度、明天与今天的距离分布不取决于今天是第几天。
- **随机游走像一只断了线的风筝**：下一刻的位置 = 此刻位置 + 随机一阵风。没有锚，没有理由回来。今天离原点 100 米，一年后可能在 1000 米外——波动幅度随时间越走越大。

股价更像哪一个？长期看，股价没有“必须回归的均值”（否则指数无法长期上涨），而日收益率围绕 0 上下波动有明确的锚。**价格非平稳、收益率平稳**，这是量化数据处理的第一条经验法则。

## 核心概念：弱平稳的三条件

时间序列 $\\{X_t\\}$ 满足**弱平稳（weak stationarity，又称协方差平稳）**当且仅当对一切 $t$：

1. **均值常数**：$E(X_t) = \\mu$，与 $t$ 无关；
2. **方差有限且常数**：$\\mathrm{Var}(X_t) = \\sigma^2 < \\infty$；
3. **自协方差只依赖时间差**：$\\mathrm{Cov}(X_t, X_{t-k}) = \\gamma_k$，与绝对时刻 $t$ 无关。

第三条是精髓：统计性质“平移不变”——昨天的统计规律与明天的统计规律是同一套。所有经典时序模型（ARMA、GARCH）都建立在平稳性之上。（更强的“严平稳”要求整个联合分布平移不变，实务中弱平稳已够用。）

## 原理详解：随机游走为何必然违反条件 2

纯随机游走 $X_t = X_{t-1} + \\varepsilon_t$，其中 $\\varepsilon_t$ 独立同分布，$\\mathrm{Var}(\\varepsilon_t) = \\sigma^2$。递推展开：

$$X_t = X_0 + \\varepsilon_1 + \\varepsilon_2 + \\cdots + \\varepsilon_t$$

$$\\mathrm{Var}(X_t) = \\mathrm{Var}(\\varepsilon_1) + \\cdots + \\mathrm{Var}(\\varepsilon_t) = t\\sigma^2$$

方差随 $t$ **线性发散**——直接踩碎条件 2。更一般的 AR(1)：$X_t = \\phi X_{t-1} + \\varepsilon_t$，平稳当且仅当 $|\\phi| < 1$（特征根在单位圆外）；$\\phi = 1$ 就是随机游走，$\\phi$ 接近 1（如 0.98）的序列在几百期内“看起来很像”平稳，是肉眼鉴别最容易翻车的情形——这正是需要正式检验的原因。

## 单位根检验（ADF）：把“有没有锚”变成一个假设检验

对 AR(1) 两边减 $X_{t-1}$ 做等价改写（$\\gamma = \\phi - 1$）：

$$\\Delta X_t = \\alpha + \\beta t + \\gamma X_{t-1} + \\sum_{i=1}^{p} \\delta_i \\Delta X_{t-i} + \\varepsilon_t$$

- **原假设 $H_0: \\gamma = 0$**（存在单位根，序列非平稳）——注意方向：ADF 的原假设是“非平稳”，与多数检验“默认无效应”一致；
- **备择 $H_1: \\gamma < 0$**（$|\\phi| < 1$，序列平稳）；
- 滞后项 $\\Delta X_{t-i}$ 是 Said–Dickey 扩展（augmentation）的来源，作用是吸收残差的自相关，让 $\\varepsilon_t$ 接近白噪声；
- 判定：ADF 统计量（$\\hat{\\gamma}$ 的 t 统计量）**小于**（更负于）临界值才拒绝 $H_0$。例如带常数项、5% 显著性下临界值约为 $-2.86$，若统计量为 $-3.4$ 则判平稳，为 $-1.2$ 则不能拒绝非平稳。

**关键细节**：单位根成立时，t 统计量不再服从 t 分布也不服从正态，而是 Dickey–Fuller 推导的非标准分布——所以**不能**拿普通 t 分布表来判读，必须用 Dickey–Fuller 临界值（\`statsmodels.adfuller\` 已内置）。

## 完整案例：同一段代码，两种命运

用 $\\phi = 0.5$（平稳）与 $\\phi = 1.0$（随机游走）各生成 500 期序列（见下方演示），肉眼观察：
- $\\phi=0.5$：曲线频繁穿越均值线，波动带宽度稳定；
- $\\phi=1.0$：曲线长程漂移，出现明显的“趋势”假象——这些“趋势”没有任何预测意义，纯粹是噪声的累积。

对**对数价格**跑 ADF：随机游走的统计量通常落在 $-1$ 到 $-2$ 之间（不拒绝 $H_0$，非平稳）；对**差分后的对数收益率**再跑：统计量普遍深于 $-10$（强烈拒绝 $H_0$，平稳）。一差定乾坤：价格 $\\sim I(1)$，收益率 $\\sim I(0)$，记号 $I(d)$ 表示差分 $d$ 次后平稳。

## 代码实践

不调库、亲手实现 DF 检验回归（本页可运行），理解“ADF 就是一个特殊回归的 t 统计量”：

\`\`\`python
import numpy as np
rng = np.random.default_rng(42)

def df_t_stat(x):
    """对序列 x 拟合 dx = a + g*x[-1] + e，返回 g 的 t 统计量（简化 DF，无滞后增广）"""
    x_lag, dx = x[:-1], np.diff(x)
    X = np.column_stack([np.ones_like(x_lag), x_lag])
    a, g = np.linalg.lstsq(X, dx, rcond=None)[0]
    resid = dx - (a + g * x_lag)
    s2 = resid @ resid / (len(dx) - 2)
    se = np.sqrt(s2 / ((x_lag - x_lag.mean()) ** 2).sum())
    return g / se

n, phi = 500, None
for phi in (0.5, 1.0):                      # 平稳 AR(1) vs 随机游走
    e = rng.normal(0, 1, n)
    x = np.empty(n); x[0] = 0.0
    for t in range(1, n):
        x[t] = phi * x[t-1] + e[t]          # phi=1 即随机游走
    print(f"phi={phi}: DF t = {df_t_stat(x):6.2f}")

# DF 5% 临界值约 -2.86：phi=0.5 应远小于该值(判平稳)，phi=1.0 通常不拒绝(判非平稳)
\`\`\`

**常见错误**：对 ADF 原假设的方向搞反（它是“非平稳”为原假设）；拿 $-1.96$（正态 5%）当临界值——单位根下必须用 DF 临界值；检验前不做对数变换，导致方差随价格水平放大。

## 图示

两种过程的形态对比（可用上面的代码画出路径；正式报告中推荐同时画出序列 + 滚动均值 + 滚动方差三条线，非平稳序列的后两条肉眼可见地漂移）。

## 常见误区

1. **“p > 0.05 证明了非平稳”**。错。不能拒绝 $H_0$ ≠ 接受 $H_0$。ADF 在小样本、$\\phi$ 接近 1 时功效很低，标准做法是配合 KPSS 检验（原假设相反）交叉验证。
2. **过度差分**。把本来 I(0) 的序列再差分一次，会在谱上引入不必要的负自相关、放大噪声。差分次数应该由检验决定，不是“多差分更保险”。
3. **看见趋势就拟合趋势**。随机游走的“趋势”是随机漂移，用确定性趋势 $\\beta t$ 去拟合是错配模型；应先分辨“趋势平稳”与“差分平稳”（单位根检验的不同设定）。
4. **拿整个历史一锅检验**。结构断点（如上市公司基本面剧变）会让平稳序列局部“显得”非平稳。分段或滚动检验更稳健。

## 知识关联

- **向前**：上一节的伪相关（两个趋势项相关系数虚高）的病根正是非平稳性，本节是它的正式诊断工具；
- **向后**：下一节协整的关键设定——“各自 I(1) 的序列，其线性组合却 I(0)”——必须先用本节的 ADF 确认单整阶数；
- **平行**：《机器学习与量化交易》课程中“用未来数据差分”是数据泄漏的常见形态，差分窗口只能用截至当期的数据。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 弱平稳三条件 | 均值常数、方差有限常数、自协方差只依赖滞后阶数 |
| 随机游走 | $\\mathrm{Var}(X_t) = t\\sigma^2$ 发散；AR(1) 平稳 ⇔ $\\|\\phi\\| < 1$ |
| ADF 设定 | $H_0: \\gamma = 0$（单位根/非平稳）；统计量 < DF 临界值才拒绝 |
| 金融经验法则 | 对数价格 $I(1)$，对数收益率 $I(0)$；非平稳数据直接回归 = 伪回归 |

## 参考资料

- Dickey, D. A., & Fuller, W. A. (1979). "Distribution of the Estimators for Autoregressive Time Series with a Unit Root." *Journal of the American Statistical Association*, 74(366), 427–431 —— DF 分布与检验的原始论文（已核验：JSTOR stable/2286348）。
- Granger, C. W. J., & Newbold, P. (1974). "Spurious Regressions in Econometrics." *Journal of Econometrics*, 2(2), 111–120 —— 伪回归实验的出处。
- Ruey S. Tsay, *Analysis of Financial Time Series*（Wiley，3rd ed., 2010）：平稳性、单位根检验与金融序列单整阶数的系统处理。
- statsmodels 官方文档 \`adfuller\`：工程实现、回归设定（n/c/ct）与自动滞后选择。
`,
        tips: [
          {
            kind: 'interview',
            text: '经典量化面试题：「什么是白噪声（White Noise）？」零均值、同方差、任意不同期协方差为零的随机序列。量化模型残差必须检验为白噪声，才说明模型已充分提取信号。',
          },
        ],
        demos: [
          {
            title: '亲手实现 DF 检验统计量：平稳 vs 随机游走',
            lang: 'python',
            code: `import numpy as np
rng = np.random.default_rng(42)

def df_t_stat(x):
    # 对序列拟合 dx = a + g*x[-1] + e，返回 g 的 t 统计量（简化 DF，无滞后增广）
    x_lag, dx = x[:-1], np.diff(x)
    X = np.column_stack([np.ones_like(x_lag), x_lag])
    a, g = np.linalg.lstsq(X, dx, rcond=None)[0]
    resid = dx - (a + g * x_lag)
    s2 = resid @ resid / (len(dx) - 2)
    se = np.sqrt(s2 / ((x_lag - x_lag.mean()) ** 2).sum())
    return g / se

n = 500
for phi in (0.5, 1.0):   # 平稳 AR(1) vs 随机游走
    e = rng.normal(0, 1, n)
    x = np.empty(n)
    x[0] = 0.0
    for t in range(1, n):
        x[t] = phi * x[t-1] + e[t]
    print(f"phi={phi}: DF t = {df_t_stat(x):6.2f}")

# 判定基准：DF 5% 临界值约 -2.86
# phi=0.5 应远小于 -2.86（判平稳）；phi=1.0 通常在 -2 以内（不能拒绝单位根）`,
          },
        ],
      },
      {
        id: 'quant-math-c3-l2',
        title: '协整检验与配对统计套利',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用“醉汉与狗”讲清协整的定义，并写出 $X_t, Y_t \\sim I(1)$、组合 $Z_t = Y_t - \\beta X_t \\sim I(0)$ 的完整表述；
2. 独立执行 Engle–Granger 两步法：OLS 估均衡关系 → 对残差做 ADF；
3. 用 Z-Score 规则设计配对交易的进出场与止损，并手算一个完整回合的盈亏；
4. 识别协整破裂（结构性断点）风险，理解为什么回测里“完美的价差回归”在实盘会失效。

## 前置知识

- **本课上节**：弱平稳、I(0)/I(1)、ADF 检验（本节的直接地基）；
- OLS 线性回归与残差的含义；
- Z-Score 标准化 $(z = (x - \\mu)/\\sigma)$；
- 均值、标准差的手算。

## 问题背景：两只都“没有锚”的股票，价差却可能有锚

上一节证明了：股价各自是随机游走（$I(1)$），直接回归会伪回归。但量化交易史上最重要的发现之一是：**两个非平稳序列的某个线性组合可以是平稳的**。比如同一行业的两只龙头股，各自价格随意漂移，但只要一个被低估、另一个就会被资金填平——它们的**价差被共同的经济学力量拴住**。找到了这条“看不见的皮带”，就能在价差偏离时下注回归。这就是统计套利（Statistical Arbitrage）的数学内核。

## 直觉理解：醉汉与她的狗

Murray（1994）给出的经典比喻：一位醉汉与她的狗各自乱走——**两个都是随机游走，都没有锚**。但狗被皮带拴着：不管醉汉走到哪，狗与醉汉的**距离**始终被限制在皮带长度之内——**距离序列是平稳的**。

- 醉汉 = 股票 X 的价格，狗 = 股票 Y 的价格：各自 $I(1)$；
- 皮带 = 经济学均衡关系（同行业、同供应链、可替代产品）；
- 距离 = 价差 $Z_t = Y_t - \\beta X_t$：$I(0)$，围绕常数均值回归。

**协整衡量的是“距离”，相关性衡量的是“步调”**。醉汉与狗每一步的方向可以毫不相关（相关性低），但距离永远有界（协整成立）。这句话直接否定“相关系数高就能配对”的民间偏方。

## 核心概念：协整的严格定义

若 $X_t \\sim I(1)$、$Y_t \\sim I(1)$ 各自一阶单整（非平稳），但存在常数 $\\alpha, \\beta$（$\\beta \\neq 0$）使得：

$$Z_t = Y_t - \\alpha - \\beta X_t \\sim I(0)$$

则称 $X_t$ 与 $Y_t$ **协整（cointegrated）**，$(\\alpha, \\beta)$ 称为协整向量。注意协整是**序列之间的关系**，不是“某个序列的属性”；且 $\\beta$ 是对数价格尺度下的对冲比率（每 1 股 Y 对冲 $\\beta$ 股 X 的敞口）。

## 原理详解：Engle–Granger 两步法

**第一步（估计均衡）**：对 $\\ln Y_t = \\alpha + \\beta \\ln X_t + \\epsilon_t$ 做 OLS，取残差 $\\hat{\\epsilon}_t = \\ln Y_t - \\hat{\\alpha} - \\hat{\\beta} \\ln X_t$。若协整成立，残差就是那条平稳的“皮带长度”序列。

**第二步（检验平稳）**：对 $\\hat{\\epsilon}_t$ 跑 ADF。**关键细节**：由于 $\\hat{\\epsilon}$ 是**估计出来的**残差（OLS 已自动最小化其波动），检验统计量偏向“显得平稳”，必须使用 Engle–Granger 专用临界值（比标准 DF 更严格，例如无常数设定下 5% 临界值约 $-3.34$，而非 $-2.86$），且 $p$ 值不能直接用 \`adfuller\` 的默认输出。

**已知局限**（选型时必须知道）：① Y 对 X 回归与 X 对 Y 回归的结果在小样本下可能不一致（谁当因变量是个人为选择）；② 超过两个变量、或存在多个协整向量时，应改用 Johansen 检验（基于 VAR 系统极大似然）。

## 完整案例：一个交易回合的手算

设 OLS 得到的对数价差残差历史均值 $\\mu \\approx 0$、标准差 $\\sigma = 1.2\\%$（流动性行业龙头的常见水平），每腿名义本金 100 万元，Z-Score 定义 $Z_t = \\hat{\\epsilon}_t / \\sigma$。

**Day 0 开仓**：$Z_t = +2.2$，价差过高（Y 相对 X 太贵）。规则：做空 Y、做多 X，各 100 万名义，对冲比率 $\\beta$。
**Day 1–19 持仓**：价差回落，$Z$ 从 2.2 → 0.9 → 0.4。
**Day 20 平仓**：$|Z| \\le 0.5$ 触发止盈，实际成交在 $Z \\approx 0.4$。

**盈亏核算（理论 vs 真实，A股费率口径）**：

| 项目 | 计算 | 金额 |
| --- | --- | --- |
| 理论价差收益 | $\\Delta \\hat{\\epsilon} = (2.2 - 0.4) \\times 1.2\\% = 2.16\\%$ × 100 万 | +21,600 元 |
| 佣金（万 2.5 × 两腿开平 4 笔） | 100 万 × 0.025% × 4 | −1,000 元 |
| 印花税（卖出单边 0.05% × 2 腿） | 100 万 × 0.05% × 2 | −1,000 元 |
| 滑点（0.05% × 4 笔） | 100 万 × 0.05% × 4 | −2,000 元 |
| **净收益** | | **+17,600 元** |

成本合计约占毛收益的 **18.5%**。做一次盈亏平衡：来回总成本约 $0.4\\%$ 名义本金 $\\approx 0.33\\sigma$——**如果入场后价差只回归了不到 0.33σ，这个回合就白干**；若再计入资金占用成本与做空的融券费用（本表未计），盈亏平衡点还要更高。这就是为什么实务中要求入场 Z 更高（如 2.5–3.0）或只交易价差波动足够大的对——**先把成本这道减法算完，再谈策略收益**。

## 代码实践：从模拟数据到交易信号

\`\`\`python
import numpy as np
rng = np.random.default_rng(7)

n = 600
# X: 随机游走(对数价格)；spread: 平稳 AR(1) 皮带；Y = 2*X + spread -> 与 X 协整
x = np.cumsum(rng.normal(0, 0.02, n))
spread = np.zeros(n)
for t in range(1, n):
    spread[t] = 0.85 * spread[t-1] + rng.normal(0, 0.05)   # phi=0.85 平稳，皮带有弹性
y = 2.0 * x + spread

b, a = np.polyfit(x, y, 1)          # 第一步：OLS 估计 beta, alpha
resid = y - (a + b * x)             # 残差 = 皮带长度序列
z = (resid - resid.mean()) / resid.std()

print(f"估计 beta = {b:.3f}（真值 2.0）")
print(f"残差均值 {resid.mean():+.4f}, 标准差 {resid.std():.4f}")
print(f"|Z| > 2 的天数占比: {(np.abs(z) > 2).mean():.1%}")   # 正态下约 4.6%
entries = np.where(np.abs(z) > 2)[0]
print(f"示例开仓信号（前 5 个交易日索引）: {entries[:5]}")
\`\`\`

预期输出：$\\hat{\\beta} \\approx 2.0$（协整向量恢复）、$|Z|>2$ 的天数占比约 3%–5%（平稳价差的健康特征）。**常见错误**：① 用全样本均值/标准差算 Z 再回测——**未来函数**（数据泄漏），必须用滚动窗口或仅用截至当期的历史；② $\\beta$ 用价格而非**对数价格**估计，量纲失配导致残差非平稳假象；③ 检验残差时用标准 ADF p 值而非 EG 临界值。

## 常见误区

1. **“相关系数 0.95，可以配对”**。相关性度量步调一致，协整度量距离有界。两只同涨的股票价差可以永久走阔（一个翻倍、一个涨 50%），高相关但零协整，入场即站岗。
2. **协整一旦成立，永远成立**。均衡关系来自经济结构，公司基本面剧变（并购、爆雷、行业剧变）会让皮带断裂——**结构性断点**后价差单边发散，死守均值回归是统计套利的头号爆仓方式。应对：时间止损 + 定期重估协整（详见下节实战章节）。
3. **低估成本**。上表已算：佣金+印花税+滑点一次来回吃掉约两成毛利，且融券做空还有利息成本。高换手价差策略对此尤其敏感。
4. **样本内挑选“完美配对”**。在全市场数千对股票里挑历史上协整最漂亮的对，是**多重检验 + 幸存者偏差**的双重打击（呼应上一节 Harvey 等人对多因子假阳性的警告）。必须留出样本外验证期。

## 知识关联

- **向上**：本节的 Z-Score 规则 + OU 半衰期 $\\ln 2 / \\theta$（本章习题）构成完整的配对交易参数体系；
- **向后**：《策略回测与绩效评估》课程把本节规则放进带成本、带约束的回测引擎；《实盘交易系统》课程处理拆单执行与事前风控；
- **方法论**：本节的两步法 = “先建假设（经济均衡）→ 再检验（统计证据）”，与《因果推断》课程的识别思想一脉相承。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 协整定义 | 各自 $I(1)$，线性组合 $I(0)$；协整向量 $(\\alpha, \\beta)$ |
| 直觉 | 醉汉与狗：个体无锚，距离（皮带）平稳 |
| 两步法 | OLS 估 $\\ln Y = \\alpha + \\beta \\ln X$ → 残差 ADF（EG 临界值） |
| 交易规则 | $\\|Z\\| > 2$ 开仓、$\\|Z\\| \\le 0.5$ 止盈、$\\|Z\\| \\ge 3.5$ 或超时止损 |
| 铁律 | 相关 ≠ 协整；成本先算；协整会断；样本外验证 |

## 参考资料

- Engle, R. F., & Granger, C. W. J. (1987). "Co-Integration and Error Correction: Representation, Estimation, and Testing." *Econometrica*, 55(2), 251–276 —— 协整与误差修正模型的奠基论文、两步法出处（已核验：JSTOR stable/1913236）。
- Murray, M. P. (1994). "A Drunk and Her Dog: An Illustration of Cointegration and Error Correction." *The American Statistician*, 48(1), 37–39 —— “醉汉与狗”类比的原作出处（已核验）。
- Ruey S. Tsay, *Analysis of Financial Time Series*（Wiley，3rd ed., 2010）：协整、误差修正模型与配对交易的时序框架。
- Vidyamurthy, G., *Pairs Trading: Quantitative Methods and Analysis*（Wiley, 2004）：协整框架下配对交易的工程化专著。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '配对交易绝不能仅凭「相关系数高」就入场！相关系数只衡量同向波动，两个强相关的股票价差完全可能持续单边走阔（例如一只涨 100%，另一只涨 50%），唯有协整检验才能保证价差必定均值回归。',
          },
        ],
        demos: [
          {
            title: 'Engle–Granger 两步法与 Z-Score 信号（模拟数据）',
            lang: 'python',
            code: `import numpy as np
rng = np.random.default_rng(7)

n = 600
# X: 随机游走(对数价格)；spread: 平稳 AR(1) 皮带；Y = 2*X + spread -> 与 X 协整
x = np.cumsum(rng.normal(0, 0.02, n))
spread = np.zeros(n)
for t in range(1, n):
    spread[t] = 0.85 * spread[t-1] + rng.normal(0, 0.05)
y = 2.0 * x + spread

# 第一步：OLS 估计协整向量 (alpha, beta)
b, a = np.polyfit(x, y, 1)
resid = y - (a + b * x)          # 第二步的对象：残差 = 皮带长度序列
z = (resid - resid.mean()) / resid.std()

print(f"估计 beta = {b:.3f}（真值 2.0）")
print(f"残差均值 {resid.mean():+.4f}, 标准差 {resid.std():.4f}")
print(f"|Z| > 2 的天数占比: {(np.abs(z) > 2).mean():.1%}")
entries = np.where(np.abs(z) > 2)[0]
print(f"示例开仓信号（前 5 个索引）: {entries[:5]}")`,
          },
        ],
      },
      {
        id: 'quant-math-c3-l3',
        title: '自相关函数（ACF）与偏自相关（PACF）定阶',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出 ACF 的定义并手算 AR(1)、MA(1) 的自相关序列；
2. 解释 PACF 的"净化"含义，并用 Yule–Walker 方程手解 $\\phi_{22}$；
3. 用"截尾/拖尾"对照表给 AR、MA、ARMA 定阶，并说明 AIC/BIC 的适用场景；
4. 说出收益率序列 ACF 弱、收益率平方 ACF 强这一关键实证现象及其指向（GARCH）。

## 前置知识

- 协方差与相关系数（第 2 章第三节）；
- 弱平稳性（上一节：$\\gamma_k$ 只依赖滞后阶数 $k$——ACF 正是建立在这个基础上）；
- 二元线性回归系数的含义（PACF 的"偏"与偏相关系数一脉相承）。

## 问题背景：拿到平稳序列后的第一个问题

上一节把收益率变成平稳序列后，经典建模路线是 $ARMA(p, q)$：用过去 $p$ 期**值**（自回归 AR）与过去 $q$ 期**噪声**（滑动平均 MA）的线性组合解释当下。但 $p$、$q$ 是多少？拍脑袋定阶会导致欠拟合或过拟合。ACF 与 PACF 就是读数据的"指纹"：AR 与 MA 在这两张图上留下完全相反的签名，Box–Jenkins 方法论正是靠它们完成定阶。

## 直觉理解：总回声与净回声

在山谷里喊一声，你会听到一串逐渐变弱的回声——**每一声回声里，其实混着"岩壁 A 的直接反射"和"先弹到岩壁 B 再弹到 A 的间接反射"**。
- **ACF（自相关）= 总回声**：$X_t$ 与 $k$ 期之前的相关，包含所有间接传导路径；
- **PACF（偏自相关）= 净回声**：固定中间 $1..k-1$ 期不动，只看 $k$ 期前对当下的**增量**贡献——就像多元回归里，一个变量"控制其他变量后"的净系数。

## 核心概念

**ACF**：$\\rho_k = \\gamma_k / \\gamma_0$，其中 $\\gamma_k = \\mathrm{Cov}(X_t, X_{t-k})$（平稳性保证它与 $t$ 无关）。

**PACF**：$\\phi_{kk}$ 定义为 $X_t$ 对自身滞后 $1..k$ 期做回归时，第 $k$ 个滞后项的回归系数——"剔除中间传导后"与 $k$ 期前的净相关。

## 原理详解：两个经典模型的指纹

**AR(1)：$X_t = \\phi X_{t-1} + \\varepsilon_t$。** 对两边与 $X_{t-k}$ 取协方差（$k \\ge 1$，注意 $\\varepsilon_t$ 与 $X_{t-k}$ 独立）：

$$\\gamma_k = \\phi\\, \\gamma_{k-1} \\;\\Rightarrow\\; \\rho_k = \\phi \\rho_{k-1} = \\phi^k$$

ACF **几何衰减（拖尾）**。但 $X_t$ 的直接驱动只有滞后 1 期，所以 PACF 在 $k=1$ 后**截尾为零**。

**MA(1)：$X_t = \\varepsilon_t + \\theta \\varepsilon_{t-1}$。** 噪声只记忆一期：$k \\ge 2$ 时 $X_t$ 与 $X_{t-k}$ 没有共同的 $\\varepsilon$，协方差为 0。手算：

$$\\gamma_1 = \\theta\\sigma^2, \\quad \\gamma_0 = (1 + \\theta^2)\\sigma^2 \\;\\Rightarrow\\; \\rho_1 = \\frac{\\theta}{1 + \\theta^2}, \\quad \\rho_{k \\ge 2} = 0$$

ACF **一步截尾**；作为对偶，PACF 呈几何衰减。

**PACF 手解（Yule–Walker 两阶）**：由 $\\rho_1, \\rho_2$ 解

$$\\phi_{22} = \\frac{\\rho_2 - \\rho_1^2}{1 - \\rho_1^2}$$

代入 AR(1)（$\\rho_2 = \\rho_1^2$）得 $\\phi_{22} = 0$——截尾的代数证明。

## 完整案例：定阶实战

序列 A 的 ACF 前四阶为 $0.60, 0.36, 0.22, 0.13$（近似几何比 0.6），PACF 为 $0.60, 0.02, 0.01, -0.02$ → ACF 拖尾 + PACF 一步截尾 → **AR(1)**。
序列 B 的 ACF 为 $0.40, 0.02, -0.01, 0.03$（一步截尾），PACF 为 $0.40, 0.14, 0.05, 0.02$（拖尾）→ **MA(1)**，且由 $\\rho_1 = \\theta/(1+\\theta^2) = 0.4$ 反解 $\\theta = 0.5$（或 $2.0$，取可逆域内的 0.5）。
两者都拖尾 → ARMA，用 AIC $= -2\\ln L + 2(p+q)$ 或 BIC $= -2\\ln L + \\ln(n)(p+q)$ 网格搜索，BIC 惩罚更重、倾向更简模型。

## 代码实践

\`\`\`python
import math

def acf(x, k):
    n = len(x)
    mu = sum(x) / n
    denom = sum((a - mu) ** 2 for a in x)
    if k == 0:
        return 1.0
    num = sum((x[t] - mu) * (x[t - k] - mu) for t in range(k, n))
    return num / denom

# 模拟 AR(1) phi=0.6
import random
rng = random.Random(1)
phi, x = 0.6, [0.0]
for t in range(1, 2000):
    x.append(phi * x[-1] + rng.gauss(0, 1))

print("ACF(1..4):", [round(acf(x, k), 3) for k in (1, 2, 3, 4)])
r1, r2 = acf(x, 1), acf(x, 2)
print("PACF(2) = phi22 =", round((r2 - r1 ** 2) / (1 - r1 ** 2), 3))
# 理论：rho = 0.6, 0.36, 0.216, 0.130；phi22 = 0（截尾）
\`\`\`

预期输出（seed=1、n=2000 实测）：ACF 依次约为 0.59、0.33、0.19、0.10，PACF(2) 约为 -0.03——与理论值 $\\phi^k$ = 0.60、0.36、0.22、0.13 形态一致但略偏低（有限样本下 ACF 存在向下的小样本偏差，滞后越高越明显，属正常现象而非代码错误）。**常见错误**：分母误用 $n - k$（不同软件约定不同，\`statsmodels\` 默认对每个滞后用各自的有效样本数）；白噪声带之外偶发一两个峰值就贸然定阶（应结合 Ljung–Box 联合检验）。

## 常见误区

1. **"收益率 ACF 低 = 数据没规律"**。线性可预测性弱不等于无结构：$r_t$ 的 ACF 常不显著，但 $r_t^2$（或绝对值）的 ACF 强且持久——这是**波动率聚集**，ARCH/GARCH 的直接证据（见本节贴士）。
2. **白噪声带的误读**。样本 ACF 的 95% 参考带约为 $\\pm 2/\\sqrt{n}$，但这是**逐点**区间——同时看 20 个滞后，纯噪声也平均会有 1 个"越线"。联合判断用 Ljung–Box Q 检验。
3. **对非平稳序列直接看 ACF**。随机游走的 ACF 衰减极其缓慢（近平 1 缓降），会被误读为"强自相关 AR"——必须先过上一节的平稳性检验。
4. **忽视季节性**。日历效应（周一效应、月度效应）会让 ACF 在特定滞后（5、20 期附近）周期性凸起，应先做季节差分或加入季节项。

## 知识关联

- **向前**：上一节 ADF 的滞后阶数选择，正可用 ACF/PACF 的截尾位置指导；
- **向后**：收益率平方的强自相关通向 GARCH 波动率建模（《策略回测》与《风险管理》中的波动率预测基础）；
- **方法论**：本节的"看指纹 → 提出模型类 → 信息准则比选"是 Box–Jenkins 三步法（识别/估计/诊断）的第一步。

## 本节总结

| 模型 | ACF 形态 | PACF 形态 |
| --- | --- | --- |
| AR(p) | 拖尾（几何/正弦衰减） | **p 阶截尾** |
| MA(q) | **q 阶截尾** | 拖尾 |
| ARMA(p,q) | 拖尾（q 阶后衰减） | 拖尾（p 阶后衰减）→ 用 AIC/BIC 定阶 |

关键公式：AR(1) $\\rho_k = \\phi^k$；MA(1) $\\rho_1 = \\theta/(1+\\theta^2)$；$\\phi_{22} = (\\rho_2 - \\rho_1^2)/(1 - \\rho_1^2)$。

## 参考资料

- Box, G. E. P., Jenkins, G. M., Reinsel, G. C., & Ljung, G. M., *Time Series Analysis: Forecasting and Control*（Wiley, 5th ed., 2015）：Box–Jenkins 识别/估计/诊断方法论与定阶法则的原始出处。
- Ruey S. Tsay, *Analysis of Financial Time Series*（Wiley，3rd ed., 2010）：ACF/PACF、信息准则与金融序列建模。
- statsmodels 官方文档 \`plot_acf\` / \`plot_pacf\` / \`arima_order_select\`：工程实现与置信带约定。
`,
        tips: [
          {
            kind: 'performance',
            text: '金融收益率序列的自相关往往在滞后 1 期极其微弱（符合有效市场假说），但在收益率平方 r_t^2 上往往呈现极强的长程自相关性，这正是波动率聚集与 ARCH/GARCH 模型的用武之地！',
          },
        ],
        demos: [
          {
            title: '亲手复现 AR(1) 的 ACF/PACF 指纹',
            lang: 'python',
            code: `import random, math

def acf(x, k):
    n = len(x)
    mu = sum(x) / n
    denom = sum((a - mu) ** 2 for a in x)
    if k == 0:
        return 1.0
    return sum((x[t] - mu) * (x[t - k] - mu) for t in range(k, n)) / denom

rng = random.Random(1)
phi, x = 0.6, [0.0]
for t in range(1, 2000):
    x.append(phi * x[-1] + rng.gauss(0, 1))

print("ACF(1..4):", [round(acf(x, k), 3) for k in (1, 2, 3, 4)])
r1, r2 = acf(x, 1), acf(x, 2)
print("PACF(2) = phi22 =", round((r2 - r1 ** 2) / (1 - r1 ** 2), 3))
print("理论: rho_k = 0.6^k =", [round(0.6 ** k, 3) for k in (1, 2, 3, 4)])`,
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-math-c3-e1',
        relatedLessonId: 'quant-math-c3-l1',
        type: 'single',
        difficulty: 1,
        question: '弱平稳时间序列（Covariance Stationary）的必要条件不包括下列哪项？',
        options: [
          { value: 'A', text: '序列的均值为常数，不随时间漂移' },
          { value: 'B', text: '序列的方差为有限常数' },
          { value: 'C', text: '序列的任意滞后期协方差仅与时间间隔相关' },
          { value: 'D', text: '序列的每个观测值必须严格服从正态分布' },
        ],
        answer: 'D',
        explanation: '弱平稳性仅对一阶矩（均值）和二阶矩（方差、自协方差）提出平稳常数约束，并不强制要求数据服从正态分布。',
        tags: ['平稳性定义', '时间序列'],
      },
      {
        id: 'quant-math-c3-e2',
        relatedLessonId: 'quant-math-c3-l2',
        type: 'judge',
        difficulty: 2,
        question: '如果两只股票的历史价格相关系数高达 0.95，则这两只股票之间必定存在协整关系，可以直接作为配对交易标的。',
        answer: false,
        explanation: '错误。高相关性不代表协整。两只股票可能均呈现强劲上升趋势（导致相关系数极高），但两者之间的价差可能发散且无均值回归特性，若贸然配对将遭受巨额亏损。',
        tags: ['协整 vs 相关', '统计套利'],
      },
      {
        id: 'quant-math-c3-e3',
        relatedLessonId: 'quant-math-c3-l1',
        type: 'multiple',
        difficulty: 2,
        question: '在 ADF（Augmented Dickey-Fuller）单位根检验中，下列说法正确的有：（多选）',
        options: [
          { value: 'A', text: '原假设 H0 为序列存在单位根（即序列非平稳）' },
          { value: 'B', text: '备择假设 H1 为序列不存在单位根（即序列平稳）' },
          { value: 'C', text: '若检验得出的 p 值显著小于 0.05，则拒绝原假设，认为序列平稳' },
          { value: 'D', text: '原假设 H0 为序列严格服从白噪声' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A、B、C 均为 ADF 检验的标准假设设定与统计判定规则。D 错误，白噪声检验使用 Ljung-Box Q 检验。',
        tags: ['ADF检验', '假设检验'],
      },
      {
        id: 'quant-math-c3-e4',
        relatedLessonId: 'quant-math-c3-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calc_zscore(spread_series)，输入一个价格价差列表，计算并返回最新的 Z-Score 值：(最后最新值 - 均值) / 样本标准差。保证长度 >= 2 且标准差大于零。',
        starterCode: `import math

def calc_zscore(spread_series):
    pass
`,
        expectedOutput: '最新的 Z-score 浮点数',
        tests: `s = [10.0, 11.0, 9.0, 10.0, 12.0]
z = calc_zscore(s)
assert abs(z - (12.0 - 10.4)/math.sqrt(sum((x-10.4)**2 for x in s)/len(s))) < 1e-4`,
        answer: `import math

def calc_zscore(spread_series):
    n = len(spread_series)
    mean = sum(spread_series) / n
    variance = sum((x - mean) ** 2 for x in spread_series) / n
    std = math.sqrt(variance)
    return (spread_series[-1] - mean) / std

calc_zscore([10.0, 11.0, 9.0, 10.0, 12.0])`,
        explanation: '计算价差序列整体的均值与方差，将最新值标准化为 Z-Score 用于配对交易开仓信号。',
        tags: ['ZScore', '配对交易'],
      },
      {
        id: 'quant-math-c3-e5',
        relatedLessonId: 'quant-math-c3-l1',
        type: 'single',
        difficulty: 2,
        question: '对于一个一阶自回归模型 AR(1): X_t = c + φ X_{t-1} + ε_t，该序列平稳的充要条件是参数 φ 满足：',
        options: [
          { value: 'A', text: '|φ| < 1' },
          { value: 'B', text: 'φ > 1' },
          { value: 'C', text: 'φ = 1' },
          { value: 'D', text: 'c = 0' },
        ],
        answer: 'A',
        explanation: '当且仅当自回归系数绝对值 |φ| < 1 时，特征根落在复平面单位圆外，序列方差有限且收敛，满足平稳性。|φ|=1 为随机游走单位根。',
        tags: ['AR模型', '平稳性条件'],
      },
      {
        id: 'quant-math-c3-e6',
        relatedLessonId: 'quant-math-c3-l3',
        type: 'fill',
        difficulty: 2,
        question: '如果某时间序列的偏自相关函数（PACF）在滞后 2 阶后直接截断为 0，而自相关函数（ACF）呈现几何衰减拖尾，则该序列最符合 ___（填写如 AR(1) 或 MA(2) 等）模型结构。',
        blanks: [['AR(2)', 'AR2']],
        explanation: 'PACF p 阶截尾且 ACF 拖尾是 AR(p) 模型的典型特征。本题在 2 阶后截尾，故为 AR(2) 模型。',
        tags: ['PACF定阶', '时间序列'],
      },
      {
        id: 'quant-math-c3-e7',
        relatedLessonId: 'quant-math-c3-l3',
        type: 'code',
        difficulty: 2,
        question: '编写函数 autocorr_lag1(series)，计算时间序列滞后 1 期的样本自相关系数（ACF lag 1）。\n\n公式：sum((x_t - mean) * (x_{t-1} - mean)) / sum((x_t - mean)^2)，其中 t 从 1 到 n-1，mean 为全序列均值。',
        starterCode: `def autocorr_lag1(series):
    pass
`,
        expectedOutput: '滞后1期自相关系数浮点数',
        tests: `assert abs(autocorr_lag1([1.0, 2.0, 3.0, 4.0, 5.0]) - 0.4) < 1e-4`,
        answer: `def autocorr_lag1(series):
    n = len(series)
    mean = sum(series) / n
    denom = sum((x - mean) ** 2 for x in series)
    if denom == 0:
        return 0.0
    numer = sum((series[t] - mean) * (series[t - 1] - mean) for t in range(1, n))
    return numer / denom

autocorr_lag1([1.0, 2.0, 3.0, 4.0, 5.0])`,
        explanation: '计算中心化样本与滞后 1 期样本的协方差除以总体样本方差。',
        tags: ['ACF计算', 'Python编程'],
      },
      {
        id: 'quant-math-c3-e8',
        relatedLessonId: 'quant-math-c3-l2',
        type: 'multiple',
        difficulty: 3,
        question: '关于 Engle-Granger 两步法协整检验的局限性，下列说法正确的有：（多选）',
        options: [
          { value: 'A', text: '在小样本下回归系数估计可能存在有限样本偏差' },
          { value: 'B', text: '谁作为自变量谁作为因变量（Y 对 X 还是 X 对 Y）回归得出的结果可能不一致' },
          { value: 'C', text: '无法有效处理多于两个变量之间的多个协整向量（多协整需用 Johansen 检验）' },
          { value: 'D', text: '只要做了差分就绝不能使用协整' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A、B、C 均为学术界对 Engle-Granger 两步法局限性的共识，在多标的资产配对中通常建议使用基于 VAR 框架的 Johansen 检验。D 错误。',
        tags: ['协整检验局限', '统计套利'],
      },
      {
        id: 'quant-math-c3-e9',
        relatedLessonId: 'quant-math-c3-l2',
        type: 'single',
        difficulty: 3,
        question: '在配对交易中，假定残差服从均值回归的 Ornstein-Uhlenbeck (OU) 过程：dZ_t = θ (μ - Z_t) dt + σ dW_t。参数 θ 代表回归速度，则价差偏离均值后的半衰期（Half-life）公式为：',
        options: [
          { value: 'A', text: 'ln(2) / θ' },
          { value: 'B', text: 'θ / ln(2)' },
          { value: 'C', text: '1 / (2θ)' },
          { value: 'D', text: '2θ' },
        ],
        answer: 'A',
        explanation: 'OU 过程均值回归指数衰减为 exp(-θ*t)。当衰减至 1/2 时，exp(-θ*t_half) = 0.5，解得半衰期 t_half = ln(2) / θ。',
        tags: ['OU过程', '半衰期'],
      },
      {
        id: 'quant-math-c3-e10',
        relatedLessonId: 'quant-math-c3-l2',
        type: 'open',
        difficulty: 4,
        question: '【配对统计套利实战架构】\n某量化团队准备在 A 股同行业的两只龙头白酒股票（例如贵州茅台与五粮液）之间设计一套日频统计套利策略。\n请为其设计一套从数据检验到实盘风控的完整流程：\n1. 说明在入场前必须通过哪两道时间序列检验；\n2. 给出基于 Z-Score 的开仓、止盈平仓与极端止损规则；\n3. 说明如果两家公司基本面发生永久性背离（例如其中一家爆发严重黑天鹅被查）时，该策略可能遭受什么风险，应如何设计风控保护。',
        referenceAnswer: `1. 交易前的两道时间序列检验：
(1) 单整阶数检验（ADF 检验）：分别对两只股票的对数价格序列进行 ADF 检验，确认二者自身均为一阶单整序列（I(1)）。
(2) 协整关系检验（Engle-Granger 或 Johansen 检验）：建立回归模型并对残差做 ADF 检验。只有当残差序列以显著水平（p < 0.01）拒绝单位根假设、确认平稳（I(0)）后，才证明两者的长期均衡关系成立。

2. Z-Score 交易规则设计：
计算残差序列的滚动 Z-Score = (Spread_t - Mean_rolling) / Std_rolling：
(1) 开仓信号：当 Z_t > 2.0 时，判定价差过度偏离，卖出高估股、买入低估股；当 Z_t < -2.0 时，反向操作。
(2) 均值回归止盈：当 Z_t 回归至 0 轴附近（如 |Z_t| <= 0.2）时，全部平仓止盈退出。
(3) 极端止损防线：若价差不仅未回归反而继续非理性发散，当 |Z_t| >= 3.5 时，强制市价止损平仓离场。

3. 基本面永久性背离风险与风控机制：
(1) 协整破裂风险（Structural Break）：黑天鹅事件会导致原有经济学均衡关系被永久打破，价差走向单边发散，若死守均值回归将招致灭顶之灾。
(2) 风控保护：
① 最大持仓时间限制（Time Stop）：若开仓后超过 20 个交易日仍未回归均值，无论盈亏强制平仓，防范陷入漫长流动性泥潭；
② 动态协整监控：每日重新估算滚动协整检验统计量，一旦协整检验 p 值 > 0.10，立即终止该交易对的一切新交易并有序清仓；
③ 绝对止损上限：设置单笔最大亏损金额不超过策略分配资金的 2%。`,
        rubric: [
          { point: '明确指出需先检验各自 I(1) 单整性，再检验线性组合残差的 I(0) 协整平稳性', score: 35 },
          { point: '给出清晰的 Z-Score 开仓、平仓与止损阈值设定', score: 35 },
          { point: '深入分析协整破裂/结构性断点风险，并给出时间止损、动态协整重新检验等硬风控措施', score: 30 },
        ],
        keywords: ['单整', '协整检验', 'Z-Score', '均值回归', '结构性断点', '时间止损'],
        explanation: '详述配对交易入场前必须完成的 ADF 与协整检验，制定完整的开平仓与极端结构性断点防范机制。',
        tags: ['统计套利', '配对交易', '实战风控'],
      },
    ],
  },
];
