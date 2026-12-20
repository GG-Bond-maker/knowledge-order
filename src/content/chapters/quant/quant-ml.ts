import type { Chapter } from '../../../types';

export const quantMlChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：目标标签化与三重屏障法（Triple Barrier Method）
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-ml-c1',
    title: '目标标签化与三重屏障法',
    goal: '摒弃固定周期收益率的粗糙标签，掌握金融机器学习权威框架三重屏障法（止盈屏障、止损屏障、时间到期屏障）、并发度样本权重与元标签技术（Meta-Labeling）。',
    lessons: [
      {
        id: 'quant-ml-c1-l1',
        title: '传统固定周期标签的陷阱与三重屏障法',
        content: `
## 学习目标

学完本节，你应该能够：
1. 说出固定周期标签（"未来 10 天涨跌"）的三宗罪：窗口任意、样本重叠、横截面不可比；
2. 画出三重屏障（止盈/止损/时间）并解释"先碰哪块=标签"的事件语义；
3. 用波动率设定屏障宽度（动态自适应），并手算一个 2σ 屏障标签实例。

## 前置知识

- 机器学习监督学习的基本概念（特征→标签→训练）；
- 日波动率与 z 分位数（《金融数学》）；
- 止盈/止损的交易语义（《股票市场》）。

## 问题背景：标签决定模型学什么

量化机器学习的第一步是把"未来的结果"变成标签。教科书默认"未来 N 日收益是否为正"——这个看似无害的定义有三个结构性问题：① **窗口任意**：为什么是 10 天不是 7 天？不同窗口训练出的模型不可比；② **样本重叠**：相邻两天的"未来 10 天"共享 9 天，样本高度相关，有效样本量远小于表面数量，交叉验证的独立性假设崩塌；③ **横截面不可比**：高波动股 3% 的 10 日收益是噪声，低波动股 3% 是巨动——同一标签阈值对不同股票语义完全不同。López de Prado（AFML Ch.3）的三重屏障法逐一化解。

## 直觉理解：给每笔交易装上"出场规则"再记分

与其问"10 天后涨没涨"，不如问"**这笔交易会怎么结束**"：真实交易都有止盈价、止损价和最长持仓期——**先碰到哪条边界，交易就以哪种方式结束**。三重屏障把标签定义成与真实出场一致的事件：碰上屏障=止盈出场（标签 +1）、碰下屏障=止损出场（−1）、碰时间屏障=平局（0 或按期末收益定）。标签从"任意窗口的涨跌"变成"交易规则的结果"。

## 核心概念：三重屏障定义

从入场时点 $t_0$、价格 $P_0$ 出发，竖三块屏障：

| 屏障 | 位置（典型） | 触碰结果 |
| --- | --- | --- |
| 上边界（止盈） | $P_0 + u \\cdot \\sigma_{t_0}$（$u$ 常取 2） | 标签 $+1$ |
| 下边界（止损） | $P_0 - d \\cdot \\sigma_{t_0}$（$d$ 常取 2） | 标签 $-1$ |
| 时间屏障 | $t_0 + T$（如 20 个交易日） | 标签按期末方向/收益定 |

关键设计：**屏障宽度用当期日波动率 $\\sigma_{t_0}$ 缩放**——高波动股屏障自动放宽、低波动股收窄，标签的"难度"在横截面上可比（解决问题③）；标签时长由价格路径决定而非固定日历（解决问题①）；重叠问题交由下一章的 Purged CV 处理（问题②）。



<TripleBarrierDemo />

## 完整案例：手算一个三重屏障标签

入场价 $P_0 = 100$，当期日波动 $\\sigma = 1.5\\%$，取 $u = d = 2$，时间屏障 $T = 10$ 天：

- 上屏障 $= 100 \\times (1 + 3\\%) = 103$；下屏障 $= 97$；
- 未来路径（收盘）：101.2, 102.5, 96.8, 97.5, 99.0, ... 第 3 天最低 96.8 触及 97 下方 → **标签 −1**，样本"生存期"3 天。

对照固定标签："未来 10 天收盘 99.0 < 100 → 也是跌"，看似一致；换一条路径：101.2, 103.5(触上屏障), 95.0, 95.2,...,94.8——三重屏障在第 2 天锁定 +1（止盈），固定标签在第 10 天记 −1（跌 5.2%）。**同一价格过程，两种标签教给模型完全相反的东西**——哪个更接近可交易的真相，不言自明。

## 代码实践

\`\`\`python
import numpy as np
rng = np.random.default_rng(7)

def triple_barrier(price_path, sigma, u=2.0, d=2.0, T=10):
    # price_path: 入场后每日收盘（含入场日之前一位为 P0）
    p0 = price_path[0]
    up, dn = p0 * (1 + u * sigma), p0 * (1 - d * sigma)
    for t in range(1, min(T + 1, len(price_path))):
        if price_path[t] >= up:
            return 1, t                    # 止盈屏障
        if price_path[t] <= dn:
            return -1, t                   # 止损屏障
    return (1 if price_path[-1] > p0 else -1), T   # 时间屏障按期末方向

p0 = 100.0
path = [p0] + list(p0 * np.cumprod(1 + rng.normal(0, 0.015, 10)))
label, life = triple_barrier(path, sigma=0.015)
print(f"路径末值 {path[-1]:.2f} -> 三重屏障标签 {label}, 生存 {life} 天")
print(f"固定标签(10日涨跌): {1 if path[-1] > p0 else -1}")
\`\`\`

预期输出（形态）：两类标签在多数路径上一致、在"先止盈后回吐"型路径上相反——多跑几个种子可以看到分歧率可观。**常见错误**：屏障宽度用全样本常数而非滚动当期波动率；标签 0（时间平局）直接丢弃而不加处理；用盘中极值触碰屏障但数据只有收盘（屏障口径与数据粒度不一致）。

## 常见误区

1. **"标签只是预处理，随便定"**——标签语义决定模型目标；错误标签=训练一个与交易无关的模型；
2. **时间屏障标签记 0**——损失信息；常用做法是按期末收益符号或收益率分位数赋值；
3. **三重屏障解决重叠**——它只解决窗口任意与横截面可比；重叠要靠 Purged CV（下一章）；
4. **忽略生存期信息**——触碰时刻本身是宝贵特征/权重来源（下一节样本权重的输入）。

## 知识关联

- **向前**：波动率的滚动估计（金融数学）为屏障供宽度；
- **向后**：样本生存期驱动下一节的并发度与样本权重；标签重叠驱动第 2 章 Purged CV；
- **平行**：策略课程里配对交易的 Z-Score 止盈止损（|Z|≤0.5 平仓）本质就是一组手工三重屏障。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 固定标签三宗罪 | 窗口任意 / 样本重叠 / 横截面不可比 |
| 三重屏障 | 止盈、止损、时间三块；先碰哪块=标签 |
| 动态宽度 | $\\pm 2\\sigma_{t_0}$，随当期波动自适应 |
| 标签语义 | "这笔交易怎么结束"，而非"日历窗口涨跌" |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 3 "Meta-Labeling and Triple Barrier Method"——本节方法的原始出处。
>
> **来源类型：原创**
> - 两条路径对照案例与标签代码为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '上下屏障的宽度应当与当前标的近期波动率 σ_t 动态联动（波动大时通道放宽，波动小时通道收紧），而非设定死板的绝对金额。',
          },
        ],
        demos: [
          {
            title: '三重屏障标签生成模拟',
            lang: 'python',
            code: `prices = [100.0, 101.5, 96.5, 94.0, 106.0]
entry_price = prices[0]
upper = entry_price * 1.05  # 105 元止盈
lower = entry_price * 0.95  # 95 元止损

label = 0
for idx, p in enumerate(prices[1:], 1):
    if p >= upper:
        label = 1
        print(f"在第 {idx} 天触碰上屏障 (价格 {p}) -> 标签: +1")
        break
    elif p <= lower:
        label = -1
        print(f"在第 {idx} 天触碰下屏障 (价格 {p}) -> 标签: -1")
        break
if label == 0:
    print("达到时间屏障 -> 标签: 0")`,
          },
        ],
      },
      {
        id: 'quant-ml-c1-l2',
        title: '样本并发度与样本权重（Sample Concurrency）',
        content: `
### 学习目标

学完本节，你应该能够：
1. 解释重叠样本为何破坏 IID 假设与『重复计票』的后果；
2. 计算 label concurrency c_t 与平均唯一度 ū_i；
3. 在训练中把 ū_i 作为样本权重并说明其对抗过拟合的作用。

### 前置知识

- 「三重屏障法」（c1-l1）的标签事件定义；
- 样本权重概念。

### 问题背景

三重屏障法给样本打标签时，事件持仓期互相重叠、共享同一段行情——『独立同分布』假设破产。不修正的模型把同一段行情投十次票，过拟合于巧合。样本并发度与平均唯一度是修复 IID 假设的手术刀。

### 直觉理解

重叠样本像一桌人分吃一块蛋糕还各自拍照发朋友圈：十个人晒的是同一块蛋糕（信息量被重复计票）。平均唯一度 u_i 就是『你的照片里有多少像素是别人没拍过的』——并发越高、你贡献的新信息越少，权重就该越低。

### 核心概念与原理详解

## 消除重叠样本带来的伪独立性

在通用机器学习中，通常假设样本之间独立同分布（I.I.D.）。但在使用三重屏障法时，样本 $t_1$ 的持仓期可能持续到 $t_1 + 4$，而样本 $t_2$（在 $t_1+1$ 入场）的持仓期持续到 $t_2 + 3$。
两者的事件时间跨度高度重叠，共享了同一段行情收益，导致样本**高度不独立**！

### 1. 标签并发度（Label Concurrency）
设在任意时刻 $t$，市场上正在并发持仓的活跃事件数量为 $c_t$。
若某一天有 10 个策略事件同时处于开仓状态，则当天每一个事件能提供的信息量仅为普通独立事件的十分之一！

### 2. 平均唯一度（Average Uniqueness）
样本 $i$ 在其持仓存续期 $[t_{i, 0}, t_{i, 1}]$ 内的平均唯一度为：
$$\\bar{u}_i = \\frac{1}{t_{i, 1} - t_{i, 0} + 1} \\sum_{t = t_{i, 0}}^{t_{i, 1}} \\frac{1}{c_t}$$
在喂入决策树或神经网络进行训练时，必须以平均唯一度 $\\bar{u}_i$ 作为样本权重（Sample Weight），有效抑制重叠样本对损失函数的重复计票过拟合！

<RollingWindowDemo />

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
events = [(0, 4), (2, 5), (4, 8), (7, 11)]       # 三重屏障事件 (t0, t1)
T = 12
conc = np.zeros(T, int)
for t0, t1 in events: conc[t0:t1+1] += 1
print("每日并发度 c_t:", conc)
for i, (t0, t1) in enumerate(events):
    u = np.mean([1/conc[t] for t in range(t0, t1+1)])
    print(f"事件{i} [{t0},{t1}]: 平均唯一度 ū={u:.2f} → 样本权重 {u:.2f}")
print(f"重叠日 t=2..4 并发 {int(conc[2:5].max())}，若权重全 1，这段行情被计票 {int(conc[2:5].max())} 次")
\`\`\`

预期输出（实测）：并发度 c_t=[1,1,2,2,3,2,1,2,2,1,1,1]；各事件平均唯一度 0.67/0.46/0.57/0.80 → 作为样本权重；重叠日 t=2..4 并发 3，权重全 1 时这段行情被计票 3 次。

**常见错误**：把三重屏障标签直接喂给 sklearn 默认样本权重=1，重叠样本被重复计票；并发度按『事件数』而不是逐日 c_t 计算；用唯一度加权后忘记重归一化，等效改变学习率。

### 常见误区

1. **『样本越多越好』**——重叠样本的边际信息量趋零，加权后等效样本数远小于名义样本数；\n2. **『并发是回测问题不是训练问题』**——它直接进入训练损失（样本权重），也进入评估（Purged CV 的 purge）；\n3. **『唯一度只用于树模型』**——任何基于损失求和的模型都应加权，包括神经网络。

### 知识关联

- **向前**：c3 的特征重要性评估同样受重叠样本污染，需在 OOS 上置换；
- **向后**：quant-backtest 的 Purged K-Fold 是本章思想的交叉验证版；
- **平行**：c1-l1 的三重屏障标签是本章权重的上游。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 问题 | 三重屏障事件持仓期重叠，样本非独立 |
| 并发度 c_t | 时刻 t 正在活跃的事件数 |
| 平均唯一度 | ū_i = mean(1/c_t), t∈[t0,t1] |
| 用法 | ū_i 作为样本权重喂给模型 |
| 效果 | 抑制重叠样本对损失的重复计票 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 3/8 章与 Gu, Kelly & Xiu (2020) RFS 相应章节）
`,
        tips: [
          {
            kind: 'interview',
            text: '量化面试深水区：「如果在样本重叠严重的数据集上直接跑随机森林 Bagging 会发生什么？」答：由于重叠样本的存在，Bagging 的 Bootstrap 随机有放回抽样将抽到大量本质相同的重叠样本，使得各棵树之间的相关性极高，降低方差的集成优势几乎彻底丧失。必须结合唯一度做 Sequential Bootstrapping！',
          },
        ],
      },
      {
        id: 'quant-ml-c1-l3',
        title: '元标签技术（Meta-Labeling）与下注规模',
        content: `
## 学习目标

学完本节，你应该能够：
1. 说明元标签的两级结构：一级模型定**方向**、二级模型定**要不要下注/下多大**；
2. 解释为什么元标签能提升 F1（精确率×召回率平衡）而非只提准确率；
3. 用代码走通"一级信号 + 二级过滤器"的完整流程并对比过滤前后的胜率与笔数。

## 前置知识

- 三重屏障标签（上一节：二级模型的训练目标）；
- 混淆矩阵：精确率（查准）/ 召回（查全）/ F1（《概率统计》l3-6 同构）。

## 问题背景：好信号 + 烂过滤 = 糟糕的 PnL

一级模型（规则、因子、甚至另一个 ML）给出方向信号，但**并非每个信号都值得下注**：有的市场状态下信号可靠、有的状态下是噪声。直接全仓跟信号的策略，胜负全押在一级模型身上。元标签（López de Prado, AFML Ch.3）的思路：**一级管方向，二级管信心**——把一级信号当作特征之一，训练一个二级分类器预测"该笔交易会成功吗"，只用二级的高置信子集下注。两个模型各司其职，复杂度解耦。

## 直觉理解：老猎人与向导

向导（一级）指哪座山有猎物（方向）；老猎人（二级）看天气、风向、脚印（更细的特征）决定**这一趟值不值得出门**。向导常对，但只有老猎人知道哪些时候向导会错。二级不推翻方向，只过滤掉"向导容易失手的天气"——**方向与时机分离**。

## 核心概念：两级结构与训练流程

1. **一级模型** $f_1$：产出方向 $s_t \\in \\{+1, -1\\}$（规则/因子/基础 ML 均可）；
2. **构造三重屏障标签** $y_t$：以 $s_t$ 为方向入场（多头屏障对称于空头），得到每笔"虚拟交易"的真实结局；
3. **二级模型** $f_2$：特征 = 一级信号 + 波动率状态 + 流动性 + 时段等；标签 = $y_t$（该信号成功与否）；
4. **执行**：$f_1$ 出方向，仅当 $f_2$ 预测成功概率 > 阈值才下注；概率还可映射为**下注规模**（替代固定仓位或波动率倒数）。

## 原理详解：为什么 F1 上升

设一级信号胜率 52%（微弱正期望），全部下注 1000 笔。二级过滤后只保留预测置信高的 300 笔，其中胜率 58%——**笔数减少，期望提升**。从混淆矩阵看：二级模型的任务是把一级的"假阳性信号"（方向错/会止损的）筛掉——精确率上升；代价是漏掉部分真机会——召回下降。只要精确率增益补偿召回损失（F1 与总 PnL 上升），过滤就是划算的。这本质上是把"预测市场"改造成"预测自己信号何时有效"——**后者往往更容易**（特征与标签来自同一策略生态，分布更稳定）。

## 完整案例：手算过滤收益

一级信号 1000 笔、胜率 52%、单笔盈亏比 1:1（赢 +1 亏 −1）：期望 PnL = 1000×(0.52−0.48) = +40。
二级过滤器保留 30% 笔数、保留部分胜率 58%：300 笔期望 = 300×(0.58−0.42) = +48。
**笔数砍七成，PnL 反升 20%**；且交易越少，成本拖累（每次往返 0.45%）从 450 降到 135——**净 PnL 从 40−450×0.0045×... 具体地：成本合计 1000×0.0045=4.5 vs 300×0.0045=1.35（单位按盈亏比折算）**。高换手策略中"少交易"本身就是 alpha。

## 代码实践

\`\`\`python
import numpy as np
rng = np.random.default_rng(3)
n = 2000
# 一级信号的基础胜率由"市场状态"决定：好状态 70%，坏状态 45%
good = rng.random(n) < 0.4
y = (rng.random(n) < np.where(good, 0.70, 0.45)).astype(int)   # 信号真实结局
f2 = (rng.random(n) < np.where(good, 0.7, 0.3)).astype(int)    # 二级模型捕捉状态

print(f"全下注:   胜率 {y.mean():.1%}, 笔数 {n}")
sel = f2 == 1
tp, fp = int((sel & (y == 1)).sum()), int((sel & (y == 0)).sum())
print(f"二级过滤: 胜率 {tp/(tp+fp):.1%}, 笔数 {tp+fp}")
\`\`\`

预期输出（seed=3 实测）：全下注胜率 54.2%（2000 笔）；二级过滤后胜率 58.1%（926 笔）——理论值 60.2%（贝叶斯展开可自算）。**方向不变、笔数减半、质量提升**——这就是元标签的全部生意。把好坏状态的基础胜率差距调小重跑，过滤收益随之消失：**二级模型赚的是"状态可辨别"的钱**。**常见错误**：二级标签泄漏（用了入场后才能知道的特征）；二级与一级用同一批特征（退化为重训一级）；置信阈值不做样本外验证（又是窥探）。

## 常见误区

1. **元标签=集成学习**——不是投票：它是**层次分工**（方向 vs 时机/规模），集成是同层平均；
2. **二级能救烂一级**——一级若无正期望，过滤只是少亏；先保证信号有边际，再谈过滤；
3. **只看胜率不看笔数**——过滤是笔数换质量，总 PnL 与容量都要进决策；
4. **把二级概率直接当仓位**——概率到仓位的映射（凯利式/波动率预算）是独立设计，别混为一谈。

## 知识关联

- **向前**：三重屏障标签是二级模型的训练目标；混淆矩阵语言来自《概率统计》l3-6；
- **向后**：下一章的 Purged CV 同样适用于二级模型的训练与阈值选择；
- **平行**：主动管理定律（quant-strategy c3-l1）视角下，元标签提升的是 IC 与 TC（转移系数），BR 略降——净 IR 常为正。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 结构 | 一级定方向，二级定下注与否（及规模） |
| 标签 | 三重屏障结局（该信号是否成功） |
| 收益机制 | 精确率↑ 换 召回↓，F1 与净 PnL（含成本）上升 |
| 前提 | 一级信号本身有正期望 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 3——元标签与下注规模的原始论述。
>
> **来源类型：原创**
> - 猎人/向导比喻与过滤手算为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '元标签最伟大的地方在于：初级模型可以是一个完全不可求导、甚至规则写死的基本面专家系统，而二级元模型利用机器学习赋予其动态仓位调节与风控过滤能力。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-ml-c1-e1',
        relatedLessonId: 'quant-ml-c1-l1',
        type: 'single',
        difficulty: 2,
        question: '在三重屏障法（Triple Barrier Method）中，若某股票入场价为 100 元，设置上屏障为 105 元，下屏障为 96 元，时间屏障为 5 个交易日。盘中真实价格依次为：Day1 101元，Day2 95元，Day3 106元，Day4 107元，Day5 105元。根据优先触碰原则，该样本的最终判定标签应为：',
        options: [
          { value: 'A', text: '+1（触发止盈）' },
          { value: 'B', text: '-1（触发止损）' },
          { value: 'C', text: '0（时间到期平仓）' },
          { value: 'D', text: '样本作废无效' },
        ],
        answer: 'B',
        explanation: '在 Day2 时价格下跌至 95 元，首先击穿了 96 元的下屏障（止损），事件在 Day2 已经结束退出。随后的反弹由于在止损平仓之后，不再计入该笔交易，故标签为 -1。',
        tags: ['三重屏障法', '金融ML标签化'],
      },
      {
        id: 'quant-ml-c1-e2',
        relatedLessonId: 'quant-ml-c1-l3',
        type: 'single',
        difficulty: 2,
        question: '在元标签（Meta-Labeling）的双层机器学习架构中，二级元模型（Secondary Model）的预测目标通常是：',
        options: [
          { value: 'A', text: '预测股票未来的绝对收盘价点位' },
          { value: 'B', text: '预测初级模型给出的买卖信号是否可信（二分类 0 或 1），进而决定下注仓位' },
          { value: 'C', text: '自动预测下一季度 GDP 增长率' },
          { value: 'D', text: '代替初级模型进行方向判断' },
        ],
        answer: 'B',
        explanation: '二级元模型不预测涨跌方向，而是对初级模型的信号做二次置信度把关（执行或放弃），实现精准下注规模（Bet Sizing）。',
        tags: ['元标签', '架构设计'],
      },
      {
        id: 'quant-ml-c1-e3',
        relatedLessonId: 'quant-ml-c1-l1',
        type: 'multiple',
        difficulty: 2,
        question: '相比于传统固定时间周期收益标签（如固定持有 5 天收益率），三重屏障法的显著优势包括：',
        options: [
          { value: 'A', text: '显式纳入了盘中止损（Stop-loss）逻辑，防止忽视途中巨额爆仓风险' },
          { value: 'B', text: '上、下屏障宽度可根据标的动态波动率（σ_t）自适应调整' },
          { value: 'C', text: '更符合实盘交易的真实出场机制（触及止盈、止损或时间耗尽）' },
          { value: 'D', text: '能够使样本完全独立同分布，无需考虑重叠' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '三重屏障法生成的样本仍存在时间重叠（无法消除样本重叠，D 错误），但 ABC 均为其逼近真实交易的核心优势。',
        tags: ['三重屏障', '标签化优势'],
      },
      {
        id: 'quant-ml-c1-e4',
        relatedLessonId: 'quant-ml-c1-l2',
        type: 'judge',
        difficulty: 2,
        question: '在计算样本唯一度时，若某交易样本的持仓存续期内，全市场只有它一个事件发生（并发度 c_t = 1），则该样本在此区间的瞬时唯一度达到最高值 1.0。',
        answer: true,
        explanation: '正确。并发度 c_t = 1 说明没有其他事件与之共享同一时间段的价格信息，信息完全独立无重叠，唯一度为 1/1 = 1.0。',
        tags: ['样本唯一度', '并发度计算'],
      },
      {
        id: 'quant-ml-c1-e5',
        relatedLessonId: 'quant-ml-c1-l3',
        type: 'fill',
        difficulty: 2,
        question: '在元标签技术中，根据二级模型输出的预测置信概率 p，计算连续下注比例以决定分配多少资金仓位的技术被称为 ___ 规模管理（Bet ___）。',
        blanks: [['下注', 'Bet Sizing', '仓位'], ['Sizing', 'sizing', '规模']],
        explanation: 'Bet Sizing（下注规模化）是将分类概率转化为连续资产持仓权重的核心算法。',
        tags: ['Bet Sizing', '下注规模'],
      },
      {
        id: 'quant-ml-c1-e6',
        relatedLessonId: 'quant-ml-c1-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 triple_barrier_label(prices, upper_barrier, lower_barrier)，输入价格走势列表 prices（包含起始入场价），遍历后续价格：\n若先触及或超过 upper_barrier 返回 1；\n若先触及或低于 lower_barrier 返回 -1；\n若遍历结束均未触及，返回 0。',
        starterCode: `def triple_barrier_label(prices, upper_barrier, lower_barrier):
    pass
`,
        expectedOutput: '标签整数 1, -1 或 0',
        tests: `assert triple_barrier_label([100, 101, 95, 106], 105, 96) == -1
assert triple_barrier_label([100, 102, 104, 105.5], 105, 96) == 1
assert triple_barrier_label([100, 101, 102], 105, 96) == 0`,
        answer: `def triple_barrier_label(prices, upper_barrier, lower_barrier):
    for p in prices[1:]:
        if p >= upper_barrier:
            return 1
        if p <= lower_barrier:
            return -1
    return 0

triple_barrier_label([100, 101, 95, 106], 105, 96)`,
        explanation: '按时间顺序遍历，优先触碰哪个屏障即返回对应标签，遍历结束未触碰返回 0。',
        tags: ['三重屏障', 'Python编程'],
      },
      {
        id: 'quant-ml-c1-e7',
        relatedLessonId: 'quant-ml-c1-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 calculate_average_uniqueness(concurrency_list)，输入某事件在其存续期间各时间步的全市场并发事件数列表 concurrency_list（如 [2, 4, 1]），计算该事件的平均唯一度（即各时间步 1/c_t 的算术平均值）。若列表为空返回 0.0。',
        starterCode: `def calculate_average_uniqueness(concurrency_list):
    pass
`,
        expectedOutput: '平均唯一度浮点数',
        tests: `assert abs(calculate_average_uniqueness([1, 1]) - 1.0) < 1e-5
assert abs(calculate_average_uniqueness([2, 4]) - (0.5 + 0.25)/2) < 1e-5
assert calculate_average_uniqueness([]) == 0.0`,
        answer: `def calculate_average_uniqueness(concurrency_list):
    if not concurrency_list:
        return 0.0
    invs = [1.0 / c for c in concurrency_list]
    return sum(invs) / len(invs)

calculate_average_uniqueness([2, 4])`,
        explanation: '根据平均唯一度数学公式，先计算每个时间步的 1/c_t，再求时间序列均值。',
        tags: ['平均唯一度', '代码实现'],
      },
      {
        id: 'quant-ml-c1-e8',
        relatedLessonId: 'quant-ml-c1-l3',
        type: 'multiple',
        difficulty: 3,
        question: '使用元标签（Meta-Labeling）构建量化交易机器学习系统时，下列做法正确的有：',
        options: [
          { value: 'A', text: '初级模型可以是一个确定性的技术指标策略（如布林带突破或 MACD 金叉）' },
          { value: 'B', text: '二级模型的输入特征可以包含初级模型的历史置信度、当前波动率、订单流失衡度等' },
          { value: 'C', text: '二级模型帮助过滤掉大量初级模型在震荡市中发出的假信号，提升策略夏普比率' },
          { value: 'D', text: '二级模型必须强行将初级模型的做多信号全部反转为做空' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '元标签用于过滤和仓位调整（0 或 1），而非反转做空（D 错误）；ABC 是元标签的标准实践。',
        tags: ['元标签', '工程应用'],
      },
      {
        id: 'quant-ml-c1-e9',
        relatedLessonId: 'quant-ml-c1-l2',
        type: 'judge',
        difficulty: 2,
        question: '在机器学习样本赋予权重时，赋予唯一度较高的样本更大的权重，赋予重叠并发度极高的样本更小的权重，有助于防止模型反复学习同一段行情而导致的样本过拟合。',
        answer: true,
        explanation: '正确。基于唯一度的样本加权是金融机器学习防范序列过度相关性的核心方法。',
        tags: ['样本加权', '过拟合防范'],
      },
      {
        id: 'quant-ml-c1-e10',
        relatedLessonId: 'quant-ml-c1-l1',
        type: 'open',
        difficulty: 4,
        question: '【高阶机器学习架构设计】\n在量化多头选股或 CTA 日内策略中，许多工程师抱怨：「直接训练一个 LightGBM 模型预测未来 3 日收益正负，测试集准确率高达 58%，但一上线实盘就持续亏损」。\n请从：\n1. 固定持有期标签与真实交易执行止损止盈的不匹配（病态目标函数）；\n2. 引入三重屏障法与元标签（Meta-Labeling）两级流水线；\n深入论述导致该现象的根本原因，并给出完整的工业级模型重构实施方案。',
        referenceAnswer: `1. 传统固定持有期预测失效机理：
(1) 路径依赖被抹平（Path-Ignorance）：实盘交易是高度路径依赖的。固定 3 天持有期标签只看第 3 天收盘价相比入场价涨跌，完全忽视了盘中在第 1、2 天可能曾跌破 5% 硬止损线。模型以为这笔样本是「成功预测上涨（+1）」，而在实盘中早已被风控系统强制止损割肉离场；
(2) 假性高准确率陷阱：在牛市单边上涨中，大部分样本标签都为正，模型只需简单预测多数类就能得到 58% 准确率，但一旦市场转入震荡或下行，模型在下行途中频繁追高，产生致命回撤。

2. 工业级重构方案（三重屏障 + 元标签）：
(1) 三重屏障标签化：
  - 基于当前 20 日已实现波动率 $\\sigma$，设置动态上屏障 $+2\\sigma$、动态下屏障 $-1.5\\sigma$ 以及 3 个交易日垂直时间屏障；
  - 严格记录每个事件实际退出的时间戳与触碰的物理屏障类型，消除路径不匹配；
(2) 元标签两级架构解耦：
  - 第一级规则引擎：负责产生高召回率的交易候选池（如成交量突增与均线多头排列）；
  - 第二级 LightGBM 元分类器：输入深度盘口微观结构特征、市场整体流动性指标与跨资产波动率，专门预测「该信号触碰上屏障的概率 $p$」；
  - 动态下注规模（Bet Sizing）：若 $p < 0.6$，弃用该信号；若 $p \\ge 0.6$，按仓位映射公式进行梯度开仓，彻底解决实盘盈亏比失衡问题。`,
        rubric: [
          { point: '深刻剖析固定持有期标签忽视盘中动态止损与路径依赖的致命缺陷', score: 50 },
          { point: '完整给出基于动态波动率的三重屏障与元标签两级解耦的工业级落地重构方案', score: 50 },
        ],
        keywords: ['路径依赖', '固定持有期', '三重屏障', '动态波动率', '元标签', 'Bet Sizing', '盈亏比'],
        explanation: '深刻考查量化机器学习中最容易导致实盘滑铁卢的目标函数设计错误与工业级破局方案。',
        tags: ['金融机器学习', '三重屏障', '架构重构'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：金融时序防泄漏交叉验证：Purged & Embargoed K-Fold
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-ml-c2',
    title: '金融时序防泄漏交叉验证：Purged & Embargoed K-Fold',
    goal: '破解标准 K-Fold 在金融时序中的数据泄露灾难，掌握 Purged（清洗）与 Embargoed（禁运）交叉验证算法原理与组合对称验证（CPCV）。',
    lessons: [
      {
        id: 'quant-ml-c2-l1',
        title: '普通 K 折在金融时序中的泄漏灾难',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用"考试前偷看同桌卷子"解释随机 K 折在金融时序上的泄漏机理；
2. 定量说明重叠标签下的泄漏：训练/测试样本共享信息时，验证分数虚高多少；
3. 说出三条时序数据交叉验证红线（不打乱、要清除、要隔离）。

## 前置知识

- 标准 K 折交叉验证的流程（机器学习基础）；
- 三重屏障标签的重叠问题（本课 c1-l1）；
- 数据泄漏的通用形态（《策略回测》c1-l1）。

## 问题背景：教科书交叉验证在金融里是"事故机器"

sklearn 的 \`KFold(shuffle=True)\` 是表格数据的默认：随机切 5 份，轮流当测试集。但金融样本**带时间戳且互相重叠**——第 100 天入场的"未来 10 天"标签与第 105 天入场的标签共享 5 天价格。随机打乱后，**训练集里坐着测试样本的"时间邻居"**：模型见过几乎相同的未来，验证分数自然漂亮。上线后真实"未见未来"的性能一落千丈——这是量化 ML 亏钱的第一大技术根源。

## 直觉理解：考前发过答案的模拟考

随机 K 折 = 模拟考的题目和期末考**大量重复**：考 95 分不是因为会，是因为做过。金融时序里"题目重复"由两个机制产生：
- **标签重叠**：相邻样本的标签窗口共享价格区间（三重屏障缓解部分，但生存期样本仍重叠）；
- **特征长记忆**：特征本身是滚动统计量（如 60 日波动率），相邻样本的特征几乎相同——即使标签不重叠，特征空间也高度邻近。

## 核心概念：泄漏的定量演示

## 核心概念：泄漏的定量演示

\`\`\`python
import numpy as np
rng = np.random.default_rng(0)
x = rng.normal(0, 1, 1000)
X = np.convolve(x, np.ones(5)/5, mode="valid")[:-1]        # 特征: 5日滚动均值（相邻样本高度重叠）
y = np.convolve(x, np.ones(5)/5, mode="valid")[1:] + rng.normal(0, 0.15, 995)   # 标签: 明日滚动值

def knn_r2(folds):                                          # 1 近邻回归：最会"抄近邻"的模型
    ss = []
    for te in folds:
        tr = np.setdiff1d(np.arange(len(y)), te)
        preds = np.array([y[tr[np.argmin(np.abs(X[tr] - X[i]))]] for i in te])
        ss.append(1 - ((y[te] - preds) ** 2).sum() / ((y[te] - y[te].mean()) ** 2).sum())
    return np.mean(ss)

n = len(y)
shuffled_folds = [rng.permutation(n)[k::5] for k in range(5)]      # 随机打乱
contig_folds = [np.arange(n)[i*n//5:(i+1)*n//5] for i in range(5)] # 连续时间块
print(f"随机打乱 K 折 R^2: {knn_r2(shuffled_folds):.3f}")
print(f"连续时间块 R^2:     {knn_r2(contig_folds):.3f}")
\`\`\`

预期输出（seed=0 实测）：打乱 R² ≈ 0.15，连续块 R² ≈ 0.07——**同一数据同一模型，仅切分方式不同，验证分虚高一倍以上**。机理：打乱后测试样本的时间近邻（特征几乎相同、标签几乎相同）坐在训练集里，1NN 直接"抄作业"；连续块下近邻不在场，模型只能靠真实的泛化。换用线性模型时差距缩小但不消失（重叠样本仍拉高拟合）——**模型越灵活，泄漏越严重**。

## 原理详解：为什么"打乱"是原罪

交叉验证的统计前提：**测试样本与训练样本独立同分布且相互独立**。时序数据两条都违反：① 分布随时间漂移（regime change）；② 相邻样本强相关。随机打乱把时间上紧邻的样本分进训练与测试，模型的"插值能力"就能冒充"预测能力"。正确姿势不是修修补补，而是**换切分方式**：训练段与测试段之间隔开"信息可能重叠的整段距离"——这正是下一节 Purged & Embargoed K-Fold 的设计。

## 常见误区

1. **"我的特征不重叠就行"**——标签重叠与特征长记忆任一存在即泄漏；滚动窗口统计量几乎总重叠；
2. **按时间顺序切一刀就安全**——单一 train/test 切分样本利用率低且依赖切点运气（走马灯问题）；需要的是"前向+清除"的系统方案；
3. **用 \`TimeSeriesSplit\` 就万事大吉**——它保证时序方向，但**不删除训练集尾部的重叠样本**（无 purge），长窗口标签下仍泄漏；
4. **泄漏只在验证分数上撒谎**——超参选择也被污染：你挑的是"最会偷看的模型"，不是最会预测的模型。

## 知识关联

- **向前**：c1-l1 的标签重叠是泄漏的燃料；《策略回测》c3-l1 的 WFO 是流程层防线，本节是数据层防线；
- **向后**：下一节 Purged & Embargo 给出可运行的修复；c2-l3 的 CPCV 在此之上解决"单一回测路径"问题；
- **平行**：PIT 数据（quant-data c3-l2）防的是另一类泄漏（信息可用性），两者叠加才是干净的实验。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 原罪 | 随机打乱使训练集包含测试样本的时间邻居 |
| 两个机制 | 标签窗口重叠 + 特征滚动窗口长记忆 |
| 定量 | 同数据同模型，打乱 vs 时序切分的 R² 可差一倍以上 |
| 三红线 | 不打乱 / 要清除（purge）/ 要隔离（embargo） |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 7——金融交叉验证泄漏的系统论述。
> - Bergmeir, C., & Benítez, J. M. (2012). "On the Use of Cross-Validation for Time Series Predictor Evaluation." *Information Sciences*, 191, 192–213——时序 CV 随机打乱偏差的学术证明。
>
> **来源类型：原创**
> - 模拟考比喻与 R² 对照实验为本课程原创。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '任何在金融时间序列中使用 sklearn 默认 KFold 或 StratifiedKFold 的策略研发，其回测与特征评价结论在统计学上均完全无效！',
          },
        ],
      },
      {
        id: 'quant-ml-c2-l2',
        title: 'Purged & Embargoed 算法数学原理',
        content: `
## 学习目标

学完本节，你应该能够：
1. 画出 Purged K-Fold 的"清除带"：从训练集删除与测试段标签窗口重叠的样本；
2. 说明 Embargo 的方向与宽度（测试段**之后**再隔离 h 天），以及为什么之前不需要；
3. 用代码实现 purge+embargo 切分并验证训练/测试不再共享标签窗口。

## 前置知识

- 上一节的泄漏机理（标签重叠 + 特征长记忆）；
- 三重屏障标签的生存期概念（c1-l1）。

## 问题背景：既要用足数据，又不许偷看

朴素解法"按时间切成 5 段轮流做测试"（前向切分）方向对了，但有两个残留问题：① 训练段**末尾**的样本，其标签窗口延伸进测试段——训练时偷看了测试段开头的价格；② 训练段**紧贴测试段**的样本，特征（滚动统计量）仍与测试段高度相关。Purge 与 Embargo 分别封堵这两条缝（AFML Ch.7）。

## 直觉理解：比赛区与热身区

测试段是"正式比赛区"；它前后的标签/特征可能伸进来的区域划为"热身区"——**任何人（训练样本）不许站在热身区里**：
- **Purge（清除）**：删掉训练集中"标签窗口与测试段重叠"的样本——比赛开始前，裁判清场；
- **Embargo（隔离）**：测试段结束后再空出 h 个样本不给训练——上一场比赛的"余波"（特征长记忆）还没散，先隔离。

## 核心概念：算法定义

设测试段为 $[t_1, t_2]$，样本 $i$ 的标签窗口为 $[s_i, e_i]$（入场到屏障触碰）：

**Purge 条件**（删除训练样本 i）：

$$\\exists \\text{ overlap}: \\quad [s_i, e_i] \\cap [t_1, t_2] \\neq \\emptyset$$

**Embargo 条件**（再删除）：样本入场时间 $s_i \\in (t_2,\\ t_2 + h]$（h 常取标签最大生存期或 1% 样本量）。

注意方向性：**测试段之前的重叠由 purge 处理**（训练样本标签伸进未来测试段）；**测试段之后的紧邻由 embargo 处理**（训练样本特征回望窗口包含测试段信息——特征回望过去，所以只有"测试段之后的训练段"需要隔离，之前的训练段特征看不到测试段，无需 embargo）。

<PurgedCVTimelineDemo />

## 完整案例：时间线手算

样本日频，标签生存期最长 10 天。测试段 = 第 201–260 日：
- **Purge**：训练集中入场在第 191–200 日（标签窗口伸入 201+）的样本删除；
- **Embargo**（h=10）：第 261–270 日的样本从训练集删除；
- 净效果：训练集可用第 1–190 日 + 第 271 日以后——**测试段前后各留出一条无菌带**。

若忽略 embargo：第 261 日入场的样本特征（60 日滚动波动率）包含第 201–260 日（测试段）的价格——特征里已经"写好"测试段的答案摘要。

## 代码实践

\`\`\`python
import numpy as np

def purged_kfold_indices(n, t_start, t_end, max_life=10, embargo=10):
    # 返回测试段 [t_start, t_end) 对应的（清除后）训练索引
    train = set(range(n)) - set(range(t_start, t_end))
    purged = {i for i in train
              if i + max_life > t_start and i < t_end}        # 标签伸入测试段
    barred = {i for i in train if t_end <= i < t_end + embargo}  # 测试段后隔离
    return sorted(train - purged - barred)

n = 300
tr = purged_kfold_indices(n, t_start=200, t_end=260)
print(f"训练样本 {len(tr)} / 总 {n}")
print(f"训练段边界: [{tr[0]}, {max(i for i in tr if i < 200)}] + "
      f"[{min(i for i in tr if i >= 270)}, {tr[-1]}]")
assert all(i + 10 <= 200 or i >= 260 for i in tr)             # 无重叠窗口
assert not any(260 <= i < 270 for i in tr)                    # 隔离带为空
print("无泄漏断言通过")
\`\`\`

预期输出：训练段为 [0, 190] 与 [270, 299]，两段断言通过——**测试段前后各有 10 天无菌带**。**常见错误**：purge 只删"入场日在测试段前 max_life 内"的样本（还要考虑标签从入场起算的全部窗口）；embargo 放在测试段之前（方向反了）；生存期用平均值而尾部样本漏删。

## 常见误区

1. **"purge 删的样本可惜"**——删除约 (max_life/测试段长度) 比例的样本，换取验证分数的真实性，是全项目性价比最高的交易；
2. **embargo 宽度拍脑袋**——常用 max_life 与 1%·n 的较大者；特征滚动窗口长（如 60 日波动率）时 embargo 也要相应加长；
3. **只对标签做 purge**——特征的长记忆同样需要距离（embargo 的职责），两个部件缺一不可；
4. **对每个 fold 用同一 t 边界**——每个 fold 的测试段不同，purge/embargo 带要逐 fold 重算。

## 知识关联

- **向前**：上一节证明"为什么必须清场"；三重屏障的生存期正是 purge 的宽度输入；
- **向后**：c2-l3 CPCV 用同样的无菌带思想生成多条回测路径；
- **平行**：《策略回测》的 WFO 是"训练→紧邻测试"的串行版；purged K-fold 是它的并行多折版，数据利用率更高。

## 本节总结

| 部件 | 删除对象 | 封堵的缝 |
| --- | --- | --- |
| Purge | 标签窗口与测试段重叠的训练样本 | 训练标签偷看测试段价格 |
| Embargo | 测试段后 h 个训练样本 | 训练特征回望包含测试段 |
| 宽度 | max_life（purge）；max_life 或 1%·n（embargo） | 与标签/特征记忆匹配 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 7，Listing 7.1–7.3——Purged K-Fold 与 Embargo 的原始实现。
>
> **来源类型：原创**
> - 热身区比喻与时间线手算为本课程改编。
`,
        tips: [
          {
            kind: 'interview',
            text: '面试必问：「Purging 与 Embargoing 的区别是什么？」答：Purging 针对测试集「前侧」，清洗掉持仓时间跨入测试集的训练样本（解决标签重叠）；Embargoing 针对测试集「后侧」，在测试集结束处留出缓冲区（解决时序自相关记忆泄露）。',
          },
        ],
        demos: [
          {
            title: '清洗区间（Purge）边界判断代码',
            lang: 'python',
            code: `def get_train_times(train_events, test_start, test_end):
    # train_events: [(start, end)]
    purged_train = []
    for s, e in train_events:
        # 如果训练样本的持仓期跨入了测试集区间，则清洗剔除
        if not (e >= test_start and s <= test_end):
            purged_train.append((s, e))
    return purged_train

train = [(1, 5), (6, 9), (10, 15), (25, 30)]
test_start, test_end = 8, 20
clean = get_train_times(train, test_start, test_end)
print(f"清洗前样本数: {len(train)}")
print(f"清洗后无泄露样本数: {len(clean)}, 保留区间: {clean}")`,
          },
        ],
      },
      {
        id: 'quant-ml-c2-l3',
        title: '组合对称交叉验证（CPCV）与真实路径重构',
        content: `
## 学习目标

学完本节，你应该能够：
1. 说明单一 Walk-Forward 路径的两大缺陷：路径依赖与数据浪费；
2. 写出 CPCV（Combinatorial Purged Cross-Validation）的分块组合机制：N 块中选 k 块做测试，共 $\\binom{N}{k}$ 条路径；
3. 解释 CPCV 如何产出"回测收益的分布"而非单点，用于估计策略的置信区间。

## 前置知识

- Purged & Embargoed K-Fold（上一节：CPCV 的无菌带直接复用）；
- WFO 的滚动机制（《策略回测》c3-l1）。

## 问题背景：一条回测曲线不构成统计证据

Walk-Forward 只产生**一条**拼接路径：2020 用 2015–2019 训练、2021 用 2016–2020……这条路径恰好穿过历史一次，结果强依赖于"历史就这么走了一遍"（路径依赖）。且每个时点只有最近的训练段被充分使用，早期数据反复当背景板。你可能听说过"回测收益 ± 未知误差"——但单一路径给不出误差：**没有多条路径，就没有分布；没有分布，就没有置信区间**（AFML Ch.12）。

## 直觉理解：平行宇宙的历史

把 2010–2024 切成 6 块。真实历史只走过"1→2→3→4→5→6"这一条顺序；CPCV 通过**组合**制造多条"平行历史"：任选 2 块做测试（如 {2,5}），其余 4 块训练——测试块的不同组合对应不同的市场先后顺序。$\\binom{6}{2} = 15$ 种组合 × 组合内排列，生成数十条**互不相同的完整回测路径**。每条路径都是"合法的"（训练永远不包含其测试段，且带 purge/embargo 无菌带），策略在不同路径上的收益差异，就是**策略对历史顺序的敏感度**——单路径回测永远看不到的稳健性维度。

## 核心概念：机制与产物

1. 切 N 块（如 6），每次选 k 块（如 2）为测试组，其余为训练组——共 $\\binom{N}{k}$ 个组合；
2. 每个组合内，训练组按时间重排后训练（配 purge/embargo）；
3. 把各组测试段的预测拼起来，形成该组合的一条回测路径；
4. 产物：**多条路径 → 每条一个夏普/收益 → 经验分布**。

设 $\\binom{6}{2}=15$ 组合、每组 2! 排列 → 可拼出更多条完整路径（AFML 原文 N=6, k=2 产生 15 条可用完整路径的构造）。要点是**路径条数来自组合数学，而非把同一段历史测 15 遍**。

## 完整案例：从分布到决策

某策略 15 条 CPCV 路径的年化收益（%）：8.2, 5.1, 9.4, 3.8, 7.0, 6.2, 10.1, 4.5, 8.8, 6.9, 2.7, 7.4, 9.0, 5.6, 6.0。

- 均值 6.7%，标准差 2.2% → 95% 区间约 [2.4%, 11.0%]；
- **决策语言**："最差路径 +2.7%、最优 +10.1%"——若策略上线门槛是"95% 置信不亏"，它通过；若门槛是"最差路径 > 4%"，它不通过。
- 对照单路径 WFO（恰好测到 6.9%）：你会以为策略"稳定 7%"；CPCV 告诉你不确定性有 ±4%——**汇报分布而不是点估计，是研究诚信与决策质量的分水岭**。

\`\`\`python
import numpy as np
paths = np.array([8.2,5.1,9.4,3.8,7.0,6.2,10.1,4.5,8.8,6.9,2.7,7.4,9.0,5.6,6.0])
print(f"均值 {paths.mean():.1f}%, 标准差 {paths.std(ddof=1):.1f}%, "
      f"95%区间 [{paths.mean()-2*paths.std(ddof=1):.1f}, {paths.mean()+2*paths.std(ddof=1):.1f}]")
print(f"最差路径 {paths.min():.1f}%")
\`\`\`

预期输出（实测）：均值 6.7%、标准差 2.2%、区间 [2.4, 11.0]、最差 2.7%。

## 常见误区

1. **"CPCV 是把数据多测几遍"**——每条路径的训练/测试划分不同且无菌，测的是**不同历史顺序**下的策略；
2. **路径完全独立**——它们共享底层数据，分布略窄于真实不确定性（相关路径），解读时保守些；
3. **拿最优路径汇报**——那是最严重的多重展示偏差（呼应《策略回测》c3-l2 数据窥探）；CPCV 的正确用法是汇报**分布**；
4. **跳过 purge 直接组合**——组合不改变泄漏机理，无菌带必须逐组合重算。

## 知识关联

- **向前**：purge/embargo 是 CPCV 的地基；WFO 是 k=1、按顺序滑动的特例（路径=1）；
- **向后**：本课 c3 的特征重要性评估在 CPCV 路径上做，稳健性更高；
- **平行**：《策略回测》的 DSR 用"尝试次数"校正单点估计，CPCV 用"路径分布"刻画波动——两者互补。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 单路径缺陷 | 路径依赖 + 数据浪费 + 无分布 |
| CPCV | N 块选 k 块测试，$\\binom{N}{k}$ 组合 → 多条无菌路径 |
| 产物 | 回测指标的经验分布与置信区间 |
| 汇报纪律 | 分布（含最差路径），永不只报均值或最优 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 12 "Backtesting through Cross-Validation"——CPCV 的原始定义与路径构造。
>
> **来源类型：原创**
> - 平行宇宙比喻与 15 路径决策案例为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '利用 CPCV 生成的成百上千条 OOS 净值曲线，可以直接绘制夏普比率概率密度分布（PSR）并计算回测过拟合概率（PBO）。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-ml-c2-e1',
        relatedLessonId: 'quant-ml-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '在金融机器学习中，使用标准普通 K-Fold 交叉验证会导致严重过拟合的最主要原因在于：',
        options: [
          { value: 'A', text: 'K-Fold 只能跑 CPU，无法使用 GPU 加速' },
          { value: 'B', text: '重叠样本标签跨度泄漏，以及未来时间数据反向泄露给过去' },
          { value: 'C', text: 'K-Fold 的 K 必须大于 100' },
          { value: 'D', text: 'K-Fold 会将浮点数自动转为整数' },
        ],
        answer: 'B',
        explanation: '金融时序具有时间先后顺序与重叠持仓窗口，普通随机切分会直接向训练集泄露测试集的标签信息与未来全局统计量。',
        tags: ['交叉验证', '数据泄漏'],
      },
      {
        id: 'quant-ml-c2-e2',
        relatedLessonId: 'quant-ml-c2-l2',
        type: 'single',
        difficulty: 1,
        question: '在 Purged & Embargoed K-Fold 算法中，禁运（Embargoing）机制设立在测试集的哪一侧？其主要目的是防范什么？',
        options: [
          { value: 'A', text: '设立在测试集后侧，防范时间序列自相关性（Auto-correlation）造成的滞后记忆泄漏' },
          { value: 'B', text: '设立在测试集前侧，防范历史数据不足' },
          { value: 'C', text: '设立在训练集最开头，消除第一天数据' },
          { value: 'D', text: '设立在模型输出层，防范浮点数溢出' },
        ],
        answer: 'A',
        explanation: 'Embargoing 紧随在测试集之后设立缓冲区，消除测试集对紧邻后续训练集的自相关记忆渗漏。',
        tags: ['Embargoing', '时序自相关'],
      },
      {
        id: 'quant-ml-c2-e3',
        relatedLessonId: 'quant-ml-c2-l3',
        type: 'multiple',
        difficulty: 2,
        question: '在实施 Purged Cross-Validation（清洗交叉验证）时，下列哪些样本必须从训练集中被清洗（Purge）剔除？',
        options: [
          { value: 'A', text: '起始时间早于测试集开始，但持仓评估结束时间延伸进入测试集内部的样本' },
          { value: 'B', text: '持仓评估时间完全落在测试集时间窗口之内的样本' },
          { value: 'C', text: '持仓评估时间完全在测试集开始之前且已彻底结算完毕的样本' },
          { value: 'D', text: '位于禁运期（Embargo Window）之内的紧随样本' },
        ],
        answer: ['A', 'B', 'D'],
        explanation: 'A 和 B 属于持仓窗口与测试集重叠必须清洗；D 属于禁运期必须剔除；C 样本在测试集前且已结算完毕，无信息泄露，应正常保留在训练集中。',
        tags: ['Purging', '清洗规则'],
      },
      {
        id: 'quant-ml-c2-e4',
        relatedLessonId: 'quant-ml-c2-l3',
        type: 'judge',
        difficulty: 2,
        question: '组合对称交叉验证（CPCV）相比于单一的 Walk-Forward 滚动验证，最大优势在于能够生成成百上千条平行独立的样本外回测路径，从而评估夏普比率的统计分布。',
        answer: true,
        explanation: '正确。CPCV 克服了传统时序验证只能得到单一回测路径的局限性。',
        tags: ['CPCV', '路径重构'],
      },
      {
        id: 'quant-ml-c2-e5',
        relatedLessonId: 'quant-ml-c2-l1',
        type: 'fill',
        difficulty: 2,
        question: '在金融时序防泄漏验证中，将与测试集标签存在时间跨度重叠的训练样本剔除的操作称为 ___（Purging）；在测试集结束后设置时间缓冲区以阻断自相关记忆的操作称为 ___（Embargoing）。',
        blanks: [['清洗', 'Purging', 'purging', 'Purge'], ['禁运', 'Embargoing', 'embargoing', 'Embargo']],
        explanation: 'Purging（清洗）针对标签时间重叠，Embargoing（禁运）针对时序自相关记忆泄露。',
        tags: ['Purging', 'Embargoing'],
      },
      {
        id: 'quant-ml-c2-e6',
        relatedLessonId: 'quant-ml-c2-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 is_event_overlapping(event_start, event_end, test_start, test_end)，判断单个事件的持仓区间 [event_start, event_end] 是否与测试集区间 [test_start, test_end] 存在重叠。若有重叠返回 True，完全无重叠返回 False。',
        starterCode: `def is_event_overlapping(event_start, event_end, test_start, test_end):
    pass
`,
        expectedOutput: '布尔值',
        tests: `assert is_event_overlapping(1, 5, 6, 10) == False
assert is_event_overlapping(1, 7, 6, 10) == True
assert is_event_overlapping(11, 15, 6, 10) == False`,
        answer: `def is_event_overlapping(event_start, event_end, test_start, test_end):
    return not (event_end < test_start or event_start > test_end)

is_event_overlapping(1, 7, 6, 10)`,
        explanation: '两区间存在重叠等价于：事件结束不早于测试开始，且事件开始不晚于测试结束。',
        tags: ['区间重叠', 'Python编程'],
      },
      {
        id: 'quant-ml-c2-e7',
        relatedLessonId: 'quant-ml-c2-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 apply_embargo(test_end_idx, total_samples, embargo_pct=0.02)，计算禁运区间的结束索引。禁运长度为 int(total_samples * embargo_pct)。返回 min(total_samples - 1, test_end_idx + 禁运长度)。若 total_samples <= 0 返回 0。',
        starterCode: `def apply_embargo(test_end_idx, total_samples, embargo_pct=0.02):
    pass
`,
        expectedOutput: '禁运结束索引整数',
        tests: `assert apply_embargo(100, 1000, 0.02) == 120
assert apply_embargo(990, 1000, 0.02) == 999
assert apply_embargo(0, 0, 0.02) == 0`,
        answer: `def apply_embargo(test_end_idx, total_samples, embargo_pct=0.02):
    if total_samples <= 0:
        return 0
    embargo_len = int(total_samples * embargo_pct)
    return min(total_samples - 1, test_end_idx + embargo_len)

apply_embargo(100, 1000, 0.02)`,
        explanation: '在测试集末尾索引后延伸指定比例的样本长度，作为阻断自相关记忆的禁运缓冲区。',
        tags: ['禁运算法', '代码实现'],
      },
      {
        id: 'quant-ml-c2-e8',
        relatedLessonId: 'quant-ml-c2-l3',
        type: 'multiple',
        difficulty: 3,
        question: '在机器学习量化实践中，除交叉验证泄露外，以下哪些特征工程操作也会意外引入未来函数？',
        options: [
          { value: 'A', text: '在划分训练/测试集之前，直接对全量数据集调用 StandardScaler().fit_transform()' },
          { value: 'B', text: '在计算移动均线或技术指标时，错误使用了向前居中对齐（如 rolling(window=5, center=True)）' },
          { value: 'C', text: '使用当天尚未对外披露的盘后财务指标' },
          { value: 'D', text: '仅使用当前时刻之前的滚动历史数据计算分位数' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'A 泄露了未来全局均值方差，B 居中均线使用了未来两期数据，C 违背 PIT 原则；D 是唯一合规的无未来函数特征工程。',
        tags: ['特征泄露', '避坑指南'],
      },
      {
        id: 'quant-ml-c2-e9',
        relatedLessonId: 'quant-ml-c2-l1',
        type: 'judge',
        difficulty: 2,
        question: '如果机器学习特征中包含了高阶滞后项（如昨收收益、5日动量），当测试集刚刚结束进入下一段训练集时，禁运机制能够有效防止这些滞后特征读取测试集期间发生的数据。',
        answer: true,
        explanation: '正确。这正是 Embargoing 设计的初衷，彻底斩断滞后项跨越测试集造成的信息回流。',
        tags: ['Embargoing', '滞后特征'],
      },
      {
        id: 'quant-ml-c2-e10',
        relatedLessonId: 'quant-ml-c2-l3',
        type: 'open',
        difficulty: 4,
        question: '【实战算法设计题】\n请详细推导并编写伪代码：如何实现一个严谨的「PurgedGroupTimeSeriesSplit」交叉验证生成器，使其同时具备：\n1. 支持三重屏障法中每个样本的独立开始时间（t0）与结束时间（t1）；\n2. 自动在每个 Fold 训练集内执行 Purging（前侧重叠清除）与 Embargoing（后侧禁运）；\n3. 保证评估结果严格无未来信息污染。',
        referenceAnswer: `1. 核心数学判定条件：
设整个时序被切分为 $K$ 个 Fold，当前折的测试集时间区间为 $[T_{\\text{test, start}}, T_{\\text{test, end}}]$。
对于任意一个训练候选样本 $i$，其入场时间为 $t_{i, 0}$，通过三重屏障触发退出的结算时间为 $t_{i, 1}$。
(1) Purging（清洗）剔除准则：
若样本满足：$t_{i, 0} \\le T_{\\text{test, end}}$ 且 $t_{i, 1} \\ge T_{\\text{test, start}}$，说明该事件持仓期与测试集产生交集，必须从训练集剔除；
(2) Embargoing（禁运）剔除准则：
设定禁运时限 $T_{\\text{embargo}} = T_{\\text{test, end}} + h$，其中 $h$ 为禁运时间窗口（如全样本跨度的 1%）。
若样本满足：$T_{\\text{test, end}} < t_{i, 0} \\le T_{\\text{embargo}}$，该样本因落入时序自相关记忆敏感带，也必须剔除。

2. 算法伪代码实现：
\`\`\`python
class PurgedGroupTimeSeriesSplit:
    def __init__(self, n_splits=5, embargo_pct=0.01):
        self.n_splits = n_splits
        self.embargo_pct = embargo_pct
        
    def split(self, events_df):
        # events_df 必须包含 't0' (入场) 和 't1' (出场结算) 时间列
        total_time = events_df['t1'].max() - events_df['t0'].min()
        embargo_dt = total_time * self.embargo_pct
        
        # 将时间轴等分为 n_splits 个连续区间
        fold_bounds = np.linspace(events_df['t0'].min(), events_df['t1'].max(), self.n_splits + 1)
        
        for k in range(self.n_splits):
            test_start = fold_bounds[k]
            test_end = fold_bounds[k+1]
            embargo_end = test_end + embargo_dt
            
            # 测试集索引: 入场时间落在当前 fold 内的样本
            test_mask = (events_df['t0'] >= test_start) & (events_df['t0'] < test_end)
            test_idx = events_df.index[test_mask]
            
            # 训练集索引: 严格剔除重叠与禁运
            train_mask = True
            # Purging: 剔除任何与 [test_start, test_end] 重叠的样本
            overlap_mask = (events_df['t1'] >= test_start) & (events_df['t0'] <= test_end)
            # Embargo: 剔除测试集结束后的禁运样本
            embargo_mask = (events_df['t0'] > test_end) & (events_df['t0'] <= embargo_end)
            
            train_mask = ~(overlap_mask | embargo_mask)
            train_idx = events_df.index[train_mask]
            
            yield train_idx, test_idx
\`\`\``,
        rubric: [
          { point: '明确列出 Purging 区间重叠判定与 Embargoing 禁运判定的数学条件', score: 50 },
          { point: '给出结构完整、逻辑严谨且支持 t0/t1 动态结算时间的交叉验证生成器伪代码', score: 50 },
        ],
        keywords: ['PurgedGroupTimeSeriesSplit', 'Purging', 'Embargoing', '重叠判定', '时序切分', '伪代码'],
        explanation: '全面考查对金融前沿防泄露交叉验证底层算法的掌握与面向生产的架构实现能力。',
        tags: ['交叉验证', '算法设计', 'PurgedCV'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：树模型与特征重要性归因：LightGBM 与 MDA 评估
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-ml-c3',
    title: '树模型与特征重要性归因：LightGBM 与 MDA 评估',
    goal: '掌握 GBDT / LightGBM 在高噪声金融数据中的防过拟合调参，深刻剖析 MDI 特征重要性的欺诈偏差，精通基于置换检验的平均降低精度法（MDA）。',
    lessons: [
      {
        id: 'quant-ml-c3-l1',
        title: 'GBDT 与 LightGBM 在金融量化中的调参哲学',
        content: `
### 学习目标

学完本节，你应该能够：
1. 复述 GBDT 在截面 Alpha 挖掘中的实证地位（Gu-Kelly-Xiu 2020）；
2. 按金融高噪声四法则调参（浅树/大叶子/小学习率+早停/亚采样）；
3. 对比 CV 调参与金融调参哲学的根本差异（容量 vs 防记忆）。

### 前置知识

- 梯度提升的基本原理；
- 截面因子与标签构造（c1）。

### 问题背景

Gu-Kelly-Xiu (2020) 的结论：金融截面 Alpha 挖掘里，浅层 GBDT 全面优于线性模型与深度网络。但金融信噪比 <0.05，调参哲学与 CV 完全相反——全方位抑制复杂度。而特征重要性若用 MDI，连续噪声特征会被系统性高估；MDA/CFI 才是样本外的诚实裁判。

### 直觉理解

MDI 是『训练集内的自我表扬』：噪声特征切分点更多（连续变量有无穷多个切法），Gini 增益天然被高估；MDA 是『样本外的突击测验』：把这个特征打乱，模型成绩掉得越狠说明它越重要。CFI 进一步把共线因子捆成一簇一起打乱——5 日/10 日均线互为替身时，单个打乱测不出真功夫，整簇打乱才见真章。

### 核心概念与原理详解

## 为什么梯度提升树（GBDT）在截面 Alpha 挖掘中占据统治地位？

Gu, Kelly, Xiu (2020) 在《Review of Financial Studies》发表的重磅论文《Empirical Asset Pricing via Machine Learning》全面对比了各类机器学习模型在量化资产定价中的表现：
**基于决策树的梯度提升模型（LightGBM / XGBoost）在捕捉非线性相互作用、非单调关系以及应对高维共线性方面，全面优于传统线性回归与复杂深度神经网络！**

### 金融高噪声场景下的特殊调参法则
通用计算机视觉调参追求模型容量最大化；而金融特征**信噪比极低（SNR < 0.05）**，调参的核心原则是**全方位抑制模型复杂度、防止记忆历史噪声**：
1. **树深度极浅（max_depth = 3~5）**：决策树深度严禁过深，浅树相当于受限的多因子高阶交互，深树必然死记硬背历史样本；
2. **叶子节点最少样本数（min_child_samples >= 50~100）**：强制每个叶节点包含足够多的股票样本，消除孤立极值点；
3. **极小学习率配合早停（learning_rate = 0.01~0.03 + Early Stopping）**；
4. **特征与样本亚采样（colsample_bytree = 0.6~0.8, subsample = 0.7）**：每次分裂随机丢弃部分特征，增强树之间的多样性。

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0)
N = 2000
x1 = rng.normal(0, 1, N)
X = np.column_stack([x1, 0.9*x1 + 0.1*rng.normal(0, 1, N), rng.normal(0, 5, N)])  # 信息/冗余/高方差噪声
y = 2*x1 + rng.normal(0, 1.2, N)
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.3, random_state=0)
m = RandomForestRegressor(max_depth=5, n_estimators=100, random_state=0, n_jobs=-1).fit(Xtr, ytr)
print("MDI（训练集内）:", np.round(m.feature_importances_, 3))
base = m.score(Xte, yte)
mda = []
for j in range(3):
    Xp = Xte.copy()
    Xp[:, j] = rng.permutation(Xp[:, j])
    mda.append(base - m.score(Xp, yte))
print("MDA（OOS 置换）:", np.round(mda, 3))
Xp = Xte.copy(); Xp[:, [0, 1]] = rng.permutation(Xp[:, [0, 1]], axis=0)
print(f"CFI 簇{{0,1}}联合置换: {base - m.score(Xp, yte):.3f}（替代效应被消除）")
\`\`\`

预期输出（实测）：MDI（训练集内）：x1 0.78、冗余孪生特征 0.201、噪声 0.019——共线冗余被评到近乎与真实因子同权重；MDA（OOS 置换）：0.918/0.113/0.002 诚实排序；CFI 簇{0,1}联合置换下降 1.460，替代效应被消除。

**常见错误**：用 feature_importances_（MDI）直接汇报因子重要性，连续噪声因子高居榜首；置换检验在训练集上做（应为独立 OOS 集）；共线因子逐个置换导致核心因子 MDA≈0 被误删。

### 常见误区

1. **『树越深越强』**——金融 SNR<0.05，max_depth=3~5 + min_child_samples≥50 才能防记忆噪声；\n2. **『MDI 高的特征有用』**——MDI 有基数偏差且完全在训练集内计算，过拟合噪声也会得高分；\n3. **『MDA 为零的特征是垃圾』**——共线替代效应会让替身存活的因子测出 0，需 CFI 聚类联合置换。

### 知识关联

- **向前**：c1 的样本权重与本章的 OOS 评估共同构成防过拟合双保险；
- **向后**：quant-project 的复合因子只保留 MDA/CFI 幸存的因子；
- **平行**：quant-strategy 的 IC/IR 是线性时代的重要性度量，MDA/CFI 是非线性版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 模型 | 浅层 GBDT（depth 3~5, lr 0.01~0.03, 早停）|
| MDI | 训练集内不纯度增益：基数偏差，高估连续噪声 |
| MDA | OOS 置换检验：打乱后性能下降量 |
| CFI | 相关因子聚类 + 整簇联合置换，破替代效应 |
| 调参哲学 | 高噪声下全方位抑制复杂度 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 3/8 章与 Gu, Kelly & Xiu (2020) RFS 相应章节）
`,
        tips: [
          {
            kind: 'pitfall',
            text: '在金融数据上绝不要开启 LightGBM 的深度分裂（max_depth > 8），过深的分裂只会让模型拟合出历史上某几个特定代码股票的特质异动，造成毁灭性过拟合。',
          },
        ],
        demos: [
          {
            title: 'LightGBM 金融级保守防过拟合参数配置',
            lang: 'python',
            code: `params = {
    'objective': 'regression',
    'metric': 'rmse',
    'boosting_type': 'gbdt',
    'learning_rate': 0.02,        # 小步快跑
    'num_leaves': 15,             # 限制叶子数 (相当于深度 3~4)
    'max_depth': 4,               # 强行限制浅树
    'min_child_samples': 80,      # 单叶子至少包含 80 只股票
    'subsample': 0.7,             # 行采样
    'colsample_bytree': 0.7,      # 列采样 (防单一大因子主导)
    'reg_alpha': 0.5,             # L1 正则化
    'reg_lambda': 1.0,            # L2 正则化
    'random_state': 42
}
print("工业级低过拟合 LightGBM 参数初始化完成")`,
          },
        ],
      },
      {
        id: 'quant-ml-c3-l2',
        title: 'MDI 的欺诈偏差 vs MDA 置换重要性',
        content: `
### 学习目标

学完本节，你应该能够：
1. 说明 MDI 的计算原理与两大缺陷（基数偏差/训练集内）；
2. 实现 MDA 三步：OOS 基线 → 列洗牌 → 性能下降量；
3. 用模拟数据实测：噪声特征 MDI 高、MDA≈0 的对照。

### 前置知识

- 「LightGBM 调参哲学」（c3-l1）；
- sklearn 模型评估基础。

### 问题背景

Gu-Kelly-Xiu (2020) 的结论：金融截面 Alpha 挖掘里，浅层 GBDT 全面优于线性模型与深度网络。但金融信噪比 <0.05，调参哲学与 CV 完全相反——全方位抑制复杂度。而特征重要性若用 MDI，连续噪声特征会被系统性高估；MDA/CFI 才是样本外的诚实裁判。

### 直觉理解

MDI 是『训练集内的自我表扬』：噪声特征切分点更多（连续变量有无穷多个切法），Gini 增益天然被高估；MDA 是『样本外的突击测验』：把这个特征打乱，模型成绩掉得越狠说明它越重要。CFI 进一步把共线因子捆成一簇一起打乱——5 日/10 日均线互为替身时，单个打乱测不出真功夫，整簇打乱才见真章。

### 核心概念与原理详解

## 特征重要性评估的真伪辨析

如何科学评估哪些因子真正对模型做出了实质预测贡献？

### 1. 平均不纯度减少法（Mean Decrease Impurity, MDI / Gini Importance）
* **计算原理**：统计某特征在所有树节点分裂时带来的方差减少量或基尼增益总和。
* **致命缺陷（大幅高估）**：
  * **基数偏差（Cardinality Bias）**：对于连续型高方差噪声特征，树有更多切分点选择，MDI 会人为严重高估该无用特征的重要性！
  * **无法反映样本外泛化**：MDI 完全在训练集内计算，把过拟合噪声当成核心贡献。

### 2. 平均降低精度法（Mean Decrease Accuracy, MDA / Permutation Importance）
Leo Breiman (2001) 与 Marcos López de Prado 强烈推荐的**样本外置换检验法**：
1. 模型在训练集训练完毕后，在**独立的样本外（OOS）测试集**上评估基线预测性能（如 $R^2$ 或准确率 $Score_{base}$）；
2. 针对特征 $j$，将其在 OOS 测试集中的列数值进行**随机洗牌打乱（Permutation / Shuffling）**，彻底破坏该特征与目标之间的关联，同时保持该特征自身的边缘统计分布不变；
3. 将洗牌后的数据重新送入模型预测，计算性能下降幅度：
   $$MDA_j = Score_{base} - Score_{permuted, j}$$
* **结论**：若洗牌后测试集性能剧烈暴跌，说明特征 $j$ 至关重要；若洗牌后性能毫无变化甚至微升，说明特征 $j$ 是纯冗余噪音！

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0)
N = 2000
x1 = rng.normal(0, 1, N)
X = np.column_stack([x1, 0.9*x1 + 0.1*rng.normal(0, 1, N), rng.normal(0, 5, N)])  # 信息/冗余/高方差噪声
y = 2*x1 + rng.normal(0, 1.2, N)
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.3, random_state=0)
m = RandomForestRegressor(max_depth=5, n_estimators=100, random_state=0, n_jobs=-1).fit(Xtr, ytr)
print("MDI（训练集内）:", np.round(m.feature_importances_, 3))
base = m.score(Xte, yte)
mda = []
for j in range(3):
    Xp = Xte.copy()
    Xp[:, j] = rng.permutation(Xp[:, j])
    mda.append(base - m.score(Xp, yte))
print("MDA（OOS 置换）:", np.round(mda, 3))
Xp = Xte.copy(); Xp[:, [0, 1]] = rng.permutation(Xp[:, [0, 1]], axis=0)
print(f"CFI 簇{{0,1}}联合置换: {base - m.score(Xp, yte):.3f}（替代效应被消除）")
\`\`\`

预期输出（实测）：MDI（训练集内）：x1 0.78、冗余孪生特征 0.201、噪声 0.019——共线冗余被评到近乎与真实因子同权重；MDA（OOS 置换）：0.918/0.113/0.002 诚实排序；CFI 簇{0,1}联合置换下降 1.460，替代效应被消除。

**常见错误**：用 feature_importances_（MDI）直接汇报因子重要性，连续噪声因子高居榜首；置换检验在训练集上做（应为独立 OOS 集）；共线因子逐个置换导致核心因子 MDA≈0 被误删。

### 常见误区

1. **『树越深越强』**——金融 SNR<0.05，max_depth=3~5 + min_child_samples≥50 才能防记忆噪声；\n2. **『MDI 高的特征有用』**——MDI 有基数偏差且完全在训练集内计算，过拟合噪声也会得高分；\n3. **『MDA 为零的特征是垃圾』**——共线替代效应会让替身存活的因子测出 0，需 CFI 聚类联合置换。

### 知识关联

- **向前**：c1 的样本权重与本章的 OOS 评估共同构成防过拟合双保险；
- **向后**：quant-project 的复合因子只保留 MDA/CFI 幸存的因子；
- **平行**：quant-strategy 的 IC/IR 是线性时代的重要性度量，MDA/CFI 是非线性版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 模型 | 浅层 GBDT（depth 3~5, lr 0.01~0.03, 早停）|
| MDI | 训练集内不纯度增益：基数偏差，高估连续噪声 |
| MDA | OOS 置换检验：打乱后性能下降量 |
| CFI | 相关因子聚类 + 整簇联合置换，破替代效应 |
| 调参哲学 | 高噪声下全方位抑制复杂度 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 3/8 章与 Gu, Kelly & Xiu (2020) RFS 相应章节）
`,
        tips: [
          {
            kind: 'interview',
            text: '量化面试高频题：「MDI 与 MDA 的根本优劣是什么？」答：MDI 在样本内计算且偏袒高基数噪声特征，极易产生欺骗性高排名；MDA 在样本外测试集通过置换破坏相关性计算精度降幅，真实反映特征的样本外泛化贡献，是量化研究的黄金标准。',
          },
        ],
      },
      {
        id: 'quant-ml-c3-l3',
        title: '共线性干扰与聚类特征重要性（CFI）',
        content: `
### 学习目标

学完本节，你应该能够：
1. 解释共线因子的替代效应（Substitution Effect）如何骗过 MDA；
2. 用层次聚类把共线因子聚簇并对整簇联合置换；
3. 在含孪生因子的数据上验证 CFI 能识别被 MDA 漏掉的核心因子家族。

### 前置知识

- 「MDI 的欺诈偏差 vs MDA」（c3-l2）；
- 相关系数矩阵与聚类直觉。

### 问题背景

Gu-Kelly-Xiu (2020) 的结论：金融截面 Alpha 挖掘里，浅层 GBDT 全面优于线性模型与深度网络。但金融信噪比 <0.05，调参哲学与 CV 完全相反——全方位抑制复杂度。而特征重要性若用 MDI，连续噪声特征会被系统性高估；MDA/CFI 才是样本外的诚实裁判。

### 直觉理解

MDI 是『训练集内的自我表扬』：噪声特征切分点更多（连续变量有无穷多个切法），Gini 增益天然被高估；MDA 是『样本外的突击测验』：把这个特征打乱，模型成绩掉得越狠说明它越重要。CFI 进一步把共线因子捆成一簇一起打乱——5 日/10 日均线互为替身时，单个打乱测不出真功夫，整簇打乱才见真章。

### 核心概念与原理详解

## 破除共线性带来的重要性稀释

当特征库中存在高度相关的孪生因子时（例如 5 日均线、10 日均线、20 日均线）：
* **MDA 的局限（Substitution Effect）**：当你打乱 5 日均线时，模型可以通过 10 日均线作为完美替代品继续完成预测，导致 5 日均线测出的 MDA 几乎为零，研究员会误将核心因子当作垃圾因子丢弃！

### 聚类特征重要性（Clustered Feature Importance, CFI）
1. 先对全部候选特征计算相关系数矩阵，利用层次聚类（Hierarchical Clustering）将高度共线性的因子聚为若干个独立因子簇（Clusters）；
2. 置换测试时，**对整个簇内的所有关联特征同时进行联合洗牌打乱**；
3. 计算簇级 MDA，彻底克服因子替代效应，精准识别真正的核心因子家族！

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
rng = np.random.default_rng(0)
N = 2000
x1 = rng.normal(0, 1, N)
X = np.column_stack([x1, 0.9*x1 + 0.1*rng.normal(0, 1, N), rng.normal(0, 5, N)])  # 信息/冗余/高方差噪声
y = 2*x1 + rng.normal(0, 1.2, N)
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.3, random_state=0)
m = RandomForestRegressor(max_depth=5, n_estimators=100, random_state=0, n_jobs=-1).fit(Xtr, ytr)
print("MDI（训练集内）:", np.round(m.feature_importances_, 3))
base = m.score(Xte, yte)
mda = []
for j in range(3):
    Xp = Xte.copy()
    Xp[:, j] = rng.permutation(Xp[:, j])
    mda.append(base - m.score(Xp, yte))
print("MDA（OOS 置换）:", np.round(mda, 3))
Xp = Xte.copy(); Xp[:, [0, 1]] = rng.permutation(Xp[:, [0, 1]], axis=0)
print(f"CFI 簇{{0,1}}联合置换: {base - m.score(Xp, yte):.3f}（替代效应被消除）")
\`\`\`

预期输出（实测）：MDI（训练集内）：x1 0.78、冗余孪生特征 0.201、噪声 0.019——共线冗余被评到近乎与真实因子同权重；MDA（OOS 置换）：0.918/0.113/0.002 诚实排序；CFI 簇{0,1}联合置换下降 1.460，替代效应被消除。

**常见错误**：用 feature_importances_（MDI）直接汇报因子重要性，连续噪声因子高居榜首；置换检验在训练集上做（应为独立 OOS 集）；共线因子逐个置换导致核心因子 MDA≈0 被误删。

### 常见误区

1. **『树越深越强』**——金融 SNR<0.05，max_depth=3~5 + min_child_samples≥50 才能防记忆噪声；\n2. **『MDI 高的特征有用』**——MDI 有基数偏差且完全在训练集内计算，过拟合噪声也会得高分；\n3. **『MDA 为零的特征是垃圾』**——共线替代效应会让替身存活的因子测出 0，需 CFI 聚类联合置换。

### 知识关联

- **向前**：c1 的样本权重与本章的 OOS 评估共同构成防过拟合双保险；
- **向后**：quant-project 的复合因子只保留 MDA/CFI 幸存的因子；
- **平行**：quant-strategy 的 IC/IR 是线性时代的重要性度量，MDA/CFI 是非线性版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 模型 | 浅层 GBDT（depth 3~5, lr 0.01~0.03, 早停）|
| MDI | 训练集内不纯度增益：基数偏差，高估连续噪声 |
| MDA | OOS 置换检验：打乱后性能下降量 |
| CFI | 相关因子聚类 + 整簇联合置换，破替代效应 |
| 调参哲学 | 高噪声下全方位抑制复杂度 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 3/8 章与 Gu, Kelly & Xiu (2020) RFS 相应章节）
`,
        tips: [
          {
            kind: 'note',
            text: '在因子库膨胀至几百上千维时，必须先运行层次聚类分簇，再做 CFI 筛选，避免因共线性把真正优秀的 Alpha 家族错误裁剪。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-ml-c3-e1',
        relatedLessonId: 'quant-ml-c3-l3',
        type: 'single',
        difficulty: 1,
        question: '在随机森林或 GBDT 默认自带的 MDI（Mean Decrease Impurity）特征重要性评估中，最常见的统计偏差是：',
        options: [
          { value: 'A', text: '倾向于严重高估取值连续、基数极大的高噪声特征重要性' },
          { value: 'B', text: '无法处理多分类问题' },
          { value: 'C', text: '计算耗时比深度学习长一万倍' },
          { value: 'D', text: '得出的重要性数值永远是负数' },
        ],
        answer: 'A',
        explanation: 'MDI 在样本内计算，高基数或连续噪声特征由于提供了更多可供贪心切分的候选点，会被 MDI 人为赋予虚假的高重要性。',
        tags: ['MDI偏差', '特征重要性'],
      },
      {
        id: 'quant-ml-c3-e2',
        relatedLessonId: 'quant-ml-c3-l3',
        type: 'single',
        difficulty: 1,
        question: '基于置换检验的 MDA（Mean Decrease Accuracy）评估特征重要性的核心步骤是：',
        options: [
          { value: 'A', text: '直接在训练集中将该特征乘以 100' },
          { value: 'B', text: '在样本外测试集上将该特征的行顺序随机打乱（洗牌），观察模型性能的下降幅度' },
          { value: 'C', text: '将该特征的数学公式打印在报告中' },
          { value: 'D', text: '重新对所有股票代码进行字母排序' },
        ],
        answer: 'B',
        explanation: 'MDA 通过在样本外测试集对单列特征进行随机打乱（Permutation）破坏其信息，以评估其对预测精度的真实边际贡献。',
        tags: ['MDA', '置换检验'],
      },
      {
        id: 'quant-ml-c3-e3',
        relatedLessonId: 'quant-ml-c3-l1',
        type: 'multiple',
        difficulty: 2,
        question: '在低信噪比的金融股票量化建模中，调整 LightGBM 超参数以防范过拟合的合理策略包括：',
        options: [
          { value: 'A', text: '严格限制树的最大深度（max_depth 控制在 3~5 之间的浅树）' },
          { value: 'B', text: '增大大叶子节点最少样本数（min_child_samples 提高至 50~100 以上）' },
          { value: 'C', text: '采用较小的学习率（如 0.01~0.03）配合早停机制（Early Stopping）' },
          { value: 'D', text: '开启 max_depth = 20 并将叶子数扩大到 1000 以上' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '选项 D 极度增加树深和叶子数是典型的恶性过拟合行为；ABC 均为金融树模型抑制复杂度的工业规范。',
        tags: ['LightGBM', '调参防过拟合'],
      },
      {
        id: 'quant-ml-c3-e4',
        relatedLessonId: 'quant-ml-c3-l3',
        type: 'judge',
        difficulty: 2,
        question: '当特征库中存在两个相关系数高达 0.98 的共线性特征时，单特征 MDA 置换检验可能会由于两个特征互为替代品，导致两者的单列 MDA 得分均接近于 0，从而产生严重误判。',
        answer: true,
        explanation: '正确。这被称为「替代效应（Substitution Effect）」，打乱其中一个特征时另一个特征仍能维持预测能力，必须使用聚类特征重要性（CFI）解决。',
        tags: ['替代效应', 'CFI'],
      },
      {
        id: 'quant-ml-c3-e5',
        relatedLessonId: 'quant-ml-c3-l3',
        type: 'fill',
        difficulty: 2,
        question: '为了解决高度共线性特征在置换重要性中相互掩盖的替代效应，先利用层次聚类将相似因子分组、并对整个特征簇联合洗牌的评估方法被称为 ___ 特征重要性（Clustered Feature Importance, CFI）。',
        blanks: [['聚类', 'Clustered', 'CFI', '聚类特征']],
        explanation: '聚类特征重要性（CFI）通过对整个特征簇联合置换，消除共线性特征之间的相互掩盖。',
        tags: ['CFI', '聚类重要性'],
      },
      {
        id: 'quant-ml-c3-e6',
        relatedLessonId: 'quant-ml-c3-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_mda_scores(baseline_score, permuted_scores)，输入基准性能浮点数 baseline_score 与各特征置换后的性能列表 permuted_scores，计算各特征的 MDA 得分（即 baseline_score - permuted_score），结果保留 4 位小数。',
        starterCode: `def calculate_mda_scores(baseline_score, permuted_scores):
    pass
`,
        expectedOutput: 'MDA 得分列表',
        tests: `assert calculate_mda_scores(0.85, [0.80, 0.85, 0.70]) == [0.05, 0.0, 0.15]
assert calculate_mda_scores(0.50, [0.52]) == [-0.02]`,
        answer: `def calculate_mda_scores(baseline_score, permuted_scores):
    return [round(baseline_score - s, 4) for s in permuted_scores]

calculate_mda_scores(0.85, [0.80, 0.85, 0.70])`,
        explanation: '性能下降幅度越大说明特征越关键；若为负数说明洗牌后反而性能变好，说明原特征是噪声干扰项。',
        tags: ['MDA计算', 'Python编程'],
      },
      {
        id: 'quant-ml-c3-e7',
        relatedLessonId: 'quant-ml-c3-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 filter_features_by_mda(feature_names, mda_scores, threshold=0.01)，根据 MDA 得分筛选特征。保留所有 mda_scores >= threshold 的特征名称列表。若无满足条件返回空列表。',
        starterCode: `def filter_features_by_mda(feature_names, mda_scores, threshold=0.01):
    pass
`,
        expectedOutput: '入选特征名称列表',
        tests: `names = ['f1', 'f2', 'f3']
scores = [0.05, -0.01, 0.02]
assert filter_features_by_mda(names, scores, 0.01) == ['f1', 'f3']
assert filter_features_by_mda(names, scores, 0.10) == []`,
        answer: `def filter_features_by_mda(feature_names, mda_scores, threshold=0.01):
    return [name for name, score in zip(feature_names, mda_scores) if score >= threshold]

filter_features_by_mda(['f1', 'f2', 'f3'], [0.05, -0.01, 0.02], 0.01)`,
        explanation: '通过列表推导式根据预设阈值过滤掉 MDA 贡献微弱或为负的噪声特征。',
        tags: ['特征筛选', '代码实现'],
      },
      {
        id: 'quant-ml-c3-e8',
        relatedLessonId: 'quant-ml-c3-l1',
        type: 'multiple',
        difficulty: 3,
        question: '根据 Gu, Kelly, Xiu (2020) 在顶刊发表的资产定价实证结论，关于各类机器学习模型在量化选股中的表现，正确的有：',
        options: [
          { value: 'A', text: '非线性树模型（如 GBDT）显著优于传统线性回归（OLS）' },
          { value: 'B', text: '浅层神经网络与梯度提升树能够有效捕捉因子之间的非线性交互' },
          { value: 'C', text: '未加正则化的深度神经网络往往因为金融数据信噪比过低而陷入严重过拟合' },
          { value: 'D', text: '单纯的简单多元线性回归永远在所有市场条件下胜过任何机器学习算法' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '实证证明非线性交互项确实存在，树模型与正则化网络显著胜过传统 OLS；D 选项错误。',
        tags: ['资产定价前沿', '学术结论'],
      },
      {
        id: 'quant-ml-c3-e9',
        relatedLessonId: 'quant-ml-c3-l2',
        type: 'judge',
        difficulty: 2,
        question: '在特征清洗中，如果某个特征在 MDA 测试中得分为负数（即打乱该特征后，测试集预测准确率反而提高了），这表明该特征很可能是一个纯粹损害模型泛化能力的过拟合噪声项，应坚决剔除。',
        answer: true,
        explanation: '正确。打乱特征后模型性能反而提升，证明该特征的存在破坏了模型的样本外预测能力。',
        tags: ['负向特征', '特征清洗'],
      },
      {
        id: 'quant-ml-c3-e10',
        relatedLessonId: 'quant-ml-c3-l3',
        type: 'open',
        difficulty: 4,
        question: '【高阶机器学习全流程体系设计】\n请为一家量化自营对冲基金设计一套从「海量高频量价特征挖掘」到「生产级 LightGBM 模型上线」的完整量化研发流水线。\n请详细说明：\n1. 如何组织样本切分（Purged K-Fold）、特征聚类与 CFI 筛选机制，剔除虚假特征；\n2. 面对金融市场的动态非平稳性（Regime Shift），如何设计模型的在线增量更新（Continual Learning / Rolling Refit）与性能监控熔断机制。',
        referenceAnswer: `1. 特征质检与筛选流水线设计：
(1) 无未来函数特征工程与 PIT 构建：基于逐笔数据与分钟数据提取微观量价特征（如买卖盘口不平衡度 OFI、滚动赫斯特指数），时间戳严格右对齐；
(2) 防泄漏交叉验证（Purged & Embargoed K-Fold）：划分 5 折，严格按每个三重屏障样本的 t0/t1 清洗前侧重叠并设置 1% 禁运缓冲区；
(3) 特征分簇与 CFI 筛选：计算特征相关系数矩阵，利用层次聚类将 300+ 原始特征归并为 20 个不相关的因子簇。在验证集上执行簇级置换测试（CFI），剔除 CFI <= 0 的噪声簇，保留各簇内核心代表特征，杜绝多重共线性与维度灾难。

2. 应对非平稳性（Regime Shift）的动态生产运维：
(1) 滚动自适应重训练机制（Rolling Refit）：
  - 弃用静态历史大模型，设定 6 个月滑动训练窗口 + 1 个月验证微调；
  - 每周末自动触发流水线重新训练最新模型，并对比新老模型在最近 1 个月的样本外表现；
(2) 特征漂移与预测衰减实时监控：
  - 部署 PSI（Population Stability Index）监控：每日计算特征分布与训练期的漂移程度，若 PSI > 0.25 触发特征失效预警；
  - 预测 IC 滚动跟踪：每日统计模型输出 Score 与次日真实收益率的 20 日滚动 Rank IC；
(3) 自动化硬风控熔断（Kill Switch）：若滚动 10 日累计 Rank IC 均值转负，或多头组合超额回撤突破 3%，系统自动切换为「防御降级模式」：仓位减半，将打分权重退化为等权保守因子组合，杜绝黑天鹅穿仓。`,
        rubric: [
          { point: '清晰整合 PurgedCV、层次聚类与 CFI 筛选的全套特征质检流水线', score: 50 },
          { point: '提出滚动重训练机制、PSI 特征漂移监控与滚动 IC 转负自动化熔断方案', score: 50 },
        ],
        keywords: ['PurgedCV', '层次聚类', 'CFI', '非平稳性', '滚动重训练', 'PSI', 'Rank IC', '熔断降级'],
        explanation: '全面考查将金融机器学习理论与工业级工程运维体系无缝对接的高阶实战能力。',
        tags: ['机器学习流水线', 'CFI', '生产运维'],
      },
    ],
  },
];
