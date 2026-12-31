# 数据可视化与图表叙事（`/course/viz`）知识地图

> 状态：已完成并发布（2026-12-31）。最终规模：**6 章 · 19 节 · 134 题 · 6 个小项目 + 1 个结课项目（18 小时）**，含 12 张 `<VizSvg>`、3 个交互演示、17 个 Mermaid 图解与 20 条新增术语（全站术语表 151 → 171）；已在本地 `matplotlib 3.11.2` 与浏览器 Pyodide `matplotlib 3.8.4` 双端实跑通过（Demos `38/38`、判题 `38/38`、零误过）。  
> 运行基线：双端实测验证——浏览器 Pyodide **Python `3.13.2` + `matplotlib 3.8.4` + `pandas 2.3.3` + `numpy 2.2.5`**（未内置 Seaborn 与中文字体）；本地 `.venv-pytorch` **Python `3.11.15` + `matplotlib 3.11.2` + `pandas 3.0.6` + `numpy 2.4.6`**。所有可运行演示与判题统一使用纯 `matplotlib` + `numpy` + `pandas`、英文/ASCII 图表标签防乱码，且 `boxplot` 统一使用 `ax.set_xticks` + `ax.set_xticklabels` 规避 `3.8.4` 与 `3.11.2` 参数差异。

## 1. 课程定位与验证策略

- **路线**：数据分析第 4 门（`Excel → SQL → Pandas → 可视化 → 概率统计 → 分析方法`），`role: 'core'`
- **先修课程**：`python`、`pandas`
- **预计规模**：18 小时（**6 章 · 19 节 · 6 个可自动判分的 Matplotlib 章节小项目 + 1 个 4 面板仪表盘结课项目**）
- **实测验证机制**：每节所有 `lang: "python"` `demos` 均通过真实 Python（Matplotlib Agg 后端）执行并嵌入真实输出；全部 `code` 习题、6 个 `miniProject` 与 1 个 `capstoneProject` 均通过真实 `Figure`/`Axes` 几何、数据、标签与框线断言，在本地 **matplotlib `3.11.2`** 与浏览器 Pyodide **matplotlib `3.8.4`** 双端实跑验证（参考答案通过、初始模板与空代码失败）。

## 2. 权威来源与许可核对

| 编号 | 来源 | 核对地址 | 许可说明 | 使用方式 |
| --- | --- | --- | --- | --- |
| S1 | Matplotlib 官方文档与教程 | https://matplotlib.org/stable/users/index.html | **PSF-compatible / Apache-2.0 兼容许可** | 核对面向对象 `Figure`/`Axes` API、Layout、Colormaps 与 3.8/3.11 差异，用自己的话编写 |
| S2 | Claus O. Wilke《Fundamentals of Data Visualization》在线开放版 | https://clauswilke.com/dataviz/ | **CC BY-NC-ND 4.0**（作者开放免费阅读） | 对照视觉编码、分布对比、色彩科学、数据墨水比与反误导原则，不照抄原文，仅作延伸外链 |
| S3 | Seaborn 官方文档与统计图形教程 | https://seaborn.pydata.org/tutorial.html | **BSD 3-Clause License** | 对照长表（Tidy Data）视觉映射与小倍数分面（Facet）思想，不照抄原文，仅作延伸外链 |

> 外部链接仅作延伸阅读，移除所有外链后课程依然 100% 完整独立。

## 3. 完整章节与知识点地图（6 章 · 19 节 · 6 小项目 + 1 结课项目）

| 章节 / 小项目 | 节 ID | 小节标题 | 核心知识点 | 级别 | 先修 | 关键图解 / 交互 | 来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **第 1 章 `viz-1`**：可视化设计原则与 Matplotlib 面向对象架构（`viz-proj-1`） | `viz-l-1-1` | 为什么要画图？视觉通道排序与图表选型直觉 | 探索性 vs 解释性图表、视觉编码精度阶梯（位置>长度>角度>面积>色相）、按任务选图 | 核心 | `pandas` | `<ChartTypeDemo />` + `<VizSvg name="visual-channels-rank" />` | S2 |
| | `viz-l-1-2` | Matplotlib 面向对象架构：`Figure` 与 `Axes` | `fig, ax = plt.subplots()`、`Figure`/`Axes`/`Axis`/`Artist` 四层解剖、OO vs `pyplot` 状态机 | 核心 | `viz-l-1-1` | `<VizSvg name="mpl-anatomy" />` | S1 |
| | `viz-l-1-3` | 中文字体配置、画布尺寸与高清导出 | `figsize`/`dpi`、`constrained_layout`、PNG/SVG 导出、`plt.close(fig)` 防泄漏、本地中文字体设置 | 核心 | `viz-l-1-2` | Mermaid（数据到高清出图流水线） | S1 |
| **第 2 章 `viz-2`**：比较与趋势：柱状图、折线图与构成图（`viz-proj-2`） | `viz-l-2-1` | 类别比较：排序柱状图、水平条形图与分组/堆叠柱 | 降序排序原则、长标签转 `barh`、柱状图基线必须从 0 开始、分组与堆叠柱偏移量 | 核心 | `viz-l-1-2` | `<VizSvg name="bar-sort-vs-chaos" />` | S1, S2 |
| | `viz-l-2-2` | 时间趋势：折线图、多系列对比与关键事件标注 | 多线样式区分、`fill_between` 区间带、`ax.annotate` 标峰谷、折线图 Y 轴是否必从 0 开始 | 核心 | `viz-l-2-1` | `step-trace`（面向对象多线与事件标注） | S1, S2 |
| | `viz-l-2-3` | 占比与构成：慎用饼图与 100% 堆叠/斜率图 | 人类感知角度远弱于长度、超过 3~4 类的替代方案（排序水平条、100% 堆叠柱、两期斜率图） | 核心 | `viz-l-2-1` | `<VizSvg name="pie-vs-hbar" />` | S2 |
| **第 3 章 `viz-3`**：分布可视化：直方图、核密度与箱线图（`viz-proj-3`） | `viz-l-3-1` | 单变量分布：直方图 `bins` 陷阱与 ECDF / KDE 直觉 | 分箱数过少/过多失真、频数 vs 密度（`density=True`）、经验累积分布 ECDF（无分箱偏差） | 核心 | `viz-l-1-2` | `<VizSvg name="hist-bins-trap" />` | S1, S2 |
| | `viz-l-3-2` | 分组分布对比：箱线图解剖、小提琴图与长尾偏态 | 五数概括（Min/Q1/Median/Q3/Max + IQR 须线与离群点）、小提琴图看双峰、长尾识别 | 核心 | `viz-l-3-1` | `<FatTailDemo />` + `<VizSvg name="boxplot-anatomy" />` | S1, S2 |
| | `viz-l-3-3` | 偏态与多组叠加：对数轴（`log`）与透明度技巧 | 跨越数量级数据时 `set_yscale('log')`、多直方图重叠 `alpha`/`histtype='step'`、避开均值遮蔽分布 | 进阶/核心 | `viz-l-3-2` | Mermaid（分布图选型决策树） | S1, S2 |
| **第 4 章 `viz-4`**：关系与多维数据：散点图、热力图与小倍数分面（`viz-proj-4`） | `viz-l-4-1` | 双变量关系：散点图、过度绘制治理与趋势线 | `ax.scatter`（点大小/颜色第 3/4 维）、过度绘制（`alpha`、`hexbin`）、`np.polyfit` 趋势线、相关 ≠ 因果 | 核心 | `viz-l-2-2` | `<CorrelationDemo />` + `<VizSvg name="overplotting-fix" />` | S1, S2 |
| | `viz-l-4-2` | 矩阵与相关性：热力图（`imshow` + `colorbar` + 标注） | `df.corr(numeric_only=True)`、`ax.imshow` + 发散色带（`vmin=-1, vmax=1`）+ 单元格数字与反差文字 | 核心 | `viz-l-4-1` | `<VizSvg name="heatmap-matrix" />` | S1, S2 |
| | `viz-l-4-3` | 多维拆解与 Seaborn 统计文法思想：小倍数分面 | 为什么“小倍数分面”完胜 10 条意大利面条折线、共享坐标轴 `sharex/sharey`、Seaborn 声明式文法对照 | 核心/进阶 | `viz-l-4-1` | Mermaid（Tidy 长表 → 分面映射流） | S2, S3 |
| **第 5 章 `viz-5`**：色彩科学、排版减噪与反误导设计（`viz-proj-5`） | `viz-l-5-1` | 色彩映射三大家族与色盲友好配色 | 定性 / 顺序（`viridis`）/ 发散（`coolwarm`）、拒绝彩虹 `jet`、Okabe-Ito 色盲安全盘 | 核心 | `viz-l-4-2` | `<VizSvg name="colormap-families" />` | S1, S2 |
| | `viz-l-5-2` | 提高数据墨水比：减噪排版与结论式标题 | 去掉上/右框线（`spines`）、弱化网格、直接数值标注替代来回扫图例、灰化背景+单色高亮、结论式标题 | 核心 | `viz-l-2-1`, `viz-l-5-1` | `<VizSvg name="data-ink-makeover" />` | S2 |
| | `viz-l-5-3` | 拆穿 5 大误导图表：从截断 Y 轴到双轴操纵 | 柱状图截断 Y 轴夸大差异、双 Y 轴任意缩放制造伪相关、面积/半径误映射、倒置轴与 3D 透视畸变 | 核心 | `viz-l-2-1`, `viz-l-5-2` | `<VizSvg name="misleading-traps" />` | S2 |
| **第 6 章 `viz-6`**：复合仪表盘布局与端到端数据叙事（`viz-proj-6` + `viz-capstone`） | `viz-l-6-1` | 多子图网格与 `subplot_mosaic` / `GridSpec` 非对称布局 | `plt.subplots(r, c)`、`subplot_mosaic` 文字拼图、`GridSpec` 跨行跨列、`suptitle` 总标题与间距 | 核心 | `viz-l-1-2`, `viz-l-4-3` | `<VizSvg name="gridspec-layout" />` | S1 |
| | `viz-l-6-2` | 刻度格式化（`FuncFormatter`）、参考线与规范双轴 | 千分位/百分比/货币缩写刻度格式化、`axhline`/`axvline`/`axvspan` 基准线与目标带、仅在强语义下慎用 `twinx` | 进阶/核心 | `viz-l-6-1` | `step-trace`（仪表盘多面板装配轨迹） | S1 |
| | `viz-l-6-3` | 从 Pandas 管道直接出图与可复现图表函数封装 | 接收 `ax=None` 参数的可复用绘图函数模式、与 `/course/pandas` 管道衔接、图表发布前 6 项自检清单 | 核心 | `viz-l-6-1`, `pandas` | Mermaid（Pandas 指标表 → 图表函数 → 验收导出） | S1, S3 |
| | `viz-l-6-4` | 端到端商业复盘：4 面板电商经营月报仪表盘实战 | 趋势 + 构成 + 分布 + 关系四视角叙事组合、主次视觉权重分配 + 权威延伸阅读 | 核心 | 第 1–6 章全部 | Mermaid（4 面板经营叙事结构） | S1, S2, S3 |

## 4. 新增 SVG 图解清单（12 张，`VizDiagrams.tsx`）

1. `visual-channels-rank`（`viz-l-1-1`）：视觉编码精度阶梯（位置 > 长度 > 角度 > 面积 > 色相）
2. `mpl-anatomy`（`viz-l-1-2`）：Matplotlib `Figure` / `Axes` / `Axis` / `Artist` 四层解剖图
3. `bar-sort-vs-chaos`（`viz-l-2-1`）：乱序垂直柱状图 vs 降序水平条形图对比
4. `pie-vs-hbar`（`viz-l-2-3`）：多类饼图难以比较 vs 排序水平条形图一眼分高下
5. `hist-bins-trap`（`viz-l-3-1`）：直方图 `bins` 过少（掩盖双峰）/ 过多（锯齿噪声）/ 适中对比
6. `boxplot-anatomy`（`viz-l-3-2`）：箱线图五数概括（Min/Q1/Median/Q3/Max + IQR 须线与离群点）
7. `overplotting-fix`（`viz-l-4-1`）：散点过度绘制（叠成黑块）vs `alpha` 透明度 / `hexbin` 密度图
8. `heatmap-matrix`（`viz-l-4-2`）：相关性矩阵热力图与对称发散色带 `vmin=-1, vmax=1` 示意
9. `colormap-families`（`viz-l-5-1`）：定性 / 顺序 / 发散三大家族与彩虹 `jet` 警示对照
10. `data-ink-makeover`（`viz-l-5-2`）：高噪声默认图表 vs 高数据墨水比结论式图表改造对比
11. `misleading-traps`（`viz-l-5-3`）：截断 Y 轴夸大差异 vs 零基线还原真相并排对比
12. `gridspec-layout`（`viz-l-6-1`）：`subplot_mosaic` / `GridSpec` 非对称 4 面板仪表盘布局蓝图
