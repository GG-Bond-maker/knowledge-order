import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 5-1 ── */
  {
    id: 'biz-e-5-1-1',
    type: 'single',
    difficulty: 3,
    question:
      '按月分组的 D30 二单率显示：2024 年 1–2 月约 11%–14%，4–6 月升到约 20%–22%，7 月回落到 14%。最合理的解释是？',
    options: [
      { value: 'A', text: '4–6 月注册的用户本身质量更好，与产品无关' },
      { value: 'B', text: '3 月中旬的新手引导改版可能提升了二单率；7 月回落需排查当月投放/承接变化' },
      { value: 'C', text: 'D30 二单率没有意义，应该只看 GMV' },
      { value: 'D', text: '7 月回落说明改版失败，应立即下线' },
    ],
    answer: 'B',
    explanation:
      'cohort 分析的价值是「按注册批次看同一生命周期的表现」。4–6 月批次在改版后，D30 明显抬升；7 月回落可能与当月的投放质量、支付故障或活动节奏有关，需要进一步拆渠道。不能直接归因于用户质量，也不能因单月回落否定改版。',
    relatedLessonId: 'biz-l-5-1',
    tags: ['cohort', '留存'],
  },
  {
    id: 'biz-e-5-1-2',
    type: 'multiple',
    difficulty: 4,
    question: '做留存/cohort 分析时，下面哪些是常见坑？（多选）',
    options: [
      { value: 'A', text: '不同 cohort 的观察窗口不一致，却直接比较 D30' },
      { value: 'B', text: '把「登录」留存与「复购」留存混为一谈' },
      { value: 'C', text: '只看到期末仍在活跃的用户，忽略已流失用户（幸存者偏差）' },
      { value: 'D', text: '按注册月分组，保证每个 cohort 从同一生命阶段开始' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 是正确做法。A 会让新 cohort 因观察时间不足而低估留存；B 会让「打开 App」与「再次购买」的结论混在一起；C 会高估留存。分析前先统一指标定义、观察窗口与分母。',
    relatedLessonId: 'biz-l-5-1',
    tags: ['cohort', '留存', '幸存者偏差'],
  },
  {
    id: 'biz-e-5-1-3',
    type: 'fill',
    difficulty: 2,
    question:
      '留存曲线通常会经历「快速下降 → 逐渐趋稳 → 进入 ______」三个阶段；这个稳定水平决定了用户的长期价值。',
    blanks: [['平台期', '平稳期', 'plateau', '平台']],
    explanation:
      '留存曲线不会无限趋近于 0，通常会稳定在一个平台。平台越高，LTV 越大。分析留存不仅要看首月，还要看 3–6 个月后的平台是否抬升。',
    relatedLessonId: 'biz-l-5-1',
    tags: ['留存曲线', '平台期'],
  },
  {
    id: 'biz-e-5-1-4',
    type: 'code',
    difficulty: 4,
    question:
      '以注册月为 cohort，计算 2024 年 1–9 月各 cohort 的 D30 二单率：注册后 30 天内完成第二笔已完成订单的人数 / 该月注册人数。结果存入 Series d30（索引 YYYY-MM）。',
    starterCode: `done = orders[orders['status'] == '已完成']
first = done.groupby('user_id')['order_date'].min()
second = (done.merge(first.rename('first_date'), on='user_id')
              .query('order_date > first_date')
              .groupby('user_id')['order_date'].min())

rows = {}
for mm in [f'2024-{m:02d}' for m in range(1, 10)]:
    cohort = users[users['signup_date'].dt.strftime('%Y-%m') == mm]
    retained = 0
    for uid in cohort['user_id']:
        if uid in first.index and uid in second.index:
            gap = (second[uid] - first[uid]).days
            if gap <= 30:
                retained += 1
    rows[mm] = retained / len(cohort)
d30 = ___
d30`,
    expectedOutput: '1–2 月约 11%–14%，4–6 月约 20%–22%，7 月回落',
    setupDataset: 'biz',
    tests: `assert 0.10 < d30['2024-01'] < 0.12, d30
assert 0.19 < d30['2024-04'] < 0.21, d30
assert d30['2024-04'] - d30['2024-01'] > 0.06, d30
assert d30['2024-07'] < d30['2024-05'], d30`,
    answer: `done = orders[orders['status'] == '已完成']
first = done.groupby('user_id')['order_date'].min()
second = (done.merge(first.rename('first_date'), on='user_id')
              .query('order_date > first_date')
              .groupby('user_id')['order_date'].min())

rows = {}
for mm in [f'2024-{m:02d}' for m in range(1, 10)]:
    cohort = users[users['signup_date'].dt.strftime('%Y-%m') == mm]
    retained = 0
    for uid in cohort['user_id']:
        if uid in first.index and uid in second.index:
            gap = (second[uid] - first[uid]).days
            if gap <= 30:
                retained += 1
    rows[mm] = retained / len(cohort)
d30 = pd.Series(rows).sort_index()
d30`,
    explanation:
      '分母是「该月注册人数」，包含未购买用户，因此这个指标同时反映「首单转化」与「二单转化」。若只想看购买后的复购，应把分母改成「该 cohort 有首单的用户数」。两种口径都可以用，但要在报告里写清楚。',
    relatedLessonId: 'biz-l-5-1',
    tags: ['Python', 'cohort', '留存'],
  },
  {
    id: 'biz-e-5-1-5',
    type: 'sql',
    difficulty: 5,
    question:
      '使用 biz 数据集，计算 2024 年 1–9 月各注册月 cohort 的人数与 D30 二单人数（注册后 30 天内完成第二笔已完成订单）。结果列：cohort_month、users、d30_buyers。',
    dataset: 'biz',
    starterSql: `WITH first_order AS (
  SELECT user_id, MIN(order_date) AS first_date
  FROM orders
  WHERE status = '已完成'
  GROUP BY user_id
),
second_order AS (
  SELECT o.user_id, MIN(o.order_date) AS second_date
  FROM orders o
  JOIN first_order f ON o.user_id = f.user_id
  WHERE o.status = '已完成'
    AND o.order_date > f.first_date
  GROUP BY o.user_id
)
SELECT
  substr(u.signup_date, 1, 7) AS cohort_month,
  COUNT(*) AS users,
  SUM(CASE WHEN julianday(s.second_date) - julianday(f.first_date) <= 30 THEN 1 ELSE 0 END) AS d30_buyers
FROM users u
LEFT JOIN first_order f ON u.user_id = f.user_id
LEFT JOIN second_order s ON u.user_id = s.user_id
WHERE u.signup_date >= '2024-01-01'
  AND u.signup_date < '2024-10-01'
GROUP BY cohort_month
ORDER BY cohort_month;`,
    referenceSql: `WITH first_order AS (
  SELECT user_id, MIN(order_date) AS first_date
  FROM orders
  WHERE status = '已完成'
  GROUP BY user_id
),
second_order AS (
  SELECT o.user_id, MIN(o.order_date) AS second_date
  FROM orders o
  JOIN first_order f ON o.user_id = f.user_id
  WHERE o.status = '已完成'
    AND o.order_date > f.first_date
  GROUP BY o.user_id
)
SELECT
  substr(u.signup_date, 1, 7) AS cohort_month,
  COUNT(*) AS users,
  SUM(CASE WHEN julianday(s.second_date) - julianday(f.first_date) <= 30 THEN 1 ELSE 0 END) AS d30_buyers
FROM users u
LEFT JOIN first_order f ON u.user_id = f.user_id
LEFT JOIN second_order s ON u.user_id = s.user_id
WHERE u.signup_date >= '2024-01-01'
  AND u.signup_date < '2024-10-01'
GROUP BY cohort_month
ORDER BY cohort_month;`,
    explanation:
      '注意 LEFT JOIN 与 CASE WHEN 的组合：没有首单/二单的用户也要保留在分母里，否则会高估二单率。julianday 计算的是绝对天数差，跨月也正确。',
    relatedLessonId: 'biz-l-5-1',
    tags: ['SQL', 'cohort', '留存'],
  },

  /* ── 5-2 ── */
  {
    id: 'biz-e-5-2-1',
    type: 'single',
    difficulty: 3,
    question:
      'RFM 分层中，R 低（很久没买）、F 中高、M 高的一群人，最合适的运营策略是？',
    options: [
      { value: 'A', text: '继续加大新客投放，反正他们不买了' },
      { value: 'B', text: '高价值沉睡/流失预警：用专属权益、回访问卷与限时召回做唤醒' },
      { value: 'C', text: '直接删除，节省短信成本' },
      { value: 'D', text: '给他们发新客券' },
    ],
    answer: 'B',
    explanation:
      'R 低说明近期不活跃，F/M 高说明历史价值高。这类用户是「唤醒 ROI」最高的人群：他们已经证明过购买力，缺的是触达与理由。新客券对老客是侮辱，直接删除则浪费了已获取的资产。',
    relatedLessonId: 'biz-l-5-2',
    tags: ['RFM', '用户运营'],
  },
  {
    id: 'biz-e-5-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '设计 RFM 分层时，下面哪些决策是合理的？（多选）',
    options: [
      { value: 'A', text: 'R 用「距今天数」，F 用「已完成订单数」，M 用「累计实付金额」' },
      { value: 'B', text: '按业务分位数或固定阈值打分，并在报告中说明' },
      { value: 'C', text: '分层后用对照组验证运营动作的增量' },
      { value: 'D', text: '把 M 定义为累计 GMV，包含退款订单' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 会让 M 虚高：退款订单不构成真实价值。R/F/M 的定义、打分方式与时间窗都要写清楚；分层只是起点，最终要用实验/对照组验证策略是否真的带来增量。',
    relatedLessonId: 'biz-l-5-2',
    tags: ['RFM', '口径'],
  },
  {
    id: 'biz-e-5-2-3',
    type: 'fill',
    difficulty: 2,
    question: 'RFM 三个字母分别代表 Recency（最近一次消费）、______（消费频率）与 ______（消费金额）。',
    blanks: [['Frequency', 'frequency', 'F', '消费频率'], ['Monetary', 'monetary', 'M', '消费金额']],
    explanation:
      'R 衡量活跃度，F 衡量忠诚度，M 衡量价值。三者组合能把用户分成「核心价值、发展、保持、挽留、流失」等可行动人群。',
    relatedLessonId: 'biz-l-5-2',
    tags: ['RFM'],
  },
  {
    id: 'biz-e-5-2-4',
    type: 'code',
    difficulty: 4,
    question:
      '以 2024-12-31 为快照，用已完成订单计算每个付费用户的 R/F/M，并按以下规则打分：R 3/2/1 = ≤30/≤90/>90 天；F 3/2/1 = ≥4/2–3/1 次；M 3/2/1 = ≥800/300–799/<300 元。输出各分层人数 seg_counts。',
    starterCode: `snap = pd.Timestamp('2024-12-31')
done = orders[orders['status'] == '已完成'].copy()
rfm = done.groupby('user_id').agg(
    last=('order_date', 'max'),
    F=('order_id', 'count'),
    M=('amount', 'sum'),
)
rfm['R_days'] = (snap - rfm['last']).dt.days

def r_score(d):
    return 3 if d <= 30 else 2 if d <= 90 else 1
def f_score(f):
    return 3 if f >= 4 else 2 if f >= 2 else 1
def m_score(m):
    return 3 if m >= 800 else 2 if m >= 300 else 1

rfm['R'] = rfm['R_days'].map(r_score)
rfm['Fs'] = rfm['F'].map(f_score)
rfm['Ms'] = rfm['M'].map(m_score)

def segment(r):
    if r['R'] == 3 and r['Fs'] == 3 and r['Ms'] == 3: return '重要价值'
    if r['R'] == 3 and r['Fs'] == 3: return '一般价值'
    if r['R'] == 3 and r['Ms'] == 3: return '重要发展'
    if r['R'] == 3: return '新客/潜力'
    if r['Fs'] == 3 and r['Ms'] == 3: return '重要保持'
    if r['Ms'] == 3: return '重要挽留'
    if r['Fs'] >= 2: return '一般保持'
    return '流失'

rfm['segment'] = rfm.apply(segment, axis=1)
seg_counts = ___
seg_counts.sort_values(ascending=False)`,
    expectedOutput: '流失约 1,392，重要挽留约 775，一般保持约 821，重要价值约 182',
    setupDataset: 'biz',
    tests: `assert seg_counts.sum() == 4222, seg_counts.sum()
assert seg_counts['流失'] > 1300, seg_counts
assert seg_counts['重要价值'] > 150, seg_counts
assert seg_counts['重要挽留'] > 700, seg_counts`,
    answer: `snap = pd.Timestamp('2024-12-31')
done = orders[orders['status'] == '已完成'].copy()
rfm = done.groupby('user_id').agg(last=('order_date', 'max'), F=('order_id', 'count'), M=('amount', 'sum'))
rfm['R_days'] = (snap - rfm['last']).dt.days
rfm['R'] = rfm['R_days'].map(lambda d: 3 if d <= 30 else 2 if d <= 90 else 1)
rfm['Fs'] = rfm['F'].map(lambda f: 3 if f >= 4 else 2 if f >= 2 else 1)
rfm['Ms'] = rfm['M'].map(lambda m: 3 if m >= 800 else 2 if m >= 300 else 1)

def segment(r):
    if r['R'] == 3 and r['Fs'] == 3 and r['Ms'] == 3: return '重要价值'
    if r['R'] == 3 and r['Fs'] == 3: return '一般价值'
    if r['R'] == 3 and r['Ms'] == 3: return '重要发展'
    if r['R'] == 3: return '新客/潜力'
    if r['Fs'] == 3 and r['Ms'] == 3: return '重要保持'
    if r['Ms'] == 3: return '重要挽留'
    if r['Fs'] >= 2: return '一般保持'
    return '流失'

rfm['segment'] = rfm.apply(segment, axis=1)
seg_counts = rfm['segment'].value_counts()
seg_counts.sort_values(ascending=False)`,
    explanation:
      '阈值不是唯一答案：也可以按分位数打分，或结合业务定义（如 90 天未购视为沉睡）。关键是写清口径、保持稳定，并用对照组验证策略增量。「流失」人数量大，但平均价值低；「重要挽留」人数少、价值高，召回优先级更高。',
    relatedLessonId: 'biz-l-5-2',
    tags: ['Python', 'RFM'],
  },
  {
    id: 'biz-e-5-2-5',
    type: 'sql',
    difficulty: 4,
    question:
      '使用 biz 数据集，找出 2024-12-31 快照下「R 高（90 天内买过）、F 高（≥4 单）、M 高（累计 ≥800 元）」的用户，输出 user_id、last_order、freq、monetary，按 monetary 降序取前 20。',
    dataset: 'biz',
    starterSql: `SELECT
  user_id,
  MAX(order_date) AS last_order,
  COUNT(*) AS freq,
  ROUND(SUM(amount), 2) AS monetary
FROM orders
WHERE status = '已完成'
GROUP BY user_id
HAVING MAX(order_date) >= '2024-10-02'
   AND COUNT(*) >= 4
   AND SUM(amount) >= 800
ORDER BY monetary DESC
LIMIT 20;`,
    referenceSql: `SELECT
  user_id,
  MAX(order_date) AS last_order,
  COUNT(*) AS freq,
  ROUND(SUM(amount), 2) AS monetary
FROM orders
WHERE status = '已完成'
GROUP BY user_id
HAVING MAX(order_date) >= '2024-10-02'
   AND COUNT(*) >= 4
   AND SUM(amount) >= 800
ORDER BY monetary DESC
LIMIT 20;`,
    explanation:
      'HAVING 在聚合后过滤，适合 RFM 这类「按用户聚合后再筛」的场景；WHERE 只能过滤行。90 天前推自 2024-12-31 即 2024-10-02。实际生产中会用参数化的快照日期，避免硬编码。',
    relatedLessonId: 'biz-l-5-2',
    tags: ['SQL', 'RFM', 'HAVING'],
  },

  /* ── 5-3 ── */
  {
    id: 'biz-e-5-3-1',
    type: 'single',
    difficulty: 3,
    question: '某渠道首年 LTV（毛利口径）/CAC = 0.86。下面哪个判断最合理？',
    options: [
      { value: 'A', text: '渠道很健康，可以加大预算' },
      { value: 'B', text: '首年单位经济为负，需要靠后续复购回本；应按回收周期与留存评估是否继续投放' },
      { value: 'C', text: 'LTV/CAC < 1 说明用户一定会流失' },
      { value: 'D', text: '只要 GMV 增长，LTV/CAC 不重要' },
    ],
    answer: 'B',
    explanation:
      '首年 LTV/CAC < 1 不代表永远亏：如果用户在第二、三年继续复购，累计 LTV 可能回本。但必须算清回收周期（payback）与留存曲线，并设定止损线。用 GMV 代替毛利会让比率虚高，是常见的自欺。',
    relatedLessonId: 'biz-l-5-3',
    tags: ['LTV', 'CAC', '单位经济'],
  },
  {
    id: 'biz-e-5-3-2',
    type: 'multiple',
    difficulty: 4,
    question: '计算 LTV/CAC 时，下面哪些做法会系统性高估这个比率？（多选）',
    options: [
      { value: 'A', text: 'LTV 用 GMV 而不是毛利' },
      { value: 'B', text: 'CAC 只算广告费，不算人力、工具与折扣成本' },
      { value: 'C', text: '只用高留存的老 cohort 估算 LTV' },
      { value: 'D', text: '把退款订单计入 LTV' },
    ],
    answer: ['A', 'B', 'C', 'D'],
    explanation:
      '四个选项都会高估。正确口径：LTV 用贡献毛利、扣退款；CAC 用完整获客成本；cohort 选择要代表当前获客质量；同时给出回收周期与敏感性分析。',
    relatedLessonId: 'biz-l-5-3',
    tags: ['LTV/CAC', '口径'],
  },
  {
    id: 'biz-e-5-3-3',
    type: 'fill',
    difficulty: 2,
    question:
      '在简化模型中，LTV = 月 ARPU × 毛利率 ÷ ______；回收周期 = CAC ÷ （月 ARPU × ______）。',
    blanks: [['月流失率', '流失率', 'churn'], ['毛利率', 'margin', '毛利']],
    explanation:
      '这是最常用的简化模型：用户平均存活 1/流失率 个月。流失率对 LTV 是一阶敏感，月流失从 6% 到 12%，LTV 直接腰斩。',
    relatedLessonId: 'biz-l-5-3',
    tags: ['LTV', '回收周期'],
  },
  {
    id: 'biz-e-5-3-4',
    type: 'code',
    difficulty: 5,
    question:
      '用 2023 年注册 cohort 计算各渠道的「首年每注册用户毛利 LTV」与 CAC，并求 LTV/CAC。CAC = 2023 年该渠道市场费用 / 该渠道新注册用户数；LTV = 该 cohort 首年（首单后 365 天内）已完成订单毛利 / 该渠道新注册用户数。结果存入 Series ratio（索引为渠道）。',
    starterCode: `done = orders[orders['status'] == '已完成'].copy()
done['gp'] = done['amount'] - done['cost']
first = done.groupby('user_id')['order_date'].min()
cohort = users[users['signup_date'].dt.year == 2023].copy()
cohort['first_date'] = cohort['user_id'].map(first)

m = done.merge(cohort[['user_id', 'channel', 'first_date']], on='user_id', how='inner')
m = m[(m['order_date'] - m['first_date']).dt.days.between(0, 365)]
gp_by_ch = m.groupby('channel')['gp'].sum()
new_by_ch = cohort.groupby('channel').size()
cost_by_ch = spend[spend['month'].str.startswith('2023')].groupby('channel')['spend'].sum()

ltv = gp_by_ch / new_by_ch
cac = cost_by_ch / new_by_ch
ratio = ___
(ltv.round(0), cac.round(0), ratio.round(2))`,
    expectedOutput: '自然≈3.61、私域≈3.55、信息流≈0.86、搜索≈0.80',
    setupDataset: 'biz',
    tests: `assert 3.4 < ratio['自然流量'] < 3.8, ratio
assert 3.4 < ratio['私域'] < 3.8, ratio
assert 0.75 < ratio['信息流投放'] < 0.95, ratio
assert 0.7 < ratio['搜索'] < 0.9, ratio`,
    answer: `done = orders[orders['status'] == '已完成'].copy()
done['gp'] = done['amount'] - done['cost']
first = done.groupby('user_id')['order_date'].min()
cohort = users[users['signup_date'].dt.year == 2023].copy()
cohort['first_date'] = cohort['user_id'].map(first)

m = done.merge(cohort[['user_id', 'channel', 'first_date']], on='user_id', how='inner')
m = m[(m['order_date'] - m['first_date']).dt.days.between(0, 365)]
gp_by_ch = m.groupby('channel')['gp'].sum()
new_by_ch = cohort.groupby('channel').size()
cost_by_ch = spend[spend['month'].str.startswith('2023')].groupby('channel')['spend'].sum()

ltv = gp_by_ch / new_by_ch
cac = cost_by_ch / new_by_ch
ratio = ltv / cac
(ltv.round(0), cac.round(0), ratio.round(2))`,
    explanation:
      '自然流量与私域的首年 LTV/CAC 约 3.5–3.6，单位经济健康；信息流与搜索约 0.8–0.9，首年亏损。注意这是「首年」口径，不代表终身：若后续年份继续复购，累计 LTV 可能回本。结论应写成「首年单位经济为负，需按回收周期与留存评估」，而不是「立刻停投」。',
    relatedLessonId: 'biz-l-5-3',
    tags: ['Python', 'LTV/CAC', 'cohort'],
  },
  {
    id: 'biz-e-5-3-5',
    type: 'open',
    difficulty: 4,
    question:
      '基于「自然/私域首年 LTV/CAC≈3.6，信息流/搜索≈0.8–0.9」写一份 150 字以内的增长建议。要求：区分首年与终身、给出预算调整方向、说明验证方式。',
    referenceAnswer:
      '首年口径下，自然流量与私域单位经济健康（LTV/CAC≈3.6），信息流与搜索约 0.8–0.9，首年亏损。建议：①把新增预算优先转向私域与自然内容，扩大健康渠道的规模；②信息流/搜索不立刻停投，先按 2–3 年回收周期与分渠道留存评估，设定「CAC 上限 + 留存下限」双阈值；③对信息流做承接修复与新客质量实验，验证 LTV 能否提升；④每月复盘 cohort 的累计毛利曲线。',
    rubric: [
      { point: '区分首年与终身 LTV，不把首年负值当终局', score: 25 },
      { point: '给出明确的预算调整方向', score: 25 },
      { point: '对亏损渠道设置止损/验证机制', score: 25 },
      { point: '有可执行的监控指标与复盘节奏', score: 25 },
    ],
    keywords: ['首年', '终身', '私域', '自然', '信息流', 'CAC', '留存', '回收'],
    explanation:
      '增长建议的难点是「既要止损，又不能一刀切」。用首年数据做风险提示，用留存与回收周期做继续/停止的判断，是成熟分析师的表达方式。',
    relatedLessonId: 'biz-l-5-3',
    tags: ['增长', '预算', 'LTV/CAC'],
  },
];

export const bizCh5: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-5',
  title: '留住用户：cohort、RFM 与生命周期',
  goal: '用 cohort 看留存、用 RFM 分人群、用 LTV/CAC 判断增长是否健康',
  lessons: [
    {
      id: 'biz-l-5-1',
      title: '留存曲线与 cohort：把「用户质量」变成可比较的数字',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 设计一张 cohort 留存表，并按月/周分组；
- 区分「登录留存」「复购留存」「二单率」等不同口径；
- 读懂留存曲线的下降段、平台期与 cohort 之间的抬升；
- 用 cohort 评估一次产品改版/渠道变化的影响。

### 前置知识

新老客口径；Pandas 的日期差与 groupby。

### 业务背景

2024 年 3 月中旬，产品上线了新的新手引导。运营想知道「有没有用」。直接看全站复购率会被新老客结构、投放节奏干扰；正确做法是把用户按注册月分成 cohort，比较每个 cohort 在注册后 30 天内的二单率。

### 直觉理解

cohort 像学校里的班级：每个班在同一时间入学，比较他们在「入学后第 1 个月、第 3 个月、第 6 个月」的表现，就能排除「高年级学生更多」这种结构干扰。留存曲线则是每个班的「还在读人数」随时间的衰减。

### 核心概念与原理详解

## 1. cohort 的三个要素

- **分组时间**：按注册月、首购月或首次使用月；
- **生命周期**：注册后第 N 天/月，而不是自然月；
- **指标**：留存（活跃）、复购（再次购买）、二单率（完成第二单）。

三者必须写清楚，否则「D30 留存」三个字可以有五六种算法。

## 2. 留存曲线的三段

1. **快速下降**：首周/首月，用户尝试后离开；
2. **逐渐趋稳**：剩下的人开始形成习惯；
3. **平台期**：长期仍活跃的核心用户。

平台期的高度，决定了 LTV 的天花板。很多团队只优化首月留存，却忽略平台期，最后 LTV 仍然上不去。

## 3. cohort 表怎么读

| 注册月 | 人数 | D30 二单率 | 说明 |
| --- | --- | --- | --- |
| 2024-01 | 245 | 11.0% | 改版前 |
| 2024-02 | 288 | 14.2% | 春节后 |
| 2024-03 | 291 | 14.4% | 改版当月 |
| 2024-04 | 308 | 19.8% | 改版后完整月 |
| 2024-05 | 316 | 22.2% | 改版后完整月 |
| 2024-06 | 300 | 19.7% | 618 大促 |
| 2024-07 | 319 | 14.1% | 支付故障月 |

读法：4–6 月 cohort 相比 1–2 月抬升约 6–8 个百分点，说明改版可能有正向作用；7 月回落，与当月支付故障、投放质量变化同时发生，需要分渠道再拆。

## 4. 观察窗口与幸存者偏差

- 新 cohort 的观察时间不足，不能直接和成熟 cohort 比 D90；
- 只统计「仍在活跃」的用户，会高估留存；
- 分母要包含「注册后从未购买」的用户，否则会把「首单转化」问题藏起来。

## 5. 从 cohort 到行动

- 若首月留存低：优化新手引导、首单体验；
- 若平台期低：检查产品价值与复购理由；
- 若某渠道 cohort 显著更差：调整投放定向或承接策略；
- 若某次改版后 cohort 抬升：用 AB 实验进一步确认因果。

<CohortRetentionDemo />

### 示例：计算 2024 年各月 cohort 的 D30 二单率

下面的代码按注册月分组，计算「30 天内完成第二笔已完成订单」的比例。请观察 4–6 月的抬升与 7 月的回落。

### 常见误区

- **把自然月当生命周期**：1 月注册的用户在 2 月的留存，不等于 D30；
- **分母只算购买用户**：会高估二单率，掩盖首单转化问题；
- **直接比较不同成熟度的 cohort**：观察窗口不同，结论不可比。

### 本节交付物

一张 cohort 留存矩阵 + 一段「哪个月 cohort 变好/变差、可能原因、下一步验证」的解读。
`,
      tips: [
        { kind: 'interview', text: '面试问「怎么评估改版效果」，答「cohort 对比 + AB 实验/准实验 + 分渠道拆解」，比只看全站复购率更有说服力。' },
        { kind: 'pitfall', text: '「D30 留存」必须说明是注册后 30 天还是首单后 30 天，是登录还是复购。口径不同，数字能差一倍。' },
        { kind: 'note', text: 'cohort 的人数会随时间变化（注册量、投放节奏），比较比率时也要看样本量，避免小 cohort 的噪声。' },
      ],
      demos: [
        {
          title: 'cohort D30 二单率',
          lang: 'python',
          setupDataset: 'biz',
          code: `done = orders[orders['status'] == '已完成']
first = done.groupby('user_id')['order_date'].min()
second = (done.merge(first.rename('first_date'), on='user_id')
              .query('order_date > first_date')
              .groupby('user_id')['order_date'].min())

rows = []
for mm in [f'2024-{m:02d}' for m in range(1, 10)]:
    cohort = users[users['signup_date'].dt.strftime('%Y-%m') == mm]
    retained = 0
    for uid in cohort['user_id']:
        if uid in first.index and uid in second.index:
            if (second[uid] - first[uid]).days <= 30:
                retained += 1
    rows.append({'cohort': mm, 'users': len(cohort), 'd30_buyers': retained,
                 'd30_rate': retained / len(cohort) if len(cohort) else 0})

import pandas as pd
out = pd.DataFrame(rows).set_index('cohort')
print(out.round({'d30_rate': 3}).to_string())`,
        },
      ],
    },
    {
      id: 'biz-l-5-2',
      title: 'RFM 分层与运营策略：从人群到预算',
      difficulty: 4,
      content: `
### 学习目标

学完本节，你应该能够：

- 定义 R/F/M 的口径、打分方式与快照日期；
- 把用户分成可行动的人群，并匹配运营策略；
- 用 SQL/Pandas 生成分层名单；
- 用对照组验证策略增量，而不是只看分层后的自然表现。

### 前置知识

cohort 与留存；groupby 聚合。

### 业务背景

私域团队有 5 万元月度预算，想提升复购。全员发券会亏，只发高价值用户又浪费了沉睡人群。你打开 RFM：核心价值用户约 180 人，高价值沉睡约 775 人，流失低价值约 1,392 人。预算该怎么分？

### 直觉理解

RFM 像给用户贴三张标签：最近买没买（R）、买得频不频（F）、花得多不多（M）。三张标签组合起来，就能回答「谁值得花多少钱去唤醒」。它不是预测模型，而是一套可解释、可落地的分层语言。

### 核心概念与原理详解

## 1. 三个维度的口径

- **R（Recency）**：距快照日期的天数；越小越活跃；
- **F（Frequency）**：统计窗口内的已完成订单数；
- **M（Monetary）**：统计窗口内的累计实付金额（扣退款）。

必须写清：快照日期、统计窗口（全历史还是近 12 个月）、是否排除退款/测试单。

## 2. 打分方式

- **固定阈值**：R ≤30/≤90/>90，F ≥4/2–3/1，M ≥800/300–799/<300；
- **分位数**：按 20/40/60/80 分位切五档；
- **业务定义**：如「90 天未购视为沉睡」。

固定阈值易解释，分位数更稳健但会随人群变化。两者都可以，关键是稳定与披露。

## 3. 八类人群与策略

| 人群 | 特征 | 策略 |
| --- | --- | --- |
| 重要价值 | R 高、F 高、M 高 | 专属权益、优先客服、新品优先购 |
| 重要发展 | R 高、M 高、F 低 | 提升频次：订阅、组合装、复购券 |
| 重要保持 | R 低、F 高、M 高 | 唤醒：回访问卷、专属召回、限时权益 |
| 重要挽留 | R 低、M 高、F 低 | 高价值流失预警：一对一触达 |
| 一般价值/保持 | 中等 | 低成本自动化运营 |
| 新客/潜力 | R 高、F 低、M 低 | 新手引导、首单后 7 天二单券 |
| 流失 | R 低、F 低、M 低 | 低成本召回或放弃，算清 ROI |

## 4. 分层不是目的，增量才是

分层后直接看「召回组的复购率」会高估效果，因为愿意响应的人本来就活跃。正确做法：

- 每个策略留 10%–20% 对照组；
- 比较「处理组 − 对照组」的增量复购与增量毛利；
- 把预算分配给「增量毛利 / 触达成本」最高的人群。

## 5. 名单落地

运营需要的是「可执行的名单」：user_id、分层、推荐动作、触达渠道、预算上限、排除规则（如近 7 天已触达）。只给一个分层汇总表，策略落不下去。

<RfmMatrixDemo />

### 示例：生成 RFM 分层

下面的代码以 2024-12-31 为快照，计算每个付费用户的 R/F/M 与分层人数。你可以调整阈值，观察人群结构如何变化。

### 常见误区

- **M 用 GMV 含退款**：高估用户价值；
- **分层后不做对照**：把自然复购当成策略效果；
- **只给汇总不给名单**：运营无法执行。

### 本节交付物

一份 RFM 分层名单（含推荐动作与排除规则）+ 一张预算分配建议表 + 一个对照验证方案。
`,
      tips: [
        { kind: 'note', text: '快照日期决定 R 的分布。做月度运营时，每月固定一天做快照，避免名单口径漂移。' },
        { kind: 'pitfall', text: '「重要挽留」人群价值高但人数少，召回成本也高。先算「增量毛利 / 触达成本」，再决定是否一对一。' },
        { kind: 'interview', text: '面试讲 RFM，重点不是背八类人群，而是讲「口径—分层—策略—对照验证」的闭环。' },
      ],
      demos: [
        {
          title: 'RFM 分层与人群规模',
          lang: 'python',
          setupDataset: 'biz',
          code: `snap = pd.Timestamp('2024-12-31')
done = orders[orders['status'] == '已完成']
rfm = done.groupby('user_id').agg(
    last=('order_date', 'max'),
    F=('order_id', 'count'),
    M=('amount', 'sum'),
)
rfm['R_days'] = (snap - rfm['last']).dt.days
rfm['R'] = rfm['R_days'].map(lambda d: 3 if d <= 30 else 2 if d <= 90 else 1)
rfm['Fs'] = rfm['F'].map(lambda f: 3 if f >= 4 else 2 if f >= 2 else 1)
rfm['Ms'] = rfm['M'].map(lambda m: 3 if m >= 800 else 2 if m >= 300 else 1)

def segment(r):
    if r['R'] == 3 and r['Fs'] == 3 and r['Ms'] == 3: return '重要价值'
    if r['R'] == 3 and r['Fs'] == 3: return '一般价值'
    if r['R'] == 3 and r['Ms'] == 3: return '重要发展'
    if r['R'] == 3: return '新客/潜力'
    if r['Fs'] == 3 and r['Ms'] == 3: return '重要保持'
    if r['Ms'] == 3: return '重要挽留'
    if r['Fs'] >= 2: return '一般保持'
    return '流失'

rfm['segment'] = rfm.apply(segment, axis=1)
summary = rfm.groupby('segment').agg(users=('M', 'size'), avg_m=('M', 'mean'), avg_r=('R_days', 'mean'))
print(summary.round(0).sort_values('users', ascending=False))
print('\\n合计付费用户：', len(rfm))`,
        },
      ],
    },
    {
      id: 'biz-l-5-3',
      title: 'LTV、CAC 与增长健康度：投放到底能不能跑通',
      difficulty: 5,
      content: `
### 学习目标

学完本节，你应该能够：

- 用贡献毛利口径计算 LTV，而不是用 GMV；
- 计算分渠道 CAC、LTV/CAC 与回收周期；
- 解释「首年亏损、终身回本」的条件与风险；
- 给出预算调整与止损建议。

### 前置知识

cohort、留存；基本的除法与比率。

### 业务背景

投放负责人要求把信息流预算翻倍，理由是「GMV 占比 30%」。财务反问：「每获取一个用户，我们到底赚不赚钱？」你算出：2023 年信息流 cohort 首年每注册用户毛利约 245 元，CAC 约 286 元，LTV/CAC≈0.86；自然流量与私域约 3.6。预算会议的气氛瞬间变了。

### 直觉理解

CAC 是「买一个用户花多少钱」，LTV 是「这个用户一辈子能贡献多少毛利」。LTV/CAC 像一门生意的「投入产出比」：大于 3 通常被认为健康，1–3 需要谨慎，小于 1 意味着首年卖一个亏一个，只能靠后续复购回本。

### 核心概念与原理详解

## 1. LTV 的三种口径

| 口径 | 公式 | 用途 | 风险 |
| --- | --- | --- | --- |
| GMV LTV | 累计 GMV | 规模叙事 | 严重高估 |
| 毛利 LTV | 累计 GMV − 成本 | 单位经济 | 需准确成本 |
| 贡献毛利 LTV | 毛利 − 履约/客服/退款 | 最严格 | 数据要求高 |

**永远不要用 GMV 算 LTV/CAC。** GMV 里包含成本、折扣与退款，用它算出来的比率会虚高 2–4 倍。

## 2. CAC 的完整口径

$$CAC = \\frac{市场费用 + 销售人力 + 工具/代理费}{新增付费用户数}$$

只算广告费会低估 CAC。还要区分：

- **Blended CAC**：全部市场费用 / 全部新客；
- **Paid CAC**：某付费渠道费用 / 该渠道新客；
- **Marginal CAC**：增量花费 / 增量新客（最接近真实决策）。

## 3. LTV/CAC 与回收周期

简化模型：

$$LTV = \\frac{ARPU \\times 毛利率}{月流失率}, \\quad Payback = \\frac{CAC}{ARPU \\times 毛利率}$$

- LTV/CAC ≥ 3：通常认为健康，可放量；
- 1–3：需要优化留存/客单或降 CAC；
- < 1：首年亏损，必须靠后续复购或融资支撑。

回收周期比比率更直观：如果 18 个月才回本，而用户平均 12 个月就流失，这门生意永远回不了本。

## 4. 首年 vs 终身

首年 LTV/CAC < 1 不必然意味着停投。要看：

- 后续年份的复购与毛利；
- 留存曲线的平台期；
- 资金成本与现金流；
- 竞争格局与战略价值。

但也不能用「终身价值」无限美化：终身 LTV 的假设越乐观，越要给出敏感性分析。

## 5. 增长飞轮

$$留存 \\uparrow \\Rightarrow LTV \\uparrow \\Rightarrow 可承受 CAC \\uparrow \\Rightarrow 投放规模 \\uparrow$$

增长的本质不是「买更多流量」，而是「让每个用户值更多钱」。留存是飞轮的轴心。

<LtvCacDemo />

### 示例：分渠道 LTV/CAC

下面的代码用 2023 年 cohort 与 spend 表，计算各渠道首年每注册用户毛利 LTV、CAC 与比率。请重点看信息流/搜索与自然/私域的差距。

### 常见误区

- **用 GMV 算 LTV**：虚高；
- **只算广告费**：低估 CAC；
- **用最优质的 cohort 代表未来**：高估终身价值；
- **首年亏损就立刻停投**：忽略后续复购与战略价值。

### 本节交付物

一张「分渠道 LTV/CAC 与回收周期」表 + 一份预算调整/止损建议 + 一个 12 个月监控计划。
`,
      tips: [
        { kind: 'interview', text: '面试问「怎么判断投放是否健康」，答「毛利口径 LTV/CAC + 回收周期 + 分渠道 cohort 留存」，并主动指出 GMV 口径的陷阱。' },
        { kind: 'pitfall', text: 'LTV/CAC 的分子分母要用同一人群口径。用「付费用户 LTV」除以「全部新客 CAC」，会系统性高估。' },
        { kind: 'note', text: '首年 LTV/CAC < 1 的渠道，先看回收周期与留存平台，再决定停投/缩量/优化，不要一刀切。' },
      ],
      demos: [
        {
          title: '分渠道 LTV/CAC（2023 cohort）',
          lang: 'python',
          setupDataset: 'biz',
          code: `done = orders[orders['status'] == '已完成'].copy()
done['gp'] = done['amount'] - done['cost']
first = done.groupby('user_id')['order_date'].min()
cohort = users[users['signup_date'].dt.year == 2023].copy()
cohort['first_date'] = cohort['user_id'].map(first)

m = done.merge(cohort[['user_id', 'channel', 'first_date']], on='user_id', how='inner')
m = m[(m['order_date'] - m['first_date']).dt.days.between(0, 365)]

gp = m.groupby('channel')['gp'].sum()
new_users = cohort.groupby('channel').size()
cost = spend[spend['month'].str.startswith('2023')].groupby('channel')['spend'].sum()

out = pd.DataFrame({
    'new_users': new_users,
    'ltv_12m': gp / new_users,
    'cac': cost / new_users,
})
out['ltv_cac'] = out['ltv_12m'] / out['cac']
out['payback_months'] = out['cac'] / (out['ltv_12m'] / 12)
print(out.round(2).sort_values('ltv_cac', ascending=False))`,
        },
      ],
    },
  ],
  exercises,
};
