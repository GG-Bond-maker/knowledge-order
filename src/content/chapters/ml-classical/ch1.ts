import type { Chapter } from '../../../types';

/**
 * 第 1 章：线性模型与正则化（Linear Models & Regularization）
 * 3 节 / 13 题：
 *   1.1 线性回归的概率视角与数值求解（ml-algo-l1-1）
 *   1.2 偏差-方差分解与正则化：Ridge、Lasso 与稀疏性几何（ml-algo-l1-2）
 *   1.3 广义线性模型：逻辑回归、Softmax 回归与数值稳定（ml-algo-l1-3）
 * 习题分布：概念 3（ex1 / ex2 / ex3）、推导 4（ex4 / ex5 / ex8 / ex9）、
 *          实现 4（ex6 / ex10 / ex11 / ex12）、排错 2（ex7 / ex13）
 * 可运行 Lab 1：见 ml-algo-l1-2 的第 2 个 demo。
 */
export const mlClassicalCh1: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'ml-algo-c1',
  title: '线性模型与正则化',
  goal: '从高斯噪声 MLE 推导出最小二乘与正规方程，掌握条件数与 QR/SVD 数值求解；推导偏差-方差分解、Ridge 谱滤波与 Lasso 软阈值坐标下降；在广义线性模型框架下推导逻辑回归的凸性、Newton-IRLS 与数值稳定实现。',
  lessons: [
    /* ══════════════════════════════════════════════════════════════════
       1.1 线性回归的概率视角与数值求解
       ══════════════════════════════════════════════════════════════════ */
    {
      id: 'ml-algo-l1-1',
      title: '线性回归的概率视角与数值求解',
      difficulty: 3,
      content: `## 一、问题动机与直觉

给定 $n$ 个样本 $(\\mathbf{x}_i, y_i)$，其中 $\\mathbf{x}_i \\in \\mathbb{R}^d$，线性回归假设目标值是特征的线性组合加上一个偏置和随机噪声：

$$y_i = \\mathbf{w}^\\top \\mathbf{x}_i + b + \\varepsilon_i$$

为什么偏偏用平方误差 $\\sum_i (y_i - \\hat{y}_i)^2$ 而不是绝对误差？有两种互补的回答。

**统计回答**：若噪声 $\\varepsilon_i$ 独立同分布于 $\\mathcal{N}(0, \\sigma^2)$，最小化负对数似然恰好等价于最小化平方误差——最小二乘正是高斯噪声假设下的最大似然估计（MLE）。

**几何回答**：把所有标签排成向量 $\\mathbf{y} \\in \\mathbb{R}^n$，所有预测值都是设计矩阵 $X$ 各列的线性组合。最小化 $\\|\\mathbf{y} - X\\mathbf{w}\\|_2$ 就是在 $\\mathbb{R}^n$ 中寻找 $X$ 列空间里离 $\\mathbf{y}$ 最近的向量，答案正是 $\\mathbf{y}$ 在该列空间上的正交投影——岭回归是「收缩的投影」，主成分分析是「最大方差方向的投影」。

## 二、形式化定义与完整数学推导

### 2.1 模型假设与似然函数

把偏置 $b$ 吸收进权重：在 $X$ 中追加一列全 1，参数记为 $\\mathbf{w} \\in \\mathbb{R}^d$。模型写作

$$\\mathbf{y} = X\\mathbf{w} + \\boldsymbol{\\varepsilon}, \\qquad \\varepsilon_i \\stackrel{\\text{i.i.d.}}{\\sim} \\mathcal{N}(0, \\sigma^2)$$

由高斯密度与样本独立性，整个观测数据的似然函数为

$$L(\\mathbf{w}, \\sigma^2) = \\prod_{i=1}^{n} \\frac{1}{\\sqrt{2\\pi\\sigma^2}} \\exp\\!\\left(-\\frac{(y_i - \\mathbf{x}_i^\\top \\mathbf{w})^2}{2\\sigma^2}\\right)$$

取对数，把乘积变成求和：

$$\\ell(\\mathbf{w}, \\sigma^2) = -\\frac{n}{2}\\log(2\\pi\\sigma^2) - \\frac{1}{2\\sigma^2}\\sum_{i=1}^{n}(y_i - \\mathbf{x}_i^\\top \\mathbf{w})^2 = -\\frac{n}{2}\\log(2\\pi\\sigma^2) - \\frac{1}{2\\sigma^2}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2$$

给定 $\\sigma^2$ 时，关于 $\\mathbf{w}$ 最大化 $\\ell$ 等价于最小化 $\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2$：高斯噪声下的最大似然估计就是最小二乘估计。

### 2.2 正规方程与闭式解

记目标函数

$$J(\\mathbf{w}) = \\frac{1}{2}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 = \\frac{1}{2}(\\mathbf{y} - X\\mathbf{w})^\\top(\\mathbf{y} - X\\mathbf{w}) = \\frac{1}{2}\\mathbf{y}^\\top\\mathbf{y} - \\mathbf{w}^\\top X^\\top\\mathbf{y} + \\frac{1}{2}\\mathbf{w}^\\top X^\\top X\\mathbf{w}$$

对 $\\mathbf{w}$ 求梯度（$\\nabla_{\\mathbf{w}}(\\mathbf{a}^\\top\\mathbf{w}) = \\mathbf{a}$，$\\nabla_{\\mathbf{w}}(\\mathbf{w}^\\top A\\mathbf{w}) = (A + A^\\top)\\mathbf{w}$）：

$$\\nabla_{\\mathbf{w}} J = -X^\\top\\mathbf{y} + X^\\top X\\mathbf{w}$$

令梯度为零，得到**正规方程**：

$$X^\\top X\\mathbf{w} = X^\\top\\mathbf{y}$$

当 $X$ 列满秩（$\\operatorname{rank}(X) = d$，因而 $n \\ge d$）时，$X^\\top X$ 正定可逆，唯一解为

$$\\hat{\\mathbf{w}} = (X^\\top X)^{-1}X^\\top\\mathbf{y}$$

$J$ 的 Hessian $X^\\top X \\succeq 0$，故驻点即全局最小点。

### 2.3 几何解释：正交投影

预测向量 $\\hat{\\mathbf{y}} = X\\hat{\\mathbf{w}} = P\\mathbf{y}$，其中 $P = X(X^\\top X)^{-1}X^\\top$。容易验证 $P^\\top = P$、$P^2 = P$、$PX = X$：$P$ 把任意向量正交投影到 $X$ 的列空间 $\\operatorname{col}(X)$。正规方程等价于残差正交条件

$$X^\\top(\\mathbf{y} - X\\hat{\\mathbf{w}}) = \\mathbf{0} \\iff X^\\top\\mathbf{e} = \\mathbf{0}$$

即残差 $\\mathbf{e} = \\mathbf{y} - \\hat{\\mathbf{y}}$ 与 $X$ 的每一列都正交。于是对任意 $\\mathbf{w}$，由勾股定理

$$\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 = \\|\\mathbf{y} - \\hat{\\mathbf{y}}\\|_2^2 + \\|\\hat{\\mathbf{y}} - X\\mathbf{w}\\|_2^2 \\ge \\|\\mathbf{y} - \\hat{\\mathbf{y}}\\|_2^2$$

### 2.4 数值求解：条件数为什么被平方

用 2-范数条件数 $\\kappa(A) = \\sigma_{\\max}(A)/\\sigma_{\\min}(A)$ 衡量病态程度。由于 $X^\\top X$ 实对称，其特征值恰为 $X$ 奇异值的平方，因此

$$\\kappa(X^\\top X) = \\kappa(X)^2$$

若 $\\kappa(X) = 10^8$，则 $\\kappa(X^\\top X) = 10^{16}$，超过 float64 约 $2.2 \\times 10^{-16}$ 的机器精度：形成 $X^\\top X$ 会损失约 $\\log_{10}\\kappa(X^\\top X)$ 位有效数字，解可能毫无意义。

| 方法 | 做法 | 误差随条件数增长 | 复杂度 | 适用场景 |
|---|---|---|---|---|
| 正规方程 | 形成 $X^\\top X$ 后求解 | $\\kappa(X)^2$ | $O(nd^2) + O(d^3)$ | 良态、$d$ 小 |
| QR 分解 | $X = QR$，解 $R\\mathbf{w} = Q^\\top\\mathbf{y}$ | $\\kappa(X)$ | $O(nd^2)$ | 列满秩首选 |
| SVD | $X = U\\Sigma V^\\top$，$\\hat{\\mathbf{w}} = V\\Sigma^{+}U^\\top\\mathbf{y}$ | $\\kappa(X)$ | $O(nd^2)$ | 秩亏、$d>n$、最小范数 |

**QR 推导**：设 $X = QR$，$Q$ 的列标准正交（$Q^\\top Q = I$），$R$ 为上三角。对任意 $\\mathbf{w}$，

$$\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 = \\|\\mathbf{y} - QR\\mathbf{w}\\|_2^2 = \\|Q^\\top\\mathbf{y} - R\\mathbf{w}\\|_2^2 + \\|(I - QQ^\\top)\\mathbf{y}\\|_2^2$$

第二项与 $\\mathbf{w}$ 无关，因此只需回代求解上三角方程 $R\\mathbf{w} = Q^\\top\\mathbf{y}$。

**SVD 推导**：设 $X = U\\Sigma V^\\top$，$r = \\operatorname{rank}(X)$，$\\Sigma = \\operatorname{diag}(s_1, \\dots, s_r)$。令 $\\mathbf{c} = V^\\top\\mathbf{w}$，则

$$\\|X\\mathbf{w} - \\mathbf{y}\\|_2^2 = \\|\\Sigma\\mathbf{c} - U^\\top\\mathbf{y}\\|_2^2 + \\|(I - UU^\\top)\\mathbf{y}\\|_2^2$$

逐分量最小化得 $c_j = (\\mathbf{u}_j^\\top\\mathbf{y})/s_j$，即

$$\\hat{\\mathbf{w}}_{\\text{SVD}} = \\sum_{j=1}^{r}\\frac{\\mathbf{u}_j^\\top\\mathbf{y}}{s_j}\\mathbf{v}_j = V\\Sigma^{+}U^\\top\\mathbf{y}$$

当 $X$ 秩亏时零奇异值方向取 $c_j = 0$，得到最小范数解；\`np.linalg.lstsq\` 用的正是 SVD 路线。

### 2.5 多项式回归：线性模型的非线性扩展

对一维输入 $x$，取基函数 $\\phi(x) = (1, x, x^2, \\dots, x^m)$，模型 $y = \\sum_{j=0}^{m} w_j x^j$ 对参数 $\\mathbf{w}$ 仍是线性的。设计矩阵 $X_{ij} = x_i^{j-1}$ 是 Vandermonde 矩阵：阶数 $m$ 增大时训练误差单调下降，但方差迅速增大（边界处最剧烈，即 Runge 现象），$\\kappa(X)$ 也急剧恶化。工程上先标准化特征，或用正交多项式。

## 三、几何、统计与系统直觉：边界与失效分析

- **高斯假设并不神圣**：噪声重尾或含离群点时，平方损失会被大残差主导，L1 或 Huber 损失更稳健；异方差时应使用加权最小二乘。
- **共线性使系数方差膨胀**：$\\operatorname{Var}(\\hat{w}_j) = \\sigma^2 [(X^\\top X)^{-1}]_{jj}$ 与 $1/(1 - R_j^2)$ 成正比，其中 $R_j^2$ 是第 $j$ 个特征对其余特征回归的决定系数。$\\text{VIF}_j = 1/(1 - R_j^2)$ 越大，单个系数越不稳定，但预测值 $\\hat{\\mathbf{y}}$ 仍可能稳定。
- **秩亏与欠定**：$d > n$ 或列相关时 $X^\\top X$ 不可逆，最小二乘解有无穷多个；SVD 给出最小范数解，下一节的岭回归给出有偏但稳定的唯一解。
- **复杂度与工程选择**：形成 $X^\\top X$ 需 $O(nd^2)$，分解需 $O(d^3)$；$n \\gg d$ 时正规方程最快，$n$、$d$ 都大时用 \`lstsq\` 或迭代法。
- **何时失效**：基函数选错导致模型误设、遗漏变量、外推超出特征范围、特征存在测量误差（errors-in-variables 会使系数向零衰减）。

## 四、从零手写 + 工程调库双代码演示

演示分两部分：① 在条件数随阶数指数增长的 $8 \\times 8$ Hilbert 矩阵 $H_{ij} = 1/(i+j-1)$ 上对比正规方程、QR 与 SVD 的精度；② 观察多项式回归设计矩阵的条件数随阶数恶化的现象。演示用 NumPy 手写三种求解并用 \`np.linalg.lstsq\` 作工程对照。

运行结果：$\\kappa(H) \\approx 1.5 \\times 10^{10}$，$\\kappa(H^\\top H) \\approx 2.8 \\times 10^{19}$ 已超过 float64 精度；正规方程的解与真值相差约 9.5，而 QR、SVD 与 \`lstsq\` 的误差都在 $10^{-7}$ 量级。**永远不要显式用正规方程求解中等规模以上的最小二乘问题**。

## 五、分层随堂习题

本节对应 ex1（多重共线性）与 ex5 的前两步（OLS 展开与正规方程）；并思考：为什么 \`np.linalg.lstsq\` 在 $d > n$ 时仍能给出唯一答案？先独立作答，再按 L1 → L2 → L3 查看提示。

## 六、延伸阅读与经典文献

- T. Hastie, R. Tibshirani, J. Friedman, *The Elements of Statistical Learning* (2nd ed., 2009), §3.2 Linear Regression（含 §3.2.2 Gauss–Markov 定理）。
- C. M. Bishop, *Pattern Recognition and Machine Learning* (2006), §3.1 Linear Basis Function Models（§3.1.1–§3.1.2）。
- K. P. Murphy, *Machine Learning: A Probabilistic Perspective* (2012), Chapter 7 Linear Regression.
- G. H. Golub, C. F. Van Loan, *Matrix Computations* (4th ed., 2013), §5.2–§5.3（QR）与 §5.5（SVD）。
- A.-M. Legendre (1805)、C. F. Gauss (1809)：最小二乘的早期文献。`,
      tips: [
        {
          kind: 'pitfall',
          text: '直接求逆的陷阱：用 `np.linalg.inv(X.T @ X) @ X.T @ y` 求解看似简洁，但形成 $X^T X$ 会把条件数平方（$\\kappa(X^T X)=\\kappa(X)^2$）。特征相关或多项式阶数稍高时，请改用 `np.linalg.lstsq`（SVD）或 QR 分解。',
        },
        {
          kind: 'performance',
          text: '复杂度速记：形成 $X^T X$ 为 $O(nd^2)$、分解求逆为 $O(d^3)$。样本多、特征少（$n \\gg d$）时正规方程最快；特征数很大或秩亏时改用 `lstsq`、共轭梯度或随机梯度法。',
        },
      ],
      demos: [
        {
          title: '正规方程 vs QR vs SVD：病态 Hilbert 矩阵与多项式回归设计矩阵',
          lang: 'python',
          code: `import numpy as np

# 1) 病态 Hilbert 矩阵 H_ij = 1/(i+j-1)：正规方程 vs QR vs SVD
n = 8
H = 1.0 / (np.arange(1, n + 1)[:, None] + np.arange(1, n + 1)[None, :] - 1.0)
w_true = np.ones(n)
y = H @ w_true
print("cond(H)     =", f"{np.linalg.cond(H):.3e}")
print("cond(H^T H) =", f"{np.linalg.cond(H.T @ H):.3e}")

w_normal = np.linalg.solve(H.T @ H, H.T @ y)          # 正规方程
Q, R = np.linalg.qr(H)                                 # QR 分解
w_qr = np.linalg.solve(R, Q.T @ y)
w_svd = np.linalg.lstsq(H, y, rcond=None)[0]           # SVD（工程调库）

for name, w in [("normal", w_normal), ("QR", w_qr), ("SVD", w_svd)]:
    print(f"{name:6s} max|w - w_true| = {np.max(np.abs(w - w_true)):.3e}")

# 2) 多项式回归：设计矩阵条件数随阶数恶化
x = np.linspace(-1, 1, 40)
rng = np.random.default_rng(0)
y_poly = 1 + 2 * x - 3 * x ** 2 + 0.3 * rng.standard_normal(x.size)
for deg in (1, 3, 9):
    X = np.vander(x, deg + 1, increasing=True)
    coef = np.linalg.lstsq(X, y_poly, rcond=None)[0]
    rmse = np.sqrt(np.mean((X @ coef - y_poly) ** 2))
    print(f"deg={deg}  cond(X)={np.linalg.cond(X):.2e}  train_rmse={rmse:.4f}")`,
        },
      ],
    },

    /* ══════════════════════════════════════════════════════════════════
       1.2 偏差-方差分解与正则化：Ridge、Lasso 与稀疏性几何
       ══════════════════════════════════════════════════════════════════ */
    {
      id: 'ml-algo-l1-2',
      title: '偏差-方差分解与正则化：Ridge、Lasso 与稀疏性几何',
      difficulty: 4,
      content: `## 一、问题动机与直觉

最小二乘在训练集上总是最优的：特征越多、阶数越高，训练残差越小；但测试误差往往先降后升——模型把噪声也背了下来，即过拟合。偏差-方差分解给出解释：模型越复杂，偏差降、方差升，总误差在两者平衡处最小。

正则化是另一条控制复杂度的杠杆：在损失里加入对权重的惩罚，把参数拉向 0。Ridge（L2）把系数均匀压缩并解决 $X^\\top X$ 的病态；Lasso（L1）能把部分系数精确压成 0，自动完成特征选择。只差一个范数，解的性质为何截然不同？答案在约束区域的几何形状里。

## 二、形式化定义与完整数学推导

### 2.1 偏差-方差分解

设 $y = f(x) + \\varepsilon$，$\\mathbb{E}[\\varepsilon] = 0$、$\\operatorname{Var}(\\varepsilon) = \\sigma^2$，$\\varepsilon$ 与训练集独立。给定训练集 $\\mathcal{D}$ 学到 $\\hat{f}(x; \\mathcal{D})$；对同一测试点 $x$（期望同时对 $\\varepsilon$ 与 $\\mathcal{D}$ 取）：

$$\\mathbb{E}\\left[(y - \\hat{f}(x))^2\\right] = \\mathbb{E}\\left[(f(x) + \\varepsilon - \\hat{f}(x))^2\\right] = \\mathbb{E}\\left[(f(x) - \\hat{f}(x))^2\\right] + \\sigma^2$$

交叉项 $2\\mathbb{E}[\\varepsilon(f - \\hat{f})] = 2\\mathbb{E}[\\varepsilon]\\,\\mathbb{E}[f - \\hat{f}] = 0$；再对第一项加减 $\\mathbb{E}[\\hat{f}(x)]$ 并展开平方，得到**偏差-方差分解**：

$$\\mathbb{E}\\left[(y - \\hat{f}(x))^2\\right] = \\underbrace{\\left(f(x) - \\mathbb{E}[\\hat{f}(x)]\\right)^2}_{\\text{Bias}^2} + \\underbrace{\\operatorname{Var}\\left(\\hat{f}(x)\\right)}_{\\text{Variance}} + \\underbrace{\\sigma^2}_{\\text{不可约噪声}}$$

偏差大对应欠拟合，方差大对应过拟合，$\\sigma^2$ 是模型无法消除的下界。对 OLS 有 $\\operatorname{Cov}(\\hat{\\mathbf{w}}) = \\sigma^2 (X^\\top X)^{-1}$，故 $\\operatorname{Var}(\\hat{f}(x)) = \\sigma^2 \\mathbf{x}^\\top (X^\\top X)^{-1} \\mathbf{x}$；共线性使方差爆炸——这正是岭回归的动机。

### 2.2 Ridge：L2 正则化、闭式解与谱滤波

Ridge 的目标函数为

$$J_{\\text{Ridge}}(\\mathbf{w}) = \\frac{1}{2}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 + \\frac{\\alpha}{2}\\|\\mathbf{w}\\|_2^2, \\qquad \\alpha > 0$$

求梯度并令其为零，得正规方程与闭式解：

$$\\nabla J_{\\text{Ridge}} = X^\\top X\\mathbf{w} - X^\\top\\mathbf{y} + \\alpha\\mathbf{w} = \\mathbf{0} \\;\\Longrightarrow\\; \\hat{\\mathbf{w}}_{\\text{Ridge}} = (X^\\top X + \\alpha I)^{-1} X^\\top\\mathbf{y}$$

因为 $X^\\top X$ 半正定，$X^\\top X + \\alpha I$ 的特征值全部 $\\ge \\alpha > 0$，严格正定、**永远可逆**。设 $X = U\\Sigma V^\\top$（奇异值 $d_1 \\ge \\dots \\ge d_r > 0$），代入闭式解得：

$$\\hat{\\mathbf{w}}_{\\text{Ridge}} = \\sum_{j=1}^{r} \\frac{d_j}{d_j^2 + \\alpha}\\,(\\mathbf{u}_j^\\top\\mathbf{y})\\,\\mathbf{v}_j$$

对比 OLS 的 $\\sum_j \\frac{1}{d_j}(\\mathbf{u}_j^\\top\\mathbf{y})\\mathbf{v}_j$，Ridge 相当于给每个奇异方向乘上滤波因子 $\\phi_j = \\frac{d_j^2}{d_j^2 + \\alpha} \\in (0, 1)$：$d_j$ 越小（越接近共线方向）压得越狠，$d_j$ 越大越接近 1。$\\alpha \\to 0$ 退化为 OLS，$\\alpha \\to \\infty$ 时 $\\mathbf{w} \\to \\mathbf{0}$；有效自由度 $\\operatorname{df}(\\alpha) = \\sum_j \\phi_j$ 随 $\\alpha$ 单调下降。贝叶斯视角下，高斯先验 $\\mathcal{N}(\\mathbf{0}, \\tau^2 I)$ 的 MAP 估计即 $\\alpha = \\sigma^2/\\tau^2$ 的 Ridge。

### 2.3 Lasso：L1 正则化、KKT 条件与软阈值

Lasso 的目标函数为

$$J_{\\text{Lasso}}(\\mathbf{w}) = \\frac{1}{2}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 + \\alpha\\|\\mathbf{w}\\|_1, \\qquad \\|\\mathbf{w}\\|_1 = \\sum_{j=1}^{p}|w_j|$$

$|w_j|$ 在 0 处不可导，用**次梯度**代替梯度：$w_j \\ne 0$ 时 $\\partial |w_j| = \\operatorname{sign}(w_j)$，$w_j = 0$ 时 $\\partial |w_j| \\in [-1, 1]$。最优解满足 KKT 条件（残差 $\\mathbf{r} = \\mathbf{y} - X\\mathbf{w}$）：

$$w_j \\ne 0 \\Rightarrow \\mathbf{x}_j^\\top\\mathbf{r} = \\alpha\\,\\operatorname{sign}(w_j), \\qquad w_j = 0 \\Rightarrow |\\mathbf{x}_j^\\top\\mathbf{r}| \\le \\alpha$$

第二行说明：若特征与残差的相关性不够强（$|\\mathbf{x}_j^\\top\\mathbf{r}| \\le \\alpha$），Lasso 就把 $w_j$ **精确压成 0**。当特征正交（$X^\\top X = I$）时可直接解出：

$$\\hat{w}_j = S_\\alpha(\\mathbf{x}_j^\\top\\mathbf{y}) = \\operatorname{sign}(\\mathbf{x}_j^\\top\\mathbf{y})\\,\\max\\left(|\\mathbf{x}_j^\\top\\mathbf{y}| - \\alpha,\\, 0\\right)$$

这正是**软阈值**算子：小于 $\\alpha$ 的信号归零，大于 $\\alpha$ 的向零收缩 $\\alpha$；与硬阈值不同，它在大的系数上也引入偏差——Lasso 有偏的根源。

### 2.4 几何直觉：为什么 L1 给稀疏解

把问题改写为约束形式 $\\min\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2$ s.t. $\\|\\mathbf{w}\\|_q \\le t$。二维平面上 L1 球是尖角在坐标轴上的**菱形**，L2 球是**圆**；损失等高线是以 OLS 解为中心的椭圆，向外膨胀第一次碰到约束区域的点就是解。椭圆大概率先撞上菱形的尖角 $(t, 0)$，另一系数严格为 0；圆没有尖角，切点几乎不落在坐标轴上，Ridge 只能把系数压小。高维时 L1 球有 $2^p$ 个尖角，稀疏性更明显。

### 2.5 坐标下降、Elastic Net 与标准化

**坐标下降（Coordinate Descent）**：固定其余坐标，只优化单个 $w_j$。记部分残差 $\\mathbf{r}^{(-j)} = \\mathbf{y} - \\sum_{k \\ne j}\\mathbf{x}_k w_k$，则

$$w_j \\leftarrow \\frac{S_\\alpha\\left(\\mathbf{x}_j^\\top \\mathbf{r}^{(-j)}\\right)}{\\|\\mathbf{x}_j\\|_2^2}$$

每轮遍历 $p$ 个坐标，代价仅 $O(np)$，配合 warm start 极其高效，是 \`sklearn.linear_model.Lasso\` 的默认算法（Friedman et al., 2010）。注意**约定差异**：sklearn 最小化 $\\frac{1}{2n}\\|\\mathbf{y}-X\\mathbf{w}\\|^2 + \\alpha\\|\\mathbf{w}\\|_1$，理论写法是 $\\frac{1}{2}\\|\\mathbf{y}-X\\mathbf{w}\\|^2 + \\alpha\\|\\mathbf{w}\\|_1$，两者同一个 $\\alpha$ 相差 $n$ 倍。

**Elastic Net**：$J = \\frac{1}{2n}\\|\\mathbf{y}-X\\mathbf{w}\\|^2 + \\alpha\\rho\\|\\mathbf{w}\\|_1 + \\frac{\\alpha(1-\\rho)}{2}\\|\\mathbf{w}\\|_2^2$（$\\rho \\in [0, 1]$），兼具 Lasso 稀疏性与 Ridge 稳定性：严格凸（$\\rho < 1$），能把高度相关的特征**成组**选入，弥补 Lasso 随机只留一个的缺陷。

**标准化**：惩罚项对所有系数一视同仁，而系数大小取决于量纲：应先将特征标准化为单位方差（\`StandardScaler\`），$y$ 中心化，且**不惩罚截距**。

## 三、几何、统计与系统直觉：边界与失效分析

- **Ridge 不稀疏、Lasso 不稳定**：$\\phi_j = d_j^2/(d_j^2+\\alpha) > 0$ 使 Ridge 只收缩不筛选；高度相关特征组中 Lasso 往往只留一个且对扰动敏感，$p > n$ 时最多选出 $n$ 个非零系数，需组选择时用 Elastic Net。
- **$\\alpha$ 的标度依赖**：合理范围随样本量、特征尺度、目标方差变化，不能硬编码；实践中用交叉验证选 $\\alpha$ 并做路径分析。
- **计算与收敛**：坐标下降每轮 $O(np)$，通常十几轮即收敛；特征强相关时变慢并触发 \`ConvergenceWarning\`，应增大 \`max_iter\` 或先标准化。Ridge 的 SVD 解法为 $O(nd^2)$，$d$ 很大时改用 \`lsqr\` 或随机化 SVD。

## 四、从零手写 + 工程调库双代码演示

**演示 1**：构造 $n=100$、$p=8$ 的回归数据（前两个特征高度相关，真实权重仅 4 个非零）。先手写 Ridge 的 SVD 谱滤波公式并与 \`sklearn.linear_model.Ridge\` 对比（误差约 $10^{-15}$）；再手写 Lasso 坐标下降并与 \`Lasso\` 对比（误差约 $10^{-11}$），观察其稀疏性。

**Lab 1**（第二个演示）：把本章核心实验合并为可断言的验收脚本：在 $8\\times 8$ Hilbert 矩阵上对比正规方程、QR、SVD 的精度，并断言手写 Ridge / Lasso 与 sklearn 误差均小于 $10^{-6}$。两个演示依赖 scikit-learn，自动路由到本地 \`.venv-pytorch\` 后端。

## 五、分层随堂习题

本节对应 ex2（Lasso 稀疏几何）、ex4（填空）、ex5（推导）、ex6 / ex12（Ridge 闭式解与 SVD 编码）、ex8（谱滤波因子）、ex10（Lasso 坐标下降）与 ex13（标准化排错）。

## 六、延伸阅读与经典文献

- Hoerl & Kennard (1970), "Ridge Regression: Biased Estimation for Nonorthogonal Problems", *Technometrics* 12(1): 55–67.
- Tibshirani (1996), "Regression Shrinkage and Selection via the Lasso", *JRSS B* 58(1): 267–288.
- Zou & Hastie (2005), "Regularization and Variable Selection via the Elastic Net", *JRSS B* 67(2): 301–320.
- Friedman, Hastie & Tibshirani (2010), "Regularization Paths for Generalized Linear Models via Coordinate Descent", *J. Stat. Softw.* 33(1): 1–22.
- 教材：Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) §3.3–3.4；Bishop, *PRML* (2006) §3.1.4、§3.3；Murphy, *PML* (2012) §7.5。`,
      tips: [
        {
          kind: 'pitfall',
          text: '惩罚项对量纲敏感：Ridge / Lasso 的 $\\alpha$ 会同等惩罚所有系数，未标准化的特征量纲相差几个数量级时，惩罚几乎只作用在大尺度特征上。务必先标准化特征，且不要惩罚截距。',
        },
        {
          kind: 'interview',
          text: '面试高频：为什么 Lasso 产生稀疏解而 Ridge 不会？几何上 L1 球是带尖角的菱形，损失椭圆等高线大概率先碰到坐标轴上的顶点；代数上 L1 的次梯度条件允许 $|x_j^T r| \\le \\alpha$ 时 $w_j = 0$。再补一句「相关特征组下 Lasso 只随机保留一个，Elastic Net 能成组选择」会更完整。',
        },
      ],
      demos: [
        {
          title: '手写 Ridge（SVD 谱滤波）与 Lasso（坐标下降）对照 sklearn',
          lang: 'python',
          code: `import numpy as np
from sklearn.linear_model import Ridge, Lasso

rng = np.random.default_rng(42)
n, p = 100, 8
X = rng.standard_normal((n, p))
X[:, 1] = 0.95 * X[:, 0] + 0.31 * X[:, 1]       # 制造一组高度相关特征
w_true = np.array([3.0, 0.0, 0.0, 1.5, 0.0, 0.0, -2.0, 0.0])
y = X @ w_true + 0.5 * rng.standard_normal(n)

alpha = 0.1
# ---- 手写 Ridge：SVD 谱滤波（目标 1/2||y-Xw||^2 + alpha/2||w||^2）----
U, s, Vt = np.linalg.svd(X, full_matrices=False)
w_ridge_hand = Vt.T @ (s / (s ** 2 + alpha) * (U.T @ y))
w_ridge_sk = Ridge(alpha=alpha, fit_intercept=False).fit(X, y).coef_
print("Ridge max|hand - sklearn| =", f"{np.max(np.abs(w_ridge_hand - w_ridge_sk)):.2e}")
print("Ridge w (hand) =", np.round(w_ridge_hand, 4))

# ---- 手写 Lasso：坐标下降（目标 1/(2n)||y-Xw||^2 + alpha||w||_1）----
def lasso_cd(X, y, alpha, max_iter=1000, tol=1e-8):
    n, p = X.shape
    w = np.zeros(p)
    col_sq = np.sum(X ** 2, axis=0) / n
    r = y - X @ w
    for _ in range(max_iter):
        w_old = w.copy()
        for j in range(p):
            r = r + X[:, j] * w[j]                       # 去掉第 j 列后的部分残差
            rho = X[:, j] @ r / n
            w[j] = np.sign(rho) * max(abs(rho) - alpha, 0.0) / col_sq[j]
            r = r - X[:, j] * w[j]
        if np.max(np.abs(w - w_old)) < tol:
            break
    return w

w_lasso_hand = lasso_cd(X, y, alpha)
w_lasso_sk = Lasso(alpha=alpha, fit_intercept=False, max_iter=10000, tol=1e-10).fit(X, y).coef_
print("Lasso max|hand - sklearn| =", f"{np.max(np.abs(w_lasso_hand - w_lasso_sk)):.2e}")
print("Lasso w (hand) =", np.round(w_lasso_hand, 4))
print("Lasso 非零个数 =", int(np.sum(np.abs(w_lasso_hand) > 1e-8)))`,
        },
        {
          title: 'Lab 1：手写 Ridge / Lasso 对照 sklearn 与 Hilbert 病态矩阵精度实验',
          lang: 'python',
          code: `import numpy as np
from sklearn.linear_model import Ridge, Lasso

# ---------- Part A：Hilbert 病态矩阵：正规方程 vs QR vs SVD ----------
n = 8
H = 1.0 / (np.arange(1, n + 1)[:, None] + np.arange(1, n + 1)[None, :] - 1.0)
w_true = np.ones(n)
y = H @ w_true
w_ne = np.linalg.solve(H.T @ H, H.T @ y)
Q, R = np.linalg.qr(H)
w_qr = np.linalg.solve(R, Q.T @ y)
w_svd = np.linalg.lstsq(H, y, rcond=None)[0]
print(f"cond(H) = {np.linalg.cond(H):.2e}   cond(H^T H) = {np.linalg.cond(H.T @ H):.2e}")
print("max|w - w_true|: normal=%.2e  QR=%.2e  SVD=%.2e" % (
    np.max(np.abs(w_ne - w_true)),
    np.max(np.abs(w_qr - w_true)),
    np.max(np.abs(w_svd - w_true)),
))
assert np.max(np.abs(w_qr - w_true)) < 1e-5
assert np.max(np.abs(w_svd - w_true)) < 1e-5

# ---------- Part B：手写 Ridge(SVD) / Lasso(CD) 对照 sklearn ----------
rng = np.random.default_rng(42)
n, p = 100, 8
X = rng.standard_normal((n, p))
X[:, 1] = 0.95 * X[:, 0] + 0.31 * X[:, 1]
w_true = np.array([3.0, 0.0, 0.0, 1.5, 0.0, 0.0, -2.0, 0.0])
y = X @ w_true + 0.5 * rng.standard_normal(n)

alpha = 0.1
U, s, Vt = np.linalg.svd(X, full_matrices=False)
w_ridge = Vt.T @ (s / (s ** 2 + alpha) * (U.T @ y))
w_ridge_sk = Ridge(alpha=alpha, fit_intercept=False).fit(X, y).coef_
err_ridge = np.max(np.abs(w_ridge - w_ridge_sk))

def lasso_cd(X, y, alpha, max_iter=1000, tol=1e-10):
    n, p = X.shape
    w = np.zeros(p)
    col_sq = np.sum(X ** 2, axis=0) / n
    r = y - X @ w
    for _ in range(max_iter):
        w_old = w.copy()
        for j in range(p):
            r = r + X[:, j] * w[j]
            rho = X[:, j] @ r / n
            w[j] = np.sign(rho) * max(abs(rho) - alpha, 0.0) / col_sq[j]
            r = r - X[:, j] * w[j]
        if np.max(np.abs(w - w_old)) < tol:
            break
    return w

w_lasso = lasso_cd(X, y, alpha)
w_lasso_sk = Lasso(alpha=alpha, fit_intercept=False, max_iter=10000, tol=1e-10).fit(X, y).coef_
err_lasso = np.max(np.abs(w_lasso - w_lasso_sk))
print(f"Ridge max|hand-sklearn| = {err_ridge:.2e}")
print(f"Lasso max|hand-sklearn| = {err_lasso:.2e}")
print("Ridge 权重 =", np.round(w_ridge, 4))
print("Lasso 权重 =", np.round(w_lasso, 4))
print("Lasso 非零权重个数 =", int(np.sum(np.abs(w_lasso) > 1e-6)))
assert err_ridge < 1e-6 and err_lasso < 1e-6
print("Lab 1 全部断言通过")`,
        },
      ],
    },

    /* ══════════════════════════════════════════════════════════════════
       1.3 广义线性模型：逻辑回归、Softmax 回归与数值稳定
       ══════════════════════════════════════════════════════════════════ */
    {
      id: 'ml-algo-l1-3',
      title: '广义线性模型：逻辑回归、Softmax 回归与数值稳定',
      difficulty: 4,
      content: `## 一、问题动机与直觉

把线性回归直接用在 0/1 分类上会出问题：预测值可以是任意实数，不是概率；平方损失对「已分对但置信度很高」的样本仍施加惩罚（如 $y=1$、$\\eta=5$ 时损失为 $(1-5)^2=16$）；残差方差也随均值变化。需要把线性预测 $\\eta = \\mathbf{w}^\\top\\mathbf{x}$ 映射到概率的模型。

逻辑回归的答案是 Sigmoid：$p = \\sigma(\\eta) = 1/(1+e^{-\\eta})$，把 $(-\\infty, +\\infty)$ 单调压到 $(0, 1)$，且有优美解释——$\\eta = \\log\\frac{p}{1-p}$ 是**对数几率（log-odds）**，特征对 log-odds 线性可加。从伯努利似然出发还能证明负对数似然是凸函数，局部最优即全局最优。本节把逻辑回归、Softmax 放进统一的**广义线性模型（GLM）**框架，并解决工程里天天踩的坑：数值溢出。

## 二、形式化定义与完整数学推导

### 2.1 指数族与广义线性模型三要素

**指数族**分布可统一写成

$$p(y \\mid \\theta) = h(y)\\exp\\left(\\theta\\,T(y) - A(\\theta)\\right)$$

其中 $\\theta$ 是自然参数，$T(y)$ 是充分统计量，$A(\\theta)$ 是对数配分函数。由 $\\int p(y\\mid\\theta)\\,dy = 1$ 对 $\\theta$ 求导得 $\\mathbb{E}[T(y)] = A'(\\theta)$、$\\operatorname{Var}(T(y)) = A''(\\theta)$。伯努利分布 $p^y(1-p)^{1-y}$ 取 $\\theta = \\log\\frac{p}{1-p}$ 时 $h(y)=1$、$T(y)=y$、$A(\\theta) = \\log(1 + e^\\theta)$，故 $\\mu = A'(\\theta) = \\frac{e^\\theta}{1+e^\\theta} = \\sigma(\\theta)$。

**GLM 由三部分组成**：① 随机成分 $y \\mid \\mathbf{x}$ 服从指数族；② 线性预测子 $\\eta = \\mathbf{w}^\\top\\mathbf{x}$；③ 连接函数 $g$ 满足 $g(\\mu) = \\eta$。取自然参数为连接函数（canonical link）时计算最简洁：高斯族取 identity，伯努利族取 logit，泊松族取 log。

### 2.2 逻辑回归的极大似然

模型：$P(y=1\\mid\\mathbf{x}) = \\sigma(\\eta)$，$\\eta = \\mathbf{w}^\\top\\mathbf{x}$。对 $n$ 个独立样本，对数似然为

$$\\ell(\\mathbf{w}) = \\sum_{i=1}^{n}\\left[y_i\\log\\sigma(\\eta_i) + (1-y_i)\\log(1-\\sigma(\\eta_i))\\right]$$

利用 $\\log\\sigma(\\eta) = -\\log(1+e^{-\\eta}) = \\eta - \\log(1+e^{\\eta})$ 与 $\\log(1-\\sigma(\\eta)) = -\\log(1+e^{\\eta})$，可化简为

$$\\ell(\\mathbf{w}) = \\sum_{i=1}^{n}\\left[y_i\\eta_i - \\log(1 + e^{\\eta_i})\\right] = \\mathbf{y}^\\top X\\mathbf{w} - \\sum_{i=1}^{n}\\operatorname{logaddexp}(0, \\eta_i)$$

**梯度**：利用 $\\frac{d}{d\\eta}\\log(1+e^\\eta) = \\sigma(\\eta)$，

$$\\nabla_{\\mathbf{w}}\\ell = \\sum_{i=1}^{n}(y_i - p_i)\\mathbf{x}_i = X^\\top(\\mathbf{y} - \\mathbf{p})$$

**Hessian**：$\\frac{\\partial p_i}{\\partial \\eta_i} = p_i(1-p_i)$，记 $W = \\operatorname{diag}(p_1(1-p_1), \\dots, p_n(1-p_n))$，

$$\\nabla^2_{\\mathbf{w}}\\ell = -\\sum_{i=1}^{n}p_i(1-p_i)\\mathbf{x}_i\\mathbf{x}_i^\\top = -X^\\top W X$$

因为 $p_i(1-p_i) > 0$，$W \\succeq 0$，故 $X^\\top W X \\succeq 0$，$\\ell$ 是凹函数、负对数似然 $-\\ell$ 是**凸函数**；当 $X$ 列满秩且所有 $p_i \\in (0, 1)$ 时严格凸，局部最优即全局最优。这回答了「为什么逻辑回归可以用梯度法放心求解」。

### 2.3 Newton 法与 IRLS

令梯度为零没有闭式解，需要迭代。**梯度下降**更新 $\\mathbf{w} \\leftarrow \\mathbf{w} + \\eta_{\\text{lr}} X^\\top(\\mathbf{y} - \\mathbf{p})$，步长需要调、对特征尺度敏感。**Newton 法**利用二阶信息：

$$\\mathbf{w}^{(t+1)} = \\mathbf{w}^{(t)} - \\left(\\nabla^2\\ell\\right)^{-1}\\nabla\\ell = \\mathbf{w}^{(t)} + \\left(X^\\top W X\\right)^{-1}X^\\top(\\mathbf{y} - \\mathbf{p})$$

定义工作响应 $\\mathbf{z} = \\eta + W^{-1}(\\mathbf{y} - \\mathbf{p})$，则 $\\mathbf{w}^{(t+1)} = (X^\\top W X)^{-1}X^\\top W \\mathbf{z}$，这正是**迭代重加权最小二乘（IRLS）**，也是 GLM 的标准求解框架（Nelder & Wedderburn, 1972）。Newton 法二次收敛，通常 5–8 步达 $10^{-10}$ 精度；代价是每步构建并求解 $d\\times d$ Hessian，复杂度 $O(nd^2 + d^3)$。

### 2.4 数值稳定：log-sum-exp 技术

直接按定义计算 $\\log(1+e^{\\eta})$ 在 $\\eta > 709$ 时 $e^\\eta$ 溢出为 \`inf\`；先算 $p=\\sigma(\\eta)$ 再取 $\\log p$，在 $\\eta < -36$ 附近 $p$ 下溢为 0，得到 \`log(0) = -inf\`，进而 \`0 * inf = nan\`。解决办法是代数恒等式

$$\\log(1 + e^{\\eta}) = \\max(0, \\eta) + \\log\\left(1 + e^{-|\\eta|}\\right)$$

右侧的指数自变量永远 $\\le 0$，不会溢出。NumPy 的 \`np.logaddexp(0, eta)\` 就是这一实现。用它写出「带 logits 的二元交叉熵」（BCE with logits）：

$$\\ell_i = \\operatorname{logaddexp}(0, \\eta_i) - y_i\\eta_i$$

它同时避开了 Sigmoid 饱和区与 $\\log 0$，是深度学习框架中 \`BCEWithLogitsLoss\` 的标准做法。

### 2.5 Softmax 回归与多分类

$K$ 个类别，每个类别有参数 $\\mathbf{w}_k$，得分 $z_k = \\mathbf{w}_k^\\top\\mathbf{x}$。Softmax 定义

$$p_k = \\frac{e^{z_k}}{\\sum_{j=1}^{K}e^{z_j}} = \\frac{e^{z_k - m}}{\\sum_{j=1}^{K}e^{z_j - m}}, \\qquad m = \\max_j z_j$$

减去最大值 $m$ 不改变结果，却保证所有指数 $\\le 0$。单样本的交叉熵损失为

$$-\\log p_y = -z_y + \\log\\sum_{j=1}^{K}e^{z_j} = \\operatorname{logsumexp}(\\mathbf{z}) - z_y$$

对参数求梯度：$\\frac{\\partial (-\\log p_y)}{\\partial \\mathbf{w}_k} = (p_k - \\mathbb{1}[k=y])\\mathbf{x}$，批量形式为 $X^\\top(P - Y)$（$P$ 为预测概率矩阵，$Y$ 为 one-hot 标签）。注意：给所有 $\\mathbf{w}_k$ 同加一个向量，$p_k$ 不变（冗余参数化），不加正则时解不唯一，实践中靠 L2 正则或固定一类 $\\mathbf{w}=0$ 消除。$K=2$ 且 $\\mathbf{w}_0 = \\mathbf{0}$ 时 Softmax 退化为 Sigmoid。$-\\log p_y$ 就是多分类负对数似然，即「交叉熵 = 负对数似然」。

### 2.6 可分数据与类别不平衡

若训练集线性可分，把 $\\mathbf{w}$ 沿分离方向放大 $t$ 倍（$t\\to\\infty$），每个样本的 $y_i\\eta_i \\to +\\infty$，似然趋近 1——最大似然估计不存在，权重会无限膨胀（Albert & Anderson, 1984 给出了 MLE 存在性的充要条件）。加入 L2 惩罚 $\\frac{\\alpha}{2}\\|\\mathbf{w}\\|^2$ 后目标变成严格凸，解有限且唯一。

类别不平衡时，默认阈值 0.5 往往不是业务最优：对正负类分别加权（如 sklearn 的 \`class_weight='balanced'\` 取 $c_k \\propto 1/n_k$）等价于改变不同错误的代价；也可以不改训练、只在预测时按代价曲线调整阈值。加权会改变输出概率的校准性——概率校准（Platt scaling、Isotonic）在第 8 章展开。

## 三、几何、统计与系统直觉：边界与失效分析

- **决策边界**：$p = 0.5 \\iff \\mathbf{w}^\\top\\mathbf{x} = 0$，即特征空间中的超平面；用多项式特征、分箱或特征交叉可拟合非线性边界，但模型仍是对参数线性的 GLM。
- **共线性与特征尺度**：Hessian $X^\\top W X$ 在特征相关或量纲悬殊时病态。梯度下降对尺度敏感，训练前须标准化；Newton / IRLS 对线性缩放不变，但同样受共线性影响，病态时需加 L2 或改用 \`lbfgs\`。
- **概率饱和**：$p_i$ 接近 0 或 1 时 $W_{ii} = p_i(1-p_i) \\to 0$，IRLS 加权矩阵接近奇异、步长不稳定；L2 正则或截断可缓解。
- **何时失效**：非线性边界缺失导致欠拟合；离群点在 logits 空间被线性放大，影响大于线性回归；严重不平衡下准确率无意义，应看 AUC、PR-AUC 与业务代价。
- **工程复杂度**：梯度下降每步 $O(nd)$；Newton 每步 $O(nd^2 + d^3)$；sklearn 默认 \`lbfgs\`（拟牛顿）在 $d$ 中等时又快又稳，大规模稀疏数据常用 SGD / \`saga\`。

## 四、从零手写 + 工程调库双代码演示

演示从零实现分段稳定的 \`sigmoid\`、带 logits 的 \`bce_with_logits\`、梯度下降与 Newton / IRLS，并打印极端输入 $\\eta = \\pm 1000$ 下稳定实现的结果（\`[0. 0.5 1.]\`，损失 \`0.0\`，无溢出警告）。再与 \`sklearn.linear_model.LogisticRegression(C=np.inf)\` 对照：Newton 法 8 步收敛（步长阈值 $10^{-10}$），系数最大差异约 $7\\times 10^{-11}$；3000 步梯度下降也收敛到同一点（损失 0.352821，与 Newton 解相差约 $2\\times 10^{-12}$）。演示依赖 scikit-learn，自动路由到本地 \`.venv-pytorch\` 后端。

## 五、分层随堂习题

本节对应 ex3（逻辑回归性质多选）、ex7（BCE 溢出排错）、ex9（梯度 / Hessian 与 \`logaddexp\` 填空）与 ex11（稳定 sigmoid 与 BCE 编码）。做 ex7、ex11 时请亲手构造 $|\\eta| = 1000$ 的输入，观察溢出与 NaN 如何发生。

## 六、延伸阅读与经典文献

- McCullagh & Nelder (1989), *Generalized Linear Models* (2nd ed.).
- Nelder & Wedderburn (1972), "Generalized Linear Models", *JRSS A* 135(3): 370–384.
- Albert & Anderson (1984), "On the Existence of Maximum Likelihood Estimates in Logistic Regression Models", *Biometrika* 71(1): 1–10.
- Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009), §4.4。
- Bishop, *PRML* (2006), §4.3。
- Murphy, *PML* (2012), Chapter 8。`,
      tips: [
        {
          kind: 'pitfall',
          text: '不要在 `sigmoid` 之后算 `log`：先算 $p=\\sigma(\\eta)$ 再写 $-y\\log p-(1-y)\\log(1-p)$，在 $|\\eta|$ 稍大时就会因 $p$ 下溢为 0 而得到 `inf`/`nan`。直接对 logits 使用 `np.logaddexp(0, eta) - y * eta`，梯度用 $p-y$，全程不取对数。',
        },
        {
          kind: 'interview',
          text: '面试高频：为什么逻辑回归是凸的？写出负对数似然 Hessian $X^T W X$（$W=\\operatorname{diag}(p_i(1-p_i))$），它是半正定矩阵的加权和；再补一句「线性可分时 MLE 不存在、权重会发散，需要 L2 正则化」即可。',
        },
      ],
      demos: [
        {
          title: '从零实现稳定 Sigmoid / BCE、梯度下降与 Newton-IRLS 对照 sklearn',
          lang: 'python',
          code: `import numpy as np
from sklearn.linear_model import LogisticRegression

rng = np.random.default_rng(7)
n = 200
X0 = rng.standard_normal((n, 2))
X = np.column_stack([np.ones(n), X0])          # 第 0 列为截距
w_true = np.array([-1.0, 2.5, -1.5])
p_true = 1.0 / (1.0 + np.exp(-X @ w_true))
y = (rng.random(n) < p_true).astype(float)

def sigmoid(z):
    """分段稳定实现：z >= 0 用 1/(1+e^-z)，z < 0 用 e^z/(1+e^z)，指数自变量永远 <= 0"""
    z = np.asarray(z, dtype=float)
    out = np.empty_like(z)
    pos = z >= 0
    out[pos] = 1.0 / (1.0 + np.exp(-z[pos]))
    ez = np.exp(z[~pos])
    out[~pos] = ez / (1.0 + ez)
    return out

def bce_with_logits(z, y):
    # -[y*log(sigma(z)) + (1-y)*log(1-sigma(z))] = log(1+e^z) - y*z
    return float(np.mean(np.logaddexp(0.0, z) - y * z))

def grad_hess(w, X, y):
    p = sigmoid(X @ w)
    g = X.T @ (p - y) / len(y)
    H = (X * (p * (1.0 - p))[:, None]).T @ X / len(y)
    return p, g, H

print("极端输入 sigmoid(-1000, 0, 1000) =", sigmoid(np.array([-1000.0, 0.0, 1000.0])))
print("稳定 BCE(z=1000, y=1) =", bce_with_logits(np.array([1000.0]), np.array([1.0])))

w_gd = np.zeros(3)                                  # 梯度下降
for _ in range(3000):
    _, g, _ = grad_hess(w_gd, X, y)
    w_gd -= 0.5 * g

w_newton = np.zeros(3)                              # Newton / IRLS
for it in range(1, 20):
    _, g, H = grad_hess(w_newton, X, y)
    step = np.linalg.solve(H + 1e-10 * np.eye(3), g)
    w_newton -= step
    if np.max(np.abs(step)) < 1e-10:
        break

w_sk = LogisticRegression(C=np.inf, fit_intercept=False, tol=1e-10, max_iter=1000).fit(X, y).coef_[0]
print("GD     w =", np.round(w_gd, 4), " loss =", f"{bce_with_logits(X @ w_gd, y):.6f}")
print("Newton w =", np.round(w_newton, 4), " loss =", f"{bce_with_logits(X @ w_newton, y):.6f}", " iters =", it)
print("sklearn w =", np.round(w_sk, 4))
print(f"max|Newton - sklearn| = {np.max(np.abs(w_newton - w_sk)):.2e}")
print(f"max|GD - Newton| = {np.max(np.abs(w_gd - w_newton)):.2e}")`,
        },
      ],
    },
  ],
  exercises: [
    /* ══════════════ 概念辨析（3 题） ══════════════ */
    {
      id: 'ml-algo-c1-ex1',
      type: 'single',
      difficulty: 2,
      relatedLessonId: 'ml-algo-l1-1',
      tags: ['正规方程', '多重共线性', '数值稳定性'],
      question: `为什么在最小二乘线性回归（OLS）中，当特征之间存在严重的多重共线性（例如某两个特征完全线性相关）时，通过正规方程求解权重会失败？`,
      options: [
        { value: 'A', text: `因为特征矩阵 $X$ 不再列满秩，导致方阵 $X^\\top X$ 不可逆（行列式为 0），无法直接求解 $(X^\\top X)^{-1}$` },
        { value: 'B', text: `因为梯度下降法无法计算任何含有共线性特征的梯度` },
        { value: 'C', text: `因为高斯-马尔可夫定理要求特征必须服从均匀分布` },
        { value: 'D', text: `因为多重共线性会导致训练集损失函数自动转变为非凸函数` },
      ],
      answer: 'A',
      hints: [
        `先回想正规方程的推导：对 $\\|X\\mathbf{w}-\\mathbf{y}\\|_2^2$ 求梯度并令其为零会得到什么方程？解出 $\\mathbf{w}$ 需要 $X^\\top X$ 满足什么条件？`,
        `完全共线意味着某一列可由其他列线性表示，$\\operatorname{rank}(X) < p$，于是方阵 $X^\\top X$ 的行列式为 0、不可逆。再排除其余选项：梯度是否仍可计算？平方损失关于 $\\mathbf{w}$ 是否仍是凸二次函数？`,
        `选 A。完全共线时 $X$ 不满列秩，$X^\\top X$ 奇异、$(X^\\top X)^{-1}$ 不存在，OLS 没有唯一解；但梯度 $X^\\top(X\\mathbf{w}-\\mathbf{y})$ 仍可计算、损失仍是凸二次函数，只是最优解不唯一（接近共线时条件数极大，数值求逆还会放大误差）。`,
      ],
      explanation: `正规方程闭式解 $\\hat{\\mathbf{w}} = (X^\\top X)^{-1}X^\\top\\mathbf{y}$ 的前提是 $X^\\top X$ 严格可逆。完全共线时 $\\operatorname{rank}(X) < p$，$X^\\top X$ 为奇异矩阵，OLS 没有唯一解（无穷多组权重给出相同残差）。即便只是「接近奇异」，条件数 $\\kappa(X^\\top X) = \\kappa(X)^2$ 极大，显式求逆也会放大舍入误差——这正是第 1.1 节改用 QR / SVD（\`np.linalg.lstsq\`）求解、第 1.2 节引入 Ridge 的原因。B 错：梯度仍可计算；C、D 无依据，平方损失对 $\\mathbf{w}$ 始终是凸二次函数。`,
    },
    {
      id: 'ml-algo-c1-ex2',
      type: 'judge',
      difficulty: 2,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['Lasso', '稀疏性', 'L1正则化'],
      question: `Lasso 回归（$L_1$ 正则化）之所以能把部分无关或冗余特征的权重精确压缩为严格 0（产生稀疏解），其几何本质是：$L_1$ 约束区域在坐标轴上具有尖锐的顶点（Vertex），损失函数的椭圆等高线膨胀时与顶点相切的概率很高。`,
      answer: true,
      hints: [
        `把带惩罚的目标函数想成约束形式：在什么形状的约束区域内最小化残差平方和？损失等高线又是什么形状？`,
        `在二维参数平面上画出 $L_1$ 单位球（菱形，四个顶点恰在坐标轴上）与 $L_2$ 单位球（圆），再想以 OLS 解为中心的椭圆等高线向外膨胀时最先碰到哪里。`,
        `判断为「正确」。$L_1$ 球的顶点位于坐标轴上，椭圆等高线最可能先接触某个顶点，使非轴向系数严格为 0；$L_2$ 球没有尖角，所以 Ridge 只收缩、不置零。`,
      ],
      explanation: `正确。把 Lasso 写成约束形式 $\\min\\|X\\mathbf{w}-\\mathbf{y}\\|_2^2$ s.t. $\\|\\mathbf{w}\\|_1 \\le t$：二维平面上 $L_1$ 球是尖角落在坐标轴上的菱形，二次损失等高线是以 OLS 解为中心的椭圆。椭圆向外膨胀首次接触菱形时，大概率先撞到某个顶点（如 $(t, 0)$），该点其余坐标严格为 0。$L_2$ 球是圆、没有尖角，切点几乎不会恰好落在坐标轴上，因此 Ridge 只能把系数压小而不能精确置零。`,
    },
    {
      id: 'ml-algo-c1-ex3',
      type: 'multiple',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-3',
      tags: ['逻辑回归', '凸优化', '极大似然'],
      question: `关于逻辑回归（Logistic Regression）的数理性质与工程特性，下列说法正确的有：`,
      options: [
        { value: 'A', text: `逻辑回归输出的概率在对数几率（log-odds）空间中与输入特征呈线性加权关系` },
        { value: 'B', text: `负对数似然关于权重 $\\mathbf{w}$ 的 Hessian 为 $X^\\top W X$（$W=\\operatorname{diag}(p_i(1-p_i))$），半正定，因此问题是凸优化，没有局部极小陷阱` },
        { value: 'C', text: `若训练数据严格线性可分，未加正则化的逻辑回归在优化中权重模长会不断增大、趋于发散` },
        { value: 'D', text: `逻辑回归只能处理线性可分问题，无论怎样添加多项式特征或特征交叉都无法形成非线性决策边界` },
      ],
      answer: ['A', 'B', 'C'],
      hints: [
        `逐项独立判断：A 看 logit 的定义；B 写出负对数似然的二阶导；C 想线性可分时把权重沿分离方向放大几倍会发生什么；D 区分「对参数线性」与「对特征线性」。`,
        `B 中 $\\nabla^2_{\\mathbf{w}}\\ell = -X^\\top W X$，$W$ 的对角元为 $p_i(1-p_i) > 0$；C 中令 $\\mathbf{w} \\to t\\mathbf{w}$ 观察 $y_i\\eta_i \\to +\\infty$；D 中特征可以先做非线性映射 $\\phi(\\mathbf{x})$。`,
        `选 A、B、C。D 错在把「对参数线性」误当成「决策边界必为直线」——加入多项式特征或特征交叉后，$\\mathbf{w}^\\top\\phi(\\mathbf{x}) = 0$ 在原始空间中可以是高度非线性的。`,
      ],
      explanation: `A 正确：模型定义就是 $\\log\\frac{p}{1-p} = \\mathbf{w}^\\top\\mathbf{x}$。B 正确：$p_i(1-p_i) > 0$ 使 $W \\succeq 0$，故 $X^\\top W X \\succeq 0$，负对数似然是凸函数（列满秩且 $p_i \\in (0,1)$ 时严格凸）。C 正确：可分时把 $\\mathbf{w}$ 沿分离方向放大 $t$ 倍可使每个 $y_i\\eta_i \\to +\\infty$，似然趋于 1 却取不到，MLE 不存在；加 $L_2$ 正则后解有限且唯一。D 错误：模型对参数是线性的，但输入可以先做多项式展开、分箱或特征交叉，决策边界在原始特征空间中可以是高度非线性的。`,
    },

    /* ══════════════ 推导 / 计算（4 题） ══════════════ */
    {
      id: 'ml-algo-c1-ex4',
      type: 'fill',
      difficulty: 2,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', '弹性网络', '正则化'],
      question: `岭回归（Ridge）的目标函数为 $\\frac{1}{2}\\|\\mathbf{y}-X\\mathbf{w}\\|_2^2 + \\frac{\\alpha}{2}\\|\\mathbf{w}\\|_2^2$（$\\alpha > 0$）。令梯度为零可得闭式解 $\\hat{\\mathbf{w}} = (X^\\top X + \\text{第 1 空})^{-1}X^\\top\\mathbf{y}$：第 1 空是在 $X^\\top X$ 上加入的对角正则化矩阵（用 $\\alpha$ 与单位矩阵 $I$ 表示）；同时结合 $L_1$ 稀疏特征筛选与 $L_2$ 稳定性的混合正则化模型被称为「第 2 空」网络（Elastic Net）。请依次填写这两个空。`,
      blanks: [
        [
          '\\alpha I', '\\alpha I_p', '\\alpha I_d', 'alpha I', 'alpha * I', 'alpha*I', 'αI', 'α I', 'lambda I', '\\lambda I',
          '/^\\\\?alpha\\s*\\*?\\s*I(?:_?[dp])?$/i',
        ],
        ['弹性', '弹性网络', 'ElasticNet', 'elastic net', 'Elastic Net'],
      ],
      hints: [
        `写出 Ridge 目标函数的梯度并令其为零，观察 $\\alpha\\mathbf{w}$ 这一项如何与 $X^\\top X$ 合并。`,
        `$\\alpha\\mathbf{w} = (\\alpha I)\\mathbf{w}$，所以闭式解里是 $X^\\top X$ 加上一个数量矩阵；第 2 空回忆「$L_1$ + $L_2$」组合模型的名称（Elastic Net 的中文叫法）。`,
        `第 1 空填 $\\alpha I$（或 $\\alpha I_p$），第 2 空填「弹性网络」（ElasticNet）。`,
      ],
      explanation: `第 1 空：$\\alpha I$。梯度 $\\nabla = X^\\top X\\mathbf{w} - X^\\top\\mathbf{y} + \\alpha\\mathbf{w}$ 令零得 $(X^\\top X + \\alpha I)\\mathbf{w} = X^\\top\\mathbf{y}$；由于 $X^\\top X \\succeq 0$，加 $\\alpha I$ 后所有特征值 $\\ge \\alpha > 0$，矩阵永远可逆。第 2 空：弹性网络（Elastic Net），目标为 $\\frac{1}{2n}\\|\\mathbf{y}-X\\mathbf{w}\\|_2^2 + \\alpha\\rho\\|\\mathbf{w}\\|_1 + \\frac{\\alpha(1-\\rho)}{2}\\|\\mathbf{w}\\|_2^2$，兼具 Lasso 的稀疏性与 Ridge 的稳定性（相关特征成组选入）。`,
    },
    {
      id: 'ml-algo-c1-ex5',
      type: 'open',
      difficulty: 4,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', '正规方程', '特征值'],
      question: `【严谨数理推导题】请系统完成普通最小二乘法（OLS）到岭回归（Ridge）的矩阵微积分推导：
1. 写出多元线性回归在特征矩阵 $X \\in \\mathbb{R}^{n \\times p}$ 下的平方损失函数 $\\mathcal{L}_{\\text{OLS}}(\\mathbf{w}) = \\frac{1}{2}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2$ 的矩阵展开式；
2. 运用矩阵求导法则推导一阶梯度 $\\nabla_{\\mathbf{w}} \\mathcal{L}$，并得到正规方程 $(X^\\top X)\\mathbf{w} = X^\\top \\mathbf{y}$；
3. 加入 $L_2$ 正则化项 $\\frac{\\alpha}{2}\\|\\mathbf{w}\\|_2^2$（$\\alpha > 0$），写出目标函数并求出岭回归闭式解；
4. 从矩阵特征值（谱）的角度，说明为什么加 $\\alpha I$ 能彻底解决 $X^\\top X$ 不可逆的问题。`,
      referenceAnswer: `**1. 矩阵展开**：$\\|\\mathbf{y}-X\\mathbf{w}\\|_2^2 = (\\mathbf{y}-X\\mathbf{w})^\\top(\\mathbf{y}-X\\mathbf{w}) = \\mathbf{y}^\\top\\mathbf{y} - 2\\mathbf{y}^\\top X\\mathbf{w} + \\mathbf{w}^\\top X^\\top X\\mathbf{w}$，故

$$\\mathcal{L}_{\\text{OLS}}(\\mathbf{w}) = \\frac{1}{2}\\mathbf{y}^\\top\\mathbf{y} - \\mathbf{y}^\\top X\\mathbf{w} + \\frac{1}{2}\\mathbf{w}^\\top X^\\top X\\mathbf{w}$$

**2. 求梯度**：由 $\\nabla_{\\mathbf{w}}(\\mathbf{a}^\\top\\mathbf{w}) = \\mathbf{a}$ 与 $\\nabla_{\\mathbf{w}}(\\mathbf{w}^\\top A\\mathbf{w}) = (A + A^\\top)\\mathbf{w}$（$A = X^\\top X$ 对称），得

$$\\nabla_{\\mathbf{w}}\\mathcal{L}_{\\text{OLS}} = X^\\top X\\mathbf{w} - X^\\top\\mathbf{y}$$

令其为零得正规方程 $X^\\top X\\mathbf{w} = X^\\top\\mathbf{y}$；当 $X$ 列满秩时 $\\hat{\\mathbf{w}}_{\\text{OLS}} = (X^\\top X)^{-1}X^\\top\\mathbf{y}$。

**3. 岭回归**：$J(\\mathbf{w}) = \\frac{1}{2}\\|\\mathbf{y}-X\\mathbf{w}\\|_2^2 + \\frac{\\alpha}{2}\\|\\mathbf{w}\\|_2^2$，梯度 $\\nabla J = X^\\top X\\mathbf{w} - X^\\top\\mathbf{y} + \\alpha\\mathbf{w} = (X^\\top X + \\alpha I)\\mathbf{w} - X^\\top\\mathbf{y}$。令其为零得

$$\\hat{\\mathbf{w}}_{\\text{Ridge}} = (X^\\top X + \\alpha I)^{-1}X^\\top\\mathbf{y}$$

**4. 谱分析**：$X^\\top X$ 对称半正定，可正交对角化 $X^\\top X = Q\\Lambda Q^\\top$，特征值 $\\lambda_i \\ge 0$。加入 $\\alpha I$ 后

$$X^\\top X + \\alpha I = Q(\\Lambda + \\alpha I)Q^\\top$$

特征值变为 $\\lambda_i + \\alpha \\ge \\alpha > 0$，全部严格为正，$\\det(X^\\top X + \\alpha I) = \\prod_i(\\lambda_i + \\alpha) > 0$，矩阵严格正定、必然可逆。即使存在 $\\lambda_i = 0$ 的共线方向也会被抬升到 $\\alpha$；从谱展开看，Ridge 还把每个方向按 $\\phi_i = \\lambda_i/(\\lambda_i+\\alpha)$ 收缩，小特征值方向被压得最狠，从而抑制方差。`,
      rubric: [
        { point: '写出平方损失的矩阵展开并应用矩阵求导法则推出正规方程', score: 25 },
        { point: '正确构造岭回归目标函数并推导出闭式解 (XᵀX + αI)⁻¹Xᵀy', score: 25 },
        { point: '指出 XᵀX 对称半正定、特征值 λᵢ ≥ 0，可正交对角化', score: 25 },
        { point: '证明加 αI 后特征值为 λᵢ + α ≥ α > 0，矩阵严格正定、必然可逆', score: 25 },
      ],
      keywords: ['正规方程', '半正定', '特征值', '可逆'],
      hints: [
        `按四步作答：先把平方范数展开成矩阵乘积，再对 $\\mathbf{w}$ 求导；第二步把 $\\alpha\\mathbf{w}$ 看成 $(\\alpha I)\\mathbf{w}$ 合并进 $X^\\top X$；最后用正交对角化论证可逆性。`,
        `关键恒等式：$\\|X\\mathbf{w}-\\mathbf{y}\\|^2 = \\mathbf{y}^\\top\\mathbf{y} - 2\\mathbf{y}^\\top X\\mathbf{w} + \\mathbf{w}^\\top X^\\top X\\mathbf{w}$，以及 $\\nabla_{\\mathbf{w}}(\\mathbf{w}^\\top A\\mathbf{w}) = 2A\\mathbf{w}$（$A$ 对称）。谱分析时写 $X^\\top X = Q\\Lambda Q^\\top$，观察 $Q(\\Lambda + \\alpha I)Q^\\top$ 的特征值。`,
        `核心结论：$\\hat{\\mathbf{w}}_{\\text{Ridge}} = (X^\\top X + \\alpha I)^{-1}X^\\top\\mathbf{y}$；$X^\\top X + \\alpha I = Q(\\Lambda+\\alpha I)Q^\\top$ 的特征值为 $\\lambda_i + \\alpha \\ge \\alpha > 0$，严格正定、永远可逆。`,
      ],
      explanation: `本题串联 1.1 与 1.2 两节的主线：矩阵求导得到正规方程，加 $\\alpha I$ 后由半正定变为严格正定；谱视角还揭示了 Ridge 对小特征值方向的强收缩效应。评分重点看第 4 步是否用「特征值下界 $\\ge \\alpha > 0$」来论证可逆，而不是仅凭「加了一个正数」。`,
    },
    {
      id: 'ml-algo-c1-ex8',
      type: 'single',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', '谱滤波', 'SVD'],
      question: `设特征矩阵 $X$ 的某个奇异值为 $d_j = 3$，岭回归的正则化参数 $\\alpha = 9$。在该奇异方向上，Ridge 解相对 OLS 解的收缩因子（滤波因子）$\\phi_j = \\frac{d_j^2}{d_j^2 + \\alpha}$ 等于多少？`,
      options: [
        { value: 'A', text: `$\\frac{1}{2}$（该方向被保留一半）` },
        { value: 'B', text: `$\\frac{1}{3}$` },
        { value: 'C', text: `$\\frac{1}{6}$` },
        { value: 'D', text: `$\\frac{2}{3}$` },
      ],
      answer: 'A',
      hints: [
        `先写出 Ridge 与 OLS 的 SVD 谱展开式，再看同一奇异方向上两者系数之比。`,
        `OLS 的系数为 $\\frac{1}{d_j}(\\mathbf{u}_j^\\top\\mathbf{y})$，Ridge 的系数为 $\\frac{d_j}{d_j^2+\\alpha}(\\mathbf{u}_j^\\top\\mathbf{y})$，相除得 $\\phi_j = \\frac{d_j^2}{d_j^2+\\alpha}$；代入 $d_j = 3$、$\\alpha = 9$。`,
        `选 A：$\\phi_j = \\frac{3^2}{3^2 + 9} = \\frac{9}{18} = \\frac{1}{2}$。`,
      ],
      explanation: `$\\phi_j = \\frac{d_j^2}{d_j^2+\\alpha} = \\frac{9}{9+9} = \\frac{1}{2}$。滤波因子 $\\phi_j \\in (0, 1)$ 越小说明该方向被压得越狠：$\\alpha = 0$ 时 $\\phi_j = 1$ 退化为 OLS；$d_j$ 很小（接近共线方向）时 $\\phi_j \\approx d_j^2/\\alpha \\to 0$，方差被大幅抑制。选 $\\frac{1}{3}$ 通常是把 $d_j$ 直接代入 $\\frac{d_j}{d_j+\\alpha}$ 的误算。`,
    },
    {
      id: 'ml-algo-c1-ex9',
      type: 'fill',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-3',
      tags: ['逻辑回归', 'Hessian', 'log-sum-exp'],
      question: `逻辑回归的负对数似然可写成 $\\sum_i\\left[\\log(1+e^{\\eta_i}) - y_i\\eta_i\\right]$。在 NumPy 中，$\\log(1+e^{\\eta})$ 应调用 \`np.____(0, eta)\` 以数值稳定地计算（第 1 空）；负对数似然的 Hessian 为 $X^\\top W X$，其中对角矩阵 $W = \\operatorname{diag}(w_1, \\dots, w_n)$ 的元素 $w_i$ 等于第 2 空（用 $p_i$ 表示，$p_i = \\sigma(\\eta_i)$）。请依次填写两个空。`,
      blanks: [
        ['logaddexp', 'np.logaddexp', 'numpy.logaddexp'],
        [
          'p_i(1-p_i)', 'p_i(1 - p_i)', 'p(1-p)', 'p(1 - p)', 'p_i*(1-p_i)', 'p_i * (1 - p_i)', 'p*(1-p)',
          '/^p(?:_i)?\\s*\\*?\\s*\\(\\s*1\\s*[-−]\\s*p(?:_i)?\\s*\\)$/i',
        ],
      ],
      hints: [
        `第 1 空回忆 1.3 节 2.4：哪个 NumPy 函数用 $\\max(0, \\eta) + \\log(1 + e^{-|\\eta|})$ 的恒等式计算 $\\log(1+e^\\eta)$？第 2 空对 $\\ell$ 求二阶导，看 $\\partial p_i/\\partial \\eta_i$ 等于什么。`,
        `$\\frac{d}{d\\eta}\\log(1+e^\\eta) = \\sigma(\\eta) = p$，再对 $\\eta$ 求一次导得 $p(1-p)$；于是 Hessian $= -X^\\top W X$，$W$ 的对角元为 $p_i(1-p_i)$。`,
        `第 1 空填 \`logaddexp\`（即 \`np.logaddexp(0, eta)\`），第 2 空填 $p_i(1-p_i)$。`,
      ],
      explanation: `第 1 空：\`np.logaddexp(0, eta)\` 计算 $\\log(e^0 + e^\\eta) = \\log(1+e^\\eta)$，内部按 $\\max(0,\\eta) + \\log(1+e^{-|\\eta|})$ 实现，指数自变量永远 $\\le 0$，不会溢出。第 2 空：$\\frac{\\partial p_i}{\\partial \\eta_i} = \\sigma(\\eta_i)(1-\\sigma(\\eta_i)) = p_i(1-p_i)$，故 $\\nabla^2_{\\mathbf{w}}\\ell = -X^\\top W X$，$W = \\operatorname{diag}(p_1(1-p_1), \\dots, p_n(1-p_n))$；因为 $p_i(1-p_i) > 0$，$W \\succeq 0$，Hessian 半负定，$\\ell$ 是凹函数。`,
    },

    /* ══════════════ 手写实现（4 题） ══════════════ */
    {
      id: 'ml-algo-c1-ex6',
      type: 'code',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', '闭式解', 'NumPy'],
      question: `【编程实战】实现带 L2 正则化的岭回归闭式解求解器。

编写函数 \`linear_regression_ridge_closed_form(X, y, alpha=1.0)\`：接收 2D 数组或列表 $X \\in \\mathbb{R}^{n \\times d}$（已包含必要的偏置常数列或经过标准化）和 1D 数组或列表 $y \\in \\mathbb{R}^n$，以及正则化参数 $\\alpha \\ge 0$。根据岭回归闭式解

$$\\hat{\\mathbf{w}} = (X^\\top X + \\alpha I_d)^{-1} X^\\top \\mathbf{y}$$

计算并返回权重向量（NumPy 浮点数组转成 Python 列表，每个元素用 \`round(float(w), 4)\` 保留 4 位小数）。starter 代码最后一行已给出调用示例（$X$ 为 4×2、$\\alpha = 0.1$），请保留。`,
      starterCode: `import numpy as np

def linear_regression_ridge_closed_form(X, y, alpha: float = 1.0) -> list:
    """利用正规方程闭式解计算带 L2 正则化的岭回归最优权重"""
    # 请在此实现（提示：np.eye 构造单位矩阵，np.linalg.solve 解线性方程组）
    ___

X_demo = [[1.0, 2.0], [2.0, 1.0], [3.0, 4.0], [4.0, 3.0]]
y_demo = [5.0, 4.0, 11.0, 10.0]
linear_regression_ridge_closed_form(X_demo, y_demo, alpha=0.1)
`,
      answer: `import numpy as np

def linear_regression_ridge_closed_form(X, y, alpha: float = 1.0) -> list:
    """利用正规方程闭式解计算带 L2 正则化的岭回归最优权重"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    d = X.shape[1]
    w = np.linalg.solve(X.T @ X + alpha * np.eye(d), X.T @ y)
    return [round(float(v), 4) for v in w]

X_demo = [[1.0, 2.0], [2.0, 1.0], [3.0, 4.0], [4.0, 3.0]]
y_demo = [5.0, 4.0, 11.0, 10.0]
linear_regression_ridge_closed_form(X_demo, y_demo, alpha=0.1)
`,
      expectedOutput: `[1.0212, 1.9736]`,
      tests: `X_t = [[1.0], [2.0], [3.0]]
y_t = [2.0, 4.0, 6.0]
res_t = linear_regression_ridge_closed_form(X_t, y_t, alpha=1.0)
assert res_t == [1.8667], f"alpha=1 闭式解错误: {res_t}"

X_t2 = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
y_t2 = [1.0, 2.0, 3.0]
res_t2 = linear_regression_ridge_closed_form(X_t2, y_t2, alpha=2.0)
assert res_t2 == [0.7333, 1.0667], f"alpha=2 闭式解错误: {res_t2}"

res_t3 = linear_regression_ridge_closed_form(X_t2, y_t2, alpha=0.0)
assert res_t3 == [1.0, 2.0], f"alpha=0 应退化为 OLS: {res_t3}"
`,
      allowedModules: ['numpy'],
      setupCode: '',
      hints: [
        `把公式 $\\hat{\\mathbf{w}} = (X^\\top X + \\alpha I_d)^{-1}X^\\top\\mathbf{y}$ 逐项翻译成 NumPy：矩阵乘法用 \`@\`，转置用 \`.T\`，单位矩阵用 \`np.eye(d)\`。`,
        `先 \`X = np.asarray(X, dtype=float)\`、\`y = np.asarray(y, dtype=float)\`，取 \`d = X.shape[1]\`；再构造 \`A = X.T @ X + alpha * np.eye(d)\` 与 \`b = X.T @ y\`；最后用 \`np.linalg.solve(A, b)\` 求解并逐个 \`round(float(v), 4)\`。`,
        `参考实现：\`X = np.asarray(X, float); y = np.asarray(y, float); d = X.shape[1]; w = np.linalg.solve(X.T @ X + alpha * np.eye(d), X.T @ y); return [round(float(v), 4) for v in w]\`。`,
      ],
      explanation: `用 \`np.asarray\` 统一输入为浮点数组，\`d = X.shape[1]\` 取特征数，\`np.eye(d)\` 构造 $I_d$；解线性方程组 $(X^\\top X + \\alpha I_d)\\mathbf{w} = X^\\top\\mathbf{y}$ 用 \`np.linalg.solve(A, b)\`，比显式求逆 \`np.linalg.inv(A) @ b\` 更快也更稳定。返回前逐个 \`round(float(v), 4)\`。注意 $\\alpha = 0$ 时退化为 OLS 正规方程。`,
    },
    {
      id: 'ml-algo-c1-ex10',
      type: 'code',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['Lasso', '坐标下降', '软阈值'],
      question: `【编程实战】用坐标下降实现 Lasso 回归，最小化

$$J(\\mathbf{w}) = \\frac{1}{2n}\\|\\mathbf{y} - X\\mathbf{w}\\|_2^2 + \\alpha\\|\\mathbf{w}\\|_1$$

（与 sklearn 相同的 $\\frac{1}{2n}$ 约定）。请补全两个函数：

1. \`soft_threshold(rho, alpha)\`：软阈值算子 $S_\\alpha(\\rho) = \\operatorname{sign}(\\rho)\\max(|\\rho| - \\alpha, 0)$，返回 Python 标量；
2. \`lasso_coordinate_descent(X, y, alpha=0.1, max_iter=500, tol=1e-8)\`：按坐标依次更新

$$w_j \\leftarrow \\frac{S_\\alpha\\left(\\mathbf{x}_j^\\top \\mathbf{r}^{(-j)} / n\\right)}{\\|\\mathbf{x}_j\\|_2^2 / n}$$

其中 $\\mathbf{r}^{(-j)} = \\mathbf{y} - \\sum_{k \\ne j}\\mathbf{x}_k w_k$ 为部分残差；当一轮内权重最大变化小于 \`tol\` 时提前停止，返回四舍五入到 4 位小数的权重列表。`,
      starterCode: `import numpy as np

def soft_threshold(rho, alpha):
    """软阈值算子 S_alpha(rho) = sign(rho) * max(|rho| - alpha, 0)"""
    # 请在此实现
    ___

def lasso_coordinate_descent(X, y, alpha=0.1, max_iter=500, tol=1e-8):
    """最小化 (1/(2n)) * ||y - Xw||^2 + alpha * ||w||_1，返回保留 4 位小数的权重列表"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    n, p = X.shape
    col_sq = np.sum(X ** 2, axis=0) / n     # 每个坐标的 ||x_j||^2 / n
    w = np.zeros(p)
    # 请在此实现坐标下降主循环
    # 提示：维护残差 r = y - X @ w；更新第 j 个坐标时
    #   rho = X[:, j] @ r / n + col_sq[j] * w[j]
    #   w_new = soft_threshold(rho, alpha) / col_sq[j]
    #   再用 r -= X[:, j] * (w_new - w[j]) 增量更新残差
    ___
    return [round(float(v), 4) for v in w]

X_demo = [[1.0, 1.0], [1.0, -1.0], [1.0, 1.0], [1.0, -1.0]]
y_demo = [3.0, 1.0, 5.0, -1.0]
print(lasso_coordinate_descent(X_demo, y_demo, alpha=1.0))
`,
      answer: `import numpy as np

def soft_threshold(rho, alpha):
    """软阈值算子 S_alpha(rho) = sign(rho) * max(|rho| - alpha, 0)"""
    return float(np.sign(rho) * max(abs(rho) - alpha, 0.0))

def lasso_coordinate_descent(X, y, alpha=0.1, max_iter=500, tol=1e-8):
    """最小化 (1/(2n)) * ||y - Xw||^2 + alpha * ||w||_1，返回保留 4 位小数的权重列表"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    n, p = X.shape
    col_sq = np.sum(X ** 2, axis=0) / n
    w = np.zeros(p)
    r = y - X @ w
    for _ in range(max_iter):
        w_old = w.copy()
        for j in range(p):
            rho = X[:, j] @ r / n + col_sq[j] * w[j]
            w_new = soft_threshold(rho, alpha) / col_sq[j]
            r -= X[:, j] * (w_new - w[j])
            w[j] = w_new
        if np.max(np.abs(w - w_old)) < tol:
            break
    return [round(float(v), 4) for v in w]

X_demo = [[1.0, 1.0], [1.0, -1.0], [1.0, 1.0], [1.0, -1.0]]
y_demo = [3.0, 1.0, 5.0, -1.0]
print(lasso_coordinate_descent(X_demo, y_demo, alpha=1.0))
`,
      expectedOutput: `[1.0, 1.0]`,
      tests: `r1 = lasso_coordinate_descent([[1.0], [2.0], [3.0], [4.0]], [1.0, 2.0, 3.0, 4.0], alpha=0.5)
assert r1 == [0.9333], f"单特征软阈值结果错误: {r1}"

X_o = [[1.0, 1.0], [1.0, -1.0], [1.0, 1.0], [1.0, -1.0]]
y_o = [3.0, 1.0, 5.0, -1.0]
r2 = lasso_coordinate_descent(X_o, y_o, alpha=1.0)
assert r2 == [1.0, 1.0], f"正交特征 alpha=1 应得 [1.0, 1.0]: {r2}"

r3 = lasso_coordinate_descent(X_o, y_o, alpha=3.0)
assert r3 == [0.0, 0.0], f"alpha 足够大时所有系数应被压成 0: {r3}"

X_g = [[1.0, 0.9, 0.2], [2.0, 1.8, 0.5], [3.0, 3.1, -0.3], [4.0, 3.9, 0.1], [5.0, 4.8, -0.2], [6.0, 6.1, 0.4]]
y_g = [1.0, 2.2, 2.9, 4.4, 4.9, 6.3]
r4 = lasso_coordinate_descent(X_g, y_g, alpha=0.1)
assert r4 == [1.0264, 0.0, 0.0], f"相关特征组上 Lasso 只保留一个: {r4}"

s = soft_threshold(-2.5, 1.0)
assert abs(s - (-1.5)) < 1e-12, f"soft_threshold(-2.5, 1.0) 应为 -1.5: {s}"
assert soft_threshold(0.3, 1.0) == 0.0, "|rho| <= alpha 时应返回 0"
`,
      allowedModules: ['numpy'],
      setupCode: '',
      hints: [
        `软阈值就是「先向零收缩 $\\alpha$，再截断到 0」；坐标下降每轮固定其余坐标，只解单变量 Lasso 子问题，答案正是软阈值除以 $\\|\\mathbf{x}_j\\|^2/n$。`,
        `维护残差 \`r = y - X @ w\`：对第 $j$ 个坐标，\`rho = X[:, j] @ r / n + col_sq[j] * w[j]\`（把当前 $w_j$ 的贡献加回残差），\`w_new = soft_threshold(rho, alpha) / col_sq[j]\`，再增量更新 \`r -= X[:, j] * (w_new - w[j])\`；一轮内 \`max|w - w_old| < tol\` 即停。`,
        `\`soft_threshold\` 返回 \`np.sign(rho) * max(abs(rho) - alpha, 0.0)\`；主循环如上，\`col_sq = np.sum(X ** 2, axis=0) / n\`，最后 \`[round(float(v), 4) for v in w]\`。`,
      ],
      explanation: `单坐标子问题 $\\frac{1}{2n}\\|r^{(-j)} - x_j w_j\\|^2 + \\alpha|w_j|$ 的解就是软阈值 $S_\\alpha(x_j^\\top r^{(-j)}/n)/(\\|x_j\\|^2/n)$。实现时维护完整残差 \`r\`，用 \`rho = X[:, j] @ r / n + col_sq[j] * w[j]\` 把旧 $w_j$ 的贡献加回得到部分残差内积，避免每次重算 $\\mathbf{r}^{(-j)}$，每轮代价 $O(np)$。目标函数是凸的，坐标下降收敛到全局最优；相关特征组中 Lasso 只随机保留一个，正是第 1.2 节强调的现象。`,
    },
    {
      id: 'ml-algo-c1-ex11',
      type: 'code',
      difficulty: 4,
      relatedLessonId: 'ml-algo-l1-3',
      tags: ['Sigmoid', '交叉熵', '数值稳定'],
      question: `【编程实战】实现数值稳定的 Sigmoid 与带 logits 的二元交叉熵，要求对任意大小的输入都不出现溢出、下溢警告或 \`nan\`：

1. \`stable_sigmoid(z)\`：对数组 \`z\` 逐元素计算 $\\sigma(z) = 1/(1+e^{-z})$。用分段恒等式：$z \\ge 0$ 时 $1/(1+e^{-z})$，$z < 0$ 时 $e^{z}/(1+e^{z})$，保证 \`np.exp\` 的自变量永远 $\\le 0$；返回与输入同形状的浮点数组。
2. \`bce_with_logits(z, y)\`：返回标量

$$\\frac{1}{n}\\sum_{i=1}^{n}\\left[\\log(1+e^{z_i}) - y_i z_i\\right]$$

其中 $\\log(1+e^{z})$ 用 \`np.logaddexp(0.0, z)\` 计算，全程不要先算 $p$ 再取 \`np.log(p)\`。`,
      starterCode: `import numpy as np

def stable_sigmoid(z):
    """分段稳定实现 Sigmoid：z >= 0 用 1/(1+e^-z)，z < 0 用 e^z/(1+e^z)"""
    z = np.asarray(z, dtype=float)
    # 请在此实现
    ___

def bce_with_logits(z, y):
    """带 logits 的二元交叉熵：mean(log(1+e^z) - y*z)，全程不取 log(0)"""
    z = np.asarray(z, dtype=float)
    y = np.asarray(y, dtype=float)
    # 请在此实现
    ___

print(stable_sigmoid(np.array([-1000.0, 0.0, 1000.0])))
print(bce_with_logits(np.array([1000.0]), np.array([1.0])))
`,
      answer: `import numpy as np

def stable_sigmoid(z):
    """分段稳定实现 Sigmoid：z >= 0 用 1/(1+e^-z)，z < 0 用 e^z/(1+e^z)"""
    z = np.asarray(z, dtype=float)
    out = np.empty_like(z)
    pos = z >= 0
    out[pos] = 1.0 / (1.0 + np.exp(-z[pos]))
    ez = np.exp(z[~pos])
    out[~pos] = ez / (1.0 + ez)
    return out

def bce_with_logits(z, y):
    """带 logits 的二元交叉熵：mean(log(1+e^z) - y*z)，全程不取 log(0)"""
    z = np.asarray(z, dtype=float)
    y = np.asarray(y, dtype=float)
    return float(np.mean(np.logaddexp(0.0, z) - y * z))

print(stable_sigmoid(np.array([-1000.0, 0.0, 1000.0])))
print(bce_with_logits(np.array([1000.0]), np.array([1.0])))
`,
      expectedOutput: `[0.  0.5 1. ]
0.0`,
      tests: `import numpy as np

sig_ext = stable_sigmoid(np.array([-1000.0, 0.0, 1000.0]))
assert np.allclose(sig_ext, [0.0, 0.5, 1.0]), f"极端输入下 sigmoid 错误: {sig_ext}"
assert np.isfinite(stable_sigmoid(np.array([-800.0, 800.0]))).all(), "±800 处出现 inf/nan"

sig_ref = 1.0 / (1.0 + np.exp(-np.array([-2.0, 2.0])))
assert np.allclose(stable_sigmoid(np.array([-2.0, 2.0])), sig_ref), "常规输入下与定义不一致"

assert abs(bce_with_logits(np.array([1000.0]), np.array([1.0])) - 0.0) < 1e-9, "z=1000, y=1 时 BCE 应为 0"
assert abs(bce_with_logits(np.array([-1000.0]), np.array([0.0])) - 0.0) < 1e-9, "z=-1000, y=0 时 BCE 应为 0"
bce_mid = bce_with_logits(np.array([0.0, 1.0]), np.array([1.0, 0.0]))
assert abs(bce_mid - 1.0032044) < 1e-6, f"z=[0,1], y=[1,0] 时 BCE 应为 1.0032044: {bce_mid}"
`,
      allowedModules: ['numpy'],
      setupCode: '',
      hints: [
        `两个函数的关键都是「只对非正数做 exp」：Sigmoid 按 $z$ 的正负分段；BCE 用 \`np.logaddexp(0, z)\` 直接算 $\\log(1+e^z)$，不经过 $p$ 再取对数。`,
        `\`stable_sigmoid\`：先 \`out = np.empty_like(z)\`、\`pos = z >= 0\`；\`out[pos] = 1/(1 + np.exp(-z[pos]))\`，\`ez = np.exp(z[~pos])\`，\`out[~pos] = ez/(1 + ez)\`。\`bce_with_logits\`：\`float(np.mean(np.logaddexp(0.0, z) - y * z))\`。`,
        `分段 sigmoid 与 \`np.logaddexp(0.0, z) - y * z\` 即参考答案；测试覆盖 ±1000 极端输入、常规输入一致性，以及 $z=1000, y=1$ 与 $z=-1000, y=0$ 时损失恰为 0。`,
      ],
      explanation: `直接计算 $1/(1+e^{-z})$ 在 $z = -1000$ 时 \`np.exp(1000)\` 溢出为 \`inf\`；先算 $p$ 再取 \`np.log(p)\` 在 $z = -1000$ 时 $p = 0$、\`np.log(0) = -inf\`。分段恒等式让 \`np.exp\` 的自变量永远 $\\le 0$；BCE 使用 $-\\left[y\\log\\sigma(z) + (1-y)\\log(1-\\sigma(z))\\right] = \\log(1+e^z) - yz = \\operatorname{logaddexp}(0, z) - yz$，避开了 Sigmoid 饱和区与 $\\log 0$，这也是深度学习框架 \`BCEWithLogitsLoss\` 的标准做法。`,
    },
    {
      id: 'ml-algo-c1-ex12',
      type: 'code',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', 'SVD', '谱分解'],
      question: `【编程实战】不显式构造 $X^\\top X$，直接用 SVD 求岭回归的解：

编写函数 \`ridge_svd(X, y, alpha=1.0)\`，返回 \`[round(float(v), 4) for v in w]\`（权重列表）。设 \`U, s, Vt = np.linalg.svd(X, full_matrices=False)\`，利用谱展开

$$\\hat{\\mathbf{w}} = V\\Sigma(\\Sigma^2 + \\alpha I)^{-1}U^\\top\\mathbf{y} = \\sum_j \\frac{d_j}{d_j^2 + \\alpha}(\\mathbf{u}_j^\\top\\mathbf{y})\\,\\mathbf{v}_j$$

实现要点：对 \`s\` 逐元素计算 \`s / (s ** 2 + alpha)\` 再与 \`U.T @ y\` 相乘，最后用 \`Vt.T\` 变换回去。当 $\\alpha = 0$ 时，它应给出最小范数最小二乘解（与 \`np.linalg.pinv(X) @ y\` 一致）。`,
      starterCode: `import numpy as np

def ridge_svd(X, y, alpha: float = 1.0) -> list:
    """用 SVD 谱滤波公式计算岭回归解，返回保留 4 位小数的权重列表"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    U, s, Vt = np.linalg.svd(X, full_matrices=False)
    # 请在此实现：w = V @ diag(s / (s**2 + alpha)) @ U.T @ y
    ___
    return [round(float(v), 4) for v in w]

X_demo = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
y_demo = [1.0, 2.0, 3.0]
print(ridge_svd(X_demo, y_demo, alpha=2.0))
`,
      answer: `import numpy as np

def ridge_svd(X, y, alpha: float = 1.0) -> list:
    """用 SVD 谱滤波公式计算岭回归解，返回保留 4 位小数的权重列表"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    U, s, Vt = np.linalg.svd(X, full_matrices=False)
    w = Vt.T @ ((s / (s ** 2 + alpha)) * (U.T @ y))
    return [round(float(v), 4) for v in w]

X_demo = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
y_demo = [1.0, 2.0, 3.0]
print(ridge_svd(X_demo, y_demo, alpha=2.0))
`,
      expectedOutput: `[0.7333, 1.0667]`,
      tests: `import numpy as np

X_t = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
y_t = [1.0, 2.0, 3.0]
w_t = ridge_svd(X_t, y_t, alpha=2.0)
w_ref = np.linalg.solve(np.array(X_t).T @ np.array(X_t) + 2.0 * np.eye(2), np.array(X_t).T @ np.array(y_t))
assert np.allclose(w_t, w_ref, atol=1e-4), f"alpha=2 时应与正规方程解 {np.round(w_ref, 4)} 一致: {w_t}"

w_diag = ridge_svd([[2.0, 0.0], [0.0, 1.0]], [4.0, 1.0], alpha=2.0)
assert w_diag == [1.3333, 0.3333], f"对角阵应逐坐标收缩 d^2/(d^2+alpha): {w_diag}"

X_w = [[1.0, 0.0, 1.0], [0.0, 1.0, 1.0]]
y_w = [2.0, 3.0]
w_pinv = np.linalg.pinv(np.array(X_w)) @ np.array(y_w)
w_zero = ridge_svd(X_w, y_w, alpha=0.0)
assert np.allclose(w_zero, w_pinv, atol=1e-4), f"alpha=0 时应给出最小范数最小二乘解 {np.round(w_pinv, 4)}: {w_zero}"
`,
      allowedModules: ['numpy'],
      setupCode: '',
      hints: [
        `回忆 2.2 节的谱展开公式：Ridge 解 = 对每个奇异方向乘滤波因子 $d_j/(d_j^2+\\alpha)$。SVD 已把 $X$ 拆成 $U\\Sigma V^\\top$，剩下只是三次矩阵乘法。`,
        `\`U, s, Vt = np.linalg.svd(X, full_matrices=False)\` 后，先算 \`coef = (s / (s ** 2 + alpha)) * (U.T @ y)\`，再 \`w = Vt.T @ coef\`。`,
        `参考实现：\`U, s, Vt = np.linalg.svd(X, full_matrices=False); w = Vt.T @ ((s / (s ** 2 + alpha)) * (U.T @ y))\`，最后逐个 \`round(float(v), 4)\`。`,
      ],
      explanation: `$X = U\\Sigma V^\\top$ 时 $X^\\top X + \\alpha I = V(\\Sigma^2 + \\alpha I)V^\\top$，故 $(X^\\top X + \\alpha I)^{-1}X^\\top = V(\\Sigma^2+\\alpha I)^{-1}\\Sigma U^\\top$。\`full_matrices=False\` 得到「薄 SVD」，宽矩阵（$n < d$）时也能正确处理：零奇异值方向被滤除，因此 $\\alpha = 0$ 时结果就是最小范数最小二乘解（与 \`pinv\` 一致）。全程不构造 $X^\\top X$，避免了条件数平方放大（$\\kappa(X^\\top X) = \\kappa(X)^2$），这也是 \`np.linalg.lstsq\` 与 sklearn \`Ridge(solver='svd')\` 的底层思路。`,
    },

    /* ══════════════ 排错 / 调优（2 题） ══════════════ */
    {
      id: 'ml-algo-c1-ex7',
      type: 'single',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-3',
      tags: ['数值稳定', '交叉熵', 'log-sum-exp'],
      question: `下面这段「按定义」实现的二元交叉熵在 $z = 1000$、$y = 1$ 时返回 \`nan\`，在 $z = -1000$、$y = 1$ 时返回 \`inf\`：

\`\`\`python
def bce_naive(z, y):
    p = 1.0 / (1.0 + np.exp(-z))
    return -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))
\`\`\`

下列哪种修改能同时消除两端的问题，且数学上与定义完全等价？`,
      options: [
        { value: 'A', text: `直接对 logits 计算 \`np.mean(np.logaddexp(0.0, z) - y * z)\`` },
        { value: 'B', text: `把 \`np.mean\` 改成 \`np.sum\`，因为 \`nan\` 是均值归一化造成的` },
        { value: 'C', text: `把两项相加的顺序改为 \`(1 - y) * np.log(1 - p) + y * np.log(p)\`，改变加法顺序即可避免溢出` },
        { value: 'D', text: `在 \`np.log(p)\` 外层再套一层 \`np.log1p\`，即改为 \`np.log1p(np.log(p))\`` },
      ],
      answer: 'A',
      hints: [
        `分别追踪 $z = 1000$ 与 $z = -1000$ 时 \`np.exp(-z)\`、\`p\`、\`np.log(p)\`、\`np.log(1 - p)\` 的取值，找出哪一步产生 \`inf\` 与 \`0 * inf\`。`,
        `关键恒等式：$-[y\\log\\sigma(z) + (1-y)\\log(1-\\sigma(z))] = \\log(1+e^z) - yz$；NumPy 中稳定计算 $\\log(1+e^z)$ 的函数是 \`np.logaddexp(0, z)\`（内部用 $\\max(0,z)+\\log(1+e^{-|z|})$）。`,
        `选 A。\`np.mean(np.logaddexp(0.0, z) - y * z)\` 全程不出现 \`log(0)\` 与 \`exp(大正数)\`；B、C 不改变溢出，D 既改变数学含义，又无法挽救 \`log(p) = -inf\`。`,
      ],
      explanation: `$z = 1000$ 时 \`np.exp(-1000)\` 下溢为 0，$p = 1.0$，$1 - p = 0$，\`np.log(0) = -inf\`，再乘 $(1-y) = 0$ 得到 \`0 * (-inf) = nan\`；$z = -1000$ 时 \`np.exp(1000)\` 溢出为 \`inf\`，$p = 0$，\`np.log(p) = -inf\`，结果为 \`inf\`。利用恒等式 $-\\left[y\\log\\sigma(z) + (1-y)\\log(1-\\sigma(z))\\right] = \\log(1+e^z) - yz = \\operatorname{logaddexp}(0, z) - yz$，全程不经过 \`log(0)\` 或 \`exp(大正数)\`：\`np.logaddexp(0, z)\` 按 $\\max(0,z) + \\log(1 + e^{-|z|})$ 计算，指数自变量永远 $\\le 0$。B 无济于事（\`nan\` 与求和无关）；C 的加法顺序不改变数值溢出；D 改变了数学含义且 \`log(p)\` 已经是 \`-inf\`。这正是 \`BCEWithLogitsLoss\` 的标准做法。`,
    },
    {
      id: 'ml-algo-c1-ex13',
      type: 'code',
      difficulty: 3,
      relatedLessonId: 'ml-algo-l1-2',
      tags: ['岭回归', '特征标准化', '代码排错'],
      question: `【排错题】下面的 \`fit_ridge_standardized\` 想在标准化特征后做岭回归，并把系数换算回原始特征尺度、返回 \`[截距, w_1, ..., w_d]\`（均 \`round(..., 4)\`），但其中至少有三处 Bug。请找出并修复所有 Bug：

- 约定：特征标准化 $Z_j = (X_j - \\mu_j)/\\sigma_j$，其中 $\\sigma_j$ 为总体标准差（\`np.std(..., axis=0)\`，即 \`ddof=0\`）；
- 在中心化后的 $y - \\bar{y}$ 上拟合**不惩罚截距**的岭回归，得到标准化空间的系数 $w^{(z)}$；
- 换算回原始尺度：$w_j = w^{(z)}_j / \\sigma_j$，截距 $w_0 = \\bar{y} - \\sum_j w_j \\mu_j$。

\`\`\`python
def fit_ridge_standardized(X, y, alpha=1.0):
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    n, d = X.shape
    Z = X
    y_mean = y.mean()
    w = np.linalg.inv(Z.T @ Z + alpha) @ Z.T @ (y - y_mean)
    return [round(float(v), 4) for v in w]
\`\`\`

修复后，\`fit_ridge_standardized([[1.0], [2.0], [3.0]], [2.0, 4.0, 6.0], alpha=1.0)\` 应返回 \`[1.0, 1.5]\`。`,
      starterCode: `import numpy as np

def fit_ridge_standardized(X, y, alpha=1.0):
    """标准化特征后做岭回归，返回原始特征尺度下的 [截距, w_1, ..., w_d]（保留 4 位小数）"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    n, d = X.shape
    Z = X
    y_mean = y.mean()
    w = np.linalg.inv(Z.T @ Z + alpha) @ Z.T @ (y - y_mean)
    return [round(float(v), 4) for v in w]

X_demo = [[1.0], [2.0], [3.0]]
y_demo = [2.0, 4.0, 6.0]
print(fit_ridge_standardized(X_demo, y_demo, alpha=1.0))
`,
      answer: `import numpy as np

def fit_ridge_standardized(X, y, alpha=1.0):
    """标准化特征后做岭回归，返回原始特征尺度下的 [截距, w_1, ..., w_d]（保留 4 位小数）"""
    X = np.asarray(X, dtype=float)
    y = np.asarray(y, dtype=float)
    n, d = X.shape
    x_mean = X.mean(axis=0)
    x_std = X.std(axis=0)
    Z = (X - x_mean) / x_std
    y_mean = y.mean()
    w = np.linalg.solve(Z.T @ Z + alpha * np.eye(d), Z.T @ (y - y_mean))
    beta = w / x_std
    w0 = y_mean - x_mean @ beta
    return [round(float(w0), 4)] + [round(float(v), 4) for v in beta]

X_demo = [[1.0], [2.0], [3.0]]
y_demo = [2.0, 4.0, 6.0]
print(fit_ridge_standardized(X_demo, y_demo, alpha=1.0))
`,
      expectedOutput: `[1.0, 1.5]`,
      tests: `r1 = fit_ridge_standardized([[1.0], [2.0], [3.0]], [2.0, 4.0, 6.0], alpha=1.0)
assert r1 == [1.0, 1.5], f"一维数据修复后应返回 [1.0, 1.5]，得到 {r1}"

X2 = [[1.0, 2.0], [2.0, 1.0], [3.0, 4.0], [4.0, 3.0], [5.0, 5.0], [6.0, 7.0]]
y2 = [5.0, 4.0, 11.0, 10.0, 13.0, 17.0]
r2 = fit_ridge_standardized(X2, y2, alpha=0.5)
assert r2 == [1.5926, 0.9724, 1.3647], f"二维数据修复后应返回 [1.5926, 0.9724, 1.3647]，得到 {r2}"

r3 = fit_ridge_standardized([[1.0], [2.0], [3.0]], [2.0, 4.0, 6.0], alpha=0.0)
assert r3 == [0.0, 2.0], f"alpha=0 时应退化为标准化 OLS（[0.0, 2.0]），得到 {r3}"

r4 = fit_ridge_standardized([[1000.0], [2000.0], [3000.0]], [2.0, 4.0, 6.0], alpha=1.0)
assert r4 == [1.0, 0.0015], f"特征放大 1000 倍后系数应同比例缩小: {r4}"
`,
      allowedModules: ['numpy'],
      setupCode: '',
      hints: [
        `逐行审查：惩罚项对所有系数一视同仁，而系数大小取决于量纲——特征标准化了吗？\`Z.T @ Z + alpha\` 里的 \`alpha\` 加到了哪里？返回的系数是哪个尺度上的、截距算了吗？`,
        `修复三步：① \`x_mean = X.mean(axis=0)\`、\`x_std = X.std(axis=0)\`、\`Z = (X - x_mean) / x_std\`；② 把 \`+ alpha\` 改为 \`+ alpha * np.eye(d)\` 加到对角线上；③ \`beta = w / x_std\`、\`w0 = y_mean - x_mean @ beta\`，返回 \`[round(w0, 4)] + [round(v, 4) for v in beta]\`。`,
        `参考答案：标准化得到 \`Z\`，解 \`np.linalg.solve(Z.T @ Z + alpha * np.eye(d), Z.T @ (y - y_mean))\` 得 \`w\`，再 \`beta = w / x_std\`、\`w0 = y_mean - x_mean @ beta\`，返回 \`[round(float(w0), 4)] + [round(float(v), 4) for v in beta]\`。`,
      ],
      explanation: `三处 Bug：① \`Z = X\` 没有标准化——特征量纲悬殊时惩罚几乎只作用在大尺度特征上；② \`Z.T @ Z + alpha\` 把标量 \`alpha\` 广播加到矩阵的**每个元素**上，正确做法是只加在对角线上 \`alpha * np.eye(d)\`；③ 返回的是标准化空间的系数且缺少截距——需 \`beta = w / x_std\` 换算回原始尺度，并令 \`w0 = y_mean - x_mean @ beta\`。另外把 \`np.linalg.inv(...) @ b\` 换成 \`np.linalg.solve(A, b)\` 数值上更稳。`,
    },
  ],
};
