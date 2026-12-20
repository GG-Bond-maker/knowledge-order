# 概率统计与因果推断速查

> 一张卡覆盖常见分布、大数定律与中心极限定理、估计与 Bootstrap、假设检验与样本量、A/B 实验（MDE / SRM / CUPED / 偷看问题）、潜在结果框架与 DAG、匹配 / PSM / IPW / DID / RDD / IV 的识别公式与适用条件。

## 常见分布表

| 分布 | 记号 | 期望 | 方差 | 核心性质与来源 |
| --- | --- | --- | --- | --- |
| 伯努利 | $\mathrm{Bernoulli}(p)$ | $p$ | $p(1-p)$ | 单次成败试验，指示变量 |
| 二项 | $\mathrm{Binomial}(n, p)$ | $np$ | $np(1-p)$ | $n$ 次独立伯努利之和；$n$ 大时近似正态 |
| 泊松 | $\mathrm{Poisson}(\lambda)$ | $\lambda$ | $\lambda$ | 稀有事件计数；二项 $n \to \infty, np = \lambda$ 的极限；可加性 |
| 均匀 | $U(a, b)$ | $\frac{a+b}{2}$ | $\frac{(b-a)^2}{12}$ | 逆变换采样的基础 |
| 指数 | $\mathrm{Exp}(\lambda)$ | $\frac{1}{\lambda}$ | $\frac{1}{\lambda^2}$ | 无记忆性；泊松过程的到达间隔 |
| 正态 | $N(\mu, \sigma^2)$ | $\mu$ | $\sigma^2$ | 线性组合封闭；CLT 的极限分布 |
| 贝塔 | $\mathrm{Beta}(\alpha, \beta)$ | $\frac{\alpha}{\alpha+\beta}$ | $\frac{\alpha\beta}{(\alpha+\beta)^2(\alpha+\beta+1)}$ | 定义在 $[0,1]$ 上的共轭先验（伯努利 / 二项） |
| 伽马 | $\mathrm{Gamma}(\alpha, \theta)$ | $\alpha\theta$ | $\alpha\theta^2$ | 指数、卡方之母；形状参数可加 |
| 卡方 | $\chi^2(k)$ | $k$ | $2k$ | $k$ 个独立标准正态的平方和，即 $\mathrm{Gamma}(k/2, 2)$ |
| t 分布 | $t(\nu)$ | $0$（$\nu > 1$） | $\frac{\nu}{\nu-2}$（$\nu > 2$） | $Z / \sqrt{\chi^2_\nu / \nu}$，方差未知时替代正态 |
| F 分布 | $F(d_1, d_2)$ | $\frac{d_2}{d_2-2}$（$d_2 > 2$） | — | 两个独立卡方除自由度的比值，用于方差分析 |

$$\chi^2_k = \sum_{i=1}^{k} Z_i^2, \qquad t_\nu = \frac{Z}{\sqrt{\chi^2_\nu / \nu}}, \qquad F_{d_1, d_2} = \frac{\chi^2_{d_1} / d_1}{\chi^2_{d_2} / d_2}$$

由中心极限定理，二项 $\mathrm{Binomial}(n, p)$ 在 $np \ge 5$ 且 $n(1-p) \ge 5$ 时可用 $N(np, np(1-p))$ 近似；用样本比例 $\hat p$ 构造置信区间时，小样本或极端比例下 Wald 区间 $\hat p \pm z \sqrt{\hat p(1-\hat p)/n}$ 覆盖不足，改用 Wilson 或 Clopper–Pearson 精确区间。

## 大数定律、中心极限定理与标准误

设 $X_1, \dots, X_n$ 独立同分布，期望 $\mu$、方差 $\sigma^2 < \infty$，样本均值 $\bar X_n$。

- **大数定律（弱）**：$\bar X_n$ 依概率收敛到 $\mu$（$\forall \varepsilon > 0,\ P(|\bar X_n - \mu| > \varepsilon) \to 0$）——它说的是「平均值最终稳定在真值附近」。
- **中心极限定理**：无论总体分布形状如何（只要方差有限），标准化后的样本均值依分布收敛到标准正态：

$$\frac{\bar X_n - \mu}{\sigma / \sqrt{n}} \xrightarrow{d} N(0, 1), \qquad \text{标准误 } \mathrm{SE}(\bar X_n) = \frac{\sigma}{\sqrt{n}}$$

$\sigma$ 未知时用样本标准差 $s$ 估计，得到 $\widehat{\mathrm{SE}} = s / \sqrt{n}$；此时小样本下 $(\bar X - \mu) / \widehat{\mathrm{SE}} \sim t_{n-1}$，大样本下趋于正态。**误差按 $1/\sqrt{n}$ 衰减**：要把置信区间宽度缩小一半，样本量要乘以 4。

两组独立均值之差的标准误、两比例之差的标准误分别是：

$$\mathrm{SE}(\bar X - \bar Y) = \sqrt{\frac{s_X^2}{n_X} + \frac{s_Y^2}{n_Y}}, \qquad \mathrm{SE}(\hat p_1 - \hat p_2) = \sqrt{\frac{\hat p_1(1-\hat p_1)}{n_1} + \frac{\hat p_2(1-\hat p_2)}{n_2}}$$

注意前提「有限方差」：柯西分布等重尾分布不存在方差，CLT 不成立；对重尾或极端偏态数据，应使用 Bootstrap 或稳健统计量。

## 估计、置信区间与 Bootstrap

- **最大似然估计（MLE）**：$\hat\theta_{ML} = \arg\max_\theta \log L(\theta) = \arg\max_\theta \sum_i \log p(x_i \mid \theta)$。正则条件下 MLE 渐近正态、渐近有效，方差下界为 Cramér–Rao 界 $\mathrm{Var}(\hat\theta) \ge 1 / I(\theta)$，其中 $I(\theta) = -E[\partial^2 \log p / \partial \theta^2]$ 是 Fisher 信息量。伯努利 MLE 是样本比例 $\hat p = \bar X$；正态方差 MLE 是 $\frac{1}{n}\sum (x_i - \bar x)^2$（有偏）。MAP 估计加上先验：$\hat\theta_{MAP} = \arg\max_\theta [\log L(\theta) + \log \pi(\theta)]$。
- **估计量的三个性质**：无偏 $E[\hat\theta] = \theta$；一致 $\hat\theta \xrightarrow{p} \theta$；有效（在无偏估计中方差最小，渐近有效指方差达到 Cramér–Rao 界）。样本方差用 $\frac{1}{n-1}$ 才是无偏的（贝塞尔校正）。
- **置信区间**：95% 频率派置信区间 $[\hat\theta - 1.96\, \mathrm{SE},\ \hat\theta + 1.96\, \mathrm{SE}]$ 的含义是「重复抽样并每次构造区间，约 95% 的区间会覆盖真值」，**不是**「真值有 95% 概率落在这一次的区间里」。
- **Delta 方法**：对 $g(\hat\theta)$ 有 $\mathrm{Var}(g(\hat\theta)) \approx [g'(\theta)]^2 \mathrm{Var}(\hat\theta)$；比率指标（如 CTR = 点击 / 曝光）的方差常用 Delta 方法或线性化近似。
- **Bootstrap（自助法）**：从经验分布中有放回地重抽 $B$ 次（通常 $B \ge 1000 \sim 10000$），每次计算统计量，用其分位数构造**百分位区间**，或用偏差校正的 BCa 区间。适用面广（中位数、AUC、比率、复杂模型），要求样本近似 i.i.d.；时间序列要用块 Bootstrap（block bootstrap），分组数据要按组重抽。

```python
import numpy as np

rng = np.random.default_rng(42)
x = rng.exponential(scale=2.0, size=200)        # 偏态总体，均值理论值为 2
B = 5000
boot = x[rng.integers(0, x.size, size=(B, x.size))].mean(axis=1)
lo, hi = np.percentile(boot, [2.5, 97.5])
print(f'mean={x.mean():.3f}, 95% bootstrap CI=[{lo:.3f}, {hi:.3f}]')
```

## 假设检验：p 值、两类错误与样本量

- **原假设与备择假设** $H_0, H_1$；显著性水平 $\alpha$（常用 0.05）。
- **p 值的定义**：在 $H_0$ 与模型假设都成立的前提下，得到「至少与当前观测一样极端」的检验统计量的概率：

$$p = P\left(T \ge t_{\text{obs}} \;\middle|\; H_0\right)$$

它**不是** $H_0$ 为真的概率，也不是效应大小；$p = 0.049$ 与 $p = 0.051$ 没有本质区别。
- **两类错误与功效**：第一类错误（弃真）概率为 $\alpha$；第二类错误（存伪）概率为 $\beta$；**统计功效** $\text{power} = 1 - \beta$（常用 80%）。$\alpha$ 与 $\beta$ 此消彼长，增大样本量才能同时降低两者。

| 检验 | 统计量 | 适用场景 | 自由度 / 备注 |
| --- | --- | --- | --- |
| z 检验 | $z = (\hat p - p_0) / \sqrt{p_0(1-p_0)/n}$ | 大样本比例检验、方差已知的均值 | 标准正态临界值 $\pm 1.96$（双侧 $\alpha = 0.05$） |
| 单样本 t | $t = (\bar x - \mu_0) / (s / \sqrt{n})$ | 总体方差未知的均值 | $df = n - 1$ |
| Welch t（两样本） | $t = (\bar x_1 - \bar x_2) / \sqrt{s_1^2/n_1 + s_2^2/n_2}$ | 两组均值比较，**不假设方差齐性** | Welch–Satterthwaite 近似自由度；A/B 测试默认用它 |
| 配对 t | 对差值 $d_i$ 做单样本 t | 同一对象前后测量 | $df = n - 1$；避免把配对数据当独立样本 |
| 卡方独立性检验 | $\chi^2 = \sum \frac{(O_{ij} - E_{ij})^2}{E_{ij}}$ | 两个分类变量是否相关、SRM 检验 | $df = (r-1)(c-1)$，$E_{ij} = R_i C_j / N$ |
| F 检验（ANOVA） | $F = \frac{\text{组间均方}}{\text{组内均方}}$ | 三组及以上均值比较 | $df_1 = k-1,\ df_2 = N-k$ |

- **多重比较**：做 $m$ 次独立检验时，族错误率 $\mathrm{FWER} = 1 - (1-\alpha)^m$（20 次 $\alpha = 0.05$ 的检验至少一次假阳性的概率约 64%）。**Bonferroni**：每次检验用 $\alpha / m$，保守但稳健；**Holm–Bonferroni** 逐步校正，一致更优；控制 **FDR（错误发现率）** 用 Benjamini–Hochberg：把 $m$ 个 p 值升序排列，找出满足 $p_{(i)} \le \frac{i}{m}\alpha$ 的最大 $i$，拒绝前 $i$ 个。
- **两比例检验的样本量**（每组，双侧 $\alpha$，功效 $1-\beta$）：

$$n \approx \frac{\left(z_{1-\alpha/2} + z_{1-\beta}\right)^2 \left[p_1(1-p_1) + p_2(1-p_2)\right]}{(p_1 - p_2)^2}$$

例如基线转化率 10%、希望检测出提升到 11%（绝对提升 1 个百分点），$\alpha = 0.05$（$z \approx 1.96$）、功效 80%（$z \approx 0.84$），每组约需 $7.84 \times (0.09 + 0.0979) / 0.0001 \approx 1.47 \times 10^4$ 个样本。

## A/B 实验实战：MDE、SRM、CUPED 与偷看问题

- **MDE（最小可检测效应，Minimum Detectable Effect）**：给定样本量 $n$、$\alpha$、功效时能检测到的最小差异。把上面样本量公式反解，两比例检验的 MDE（绝对差）约为

$$\mathrm{MDE} \approx \left(z_{1-\alpha/2} + z_{1-\beta}\right)\sqrt{\frac{2\,\bar p(1-\bar p)}{n}}$$

其中 $\bar p$ 是合并比例，$n$ 是每组样本量。实验前先算样本量、再看能检测多大效应；实验后再做「功效计算」没有意义。
- **SRM（Sample Ratio Mismatch，样本比例异常）**：实验设计为 50/50 分流，实际观测到 50.8/49.2 这类偏差，用卡方拟合优度检验 $\chi^2 = \sum (O_i - E_i)^2 / E_i$（$df = k - 1$）。$p < 0.001$ 通常意味着分流、埋点、去重或机器人流量有 bug，**先排查再解读指标**。
- **CUPED（利用实验前数据降方差）**：用与实验无关的预实验协变量 $X$（如用户过去 30 天的活跃天数）构造调整后的指标

$$Y_{\mathrm{cuped}} = Y - \theta (X - \bar X), \qquad \theta = \frac{\mathrm{Cov}(Y, X)}{\mathrm{Var}(X)}$$

若 $X$ 与 $Y$ 相关系数为 $\rho$，则 $\mathrm{Var}(Y_{\mathrm{cuped}}) = (1 - \rho^2)\,\mathrm{Var}(Y)$：$\rho = 0.5$ 时方差降 25%，等效于样本量扩大 $1/(1-\rho^2) \approx 1.33$ 倍。要求 $X$ 必须在实验分组之前确定且不受处理影响。
- **偷看问题（peeking）**：实验中每天看一次 p 值、一旦 $p < 0.05$ 就停止，会把实际第一类错误率抬高到 20%–30%（重复显著性检验的「必然越界」）。解决方案：事先固定样本量与停止时间；或使用序贯检验（group sequential + alpha spending、mSPRT、贝叶斯决策规则）允许合法地中途查看。
- 其他实务：**AA 测试**验证实验框架无偏；**新奇效应 / 衰退效应**决定实验时长（至少覆盖一个完整业务周期）；**网络效应 / 干扰**（社交、双边市场）需要聚类随机化（cluster randomization）或切换实验；比率指标（如人均点击）要用 Delta 方法或在线方差公式正确估计方差，不要直接用 ΣY/ΣX 的朴素 t 检验。

## 潜在结果框架与 DAG

**潜在结果（Rubin 因果模型）**：每个个体 $i$ 有两个潜在结果 $Y_i(1)$（接受处理）与 $Y_i(0)$（不接受处理）。个体处理效应 $\tau_i = Y_i(1) - Y_i(0)$，但每个人只能观测到其中一个，另一个是反事实 —— 这就是**因果推断的根本问题**。常用因果量：

$$\mathrm{ATE} = E[Y(1) - Y(0)], \qquad \mathrm{ATT} = E[Y(1) - Y(0) \mid T = 1], \qquad \mathrm{CATE}(x) = E[Y(1) - Y(0) \mid X = x]$$

**识别三假设**：SUTVA（无干扰、处理定义一致）；**可忽略性 / 条件独立** $(Y(1), Y(0)) \perp T \mid X$（给定协变量后处理分配与潜在结果无关，即不存在未观测混杂）；**重叠 / 正值性** $0 < e(x) < 1$，其中倾向得分 $e(x) = P(T = 1 \mid X = x)$。满足后 $\mathrm{ATE}$ 可由观测数据识别：

$$\mathrm{ATE} = E_X\Big[\, E[Y \mid T = 1, X] - E[Y \mid T = 0, X] \,\Big]$$

**DAG 中的三类节点**（判断「该不该控制某变量」）：

| 角色 | 结构 | 是否控制 | 说明 |
| --- | --- | --- | --- |
| 混杂变量（confounder） | $T \leftarrow C \rightarrow Y$ | **必须控制** | 同时影响处理与结果，制造伪相关 |
| 对撞变量（collider） | $T \rightarrow U \leftarrow Y$ | **不能控制** | 控制它会打开后门路径，产生选择偏差（伯克森悖论） |
| 中介变量（mediator） | $T \rightarrow M \rightarrow Y$ | **通常不控制** | 控制后得到的是直接效应，不是总效应 |
| 处理的后代（descendant） | $T \rightarrow D \rightarrow Y$ | 不能控制 | 与中介同理会阻断因果路径 |
| 工具变量（instrument） | $Z \rightarrow T \rightarrow Y$，无 $Z \to Y$ 旁路 | — | 用于 IV 识别 |

**后门准则**：若变量集合 $S$ 阻断了 $T$ 与 $Y$ 之间所有以指向 $T$ 的箭头开头的路径（后门路径），且 $S$ 不含 $T$ 的后代，则 $S$ 满足后门准则，给定 $S$ 即可识别 $T \to Y$ 的因果效应（后门调整公式）：

$$P(y \mid \mathrm{do}(t)) = \sum_{s} P(y \mid t, s)\, P(s)$$

**辛普森悖论**：分组看每一层都是 A 优于 B，合并后却 B 优于 A。原因是两组间的混杂变量（如病情轻重、流量渠道）分布不同 —— 处理组更多出现在「更容易好转」或「转化率天然更高」的层里。例：新药在轻症 90% vs 85%、重症 60% vs 55% 都胜出，但新药组 80% 是重症，整体治愈率反而更低。合并表给出的是被混杂扭曲的相关；该不该分层要看 DAG 而不是看数字，若分层变量是中介则不能按分层结果下结论。

## 因果识别方法对比：匹配、PSM、IPW、DID、RDD、IV

| 方法 | 核心估计量 | 关键假设 | 适用场景 / 注意点 |
| --- | --- | --- | --- |
| 随机对照实验（RCT） | 均值差 $\bar Y_1 - \bar Y_0$ | 随机分配（自动满足可忽略性） | 黄金标准；A/B 实验即此类，注意 SRM 与偷看 |
| 回归调整 | $Y = \alpha + \tau T + X\beta + \varepsilon$ | 线性函数形式正确、无未观测混杂 | 简单但依赖模型设定，X 与 T 关系非线性时偏误 |
| 匹配 / PSM | 对每个处理个体找 $e(x)$ 相近的对照 | 条件可忽略性、重叠（共同支撑） | 用倾向得分 $e(x)$ 降维；卡钳 0.2 倍 logit(PS) 标准差；匹配后必须检查标准化均差 SMD < 0.1；不解决未观测混杂 |
| IPW | $\hat\tau_{IPW} = \frac{1}{n}\sum_i \left(\frac{T_i Y_i}{\hat e(x_i)} - \frac{(1-T_i) Y_i}{1-\hat e(x_i)}\right)$ | 可忽略性、正值性（$\hat e$ 不接近 0 或 1） | 稳定权重用 $P(T=1)/\hat e$ 与 $P(T=0)/(1-\hat e)$；Doubly Robust（AIPW）结合回归与 IPW，任一个模型正确即一致 |
| DID（双重差分） | $\hat\tau = (\bar Y_{1,\text{post}} - \bar Y_{1,\text{pre}}) - (\bar Y_{0,\text{post}} - \bar Y_{0,\text{pre}})$ | **平行趋势**（若无处理，两组趋势相同）、无同期冲击、SUTVA | 面板 / 政策评估；画事件研究图检验 pre-trend；连续处理与交错实行要用 Callaway–Sant'Anna 等异质性稳健估计量 |
| RDD（断点回归） | $\tau = \lim_{x \downarrow c} E[Y \mid X = x] - \lim_{x \uparrow c} E[Y \mid X = x]$ | 门槛变量 $X$ 连续、个体不能精确操纵 $X$、局部随机 | 及格线、补贴门槛、分数线；带宽选择是偏差-方差权衡，做 McCrary 密度检验查操纵，做协变量连续性检验 |
| IV（工具变量） | Wald 估计 $\tau_{IV} = \frac{\mathrm{Cov}(Z, Y)}{\mathrm{Cov}(Z, X)}$ | 相关性、排他性（$Z$ 只通过 $T$ 影响 $Y$）、独立性、单调性 | 估计的是依从者的局部平均处理效应（LATE）；弱工具看第一阶段 F > 10，两阶段最小二乘 2SLS |

**IPW 的直觉**：倾向得分低的人一旦接受了处理，就「代表」了很多和他相似的未处理者，所以给他更大的权重 $1/\hat e(x)$；反之亦然。这样构造的加权伪总体中处理组与对照组的协变量分布相同：

$$\hat\tau_{IPW} = \frac{1}{n_1}\sum_{i: T_i = 1} Y_i - \frac{1}{n_0}\sum_{i: T_i = 0} Y_i \quad \text{（按 } 1/\hat e(x_i) \text{ 与 } 1/(1-\hat e(x_i)) \text{ 加权后）}$$

**DID 的回归形式**最常用：$Y_{it} = \alpha + \beta_1 \mathrm{Post}_t + \beta_2 \mathrm{Treat}_i + \tau (\mathrm{Treat}_i \times \mathrm{Post}_t) + \varepsilon_{it}$，交互项系数 $\tau$ 就是双重差分估计量；加上协变量与个体 / 时间固定效应即为双向固定效应（TWFE）。

```python
import numpy as np

# 一行代码体验 DID：模拟平行趋势下的政策效应
rng = np.random.default_rng(0)
n = 4000
treat = rng.integers(0, 2, size=n)                 # 处理组
pre = 10 + 2 * treat + rng.normal(scale=1.0, size=n)
post = 10 + 2 * treat + 3 * treat + 1.5 + rng.normal(scale=1.0, size=n)  # 真实效应 3，时间共同冲击 +1.5
did = post[treat == 1].mean() - pre[treat == 1].mean() - (post[treat == 0].mean() - pre[treat == 0].mean())
naive = post[treat == 1].mean() - post[treat == 0].mean()
print(f'naive={naive:.2f}（含选择偏误）, DID={did:.2f}（应接近 3）')
```

## 常见坑

1. **误读 p 值**：p 值不是「$H_0$ 为真的概率」，也不是「效应为 0 的概率」；不显著 ≠ 没有效应（可能只是功效不足），显著 ≠ 效应大。
2. **误读置信区间**：频率派 95% 置信区间描述的是「重复抽样下的覆盖率」，真值本身不是随机变量。
3. **只看点估计不看不确定性**：小样本、大方差下两个实验组的差值往往在噪声范围内；报告效应必须带标准误或区间。
4. **多重比较不校正**：同时对 20 个指标、10 个切片做检验必然「显著」；预先指定主指标，其余用 Holm / BH 校正。
5. **持续偷看与提前停止**：反复检验直到 $p < 0.05$ 把假阳性率推高到远超 5%；要么固定样本量，要么用序贯方法。
6. **混淆相关与因果、乱控制变量**：控制对撞变量会引入选择偏差，控制中介变量会把总效应拆掉，控制处理的后代会阻断因果路径 —— 「控制得越多越准」是错的，一切看 DAG。
7. **PSM 后不检查平衡**：匹配后必须报告协变量的标准化均差（SMD），并检查共同支撑区域；丢掉了大量不匹配样本会让估计量只代表重叠人群。
8. **平行趋势不成立硬做 DID**：处理组与对照组本来趋势就不同（或存在预期效应、同期政策），DID 估计会混入趋势差；先画事件研究图。
9. **RDD 操纵门槛**：门槛附近的变量被个体精确操控（如为拿补贴把收入报到线以下）时，断点两侧不可比，用密度检验排查。
10. **方差齐性假设被忽视**：两组样本量悬殊或方差差异大时，经典 t 检验的 I 类错误失真，用 Welch t。
11. **把贝叶斯 / 频率派语言混用**：「95% 概率 $H_0$ 为真」是贝叶斯后验的说法，需要先验；频率派框架下只能拒绝或不拒绝 $H_0$。
12. **忽略 AA 测试与 SRM**：分流不均匀会让 A/B 结果整体偏移，先查 SRM 再看指标。

## 自检清单

- □ 能默写二项、泊松、指数、正态、卡方、t、F 的期望方差及相互推导关系
- □ 能解释大数定律与中心极限定理的区别，并说明标准误为什么按 $1/\sqrt{n}$ 衰减
- □ 能区分无偏、一致、有效，能用 Cramér–Rao 界说明 MLE 的渐近有效性
- □ 能写出正确解读的 95% 置信区间表述，能说出 Bootstrap 的步骤与适用边界
- □ 能定义 p 值、两类错误、功效，能推导两比例检验样本量并反解 MDE
- □ 能解释 Bonferroni / Holm / BH 的差异与适用场景
- □ 能说出 SRM 卡方检验、CUPED 方差缩减公式与偷看问题，并解释 CUPED 为什么要求预实验协变量
- □ 能写出 ATE / ATT / CATE、倾向得分 $e(x)$ 与三条识别假设
- □ 能在 DAG 中区分混杂、对撞、中介、工具变量，并说明后门准则
- □ 能对比 DID、RDD、IV、PSM、IPW 的估计量与关键假设，能举例解释辛普森悖论

## 延伸阅读

- Larry Wasserman, *All of Statistics*（2004）：第 10 章 *Hypothesis Testing and p-values*、第 13 章 *Linear and Logistic Regression*
- George Casella, Roger Berger, *Statistical Inference*（2nd ed.）：第 7–10 章（估计、假设检验、区间估计）
- Judea Pearl, *Causality: Models, Reasoning, and Inference*（2nd ed., 2009）：第 3 章 *Causal Diagrams and the Identification of Causal Effects*、第 4 章 *Actions, Plans, and Direct Effects*
- Miguel Hernán, James Robins, *Causal Inference: What If*（2020）：Part I–III（潜在结果、DAG、IPW、标准化、工具变量）
- Guido Imbens, Donald Rubin, *Causal Inference for Statistics, Social, and Biomedical Sciences*（2015）：潜在结果框架与匹配方法
- Ron Kohavi, Diane Tang, Ya Xu, *Trustworthy Online Controlled Experiments*（2020）：A/B 实验设计、SRM、偷看问题与信任链
- Joshua Angrist, Jörn-Steffen Pischke, *Mostly Harmless Econometrics*（2009）：第 4 章 *Instrumental Variables in Action*、第 5 章 *Regression Discontinuity Designs*
- Deng, Lu, Litz (2013), *Trustworthy Analysis of Online A/B Tests: Pitfalls, Challenges and Solutions*（CUPED 的早期实践）；Chernozhukov et al. (2018), *Double/Debiased Machine Learning for Treatment and Structural Parameters*
