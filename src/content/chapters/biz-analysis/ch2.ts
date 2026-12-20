import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 2-1 ── */
  {
    id: 'biz-e-2-1-1',
    type: 'single',
    difficulty: 3,
    question:
      '2024 年 8 月，信息流投放的 UV 与 7 月几乎持平（3.27 万），GMV 却从 6.29 万降到 4.80 万（-24%），客单价反而从 351 元升到 429 元。最合理的首要判断是？',
    options: [
      { value: 'A', text: '流量不够，应该加大投放预算' },
      { value: 'B', text: '支付转化率大幅下降，问题在承接环节' },
      { value: 'C', text: '客单价上升说明用户质量变好，GMV 下降只是波动' },
      { value: 'D', text: '品类结构变化导致 GMV 下降' },
    ],
    answer: 'B',
    explanation:
      'UV 持平、AOV 上升，GMV 仍下降，只可能是 CVR 大幅下滑。实际数据：CVR 从 0.55% 跌到 0.34%，几乎腰斩。这类「流量没少、买的人少了」的信号，应该优先排查落地页、商品页、结算流程与支付成功率，而不是继续加预算。',
    relatedLessonId: 'biz-l-2-1',
    tags: ['指标拆解', 'CVR'],
  },
  {
    id: 'biz-e-2-1-2',
    type: 'multiple',
    difficulty: 3,
    question: '下面哪些指标更适合作为「先行指标」，用来提前预警 GMV 下滑？（多选）',
    options: [
      { value: 'A', text: '加购率、进入结算率' },
      { value: 'B', text: '支付成功率、支付页报错率' },
      { value: 'C', text: '新客次日留存' },
      { value: 'D', text: '上月 GMV' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '先行指标发生在成交之前，能提前反映问题；GMV 是滞后结果。加购/结算/支付成功率能定位漏斗故障，次日留存能预警后续复购。上月 GMV 只是结果，不能预警。',
  relatedLessonId: 'biz-l-2-1',
    tags: ['先行指标', '指标体系'],
  },
  {
    id: 'biz-e-2-1-3',
    type: 'fill',
    difficulty: 2,
    question:
      '乘法归因中，某分项贡献率 = 该分项引起的 GMV 变化 ÷ ______。若三项贡献率之和接近 100%，说明拆解基本闭合。',
    blanks: [['GMV 总变化', 'GMV变化', '总变化', 'ΔGMV', 'delta GMV']],
    explanation:
      '贡献率的分母必须是「总变化」，不是「原 GMV」。分母用错，贡献率会失去可比性。若使用顺序替换法，三项贡献之和会精确等于总变化；若使用对数或 Shapley 分解，也能闭合，但解释方式不同。',
    relatedLessonId: 'biz-l-2-1',
    tags: ['归因', '贡献率'],
  },
  {
    id: 'biz-e-2-1-4',
    type: 'code',
    difficulty: 4,
    question:
      '用 traffic 表计算信息流投放 7 月与 8 月的 UV、CVR、AOV，并用顺序替换法分解 GMV 变化：d_uv、d_cvr、d_aov。结果赋给这四个变量（金额保留原值即可）。',
    starterCode: `def month_stats(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    uv = rows['uv'].sum()
    paid = rows['paid_orders'].sum()
    gmv = rows['gmv'].sum()
    return uv, paid / uv, gmv / paid, gmv

uv0, cvr0, aov0, gmv0 = month_stats('2024-07')
uv1, cvr1, aov1, gmv1 = month_stats('2024-08')

d_uv = ___
d_cvr = ___
d_aov = ___
(d_uv, d_cvr, d_aov, gmv1 - gmv0)`,
    expectedOutput: 'd_uv≈-17，d_cvr≈-23,521，d_aov≈+8,652，合计≈-14,886',
    setupDataset: 'biz',
    tests: `assert abs(d_uv) < 100, d_uv
assert d_cvr < -20_000, d_cvr
assert d_aov > 5_000, d_aov
assert abs(d_uv + d_cvr + d_aov - (gmv1 - gmv0)) < 1, '三项之和应等于总变化'`,
    answer: `def month_stats(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    uv = rows['uv'].sum()
    paid = rows['paid_orders'].sum()
    gmv = rows['gmv'].sum()
    return uv, paid / uv, gmv / paid, gmv

uv0, cvr0, aov0, gmv0 = month_stats('2024-07')
uv1, cvr1, aov1, gmv1 = month_stats('2024-08')

d_uv = (uv1 - uv0) * cvr0 * aov0
d_cvr = uv1 * (cvr1 - cvr0) * aov0
d_aov = uv1 * cvr1 * (aov1 - aov0)
(d_uv, d_cvr, d_aov, gmv1 - gmv0)`,
    explanation:
      '顺序替换法把总变化拆成「先变 UV、再变 CVR、最后变 AOV」三步，每一步都基于前一步更新后的值，因此三项之和精确等于总变化。结论：CVR 贡献 -2.35 万，是主因；AOV 贡献 +0.87 万，部分对冲。业务动作应优先修承接，而不是继续买量。',
    relatedLessonId: 'biz-l-2-1',
    tags: ['Python', '归因', 'GMV'],
  },
  {
    id: 'biz-e-2-1-5',
    type: 'open',
    difficulty: 3,
    question:
      '请为「提升老客复购」画一棵三层指标树：结果指标 → 过程指标 → 动作指标。每层至少 2 个指标，并说明哪个动作最值得先做。',
    referenceAnswer:
      '结果指标：90 天复购率、复购用户贡献毛利。过程指标：首单后 30 天二单率、加购未支付率、会员权益使用率、私域触达打开率。动作指标：新客 7 日引导完成率、复购券核销率、企微社群活跃率、短信/推送频次与点击率。优先动作：先做「首单后 7 日引导 + 30 天复购券」，因为它直接作用于二单率，且可用 AB 实验验证；私域触达是放大器，但前提是权益与内容有吸引力。',
    rubric: [
      { point: '三层结构清晰，结果/过程/动作没有混层', score: 30 },
      { point: '过程指标能解释结果指标的变化', score: 30 },
      { point: '动作指标对应可执行的产品/运营动作', score: 25 },
      { point: '给出优先级与验证方式', score: 15 },
    ],
    keywords: ['复购率', '二单', '留存', '私域', '券', '引导', '实验'],
    explanation:
      '指标树的价值不在「画得漂亮」，而在于每一层都能回答「如果这个数动了，我该做什么」。动作指标必须能被具体团队认领，否则只是装饰。',
    relatedLessonId: 'biz-l-2-1',
    tags: ['指标树', '复购'],
  },

  /* ── 2-2 ── */
  {
    id: 'biz-e-2-2-1',
    type: 'single',
    difficulty: 3,
    question:
      '2024 年 6 月 GMV 环比 5 月增长 39%，运营准备把「环比 +39%」写进战报。你更专业的判断是？',
    options: [
      { value: 'A', text: '增长很强，应该立刻加大投放' },
      { value: 'B', text: '6 月含 618 大促，环比会被大促脉冲放大，应同时看同比与剔除大促后的基线' },
      { value: 'C', text: '环比没有意义，只看同比' },
      { value: 'D', text: '把 6 月数据删掉，避免误导' },
    ],
    answer: 'B',
    explanation:
      '环比对短期脉冲极其敏感，618、双11、春节都会让环比失真。正确做法是同时呈现：同比（消除季节）、环比（看短期动能）、以及剔除大促日后的日均基线。三者一起看，才能区分「真增长」与「大促搬家」。',
    relatedLessonId: 'biz-l-2-2',
    tags: ['环比', '同比', '大促'],
  },
  {
    id: 'biz-e-2-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '使用「同比」时，下面哪些情况会让同比失真？（多选）',
    options: [
      { value: 'A', text: '去年春节在 1 月、今年在 2 月' },
      { value: 'B', text: '今年新开了一个大渠道，去年完全没有' },
      { value: 'C', text: '去年 11 月做过一次超大力度补贴' },
      { value: 'D', text: '今年 3 月比去年 3 月多 1 天' },
    ],
    answer: ['A', 'B', 'C', 'D'],
    explanation:
      '同比只能消除「稳定的年度周期」，无法消除节假日移动、渠道结构突变、一次性补贴、闰年/月份天数差异。严谨的同比还要看日均、同店/同渠道口径，并在报告中注明结构性变化。',
    relatedLessonId: 'biz-l-2-2',
    tags: ['同比', '时间口径'],
  },
  {
    id: 'biz-e-2-2-3',
    type: 'judge',
    difficulty: 2,
    question: '只要使用同比，就一定能消除所有季节性影响。',
    answer: false,
    explanation:
      '错误。同比能消除稳定的年度周期，但消不掉节假日移动（春节）、大促时点变化、渠道结构变化、一次性事件。必要时要用「剔除大促日」「滚动 7 日」「同店同比」等口径做补充。',
    relatedLessonId: 'biz-l-2-2',
    tags: ['同比', '季节性'],
  },
  {
    id: 'biz-e-2-2-4',
    type: 'fill',
    difficulty: 2,
    question:
      '为了削弱单日噪声、同时保留趋势，常用 ______ 日均线；为了消除年度季节，常用 ______；为了看短期动能，常用 ______。',
    blanks: [['7 日', '7日', '移动平均', '七日'], ['同比', 'YoY', '去年同期'], ['环比', 'MoM', '上月']],
    explanation:
      '7 日移动平均能抹平星期效应；同比消除年度季节；环比看短期变化。三者不是互斥关系，成熟的分析会同时给出，并解释差异。',
    relatedLessonId: 'biz-l-2-2',
    tags: ['移动平均', '同比', '环比'],
  },
  {
    id: 'biz-e-2-2-5',
    type: 'code',
    difficulty: 3,
    question:
      '请构造 2024 年逐月 GMV 序列 gmv_m（索引为 YYYY-MM），并计算环比 mom 与同比 yoy（与 2023 年同月比较）。结果保留两位小数。',
    starterCode: `base = orders[orders['status'] == '已完成'].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv_m = base.groupby('month')['amount'].sum()

gmv_2024 = gmv_m[gmv_m.index >= '2024-01']
mom = gmv_2024.pct_change() * 100
yoy = ___
(gmv_2024.round(0), mom.round(1), yoy.round(1))`,
    expectedOutput: '2024-06 环比 +39.0%，同比大幅为正；2024-08 环比约为负',
    setupDataset: 'biz',
    tests: `assert abs(gmv_m.loc['2024-06'] - 255128) < 5, gmv_m.loc['2024-06']
assert mom.loc['2024-06'] > 30, mom.loc['2024-06']
assert mom.loc['2024-08'] < 0, mom.loc['2024-08']
assert yoy.loc['2024-08'] > 100, yoy.loc['2024-08']`,
    answer: `base = orders[orders['status'] == '已完成'].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv_m = base.groupby('month')['amount'].sum()

gmv_2024 = gmv_m[gmv_m.index >= '2024-01']
mom = gmv_2024.pct_change() * 100
yoy = (gmv_2024 / gmv_m.shift(12).reindex(gmv_2024.index) - 1) * 100
(gmv_2024.round(0), mom.round(1), yoy.round(1))`,
    explanation:
      '注意 shift(12) 的前提是月度序列连续无缺失。若中间缺月，先 reindex 补齐再 shift，否则同比会错位。2024 年 8 月环比为负但同比仍大幅为正，说明「环比转负」更多是 618 后的回落与投放故障，而不是全年趋势逆转。',
    relatedLessonId: 'biz-l-2-2',
    tags: ['Python', '时间序列', '同比'],
  },

  /* ── 2-3 ── */
  {
    id: 'biz-e-2-3-1',
    type: 'single',
    difficulty: 2,
    question: '一份给老板的周会看板，第一屏最应该放什么？',
    options: [
      { value: 'A', text: '所有渠道的原始明细表' },
      { value: 'B', text: '一句结论 + 3 个关键数字 + 本周需要决策的事项' },
      { value: 'C', text: '20 张趋势图' },
      { value: 'D', text: 'SQL 查询代码' },
    ],
    answer: 'B',
    explanation:
      '看板是决策工具，不是数据仓库。第一屏要让读者在 10 秒内知道「发生了什么、有多严重、要我做什么」。明细与代码放在下钻页，供需要的人核查。',
    relatedLessonId: 'biz-l-2-3',
    tags: ['看板', '汇报'],
  },
  {
    id: 'biz-e-2-3-2',
    type: 'multiple',
    difficulty: 3,
    question: '一个合格的经营周报，通常包含哪些模块？（多选）',
    options: [
      { value: 'A', text: '目标 vs 实际，以及差距' },
      { value: 'B', text: '趋势与结构（渠道、品类、新老客）' },
      { value: 'C', text: '异常标注与可能原因' },
      { value: 'D', text: '下周动作、负责人和时间点' },
    ],
    answer: ['A', 'B', 'C', 'D'],
    explanation:
      '周报的完整闭环是「目标—结果—结构—异常—动作」。只有数字没有动作，周报会变成「数据播报」；只有动作没有数字，又会变成拍脑袋。',
    relatedLessonId: 'biz-l-2-3',
    tags: ['周报', '看板'],
  },
  {
    id: 'biz-e-2-3-3',
    type: 'fill',
    difficulty: 2,
    question:
      '给指标设异常阈值时，常见做法包括：同比/环比超过设定比例、偏离滚动均值超过 ______ 倍标准差、以及业务规则阈值（如支付成功率低于 ______）。',
    blanks: [['3', '三', '3σ', '3 sigma'], ['90%', '95%', '0.9', '0.95']],
    explanation:
      '统计阈值（3σ）适合波动稳定的指标，业务阈值适合有硬性体验要求的指标（支付成功率、履约超时率）。两者结合，能减少「狼来了」式告警。',
    relatedLessonId: 'biz-l-2-3',
    tags: ['异常检测', '阈值'],
  },
  {
    id: 'biz-e-2-3-4',
    type: 'code',
    difficulty: 3,
    question:
      '以 2024-08-05 至 2024-08-11 为「本周」，2024-07-29 至 2024-08-04 为「上周」，计算两周 GMV（gmv_last、gmv_prev）与差额 delta，并找出本周 GMV 环比降幅最大的渠道（top_drop_channel）。',
    starterCode: `base = orders[orders['status'] == '已完成']

def week_gmv(start, end):
    rows = base[(base['order_date'] >= start) & (base['order_date'] <= end)]
    return rows['amount'].sum(), rows

gmv_last, last_rows = week_gmv('2024-08-05', '2024-08-11')
gmv_prev, prev_rows = week_gmv('2024-07-29', '2024-08-04')
delta = ___

last_ch = last_rows.groupby('channel')['amount'].sum()
prev_ch = prev_rows.groupby('channel')['amount'].sum()
top_drop_channel = ___
(gmv_last, gmv_prev, delta, top_drop_channel)`,
    expectedOutput: '本周约 46,527，上周约 52,584，差额约 -6,057，最大降幅渠道为自然流量',
    setupDataset: 'biz',
    tests: `assert abs(gmv_last - 46527.5) < 1, gmv_last
assert abs(gmv_prev - 52584.4) < 1, gmv_prev
assert delta < -6000, delta
assert top_drop_channel == '自然流量', top_drop_channel`,
    answer: `base = orders[orders['status'] == '已完成']

def week_gmv(start, end):
    rows = base[(base['order_date'] >= start) & (base['order_date'] <= end)]
    return rows['amount'].sum(), rows

gmv_last, last_rows = week_gmv('2024-08-05', '2024-08-11')
gmv_prev, prev_rows = week_gmv('2024-07-29', '2024-08-04')
delta = gmv_last - gmv_prev

last_ch = last_rows.groupby('channel')['amount'].sum()
prev_ch = prev_rows.groupby('channel')['amount'].sum()
top_drop_channel = (last_ch - prev_ch).idxmin()
(gmv_last, gmv_prev, delta, top_drop_channel)`,
    explanation:
      '周报先看大盘差额，再看结构贡献。本周自然流量降幅最大（约 -4,300），但信息流渠道的 CVR 故障才是更值得追的「质量型」问题：它的下降会持续，而自然流量的周波动可能只是噪声。',
    relatedLessonId: 'biz-l-2-3',
    tags: ['Python', '周报', '渠道'],
  },
  {
    id: 'biz-e-2-3-5',
    type: 'open',
    difficulty: 3,
    question:
      '请写一份 5 行以内的周报：本周 GMV 46,527 元，环比 -11.5%；自然流量 -4,309，信息流 -1,661；信息流支付转化率从 0.55% 跌到 0.34%；下周计划修落地页并做一次复盘。要求结论先行、有数字、有动作。',
    referenceAnswer:
      '结论：本周 GMV 46,527 元，环比 -11.5%，主因是信息流支付转化率从 0.55% 跌至 0.34%，而非流量减少。结构：自然流量 -4,309、信息流 -1,661，搜索 +2,327 部分对冲。判断：信息流 UV 持平、CVR 腰斩，疑似落地页/结算链路故障。动作：周一前完成落地页排查与回滚，周三前补一次分设备漏斗，下周同一时间复盘转化率是否恢复。请求：需要前端与投放团队各 1 人参与排查。',
    rubric: [
      { point: '第一行就是结论与关键数字', score: 25 },
      { point: '结构贡献与核心指标拆解清楚', score: 25 },
      { point: '给出了可验证的假设', score: 20 },
      { point: '动作有负责人/时间点/复盘方式', score: 20 },
      { point: '明确提出需要的资源或决策', score: 10 },
    ],
    keywords: ['GMV', '环比', '转化率', '信息流', '落地页', '复盘', '负责人'],
    exemplar:
      '本周 GMV 46,527 元，环比 -11.5%，主因信息流 CVR 从 0.55% 跌到 0.34%，流量并未减少。自然流量 -4,309、信息流 -1,661，搜索 +2,327 部分对冲。下周动作：周一前排查落地页与支付链路，周三补分设备漏斗，下周复盘 CVR；需前端与投放各 1 人支持。',
    explanation:
      '周报不是流水账。把「数字—判断—动作—请求」压进 5 行，是对分析结论的二次提炼，也是面试与述职中最容易被记住的表达方式。',
    relatedLessonId: 'biz-l-2-3',
    tags: ['周报', '汇报'],
  },
];

export const bizCh2: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-2',
  title: '看清现状：指标体系与经营看板',
  goal: '把 GMV 拆到可执行的指标，选对时间口径，并做出一张能开周会的看板',
  lessons: [
    {
      id: 'biz-l-2-1',
      title: '指标拆解：从 GMV 到可执行的动作',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 用乘法、加法、漏斗三种方式拆解 GMV；
- 区分先行指标与滞后指标，并为一个业务目标搭指标树；
- 用顺序替换法做乘法归因，算清每个分项的贡献；
- 把归因结论翻译成「先修哪个环节」的业务动作。

### 前置知识

GMV 恒等式、基本的 groupby 聚合。

### 业务背景

8 月初的周会上，投放负责人说：「信息流这个月 GMV 掉了 24%，但流量没少，可能是大盘不行。」老板看向你。你需要在一页纸内回答：**到底是流量、转化还是客单价的问题？各贡献了多少？**

### 直觉理解

GMV 像一条乘法链条：人数 × 成交比例 × 每单金额。链条上任何一环变化都会影响结果，但「哪一环变化最大」不能靠感觉，要靠分解。分解之后，每一环都对应一个团队：流量对应投放，转化对应产品/运营，客单价对应定价/商品组合。

### 核心概念与原理详解

## 1. 三种拆解，三种问题

| 拆解 | 公式 | 回答的问题 | 典型动作 |
| --- | --- | --- | --- |
| 乘法 | GMV = UV × CVR × AOV | 哪个效率变了 | 投放、落地页、定价 |
| 加法 | GMV = Σ 渠道 / 新客 + 老客 | 谁贡献了变化 | 预算分配、人群运营 |
| 漏斗 | UV → 访问 → 详情 → 加购 → 结算 → 支付 | 卡在哪一步 | 商品页、购物车、支付 |

## 2. 先行指标与滞后指标

- **滞后指标**：GMV、利润、复购率，结果已经发生，只能用来复盘；
- **先行指标**：加购率、结算率、支付成功率、次日留存，能提前预警。

一个健康的指标体系，应该让滞后指标「有解释」，让先行指标「有动作」。只看 GMV 的团队，永远在救火。

## 3. 顺序替换法：让贡献度可加总

设基期为 $(UV_0, CVR_0, AOV_0)$，本期为 $(UV_1, CVR_1, AOV_1)$，则：

$$\\Delta GMV = (UV_1-UV_0)CVR_0AOV_0 + UV_1(CVR_1-CVR_0)AOV_0 + UV_1CVR_1(AOV_1-AOV_0)$$

三项分别对应 UV、CVR、AOV 的贡献，且**精确加总等于总变化**。顺序替换法的代价是「先替换谁」会影响交叉项的归属；分析时要固定顺序并在报告中注明。

## 4. 从归因到动作

以 8 月信息流为例：

- UV 贡献 ≈ 0：流量不是问题；
- CVR 贡献 ≈ -2.35 万：主因，优先排查落地页、商品页、支付链路；
- AOV 贡献 ≈ +0.87 万：少数大额订单对冲，不能据此说「用户质量变好」。

结论：**先修承接，再谈放量。**如果此时加预算，只会把更多人送进一个漏水的漏斗。

### 示例：7 月 vs 8 月信息流归因

下面的代码从 traffic 表取数，计算两月的 UV、CVR、AOV，并用顺序替换法分解。运行后请观察：三项之和是否精确等于 GMV 差额。

### 常见误区

- **用「占比」代替「贡献」**：某渠道占比高，不代表它导致了变化；
- **忽略交叉项**：不同分解方法结果不同，必须说明方法；
- **把相关当因果**：CVR 下降与落地页改版同时发生，仍需实验或更细证据。

### 本节交付物

一张「GMV 变化归因卡」：总变化、三项贡献、贡献率、下一步动作与负责人。
`,
      tips: [
        { kind: 'interview', text: '面试被问「GMV 下降怎么拆」，先给公式，再给数据，最后给动作。只背公式不给业务含义，会被追问到答不上来。' },
        { kind: 'pitfall', text: '顺序替换法换一个替换顺序，各项贡献会变。报告里要写清顺序，或使用 Shapley 值做对称分解。' },
        { kind: 'note', text: 'AOV 上升不一定是好事：可能是小单流失、只剩大额订单，属于「结构恶化」。要同时看订单数。' },
      ],
      demos: [
        {
          title: '乘法归因：信息流 7 月 → 8 月',
          lang: 'python',
          setupDataset: 'biz',
          code: `def month_stats(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    uv = rows['uv'].sum()
    paid = rows['paid_orders'].sum()
    gmv = rows['gmv'].sum()
    return uv, paid / uv, gmv / paid, gmv

uv0, cvr0, aov0, gmv0 = month_stats('2024-07')
uv1, cvr1, aov1, gmv1 = month_stats('2024-08')

d_uv = (uv1 - uv0) * cvr0 * aov0
d_cvr = uv1 * (cvr1 - cvr0) * aov0
d_aov = uv1 * cvr1 * (aov1 - aov0)

print(f'7 月：UV={uv0:,}  CVR={cvr0:.2%}  AOV={aov0:.1f}  GMV={gmv0:,.0f}')
print(f'8 月：UV={uv1:,}  CVR={cvr1:.2%}  AOV={aov1:.1f}  GMV={gmv1:,.0f}')
print(f'总变化：{gmv1 - gmv0:,.0f}')
print(f'UV 贡献  {d_uv:>10,.0f}  ({d_uv/(gmv1-gmv0):.0%})')
print(f'CVR 贡献 {d_cvr:>10,.0f}  ({d_cvr/(gmv1-gmv0):.0%})')
print(f'AOV 贡献 {d_aov:>10,.0f}  ({d_aov/(gmv1-gmv0):.0%})')
print(f'加总校验：{d_uv + d_cvr + d_aov:,.2f}')`,
        },
      ],
    },
    {
      id: 'biz-l-2-2',
      title: '时间口径：同比、环比、滚动与日活',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 针对不同问题选择同比、环比、滚动窗口或日均口径；
- 识别大促、节假日、渠道结构变化对时间序列的干扰；
- 用移动平均与同店/同渠道口径做更稳健的趋势判断；
- 在报告中明确写出时间窗与归属规则。

### 前置知识

上一节的指标拆解；Pandas 的日期处理。

### 业务背景

6 月 GMV 环比 +39%，运营很兴奋；7 月环比 -19%，老板开始焦虑；8 月环比 -2%，大家又松口气。但把 2023 年同期拉出来看，2024 年 8 月同比仍然增长 130%。**同一组数字，换一个时间口径，情绪就完全不同。**

### 直觉理解

时间序列像海浪：有日潮（星期效应）、月潮（发薪日、大促）、年潮（季节）。环比只看相邻两朵浪的差，容易被浪尖骗；同比看去年同一位置，能消掉年潮；移动平均则把碎浪抹平，留下趋势。

### 核心概念与原理详解

## 1. 三种时间口径

| 口径 | 定义 | 适合回答 | 风险 |
| --- | --- | --- | --- |
| 环比 MoM | 本月 vs 上月 | 短期动能、活动效果 | 受大促/天数影响大 |
| 同比 YoY | 本月 vs 去年同月 | 年度增长、季节调整 | 节假日移动、结构变化 |
| 滚动 30 天 | 最近 30 天 vs 前 30 天 | 平滑月内波动 | 对大促反应滞后 |

补充口径：**日均**（消除月份天数）、**同店/同渠道**（消除结构变化）、**剔除大促日**（看真实基线）。

## 2. 大促脉冲如何扭曲环比

2024 年 6 月有 618（6/14–6/20），7 月没有大促。6 月环比 +39%，7 月环比 -19%，并不代表业务在 7 月崩了，而是「大促把需求提前搬到了 6 月」。正确的读法是：

- 6 月同比 +242%，说明大促确实带来了增量；
- 7 月同比 +134%，说明基线仍在增长；
- 把 6/14–6/20 与 7 月同期剔除后再比，才能判断「大促后遗症」有多大。

<MetricWindowDemo />

> 动手试试：把截止日拖到 11 月中旬，再切换「环比 / 同比」。同一段 30 天，一个口径在庆祝、另一个口径在报警——**先问「跟谁比」，再问「涨没涨」**。

## 3. 星期效应与发薪日

周末下单概率比工作日高约 12%，每月 10 日/20 日（发薪日）还有一个小高峰。做周报时，最好用「本周一到周日」对齐，而不是「最近 7 天」，否则周五周六的占比变化会造成假波动。

## 4. 移动平均与异常检测

7 日移动平均能抹平星期效应，适合看趋势；但不能用于检测「单日故障」，因为故障会被平均掉。实际工作中两者并用：

- 趋势图：7 日移动平均；
- 异常告警：单日值偏离滚动均值 3σ，或同比/环比超过业务阈值。

## 5. 写清楚归属规则

- 跨月退款算哪个月？按下单月还是退款月？
- 23:59 的订单算哪一天？时区是什么？
- 大促跨月（如 5/31–6/2）如何归属？

这些细节不写，下一次对账一定吵架。

### 示例：月度 GMV、环比与同比

下面的代码构造 2024 年逐月 GMV、环比与同比，并画出趋势。请重点观察 6 月与 8 月：环比一个大幅为正、一个为负，但同比都为正。

### 常见误区

- **用环比做年度总结**：会被大促与月份天数严重扭曲；
- **shift(12) 前不补缺月**：同比会错位；
- **只看整体同比**：渠道结构突变时，整体同比会掩盖单渠道的衰退。

### 本节交付物

一张「时间口径说明 + 月度趋势图」：至少包含环比、同比、7 日移动平均三条信息。
`,
      tips: [
        { kind: 'pitfall', text: '同比的 shift(12) 假设月度序列连续。缺月时先 reindex 补齐，否则同比会拿错月份。' },
        { kind: 'interview', text: '被问「环比和同比什么时候用哪个」，答「环比看短期动作，同比看年度趋势，二者必须一起看并解释差异」。' },
        { kind: 'note', text: '报告里写「8 月环比 -2%」是不够的，要补一句「同比 +130%，环比转负主要受 618 后回落与投放故障影响」。' },
      ],
      demos: [
        {
          title: '月度趋势：环比、同比与 7 日移动平均',
          lang: 'python',
          setupDataset: 'biz',
          code: `import matplotlib.pyplot as plt

base = orders[orders['status'] == '已完成'].copy()
base['month'] = base['order_date'].dt.strftime('%Y-%m')
gmv_m = base.groupby('month')['amount'].sum()
gmv_2024 = gmv_m[gmv_m.index >= '2024-01']
mom = gmv_2024.pct_change() * 100
yoy = (gmv_2024 / gmv_m.shift(12).reindex(gmv_2024.index) - 1) * 100

print('2024 月度 GMV：')
print(gmv_2024.round(0).to_string())
print('\\n环比 %：', mom.round(1).to_dict())
print('同比 %：', yoy.round(1).to_dict())

daily = base.groupby('order_date')['amount'].sum().sort_index()
daily.rolling(7).mean().plot(figsize=(10, 3.2), color='#2f6bff')
plt.title('GMV 7 日移动平均（2023-2024）')
plt.ylabel('元')
plt.tight_layout()
plt.show()`,
        },
      ],
    },
    {
      id: 'biz-l-2-3',
      title: '做一张能开周会的看板',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 按「目标—结果—结构—异常—动作」组织一屏看板；
- 为不同问题选择正确的图表类型；
- 设计异常阈值与告警规则；
- 写出结论先行、能推动决策的周报。

### 前置知识

指标拆解与时间口径。

### 业务背景

你接手了周报。第一版发了 8 页 PDF，包含 26 张图，老板回复：「太长，没看懂，下周直接说该怎么办。」第二版你只留了一屏：一句结论、三个数字、两张图、三个动作。周会用了 10 分钟就做出了预算调整。

### 直觉理解

看板不是「数据的相册」，而是「决策的仪表盘」。仪表盘上只应该有两种东西：**当前速度**（结果）与**是否偏航**（异常）。其余细节放在下钻层，谁需要谁去查。

### 核心概念与原理详解

## 1. 一屏看板的五块结构

| 区块 | 内容 | 目的 |
| --- | --- | --- |
| 目标 | 本月/本周目标、完成率、时间进度 | 知道「差多少」 |
| 结果 | GMV、订单、AOV、毛利 | 知道「现在怎样」 |
| 结构 | 渠道、品类、新老客贡献 | 知道「谁在变」 |
| 异常 | 同比/环比/3σ 超阈值项 | 知道「哪里出问题」 |
| 动作 | 本周动作、负责人、复盘时间 | 知道「接下来做什么」 |

## 2. 图表选择：一图只回答一个问题

- 趋势：折线图（时间在 x 轴）；
- 对比：柱状图（类别少时）；类别多时用条形图；
- 构成：堆叠柱或百分比堆叠；饼图不超过 5 类；
- 漏斗：横向条形 + 环节转化率；
- 关系：散点图；
- 分布：直方图/箱线图。

> 双 y 轴是汇报里的高风险动作：两条线的量纲不同，读者很容易把「视觉交叉」误读为「相关」。能用两个小图，就不要用双轴。

## 3. 异常阈值怎么定

- **统计阈值**：偏离滚动均值 3σ；
- **业务阈值**：支付成功率 < 90%、履约超时率 > 5%；
- **对比阈值**：同比/环比超过 ±15%。

阈值不是越敏感越好。告警太多，团队会麻木；太少，会漏掉真问题。建议每周复盘一次告警命中率。

## 4. 周报的五句话

1. 结论：本周 GMV 多少，环比/同比如何，主因是什么；
2. 结构：哪个渠道/品类/人群贡献了最大变化；
3. 判断：这是噪声、结构变化，还是可验证的故障；
4. 动作：下周做什么，谁负责，何时复盘；
5. 请求：需要什么资源或决策。

### 示例：自动生成一版本周周报

下面的代码计算本周与上周 GMV、渠道贡献与信息流 CVR，并打印一版可直接粘贴到群里的周报草稿。

### 常见误区

- **图表堆砌**：26 张图不如 3 张能回答问题的图；
- **只报数不给判断**：读者不知道这是好是坏；
- **动作没有负责人和时间**：周报开完就忘。

### 本节交付物

一屏周报模板 + 一张「图表选择对照表」+ 一份异常阈值清单。
`,
      tips: [
        { kind: 'note', text: '周报的第一行决定读者是否继续看。把结论写在最前面，数字服务于结论，而不是反过来。' },
        { kind: 'pitfall', text: '「最近 7 天」与「本周一到周日」不是一回事。周报固定周一到周日，才能和上周、去年同期对齐。' },
        { kind: 'interview', text: '面试展示看板时，先讲「这屏支持什么决策」，再讲图怎么画。只讲工具与配色，会被认为没有业务感。' },
      ],
      demos: [
        {
          title: '一键生成本周周报草稿',
          lang: 'python',
          setupDataset: 'biz',
          code: `base = orders[orders['status'] == '已完成']

def week(start, end):
    rows = base[(base['order_date'] >= start) & (base['order_date'] <= end)]
    return rows

last = week('2024-08-05', '2024-08-11')
prev = week('2024-07-29', '2024-08-04')
gmv_last, gmv_prev = last['amount'].sum(), prev['amount'].sum()
delta = gmv_last - gmv_prev

ch_last = last.groupby('channel')['amount'].sum()
ch_prev = prev.groupby('channel')['amount'].sum()
ch_delta = (ch_last - ch_prev).sort_values()

paid = traffic[(traffic['channel'] == '信息流投放') &
               (traffic['date'] >= '2024-08-05') & (traffic['date'] <= '2024-08-11')]
cvr = paid['paid_orders'].sum() / paid['uv'].sum()

print('【本周经营周报】')
print(f'1. 本周 GMV {gmv_last:,.0f} 元，环比 {delta/gmv_prev:+.1%}，差额 {delta:,.0f} 元。')
print(f'2. 渠道贡献：' + '，'.join(f'{k} {v:+,.0f}' for k, v in ch_delta.items()))
print(f'3. 信息流本周支付转化率 {cvr:.2%}，需排查承接链路。')
print('4. 动作：周一前完成落地页排查，周三补分设备漏斗，下周复盘 CVR。')
print('5. 请求：前端与投放各 1 人支持。')`,
        },
      ],
    },
  ],
  exercises,
};
