import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 1-1 ── */
  {
    id: 'biz-e-1-1-1',
    type: 'single',
    difficulty: 2,
    question:
      '「拾光优选」是一家家居生活品牌，目前处于增长期，老板准备用一句话定义公司未来一年的北极星指标。下面哪个选择最合理？',
    options: [
      { value: 'A', text: '累计注册用户数' },
      { value: 'B', text: '过去 90 天复购用户贡献的毛利额' },
      { value: 'C', text: '当月投放消耗金额' },
      { value: 'D', text: '商品 SKU 数量' },
    ],
    answer: 'B',
    explanation:
      '北极星指标要同时满足「反映用户价值」「可被团队影响」「不容易被短期动作刷高」。注册数可以被补贴刷高、投放消耗只是成本、SKU 数量不是价值。复购用户贡献毛利既体现了留存与复购，又扣掉了履约成本，能防止「赔本冲 GMV」。',
    relatedLessonId: 'biz-l-1-1',
    tags: ['北极星指标', '业务模型'],
  },
  {
    id: 'biz-e-1-1-2',
    type: 'multiple',
    difficulty: 2,
    question: '下面哪些属于对 GMV 的合理拆解？（多选）',
    options: [
      { value: 'A', text: 'GMV = UV × 支付转化率 × 客单价' },
      { value: 'B', text: 'GMV = 新客 GMV + 老客 GMV' },
      { value: 'C', text: 'GMV = 渠道 A GMV + 渠道 B GMV + 渠道 C GMV' },
      { value: 'D', text: 'GMV = 员工人数 × 平均加班时长' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '乘法拆解回答「哪个环节效率变了」，加法拆解回答「哪群人/哪个渠道贡献了变化」。D 与 GMV 没有稳定的业务因果关系，不能作为分析拆解。拆解的价值在于每一项都对应可执行的动作。',
    relatedLessonId: 'biz-l-1-1',
    tags: ['GMV', '指标拆解'],
  },
  {
    id: 'biz-e-1-1-3',
    type: 'fill',
    difficulty: 1,
    question: '补全电商增长恒等式：GMV = UV × ______ × ______。',
    blanks: [['CVR', '支付转化率', '转化率', 'cvr'], ['AOV', '客单价', 'aov']],
    explanation:
      'UV 是进店人数，CVR 是最终支付比例，AOV 是平均客单价。三者相乘近似等于 GMV。注意这是「近似」：取消、退款、跨天支付都会让恒等式有误差，所以还要用订单表校验。',
    relatedLessonId: 'biz-l-1-1',
    tags: ['GMV', '增长恒等式'],
  },
  {
    id: 'biz-e-1-1-4',
    type: 'code',
    difficulty: 2,
    question:
      '数据已预置为 users / orders / traffic / campaigns / spend。请计算 2024 年（order_date >= 2024-01-01）已完成订单的 GMV、订单数与客单价，分别赋给 gmv、order_count、aov。',
    starterCode: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]

gmv = ___
order_count = ___
aov = ___
(gmv, order_count, round(aov, 2))`,
    expectedOutput: 'GMV 约 2,562,699，订单 6,995 笔，客单价约 366.4',
    setupDataset: 'biz',
    tests: `assert 2_562_000 < gmv < 2_563_500, f'GMV 不对：{gmv}'
assert order_count == 6995, f'订单数不对：{order_count}'
assert 360 < aov < 372, f'客单价不对：{aov}'`,
    answer: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]
gmv = base['amount'].sum()
order_count = len(base)
aov = base['amount'].mean()
(gmv, order_count, round(aov, 2))`,
    explanation:
      '先过滤状态与时间，再做聚合。最常见的错误是先 sum 全表再筛时间，或者忘记排除取消/退款。客单价一定要用「实付金额 / 支付订单数」，而不是「商品原价 / 下单数」。',
    relatedLessonId: 'biz-l-1-1',
    tags: ['Python', 'GMV'],
  },
  {
    id: 'biz-e-1-1-5',
    type: 'open',
    difficulty: 3,
    question:
      '周一早上，运营总监在群里说：「最近 GMV 不太行，你帮我看看。」请写出你回复前必须先确认的 3 个问题，并说明每个问题会怎样改变后续分析。',
    referenceAnswer:
      '① 时间窗与对比基准：最近指哪段时间？对比的是上周、上月、去年同期还是目标值？不同基准会得出完全不同的结论。② GMV 口径：含不含取消/退款/运费？按下单时间还是支付时间？口径不同，跌幅可能相差几个百分点。③ 业务范围与决策指向：看的是全站还是某个渠道/品类？这次分析要支持什么决策（加预算、改产品、调价格）？没有决策指向的分析会无限扩张。补充可问：期间有没有大促、改版、投放调整、舆情等已知事件。',
    rubric: [
      { point: '至少写出时间窗/对比基准，并说明影响', score: 30 },
      { point: '至少写出 GMV 口径（状态、时间字段），并说明影响', score: 30 },
      { point: '问出决策指向或业务范围', score: 20 },
      { point: '主动追问期间已知事件（大促、改版、投放）', score: 20 },
    ],
    keywords: ['口径', '时间', '对比', '退款', '支付', '决策', '大促', '改版'],
    exemplar:
      '先确认三件事：①「最近」的时间窗和对比基准（近 7 天环比？同比？）；② GMV 是否含取消/退款、按支付时间还是下单时间；③ 这次要支持什么决策、看全站还是某个渠道。再补一句：这周有没有大促、改版或投放调整？确认完我再拆 UV、CVR、AOV。',
    explanation:
      '这道题考的是「需求澄清」而不是 SQL。能把模糊诉求翻译成有边界、有口径、有决策指向的问题，才说明你具备独立接项目的能力。',
    relatedLessonId: 'biz-l-1-1',
    tags: ['需求澄清', '沟通'],
  },

  /* ── 1-2 ── */
  {
    id: 'biz-e-1-2-1',
    type: 'single',
    difficulty: 2,
    question: 'orders 表里一行代表什么？',
    options: [
      { value: 'A', text: '一个用户' },
      { value: 'B', text: '一笔订单' },
      { value: 'C', text: '一件商品' },
      { value: 'D', text: '一次页面访问' },
    ],
    answer: 'B',
    explanation:
      'orders 是订单粒度：一行一笔订单，可能包含多件商品（items_count）。users 才是用户粒度，traffic 是「日期 × 渠道」粒度。分析前先确认粒度（grain），否则 join 之后会把订单金额重复计算。',
    relatedLessonId: 'biz-l-1-2',
    tags: ['数据粒度', '数据地图'],
  },
  {
    id: 'biz-e-1-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '把 orders 与 users 关联之前，应该检查哪些事情？（多选）',
    options: [
      { value: 'A', text: '关联键 user_id 在两张表里的类型与含义是否一致' },
      { value: 'B', text: 'users 侧 user_id 是否唯一（一对多还是多对多）' },
      { value: 'C', text: '两表是否都有 channel 字段，join 后会不会重名' },
      { value: 'D', text: '先把所有 NULL 行删掉再说' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'join 前要确认键、基数（one-to-one / many-to-one）和重名列。D 是典型的危险操作：静默删除 NULL 可能删掉大量有效订单，必须先量化缺失比例并判断缺失机制。',
    relatedLessonId: 'biz-l-1-2',
    tags: ['join', '数据粒度'],
  },
  {
    id: 'biz-e-1-2-3',
    type: 'fill',
    difficulty: 2,
    question:
      '一份合格的指标字典，至少应写清：指标名称、业务含义、计算公式、______、______、数据来源与负责人。',
    blanks: [['时间窗', '统计周期', '时间范围'], ['过滤条件', '筛选条件', '口径']],
    explanation:
      '没有时间窗和过滤条件的指标字典等于没写。比如「支付转化率」必须说明是自然月还是滚动 30 天、是否排除取消单、分母是 UV 还是访问次数。',
    relatedLessonId: 'biz-l-1-2',
    tags: ['指标字典', '口径'],
  },
  {
    id: 'biz-e-1-2-4',
    type: 'code',
    difficulty: 3,
    question:
      '请用 orders 与 users 计算 2024 年各「注册渠道」的已完成 GMV，按 GMV 降序排列，赋给 by_acq。注意 users 与 orders 都有 channel 字段，关联前先给 users 的渠道改名为 acq_channel。',
    starterCode: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]
u = users.rename(columns={'channel': 'acq_channel'})

merged = base.merge(u, on='user_id', how='___')
by_acq = merged.groupby('___')['amount'].sum().sort_values(ascending=False)
by_acq`,
    expectedOutput: '自然流量 > 信息流投放 > 私域 > 搜索',
    setupDataset: 'biz',
    tests: `assert abs(by_acq.sum() - 2_562_699) < 60, f'join 后 GMV 对不上：{by_acq.sum()}'
assert by_acq.index[0] == '自然流量', by_acq
assert by_acq.index[-1] == '搜索', by_acq`,
    answer: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]
u = users.rename(columns={'channel': 'acq_channel'})
merged = base.merge(u, on='user_id', how='left')
by_acq = merged.groupby('acq_channel')['amount'].sum().sort_values(ascending=False)
by_acq`,
    explanation:
      'users 的 channel 是「注册渠道」，orders 的 channel 是「下单渠道」，两者不是一回事。join 前必须重命名，否则 pandas 会生成 channel_x / channel_y，分析时极易拿错列。用 how="left" 可以保留订单，再检查是否有匹配不上的用户。',
    relatedLessonId: 'biz-l-1-2',
    tags: ['pandas', 'join', '渠道口径'],
  },
  {
    id: 'biz-e-1-2-5',
    type: 'sql',
    difficulty: 3,
    question:
      '使用 biz 数据集，查询 2024 年各城市的已完成订单数与 GMV（按 GMV 降序）。金额字段为 orders.amount，城市字段在 users 表。',
    dataset: 'biz',
    starterSql: `SELECT
  u.city,
  COUNT(*) AS order_count,
  ROUND(SUM(o.amount), 2) AS gmv
FROM orders o
JOIN users u ON ___
WHERE o.status = '已完成'
  AND o.order_date >= '2024-01-01'
GROUP BY u.city
ORDER BY gmv DESC;`,
    referenceSql: `SELECT
  u.city,
  COUNT(*) AS order_count,
  ROUND(SUM(o.amount), 2) AS gmv
FROM orders o
JOIN users u ON o.user_id = u.user_id
WHERE o.status = '已完成'
  AND o.order_date >= '2024-01-01'
GROUP BY u.city
ORDER BY gmv DESC;`,
    answer: `SELECT u.city, COUNT(*) AS order_count, ROUND(SUM(o.amount), 2) AS gmv
FROM orders o
JOIN users u ON o.user_id = u.user_id
WHERE o.status = '已完成' AND o.order_date >= '2024-01-01'
GROUP BY u.city
ORDER BY gmv DESC;`,
    explanation:
      '先过滤再聚合，能减少 join 的数据量。杭州在 2024 年 GMV 排名第一，这与它在 7 月试点「极速退款」有关，后续因果章节会专门验证。',
    relatedLessonId: 'biz-l-1-2',
    tags: ['SQL', 'join', '城市'],
  },

  /* ── 1-3 ── */
  {
    id: 'biz-e-1-3-1',
    type: 'single',
    difficulty: 2,
    question: '计算「经营 GMV」时，下面哪组订单最应该被排除？',
    options: [
      { value: 'A', text: '已取消、已退款、待支付' },
      { value: 'B', text: '来自信息流渠道的订单' },
      { value: 'C', text: '使用优惠券的订单' },
      { value: 'D', text: '金额低于 100 元的订单' },
    ],
    answer: 'A',
    explanation:
      'GMV 的常见口径是「已支付且未退款」的订单金额。取消、退款、待支付都不构成收入。渠道、优惠券、金额高低是分析维度，不应在口径层直接删掉，否则会扭曲结构分析。',
    relatedLessonId: 'biz-l-1-3',
    tags: ['GMV 口径', '数据质量'],
  },
  {
    id: 'biz-e-1-3-2',
    type: 'multiple',
    difficulty: 3,
    question: '一份订单数据交到你手上，下面哪些体检项必须做？（多选）',
    options: [
      { value: 'A', text: '主键/订单号是否重复' },
      { value: 'B', text: '状态分布与金额范围是否合理（负数、0.01 元）' },
      { value: 'C', text: '关键维度（渠道、城市、品类）缺失比例' },
      { value: 'D', text: '把异常值全部删掉，保证数据漂亮' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '体检的目的是「知道数据哪里不可信」，不是把数据改成好看的样子。异常值要标记、量化、判断原因，再决定剔除还是保留。直接删掉会掩盖上游故障。',
    relatedLessonId: 'biz-l-1-3',
    tags: ['数据质量', '数据体检'],
  },
  {
    id: 'biz-e-1-3-3',
    type: 'judge',
    difficulty: 2,
    question: '发现渠道字段有缺失时，直接调用 dropna() 删掉缺失行是最安全的做法。',
    answer: false,
    explanation:
      '错误。dropna() 会静默删除数据，可能导致分渠道 GMV 合计小于大盘，甚至让结论偏向某类用户。正确做法是先量化缺失比例、排查缺失机制（随机缺失还是系统性缺失），再决定回填、归入「未知」或剔除，并把处理写进质量报告。',
    relatedLessonId: 'biz-l-1-3',
    tags: ['缺失值', '数据质量'],
  },
  {
    id: 'biz-e-1-3-4',
    type: 'code',
    difficulty: 2,
    question:
      '对 orders 做一次体检：统计重复 order_id 数、渠道缺失数、已完成订单数，放进字典 report（键名分别为 dup、missing_channel、completed）。',
    starterCode: `report = {
    'dup': int(orders['order_id'].duplicated().sum()),
    'missing_channel': int(___),
    'completed': int(___),
}
report`,
    expectedOutput: "dup=0，missing_channel 约 116，completed=9641",
    setupDataset: 'biz',
    tests: `assert report['dup'] == 0, report
assert 100 < report['missing_channel'] < 140, report
assert report['completed'] == 9641, report`,
    answer: `report = {
    'dup': int(orders['order_id'].duplicated().sum()),
    'missing_channel': int(orders['channel'].isna().sum()),
    'completed': int((orders['status'] == '已完成').sum()),
}
report`,
    explanation:
      '体检报告要能回答「每条规则影响多少行」。渠道缺失约 1.2%，量不大但足以让分渠道合计比大盘少约 1%，汇报时必须解释差异，而不是假装没看见。',
    relatedLessonId: 'biz-l-1-3',
    tags: ['pandas', '数据质量'],
  },
  {
    id: 'biz-e-1-3-5',
    type: 'open',
    difficulty: 3,
    question:
      '请写一份 5 条以内的「订单数据质量报告」，每条包含：检查项、发现、影响、处理建议。场景：渠道缺失约 1.2%，存在取消/退款/待支付订单，未发现重复订单号。',
    referenceAnswer:
      '① 状态口径：约 10.7% 的订单为取消/退款/待支付，若直接 SUM(amount) 会虚增 GMV，处理：分析口径统一限定 status=已完成。② 渠道缺失：约 1.2% 的订单 channel 为空，导致分渠道 GMV 合计小于大盘约 1%，处理：先回溯埋点，无法补齐则显式归入「未知」，并在报告中披露。③ 订单号唯一性：未发现重复，通过。④ 金额范围：检查是否存在负数/0.01 元测试单，若无则通过；若发现则按用户与金额规则标记。⑤ 时间范围：确认无未来日期与跨年异常。结论：数据可用于分析，但渠道维度结论需注明 1.2% 未归属。',
    rubric: [
      { point: '每条都有「检查项 + 发现 + 影响 + 处理」四要素', score: 40 },
      { point: '量化了状态与缺失的影响', score: 25 },
      { point: '没有用「删掉」代替「解释」', score: 20 },
      { point: '给出可执行的后续动作（回溯/标记/披露）', score: 15 },
    ],
    keywords: ['状态', '退款', '缺失', '渠道', '影响', '未知', '口径'],
    exemplar:
      '订单状态：取消/退款/待支付约占 10.7%，直接求和多算 GMV，分析统一排除。渠道缺失：约 1.2%，分渠道合计会少约 1%，先回溯埋点，补不齐就归入未知并披露。订单号无重复；金额与日期未发现异常。结论：可用于分析，渠道结论需带 1.2% 未归属说明。',
    explanation:
      '质量报告是分析师的专业名片。它让业务方知道「哪些结论可以信、信到什么程度」，而不是给一个看似精确的数字。',
    relatedLessonId: 'biz-l-1-3',
    tags: ['数据质量', '报告'],
  },
];

export const bizCh1: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-1',
  title: '接手项目：业务、数据与口径',
  goal: '读懂业务与增长模型，画清数据地图，并把「能跑的数」变成「敢用的数」',
  lessons: [
    {
      id: 'biz-l-1-1',
      title: '业务全景与增长模型：先把生意看懂',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 用一句话说清「拾光优选」靠什么赚钱、钱从哪来、成本在哪；
- 写出至少两种 GMV 拆解方式，并说明各自适合回答什么问题；
- 为一个业务阶段选择北极星指标，而不是背一个万能指标；
- 看懂本课程四张核心表各自回答什么问题。

### 前置知识

学过 Pandas 基础（读表、筛选、聚合）即可；不要求统计学。

### 业务背景

「拾光优选」是一个家居生活品牌，2023 年成立，卖五类商品：家居、数码、服饰、食品、美妆。它没有线下门店，全部成交发生在自营商城与小程序里。流量来自四个渠道：

- **自然流量**：内容种草、SEO、老客口碑，成本低、复购好；
- **信息流投放**：抖音/小红书/腾讯广告，起量快、成本高、留存差；
- **私域**：企微社群、会员短信，复购最强；
- **搜索**：品牌词与品类词，意图明确但规模有限。

2024 年全站 GMV 约 256 万元，已完成订单 6,995 笔，客单价约 366 元。这个规模不大，但足够让你完整体验一次「从接需求到交付决策」的分析项目。

### 直觉理解

把生意想成一只浴缸：**进水**是新客与复购，**出水**是流失与退款，**水位**是 GMV。只看水位（GMV）不够，因为水位可能靠「加大进水」短期拉高，同时「出水」也在变大。分析师的工作，是找到那个既能抬高水位、又不会让水漏光的阀门。

### 核心概念与原理详解

## 1. 增长恒等式

最常用的乘法拆解是：

$$GMV \\approx UV \\times CVR \\times AOV$$

- **UV**：独立访客数，衡量「有多少人进来」；
- **CVR**：支付转化率，衡量「进来的人有多少最终付款」；
- **AOV**：客单价，衡量「付款的人平均花多少钱」。

它适合回答「效率问题」：GMV 跌了，是没人来、来了不买，还是买得更少？

第二种是加法拆解：

$$GMV = GMV_{新客} + GMV_{老客} = \\sum_{渠道} GMV_{渠道}$$

它适合回答「结构问题」：到底是哪群人、哪个渠道贡献了变化？

第三种是漏斗拆解：

$$UV \\rightarrow 访问 \\rightarrow 详情 \\rightarrow 加购 \\rightarrow 结算 \\rightarrow 支付$$

它适合回答「环节问题」：转化率掉在哪一步，是商品页、购物车还是支付？

> 三种拆解不是互相替代，而是三层镜头：先用加法看「谁变了」，再用乘法看「哪个效率变了」，最后用漏斗看「具体卡在哪」。

## 2. 北极星指标不是万能指标

北极星指标要满足三个条件：

1. **反映用户价值**：用户越满意，指标越高；
2. **可被团队影响**：产品、运营、投放的动作能作用在它上面；
3. **不易被短期刷高**：补贴、刷单、买量不能轻易把它做漂亮。

对「拾光优选」这种客单价不低、复购重要的品牌，**过去 90 天复购用户贡献的毛利额**比 GMV 更合适。它同时约束了留存、复购与成本，能防止「赔本冲 GMV」。

注意：北极星指标是「公司阶段」的函数。早期验证 PMF 时可能看复购率，扩张期可能看新增付费用户，成熟期可能看毛利。不要迷信某个固定答案。

## 3. 四张表就是一张业务地图

| 表 | 粒度 | 回答什么问题 | 关键字段 |
| --- | --- | --- | --- |
| users | 一行一个用户 | 用户从哪来、在哪个城市、什么设备 | user_id, signup_date, channel, city |
| orders | 一行一笔订单 | 谁在什么时候买了什么、付了多少钱 | order_id, user_id, order_date, status, amount |
| traffic | 一行 = 日期 × 渠道 | 每个渠道每天来了多少人、走到哪一步 | date, channel, uv, paid_orders, gmv |
| campaigns | 一行一场活动 | 大促的周期、预算与目标人群 | campaign_id, start_date, end_date, budget |
| spend | 一行 = 月份 × 渠道 | 每个渠道每月花了多少市场费用 | month, channel, spend |

> 注意 orders 与 users 都有 channel，但含义不同：users.channel 是**注册渠道**，orders.channel 是**下单渠道**。同一个用户可以注册于信息流、复购于私域。混用这两个字段，是新手最常见的口径事故。

<BizWorkflowDemo />

### 示例：先看规模，再算大盘

下面的代码读取四张表，确认时间范围与规模，并计算 2024 年的 GMV、订单数与客单价。运行后你会看到：数据覆盖 2023-01 到 2024-12，共 6,000 位用户、约 1.07 万笔订单。

### 常见误区

- **把 GMV 当收入**：GMV 含商品原价与未履约部分，收入要扣退款、折扣与成本。
- **只看大盘**：大盘持平可能掩盖某个渠道的崩塌，第八章式的「辛普森悖论」每天都在发生。
- **指标越多越好**：一页看板超过 12 个指标，读者就什么都记不住。

### 本节交付物

一张「业务与指标地图」：写出公司的北极星指标、两种 GMV 拆解、四张表各自回答的问题。下一节我们把它落成正式的指标字典。
`,
      tips: [
        { kind: 'interview', text: '面试被问「怎么分析 GMV 下降」，先问口径与时间窗，再给出「加法→乘法→漏斗」三层拆解，最后落到可执行动作。上来就写 SQL 是减分项。' },
        { kind: 'pitfall', text: 'GMV 不等于收入。用 GMV 算 LTV、算 ROI、算毛利，都会系统性高估。' },
        { kind: 'note', text: '北极星指标要跟着公司阶段变。能解释「为什么这个阶段选它」，比记住某个标准答案更重要。' },
      ],
      demos: [
        {
          title: '认识数据：规模、时间范围与 2024 大盘',
          lang: 'python',
          setupDataset: 'biz',
          code: `print('users     ', users.shape)
print('orders    ', orders.shape)
print('traffic   ', traffic.shape)
print('campaigns ', campaigns.shape)
print('spend     ', spend.shape)
print('日期范围  ', orders['order_date'].min().date(), '~', orders['order_date'].max().date())

base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]
gmv = base['amount'].sum()
aov = base['amount'].mean()
print(f'2024 GMV = {gmv:,.0f} 元')
print(f'2024 订单 = {len(base):,} 笔')
print(f'2024 客单价 = {aov:,.1f} 元')

base.groupby(base['order_date'].dt.month)['amount'].sum().round(0)`,
        },
      ],
    },
    {
      id: 'biz-l-1-2',
      title: '数据地图与指标字典：让三个人算出同一个数',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 说清四张表的粒度与关联方式，避免 join 后重复计数；
- 写出一份可以直接交给同事的指标字典；
- 区分「注册渠道」与「下单渠道」，并解释为什么不能混用；
- 用 SQL / Pandas 完成一次安全的多表关联。

### 前置知识

上一节的增长恒等式；Pandas 的 merge 或 SQL 的 JOIN。

### 业务背景

你刚接手项目，运营、财务、BI 三个人报了三个不同的「8 月 GMV」：运营说 21.4 万，财务说 20.2 万，BI 看板说 22.1 万。老板问：到底哪个是真的？

这不是谁算错了，而是三个人用了三套口径：运营按下单时间、含未支付；财务按支付时间、扣退款；BI 按自然月、排除测试单。**在口径对齐之前，任何「洞察」都是沙滩上的城堡。**

### 直觉理解

数据表像乐高积木：每张表有自己的「颗粒度」。users 是「人」，orders 是「单」，traffic 是「天 × 渠道」。把不同颗粒度的表拼在一起时，必须先想清楚「拼完之后一行代表什么」，否则一笔订单会因为 join 到多个用户属性而变成多行。

### 核心概念与原理详解

## 1. 粒度（grain）是第一原则

拿到任何一张表，先问：**一行代表什么？**

- users：一行一个 user_id，user_id 唯一；
- orders：一行一个 order_id，order_id 唯一；
- traffic：一行一个「日期 + 渠道」，联合唯一；
- campaigns：一行一个 campaign_id。

如果 orders 与 users 是「多对一」，join 后行数应该不变。如果行数变多，说明 users 侧 user_id 不唯一，或者你误用了多对多关系。**join 前后各数一次行数**，是最便宜的防错手段。

## 2. 事实表与维度表

- **事实表**：记录「发生了什么」，通常是订单、流量、曝光，行数多、可累加；
- **维度表**：记录「是谁、在哪、什么属性」，通常是用户、商品、城市，行数少、用于切片。

orders 是事实表，users 是维度表。分析时先用事实表确定口径与指标，再 join 维度表做分组。不要反过来从维度表出发去「找订单」，否则容易漏掉未匹配的行。

## 3. 指标字典的六个字段

一份能落地的指标字典，至少包含：

| 字段 | 示例 |
| --- | --- |
| 指标名称 | 支付 GMV |
| 业务含义 | 已支付且未退款的订单金额，反映真实成交规模 |
| 计算公式 | SUM(orders.amount) WHERE status='已完成' |
| 时间窗 | 自然月，按 order_date 归属 |
| 过滤条件 | 排除测试账号、金额 ≤ 0、未来日期 |
| 数据来源与负责人 | dwd.orders / 数据组张三 |

再加两列会更好：**边界案例**（跨月退款算哪个月）与**已知问题**（渠道缺失约 1.2%）。

## 4. 渠道口径：注册渠道 ≠ 下单渠道

- users.channel：用户第一次注册时来自哪里，用于评估**获客质量**；
- orders.channel：这一笔订单实际发生在哪个渠道，用于评估**成交效率**。

一个用户可能注册于信息流、后来在私域复购。用注册渠道分析 GMV，会把私域复购算到信息流头上；用下单渠道分析获客成本，又会把自然复购算成投放成果。**问什么，用什么口径**，并在报告里写清楚。

## 5. 安全 join 的四步检查

1. 键的类型与含义是否一致（user_id 都是整数吗？）；
2. 右表键是否唯一（用 duplicated().sum() 检查是否为 0）；
3. 是否有重名列（channel、city 可能两边都有）；
4. join 后行数与金额是否守恒（left join 不应增加行数）。

### 示例：join 前后对账

下面的代码把 orders 与 users 关联，先看行数是否守恒，再分别用「注册渠道」和「下单渠道」统计 2024 GMV。你会发现两个口径的结果不同，而且分渠道合计会因为渠道缺失略小于大盘。

### 常见误区

- **join 后直接 sum**：一对多会把金额放大数倍；
- **用注册渠道解释复购**：归因会严重错位；
- **指标字典只写名字**：没有时间窗与过滤条件，等于没写。

### 本节交付物

指标字典 v1（至少覆盖 GMV、订单数、AOV、支付转化率、复购率），以及一张「表关系与粒度」说明图。
`,
      tips: [
        { kind: 'pitfall', text: '两表都有 channel 时直接 merge，pandas 会生成 channel_x / channel_y。分析时随手取一个，往往就是错的。' },
        { kind: 'interview', text: '被问「如何保证数据准确」，答「粒度检查 + join 前后行数/金额守恒 + 与大盘对账」，比说「我很细心」有说服力。' },
        { kind: 'leak', text: '指标字典要写「已知问题」。渠道缺失 1.2% 这种信息不写，下一次汇报一定有人问为什么分渠道加起来不等于大盘。' },
      ],
      demos: [
        {
          title: '安全关联：行数守恒与两种渠道口径',
          lang: 'python',
          setupDataset: 'biz',
          code: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')]
print('orders 行数       ', len(base))
print('users 中 user_id 唯一', users['user_id'].is_unique)

u = users.rename(columns={'channel': 'acq_channel', 'city': 'user_city'})
merged = base.merge(u, on='user_id', how='left')
print('merge 后行数      ', len(merged))
print('金额是否守恒      ', round(merged['amount'].sum(), 2) == round(base['amount'].sum(), 2))

print('\\n按注册渠道：')
print(merged.groupby('acq_channel')['amount'].sum().sort_values(ascending=False).round(0))
print('\\n按下单渠道：')
print(base.groupby('channel')['amount'].sum().sort_values(ascending=False).round(0))
`,
        },
      ],
    },
    {
      id: 'biz-l-1-3',
      title: '数据体检：先对平，再谈洞察',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 识别重复、状态、测试单、缺失、异常金额五类常见脏数据；
- 用「总量、分渠道、时间序列」三件套把明细与看板对平；
- 写出一份让业务方知道「该信到什么程度」的质量报告；
- 理解为什么「静默清洗」比脏数据更危险。

### 前置知识

粒度与 join；Pandas 的基本筛选与聚合。

### 业务背景

你算出 8 月 GMV 是 20.2 万，BI 看板是 22.1 万，差 1.9 万。运营说「看板是准的」，财务说「你们都没扣退款」。你打开明细，发现：

- 同一笔订单出现两次（上游重跑）；
- 有 3 个测试账号，金额 0.01 元；
- 约 1.2% 的订单渠道为空；
- 有负数金额的退款冲正单；
- 有 1 笔 2025 年的未来日期。

这就是真实世界。**分析师的第一个交付物不是洞察，而是一份能解释差异的对账表。**

### 直觉理解

把数据想成自来水：上游管道破了，你在下游加再好的过滤器，也只能得到「看起来干净」的水。正确顺序是：先找到漏点（质量规则），再决定是修补（回填）、隔离（标记）还是放掉（剔除），并记录每一步损失了多少水量。

### 核心概念与原理详解

## 1. 五类高频脏数据

| 类型 | 典型表现 | 对指标的影响 | 处理原则 |
| --- | --- | --- | --- |
| 重复 | 同一 order_id 多行 | GMV、订单数虚增 | 按主键去重，保留最新/最完整一行 |
| 状态 | 取消、退款、待支付混入 | GMV 虚增，转化率虚高 | 明确口径，只保留已完成 |
| 测试 | 内部账号、0.01 元单 | 客单价、转化率被污染 | 用账号白名单/金额阈值标记 |
| 缺失 | 渠道、城市为空 | 分渠道合计小于大盘 | 回溯、归入未知、披露比例 |
| 异常 | 负数、极大值、未来日期 | 均值与分布失真 | 标记复核，不盲目删除 |

## 2. 对平三件套

1. **总量对平**：明细 SUM 与看板总额差多少？差异由哪些规则解释？
2. **分渠道对平**：每个渠道的差异是否一致？某个渠道差异特别大，通常是该渠道埋点有问题。
3. **时间序列对平**：差异是每天都存在，还是某几天突然出现？突然出现往往对应一次上游发布或重跑。

把三件套做成一张表，差异就從「玄学」变成「可解释的金额」。

## 3. 质量报告的写法

每条发现都要有四个要素：

- **检查项**：我查了什么；
- **发现**：数据长什么样（带数字）；
- **影响**：会让哪个指标偏多少；
- **处理**：回填 / 标记 / 剔除 / 披露。

> 最危险的一句话是「我已经清洗过了」。没有量化、没有记录、没有披露的清洗，等于把问题藏起来。

<DataQualityDemo />

### 示例：对本课程数据做一次体检

下面的代码会检查重复订单号、渠道缺失、状态分布与金额异常。你会看到：这份数据没有重复订单号，但有约 1.2% 的渠道缺失；已完成订单 9,641 笔。请把每个数字都写进质量报告。

### 常见误区

- **先 dropna 再分析**：可能删掉 30% 的新客，结论直接偏向老客；
- **把异常值当脏数据**：大额订单可能是真实的企业采购，删掉会低估客单价；
- **只对总量不对结构**：总量对上了，分渠道可能仍然错得离谱。

### 本节交付物

一页「数据质量报告」：五类检查、影响金额、处理方式、剩余风险。它是后面所有分析的地基。
`,
      tips: [
        { kind: 'pitfall', text: 'pandas 的 dropna() 默认删除「任意列缺失」的行。渠道缺失 1.2%，一 drop 就可能把某些渠道的样本删光。' },
        { kind: 'note', text: '对账差异要精确到金额与行数。说「差不多」的分析师，很难获得业务方信任。' },
        { kind: 'interview', text: '面试常问「数据不准怎么办」。答「总量/分渠道/时间三件套 + 差异归因表 + 披露剩余风险」，是成熟分析师的信号。' },
      ],
      demos: [
        {
          title: '订单体检：重复、缺失、状态与异常金额',
          lang: 'python',
          setupDataset: 'biz',
          code: `print('订单总数        ', len(orders))
print('重复 order_id   ', orders['order_id'].duplicated().sum())
print('渠道缺失        ', orders['channel'].isna().sum(), f"({orders['channel'].isna().mean():.2%})")
print('\\n状态分布：')
print(orders['status'].value_counts())
print('\\n金额异常（<=1 元）', (orders['amount'] <= 1).sum())
print('负数金额          ', (orders['amount'] < 0).sum())
print('未来日期          ', (orders['order_date'] > '2024-12-31').sum())

clean = orders[(orders['status'] == '已完成') & (orders['amount'] > 0)]
print(f'\\n原始流水   {orders["amount"].sum():,.0f} 元')
print(f'仅保留已完成 {clean["amount"].sum():,.0f} 元')
print(f'差异       {orders["amount"].sum() - clean["amount"].sum():,.0f} 元')`,
        },
      ],
    },
  ],
  exercises,
};
