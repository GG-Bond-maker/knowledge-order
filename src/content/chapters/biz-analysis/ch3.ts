import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 3-1 ── */
  {
    id: 'biz-e-3-1-1',
    type: 'single',
    difficulty: 3,
    question:
      '信息流投放 7 月与 8 月的漏斗数据显示：UV→访问、访问→详情、详情→加购、加购→结算的转化率几乎不变，但「结算→支付」从 56.5% 跌到 36.0%。最应该优先排查的是？',
    options: [
      { value: 'A', text: '投放素材与定向' },
      { value: 'B', text: '支付页面、支付渠道与风控拦截' },
      { value: 'C', text: '商品详情页文案' },
      { value: 'D', text: '自然搜索关键词' },
    ],
    answer: 'B',
    explanation:
      '前四步转化率稳定，说明流量质量、商品页与购物车都没坏；唯一显著恶化的是「进入结算后没有完成支付」。这指向支付页报错、支付渠道限额、风控误拦、运费/优惠计算异常等。继续优化素材只会把更多人送进同一个坏掉的支付环节。',
    relatedLessonId: 'biz-l-3-1',
    tags: ['漏斗分析', '支付转化率'],
  },
  {
    id: 'biz-e-3-1-2',
    type: 'multiple',
    difficulty: 3,
    question: '做漏斗分析时，下面哪些做法是正确的？（多选）',
    options: [
      { value: 'A', text: '统一时间窗与去重口径（同一用户同一环节只算一次）' },
      { value: 'B', text: '同时看绝对流失人数与相对转化率' },
      { value: 'C', text: '分渠道/设备/新老客分别看，避免辛普森悖论' },
      { value: 'D', text: '只关注转化率最低的那一步，不必看流失人数' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 是常见误区：转化率最低的一步，流失人数可能很少；优先级应同时考虑「流失量」与「可改善空间」。另外，漏斗必须统一时间窗与去重口径，否则各环节人数不可比。',
    relatedLessonId: 'biz-l-3-1',
    tags: ['漏斗分析', '优先级'],
  },
  {
    id: 'biz-e-3-1-3',
    type: 'fill',
    difficulty: 2,
    question:
      '漏斗环节的优先级，通常用「该环节流失人数 × ______」来估算，而不是只看转化率最低。',
    blanks: [['可改善空间', '提升空间', '改善幅度', '可提升比例']],
    explanation:
      '一个环节转化率 20%、流失 80 人，最多只能挽回一部分；另一个环节转化率 60%、流失 1,000 人，改善 5 个点就能带来 50 单。优先级要算「绝对增量」，而不是「比率难看」。',
    relatedLessonId: 'biz-l-3-1',
    tags: ['漏斗分析', '优先级'],
  },
  {
    id: 'biz-e-3-1-4',
    type: 'code',
    difficulty: 4,
    question:
      '计算信息流投放 7 月与 8 月的五段环节转化率（uv→visits、visits→detail、detail→cart、cart→checkout、checkout→paid），找出两个月差值最小（恶化最多）的环节，赋给 worst_stage。',
    starterCode: `def stage_rates(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    s = rows[['uv', 'visits', 'detail_views', 'add_carts', 'checkouts', 'paid_orders']].sum()
    return {
        'uv→visits': s['visits'] / s['uv'],
        'visits→detail': s['detail_views'] / s['visits'],
        'detail→cart': s['add_carts'] / s['detail_views'],
        'cart→checkout': s['checkouts'] / s['add_carts'],
        'checkout→paid': s['paid_orders'] / s['checkouts'],
    }

r_jul = stage_rates('2024-07')
r_aug = stage_rates('2024-08')
worst_stage = ___
(r_jul, r_aug, worst_stage)`,
    expectedOutput: 'worst_stage = checkout→paid，7 月约 56.5%，8 月约 36.0%',
    setupDataset: 'biz',
    tests: `assert worst_stage == 'checkout→paid', worst_stage
assert 0.54 < r_jul['checkout→paid'] < 0.59, r_jul
assert 0.33 < r_aug['checkout→paid'] < 0.39, r_aug
assert abs(r_jul['uv→visits'] - r_aug['uv→visits']) < 0.01`,
    answer: `def stage_rates(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    s = rows[['uv', 'visits', 'detail_views', 'add_carts', 'checkouts', 'paid_orders']].sum()
    return {
        'uv→visits': s['visits'] / s['uv'],
        'visits→detail': s['detail_views'] / s['visits'],
        'detail→cart': s['add_carts'] / s['detail_views'],
        'cart→checkout': s['checkouts'] / s['add_carts'],
        'checkout→paid': s['paid_orders'] / s['checkouts'],
    }

r_jul = stage_rates('2024-07')
r_aug = stage_rates('2024-08')
worst_stage = min(r_aug, key=lambda k: r_aug[k] - r_jul[k])
(r_jul, r_aug, worst_stage)`,
    explanation:
      '按「两个月差值」找恶化最多的环节，比直接看最低转化率更准确。结果是 checkout→paid 恶化约 20 个百分点，其他环节基本不变。下一步应分设备、支付方式、地区继续下钻，并检查同期是否有支付通道或风控策略变更。',
    relatedLessonId: 'biz-l-3-1',
    tags: ['Python', '漏斗分析'],
  },
  {
    id: 'biz-e-3-1-5',
    type: 'sql',
    difficulty: 3,
    question:
      '使用 biz 数据集，查询 2024 年各渠道的漏斗汇总：UV、访问、详情、加购、结算、支付，以及支付转化率（paid_orders / uv，保留 4 位小数），按支付转化率降序。',
    dataset: 'biz',
    starterSql: `SELECT
  channel,
  SUM(uv) AS uv,
  SUM(visits) AS visits,
  SUM(detail_views) AS detail_views,
  SUM(add_carts) AS add_carts,
  SUM(checkouts) AS checkouts,
  SUM(paid_orders) AS paid_orders,
  ROUND(1.0 * SUM(paid_orders) / SUM(uv), 4) AS cvr
FROM traffic
WHERE date >= '2024-01-01'
GROUP BY channel
ORDER BY cvr DESC;`,
    referenceSql: `SELECT
  channel,
  SUM(uv) AS uv,
  SUM(visits) AS visits,
  SUM(detail_views) AS detail_views,
  SUM(add_carts) AS add_carts,
  SUM(checkouts) AS checkouts,
  SUM(paid_orders) AS paid_orders,
  ROUND(1.0 * SUM(paid_orders) / SUM(uv), 4) AS cvr
FROM traffic
WHERE date >= '2024-01-01'
GROUP BY channel
ORDER BY cvr DESC;`,
    explanation:
      '2024 年私域支付转化率最高（约 0.57%），搜索最低（约 0.27%）。但「转化率高」不等于「规模大」：自然流量的 UV 是私域的 2.8 倍，GMV 仍是第一。渠道评估要同时看效率与规模。',
    relatedLessonId: 'biz-l-3-1',
    tags: ['SQL', '漏斗', '渠道'],
  },

  /* ── 3-2 ── */
  {
    id: 'biz-e-3-2-1',
    type: 'single',
    difficulty: 3,
    question:
      '2024 年数码品类贡献了约 41.5% 的 GMV，但只贡献约 30.7% 的毛利；服饰贡献约 20.0% 的 GMV，却贡献约 25.4% 的毛利。下面哪个判断最合理？',
    options: [
      { value: 'A', text: '数码 GMV 最高，应把全部资源投给数码' },
      { value: 'B', text: '数码是规模担当，服饰是利润担当，资源分配应同时看规模与毛利' },
      { value: 'C', text: '服饰 GMV 低，应该砍掉' },
      { value: 'D', text: 'GMV 与毛利无关，不用一起看' },
    ],
    answer: 'B',
    explanation:
      '数码客单价高、GMV 占比大，但成本率也高；服饰 GMV 占比低，毛利率却接近 55%。只按 GMV 分配资源，会系统性低估高毛利品类。正确做法是同时看 GMV、毛利、增速与战略价值，再决定投放、选品与库存。',
    relatedLessonId: 'biz-l-3-2',
    tags: ['品类结构', '毛利'],
  },
  {
    id: 'biz-e-3-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '选择分群维度时，应该优先满足哪些条件？（多选）',
    options: [
      { value: 'A', text: '可行动：不同群对应不同策略' },
      { value: 'B', text: '可解释：业务方能理解群的含义' },
      { value: 'C', text: '样本足够：每群有统计意义，避免小样本噪声' },
      { value: 'D', text: '维度越多越好，最好一次拆 10 个维度' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '分群的目的是「差异化行动」，不是把数据切碎。维度爆炸会带来多重比较与小样本噪声，最后每个格子都「显著」但都不可信。先按业务假设选 2–3 个维度，再逐步下钻。',
    relatedLessonId: 'biz-l-3-2',
    tags: ['分群', '下钻'],
  },
  {
    id: 'biz-e-3-2-3',
    type: 'fill',
    difficulty: 2,
    question:
      '新客与老客的分界通常用「该用户的 ______ 订单日期」来定义；分析新客质量时，除了 GMV，还应看 ______ 与复购率。',
    blanks: [['第一笔', '首单', '首次', '最早'], ['客单价', '留存', 'AOV', '二单率']],
    explanation:
      '新客指在统计窗口内完成首单的用户；老客是此前已有完成订单的用户。只看新客 GMV 会忽略「买一次就走」的问题，必须结合客单价、次月留存/二单率一起评估获客质量。',
    relatedLessonId: 'biz-l-3-2',
    tags: ['新老客', '口径'],
  },
  {
    id: 'biz-e-3-2-4',
    type: 'code',
    difficulty: 4,
    question:
      '计算 2024 年各品类的订单数、GMV、毛利（amount - cost）、GMV 占比与毛利占比，按 GMV 降序，赋给 cat。',
    starterCode: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['gross_profit'] = base['amount'] - base['cost']

cat = base.groupby('category').agg(
    orders=('order_id', 'count'),
    gmv=('amount', 'sum'),
    gp=('gross_profit', 'sum'),
)
cat['gmv_share'] = ___
cat['gp_share'] = ___
cat.sort_values('gmv', ascending=False)`,
    expectedOutput: '数码 GMV 占比约 41.5%、毛利占比约 30.7%；服饰毛利占比高于 GMV 占比',
    setupDataset: 'biz',
    tests: `assert abs(cat.loc['数码', 'gmv_share'] - 0.415) < 0.01, cat
assert abs(cat.loc['数码', 'gp_share'] - 0.307) < 0.01, cat
assert cat.loc['服饰', 'gp_share'] > cat.loc['服饰', 'gmv_share'], cat
assert abs(cat['gmv_share'].sum() - 1) < 1e-9`,
    answer: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['gross_profit'] = base['amount'] - base['cost']

cat = base.groupby('category').agg(
    orders=('order_id', 'count'),
    gmv=('amount', 'sum'),
    gp=('gross_profit', 'sum'),
)
cat['gmv_share'] = cat['gmv'] / cat['gmv'].sum()
cat['gp_share'] = cat['gp'] / cat['gp'].sum()
cat.sort_values('gmv', ascending=False)`,
    explanation:
      '这张表能直接支撑三个决策：数码负责规模与拉新，服饰负责利润，家居是两者的平衡项。只看 GMV 会把资源过度压到低毛利品类；只看毛利率又会忽略规模效应。',
    relatedLessonId: 'biz-l-3-2',
    tags: ['Python', '品类', '毛利'],
  },
  {
    id: 'biz-e-3-2-5',
    type: 'sql',
    difficulty: 4,
    question:
      '使用 biz 数据集，计算 2024 年新客与老客的订单数、GMV 与客单价。新客定义为「该用户在 2024 年内的第一笔已完成订单就是当前订单」，老客为其余。结果按客单价降序。',
    dataset: 'biz',
    starterSql: `WITH first_order AS (
  SELECT user_id, MIN(order_date) AS first_date
  FROM orders
  WHERE status = '已完成'
  GROUP BY user_id
)
SELECT
  CASE WHEN o.order_date = f.first_date THEN '新客' ELSE '老客' END AS segment,
  COUNT(*) AS order_count,
  ROUND(SUM(o.amount), 2) AS gmv,
  ROUND(AVG(o.amount), 2) AS aov
FROM orders o
JOIN first_order f ON ___
WHERE o.status = '已完成'
  AND o.order_date >= '2024-01-01'
GROUP BY segment
ORDER BY aov DESC;`,
    referenceSql: `WITH first_order AS (
  SELECT user_id, MIN(order_date) AS first_date
  FROM orders
  WHERE status = '已完成'
  GROUP BY user_id
)
SELECT
  CASE WHEN o.order_date = f.first_date THEN '新客' ELSE '老客' END AS segment,
  COUNT(*) AS order_count,
  ROUND(SUM(o.amount), 2) AS gmv,
  ROUND(AVG(o.amount), 2) AS aov
FROM orders o
JOIN first_order f ON o.user_id = f.user_id
WHERE o.status = '已完成'
  AND o.order_date >= '2024-01-01'
GROUP BY segment
ORDER BY aov DESC;`,
    answer: `WITH first_order AS (
  SELECT user_id, MIN(order_date) AS first_date
  FROM orders WHERE status = '已完成' GROUP BY user_id
)
SELECT
  CASE WHEN o.order_date = f.first_date THEN '新客' ELSE '老客' END AS segment,
  COUNT(*) AS order_count,
  ROUND(SUM(o.amount), 2) AS gmv,
  ROUND(AVG(o.amount), 2) AS aov
FROM orders o
JOIN first_order f ON o.user_id = f.user_id
WHERE o.status = '已完成' AND o.order_date >= '2024-01-01'
GROUP BY segment
ORDER BY aov DESC;`,
    explanation:
      '窗口函数或 CTE + MIN 是新老客分析的标准写法。注意 first_order 必须基于全历史计算，不能只取 2024 年，否则 2023 年已购用户会被误判为新客。',
    relatedLessonId: 'biz-l-3-2',
    tags: ['SQL', '新老客', 'CTE'],
  },

  /* ── 3-3 ── */
  {
    id: 'biz-e-3-3-1',
    type: 'single',
    difficulty: 3,
    question:
      '7 月到 8 月，信息流 GMV -13,418，自然流量 -5,801，私域 +7,457，搜索 +7,913，整体 GMV 仅 -4,031。下面哪个结论最准确？',
    options: [
      { value: 'A', text: '大盘基本稳定，没有任何问题' },
      { value: 'B', text: '信息流是最大负贡献，但被私域与搜索的增长掩盖；应单独诊断信息流' },
      { value: 'C', text: '私域与搜索增长说明全站用户质量提升' },
      { value: 'D', text: '自然流量的下降可以忽略' },
    ],
    answer: 'B',
    explanation:
      '加法归因显示：信息流 -1.34 万是最大负贡献，私域 +0.75 万、搜索 +0.79 万对冲了大盘。大盘稳定不代表结构健康；信息流的效率问题会持续侵蚀预算回报，必须单独诊断，同时评估私域/搜索的增长是否可持续。',
    relatedLessonId: 'biz-l-3-3',
    tags: ['加法归因', '结构'],
  },
  {
    id: 'biz-e-3-3-2',
    type: 'multiple',
    difficulty: 3,
    question: '做贡献度归因时，下面哪些是必须说明的？（多选）',
    options: [
      { value: 'A', text: '归因方法（加法/乘法/Shapley）与替换顺序' },
      { value: 'B', text: '口径与时间窗' },
      { value: 'C', text: '结论的证据等级（相关还是因果）' },
      { value: 'D', text: '把贡献最大的渠道直接认定为「原因」' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      '贡献度是「数学分解」，不是「因果证明」。D 把贡献误当因果，是汇报中最危险的跳跃。说清方法、口径与证据等级，才能让结论经得起追问。',
    relatedLessonId: 'biz-l-3-3',
    tags: ['归因', '证据等级'],
  },
  {
    id: 'biz-e-3-3-3',
    type: 'fill',
    difficulty: 2,
    question:
      '加法归因的闭合条件是：各渠道 GMV 变化之和等于 ______；若存在「未知渠道」或口径差异，差额必须先解释，否则归因不闭合。',
    blanks: [['总 GMV 变化', 'GMV总变化', '总变化', 'ΔGMV']],
    explanation:
      '加法归因看起来简单，但渠道缺失、退款归属、跨月订单都会让「各渠道变化之和 ≠ 总变化」。先对平再归因，是专业与业余的分界线。',
    relatedLessonId: 'biz-l-3-3',
    tags: ['加法归因', '对账'],
  },
  {
    id: 'biz-e-3-3-4',
    type: 'code',
    difficulty: 3,
    question:
      '计算 7 月与 8 月各渠道的 GMV 变化（8 月 - 7 月），按变化额升序排列，赋给 ch_delta；并计算总变化 total_delta。',
    starterCode: `base = orders[orders['status'] == '已完成']

def month_channel(mm):
    rows = base[base['order_date'].dt.strftime('%Y-%m') == mm]
    return rows.groupby('channel')['amount'].sum()

jul = month_channel('2024-07')
aug = month_channel('2024-08')
ch_delta = ___
total_delta = ___
ch_delta.sort_values()`,
    expectedOutput: '信息流投放约 -13,418，自然流量约 -5,801，私域 +7,457，搜索 +7,913',
    setupDataset: 'biz',
    tests: `assert abs(ch_delta.get('信息流投放', 0) + 13418) < 50, ch_delta
assert ch_delta.get('私域', 0) > 7000, ch_delta
assert ch_delta.get('搜索', 0) > 7000, ch_delta
assert abs(total_delta + 4031) < 50, total_delta
assert abs(ch_delta.sum() - total_delta) < 1, '各渠道变化之和应等于总变化'`,
    answer: `base = orders[orders['status'] == '已完成']

def month_channel(mm):
    rows = base[base['order_date'].dt.strftime('%Y-%m') == mm]
    return rows.groupby('channel')['amount'].sum()

jul = month_channel('2024-07')
aug = month_channel('2024-08')
ch_delta = (aug - jul).fillna(0)
total_delta = ch_delta.sum()
ch_delta.sort_values()`,
    explanation:
      'fillna(0) 处理「某月某渠道没有订单」的情况，否则相减会产生 NaN。注意这里 groupby 会把 NULL 渠道排除；若要闭合，需要把缺失渠道显式归入「未知」再比较，这是上一章质量披露的延续。',
    relatedLessonId: 'biz-l-3-3',
    tags: ['Python', '加法归因'],
  },
  {
    id: 'biz-e-3-3-5',
    type: 'open',
    difficulty: 4,
    question:
      '请基于以下证据写一份诊断结论（200 字以内）：信息流 8 月 GMV -24%；UV 持平；CVR 从 0.55% 跌到 0.34%；漏斗前四步稳定，checkout→paid 从 56.5% 跌到 36.0%；同期自然流量 -5,801、私域 +7,457、搜索 +7,913。要求包含：主因、证据、3 个待验证假设、下一步动作。',
    referenceAnswer:
      '主因：信息流支付环节故障导致 CVR 腰斩，GMV -24%；大盘靠私域/搜索增长掩盖。证据：UV 持平、前四步转化稳定、checkout→paid 下降约 20pp。假设：①支付页/收银台某版本报错；②某支付通道限额或被风控误拦；③8 月新客中低信任人群占比上升（可由分设备/支付方式验证）。下一步：按设备、支付方式、地区拆分支付失败率；拉取支付网关日志与前端错误监控；对 8 月改版做回滚对照。若确认为技术故障，修复后按受影响订单量估算可挽回 GMV。',
    rubric: [
      { point: '主因定位到支付环节，而不是笼统说「转化下降」', score: 30 },
      { point: '用数据证据支撑（UV、前四步、checkout→paid）', score: 25 },
      { point: '给出 3 个可验证假设，且指向不同机制', score: 25 },
      { point: '下一步动作具体、可执行、有验证方式', score: 20 },
    ],
    keywords: ['支付', 'checkout', 'CVR', 'UV', '假设', '设备', '支付方式', '回滚'],
    explanation:
      '诊断结论的价值在于「缩小搜索空间」。把问题从「GMV 掉了」缩小到「支付环节的某类失败」，后续排查成本会下降一个数量级。',
    relatedLessonId: 'biz-l-3-3',
    tags: ['诊断', '归因', '汇报'],
  },
];

export const bizCh3: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-3',
  title: '找到问题：漏斗、分群与归因',
  goal: '用漏斗定位环节、用分群定位人群、用归因算清贡献，把「感觉不对」变成可验证的假设',
  lessons: [
    {
      id: 'biz-l-3-1',
      title: '漏斗分析：找到最大流失环节',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 定义一条口径一致的漏斗，并计算各环节转化率；
- 用「流失量 × 可改善空间」排优先级，而不是只看最低转化率；
- 分渠道/设备/新老客拆漏斗，避免整体口径掩盖问题；
- 把漏斗异常翻译成具体的产品/技术排查方向。

### 前置知识

指标拆解与时间口径；Pandas 的列求和与比率计算。

### 业务背景

信息流 8 月 GMV 下降 24%，UV 却没变。你打开漏斗：访问、详情、加购、结算都正常，只有「结算 → 支付」从 56.5% 掉到 36.0%。这意味着每 100 个进入收银台的人，少了 20 个完成付款。问题不在「拉新」，而在「收钱」。

### 直觉理解

漏斗像一排粗细不同的水管：每根管子都会漏掉一部分水。整体流量看不出哪根漏了，只有把每一段的「流入 / 流出」算出来，才能定位。注意：**转化率最低的管子不一定最值得修**，还要看它漏掉多少绝对水量、修起来能挽回多少。

### 核心概念与原理详解

## 1. 漏斗的五个口径决定

1. **时间窗**：是同一天内完成五步，还是 7 天内？窗口越长，转化率越高；
2. **去重单位**：按用户、按会话还是按事件？同一用户多次访问只算一次吗？
3. **步骤定义**：访问是「打开首页」还是「任意页面」？支付是「点击支付」还是「支付成功」？
4. **归因渠道**：按首次触点、末次触点还是下单渠道？
5. **排除项**：内部账号、机器人、测试单是否排除？

口径不写清楚，两个分析师会得出两条完全不同的漏斗。

## 2. 环节转化率与整体转化率

$$整体 CVR = \\frac{支付人数}{UV} = \\prod_{i=1}^{5} 环节转化率_i$$

整体 CVR 的下降，一定可以拆到某一个（或几个）环节。分解后，再对比不同时间段/渠道的同一环节，就能定位「是哪一段变了」。

## 3. 优先级：流失量 × 可改善空间

假设两个环节：

- A：转化率 20%，流失 800 人，行业上限约 30%，可改善 10pp；
- B：转化率 60%，流失 200 人，行业上限约 65%，可改善 5pp。

A 的潜在增量约 800 × (10/80) = 100 人；B 约 200 × (5/40) = 25 人。A 更值得先做。**不要被「转化率最低」牵着走。**

## 4. 分群拆漏斗：整体稳定也可能内部崩了

整体 checkout→paid 只跌了 20pp，但如果 iOS 跌了 40pp、Android 没变，平均值会掩盖严重的设备问题。拆漏斗的顺序建议：

整体 → 渠道 → 设备 → 新老客 → 地区/支付方式。

维度越多，样本越小；每次下钻都要看样本量，避免小样本噪声。

## 5. 从漏斗到假设

- checkout→paid 下降：支付页报错、支付通道限额、风控误拦、运费/优惠计算异常、验证码失败；
- detail→cart 下降：商品页改版、价格上调、库存不足、评价变差；
- visits→detail 下降：搜索结果不相关、首页推荐策略变化。

每条假设都要能被下一层数据验证，而不是停留在「可能是」。

<FunnelDemo />

### 示例：用 traffic 表拆信息流漏斗

下面的代码计算 7 月与 8 月的五段转化率，并按「差值」找出恶化最多的环节。运行后你会看到：只有 checkout→paid 显著下降，其余环节几乎不动。

### 常见误区

- **只看整体 CVR**：不知道卡在哪一步；
- **忽略样本量**：小渠道的转化率波动被当成趋势；
- **把漏斗当因果**：转化率下降与改版同时发生，仍需实验/日志验证。

### 本节交付物

一张「分渠道 × 分环节」漏斗诊断表，标出最大流失环节、影响金额与待验证假设。
`,
      tips: [
        { kind: 'interview', text: '面试讲漏斗，先讲口径（时间窗、去重、步骤定义），再讲定位，最后讲优先级计算。只讲「转化率低」会被认为没有深度。' },
        { kind: 'pitfall', text: '漏斗各环节人数必须用同一时间窗与同一去重口径。用「当天访问、7 天内支付」会把不同批次的人混在一起。' },
        { kind: 'note', text: '支付环节出问题，最先看的是「支付方式 × 设备 × 地区」的失败率，而不是继续优化广告素材。' },
      ],
      demos: [
        {
          title: '拆漏斗：7 月 vs 8 月信息流',
          lang: 'python',
          setupDataset: 'biz',
          code: `def stage_rates(mm):
    rows = traffic[(traffic['channel'] == '信息流投放') & (traffic['date'].dt.strftime('%Y-%m') == mm)]
    s = rows[['uv', 'visits', 'detail_views', 'add_carts', 'checkouts', 'paid_orders']].sum()
    return {
        'uv→visits': s['visits'] / s['uv'],
        'visits→detail': s['detail_views'] / s['visits'],
        'detail→cart': s['add_carts'] / s['detail_views'],
        'cart→checkout': s['checkouts'] / s['add_carts'],
        'checkout→paid': s['paid_orders'] / s['checkouts'],
    }

r_jul = stage_rates('2024-07')
r_aug = stage_rates('2024-08')

print(f"{'环节':<16}{'7月':>8}{'8月':>8}{'变化':>9}")
for k in r_jul:
    print(f"{k:<16}{r_jul[k]:>8.1%}{r_aug[k]:>8.1%}{(r_aug[k]-r_jul[k])*100:>+8.1f}pp")

print('\\n恶化最大的环节：', min(r_aug, key=lambda k: r_aug[k] - r_jul[k]))`,
        },
      ],
    },
    {
      id: 'biz-l-3-2',
      title: '分群与下钻：新老客、品类、城市、价格带',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 为新老客、品类、城市、价格带设计可行动的分群；
- 同时看规模（GMV/订单）与质量（毛利/客单/复购），避免单一指标误导；
- 按「整体→渠道→品类→人群→时间」的顺序下钻；
- 识别维度爆炸与小样本带来的虚假结论。

### 前置知识

漏斗分析；Pandas 的 groupby 与 agg。

### 业务背景

大盘 GMV 下滑 1.6%，你拆到品类：数码 -8%，服饰 +6%，家居 -2%。再拆新老客：新客订单占比 36%，但新客客单价比老客低 11 元。运营说「那就多拉新」，财务说「新客根本不赚钱」。谁对？

### 直觉理解

分群像给一张合照做局部放大：先看整体，再放大到某个人群，最后看这个人群内部的细节。放大倍数越高，样本越少，噪声越大。专业的分群不是「切得越细越好」，而是「切到能行动为止」。

### 核心概念与原理详解

## 1. 四种最常用的分群

| 维度 | 分法 | 回答的问题 | 风险 |
| --- | --- | --- | --- |
| 新老客 | 首单 / 复购 | 增长靠拉新还是靠留存 | 新客定义受窗口影响 |
| 品类 | 商品一级/二级类目 | 谁贡献规模、谁贡献利润 | 品类毛利率差异大 |
| 城市 | 一线/新一线/下沉 | 区域渗透与履约成本 | 城市样本不均 |
| 价格带 | 按客单价分桶 | 消费升级还是降级 | 分桶边界影响结论 |

## 2. 规模指标 vs 质量指标

- 规模：GMV、订单数、用户数；
- 质量：客单价、毛利率、复购率、退货率、获客成本。

只看规模，会把资源压到「低毛利、高退货」的品类；只看质量，又会忽略规模效应与战略卡位。**两个维度一起看，才有决策价值。**

以本课程数据为例：

- 数码：GMV 占比约 41.5%，毛利占比约 30.7%；
- 服饰：GMV 占比约 20.0%，毛利占比约 25.4%；
- 美妆：GMV 占比约 8.2%，毛利率约 60%。

数码是规模担当，服饰/美妆是利润担当。预算、库存、选品策略应该区别对待。

## 3. 新老客的正确口径

- 新客：在统计窗口内完成**首单**的用户；
- 老客：此前已有完成订单的用户。

首单日期必须基于全历史计算，不能只取当前窗口。否则 2023 年已购用户会在 2024 年被误判为新客。

评估获客质量，不能只看新客首单 GMV，还要看：

- 新客 30/90 天复购率；
- 新客客单价与老客的差距；
- 新客获客成本（CAC）与首年毛利。

## 4. 下钻顺序与多重比较

建议顺序：整体 → 渠道 → 品类 → 人群 → 时间。每下钻一层，问三个问题：

1. 样本量够吗？
2. 差异有业务解释吗？
3. 这个差异能指导动作吗？

维度越多，越容易「碰巧显著」。如果做了 20 次比较，至少有一次 p<0.05 是正常的。下钻要有假设驱动，而不是把所有维度排列组合。

### 示例：品类规模与利润结构

下面的代码计算 2024 年各品类的订单数、GMV、毛利与占比。请重点看「GMV 占比」与「毛利占比」的差异。

### 常见误区

- **只按 GMV 分配预算**：低估高毛利品类；
- **新客只看首单**：忽略复购与留存；
- **无限下钻**：维度爆炸，结论不可复现。

### 本节交付物

一张「品类/人群结构表」：同时包含规模、质量与增长三个维度，并给出资源分配建议。
`,
      tips: [
        { kind: 'note', text: '毛利率 = (GMV - 成本) / GMV。用 GMV 占比代替毛利占比做资源决策，是初学者最常见的高级错误。' },
        { kind: 'pitfall', text: '新客定义必须基于全历史首单。只取当年数据算 MIN(order_date)，会把老客误判为新客。' },
        { kind: 'interview', text: '面试被问「如何分群」，答「按业务假设选 2–3 个可行动维度，同时看规模与质量，并控制多重比较」。' },
      ],
      demos: [
        {
          title: '品类结构：规模、毛利与占比',
          lang: 'python',
          setupDataset: 'biz',
          code: `base = orders[(orders['status'] == '已完成') & (orders['order_date'] >= '2024-01-01')].copy()
base['gross_profit'] = base['amount'] - base['cost']

cat = base.groupby('category').agg(
    orders=('order_id', 'count'),
    gmv=('amount', 'sum'),
    gp=('gross_profit', 'sum'),
)
cat['gmv_share'] = cat['gmv'] / cat['gmv'].sum()
cat['gp_share'] = cat['gp'] / cat['gp'].sum()
cat['gpm'] = cat['gp'] / cat['gmv']
print(cat.sort_values('gmv', ascending=False).round({'gmv': 0, 'gp': 0, 'gmv_share': 3, 'gp_share': 3, 'gpm': 3}))

print('\\n新老客：')
first = orders[orders['status'] == '已完成'].groupby('user_id')['order_date'].min().rename('first_date')
m = base.merge(first, on='user_id')
m['segment'] = (m['order_date'] == m['first_date']).map({True: '新客', False: '老客'})
print(m.groupby('segment').agg(orders=('order_id', 'count'), aov=('amount', 'mean'), gmv=('amount', 'sum')).round(0))`,
        },
      ],
    },
    {
      id: 'biz-l-3-3',
      title: '归因：加法、乘法与贡献度',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 用加法归因拆清各渠道/品类对总变化的贡献；
- 用乘法归因拆清 UV、CVR、AOV 的贡献，并保证闭合；
- 区分「贡献」与「因果」，标注证据等级；
- 把归因结果写成可执行的诊断结论。

### 前置知识

指标拆解、漏斗与分群。

### 业务背景

8 月大盘 GMV 只跌了 1.6%，老板觉得「还好」。但你拆开渠道：信息流 -1.34 万、自然流量 -0.58 万，私域 +0.75 万、搜索 +0.79 万。大盘稳定是「增长渠道对冲了故障渠道」，不是「没有问题」。如果继续按大盘做决策，信息流的预算会继续被浪费。

### 直觉理解

归因像做菜：总味道变了，可能是盐少了（加法），也可能是火候 × 时间 × 食材共同变化（乘法）。加法告诉你「哪样食材变了」，乘法告诉你「哪个环节的效率变了」。两种都要，才能既看到结构又看到机制。

### 核心概念与原理详解

## 1. 加法归因

$$\\Delta GMV = \\sum_{c} \\Delta GMV_c$$

贡献率 = 某渠道变化 / 总变化。注意：

- 总变化接近 0 时，贡献率会爆炸，应改看「绝对贡献额」；
- 渠道缺失、未知渠道会让加总不闭合，先对平；
- 正负贡献要同时呈现，不能只报坏消息。

## 2. 乘法归因

$$\\Delta GMV \\approx \\Delta UV \\cdot CVR_0 \\cdot AOV_0 + UV_1 \\cdot \\Delta CVR \\cdot AOV_0 + UV_1 \\cdot CVR_1 \\cdot \\Delta AOV$$

这是顺序替换法，三项精确闭合。换顺序会改变各项归属，因此要在报告中注明方法。

## 3. 贡献 ≠ 因果

- 「信息流贡献了 -1.34 万」是数学事实；
- 「信息流下降是因为落地页改版」是因果假设，需要实验/日志/准实验验证。

汇报时应写：「证据等级：相关（时间吻合） / 因果（有实验或准实验支持）」。这能让业务方知道该信到什么程度。

## 4. 结构效应与辛普森悖论

有时每个分群都在变好，整体却在变差，原因是「人群结构」变了。例如：

- 新客转化率 2%，老客 8%；
- 本期新客占比从 30% 升到 60%；
- 整体转化率反而下降。

归因时要把「水平效应」（每群自身变化）与「结构效应」（人群占比变化）分开，否则会得出错误结论。

## 5. 从归因到诊断结论

一份好的诊断结论包含：

1. 主因：最大负贡献项 + 机制；
2. 证据：关键数字与漏斗/分群证据；
3. 假设：3 个可验证的机制假设；
4. 动作：下一步排查/实验/修复计划；
5. 边界：结论不覆盖哪些人群/渠道。

<AttributionWaterfallDemo />

### 示例：渠道加法归因

下面的代码计算 7 月与 8 月各渠道 GMV 变化，并检查「各渠道之和」是否等于总变化。你会看到：信息流是最大负贡献，私域/搜索对冲了大盘。

### 常见误区

- **把贡献当因果**：归因是分解，不是证明；
- **总变化接近 0 时还算贡献率**：分母太小，比率失真；
- **只报大盘**：结构性问题被平均掉。

### 本节交付物

一张「归因瀑布 + 诊断结论」：主因、贡献额、证据等级、三个假设、下一步动作。
`,
      tips: [
        { kind: 'pitfall', text: '总变化接近 0 时，贡献率可能算出 -300% 这种吓人的数。此时应看绝对贡献额，并在报告中说明。' },
        { kind: 'note', text: '加总不闭合时，先查渠道缺失、退款归属与时间窗，不要急着解释业务。' },
        { kind: 'interview', text: '能主动区分「相关证据」与「因果证据」的分析师，在面试中会明显高于只会算贡献度的候选人。' },
      ],
      demos: [
        {
          title: '渠道加法归因：7 月 → 8 月',
          lang: 'python',
          setupDataset: 'biz',
          code: `base = orders[orders['status'] == '已完成']

def month_channel(mm):
    rows = base[base['order_date'].dt.strftime('%Y-%m') == mm]
    return rows.groupby('channel')['amount'].sum()

jul = month_channel('2024-07')
aug = month_channel('2024-08')
delta = (aug - jul).fillna(0).sort_values()

print('各渠道 GMV 变化（元）：')
print(delta.round(0).to_string())
print(f'\\n各渠道加总：{delta.sum():,.0f}')
print(f'大盘实际变化：{aug.sum() - jul.sum():,.0f}')
print(f'未归属差额：{(aug.sum() - jul.sum()) - delta.sum():,.0f}')

print('\\n贡献率（分母为大盘变化）：')
print((delta / (aug.sum() - jul.sum())).round(2).to_string())`,
        },
      ],
    },
  ],
  exercises,
};
