import type { Chapter, Exercise } from '../../../types';

const exercises: Exercise[] = [
  /* ── 4-1 ── */
  {
    id: 'biz-e-4-1-1',
    type: 'single',
    difficulty: 3,
    question:
      '一个结算页按钮实验：实验组相对提升 +2.1%，p = 0.21，每组样本 12,000 人。下面哪个结论最专业？',
    options: [
      { value: 'A', text: '实验组更好，应该立刻全量上线' },
      { value: 'B', text: 'p > 0.05，证明实验组没有效果' },
      { value: 'C', text: '证据不足：既不能确认有效，也不能证明无效；应看置信区间与检验力，必要时延长实验' },
      { value: 'D', text: '把 p 值阈值改成 0.2，就可以上线了' },
    ],
    answer: 'C',
    explanation:
      'p=0.21 只说明「在当前样本下，观察到的差异不足以排除随机波动」，不等于「真实效果为 0」。要看置信区间是否包含有业务意义的效应、检验力是否足够、以及延长实验的成本。把阈值改成 0.2 是自欺欺人。',
    relatedLessonId: 'biz-l-4-1',
    tags: ['p 值', '实验结论'],
  },
  {
    id: 'biz-e-4-1-2',
    type: 'multiple',
    difficulty: 3,
    question: '设计一个 AB 实验时，下面哪些必须在开始前确定？（多选）',
    options: [
      { value: 'A', text: '主指标、护栏指标与探索指标' },
      { value: 'B', text: '最小可检测效应（MDE）与所需样本量' },
      { value: 'C', text: '实验周期、停止规则与分流方式' },
      { value: 'D', text: '看到显著结果后再决定主指标' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 是典型的事后挑选指标（p-hacking）。主指标、样本量、周期与停止规则必须在实验前写进文档；事后只能做预先声明好的分层分析，不能临时换指标。',
    relatedLessonId: 'biz-l-4-1',
    tags: ['实验设计', 'MDE'],
  },
  {
    id: 'biz-e-4-1-3',
    type: 'fill',
    difficulty: 2,
    question:
      '统计显著性常用 α = ______；检验力通常要求达到 ______；在样本量估算中，效应越小，所需样本量越 ______。',
    blanks: [['0.05', '5%'], ['80%', '0.8', '80'], ['大', '多']],
    explanation:
      'α 是「无效果时误判为有效」的概率，检验力是「有效果时能检出」的概率。MDE 越小，所需样本越大，且呈平方关系。很多「不显著」的实验，本质是样本量根本不够。',
    relatedLessonId: 'biz-l-4-1',
    tags: ['显著性', '检验力'],
  },
  {
    id: 'biz-e-4-1-4',
    type: 'code',
    difficulty: 4,
    question:
      '实现双比例 z 检验：对照组 50,000 人、转化 1,600；实验组 50,000 人、转化 1,720。计算 z、双侧 p 值与差值 95% 置信区间（ci_low, ci_high），赋给 z、p_value、ci_low、ci_high。',
    starterCode: `import math

def norm_cdf(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))

n1 = n2 = 50_000
x1, x2 = 1_600, 1_720
p1, p2 = x1 / n1, x2 / n2
pooled = (x1 + x2) / (n1 + n2)

se0 = math.sqrt(pooled * (1 - pooled) * (2 / n1))
z = ___
p_value = ___
se_diff = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
ci_low = ___
ci_high = ___
(z, p_value, ci_low, ci_high)`,
    expectedOutput: 'z≈2.13，p≈0.033，置信区间整体在 0 右侧',
    setupDataset: 'biz',
    tests: `assert 2.0 < z < 2.3, z
assert 0.02 < p_value < 0.05, p_value
assert ci_low > 0, ci_low
assert ci_high < 0.005, ci_high`,
    answer: `import math

def norm_cdf(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))

n1 = n2 = 50_000
x1, x2 = 1_600, 1_720
p1, p2 = x1 / n1, x2 / n2
pooled = (x1 + x2) / (n1 + n2)

se0 = math.sqrt(pooled * (1 - pooled) * (2 / n1))
z = (p2 - p1) / se0
p_value = 2 * (1 - norm_cdf(abs(z)))
se_diff = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
ci_low = (p2 - p1) - 1.96 * se_diff
ci_high = (p2 - p1) + 1.96 * se_diff
(z, p_value, ci_low, ci_high)`,
    explanation:
      '对照组 3.2%，实验组 3.44%，绝对提升 0.24pp、相对提升 7.5%。z≈2.13、p≈0.033，在 α=0.05 下显著；置信区间约 [0.02pp, 0.46pp]，整体在 0 右侧但下界很薄，说明效应真实但不大，落地还要看护栏指标与长期效果。',
    relatedLessonId: 'biz-l-4-1',
    tags: ['Python', 'AB 实验', 'z 检验'],
  },
  {
    id: 'biz-e-4-1-5',
    type: 'open',
    difficulty: 4,
    question:
      '请为「结算页按钮颜色从蓝色改成橙色」设计一个 AB 实验：写出假设、主指标、护栏指标、分流方式、样本量估算思路与决策规则。',
    referenceAnswer:
      '假设：橙色按钮对比度更高，能让更多用户注意到「去支付」，从而提升结算→支付转化率。主指标：结算页→支付成功率（支付订单数 / 进入结算人数）。护栏指标：支付失败率、退款率、客单价、页面加载时长、客服投诉率。分流：按 user_id 哈希 50/50，实验前做 SRM 检查；同一用户始终进入同一组。样本量：按基线 55%、MDE 相对 +5%、α=0.05、power=80% 估算每组所需人数，再按日流量确定周期；周期至少覆盖一个完整周，避免星期效应。决策：显著为正且护栏不恶化 → 上线；显著为负 → 不上线并复盘；不显著 → 看置信区间，若上界仍低于业务最小收益则停止，否则延长实验或换更大 MDE。',
    rubric: [
      { point: '假设具体、可证伪，指向机制', score: 20 },
      { point: '主指标与护栏指标齐全', score: 25 },
      { point: '分流与 SRM 检查说明清楚', score: 20 },
      { point: '样本量/周期估算有依据', score: 20 },
      { point: '决策规则覆盖正/负/不显著三种结果', score: 15 },
    ],
    keywords: ['假设', '主指标', '护栏', '分流', '样本量', 'SRM', '显著', '周期'],
    explanation:
      '实验设计的核心不是「跑个 t 检验」，而是把业务问题变成可证伪的假设，并预先规定「看到什么结果做什么决策」。没有决策规则的实验，最后一定会变成「挑一个好看的指标上线」。',
    relatedLessonId: 'biz-l-4-1',
    tags: ['实验设计', '决策规则'],
  },

  /* ── 4-2 ── */
  {
    id: 'biz-e-4-2-1',
    type: 'single',
    difficulty: 3,
    question:
      '实验计划 50/50 分流，实际对照组 48.1%、实验组 51.9%，样本量 20 万，卡方检验 p<0.001。这最可能说明什么？',
    options: [
      { value: 'A', text: '实验效果显著，可以上线' },
      { value: 'B', text: '发生 SRM（样本比例失调），分流或埋点可能有问题，应先排查再分析结果' },
      { value: 'C', text: '51.9% 更接近真实流量，不用管' },
      { value: 'D', text: '样本量太大导致的正常波动' },
    ],
    answer: 'B',
    explanation:
      'SRM（Sample Ratio Mismatch）是实验可信度的第一道红线。50/50 设计下出现 48.1/51.9 且 p<0.001，说明分流、曝光或埋点存在系统性偏差。此时任何指标差异都可能是偏差造成的，必须先修复分流再谈结论。',
    relatedLessonId: 'biz-l-4-2',
    tags: ['SRM', '实验可信度'],
  },
  {
    id: 'biz-e-4-2-2',
    type: 'multiple',
    difficulty: 3,
    question: '下面哪些会破坏 AB 实验的可信度？（多选）',
    options: [
      { value: 'A', text: '每天看 p 值，显著就停止实验' },
      { value: 'B', text: '同时检验 20 个指标，挑一个显著的汇报' },
      { value: 'C', text: '实验组与对照组的新老客占比差异很大' },
      { value: 'D', text: '实验前就写死主指标、样本量与停止规则' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'A 是偷看偏差（peeking），B 是多重比较，C 是分流不均/混杂。D 是正确做法，不是破坏可信度。实验的严谨性来自「事前承诺 + 事后不挑」。',
    relatedLessonId: 'biz-l-4-2',
    tags: ['实验陷阱', '多重比较'],
  },
  {
    id: 'biz-e-4-2-3',
    type: 'judge',
    difficulty: 2,
    question: '实验做到第 3 天，主指标 p=0.04，应该立刻停止实验并上线。',
    answer: false,
    explanation:
      '错误。提前看结果并因显著而停止，会严重抬高假阳性率（peeking bias）。应按照事前约定的样本量/周期运行；若必须做序贯检验，要用专门的序贯方法（如 alpha spending）并提前声明。',
    relatedLessonId: 'biz-l-4-2',
    tags: ['偷看偏差', '实验陷阱'],
  },
  {
    id: 'biz-e-4-2-4',
    type: 'fill',
    difficulty: 2,
    question:
      '同时检验多个指标时，常用 ______ 校正来控制族错误率；在探索性分析中，也可用 ______ 控制错误发现率。',
    blanks: [['Bonferroni', 'bonferroni', '邦费罗尼'], ['FDR', 'Benjamini-Hochberg', 'BH']],
    explanation:
      'Bonferroni 把 α 除以检验次数，保守但简单；FDR（Benjamini-Hochberg）在探索性多指标场景更常用，允许一定比例的误报。无论哪种，都要在实验前声明。',
    relatedLessonId: 'biz-l-4-2',
    tags: ['多重比较', 'FDR'],
  },
  {
    id: 'biz-e-4-2-5',
    type: 'code',
    difficulty: 4,
    question:
      '下面是一个辛普森悖论的数据：新客 A 组 1,000 人转化 30，B 组 4,000 人转化 160；老客 A 组 4,000 人转化 480，B 组 1,000 人转化 130。请计算 A/B 的总体转化率与分群转化率，并输出 overall_a、overall_b、new_a、new_b、old_a、old_b。',
    starterCode: `new_a, new_b = 30 / 1000, 160 / 4000
old_a, old_b = 480 / 4000, 130 / 1000

overall_a = ___
overall_b = ___
(overall_a, overall_b, new_a, new_b, old_a, old_b)`,
    expectedOutput: '总体 A 10.2% > B 5.8%，但新客与老客内部 B 都更高',
    setupDataset: 'biz',
    tests: `assert abs(overall_a - 0.102) < 1e-9, overall_a
assert abs(overall_b - 0.058) < 1e-9, overall_b
assert new_b > new_a and old_b > old_a, '分群内 B 应更高'
assert overall_a > overall_b, '总体却出现反转'`,
    answer: `new_a, new_b = 30 / 1000, 160 / 4000
old_a, old_b = 480 / 4000, 130 / 1000

overall_a = (30 + 480) / 5000
overall_b = (160 + 130) / 5000
(overall_a, overall_b, new_a, new_b, old_a, old_b)`,
    explanation:
      'A 组 80% 是老客（高转化），B 组 80% 是新客（低转化），人群结构差异导致了总体反转。实验分流必须保证各群占比一致；观测数据做对比时，要用分层分析、标准化或回归控制结构差异。',
    relatedLessonId: 'biz-l-4-2',
    tags: ['辛普森悖论', '分层'],
  },

  /* ── 4-3 ── */
  {
    id: 'biz-e-4-3-1',
    type: 'single',
    difficulty: 3,
    question: '双重差分（DID）最关键的识别假设是？',
    options: [
      { value: 'A', text: '处理组与对照组在干预前的趋势平行' },
      { value: 'B', text: '处理组与对照组的样本量完全相等' },
      { value: 'C', text: '结果变量服从正态分布' },
      { value: 'D', text: '干预后处理组一定增长更快' },
    ],
    answer: 'A',
    explanation:
      'DID 用「对照组的后期变化」作为处理组的反事实。只有干预前两组趋势平行，才能把干预后的差异归因于处理。样本量、分布不是核心假设；D 是结论，不是假设。',
    relatedLessonId: 'biz-l-4-3',
    tags: ['DID', '平行趋势'],
  },
  {
    id: 'biz-e-4-3-2',
    type: 'multiple',
    difficulty: 4,
    question: '做 DID 分析时，下面哪些是值得做的稳健性检验？（多选）',
    options: [
      { value: 'A', text: '画干预前多期趋势图，检查是否平行' },
      { value: 'B', text: '做安慰剂检验：把干预时间提前到真实干预之前' },
      { value: 'C', text: '换一个未受干预的对照组，看结论是否稳定' },
      { value: 'D', text: '只要回归系数显著，就不需要做稳健性检验' },
    ],
    answer: ['A', 'B', 'C'],
    explanation:
      'D 是危险的。DID 的显著性很容易被趋势差异、共同冲击、组成变化制造出来。事件研究、安慰剂检验、替代对照组、排除同期政策，都是必要的稳健性检查。',
    relatedLessonId: 'biz-l-4-3',
    tags: ['DID', '稳健性'],
  },
  {
    id: 'biz-e-4-3-3',
    type: 'fill',
    difficulty: 2,
    question:
      'DID 估计量 = （处理组后期 − 处理组前期）− （______ 后期 − ______ 前期）。',
    blanks: [['对照组', '控制组'], ['对照组', '控制组']],
    explanation:
      'DID 把「处理组的变化」减去「对照组的变化」，从而差掉共同的时间趋势。写成回归就是 Treat × Post 的交互项系数。',
    relatedLessonId: 'biz-l-4-3',
    tags: ['DID', '公式'],
  },
  {
    id: 'biz-e-4-3-4',
    type: 'code',
    difficulty: 4,
    question:
      '2024-07-01 杭州试点「极速退款」。请用 users 与已完成 orders 计算：2024 上半年（H1）与下半年（H2）杭州、其他城市每千名注册用户的订单数，并计算 DID 估计（(杭州H2-杭州H1) - (其他H2-其他H1)），赋给 did。',
    starterCode: `base = orders[orders['status'] == '已完成'].copy()
base['city'] = base['user_id'].map(users.set_index('user_id')['city'])
base['half'] = base['order_date'].dt.month.apply(lambda m: 'H1' if m <= 6 else 'H2')
base = base[base['order_date'].dt.year == 2024]

counts = base.groupby(['city', 'half']).size()
users_n = users.groupby('city').size()

def per_k(city, half):
    return counts.get((city, half), 0) / users_n[city] * 1000

hz_h1, hz_h2 = per_k('杭州', 'H1'), per_k('杭州', 'H2')
other_h1 = counts.xs('H1', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000
other_h2 = counts.xs('H2', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000

did = ___
(hz_h1, hz_h2, other_h1, other_h2, did)`,
    expectedOutput: '杭州 H1≈452、H2≈806；其他 H1≈473、H2≈674；DID≈+153/千人',
    setupDataset: 'biz',
    tests: `assert 430 < hz_h1 < 470, hz_h1
assert 780 < hz_h2 < 830, hz_h2
assert 455 < other_h1 < 490, other_h1
assert 650 < other_h2 < 695, other_h2
assert 130 < did < 175, did`,
    answer: `base = orders[orders['status'] == '已完成'].copy()
base['city'] = base['user_id'].map(users.set_index('user_id')['city'])
base['half'] = base['order_date'].dt.month.apply(lambda m: 'H1' if m <= 6 else 'H2')
base = base[base['order_date'].dt.year == 2024]

counts = base.groupby(['city', 'half']).size()
users_n = users.groupby('city').size()

def per_k(city, half):
    return counts.get((city, half), 0) / users_n[city] * 1000

hz_h1, hz_h2 = per_k('杭州', 'H1'), per_k('杭州', 'H2')
other_h1 = counts.xs('H1', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000
other_h2 = counts.xs('H2', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000

did = (hz_h2 - hz_h1) - (other_h2 - other_h1)
(hz_h1, hz_h2, other_h1, other_h2, did)`,
    explanation:
      '杭州上半年与下半年人均订单都上升，但其他城市也在上升。DID 把共同趋势差掉，得到约 +153 单/千人的增量，约相当于反事实水平的 +23%。注意：这是「人均订单」口径，仍需检查干预前多期趋势、同期其他政策与城市组成变化。',
    relatedLessonId: 'biz-l-4-3',
    tags: ['Python', 'DID', '杭州'],
  },
  {
    id: 'biz-e-4-3-5',
    type: 'open',
    difficulty: 4,
    question:
      '老板想在 10 个城市同时上线会员体系，无法做随机实验。请设计一个准实验方案评估效果，并说明最可能被质疑的地方与应对。',
    referenceAnswer:
      '方案：选择与上线城市在规模、客单价、增长趋势上相近的未上线城市作为对照组，使用「城市 × 月份」面板数据做 DID；上线时间错开的城市可用交错 DID（Callaway-Sant\'Anna）或事件研究。指标：人均订单、复购率、会员渗透率、毛利。稳健性：画上线前 6 个月趋势；做安慰剂检验（把上线时间提前 6 个月）；替换对照组（同区域/同规模城市）；控制同期大促与投放变化；必要时用倾向得分或合成控制法构造更可比的反事实。最可能被质疑：上线城市本来就是增长更快的城市（选择偏差）、同期其他政策、城市间溢出。应对：提前做可比性检验、披露平行趋势、做多种对照组与安慰剂检验，并把结论写成「在该组假设下成立」。',
    rubric: [
      { point: '提出 DID/合成控制/匹配等准实验方法', score: 25 },
      { point: '明确处理组、对照组、时间窗口与指标', score: 20 },
      { point: '至少 3 项稳健性/安慰剂检验', score: 30 },
      { point: '识别选择偏差、同期政策、溢出等威胁', score: 15 },
      { point: '结论边界表述严谨', score: 10 },
    ],
    keywords: ['DID', '对照组', '平行趋势', '安慰剂', '合成控制', '匹配', '稳健'],
    explanation:
      '准实验的核心不是「跑出显著」，而是「让读者相信反事实可信」。把识别假设、威胁与稳健性检验写清楚，比一个漂亮的系数更有价值。',
    relatedLessonId: 'biz-l-4-3',
    tags: ['准实验', 'DID', '方案设计'],
  },
];

export const bizCh4: Omit<Chapter, 'courseId' | 'order'> = {
  id: 'biz-4',
  title: '验证因果：实验与准实验',
  goal: '用 AB 实验与 DID 把「相关」推进到「因果」，并知道每种方法的边界',
  lessons: [
    {
      id: 'biz-l-4-1',
      title: 'AB 实验：从假设到决策',
      difficulty: 5,
      content: `
### 学习目标

学完本节，你应该能够：

- 把一个业务想法写成可证伪的实验假设；
- 选对主指标、护栏指标与探索指标；
- 估算样本量、理解 p 值、置信区间与检验力；
- 用决策矩阵处理「显著为正 / 显著为负 / 不显著」三种结果。

### 前置知识

基础统计（均值、比例、正态分布）；不要求会推导公式，但要理解含义。

### 业务背景

产品经理说：「把结算按钮改成橙色，肯定能提升转化。」你被拉进评审会。老板问：「怎么证明？」你需要在两周内给出一个可信的答案，而不是上线后看大盘「好像涨了」。

### 直觉理解

AB 实验像一场公平的赛跑：两组人除了「按钮颜色」不同，其他条件尽量一样。跑完后，如果差异大到「用运气解释不通」，我们才说颜色有效。样本量决定我们能分辨多小的差异；p 值与置信区间决定我们有多确定。

### 核心概念与原理详解

## 1. 假设怎么写

坏假设：「橙色按钮更好。」

好假设：「因为橙色与页面主色对比更强，用户更容易注意到『去支付』，所以结算→支付转化率会提升 5% 以上；如果提升，支付失败率不应上升。」

好假设包含：**机制、方向、幅度、护栏**，因此可以被证伪。

## 2. 三类指标

| 类型 | 作用 | 例子 |
| --- | --- | --- |
| 主指标 | 判断成败 | 结算→支付转化率 |
| 护栏指标 | 防止「赢了指标、输了体验」 | 支付失败率、退款率、客单价、加载时长、投诉率 |
| 探索指标 | 解释机制、发现副作用 | 点击率、停留时长、分设备转化 |

主指标只能有一个（或一个很小的集合），且必须在实验前确定。

## 3. 样本量、MDE 与检验力

- **MDE**：你希望检出的最小效应；
- **α**：无效果时误判为有效的概率，常用 0.05；
- **检验力**：有效果时能检出的概率，常用 80%。

样本量与 MDE 的平方成反比：想把可检测效应减半，样本量要变成 4 倍。很多团队抱怨「实验总是不显著」，本质是样本量只够检测 20% 的提升，却想验证 2% 的改动。

## 4. p 值与置信区间

- p 值：在「真实无差异」的假设下，观察到当前或更极端结果的概率；
- 置信区间：真实效应的一个区间估计，比单个 p 值提供更多信息。

**p < 0.05 不等于「效果很大」**，只说明「不太可能是运气」。落地决策还要看效应量、置信区间下界、成本与护栏。

## 5. 决策矩阵

| 结果 | 统计判断 | 业务动作 |
| --- | --- | --- |
| 显著为正，护栏不恶化 | 可以上线 | 灰度放量，持续监控 |
| 显著为正，但护栏恶化 | 有代价的胜利 | 评估是否值得，或优化后重测 |
| 显著为负 | 不上线 | 复盘机制，避免重复踩坑 |
| 不显著 | 证据不足 | 看置信区间：若上界低于业务最小收益则停止；否则延长/扩大样本 |

<AbTestSimulatorDemo />

### 示例：双比例 z 检验

下面的代码实现两组转化率的 z 检验、p 值与置信区间。你可以改样本量和转化数，观察「显著」如何随样本量变化。

### 常见误区

- **不显著就说「没效果」**：可能只是样本不够；
- **显著就上线**：忽略护栏与效应量；
- **实验中途看到显著就停**：偷看偏差会抬高假阳性。

### 本节交付物

一份实验设计文档：假设、指标、分流、样本量、周期、决策规则、风险与回滚方案。
`,
      tips: [
        { kind: 'interview', text: '面试问「p=0.04 说明什么」，标准答法是「在无差异假设下，观察到该结果的概率为 4%；它不等于效果有 96% 的概率为真」。' },
        { kind: 'pitfall', text: '主指标越多，越容易碰巧显著。实验前锁定主指标，其余指标只做解释与护栏。' },
        { kind: 'note', text: '实验周期至少覆盖一个完整周，避开节假日与大促；否则星期效应会把结果带偏。' },
      ],
      demos: [
        {
          title: '双比例 z 检验与置信区间',
          lang: 'python',
          setupDataset: 'biz',
          code: `import math

def norm_cdf(z):
    return 0.5 * (1 + math.erf(z / math.sqrt(2)))

def two_prop(x1, n1, x2, n2):
    p1, p2 = x1 / n1, x2 / n2
    pooled = (x1 + x2) / (n1 + n2)
    se0 = math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2))
    z = (p2 - p1) / se0
    p_value = 2 * (1 - norm_cdf(abs(z)))
    se = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
    return p1, p2, z, p_value, (p2 - p1) - 1.96 * se, (p2 - p1) + 1.96 * se

p1, p2, z, p, lo, hi = two_prop(1_600, 50_000, 1_720, 50_000)
print(f'对照 {p1:.3%}  实验 {p2:.3%}  相对提升 {(p2/p1-1):+.2%}')
print(f'z = {z:.3f}   p = {p:.4f}')
print(f'95% CI = [{lo*100:.3f}pp, {hi*100:.3f}pp]')
print('结论：', '显著' if p < 0.05 else '不显著')`,
        },
      ],
    },
    {
      id: 'biz-l-4-2',
      title: '实验的七个坑：SRM、偷看、多重比较与辛普森',
      difficulty: 5,
      content: `
### 学习目标

学完本节，你应该能够：

- 识别 SRM、偷看偏差、多重比较、新奇效应、辛普森悖论等常见陷阱；
- 在实验开始前设计防呆机制；
- 在结果异常时判断「是效果还是实验坏了」；
- 用分层/标准化处理人群结构差异。

### 前置知识

上一节的 AB 实验基础。

### 业务背景

一个「提升 8%」的实验准备上线，你在复盘时发现：分流比 48.1/51.9，实验组新客占比高 12 个百分点，主指标是 20 个指标里唯一显著的。这不是一个成功实验，而是一个「三个坑同时踩中」的案例。

### 直觉理解

实验的可信度像一张桌子，四条腿分别是：随机分流、口径一致、事前承诺、稳健分析。断一条腿，桌子上的「显著性」就站不住。很多实验不是「效果不存在」，而是「实验本身坏了」。

### 核心概念与原理详解

## 1. SRM：分流比例失调

50/50 设计下，样本比例应接近 50/50。若卡方检验 p<0.01，说明分流/曝光/埋点存在系统性偏差。常见原因：

- 分流哈希只用了设备号，导致多设备用户被重复分到一组；
- 实验组页面加载更慢，曝光埋点丢失；
- 某类用户在实验组被风控拦截。

**SRM 是红线**：先修分流，再谈指标。

## 2. 偷看偏差（peeking）

每天看 p 值，显著就停，会把假阳性率从 5% 抬高到 20% 以上。正确做法：事前定样本量/周期；若必须提前看，使用序贯检验（alpha spending）。

## 3. 多重比较

检验 20 个指标，至少一个「显著」的概率约为 64%。控制方法：Bonferroni（α/检验次数）或 FDR（Benjamini-Hochberg）。更重要的是：主指标必须事前锁定。

## 4. 新奇效应与学习效应

新功能上线初期，用户因「新鲜」而点击，效果会随时间衰减；反之，用户需要学习，效果可能延迟出现。对策：至少跑 2–4 周，观察效应随时间的曲线，而不是只看总平均。

## 5. 辛普森悖论

每个分群都变好，整体却变差，原因是人群结构变了。实验分流必须保证各群占比一致；观测数据对比时，要分层或回归控制结构。

<SimpsonDemo />

## 6. 网络效应与溢出

社交、双边市场、共享库存的实验，处理组会影响对照组（如骑手调度、社交裂变）。此时普通 AB 不成立，需要聚类随机、地理实验或切换实验。

## 7. 埋点与曝光口径

「点击」是曝光后的行为。若实验组曝光埋点丢失，转化率会被高估。实验前要做埋点验收：同一批人、同一口径、两组曝光量是否合理。

### 示例：辛普森悖论复现

下面的代码用一张小表复现「分群都更好、总体更差」：A 组 80% 是老客，B 组 80% 是新客，人群结构差异制造了反转。

### 常见误区

- **只看主指标显著**：不查 SRM、不看护栏；
- **实验组新客多**：把人群差异当成产品效果；
- **一次性实验定终身**：忽略新奇效应与长期留存。

### 本节交付物

一份「实验体检清单」：分流、曝光、口径、SRM、多重比较、护栏、长期效应，逐项打勾。
`,
      tips: [
        { kind: 'pitfall', text: 'SRM 的 p 值要用卡方检验，不要用「看起来差不多」。48/52 在 20 万样本下已经非常显著。' },
        { kind: 'interview', text: '面试问「实验显著但不敢上线」，答「先查 SRM 与分流、再看护栏与效应量、最后看长期与外部有效性」。' },
        { kind: 'note', text: '辛普森悖论不是统计花招，而是人群结构变化的真实后果。分层分析是分析师的必修课。' },
      ],
      demos: [
        {
          title: '复现辛普森悖论',
          lang: 'python',
          setupDataset: 'biz',
          code: `import pandas as pd

df = pd.DataFrame({
    'segment': ['新客', '新客', '老客', '老客'],
    'group': ['A', 'B', 'A', 'B'],
    'users': [1000, 4000, 4000, 1000],
    'conv': [30, 160, 480, 130],
})
df['rate'] = df['conv'] / df['users']

print(df.to_string(index=False))
print('\\n分群转化率：')
print(df.pivot(index='segment', columns='group', values='rate').round(4))

overall = df.groupby('group')[['conv', 'users']].sum()
overall['rate'] = overall['conv'] / overall['users']
print('\\n总体：')
print(overall.round(4))
print('\\n人群结构（老客占比）：')
print(df.pivot(index='segment', columns='group', values='users').apply(lambda c: c / c.sum()).round(2))`,
        },
      ],
    },
    {
      id: 'biz-l-4-3',
      title: '不能做实验时：DID 与匹配',
      difficulty: 5,
      content: `
### 学习目标

学完本节，你应该能够：

- 判断一个问题是否适合做 DID；
- 用 2×2 表计算 DID，并解释平行趋势假设；
- 用事件研究/安慰剂检验检查 DID 的稳健性；
- 理解倾向得分匹配的直觉与边界。

### 前置知识

AB 实验基础；均值比较。

### 业务背景

2024 年 7 月 1 日，杭州试点「极速退款」，其他城市没有。老板想知道：这个功能是否提升了复购？你不能随机分配城市，也不能把杭州和北京直接比——杭州本来就更爱买。怎么办？

### 直觉理解

DID 的思路是「差两次」：先看杭州试点前后差多少，再看其他城市同期差多少，最后把后者从前者里减掉。这样就把「所有城市共同的时间趋势」差掉了，剩下的才是政策效果。

<DidDemo />

### 核心概念与原理详解

## 1. 2×2 DID

|  | 试点前 | 试点后 | 变化 |
| --- | --- | --- | --- |
| 杭州（处理组） | 452 | 806 | +354 |
| 其他城市（对照组） | 473 | 674 | +201 |
| DID |  |  | +153 |

（单位：每千名注册用户的订单数）

DID = (806 − 452) − (674 − 473) = +153。含义：在其他条件不变的前提下，极速退款让杭州每千名用户多产生约 153 单。

## 2. 平行趋势假设

DID 的核心假设是：**如果没有试点，杭州与其他城市的后期变化趋势会相同**。这个假设不可直接检验，但可以用干预前多期数据做「事件研究」：

- 画干预前 6–12 个月的趋势，检查是否大致平行；
- 做安慰剂检验：把「试点时间」提前到真实试点之前，若仍能算出显著效果，说明趋势本身有问题；
- 换对照组：同区域城市、同规模城市、合成控制法；
- 控制同期政策与大促。

## 3. 回归写法

$$Y_{it} = \\alpha + \\beta \\cdot Treat_i + \\gamma \\cdot Post_t + \\delta \\cdot (Treat_i \\times Post_t) + \\varepsilon_{it}$$

交互项系数 δ 就是 DID 估计。加入城市与月份固定效应后，可以控制不随时间变化的城市差异与共同冲击。

## 4. 倾向得分匹配（PSM）的直觉

如果处理组与对照组在可观测特征上差异很大，可以先为每个处理组用户找一个「特征最相近」的对照组用户，再比较结果。但 PSM 只能平衡**可观测**变量，无法处理未观测混杂；匹配后的样本也可能失去代表性。它适合作为稳健性检验，而不是因果识别的万能药。

## 5. 结论怎么写

- 识别假设：平行趋势；
- 估计值：+153 单/千人（约 +23%）；
- 稳健性：事件研究、安慰剂、替代对照组；
- 边界：只适用于杭州、试点期、当前产品形态；不能外推到所有城市。

### 示例：杭州 DID 计算

下面的代码用 users 与 orders 计算 H1/H2 的人均订单，并做 2×2 DID。运行后请检查：杭州与其他城市在 H1 的水平差异，以及 H2 的差距变化。

### 常见误区

- **直接比较试点城市与非试点城市**：忽略基线差异；
- **只看回归显著**：不做平行趋势与安慰剂；
- **把 DID 结果外推到所有城市**：外部有效性有限。

### 本节交付物

一份「准实验评估备忘」：识别策略、平行趋势图、DID 估计、稳健性检验、结论边界。
`,
      tips: [
        { kind: 'interview', text: '面试问「不能做 AB 怎么办」，答「DID/合成控制/断点回归/工具变量，并说明各自的识别假设与威胁」，比只报一个方法名更加分。' },
        { kind: 'pitfall', text: '平行趋势不成立时，DID 会把「本来就会发生的增长」算成政策效果。必须先画干预前趋势。' },
        { kind: 'note', text: 'DID 的对照组要尽可能可比。用全国平均做对照，很容易被「一线城市 vs 下沉市场」的结构差异带偏。' },
      ],
      demos: [
        {
          title: '杭州极速退款的 DID',
          lang: 'python',
          setupDataset: 'biz',
          code: `base = orders[orders['status'] == '已完成'].copy()
base['city'] = base['user_id'].map(users.set_index('user_id')['city'])
base['half'] = base['order_date'].dt.month.apply(lambda m: 'H1' if m <= 6 else 'H2')
base = base[base['order_date'].dt.year == 2024]

counts = base.groupby(['city', 'half']).size()
users_n = users.groupby('city').size()

def per_k(city, half):
    return counts.get((city, half), 0) / users_n[city] * 1000

hz_h1, hz_h2 = per_k('杭州', 'H1'), per_k('杭州', 'H2')
other_h1 = counts.xs('H1', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000
other_h2 = counts.xs('H2', level='half').drop('杭州').sum() / users_n.drop('杭州').sum() * 1000
did = (hz_h2 - hz_h1) - (other_h2 - other_h1)

print(f'杭州    H1={hz_h1:.1f}  H2={hz_h2:.1f}  变化={hz_h2-hz_h1:+.1f}')
print(f'其他城市 H1={other_h1:.1f}  H2={other_h2:.1f}  变化={other_h2-other_h1:+.1f}')
print(f'DID = {did:+.1f} 单/千人')
print(f'相对反事实提升 = {did / (hz_h1 + (other_h2-other_h1)):.1%}')

# 月度趋势：检查干预前是否大致平行
m = base.groupby([base['order_date'].dt.strftime('%Y-%m'), 'city']).size().unstack(fill_value=0)
m['杭州_per_k'] = m['杭州'] / users_n['杭州'] * 1000
m['其他_per_k'] = m.drop(columns=['杭州']).sum(axis=1) / users_n.drop('杭州').sum() * 1000
print('\\n月度人均订单（每千人）：')
print(m[['杭州_per_k', '其他_per_k']].round(1).to_string())`,
        },
      ],
    },
  ],
  exercises,
};
