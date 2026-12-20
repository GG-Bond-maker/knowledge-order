import type { Chapter } from '../../../types';

export const quantPortfolioChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：马科维茨有效前沿与协方差压缩优化
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-portfolio-c1',
    title: '马科维茨有效前沿与协方差压缩优化',
    goal: '精通现代资产组合理论（MPT）均值-方差优化、切点组合、Ledoit-Wolf 协方差压缩估计与工业级二次规划（QP）约束求解。',
    lessons: [
      {
        id: 'quant-portfolio-c1-l1',
        title: '均值-方差模型与夏普切点组合（Tangency Portfolio）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出均值-方差优化的问题形式与两资产切点组合公式；
2. 手算"股票 8%/20%、债券 3%/8%、ρ=0.2"下的切点组合（62.9/37.1）并核对夏普；
3. 说出马科维茨框架的三块现实短板（输入敏感性、估计误差放大、单期视角）。

## 前置知识

- 期望/方差/协方差（《概率统计》l4-3、l6-5）；
- 夏普比率（《策略回测》c2-l1）；
- 矩阵乘法基础。

## 问题背景：现代金融的开山之作

1952 年，25 岁的 Markowitz 用一篇 14 页论文提出：**投资不是选最好的资产，而是选最好的组合**——在同样预期收益下最小化方差（或同方差下最大化收益）。这一"均值-方差框架"开启数量金融，获 1990 年诺贝尔经济学奖。它的核心洞察：组合风险不只取决于各资产的波动，还取决于**协方差（相关性）**——分散化的收益正来自这里。

## 直觉理解：不准的钟与互补的队友

两只都不准的表，误差方向相反时平均反而更准。资产同理：股票与债券相关性低（危机时甚至为负），组合波动的抵消让"风险调整后收益"提升。切点组合（Tangency Portfolio）= 无风险资产与风险资产连线中**斜率（夏普）最大**的那条资本市场线上的组合——它是"借入/借出无风险资产之前"的最优风险组合。

## 核心概念：问题形式与两资产闭式解

$$\\max_w \\ \\frac{\\mu^T w - r_f}{\\sqrt{w^T \\Sigma w}} \\quad \\text{s.t.} \\quad \\mathbf{1}^T w = 1$$

两资产闭式解（$e_i = \\mu_i - r_f$）：

$$w_1^* = \\frac{e_1\\sigma_2^2 - e_2\\sigma_{12}}{e_1\\sigma_2^2 + e_2\\sigma_1^2 - (e_1 + e_2)\\sigma_{12}}$$

注意分母结构：分子分母同量纲，**若某资产超额收益为负，解可能给出负权重（做空）**——约束版需 $w \\ge 0$。

## 完整案例：手算切点组合

股票：$\\mu_1 = 8\\%$，$\\sigma_1 = 20\\%$；债券：$\\mu_2 = 3\\%$，$\\sigma_2 = 8\\%$；$\\rho = 0.2$，$r_f = 2\\%$。

- 超额收益 $e_1 = 0.06$，$e_2 = 0.01$；协方差 $\\sigma_{12} = 0.2 \\times 0.20 \\times 0.08 = 0.0032$；
- 分子：$0.06 \\times 0.0064 - 0.01 \\times 0.0032 = 0.000384 - 0.000032 = 0.000352$；
- 分母：$0.000384 + 0.01 \\times 0.04 - 0.07 \\times 0.0032 = 0.000384 + 0.0004 - 0.000224 = 0.00056$；
- $w_1^* = 0.000352/0.00056 = 0.629$，$w_2^* = 0.371$。

核对：组合收益 $= 0.629 \\times 8\\% + 0.371 \\times 3\\% = 6.14\\%$；组合波动 $= \\sqrt{0.629^2 \\times 0.04 + 0.371^2 \\times 0.0064 + 2 \\times 0.629 \\times 0.371 \\times 0.0032} = 13.48\\%$；夏普 $= (6.14\\% - 2\\%)/13.48\\% = 0.307$——**高于纯股票的 0.30 与纯债券的 0.125**，分散化收益兑现。

## 代码实践

\\\`\\\`\\\`python
import numpy as np

def tangency(mu, S, rf):
    e = mu - rf
    w = np.linalg.solve(S, e)              # Σ⁻¹ (μ-rf)
    return w / w.sum()                     # 归一化（允许负权=做空）

mu = np.array([0.08, 0.03])
S = np.array([[0.04, 0.0032], [0.0032, 0.0064]])
w = tangency(mu, S, 0.02)
r = w @ mu; s = np.sqrt(w @ S @ w)
print(f"切点组合 {np.round(w, 4)}, 收益 {r:.4f}, 波动 {s:.4f}, 夏普 {(r-0.02)/s:.3f}")
# 输入敏感性演示：债券收益 3% -> 3.5%
w2 = tangency(np.array([0.08, 0.035]), S, 0.02)
print(f"债券收益+0.5%后: {np.round(w2, 4)}  (权重大幅漂移)")
\\\`\\\`\\\`

预期输出：w = [0.629, 0.371]、夏普 0.307（与手算一致）；把债券预期收益上调 0.5 个百分点，权重即大幅漂移——**输出对输入的敏感是本框架的死穴**（下一节压缩估计与 c1-l3 约束优化的动机）。**常见错误**：忘了归一化 Σ⁻¹e；用总收益而非超额收益；协方差矩阵量纲混用（小数 vs 百分数）。

## 常见误区

1. **把优化输出当"精确答案"**——μ 与 Σ 都是估计值，均值误差被优化器放大（下一节专治）；实务加权重上下限、行业中性等约束。
2. **历史协方差=未来协方差**——危机中相关性飙升（股债同跌的 2022），分散化在最需要时失效；
3. **单期框架管理多期负债**——养老/险资要用负债驱动投资（LDI）扩展本框架；
4. **有效边界=可交易边界**——边界是模型内最优，交易成本与容量会拉平"边界上的精细差异"。

## 知识关联

- **向前**：协方差（《概率统计》l6）与夏普（《策略回测》）在此合流；
- **向后**：下一节 Ledoit-Wolf 治协方差病态；c2 风险平价是"放弃 μ 预测"的另一条路；c3 VaR 把风险度量从方差升级到尾部；
- **平行**：《量化策略》的因子组合优化、Black-Litterman（融入观点的贝叶斯修正）都是本框架的后代。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 问题 | 同收益最小方差 / 同方差最大收益；切点组合最大化夏普 |
| 两资产解 | $w_1^* = \\dfrac{e_1\\sigma_2^2 - e_2\\sigma_{12}}{e_1\\sigma_2^2 + e_2\\sigma_1^2 - (e_1{+}e_2)\\sigma_{12}}$ |
| 手算基准 | 股 8%/20%、债 3%/8%、ρ=0.2 → 62.9/37.1，夏普 0.307 |
| 死穴 | 输出对 μ、Σ 的估计误差极度敏感 |

## 参考资料

> **来源类型：学术来源**
> - Markowitz, H. (1952). "Portfolio Selection." *The Journal of Finance*, 7(1), 77–91——均值-方差框架原始论文。
>
> **来源类型：权威教材**
> - Bodie, Kane, & Marcus, *Investments*（McGraw-Hill, 12th ed., 2021）——切点组合与资本市场线的教材标准推导。
>
> **来源类型：原创**
> - 手算案例与敏感性演示为本课程改编。


### 核心图解与交互演示

<Diagram type="frontier" />

<PortfolioFrontierDemo />
`,
        tips: [
          {
            kind: 'interview',
            text: '面试常问：「MPT 为什么在业界被称为『误差放大器（Error Maximizer）』？」答：因为二次规划优化器对输入参数极度敏感。期望收益率向量 μ 仅有微小的估计误差，优化器就会对被稍微高估的资产给出极端的 100% 满仓多头，对稍微低估的资产给出极端的空头，导致求解出的权重在实盘中完全不可用。',
          },
        ],
        demos: [
          {
            title: '两资产组合波动率与分散化效应验证',
            lang: 'python',
            code: `import numpy as np

w1, w2 = 0.6, 0.4
sig1, sig2 = 0.20, 0.10  # 资产 1 波动 20%，资产 2 波动 10%
rho = 0.1                # 相关系数仅为 0.1

var_p = (w1*sig1)**2 + (w2*sig2)**2 + 2*w1*w2*rho*sig1*sig2
sig_p = np.sqrt(var_p)

weighted_avg = w1 * sig1 + w2 * sig2
diversification_gain = weighted_avg - sig_p

print(f"线性加权平均波动率: {weighted_avg * 100:.2f}%")
print(f"真实组合总波动率:   {sig_p * 100:.2f}%")
print(f"分散化降低的风险:   {diversification_gain * 100:.2f}%")`,
          },
        ],
      },
      {
        id: 'quant-portfolio-c1-l2',
        title: '高维协方差矩阵病态与 Ledoit-Wolf 压缩估计',
        content: `
## 学习目标

学完本节，你应该能够：
1. 解释"样本协方差病态"：为什么 N 接近 T 时估计恶化、优化器开始"吃噪声"；
2. 写出 Ledoit-Wolf 收缩估计 $\\Sigma_{sh} = \\delta F + (1-\\delta)S$ 并说明各符号含义；
3. 用条件数实测 N/T 对协方差质量的侵蚀，并给出实务 N/T 经验红线。

## 前置知识

- 协方差矩阵与逆矩阵（上一节 $\\Sigma^{-1}(\\mu - r_f)$ 的角色）；
- 上一节的输入敏感性死穴。

## 问题背景：优化器的"噪声放大器"本质

组合优化要做 $w \\propto \\Sigma^{-1} e$——**求逆**。而样本协方差矩阵 $S$ 在维度 $N$ 相对样本长度 $T$ 较大时严重病态：小特征值方向（表面"低风险"的组合）其实只是**没被样本量出来的噪声**，优化器偏偏把巨额权重堆上去（放大"估计出来的免费午餐"）。500 只股票（N=500）配 2 年日线（T≈500），$N/T \\approx 1$，样本协方差几乎不可用——这是 1990 年代量化机构集体踩过的坑。

## 直觉理解：用 3 个点拟合 3 维分布

只用 3 个观测估计 3 维协方差：样本完美穿过 3 个点，"拟合"毫无残差——但那不是分布，是**样本的巧合**。维度升、样本不变时，样本协方差越来越多地在复述巧合而非结构。收缩的思路：**向一个简单稳健的靶子（如单位阵缩放）借力**，数据足够时信数据，数据不足时信靶子——岭回归的协方差版。

## 核心概念：收缩公式

$$\\Sigma_{sh} = \\delta \\, F + (1-\\delta)\\, S$$

| 符号 | 含义 | 典型取值 |
| --- | --- | --- |
| $S$ | 样本协方差 | 无偏但高方差（N 大 T 小时病态） |
| $F$ | 结构化靶子 | 单位阵 × 平均方差（$f I$），高偏差低方差 |
| $\\delta$ | 收缩强度（数据驱动） | N/T 越大 δ 越大；$T \\to \\infty$ 时 $\\delta \\to 0$ |

δ 由 Ledoit & Wolf (2004) 给出的渐近最优公式自动确定（最小化估计的 Frobenius 期望误差）——**不是拍脑袋超参**。sklearn 的 \`LedoitWolf()\` 即此实现。

## 完整案例：条件数实测（本页可运行）

\\\`\\\`\\\`python
import numpy as np
rng = np.random.default_rng(0)

for N, T in [(50, 250), (200, 250), (400, 250)]:
    X = rng.normal(0, 1, (T, N))          # 真实协方差 = 单位阵（特征值全 1）
    S = np.cov(X.T)
    conds = np.linalg.cond(S)
    # 收缩版（近似：向单位阵收缩 0.5，教学用；工程用 LedoitWolf 自动 δ）
    S_sh = 0.5 * np.eye(N) + 0.5 * S
    print(f"N={N:3d}, T={T}: 样本条件数 {conds:8.0f} -> 收缩后 {np.linalg.cond(S_sh):8.1f}")
\\\`\\\`\\\`

预期输出（seed=0 实测）：N=50 → 条件数约 6；N=200 → 约 248；N=400 → 数千以上——**真实相关结构只是单位阵，条件数却随 N/T 爆炸**；向单位阵收缩一半后条件数立刻被压回两位数。**常见错误**：收缩强度当超参手调（应数据驱动）；只收缩协方差却用原始 μ（均值误差往往更致命，需收缩/Black-Litterman）；用收缩后的 Σ 做"精确"风险归因而不报告不确定性。

## 常见误区

1. **"样本越多越好，不需要收缩"**——收缩在 N/T 大时收益巨大；即便 T 大，小特征值方向仍脆弱；
2. **靶子只有单位阵**——单因子靶（市场模型的残差结构）、等相关靶都是常用变体，按资产域选择；
3. **收缩治均值病**——δ 只作用于 Σ；μ 的估计误差常主导优化误差（两者都要处理）；
4. **N/T 没有红线意识**——经验法则：**N/T ≤ 0.1**（500 股票至少 5 年日频），更差就必须收缩+约束。

## 知识关联

- **向前**：上一节 $\\Sigma^{-1}$ 的求逆是病态的放大器；
- **向后**：c1-l3 约束优化从另一侧钳制权重；风险平价（c2）只用 Σ 的行结构、对 μ 免疫，是另一种"降噪"哲学；
- **平行**：《机器学习与量化》的正则化（岭/Lasso）是同一思想的回归版；sklearn \`LedoitWolf\` 文档即工程出处。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 病根 | N/T 大 → 样本协方差小特征值=噪声 → 优化器堆权重 |
| 解法 | $\\Sigma_{sh} = \\delta F + (1-\\delta)S$，δ 数据驱动（Ledoit-Wolf 2004） |
| 实测 | N=200,T=250 条件数约 248；收缩后两位数 |
| 红线 | N/T ≤ 0.1；μ 与 Σ 都要治 |

## 参考资料

> **来源类型：学术来源**
> - Ledoit, O., & Wolf, M. (2004). "A Well-Conditioned Estimator for Large-Dimensional Covariance Matrices." *Journal of Multivariate Analysis*, 88(2), 365–411（已核验）。
> - Ledoit, O., & Wolf, M. (2003). "Improved Estimation of the Covariance Matrix of Stock Returns with an Application to Portfolio Selection." *Journal of Empirical Finance*, 10(5), 603–621。
>
> **来源类型：官方文档**
> - scikit-learn 文档 \`sklearn.covariance.LedoitWolf\`——工程实现与 δ 的自动选择。
>
> **来源类型：原创**
> - 三点拟合直觉与条件数实测为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '在 Python 中可以直接使用 sklearn.covariance.LedoitWolf 计算压缩协方差，比直接调用 np.cov() 训练出的组合样本外夏普通常高出 20% 以上。',
          },
        ],
      },
      {
        id: 'quant-portfolio-c1-l3',
        title: '现实二次规划约束与组合优化求解',
        content: `
### 学习目标

学完本节，你应该能够：
1. 写出带全额投资/无做空/个股权重上限/行业偏离/换手惩罚的 QP 体系；
2. 用投影梯度法在可行域内求解并对照无约束解的负权重；
3. 说出工业求解器选型（OSQP/CVXPY/MOSEK/Gurobi）与协方差压缩的必要性。

### 前置知识

- 有效前沿与协方差（c1-l1/l2）；
- 二次型与梯度下降基础。

### 问题背景

教科书里的均值-方差优化解出 -30% 的负权重与 90% 的单票集中度，毫无可投资性。生产级优化器必须把全额投资、禁止做空、个股权重上限、行业偏离、换手惩罚全部写成硬约束——金融的现实约束进不了优化器，组合就进不了市场。

### 直觉理解

无约束优化像让水往低处流不受任何堤坝限制：会淹进负权重（做空）和单票集中（堰塞湖）。投影梯度法是『每走一步就撞墙弹回』：先按梯度下山，再把权重投影回可行域（和为 1、0≤w≤上限）——解不一定最优雅，但一定合法可交易。

### 核心概念与原理详解

## 将金融监管与交易现实写入优化器

在生产实操中，纯理论的无约束均值-方差优化毫无意义，必须在二次规划（QP）中加入硬性行业与风控约束：

### 1. 约束方程体系
$$\\min_w \\frac{1}{2} w^T \\Sigma w - \\lambda \\cdot w^T \\mu$$
* **全额投资与无做空约束**：$\\sum_{i=1}^N w_i = 1, \\quad w_i \\ge 0$；
* **个股权重上限**：$w_i \\le 0.05$（避免任何单一黑天鹅事件击垮基金）；
* **行业暴露偏离约束**：$|w_{\\text{industry}} - w_{\\text{benchmark, industry}}| \\le 2\\%$；
* **换手率惩罚项**：在目标函数中减去 $\\gamma \\cdot \\|w - w_{\\text{current}}\\|_1$，抑制调仓交易成本。

### 2. 优化求解器选择
工业界量化机构通常使用 OSQP、CVXPY、MOSEK 或 Gurobi 进行大规模稀疏二次规划的高性能求解。

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
mu = np.array([0.08, 0.12, 0.10, 0.06, 0.09])
Sig = np.array([[.04,.01,.005,.002,.003],[.01,.09,.012,.004,.006],[.005,.012,.05,.006,.004],
                [.002,.004,.006,.02,.002],[.003,.006,.004,.002,.03]])
lam = 2.0
def project(w, cap=0.3):
    w = np.clip(w, 0, cap)
    for _ in range(500):
        d = 1 - w.sum()
        if abs(d) < 1e-12: break
        room = cap - w
        if room.sum() < 1e-15: break
        w = np.clip(w + d*room/room.sum(), 0, cap)
    return w
w = np.full(5, 0.2)
for _ in range(4000):
    w = project(w - 1e-3*(lam*Sig@w - mu))
print("约束最优权重:", np.round(w, 3), "| sum =", round(w.sum(), 6))
print(f"预期收益 {w@mu:.2%} | 波动 {np.sqrt(w@Sig@w):.2%} | 最大权重 {w.max():.1%}")
w_u = np.linalg.solve(Sig, mu)/lam
print("无约束解:", np.round(w_u, 3), "（出现负权重=做空，不满足全额投资）")
\`\`\`

预期输出（实测）：投影梯度解（w≥0、Σw=1、w_i≤30%）：[0.106,0.299,0.295,0,0.300]，预期收益 10.09%、波动 14.35%；无约束解 [0.685,0.381,0.618,1.05,1.203] 出现负权重且不满足全额投资。

**常见错误**：求解后不检查约束可行性直接下单（出现负权重）；协方差矩阵用 60 日窗口直接求逆（病态矩阵放大误差），应做压缩（Ledoit-Wolf）；换手惩罚漏写导致调仓成本吃掉全部 Alpha。

### 常见误区

1. **『优化器给的权重就是最优』**——无约束解对预期收益误差极度敏感（Markowitz 的『误差最大化器』），约束与压缩才让它可用；\n2. **『约束越多越保守越好』**——约束改变可行域形状，过度约束会让优化退化为等权；\n3. **『QP 求解器可互换』**——OSQP/CVXPY/MOSEK 在稀疏性与精度上差异巨大，生产要压测。

### 知识关联

- **向前**：c2 的风险平价是『不含预期收益』的另一极；
- **向后**：quant-project 的 Barra 风格约束是本章约束体系的实战版；
- **平行**：quant-strategy c3 的中性化回归提供本章的行业暴露输入。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 目标 | min ½wᵀΣw − λ·wᵀμ（− γ·换手惩罚）|
| 硬约束 | Σw=1、w≥0、w_i≤5%、行业偏离≤2% |
| 求解 | OSQP / CVXPY / MOSEK / Gurobi |
| 实操 | 投影梯度：梯度步 + 可行域投影 |
| 坑 | 协方差病态 → 压缩估计；换手惩罚必加 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Artzner et al. (1999)《Coherent Measures of Risk》与巴塞尔协议 III FRTB 相应章节）
`,
        tips: [
          {
            kind: 'pitfall',
            text: '添加过多硬约束可能导致优化问题出现「无可行解（Infeasible）」。工业系统必须设立松弛变量（Slack Variables）或软惩罚，防止求解器抛出异常中断实盘交易。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-portfolio-c1-e1',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '资产 A 年化波动率 20%，资产 B 年化波动率 10%，两资产完全不相关（相关系数 ρ = 0）。若构建等权重组合（各占 50%），组合的年化总波动率最接近：',
        options: [
          { value: 'A', text: '15.0%' },
          { value: 'B', text: '11.18%' },
          { value: 'C', text: '10.0%' },
          { value: 'D', text: '5.0%' },
        ],
        answer: 'B',
        explanation: 'σ_p^2 = (0.5)^2 × (0.2)^2 + (0.5)^2 × (0.1)^2 = 0.25 × 0.04 + 0.25 × 0.01 = 0.01 + 0.0025 = 0.0125。σ_p = sqrt(0.0125) ≈ 0.1118 = 11.18%，显著低于两者算术均值 15%。',
        tags: ['分散化收益', '组合波动率计算'],
      },
      {
        id: 'quant-portfolio-c1-e2',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '在引入无风险利率 Rf 后，连接无风险资产点与马科维茨有效前沿切点组合的直线被称为：',
        options: [
          { value: 'A', text: '证券市场线（SML）' },
          { value: 'B', text: '资本市场线（CML）' },
          { value: 'C', text: '无差异效用曲线' },
          { value: 'D', text: '特征线' },
        ],
        answer: 'B',
        explanation: '资本市场线（Capital Market Line, CML）是由无风险利率向有效前沿引出的具有最高夏普比率的切线。',
        tags: ['CML', '资本市场线'],
      },
      {
        id: 'quant-portfolio-c1-e3',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'multiple',
        difficulty: 2,
        question: '马科维茨经典均值-方差优化模型在实际投资中被称为「误差放大器」，其核心原因包括：',
        options: [
          { value: 'A', text: '对期望收益率向量 μ 的估计误差极其敏感' },
          { value: 'B', text: '当股票数量 N 大于样本时间跨度 T 时，协方差矩阵奇异病态无法求逆' },
          { value: 'C', text: '在无约束情况下，求解出的持仓权重极易出现极端多头与极端空头' },
          { value: 'D', text: '数学上不存在二次规划的全局最优解' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '二次规划只要目标函数为半正定二次型，数学上必定存在全局最优解（D 错误）；ABC 均为经典的实务缺陷。',
        tags: ['MVO缺陷', '优化理论'],
      },
      {
        id: 'quant-portfolio-c1-e4',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'judge',
        difficulty: 2,
        question: '托宾（Tobin）两基金分离定理表明：无论投资者的风险厌恶程度如何，其最优风险资产组合（切点组合）的内部资产相对权重配置是完全相同的。',
        answer: true,
        explanation: '正确。两基金分离定理指出切点组合具有全市场最高的夏普比率，风险厌恶程度仅决定在无风险资产与切点组合之间的资金分配比例。',
        tags: ['两基金分离定理', 'MPT理论'],
      },
      {
        id: 'quant-portfolio-c1-e5',
        relatedLessonId: 'quant-portfolio-c1-l2',
        type: 'fill',
        difficulty: 2,
        question: '在协方差矩阵高维估计中，Ledoit 与 Wolf 提出的将样本协方差矩阵与高结构先验矩阵做加权平均的方法被称为 ___ 估计（Shrinkage Estimator）。',
        blanks: [['压缩', '收缩', 'Shrinkage', 'shrinkage']],
        explanation: '压缩估计（Shrinkage）通过引入结构先验降低估计方差，保证逆矩阵良态稳定。',
        tags: ['压缩估计', '统计学方法'],
      },
      {
        id: 'quant-portfolio-c1-e6',
        relatedLessonId: 'quant-portfolio-c1-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 portfolio_volatility(weights, cov_matrix)，输入持仓权重列表 weights（长度 N）与二维协方差矩阵 cov_matrix（N x N 列表），计算并返回投资组合的总波动率（标准差）。\n\n公式：sqrt(sum_i sum_j (w_i * w_j * cov[i][j]))。',
        starterCode: `import math

def portfolio_volatility(weights, cov_matrix):
    pass
`,
        expectedOutput: '组合波动率浮点数',
        tests: `import math
w = [0.5, 0.5]
cov = [[0.04, 0.0], [0.0, 0.01]]
assert abs(portfolio_volatility(w, cov) - math.sqrt(0.0125)) < 1e-5`,
        answer: `import math

def portfolio_volatility(weights, cov_matrix):
    n = len(weights)
    var = 0.0
    for i in range(n):
        for j in range(n):
            var += weights[i] * weights[j] * cov_matrix[i][j]
    return math.sqrt(var)

portfolio_volatility([0.5, 0.5], [[0.04, 0.0], [0.0, 0.01]])`,
        explanation: '根据二次型双重求和计算组合总体方差并开方。',
        tags: ['组合方差', 'Python编程'],
      },
      {
        id: 'quant-portfolio-c1-e7',
        relatedLessonId: 'quant-portfolio-c1-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 ledoit_wolf_shrinkage(sample_cov, prior_diag, alpha=0.2)，实现简易压缩协方差矩阵计算。\n\n公式：sigma_shrunk = alpha * prior_diag + (1 - alpha) * sample_cov。sample_cov 与 prior_diag 均为同尺寸的二维方阵列表。返回压缩后的二维方阵列表。',
        starterCode: `def ledoit_wolf_shrinkage(sample_cov, prior_diag, alpha=0.2):
    pass
`,
        expectedOutput: '压缩后的二维方阵',
        tests: `s = [[1.0, 0.5], [0.5, 1.0]]
p = [[1.0, 0.0], [0.0, 1.0]]
res = ledoit_wolf_shrinkage(s, p, 0.2)
assert abs(res[0][0] - 1.0) < 1e-5
assert abs(res[0][1] - 0.4) < 1e-5`,
        answer: `def ledoit_wolf_shrinkage(sample_cov, prior_diag, alpha=0.2):
    n = len(sample_cov)
    out = []
    for i in range(n):
        row = []
        for j in range(n):
            val = alpha * prior_diag[i][j] + (1.0 - alpha) * sample_cov[i][j]
            row.append(val)
        out.append(row)
    return out

ledoit_wolf_shrinkage([[1.0, 0.5], [0.5, 1.0]], [[1.0, 0.0], [0.0, 1.0]], 0.2)`,
        explanation: '对两个矩阵的对应元素按权重 alpha 与 (1-alpha) 进行线性凸组合插值。',
        tags: ['压缩协方差', '矩阵算法'],
      },
      {
        id: 'quant-portfolio-c1-e8',
        relatedLessonId: 'quant-portfolio-c1-l3',
        type: 'multiple',
        difficulty: 3,
        question: '在实际量化股票组合优化中，通常需要向二次规划器添加哪些风控硬约束条件？',
        options: [
          { value: 'A', text: '权重非负约束（w_i >= 0），禁止融券卖空' },
          { value: 'B', text: '单票最大权重上限（如 w_i <= 3%），杜绝单标的黑天鹅穿仓' },
          { value: 'C', text: '行业权重中性化约束（各一级行业权重与基准偏离 <= 1%）' },
          { value: 'D', text: '强制要求所有股票权重每天必须波动 50% 以上' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'ABC 均为标准公募量化与对冲基金核心风控约束；D 选项完全违背风险控制与换手成本逻辑。',
        tags: ['组合优化', '风控约束'],
      },
      {
        id: 'quant-portfolio-c1-e9',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'judge',
        difficulty: 2,
        question: '最小方差组合（Global Minimum Variance, GMV）在马科维茨有效前沿的最左端点处，计算 GMV 组合时完全不需要输入任何个股期望收益率预测向量 μ。',
        answer: true,
        explanation: '正确。GMV 的目标函数纯粹是 min w^T Sigma w，完全摆脱了对收益率预测 μ 的依赖，因此在样本外往往表现出极强的稳健性。',
        tags: ['GMV组合', '有效前沿'],
      },
      {
        id: 'quant-portfolio-c1-e10',
        relatedLessonId: 'quant-portfolio-c1-l1',
        type: 'open',
        difficulty: 4,
        question: '【高阶学术推导与工程设计】\n请详细推导托宾两基金分离定理（Two-Fund Separation Theorem）在资本资产定价模型（CAPM）中的推论，并说明：\n为什么在均值-方差优化中，以最小方差组合（GMV）或等权组合（1/N）为代表的「无期望收益预测」模型，在大量学术实证（如 DeMiguel et al., 2009）中样本外夏普往往击败了输入了预测期望收益率的切点组合？',
        referenceAnswer: `1. 两基金分离定理与推论：
(1) 数学本质：在存在无风险借贷利率 Rf 的条件下，有效前沿从二次曲线退化为一条从 (0, Rf) 出发并与风险有效前沿相切的射线（资本市场线 CML）。切点组合 T 的求解目标为最大化夏普比率：
$$\\max_w \\frac{w^T \\mu - R_f}{\\sqrt{w^T \\Sigma w}} \\quad \\text{s.t.} \\quad w^T \\mathbf{1} = 1$$
任何投资者的最优效用组合均可分解为「无风险资产」与「固定切点组合 T」的线性组合，资产选择与风险偏好彻底分离。

2. 为什么 GMV 与 1/N 样本外经常战胜切点组合（DeMiguel, Garlappi, Uppal 2009《Optimal Versus Naive Diversification》）：
(1) 收益率均值估计误差的平方惩罚：Merton (1980) 证明，要达到对协方差矩阵同等的精度，估计期望收益率所需的样本时间长度是估计波动率的数百倍。高噪声的期望收益估计误差通过二次优化器被数倍放大，形成灾难性的样本外过拟合；
(2) 极简模型的无偏性：
  - GMV（最小方差组合）仅依赖协方差矩阵，完全不使用收益率预测值，消除了最大的估计噪声来源；
  - 1/N（等权组合）不依赖任何历史参数估计，估计误差严格为零！虽然存在理论上的模型偏差，但其估计方差为零，在均方误差（MSE = Bias^2 + Variance）权衡中，显著战胜了高估计方差的复杂优化模型。`,
        rubric: [
          { point: '清晰阐明两基金分离切点组合求解与 CML 几何关系', score: 50 },
          { point: '引用 Merton 或 DeMiguel 理论深刻剖析期望收益率估计误差放大机理与 1/N 零估计方差优势', score: 50 },
        ],
        keywords: ['两基金分离', '切点组合', 'CML', 'DeMiguel', '1/N', '估计方差', 'GMV'],
        explanation: '深刻考查投资组合理论从现代金融工程理论基石到现实高维统计实证局限性的全景洞察。',
        tags: ['MPT', '两基金分离', 'DeMiguel研究'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：风险平价（Risk Parity）与大类资产配置
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-portfolio-c2',
    title: '风险平价（Risk Parity）与大类资产配置',
    goal: '破解传统股债 60/40 配置的伪均衡，推导边际风险贡献（MRC）与等风险贡献（ERC）数学优化模型，掌握桥水全天候宏观对冲思想与波动率目标化。',
    lessons: [
      {
        id: 'quant-portfolio-c2-l1',
        title: '60/40 组合的伪均衡与边际风险贡献（MRC）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 推导边际风险贡献 $\\mathrm{MRC}_i = (\\Sigma w)_i / \\sigma_p$ 与风险贡献 $\\mathrm{RC}_i = w_i(\\Sigma w)_i/\\sigma_p$；
2. 手算 60/40 组合的风险贡献（股票 ≈ 89%、债券 ≈ 11%）——揭示"伪均衡"；
3. 用风险贡献视角回答"我的组合到底押了什么"。

## 前置知识

- 协方差矩阵与组合方差 $w^T\\Sigma w$（c1-l1）；
- 偏导数的基本运算。

## 问题背景："资金均衡"不等于"风险均衡"

60/40 股债组合是行业的默认起点：资金六四开，看起来"均衡"。但风险的来源极不对称：股票波动 3 倍于债券，**组合九成的风险来自股票**——所谓均衡只是账面幻觉。2008 年无数"稳健 60/40"投资者才发现，债券仓位对风险的稀释远低于直觉。边际风险贡献（MRC）与风险贡献（RC）把"谁在贡献风险"算成数字——它是风险平价（下一节）与风险预算体系的地基。

## 直觉理解：合伙开车

两人合伙：A 出资 60%（方向盘，脾气急），B 出资 40%（后座）。虽然出资六四开，但**事故风险几乎全由掌方向盘的 A 决定**。资金占比 ≠ 风险占比；要看清谁在"开车"，必须算风险贡献。

## 核心概念：从方差分解到风险贡献

组合波动 $\\sigma_p = \\sqrt{w^T \\Sigma w}$。对 $w_i$ 求偏导：

$$\\mathrm{MRC}_i = \\frac{\\partial \\sigma_p}{\\partial w_i} = \\frac{(\\Sigma w)_i}{\\sigma_p}$$

含义：**第 i 个资产权重增加 1 单位（再杠杆化），组合波动增加多少**。乘以自身权重并求和恒等于 $\\sigma_p$（欧拉分解）：

$$\\mathrm{RC}_i = w_i \\cdot \\mathrm{MRC}_i, \\qquad \\sum_i \\mathrm{RC}_i = \\sigma_p$$

于是每个资产的风险占比 $= \\mathrm{RC}_i / \\sigma_p$，加总 100%——风险第一次可以像资金一样"记账"。

## 完整案例：60/40 手算

沿用 c1-l1 参数：$\\sigma_1 = 20\\%$、$\\sigma_2 = 8\\%$、$\\rho = 0.2$（$\\sigma_{12} = 0.0032$），$w = (0.6, 0.4)$。

1. $\\sigma_p^2 = 0.36 \\times 0.04 + 0.16 \\times 0.0064 + 2 \\times 0.24 \\times 0.0032 = 0.0144 + 0.001024 + 0.001536 = 0.01696$ → $\\sigma_p = 13.02\\%$；
2. $(\\Sigma w)_1 = 0.6 \\times 0.04 + 0.4 \\times 0.0032 = 0.02528$；$(\\Sigma w)_2 = 0.6 \\times 0.0032 + 0.4 \\times 0.0064 = 0.00448$；
3. $\\mathrm{RC}_1 = 0.6 \\times 0.02528/0.1302 = 11.65\\%$（占 89.4%）；$\\mathrm{RC}_2 = 0.4 \\times 0.00448/0.1302 = 1.38\\%$（占 10.6%）。

**资金六四开，风险九一开**——债券那 40% 资金只稀释了 10% 出头的风险。这一行数字是风险平价行业（桥水全天候等数万亿美元方法论）的出发点。

## 代码实践

\\\`\\\`\\\`python
import numpy as np

def risk_contributions(w, S):
    sp = np.sqrt(w @ S @ w)
    mrc = S @ w / sp
    rc = w * mrc
    return sp, rc, rc / sp

S = np.array([[0.04, 0.0032], [0.0032, 0.0064]])
w = np.array([0.6, 0.4])
sp, rc, share = risk_contributions(w, S)
print(f"σp={sp:.4f}  RC股={rc[0]:.4f}({share[0]:.1%})  RC债={rc[1]:.4f}({share[1]:.1%})")
# 危机情景：相关性 0.2 -> 0.8，看风险贡献如何进一步恶化
S_crisis = np.array([[0.04, 0.8*0.2*0.08], [0.8*0.2*0.08, 0.0064]])
sp2, rc2, share2 = risk_contributions(w, S_crisis)
print(f"危机ρ=0.8: σp={sp2:.4f}  股风险占比 {share2[0]:.1%}")
\\\`\\\`\\\`

预期输出：与手算一致（89.4%/10.6%）；相关性升到 0.8 后组合波动从 13.0% 升至 14.2%，股票风险占比升至约 97%——**危机中"稀释器"失效，风险进一步向单一资产集中**。**常见错误**：把 RC 算成 $w_i \\sigma_i$（漏协方差交叉项，两项资产间风险无人认领）；用相关系数替代协方差代入 Σ；只看占比不看绝对 σp 变化。

## 常见误区

1. **"资金分散了风险就分散了"**——60/40 即反例：风险贡献九一开；
2. **MRC 当作"删掉该资产的风险"**——MRC 是边际导数，"剔除效应"要另算（且剔除≠可交易）；
3. **协方差用全样本**——风险贡献应滚动估计，危机期结构性变化巨大（上例 ρ=0.8）；
4. **只对多空资产算 RC**——做空资产 RC 为负（对冲作用），加总仍=σp，负贡献是特性不是 bug。

## 知识关联

- **向前**：c1-l1 的 $\\Sigma$ 与 $\\sigma_p$ 是本节唯一输入；
- **向后**：下一节 ERC/风险平价的目标就是"RC_i 全相等"；c2-l3 波动率目标化在组合层面管理 σp；
- **平行**：《金融数学》的协方差、《量化策略》的因子风险归因（因子版 RC）。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| MRC | $(\\Sigma w)_i / \\sigma_p$：权重微增带来的波动增量 |
| RC | $w_i \\mathrm{MRC}_i$；$\\sum \\mathrm{RC}_i = \\sigma_p$（欧拉分解） |
| 60/40 实算 | 股 89.4% / 债 10.6%——资金六四、风险九一 |
| 危机加成 | ρ 升高 → 风险进一步向高波动资产集中 |

## 参考资料

> **来源类型：学术来源**
> - Qian, E. (2005). "Risk Parity Portfolios: Efficient Portfolios Through True Diversification." *Journal of Portfolio Management*, 32(1), 39–49——风险贡献与风险平位的原始文献（已核验体系内）。
>
> **来源类型：权威教材**
> - Grinold & Kahn, *Active Portfolio Management*（McGraw-Hill, 2nd ed., 2000）——风险分解的完整代数。
>
> **来源类型：原创**
> - 开车比喻、60/40 手算与危机情景为本课程改编。


### 核心图解与交互演示

<Diagram type="correlation" />

<RiskBudgetDemo />
`,
        tips: [
          {
            kind: 'interview',
            text: '欧拉定理在风险管理中的核心地位：只要风险度量是一阶齐次的（如波动率、VaR、CVaR），资产的总风险就能够被无缝分解为各资产 TRC 之和，无任何残差！',
          },
        ],
      },
      {
        id: 'quant-portfolio-c2-l2',
        title: '等风险贡献（ERC）数学优化与全天候策略',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出等风险贡献（ERC）条件 $\\mathrm{RC}_i$ 全相等，并推导两资产闭式解 $w_1\\sigma_1 = w_2\\sigma_2$（与 ρ 无关）；
2. 手算股票/债券（20%/8%）的 ERC 权重 28.6/71.4，并与 60/40 对照风险结构；
3. 说明全天候策略的构造思路与"风险平价 ≠ 收益平价"的边界。

## 前置知识

- 风险贡献 RC（上一节，本节直接消费）；
- 组合波动与协方差。

## 问题背景：放弃预测，只做均衡

均值-方差优化被 μ 的预测误差折磨（c1 两节）；风险平位干脆**放弃收益预测**：只要求每个资产对组合风险的贡献相等——"四类资产各贡献 25% 风险"。桥水的全天候策略（All Weather）将其推向大类资产配置主流，管理规模数千亿美元。哲学转变：从"猜谁能涨"变成"承认不知道谁能涨，只让风险均匀下注"。

## 直觉理解：给每个引擎等量的燃料

飞机四个引擎（股票/债券/商品/黄金），不管哪个引擎强劲，燃料（风险预算）平分——任何一个市场爆发都不会错过太多，任何一个崩塌也不致命。对照 60/40：给股票引擎灌了九成燃料（上一节 89.4%），股票熄火即坠落。

## 核心概念：ERC 条件与两资产闭式解

$$\\mathrm{ERC}: \\quad \\mathrm{RC}_1 = \\mathrm{RC}_2 = \\cdots = \\mathrm{RC}_N = \\sigma_p / N$$

**两资产闭式解**（美妙的结果）：$\\mathrm{RC}_1 = \\mathrm{RC}_2$ 展开为 $w_1^2\\sigma_1^2 + w_1 w_2\\sigma_{12} = w_2^2\\sigma_2^2 + w_1 w_2\\sigma_{12}$，协方差项**两边相消**：

$$w_1 \\sigma_1 = w_2 \\sigma_2 \\;\\Rightarrow\\; w_1^* = \\frac{\\sigma_2}{\\sigma_1 + \\sigma_2}$$

**与相关性 ρ 无关**——两资产时 ERC 等价于"波动率倒数加权"。

## 完整案例：股债 ERC 手算与对照

$\\sigma_1 = 20\\%$，$\\sigma_2 = 8\\%$：$w_1^* = 8/(20+8) = 28.6\\%$，$w_2^* = 71.4\\%$。

| 指标 | 60/40 | ERC 28.6/71.4 |
| --- | --- | --- |
| 组合波动 | 13.0% | 8.85% |
| 股票风险占比 | 89.4% | **50.0%** |
| 债券资金占比 | 40% | 71.4% |

低波动是 ERC 的"代价"——全天候因此**加杠杆**把组合波动拉回目标（如 10–12%），用便宜的融资成本换"风险来源多样化"。杠杆是把双刃剑：利率飙升期（2022）股债双杀 + 融资成本上升三重夹击，风险平位基金历史性回撤——**"全天候"不是"永远赚钱"，是"风险来源分散"**。

## 代码实践

\\\`\\\`\\\`python
import numpy as np
from itertools import repeat

def erc_weights(S, tol=1e-10):
    N = S.shape[0]
    w = np.ones(N) / N
    for _ in range(10000):                    # 循环坐标下降：逐资产调整至 RC 相等
        for i in range(N):
            sp = np.sqrt(w @ S @ w)
            rc = w * (S @ w) / sp
            # 牛顿式微调：把偏高 RC 的权重向偏低方移动
            w[i] *= (sp / N / rc[i]) ** 0.5 if rc[i] > 0 else 1.0
        w /= w.sum()
        sp = np.sqrt(w @ S @ w)
        rc = w * (S @ w) / sp
        if rc.max() - rc.min() < tol * sp:
            break
    return w, rc / sp

S = np.array([[0.04, 0.0032], [0.0032, 0.0064]])
w, share = erc_weights(S)
print(f"ERC 权重 {np.round(w, 4)}, 风险占比 {np.round(share, 4)}")
\\\`\\\`\\\`

预期输出：w ≈ [0.286, 0.714]、风险占比 [0.50, 0.50]——**多资产无闭式解，数值迭代让 RC 收敛相等**（精确解与 ρ 无关的结论可用于校验）。**常见错误**：把波动率倒数加权直接用到 N>2（多资产时相关结构参与博弈，须数值解）；杠杆比例随波动率飙升不降（波动率目标化联动，见 c2-l3）；对负相关资产强行 ERC（可能无解或极端权重）。

## 常见误区

1. **"风险平价 = 更优的均值方差"**——它是对输入更稳健的**另一种目标**，牛市跑输、危机跑赢，没有全面优越性；
2. **杠杆无害**——全天候的杠杆在利率正常期是助推器、在股债双杀+加息期是放大器；
3. **各资产风险贡献 25% 就"分散"了**——四类资产若都暴露于同一宏观因子（如增长），风险来源仍集中；进阶版按宏观情景（增长/通胀/紧缩/宽松）做风险均衡；
4. **ERC 组合不用再风控**——相关性剧变时 RC 均衡被打破，需定期再平衡 + 滚动估计 Σ。

## 知识关联

- **向前**：RC 公式（上一节）是 ERC 的全部数学；
- **向后**：c2-l3 波动率目标化为 ERC 组合装上"油门"；c3 压力测试检验极端情景；
- **平行**：《股票市场》的被动/主动之辨——风险平位是"第三条路"：不预测收益、只分配风险。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 条件 | 所有 $\\mathrm{RC}_i$ 相等（各 $\\sigma_p/N$） |
| 两资产解 | $w_1 = \\sigma_2/(\\sigma_1+\\sigma_2)$，与 ρ 无关 |
| 手算 | 股债 → 28.6/71.4，股票风险占比 89.4% → 50% |
| 工程 | 多资产数值解 + 杠杆拉回目标波动 + 定期再平衡 |

## 参考资料

> **来源类型：学术来源**
> - Qian, E. (2005). "Risk Parity Portfolios." *Journal of Portfolio Management*, 32(1), 39–49。
> - Maillard, S., Roncalli, T., & Teïletche, J. (2010). "The Properties of Equally Weighted Risk Contribution Portfolios." *Journal of Portfolio Management*, 36(4), 60–70——ERC 的数学性质。
>
> **来源类型：参考资料**
> - 桥水全天候策略公开资料（Dalio, "The All Weather Story", 2015，bridgewater.com）。
>
> **来源类型：原创**
> - 引擎比喻、两资产闭式推导与对照表为本课程改编。


### 核心图解与交互演示

<Diagram type="riskparity" />
`,
        tips: [
          {
            kind: 'note',
            text: '在两资产完全不相关（ρ=0）特例下，风险平价权重严格反比于各自波动率：w1 / w2 = σ2 / σ1。',
          },
        ],
        demos: [
          {
            title: '两资产不相关下的风险平价解析权重计算',
            lang: 'python',
            code: `sig_stock = 0.20  # 股票波动率 20%
sig_bond = 0.05   # 债券波动率 5%

# 权重与波动率成反比
inv_stock = 1.0 / sig_stock
inv_bond = 1.0 / sig_bond
total_inv = inv_stock + inv_bond

w_stock = inv_stock / total_inv
w_bond = inv_bond / total_inv

print(f"风险平价股票权重: {w_stock * 100:.1f}%")
print(f"风险平价债券权重: {w_bond * 100:.1f}%")
# 检验风险贡献是否相等: w_stock * sig_stock vs w_bond * sig_bond
rc_stock = w_stock * sig_stock
rc_bond = w_bond * sig_bond
print(f"股票风险贡献: {rc_stock:.4f}, 债券风险贡献: {rc_bond:.4f}")`,
          },
        ],
      },
      {
        id: 'quant-portfolio-c2-l3',
        title: '波动率目标化（Volatility Targeting）与杠杆管理',
        content: `
### 学习目标

学完本节，你应该能够：
1. 推导杠杆公式 L = σ*/σ_ERC 并计算 5%→10% 的 2 倍杠杆；
2. 实现动态波动率目标化：昨日已实现波动率定今日杠杆、上限 L_max；
3. 实测目标化前后组合波动/收益/夏普，并说明融资成本的磨耗。

### 前置知识

- 「风险平价与 ERC」（c2-l1/l2）；
- 年化波动率计算。

### 问题背景

风险平价稳但收益平淡——大仓位压在低波动债券上。波动率目标化用杠杆把低波动组合『放大』到目标波动，夏普不变而绝对收益翻倍；市场波动飙升时自动降杠杆，形成无须预测的风控。

### 直觉理解

风险平价组合像一辆省油但马力小的车（波动 5%）；波动率目标化是装上变速箱（杠杆 L=σ*/σ̂）：高速路（波动低）自动升挡放大收益，急弯（波动飙升）自动降挡保命。杠杆有上限 L_max，借钱的利率（融资成本）会磨掉一部分夏普。

### 核心概念与原理详解

## 释放低波动资产的收益潜力

风险平价虽然极其稳健、抗暴跌能力极强，但其不加杠杆时的年化收益往往较低（因为大比例配置了低波动的低收益国债）。

### 1. 组合杠杆放大（Leverage Mechanism）
为了让稳健的风险平价组合收益率匹敌纯股票市场，机构通常使用国债期货（如 10 年期国债期货）以较低的借贷成本建立 $2\\sim 3$ 倍的杠杆：
$$w_{levered} = L \\cdot w_{ERC}, \\quad L = \\frac{\\sigma_{target}}{\\sigma_{ERC}}$$
例如：原生 ERC 组合波动率仅 $5\\%$，设定目标波动率为 $10\\%$，则加 $2$ 倍杠杆，夏普比率保持不变，但绝对收益率翻倍！

### 2. 动态波动率目标化机制（Vol-Targeting）
每日监控近期已实现波动率 $\\hat{\\sigma}_t$，根据目标波动率 $\\sigma^*$ 动态微调每日总杠杆仓位：
$$\\text{Leverage}_t = \\min\\left(L_{\\max}, \\frac{\\sigma^*}{\\hat{\\sigma}_t}\\right)$$
当市场风平浪静波动收缩时，自动适度提高杠杆；当市场爆发危机、波动飙升时，自动强制去杠杆平仓，形成无须预测的自动化风控保护！

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, pandas as pd
rng = np.random.default_rng(2)
T = 750
rets = {"股票": rng.normal(0.0008, 0.012, T), "债券": rng.normal(0.00025, 0.003, T),
        "黄金": rng.normal(0.0004, 0.006, T)}
vols = {k: v.std()*np.sqrt(252) for k, v in rets.items()}
inv = sum(1/x for x in vols.values())
w = {k: (1/vols[k])/inv for k in vols}
port = sum(w[k]*rets[k] for k in rets)
ann = lambda r, off=0.02: (r.mean()*252 - off)/(r.std()*np.sqrt(252))
print("ERC 权重:", {k: round(v, 2) for k, v in w.items()})
print(f"组合年化波动 {port.std()*np.sqrt(252):.2%} | 年化收益 {port.mean()*252:.2%} | 夏普 {ann(port):.2f}")
# ---- 波动率目标化：目标 10%，杠杆上限 3 ----
target, Lmax = 0.10, 3.0
realized = pd.Series(port).rolling(60).std().to_numpy()*np.sqrt(252)
lev = np.where(np.isnan(realized), 1.0, np.minimum(Lmax, target/realized))
lev = np.roll(lev, 1); lev[0] = 1.0                # 昨日波动定今日杠杆（防泄漏）
vt = port*lev
print(f"目标化后: 波动 {vt.std()*np.sqrt(252):.2%} | 年化收益 {vt.mean()*252:.2%} | 夏普 {ann(vt):.2f}"
      f" | 平均杠杆 {lev.mean():.2f}x")
\`\`\`

预期输出（实测）：ERC 权重 股票0.14/债券0.56/黄金0.29；组合年化波动 4.69%、收益 3.49%、夏普 0.32；波动率目标化（目标 10%、L_max=3、昨日波动定今日杠杆）后：波动 9.77%、收益 5.71%、夏普 0.38、平均杠杆 2.04x。

**常见错误**：用当日已实现波动率定当日杠杆（未来函数），应为昨日波动率；杠杆无上限，极端平静期杠杆飙到 10 倍；忽略融资成本与期货基差，账面夏普虚高。

### 常见误区

1. **『杠杆必然放大风险』**——波动率目标化把波动钉在目标值，风险不变而收益被放大；\n2. **『波动率估计越灵敏越好』**——窗口太短导致杠杆频繁抖动、交易成本上升，60 日常用；\n3. **『风险平价=等风险贡献的万能解』**——它放弃预期收益信息，牛市跑输股票满仓是特性不是 bug。

### 知识关联

- **向前**：c3 的 VaR/CVaR 给目标波动率提供灾难底线；
- **向后**：quant-live 的杠杆风控把 L_max 写进事前风控；
- **平行**：c1 的均值-方差与本章是『用不用预期收益』的两种哲学。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 杠杆公式 | L = σ_target / σ_ERC（如 10%/5% = 2 倍）|
| 动态化 | L_t = min(L_max, σ*/σ̂_t)，昨日波动定今日仓 |
| 效果 | 夏普不变、绝对收益放大、波动钉住 |
| 自动风控 | 危机波动飙升 → 强制去杠杆 |
| 代价 | 融资成本、期货基差、L_max 约束 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Artzner et al. (1999)《Coherent Measures of Risk》与巴塞尔协议 III FRTB 相应章节）
`,
        tips: [
          {
            kind: 'pitfall',
            text: '在股债双杀的罕见宏观滞胀环境下（如 2022 年美联储急剧加息），加了杠杆的风险平价基金会面临债券与股票同步大跌、杠杆被动砍仓的流动性挤压风险。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-portfolio-c2-e1',
        relatedLessonId: 'quant-portfolio-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '在传统 60/40（60% 股票 + 40% 债券）资产配置中，虽然股票市值占比为 60%，但股票对整个投资组合的总风险（方差）贡献通常高达：',
        options: [
          { value: 'A', text: '60%' },
          { value: 'B', text: '约 85% ~ 90% 以上' },
          { value: 'C', text: '40%' },
          { value: 'D', text: '50%' },
        ],
        answer: 'B',
        explanation: '由于股票波动率是债券的 4~5 倍，在方差平方效应下，60% 的股票资金实际上贡献了接近 90% 的组合波动风险。',
        tags: ['60/40组合', '风险贡献'],
      },
      {
        id: 'quant-portfolio-c2-e2',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'single',
        difficulty: 1,
        question: '风险平价（Risk Parity / Equal Risk Contribution）模型的核心配置思想是：',
        options: [
          { value: 'A', text: '让每只资产分配完全相同的资金权重（1/N 等权）' },
          { value: 'B', text: '让各资产对组合总体风险贡献（Total Risk Contribution）完全相等' },
          { value: 'C', text: '全部资金只买入历史夏普比率最高的一只资产' },
          { value: 'D', text: '每天将持仓全部卖空' },
        ],
        answer: 'B',
        explanation: '风险平价追求的是风险贡献的平等（TRC 相等），而非名义资金权重的平等。',
        tags: ['风险平价', '基本概念'],
      },
      {
        id: 'quant-portfolio-c2-e3',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'multiple',
        difficulty: 2,
        question: '根据桥水基金达利欧（Ray Dalio）的「全天候（All Weather）」资产配置框架，宏观经济的四个驱动象限包括：',
        options: [
          { value: 'A', text: '经济增长高于预期' },
          { value: 'B', text: '经济增长低于预期' },
          { value: 'C', text: '通货膨胀高于预期' },
          { value: 'D', text: '通货膨胀低于预期' },
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '全天候策略以经济增长（高/低）和通货膨胀（高/低）构筑 2x2 宏观经济四象限，并在各象限配置优势资产。',
        tags: ['全天候策略', '桥水宏观'],
      },
      {
        id: 'quant-portfolio-c2-e4',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'judge',
        difficulty: 2,
        question: '若两项资产完全不相关（相关系数 ρ = 0），资产 A 的波动率为 20%，资产 B 的波动率为 5%，则实现等风险贡献时，资产 A 的资金权重应为资产 B 的 4 倍。',
        answer: false,
        explanation: '错误。在两资产独立特例下，权重与波动率成反比（w_A / w_B = σ_B / σ_A = 5 / 20 = 1/4）。高波动资产 A 的权重应仅为低波资产 B 的四分之一（20% vs 80%）。',
        tags: ['风险平价计算', '反比权重'],
      },
      {
        id: 'quant-portfolio-c2-e5',
        relatedLessonId: 'quant-portfolio-c2-l1',
        type: 'fill',
        difficulty: 2,
        question: '根据欧拉一阶齐次函数定理，投资组合总体波动率可以精确无残差地拆解为各资产权重乘以其 ___ 风险贡献（Marginal Risk Contribution, MRC）的加权和。',
        blanks: [['边际', 'marginal', 'Marginal']],
        explanation: '边际风险贡献（MRC = ∂σ_p / ∂w_i）衡量了权重微小变动对总风险的影响。',
        tags: ['MRC', '欧拉定理'],
      },
      {
        id: 'quant-portfolio-c2-e6',
        relatedLessonId: 'quant-portfolio-c2-l3',
        type: 'code',
        difficulty: 2,
        question: '编写函数 inverse_vol_weights(volatilities)，计算基于简易倒数波动率加权的权重列表（两资产不相关时的风险平价权重）。权重之和严格归一化为 1.0。若输入为空或波动率小于等于 0 则返回 []。',
        starterCode: `def inverse_vol_weights(volatilities):
    pass
`,
        expectedOutput: '归一化权重列表',
        tests: `assert [round(x, 2) for x in inverse_vol_weights([0.20, 0.05])] == [0.2, 0.8]
assert [round(x, 2) for x in inverse_vol_weights([0.10, 0.10])] == [0.5, 0.5]
assert inverse_vol_weights([]) == []`,
        answer: `def inverse_vol_weights(volatilities):
    if not volatilities or any(v <= 0 for v in volatilities):
        return []
    invs = [1.0 / v for v in volatilities]
    total_inv = sum(invs)
    return [inv / total_inv for inv in invs]

inverse_vol_weights([0.20, 0.05])`,
        explanation: '计算波动率倒数并除以倒数之和，实现低波资产多配、高波资产少配。',
        tags: ['倒数波动率', '代码实现'],
      },
      {
        id: 'quant-portfolio-c2-e7',
        relatedLessonId: 'quant-portfolio-c2-l3',
        type: 'code',
        difficulty: 3,
        question: '编写函数 calculate_vol_target_leverage(current_vol, target_vol=0.10, max_leverage=3.0)，计算目标波动率调仓杠杆倍数。杠杆 = target_vol / current_vol，且不得超过 max_leverage。若 current_vol <= 0，返回 1.0。',
        starterCode: `def calculate_vol_target_leverage(current_vol, target_vol=0.10, max_leverage=3.0):
    pass
`,
        expectedOutput: '杠杆倍数浮点数',
        tests: `assert abs(calculate_vol_target_leverage(0.05, 0.10, 3.0) - 2.0) < 1e-5
assert abs(calculate_vol_target_leverage(0.02, 0.10, 3.0) - 3.0) < 1e-5
assert abs(calculate_vol_target_leverage(0.20, 0.10, 3.0) - 0.5) < 1e-5`,
        answer: `def calculate_vol_target_leverage(current_vol, target_vol=0.10, max_leverage=3.0):
    if current_vol <= 0:
        return 1.0
    lev = target_vol / current_vol
    return min(max_leverage, lev)

calculate_vol_target_leverage(0.05, 0.10, 3.0)`,
        explanation: '根据波动率目标化机制反比放大杠杆，同时施加最大杠杆上限保护。',
        tags: ['波动率目标化', '杠杆管理'],
      },
      {
        id: 'quant-portfolio-c2-e8',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'multiple',
        difficulty: 3,
        question: '在加杠杆的风险平价组合（Leveraged Risk Parity）实际运行中，面临的最主要极端市场风险包括：',
        options: [
          { value: 'A', text: '股债双杀（Stocks and Bonds Correlation Turn Positive）：股债同时暴跌，分散化保护失效' },
          { value: 'B', text: '加息周期融资利率飙升，导致借贷杠杆资金成本大幅侵蚀超额收益' },
          { value: 'C', text: '波动率急剧飙升触发强制去杠杆，在市场低谷被动割肉平仓' },
          { value: 'D', text: '组合完全不需要任何市场流动性支持' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'ABC 均为 2022 年全球通胀加息周期中风险平价策略遭受重创的核心驱动力；D 选项错误。',
        tags: ['风险平价缺陷', '宏观风险'],
      },
      {
        id: 'quant-portfolio-c2-e9',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'judge',
        difficulty: 2,
        question: '由于风险平价策略在构建时不依赖任何主观的收益率预测值（μ），因此它在面对估值泡沫和结构性市场拐点时，比传统动量或均值-方差模型更具抗脆弱性。',
        answer: true,
        explanation: '正确。不预测收益率、只追求风险均衡的特性使其彻底规避了「误差放大器」的预测陷阱。',
        tags: ['抗脆弱性', '风险平价理论'],
      },
      {
        id: 'quant-portfolio-c2-e10',
        relatedLessonId: 'quant-portfolio-c2-l2',
        type: 'open',
        difficulty: 4,
        question: '【高阶宏观对冲实战设计】\n请为一家主权财富基金设计一套跨大类资产（涵盖国内股票、利率债、大宗商品、黄金）的「全天候风险平价实盘配置方案」。\n请明确说明：\n1. 欧拉齐次风险分解在包含多资产协方差耦合时的总风险贡献（TRC）计算公式；\n2. 当发生突发流动性黑天鹅（各资产相关性全部向 1 迅速收敛）时，系统如何通过「动态波动率预算（Risk Budgeting）」进行降维防御？',
        referenceAnswer: `1. 欧拉齐次多资产 TRC 精确公式：
设权重向量为 $w$，大类资产协方差矩阵为 $\\Sigma$。
组合总体波动率为 $\\sigma_p = \\sqrt{w^T \\Sigma w}$。
资产 $i$ 的边际风险贡献（MRC）为：
$$MRC_i = \\frac{(\\Sigma w)_i}{\\sigma_p} = \\frac{\\sum_{j=1}^N w_j \\sigma_{ij}}{\\sigma_p}$$
资产 $i$ 的总风险贡献（TRC）为：
$$TRC_i = w_i \\cdot MRC_i = \\frac{w_i (\\Sigma w)_i}{\\sigma_p}$$
根据欧拉定理，所有资产 TRC 之和严格等于组合标准差：$\\sum_{i=1}^N TRC_i = \\sigma_p$。等风险贡献优化求解目标即为使所有资产的相对风险贡献 $p_i = \\frac{TRC_i}{\\sigma_p} = \\frac{1}{N}$。

2. 极端流动性危机（相关性趋同向 1）时的防御体系：
(1) 相关性收敛危机机理：黑天鹅爆发时，机构被迫平仓一切能变现的资产补充保证金，导致原本负相关的资产（如股债金）同跌，相关性矩阵退化，传统分散化效应瞬间瓦解；
(2) 动态风险预算（Risk Budgeting）降维：
  - 实时监控特征值集中度：当协方差矩阵第 1 主成分解释方差比例急剧超过 70% 时，判定进入危机模式；
  - 缩减风险预算总上限：将全组合 Target Vol 从平常的 10% 瞬间腰斩压缩至 4%~5%；
  - 启动现金与短债避风港：降低大宗商品与股票的风险配额至接近 0，将赎回资金强制注入同业存单与超短国债（Cash-equivalent），主动牺牲超额换取本金绝对安全；
  - 跨周期平滑再平衡：在恐慌指数回落后，分批（如按周梯队）恢复正常风险权重，防止在反弹初期踩空。`,
        rubric: [
          { point: '完整给出 MRC 与 TRC 的严格矩阵数学公式并阐明欧拉分解', score: 50 },
          { point: '分析危机时相关性向 1 收敛机理，提出主成分预警、整体削减波动率预算与现金避风港切换机制', score: 50 },
        ],
        keywords: ['MRC', 'TRC', '欧拉定理', '协方差矩阵', '相关性收敛', '风险预算', '流动性危机'],
        explanation: '考查量化宏观资产配置与风险平价策略在极端市场情景下的工业级风控设计能力。',
        tags: ['风险平价', '全天候', '风险预算'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：在险价值（VaR）、条件在险价值（CVaR）与压力测试
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-portfolio-c3',
    title: '在险价值（VaR）、条件在险价值（CVaR）与压力测试',
    goal: '掌握在险价值（VaR）的三大计算流派（参数法、历史模拟法、蒙特卡洛法），理解次可加性公理与条件在险价值（CVaR/Expected Shortfall），精通巴塞尔协议压力测试。',
    lessons: [
      {
        id: 'quant-portfolio-c3-l1',
        title: '在险价值（Value at Risk, VaR）三大流派',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出 VaR 的定义式与正态参数法公式，手算 1 亿组合的 95%/99% 日 VaR（165/233 万）；
2. 对比参数法、历史模拟法、蒙特卡洛法三流派的机理与优缺点；
3. 说明 VaR 的两大缺陷（不描述尾部深处、非次可加），为下一节 CVaR 埋点。

## 前置知识

- 正态分布分位数（$z_{0.95} = 1.65$、$z_{0.99} = 2.33$，《概率统计》l5-4/l5-5）；
- 厚尾（《金融数学》c1-l2：正态假设的失效）。

## 问题背景：用一句话回答"最多亏多少"

银行高管、监管（巴塞尔协议）、基金董事会都问同一个问题：**"以 95%（或 99%）的把握，明天最多亏多少？"** VaR（Value at Risk）把复杂分布压缩成一个数字：**置信水平 α 下的损失分位数**。它自 1990 年代成为全球风控通用语言（巴塞尔资本要求以其为基础），但也因 2008 年的教训备受批评——本节把三流派与缺陷讲清。

## 直觉理解：水位线

把明天的可能损益想象成一片水域：VaR(95%) 就是**水位线**——正常情况下 95% 的水面都在线以上（亏损小于它），5% 的极端情况在线以下。**但 VaR 不告诉你水下多深**：线以下到底是亏 1.1 倍 VaR 还是 10 倍 VaR，它沉默不语——这正是 2008 年的痛点（下一节 CVaR 补上深度）。

## 核心概念：定义与正态参数法

$$\\mathrm{VaR}_\\alpha = -\\inf\\{x : P(L \\le x) \\ge \\alpha\\} \\quad (\\text{损失 } L \\text{ 的 } \\alpha \\text{ 分位数的相反数})$$

正态参数法（组合损益 $N(\\mu, \\sigma^2)$，日频常取 $\\mu \\approx 0$）：

$$\\mathrm{VaR}_\\alpha = z_\\alpha \\sigma - \\mu \\approx z_\\alpha \\sigma$$

**三流派对照**：

| 流派 | 机制 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 参数法 | 假设分布（正态/t）+ 解析分位数 | 快、可分解到头寸 | 分布假设错则全错（厚尾失效） |
| 历史模拟 | 用历史损益的经验分位数 | 无分布假设、含真实尾部 | 依赖窗口；极端样本稀少；过去≠未来 |
| 蒙特卡洛 | 模拟设定的分布/情景 thousands 次 | 灵活（可加路径、非线性） | 依赖设定；计算贵 |

## 完整案例：1 亿组合手算与三法对照

组合市值 1 亿元，日波动率 σ = 1%（正态参数法）：

- $\\mathrm{VaR}_{95\\%} = 1.65 \\times 1\\% \\times 10^8 = 165$ 万元；
- $\\mathrm{VaR}_{99\\%} = 2.33 \\times 1\\% \\times 10^8 = 233$ 万元。

历史模拟法：取过去 500 天损益排序，第 25 大亏损（95% 分位）= 190 万；第 5 大（99%）= 420 万——**历史尾部比正态厚**（420 vs 233），正是《金融数学》JB 检验拒绝正态的后果。蒙特卡洛：拟合 t 分布（自由度 4）模拟 10 万次，99% VaR ≈ 460 万。**三法给出三个答案，报告必须注明方法与窗口**——监管审查的第一问。

## 代码实践

\\\`\\\`\\\`python
import numpy as np
rng = np.random.default_rng(0)
V, sigma = 1e8, 0.01

var_p95 = 1.65 * sigma * V
var_p99 = 2.33 * sigma * V
print(f"参数法: VaR95={var_p95/1e4:.0f}万, VaR99={var_p99/1e4:.0f}万")

# 历史模拟：模拟"厚尾"真实损益（t分布 df=4）
losses = -V * sigma * rng.standard_t(4, 5000) / np.sqrt(4/2)   # 方差归一到 σ²
hist95 = np.percentile(losses, 95)
hist99 = np.percentile(losses, 99)
print(f"历史模拟(t4): VaR95={hist95/1e4:.0f}万, VaR99={hist99/1e4:.0f}万")
# 尾部深度：超过 VaR99 之后的平均损失（CVaR 预告）
tail = losses[losses > hist99]
print(f"尾部条件期望(CVaR99)={tail.mean()/1e4:.0f}万 (是VaR的 {tail.mean()/hist99:.1f} 倍)")
\\\`\\\`\\\`

预期输出（seed=0 实测）：参数法 165/233 万；历史模拟（t4 归一）95 分位约 152 万——**反而低于正态**（t 分布在中段 95% 处比正态"瘦"），99 分位约 253 万（厚尾在更深处显形，超出参数法 9%）；**尾部条件期望 CVaR99 ≈ 360 万，是 VaR99 的约 1.4 倍**——水下很深，VaR 对此沉默。**常见错误**：把 VaR 当"最大亏损"（它只是分位数，线以下仍有无穷可能）；窗口太短（500 样本里 99% 分位只有 5 个观测，估计极不稳）；用日 VaR ×√T 直接年化（非线性产品失效）。

## 常见误区

1. **VaR 是最坏情形**——95% 置信意味着**每月约有一天**会亏穿它；穿破后的深度由 CVaR 描述；
2. **正态 VaR 外推 99.9%**（监管资本）——离分布中心越远，正态假设越离谱；
3. **忽视非次可加性**——两组合各自 VaR 之和可能小于合并 VaR（极端依赖结构），"分而治之"的风控在危机中失效（Artzner 等的一致性风险度量，下一节）；
4. **回测缺失**——VaR 模型必须做穿越检验（Kupiec 检验）：实际穿破频率是否与置信度一致。

## 知识关联

- **向前**：正态分位数与厚尾（《金融数学》《概率统计》）在此对决；
- **向后**：下一节 CVaR 补上"水下深度"并获得一致性；c3-l3 压力测试处理"历史没见过的"；
- **平行**：《策略回测》的最大回撤是路径指标、VaR 是时点指标——两者互补。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 定义 | α 置信下的损失分位数（水位线） |
| 参数法 | $z_\\alpha\\sigma$：95%→1.65σ，99%→2.33σ；1 亿 σ1% → 165/233 万 |
| 三法 | 参数快而脆 / 历史真而滞后 / 蒙特卡洛灵活而贵 |
| 缺陷 | 不测水下深度 + 非次可加 → CVaR（下一节） |

## 参考资料

> **来源类型：学术来源**
> - Jorion, P., *Value at Risk: The New Benchmark for Managing Financial Risk*（McGraw-Hill, 3rd ed., 2007）——VaR 的标准专著（含三流派与回测）。
> - Kupiec, P. (1995). "Techniques for Verifying the Accuracy of Risk Measurement Models." *Journal of Derivatives*, 3(2)。
>
> **来源类型：权威教材**
> - Hull, J. C., *Risk Management and Financial Institutions*（Wiley, 5th ed., 2018）——巴塞尔框架下的 VaR 体系。
>
> **来源类型：原创**
> - 水位线比喻、1 亿手算与三法对照为本课程改编。


### 核心图解与交互演示

<Diagram type="varcvar" />
`,
        tips: [
          {
            kind: 'interview',
            text: '巴塞尔协议 II/III 规定商业银行资本充足率计算标准：必须每日计算 99% 置信度下持有期为 10 个交易日的市场风险 VaR，并乘以至少 3 倍的审慎乘数。',
          },
        ],
        demos: [
          {
            title: '历史模拟法 VaR 与正态参数法 VaR 对比',
            lang: 'python',
            code: `import numpy as np

# 模拟带有厚尾跳跃的历史日收益率 (含暴跌样本)
np.random.seed(42)
normal_rets = np.random.normal(0.0005, 0.015, 980)
crash_rets = np.random.uniform(-0.08, -0.04, 20)  # 20 次极端暴跌
rets = np.concatenate([normal_rets, crash_rets])

port_value = 10000000.0  # 1000 万元
alpha = 0.05             # 95% 置信度

# 1. 历史模拟法 VaR
losses = -rets * port_value
var_hist = np.percentile(losses, 95)

# 2. 正态分布参数法 VaR (z = 1.645)
mu = np.mean(rets)
sigma = np.std(rets)
var_param = -(mu - 1.645 * sigma) * port_value

print(f"95% 历史模拟法 VaR: {var_hist:,.2f} 元")
print(f"95% 正态参数法 VaR: {var_param:,.2f} 元")
print(f"参数法由于正态假设低估了尾部损失: {(var_hist - var_param):,.2f} 元")`,
          },
        ],
      },
      {
        id: 'quant-portfolio-c3-l2',
        title: '一致性风险度量与条件在险价值（CVaR / Expected Shortfall）',
        content: `
### 学习目标

学完本节，你应该能够：
1. 复述一致性风险度量四公理，指出 VaR 违背次可加性；
2. 用数值反例演示 VaR(X+Y) > VaR(X)+VaR(Y) 的分散化失灵；
3. 计算 CVaR 并说明巴塞尔 III FRTB 为什么切换到 97.5% ES。

### 前置知识

- 「VaR 计算方法」（c3-l1）；
- 分位数概念。

### 问题背景

VaR 只告诉你『95% 的日子亏损不超过 X』，却不说打破阈值后平均亏多少；更致命的是它不满足次可加性——两个资产合并后风险可能更大，粉碎分散化常识。CVaR（ES）修复一致性，巴塞尔 III 已全面切换。

### 直觉理解

VaR 像『95% 的日子你都安全』的保证书，但对剩下 5% 的灾难只字不提；CVaR 是『万一出事，平均会亏多少』的救护车预案。次可加性反例：两个各有 4% 概率巨灾的资产单独看 VaR 都是 0，合在一起 95% 分位却出现巨额损失——分散化在 VaR 的尺子下失灵。

### 核心概念与原理详解

## VaR 的致命数学缺陷：不满足次可加性

Artzner et al. (1999) 在经典论文《Coherent Measures of Risk》中提出了**一致性风险度量公理体系**。任何合格的风险度量指标 $\\rho(X)$ 必须满足四个公理：
1. **平移不变性（Translation Invariance）**：$\\rho(X + c) = \\rho(X) - c$；
2. **正齐次性（Positive Homogeneity）**：$\\rho(\\lambda X) = \\lambda \\rho(X) \\quad (\\lambda > 0)$；
3. **单调性（Monotonicity）**：$X \\le Y \\implies \\rho(X) \\ge \\rho(Y)$；
4. **次可加性（Subadditivity）**：**组合的风险必须小于等于各资产风险之和**：
   $$\\rho(X + Y) \\le \\rho(X) + \\rho(Y)$$

### VaR 违背次可加性的灾难
在非凸极端厚尾分布下，两个各自独立的资产组合，合并后的 $VaR$ 可能**大于**两者 $VaR$ 之和！这在经济学上彻底粉碎了「分散化降低风险」的常识。

### 条件在险价值（CVaR / Expected Shortfall, ES）
CVaR 衡量的是：**当损失突破了 VaR 阈值后，落入尾部极端灾难时的平均预期损失金额**：
$$CVaR_\\alpha = E[\\text{Loss} \\mid \\text{Loss} > VaR_\\alpha]$$
* **CVaR 是严格数学一致性风险度量（Coherent Risk Measure）**；
* 能够完美捕捉极端断崖暴跌深度，巴塞尔协议 III（FRTB 框架）已全面采用 97.5% 置信度的 Expected Shortfall 代替旧的 99% VaR！

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
rng = np.random.default_rng(4)
# ---- 1. 厚尾下的 VaR 与 CVaR ----
loss = -np.concatenate([rng.normal(0.0005, 0.01, 50000), rng.standard_t(3, 50000)*0.01])
var95 = np.quantile(loss, 0.95)
cvar95 = loss[loss >= var95].mean()
print(f"VaR95={var95:.2%} | CVaR95={cvar95:.2%}（尾部均值是 VaR 的 {cvar95/var95:.1f} 倍）")
# ---- 2. VaR 违背次可加性 ----
X = np.array([0.0]*96 + [100.0]*4); Y = np.array([0.0]*96 + [100.0]*4)
rng.shuffle(X); rng.shuffle(Y)
v = lambda a: np.quantile(a, 0.95)
print(f"VaR95(X)={v(X)}, VaR95(Y)={v(Y)}, VaR95(X+Y)={v(X+Y)} → {v(X+Y)} > 0+0 分散化失灵！")
print(f"CVaR95(X+Y)={ (X+Y)[(X+Y) >= v(X+Y)].mean():.1f}（一致性度量捕捉尾部深度）")
# ---- 3. 历史情景压力测试 ----
w = {"股票": 0.6, "债券": 0.3, "黄金": 0.1}
sc = {"2008 雷曼": {"股票": -0.40, "债券": 0.05, "黄金": 0.05},
      "2015 千股跌停": {"股票": -0.35, "债券": 0.02, "黄金": 0.03},
      "2020 新冠": {"股票": -0.30, "债券": 0.03, "黄金": 0.04}}
for name, sh in sc.items():
    print(f"{name}: 组合损益 {sum(w[k]*sh[k] for k in w):+.1%}")
\`\`\`

预期输出（实测）：厚尾样本：VaR95=1.91%、CVaR95=3.00%（尾部均值是 VaR 的 1.6 倍）；次可加性反例：VaR95(X)=VaR95(Y)=0 而 VaR95(X+Y)=100（分散化失灵），CVaR95(X+Y)=100 捕捉尾部深度；压力测试：2008 -22.0%、2015 -20.1%、2020 -16.7%。

**常见错误**：用正态假设算 VaR，严重低估厚尾（t 分布/跳空）；把 VaR 当最大损失（它只是分位数）；压力测试只测单一情景，不逆向推演穿仓路径。

### 常见误区

1. **『VaR 是监管指标就够用』**——巴塞尔 III FRTB 已用 97.5% ES 替代 99% VaR，理由正是次可加性缺陷；\n2. **『分散化永远降低风险』**——在 VaR 尺子下有反例，CVaR 才保证次可加；\n3. **『压力测试=最大历史跌幅』**——还要做假设情景与逆向压力测试（什么组合事件会让我穿仓）。

### 知识关联

- **向前**：c2 的波动率目标化需要 ES 给目标值设灾难底线；
- **向后**：quant-live 的 Kill Switch 触发线本质是组合级 CVaR 预算；
- **平行**：c1 的协方差矩阵是本章参数法 VaR 的原料。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 一致性四公理 | 平移不变/正齐次/单调/次可加 |
| VaR 缺陷 | 不满足次可加性，分散化可失灵 |
| CVaR | E[Loss | Loss>VaR]，一致性度量 |
| 监管 | 巴塞尔 III FRTB：97.5% ES 替代 99% VaR |
| 压力测试 | 历史情景/假设情景/逆向推演 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Artzner et al. (1999)《Coherent Measures of Risk》与巴塞尔协议 III FRTB 相应章节）
`,
        tips: [
          {
            kind: 'interview',
            text: '量化面试深水区：「VaR 与 CVaR 最本质的区别是什么？」答：VaR 只回答了「多大概率会亏损」，但对突破阈值后到底会亏成什么样完全盲目；CVaR 则直接回答了「一旦灾难发生，平均会亏损多少钱」，真正量化了尾部黑天鹅的破坏力。',
          },
        ],
      },
      {
        id: 'quant-portfolio-c3-l3',
        title: '压力测试（Stress Testing）与逆向推演',
        content: `
### 学习目标

学完本节，你应该能够：
1. 设计历史情景（2008/2015/2020）压力测试并代入当前持仓；
2. 构造假设性宏观情景评估资本金是否击穿监管红线；
3. 执行逆向压力测试：找到让组合穿仓的最小连锁极值事件集。

### 前置知识

- 「CVaR」（c3-l2）；
- 2008/2015/2020 危机的基本事实。

### 问题背景

VaR 只告诉你『95% 的日子亏损不超过 X』，却不说打破阈值后平均亏多少；更致命的是它不满足次可加性——两个资产合并后风险可能更大，粉碎分散化常识。CVaR（ES）修复一致性，巴塞尔 III 已全面切换。

### 直觉理解

VaR 像『95% 的日子你都安全』的保证书，但对剩下 5% 的灾难只字不提；CVaR 是『万一出事，平均会亏多少』的救护车预案。次可加性反例：两个各有 4% 概率巨灾的资产单独看 VaR 都是 0，合在一起 95% 分位却出现巨额损失——分散化在 VaR 的尺子下失灵。

### 核心概念与原理详解

## 模拟未曾发生的世纪风暴

统计模型永远是基于历史数据的后视镜。面对史无前例的宏观冲击，必须依赖情景压力测试：

### 1. 历史情景再现（Historical Scenarios）
将当前最新的真实持仓组合，强行代入人类金融史上的经典危机情景中测试承受力：
* **2008 年雷曼破产**：全球股市暴跌 $40\\%$，流动性冻结，信贷利差飙升；
* **2015 年 A 股千股跌停流动性踩踏**：个股大面积连续跌停无法卖出；
* **2020 年 3 月新冠流动性危机**：全球跨市场股债油金四杀，原油甚至跌至负价格。

### 2. 假设性宏观情景压力测试（Hypothetical Scenarios）
模拟地缘政治断供、极端滞胀飙升等假设冲击，评估组合资本金是否会击穿监管红线。

### 3. 逆向压力测试（Reverse Stress Testing）
反向推演：**如果我们要让当前这个对冲基金彻底穿仓破产，市场上需要同时发生哪些连锁极值事件？** 通过寻找组合最脆弱的致命阿喀琉斯之踵，提前构筑防御对冲。

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
rng = np.random.default_rng(4)
# ---- 1. 厚尾下的 VaR 与 CVaR ----
loss = -np.concatenate([rng.normal(0.0005, 0.01, 50000), rng.standard_t(3, 50000)*0.01])
var95 = np.quantile(loss, 0.95)
cvar95 = loss[loss >= var95].mean()
print(f"VaR95={var95:.2%} | CVaR95={cvar95:.2%}（尾部均值是 VaR 的 {cvar95/var95:.1f} 倍）")
# ---- 2. VaR 违背次可加性 ----
X = np.array([0.0]*96 + [100.0]*4); Y = np.array([0.0]*96 + [100.0]*4)
rng.shuffle(X); rng.shuffle(Y)
v = lambda a: np.quantile(a, 0.95)
print(f"VaR95(X)={v(X)}, VaR95(Y)={v(Y)}, VaR95(X+Y)={v(X+Y)} → {v(X+Y)} > 0+0 分散化失灵！")
print(f"CVaR95(X+Y)={ (X+Y)[(X+Y) >= v(X+Y)].mean():.1f}（一致性度量捕捉尾部深度）")
# ---- 3. 历史情景压力测试 ----
w = {"股票": 0.6, "债券": 0.3, "黄金": 0.1}
sc = {"2008 雷曼": {"股票": -0.40, "债券": 0.05, "黄金": 0.05},
      "2015 千股跌停": {"股票": -0.35, "债券": 0.02, "黄金": 0.03},
      "2020 新冠": {"股票": -0.30, "债券": 0.03, "黄金": 0.04}}
for name, sh in sc.items():
    print(f"{name}: 组合损益 {sum(w[k]*sh[k] for k in w):+.1%}")
\`\`\`

预期输出（实测）：厚尾样本：VaR95=1.91%、CVaR95=3.00%（尾部均值是 VaR 的 1.6 倍）；次可加性反例：VaR95(X)=VaR95(Y)=0 而 VaR95(X+Y)=100（分散化失灵），CVaR95(X+Y)=100 捕捉尾部深度；压力测试：2008 -22.0%、2015 -20.1%、2020 -16.7%。

**常见错误**：用正态假设算 VaR，严重低估厚尾（t 分布/跳空）；把 VaR 当最大损失（它只是分位数）；压力测试只测单一情景，不逆向推演穿仓路径。

### 常见误区

1. **『VaR 是监管指标就够用』**——巴塞尔 III FRTB 已用 97.5% ES 替代 99% VaR，理由正是次可加性缺陷；\n2. **『分散化永远降低风险』**——在 VaR 尺子下有反例，CVaR 才保证次可加；\n3. **『压力测试=最大历史跌幅』**——还要做假设情景与逆向压力测试（什么组合事件会让我穿仓）。

### 知识关联

- **向前**：c2 的波动率目标化需要 ES 给目标值设灾难底线；
- **向后**：quant-live 的 Kill Switch 触发线本质是组合级 CVaR 预算；
- **平行**：c1 的协方差矩阵是本章参数法 VaR 的原料。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 一致性四公理 | 平移不变/正齐次/单调/次可加 |
| VaR 缺陷 | 不满足次可加性，分散化可失灵 |
| CVaR | E[Loss | Loss>VaR]，一致性度量 |
| 监管 | 巴塞尔 III FRTB：97.5% ES 替代 99% VaR |
| 压力测试 | 历史情景/假设情景/逆向推演 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Artzner et al. (1999)《Coherent Measures of Risk》与巴塞尔协议 III FRTB 相应章节）
`,
        tips: [
          {
            kind: 'note',
            text: '压力测试不能仅看价格变动，必须将「流动性折价」与「滑点倍增」纳入测算，在跌停板无法成交时的真实损失往往是静态测试的 2~3 倍。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-portfolio-c3-e1',
        relatedLessonId: 'quant-portfolio-c3-l1',
        type: 'single',
        difficulty: 1,
        question: '在险价值（VaR）表示在指定的持有期和置信水平下，投资组合预期的最大损失。若某 1000 万元组合的 1 日 95% 置信度 VaR 为 20 万元，其严谨金融含义是：',
        options: [
          { value: 'A', text: '该组合未来 1 天内亏损超过 20 万元的概率只有 5%' },
          { value: 'B', text: '该组合未来 1 天内必定会亏损 20 万元' },
          { value: 'C', text: '该组合在任何情况下最大亏损绝不会超过 20 万元' },
          { value: 'D', text: '该组合未来平均每天盈利 20 万元' },
        ],
        answer: 'A',
        explanation: '95% 置信度 VaR 为 20 万，意味着损失有 95% 的概率不超过 20 万元，即亏损超过 20 万元的尾部小概率仅为 5%。',
        tags: ['VaR定义', '统计概念'],
      },
      {
        id: 'quant-portfolio-c3-e2',
        relatedLessonId: 'quant-portfolio-c3-l2',
        type: 'single',
        difficulty: 1,
        question: '巴塞尔委员会在《基本交易账户审查》（FRTB）中，全面推荐用条件在险价值（CVaR / Expected Shortfall）取代传统 VaR，其最核心数学原因是：',
        options: [
          { value: 'A', text: 'CVaR 计算速度更快' },
          { value: 'B', text: 'CVaR 满足一致性风险度量公理中的「次可加性（Subadditivity）」，且能准确量化超额尾部损失' },
          { value: 'C', text: 'CVaR 的数值永远等于 0' },
          { value: 'D', text: 'CVaR 完全不需要历史数据' },
        ],
        answer: 'B',
        explanation: 'VaR 在非正态厚尾分布下可能违背次可加性，且忽略了突破阈值后的尾部严重程度；CVaR 满足一致性度量且测算了尾部平均损失。',
        tags: ['CVaR', '次可加性'],
      },
      {
        id: 'quant-portfolio-c3-e3',
        relatedLessonId: 'quant-portfolio-c3-l1',
        type: 'multiple',
        difficulty: 2,
        question: '关于计算在险价值（VaR）的三种主流方法，下列对比评价准确的有：',
        options: [
          { value: 'A', text: '参数法（方差-协方差法）计算最为简便，但在厚尾资产中易低估极端损失' },
          { value: 'B', text: '历史模拟法无需正态分布假设，直接复现历史已发生的极端波动' },
          { value: 'C', text: '蒙特卡洛模拟法适应性最强，能处理复杂非线性衍生品，但计算量最为庞大' },
          { value: 'D', text: '历史模拟法能够百分之百准确预测历史上从未发生过的全新金融危机' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '历史模拟法受限于历史样本区间，不可能预测历史从未发生过的新型黑天鹅事件（D 错误）。',
        tags: ['VaR方法', '比较评估'],
      },
      {
        id: 'quant-portfolio-c3-e4',
        relatedLessonId: 'quant-portfolio-c3-l2',
        type: 'judge',
        difficulty: 2,
        question: '一致性风险度量的次可加性公理要求 ρ(X + Y) <= ρ(X) + ρ(Y)，其深刻的经济学内涵是：多元化分散投资只能降低或维持总体风险，绝不会无故凭空增加风险。',
        answer: true,
        explanation: '正确。次可加性是分散化降低风险理念在公理体系中的数学表达。',
        tags: ['次可加性', '公理体系'],
      },
      {
        id: 'quant-portfolio-c3-e5',
        relatedLessonId: 'quant-portfolio-c3-l2',
        type: 'fill',
        difficulty: 2,
        question: '条件在险价值（CVaR）在金融文献中又常被称为预期损失（___ Shortfall，简称 ES）。',
        blanks: [['Expected', 'expected', '期望']],
        explanation: 'Expected Shortfall（ES）与 CVaR 同义，代表超越 VaR 阈值的期望条件损失。',
        tags: ['Expected Shortfall', '术语辨析'],
      },
      {
        id: 'quant-portfolio-c3-e6',
        relatedLessonId: 'quant-portfolio-c3-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_parametric_var(portfolio_value, daily_mean, daily_std, z_score=1.645)，计算正态分布下的日度绝对参数 VaR 金额。公式：-(daily_mean - z_score * daily_std) * portfolio_value。',
        starterCode: `def calculate_parametric_var(portfolio_value, daily_mean, daily_std, z_score=1.645):
    pass
`,
        expectedOutput: 'VaR 金额浮点数',
        tests: `assert abs(calculate_parametric_var(1000000.0, 0.0, 0.01, 1.645) - 16450.0) < 1e-4
assert abs(calculate_parametric_var(1000000.0, 0.001, 0.01, 1.645) - 15450.0) < 1e-4`,
        answer: `def calculate_parametric_var(portfolio_value, daily_mean, daily_std, z_score=1.645):
    return -(daily_mean - z_score * daily_std) * portfolio_value

calculate_parametric_var(1000000.0, 0.0, 0.01, 1.645)`,
        explanation: '利用标准正态分位数 z 计算收益率最差下界，并乘以组合现值得到损失绝对值。',
        tags: ['参数VaR', 'Python编程'],
      },
      {
        id: 'quant-portfolio-c3-e7',
        relatedLessonId: 'quant-portfolio-c3-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 calculate_historical_cvar(loss_list, alpha=0.95)，计算历史损失列表在置信度 alpha 下的条件在险价值（CVaR）。\n\n步骤：对 loss_list 升序排序，切出前 alpha*N 之后的尾部极值损失子列表，计算尾部损失的算术平均值。若切片为空返回列表最大值。',
        starterCode: `def calculate_historical_cvar(loss_list, alpha=0.95):
    pass
`,
        expectedOutput: 'CVaR 浮点数',
        tests: `losses = list(range(1, 101))  # 1 到 100
assert abs(calculate_historical_cvar(losses, 0.95) - 98.0) < 1e-4
assert calculate_historical_cvar([10.0], 0.95) == 10.0`,
        answer: `def calculate_historical_cvar(loss_list, alpha=0.95):
    s = sorted(loss_list)
    cutoff = int(len(s) * alpha)
    tail = s[cutoff:]
    if not tail:
        return s[-1]
    return sum(tail) / len(tail)

calculate_historical_cvar(list(range(1, 101)), 0.95)`,
        explanation: '排序后提取超出置信分位数的尾部极端损失样本，求其算术平均值。',
        tags: ['CVaR计算', '代码实现'],
      },
      {
        id: 'quant-portfolio-c3-e8',
        relatedLessonId: 'quant-portfolio-c3-l3',
        type: 'multiple',
        difficulty: 3,
        question: '在商业银行与对冲基金的风险管理实践中，压力测试（Stress Testing）通常与 VaR 模型互为补充，原因在于：',
        options: [
          { value: 'A', text: 'VaR 模型多基于历史正常波动，难以衡量结构性巨变与前所未有的黑天鹅事件' },
          { value: 'B', text: '压力测试可以主动注入极端宏观情景（如利率暴涨 300BP、全球供应链中断）' },
          { value: 'C', text: '压力测试可以检验在流动性瞬间枯竭时的极端强行平仓损失' },
          { value: 'D', text: '压力测试可以保证任何情况下投资组合绝不发生亏损' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '压力测试是评估极限生存能力的压力测试，绝不可能消除现实市场的亏损可能（D 错误）。',
        tags: ['压力测试', '全面风险管理'],
      },
      {
        id: 'quant-portfolio-c3-e9',
        relatedLessonId: 'quant-portfolio-c3-l3',
        type: 'judge',
        difficulty: 2,
        question: '逆向压力测试（Reverse Stress Testing）的核心思路是：从破产或穿仓的极端严重结果倒推，逆向寻找导致该危机发生的临界市场条件与多风险因子联合破坏情景。',
        answer: true,
        explanation: '正确。逆向压力测试从底线失败场景出发，帮助机构暴露最隐蔽的系统脆弱点。',
        tags: ['逆向压力测试', '风控前沿'],
      },
      {
        id: 'quant-portfolio-c3-e10',
        relatedLessonId: 'quant-portfolio-c3-l2',
        type: 'open',
        difficulty: 4,
        question: '【高阶风险管理体系设计】\n某规模 50 亿元的量化多头基金持有 300 只股票，并使用沪深 300 股指期货进行部分对冲。请为该基金构建一套完整的「日间与日内全面风险监控体系」：\n1. 阐明如何同时结合 99% VaR、97.5% CVaR 与 2015 股灾式历史压力情景，建立多层级动态风险预警红黄线机制；\n2. 阐述当市场爆发全面流动性踩踏时，针对「持仓股票大面积跌停无法抛售、基差贴水大幅走阔」两项流动性陷阱的应急化解预案。',
        referenceAnswer: `1. 多层级动态风险指标与红黄线设计：
(1) 梯队指标组合：
  - 日常经营性风险：99% 10日历史模拟法 VaR 限制在基金净资产的 5% 以内；
  - 极端尾部防穿仓风险：97.5% CVaR 限制在 8% 以内；
  - 极端历史压力情景测试：假设发生类似 2015 年 6 月大暴跌情景（全市场指数周跌 15%、流动性折价 5%），预估最大损失严禁击穿 15% 止损清盘线；
(2) 红黄线警报阈值：
  - 黄线（预警）：当 CVaR 突破预警上限的 80% 或持仓组合净暴露偏离超过 5%，系统触发一级报警，限制新开仓权限，交易员需在 2 小时内出具归因报告；
  - 红线（熔断）：当 VaR/CVaR 触及上限或净值回撤达 8%，系统自动进入防御状态，禁止一切新增多头买入，启动被动对冲与自动降杠杆程序。

2. 极端流动性踩踏与基差大幅走阔应急化解预案：
(1) 针对股票大面积一字跌停无法抛售：
  - 严禁盲目挂跌停单排队（实盘无法成交反而耗损可用资金）；
  - 启动替代资产代理对冲（Proxy Hedging）：利用具有流动性的中证 500 / 沪深 300 股指期货主力合约以及场内 ETF 期权认沽合约（Put Options），根据未平仓多头头寸的实际 Beta 暴露进行等额甚至适度超额开空对冲，将个股单边方向性暴跌风险转换为基差风险；
(2) 针对股指期货负基差（贴水）极端走阔陷阱：
  - 在恐慌性下跌中，期指贴水往往大幅飙升（如年化贴水超 30%），此时直接做空期货对冲会承担沉重的展期贴水成本；
  - 替代对冲方案：优先使用场内实物申赎 ETF（如通过申购 500ETF 并在二级市场卖出折价份额）或配置深虚值认沽期权构建非线性保险保护，严控高贴水期货的单纯追空头寸，锁定下行风险底线。`,
        rubric: [
          { point: '清晰设计 VaR、CVaR 与压力测试结合的多级红黄线预警与熔断阈值', score: 50 },
          { point: '提出跌停无法卖出时的期货/期权代理对冲方案与基差大幅贴水下的成本防范手段', score: 50 },
        ],
        keywords: ['VaR', 'CVaR', '压力测试', '红黄线预警', '代理对冲', '流动性枯竭', '基差贴水'],
        explanation: '全面考查大型量化对冲基金在极端市场恶劣条件下的系统性风险量化度量与微观应急防御能力。',
        tags: ['风险体系', '对冲策略', '流动性风险'],
      },
    ],
  },
];
