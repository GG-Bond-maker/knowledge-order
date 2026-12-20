import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 6-1 ── */
  {
    id: 'biz-e-6-1-1',
    type: 'single',
    difficulty: 2,
    question: '一页纸分析报告的第一句话，最应该写什么？',
    options: [
      { value: 'A', text: '「我取了 8 张表，写了 300 行 SQL……」' },
      { value: 'B', text: '结论与建议，例如「8 月信息流 GMV 下降主因是支付转化率腰斩，建议先修支付链路再放量」' },
      { value: 'C', text: '数据字典的完整字段说明' },
      { value: 'D', text: '感谢老板给我这个机会' },
    ],
    answer: 'B',
    explanation:
      '汇报的第一句话决定读者是否继续看。结论先行、数字支撑、动作明确，是金字塔原理的核心。过程细节放在附录，供追问时展开。',
    relatedLessonId: 'biz-l-6-1',
    tags: ['汇报', '金字塔原理'],
  },
  {
    id: 'biz-e-6-1-2',
    type: 'multiple',
    difficulty: 3,
    question: '下面哪些图表做法会误导读者？（多选）',
    options: [
      { value: 'A', text: '柱状图 y 轴从 120 开始，而不是 0' },
      { value: 'B', text: '用 3D 饼图表现占比' },
      { value: 'C', text: '双 y 轴把量纲不同的两条线画在一起' },
      { value: 'D', text: '在图上标注数据来源与口径' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '截断轴会放大差异，3D 会扭曲面积感知，双轴容易制造虚假相关。标注来源与口径是正确做法，不是误导。',
    relatedLessonId: 'biz-l-6-1',
    tags: ['图表', '误导'],
  },
  {
    id: 'biz-e-6-1-3',
    type: 'fill',
    difficulty: 2,
    question:
      '金字塔原理的三条规则：结论先行、______、归类分组；汇报时先给答案，再给论据。',
    blanks: [['以上统下', '自上而下', '以上统下、归类分组']],
    explanation:
      '结论先行，以上统下，归类分组，逻辑递进。一页纸报告就是把这四条落到标题、三张图与行动清单上。',
    relatedLessonId: 'biz-l-6-1',
    tags: ['金字塔原理', '结构'],
  },
  {
    id: 'biz-e-6-1-4',
    type: 'code',
    difficulty: 3,
    question:
      '计算 2024 年逐月 GMV，找出峰值月份 peak_month 与峰值 peak_gmv；若年度目标为 3,000,000 元，计算全年 GMV 与目标的差额 gap（目标 − 实际）。',
    starterCode: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv_m = base.groupby('month')['amount'].sum()

peak_month = ___
peak_gmv = ___
gap = ___
(peak_month, round(peak_gmv, 0), round(gap, 0))`,
    expectedOutput: '峰值 2024-11，约 335,268；全年约 256 万，距 300 万目标约 -43.7 万',
    setupDataset: 'biz',
    tests: `assert peak_month == '2024-11', peak_month
assert abs(peak_gmv - 335268) < 5, peak_gmv
assert 430000 < -gap < 445000, gap`,
    answer: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv_m = base.groupby('month')['amount'].sum()

peak_month = gmv_m.idxmax()
peak_gmv = gmv_m.max()
gap = 3_000_000 - gmv_m.sum()
(peak_month, round(peak_gmv, 0), round(gap, 0))`,
    explanation:
      '全年 GMV 约 256.3 万，距 300 万目标差约 43.7 万。汇报时不要只报「差 43.7 万」，还要给出「缺口来自哪里、还能怎么补」：例如修复支付故障可挽回多少、双11 增量是否可持续。',
    relatedLessonId: 'biz-l-6-1',
    tags: ['Python', '目标', 'GMV'],
  },
  {
    id: 'biz-e-6-1-5',
    type: 'open',
    difficulty: 3,
    question:
      '把下面这段汇报开头改写成「结论先行」的三句话：「我先取了订单、用户、流量三张表，做了清洗，然后按渠道拆了 GMV，发现信息流有点问题，支付转化率下降了，可能是支付页的问题。」',
    referenceAnswer:
      '结论：8 月信息流 GMV 环比 -24%，主因是支付转化率从 0.55% 跌到 0.34%，流量并未减少。证据：漏斗前四步转化率稳定，只有「结算→支付」下降约 20 个百分点，指向支付页/支付通道/风控。建议：先修支付链路并做分设备排查，修复前暂停信息流放量；预计可挽回月 GMV 约 1.5 万元。',
    rubric: [
      { point: '第一句就是结论，包含对象、变化与主因', score: 40 },
      { point: '第二句给出关键证据', score: 30 },
      { point: '第三句给出动作与预期收益', score: 30 },
    ],
    keywords: ['结论', '信息流', '支付', '转化率', '修复', '暂停'],
    exemplar:
      '8 月信息流 GMV 环比 -24%，主因是支付转化率从 0.55% 跌到 0.34%。漏斗前四步稳定，只有结算→支付掉了约 20pp。建议先修支付链路、分设备排查，修复前暂停放量。',
    explanation:
      '汇报不是「我做了什么」的流水账，而是「发生了什么、为什么、怎么办」。把过程压缩成一句，把结论放到最前面。',
    relatedLessonId: 'biz-l-6-1',
    tags: ['汇报', '改写'],
  },

  /* ── 6-2 ── */
  {
    id: 'biz-e-6-2-1',
    type: 'single',
    difficulty: 2,
    question: '用 STAR 法讲项目经历，正确的顺序是？',
    options: [
      { value: 'A', text: 'Result → Situation → Task → Action' },
      { value: 'B', text: 'Situation → Task → Action → Result' },
      { value: 'C', text: 'Action → Result → Situation → Task' },
      { value: 'D', text: 'Task → Result → Action → Situation' },
    ],
    answer: 'B',
    explanation:
      'STAR 的顺序是背景 → 任务 → 行动 → 结果。面试中可以先用一句话给结果（钩子），再展开 STAR，但完整结构仍是 STAR。',
    relatedLessonId: 'biz-l-6-2',
    tags: ['STAR', '面试'],
  },
  {
    id: 'biz-e-6-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '面试官追问「你这个结论可靠吗」，哪些回答能加分？（多选）',
    options: [
      { value: 'A', text: '说明口径、时间窗与样本量' },
      { value: 'B', text: '区分相关证据与因果证据，并说明识别假设' },
      { value: 'C', text: '主动指出结论的边界与未覆盖人群' },
      { value: 'D', text: '「数据不会骗人，肯定对」' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 是减分项。成熟的分析师会主动暴露不确定性：口径、样本、识别假设、外部有效性。能说清「结论在什么条件下成立」，比拍胸脯更可信。',
    relatedLessonId: 'biz-l-6-2',
    tags: ['面试', '追问'],
  },
  {
    id: 'biz-e-6-2-3',
    type: 'fill',
    difficulty: 2,
    question:
      '数据故事的五个节拍：钩子（Hook）→ 冲突（Conflict）→ ______（Discovery）→ 决策（Decision）→ ______（Review）。',
    blanks: [['发现', 'Discovery', '洞察'], ['复盘', 'Review', '结果']],
    explanation:
      '好故事先制造张力（业务问题），再给发现（数据证据），然后给决策（动作），最后复盘（结果与边界）。没有冲突的故事，听众不会记住。',
    relatedLessonId: 'biz-l-6-2',
    tags: ['数据故事', '结构'],
  },
  {
    id: 'biz-e-6-2-4',
    type: 'code',
    difficulty: 3,
    question:
      '为作品集算一组「结果数字」：修复支付故障后，CVR 从 0.34% 恢复到 0.55%；月 UV 32,700，AOV 400 元，毛利率 50%，修复成本 80,000 元。计算月增量 GMV inc_gmv、年增量毛利 inc_gp、净收益 net、ROI（net / 成本）。',
    starterCode: `uv = 32_700
cvr_before, cvr_after = 0.0034, 0.0055
aov = 400
margin = 0.5
cost = 80_000

inc_gmv = ___
inc_gp = ___
net = ___
roi = ___
(round(inc_gmv, 0), round(inc_gp, 0), round(net, 0), round(roi, 2))`,
    expectedOutput: '月增量 GMV≈27,468；年增量毛利≈164,808；净收益≈84,808；ROI≈1.06',
    setupDataset: 'biz',
    tests: `assert abs(inc_gmv - 27468) < 1, inc_gmv
assert abs(inc_gp - 164808) < 5, inc_gp
assert abs(net - 84808) < 5, net
assert 1.0 < roi < 1.1, roi`,
    answer: `uv = 32_700
cvr_before, cvr_after = 0.0034, 0.0055
aov = 400
margin = 0.5
cost = 80_000

inc_gmv = uv * (cvr_after - cvr_before) * aov
inc_gp = inc_gmv * 12 * margin
net = inc_gp - cost
roi = net / cost
(round(inc_gmv, 0), round(inc_gp, 0), round(net, 0), round(roi, 2))`,
    explanation:
      '作品集里的数字要能自洽：增量 GMV 来自「UV × ΔCVR × AOV」，年增量毛利再乘 12 与毛利率，最后扣成本算 ROI。不要把「GMV 增量」直接说成「利润增量」，也不要把预期收益写成已实现收益。',
    relatedLessonId: 'biz-l-6-2',
    tags: ['Python', '作品集', 'ROI'],
  },
  {
    id: 'biz-e-6-2-5',
    type: 'open',
    difficulty: 4,
    question:
      '请用 200 字以内讲一个你的数据分析项目故事（可用本课程项目）：背景、冲突、你的行动、结果、复盘。要求至少出现 3 个数字，并说明一个结论的边界。',
    referenceAnswer:
      '背景：2024 年 8 月公司信息流 GMV 环比 -24%，但大盘仅 -2%，团队一度认为「大盘没问题」。冲突：我拆漏斗发现 UV 持平、前四步转化稳定，唯一异常是结算→支付从 56.5% 跌到 36.0%。行动：按设备/支付方式拆分失败率，拉支付网关日志，定位到某支付通道限额；推动回滚并补监控。结果：CVR 恢复到 0.55%，月 GMV 挽回约 1.5 万元，ROI 约 1.06。复盘：结论只适用于该支付通道与当期版本；若同期有投放质量变化，需进一步排除。',
    rubric: [
      { point: '背景与冲突清楚，有业务张力', score: 20 },
      { point: '行动体现分析路径（漏斗/分群/验证）', score: 25 },
      { point: '结果有数字且口径自洽', score: 25 },
      { point: '复盘说明边界与未验证部分', score: 20 },
      { point: '表达简洁、有结构', score: 10 },
    ],
    keywords: ['背景', '冲突', '漏斗', '支付', 'CVR', 'ROI', '边界', '复盘'],
    explanation:
      '面试官记住的不是「你用了什么工具」，而是「你如何定义问题、如何排除干扰、如何推动动作」。数字是证据，边界是可信度。',
    relatedLessonId: 'biz-l-6-2',
    tags: ['面试', '作品集', '故事'],
  },

  /* ── 6-3 ── */
  {
    id: 'biz-e-6-3-1',
    type: 'single',
    difficulty: 2,
    question: '分析结论被业务方接受后，分析师下一步最应该做什么？',
    options: [
      { value: 'A', text: '立刻开始下一个分析' },
      { value: 'B', text: '把结论转成有负责人、时间点、成功指标与回滚方案的行动计划，并建立监控' },
      { value: 'C', text: '把报告发到群里，等别人执行' },
      { value: 'D', text: '继续优化图表配色' },
    ],
    answer: 'B',
    explanation:
      '分析的价值在「决策与行动」闭环。没有 owner、时间点、成功指标与监控的分析，最终只会变成一份没人执行的 PDF。',
    relatedLessonId: 'biz-l-6-3',
    tags: ['落地', '行动计划'],
  },
  {
    id: 'biz-e-6-3-2',
    type: 'multiple',
    difficulty: 3,
    question: '一个功能上线前，下面哪些属于必须准备的事项？（多选）',
    options: [
      { value: 'A', text: '灰度策略与回滚方案' },
      { value: 'B', text: '成功指标、护栏指标与监控告警' },
      { value: 'C', text: '埋点验收与数据回收计划' },
      { value: 'D', text: '上线后再补埋点' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 会导致「上线后无法评估」。埋点必须在上线前验收：事件是否上报、字段是否齐全、两组曝光是否合理。没有数据回收，就无法复盘。',
    relatedLessonId: 'biz-l-6-3',
    tags: ['上线', '监控', '埋点'],
  },
  {
    id: 'biz-e-6-3-3',
    type: 'fill',
    difficulty: 2,
    question:
      '上线策略通常先 ______（如 5% 流量），观察核心指标与 ______ 指标，确认无异常后再逐步放量；一旦触发阈值，按预案 ______。',
    blanks: [['灰度', '小流量', '灰度发布'], ['护栏', 'guardrail', '安全'], ['回滚', '回退', '停止放量']],
    explanation:
      '灰度—监控—放量/回滚，是降低上线风险的標準流程。护栏指标（支付失败率、崩溃率、投诉率）比主指标更早暴露问题。',
    relatedLessonId: 'biz-l-6-3',
    tags: ['灰度', '回滚'],
  },
  {
    id: 'biz-e-6-3-4',
    type: 'sql',
    difficulty: 4,
    question:
      '使用 biz 数据集，计算 2024 年 7 月以来各周的已完成 GMV 与订单数，并用窗口函数计算周环比变化 delta 与变化率 wow。按周升序。',
    dataset: 'biz',
    starterSql: `WITH weekly AS (
  SELECT
    strftime('%Y-%W', order_date) AS week,
    SUM(amount) AS gmv,
    COUNT(*) AS orders
  FROM orders
  WHERE status = '已完成'
    AND order_date >= '2024-07-01'
  GROUP BY week
)
SELECT
  week,
  ROUND(gmv, 2) AS gmv,
  orders,
  ROUND(gmv - LAG(gmv) OVER (ORDER BY week), 2) AS delta,
  ROUND(1.0 * gmv / LAG(gmv) OVER (ORDER BY week) - 1, 4) AS wow
FROM weekly
ORDER BY week;`,
    referenceSql: `WITH weekly AS (
  SELECT
    strftime('%Y-%W', order_date) AS week,
    SUM(amount) AS gmv,
    COUNT(*) AS orders
  FROM orders
  WHERE status = '已完成'
    AND order_date >= '2024-07-01'
  GROUP BY week
)
SELECT
  week,
  ROUND(gmv, 2) AS gmv,
  orders,
  ROUND(gmv - LAG(gmv) OVER (ORDER BY week), 2) AS delta,
  ROUND(1.0 * gmv / LAG(gmv) OVER (ORDER BY week) - 1, 4) AS wow
FROM weekly
ORDER BY week;`,
    explanation:
      'strftime("%Y-%W") 按周一为周首生成周编号；LAG 取上一周的 GMV。真实监控中还会加「阈值标记」列，例如 WoW < -10% 或支付成功率 < 90% 时告警。',
    relatedLessonId: 'biz-l-6-3',
    tags: ['SQL', '监控', '窗口函数'],
  },
  {
    id: 'biz-e-6-3-5',
    type: 'open',
    difficulty: 5,
    question:
      '【毕业项目】请交付一个完整的「电商增长分析」作品集项目：① 一页纸结论；② 指标字典（至少 5 个指标）；③ 一段可复现的 SQL/Python 分析；④ 3 张关键图表；⑤ 复盘与边界。请写出你的项目 README 结构，并说明每一部分要放什么、为什么。',
    referenceAnswer:
      'README 结构：1）项目背景与目标：一句话说明业务问题、时间窗、决策对象；2）数据与口径：四张表、粒度、清洗规则、指标字典（GMV、CVR、AOV、D30 二单率、LTV/CAC 等）；3）分析路径：整体→渠道→漏斗→分群→归因，附 SQL/Python 文件说明；4）关键发现：3 条结论，每条含数字、图表与证据等级；5）行动与结果：动作、owner、时间点、预期收益、实际回收；6）复盘与边界：哪些结论可靠、哪些未验证、下一步。图表：月度趋势（标注大促）、渠道漏斗对比、cohort 留存热力图或 RFM 分层。为什么：让读者能在 5 分钟内判断「问题是否真实、方法是否可信、结论是否能落地」。',
    rubric: [
      { point: 'README 结构完整，覆盖背景/数据/方法/发现/行动/复盘', score: 30 },
      { point: '指标字典 ≥5 个，口径、公式、时间窗齐全', score: 20 },
      { point: '分析路径可复现，SQL/Python 有注释与校验', score: 20 },
      { point: '图表能支撑结论，且没有误导性做法', score: 15 },
      { point: '复盘包含证据等级、边界与下一步', score: 15 },
    ],
    keywords: ['README', '指标字典', 'SQL', '图表', '复盘', '边界', '行动'],
    explanation:
      '作品集不是「代码堆砌」，而是「一次完整决策的证据链」。能让面试官在 5 分钟内看懂问题、方法、结论与边界，就是合格的交付。',
    relatedLessonId: 'biz-l-6-3',
    tags: ['作品集', '毕业项目'],
  },
];

export const bizCh6: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-6',
  title: '交付决策：从分析到汇报与落地',
  goal: '把分析写成结论、把结论讲成故事、把故事变成有监控的行动',
  lessons: [
    {
      id: 'biz-l-6-1',
      title: '一页纸报告与图表叙事',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 用金字塔原理组织一页纸报告；
- 为结论选择正确的图表，并避免常见误导；
- 用标注、参考线与颜色引导读者注意力；
- 把「我做了什么」改写成「发生了什么、为什么、怎么办」。

### 前置知识

前面的分析与归因；Matplotlib 基础。

### 业务背景

你花了三周做完分析，写了 30 页 PPT。汇报到第 15 页，老板打断：「所以呢？你要我做什么？」你突然发现，自己从来没想过「这页 PPT 想让对方做什么决定」。

### 直觉理解

一页纸报告像一张电影海报：3 秒内让人知道「这是什么、值不值得看」。结论是标题，三张图是主演，行动清单是上映日期。其余细节是幕后花絮，放在附录。

### 核心概念与原理详解

## 1. 金字塔结构

- **结论先行**：第一句给出答案；
- **以上统下**：每一层论据支撑上一层结论；
- **归类分组**：把论据分成 3 组以内；
- **逻辑递进**：按时间、重要性或因果排序。

一页纸的骨架：

1. 标题：一句结论（含数字）；
2. 三个要点：每个要点配一张图或一个数字；
3. 行动：做什么、谁来做、何时复盘；
4. 请求：需要什么资源/决策；
5. 附录：口径、SQL、明细。

## 2. 图表选择

| 目的 | 首选 | 避免 |
| --- | --- | --- |
| 趋势 | 折线图 | 3D 折线、双轴 |
| 类别对比 | 柱状/条形图 | 饼图（类别多） |
| 构成 | 堆叠柱/百分比堆叠 | 3D 饼图 |
| 漏斗 | 横向条形 + 转化率 | 只有总转化率 |
| 关系 | 散点图 | 双轴折线 |
| 分布 | 直方图/箱线图 | 只报均值 |

## 3. 三种常见误导

- **截断 y 轴**：从 120 开始，柱子的高度差被放大数倍；
- **3D 透视**：面积/角度失真，读者无法比较；
- **双 y 轴**：两条线的量纲不同，视觉交叉被误读为相关。

<MisleadingChartDemo />

## 4. 标注与参考线

- 在大促日、改版日、故障日加竖线/注释；
- 加目标线或行业基准线，让读者知道「好不好」；
- 直接在图上标注关键数字，减少读者心算；
- 用颜色突出异常，其余保持中性。

## 5. 从「我做了什么」到「所以呢」

改写前：「我取了订单、用户、流量三张表，做了清洗，按渠道拆了 GMV……」

改写后：「8 月信息流 GMV -24%，主因支付转化率腰斩；建议先修支付链路，预计可挽回月 GMV 1.5 万元。」

区别在于：前者以「我」为主语，后者以「业务」为主语。

### 示例：一张诚实的趋势图

下面的代码画 2024 年月度 GMV，标注 618/99/双11，并加一条 30 万的目标线。注意 y 轴从 0 开始、颜色只用于强调。

### 常见误区

- **图比结论多**：读者不知道看哪张；
- **截断轴制造差异**：短期好看，长期失去信任；
- **没有行动**：汇报结束，事情也结束。

### 本节交付物

一页纸报告：标题即结论、三张图、三个行动、一个请求。
`,
      tips: [
        { kind: 'note', text: '一页纸不是「把所有内容塞进一页」，而是「只保留支撑决策的内容」。删掉 80% 是常态。' },
        { kind: 'pitfall', text: '截断 y 轴在商业汇报中很常见，但如果不标注，会被视为故意误导。必须从 0 开始，或用点图/变化率替代。' },
        { kind: 'interview', text: '面试展示作品集时，先讲「这页支持什么决策」，再讲图怎么画。先讲工具会被认为没有业务视角。' },
      ],
      demos: [
        {
          title: '带标注与目标线的月度趋势图',
          lang: 'python',
          setupDataset: 'biz',
          code: `import matplotlib.pyplot as plt

base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv = base.groupby('month')['amount'].sum()

fig, ax = plt.subplots(figsize=(10, 3.6))
ax.plot(gmv.index, gmv.values, marker='o', color='#2f6bff', linewidth=2.2)
ax.axhline(300_000, color='#dc2626', linestyle='--', linewidth=1.2, label='月目标 30 万')

for m, label in [('2024-06', '618'), ('2024-09', '99'), ('2024-11', '双11')]:
    if m in gmv.index:
        ax.annotate(label, (m, gmv[m]), textcoords='offset points', xytext=(0, 10),
                    ha='center', fontsize=10, color='#7c5cff')

ax.set_ylim(0, gmv.max() * 1.18)
ax.set_ylabel('GMV（元）')
ax.set_title('2024 年月度 GMV：大促拉动明显，8 月受支付故障拖累')
ax.grid(axis='y', alpha=0.25)
ax.legend(frameon=False)
plt.xticks(rotation=30)
plt.tight_layout()
plt.show()`,
        },
      ],
    },
    {
      id: 'biz-l-6-2',
      title: '面试与述职：把项目讲成故事',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 用 STAR 结构讲清一个分析项目；
- 用「钩子—冲突—发现—决策—复盘」组织叙事；
- 预判并回答口径、因果、样本、边界四类追问；
- 把项目整理成可展示的作品集。

### 前置知识

完整走过前五章的项目；一页纸报告。

### 业务背景

面试官看了你的简历：「熟悉 SQL、Pandas、AB 实验。」然后问：「讲一个你最有成就感的项目。」你从「我取了数」开始讲，三分钟后被打断：「所以你的结论是什么？业务采纳了吗？怎么证明是你的分析起了作用？」

### 直觉理解

面试不是考试，而是「风险排查」：面试官想知道「把这个问题交给你，会不会出事」。故事的作用，是让对方在短时间内相信你的判断力、动手能力与边界感。

### 核心概念与原理详解

## 1. STAR：骨架

- **Situation**：业务背景与约束（1–2 句）；
- **Task**：你的任务与目标（1 句）；
- **Action**：你做了什么、为什么这么做（3–4 句）；
- **Result**：结果与影响（带数字）。

## 2. 五幕故事：血肉

1. **钩子**：一个反直觉的数字或冲突；
2. **冲突**：业务面临的困难/分歧；
3. **发现**：你如何定位问题（漏斗/分群/归因）；
4. **决策**：你推动了什么动作；
5. **复盘**：结果、边界、下一步。

例：「大盘只跌 2%，但信息流跌了 24%——这是最容易被平均掉的危险信号。」

## 3. 四类追问与防守

| 追问 | 面试官想确认 | 加分回答 |
| --- | --- | --- |
| 口径是什么？ | 你是否严谨 | 时间窗、过滤条件、分母 |
| 怎么证明是因果？ | 你是否分得清相关与因果 | AB/DID/识别假设 |
| 样本够吗？ | 你是否懂统计 | 样本量、检验力、置信区间 |
| 结论能外推吗？ | 你是否有边界感 | 适用人群/时间/产品形态 |

## 4. 作品集结构

- README：问题、数据、方法、结论、行动、复盘；
- 代码：SQL/Python，有注释、有校验、可复现；
- 图表：3–5 张，每张回答一个问题；
- 报告：一页纸 PDF；
- 复盘：哪些判断错了、下次怎么做。

## 5. 常见减分项

- 只讲工具，不讲业务；
- 只讲成功，不讲失败与边界；
- 数字前后不一致；
- 把「参与」说成「主导」；
- 结论没有落地，也没有解释为什么。

### 示例：为作品集算一组自洽的数字

下面的代码把「CVR 恢复」翻译成增量 GMV、年增量毛利、净收益与 ROI。面试时，这组数字比「提升了转化率」更有说服力。

### 常见误区

- **故事没有冲突**：听众记不住；
- **只讲结果不讲过程**：无法判断你的贡献；
- **回避失败**：显得不诚实，也失去展示学习能力的机会。

### 本节交付物

一份 300 字项目故事 + 一页作品集 README + 四类追问的回答提纲。
`,
      tips: [
        { kind: 'interview', text: '讲项目时，用「我发现……于是我……结果是……」的句式，突出你的判断与动作，而不是团队做了什么。' },
        { kind: 'note', text: '面试官更在意「你如何排除错误假设」，而不是「你用了多复杂的模型」。把排除过程讲清楚，可信度会大幅上升。' },
        { kind: 'pitfall', text: '不要把「预期收益」说成「已实现收益」。被追问「钱到账了吗」会非常尴尬。' },
      ],
      demos: [
        {
          title: '作品集数字：从 CVR 恢复到 ROI',
          lang: 'python',
          setupDataset: 'biz',
          code: `uv = 32_700
cvr_before, cvr_after = 0.0034, 0.0055
aov = 400
margin = 0.5
fix_cost = 80_000

inc_gmv_month = uv * (cvr_after - cvr_before) * aov
inc_gp_year = inc_gmv_month * 12 * margin
net = inc_gp_year - fix_cost
roi = net / fix_cost

print(f'月增量 GMV   {inc_gmv_month:,.0f} 元')
print(f'年增量毛利   {inc_gp_year:,.0f} 元')
print(f'净收益       {net:,.0f} 元')
print(f'ROI          {roi:.2f}')
print(f'回收周期     {fix_cost / (inc_gmv_month * margin):.1f} 个月')`,
        },
      ],
    },
    {
      id: 'biz-l-6-3',
      title: '上线、监控与复盘：让分析真正发生作用',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 把分析结论转成有 owner、时间点与成功指标的行动计划；
- 设计灰度、回滚与监控方案；
- 做一次结构化复盘，沉淀可复用资产；
- 建立个人/团队的指标字典、SQL 模板与复盘库。

### 前置知识

前五章的全部分析；一页纸报告。

### 业务背景

你的支付故障分析被采纳，前端修复上线，CVR 恢复。三个月后，类似问题再次发生，但没人记得上次是怎么排查的。你意识到：**分析的价值不只在于这一次结论，更在于把方法沉淀成组织能力。**

### 直觉理解

分析像医生看病：诊断（分析）、开药（行动）、复诊（监控）、病历（复盘）。没有复诊与病历，下一次同样的病还要从头查起。复盘不是追责，而是把「偶然的成功/失败」变成「可复用的流程」。

### 核心概念与原理详解

## 1. 从结论到行动

一张行动表至少包含：

| 字段 | 示例 |
| --- | --- |
| 动作 | 修复支付通道限额，回滚 8/1 版本 |
| Owner | 前端李四 / 支付王五 |
| 时间点 | 8/26 前完成 |
| 成功指标 | checkout→paid 恢复到 ≥50% |
| 护栏指标 | 支付失败率、退款率、投诉率 |
| 回滚方案 | 一键回滚到 7/31 版本 |
| 复盘时间 | 9/2 周会 |

## 2. 灰度与回滚

- 先 5% 流量，观察 24–48 小时；
- 核心指标与护栏指标同时看；
- 触发阈值（如支付失败率 > 5%）自动/手动回滚；
- 放量阶梯：5% → 20% → 50% → 100%。

## 3. 监控与告警

- 指标：CVR、支付成功率、退款率、客单价、DAU；
- 维度：渠道、设备、地区、版本；
- 阈值：业务阈值 + 3σ；
- 告警要能落到人，否则等于没有。

## 4. 复盘模板

1. 目标：原定目标是什么；
2. 结果：实际结果与差距；
3. 归因：哪些做对了、哪些没做好；
4. 机制：可复用的经验/需要修改的流程；
5. 下一步：谁在什么时候做什么。

## 5. 沉淀组织资产

- 指标字典：统一口径；
- SQL/Python 模板：漏斗、cohort、RFM、DID；
- 看板：周报/异常监控；
- 复盘库：每次项目的结论、边界与教训；
- 数据质量规则：重复/缺失/异常的自动检查。

<BizWorkflowDemo />

### 示例：周度监控查询

下面的 SQL 计算 7 月以来各周 GMV 与周环比。真实监控中会再加阈值列与告警接收人。

### 常见误区

- **上线即结束**：没有监控与复盘；
- **复盘变成甩锅**：只找人负责，不找机制问题；
- **资产不沉淀**：每次都从零写 SQL。

### 本节交付物

一份行动计划 + 一套监控看板 + 一份复盘文档 + 一个可复用的 SQL/分析模板库。
`,
      tips: [
        { kind: 'note', text: '复盘要写「下次遇到同样信号，第一步查什么」。这比「本次结论」更有长期价值。' },
        { kind: 'pitfall', text: '没有回滚方案的上线，是把事故处理时间交给运气。灰度前先确认回滚路径可用。' },
        { kind: 'interview', text: '面试问「分析如何落地」，答「行动表 + 灰度 + 监控 + 复盘 + 资产沉淀」，能明显区分「会取数」与「能推动业务」。' },
      ],
      demos: [
        {
          title: '周度监控：GMV 与周环比',
          lang: 'sql',
          dataset: 'biz',
          code: `WITH weekly AS (
  SELECT
    strftime('%Y-%W', order_date) AS week,
    SUM(amount) AS gmv,
    COUNT(*) AS orders
  FROM orders
  WHERE status = '已完成'
    AND order_date >= '2024-07-01'
  GROUP BY week
)
SELECT
  week,
  ROUND(gmv, 0) AS gmv,
  orders,
  ROUND(gmv - LAG(gmv) OVER (ORDER BY week), 0) AS delta,
  ROUND(1.0 * gmv / LAG(gmv) OVER (ORDER BY week) - 1, 3) AS wow,
  CASE
    WHEN 1.0 * gmv / LAG(gmv) OVER (ORDER BY week) - 1 < -0.1 THEN '⚠ 关注'
    ELSE '正常'
  END AS flag
FROM weekly
ORDER BY week;`,
        },
      ],
    },
  ],
  exercises,
};
