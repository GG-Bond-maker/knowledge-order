/**
 * 业务分析实战图示：七步法 / 漏斗 / 留存 / RFM / 归因瀑布
 *
 * 设计原则：每个图都必须能回答一个业务问题，而不是把正文再抄一遍。
 */

import { useMemo, useState, type CSSProperties } from 'react';
import { C, fmt, clamp, pct } from './theme';
import './pro.css';

/* ═══════════════════════════════════════════════════════════
   1. 数据分析七步法
   ═══════════════════════════════════════════════════════════ */

const WF_STEPS = [
  {
    short: '业务问题',
    icon: '①',
    title: '业务问题：先把「一句话」翻译成「可分析的问题」',
    question: '「8 月信息流 GMV 环比跌了 24%，但大盘几乎没动，帮我看看怎么回事。」',
    input: '老板的一句模糊诉求',
    output: '可分析问题：跌幅由哪些用户、渠道、环节贡献？为什么大盘没有暴露它？',
    tool: '5W1H + 问题树',
    pitfall: '没确认口径就取数：GMV 含不含退款？自然月还是滚动 30 天？',
    artifact: '分析需求单',
  },
  {
    short: '指标口径',
    icon: '②',
    title: '指标与口径：同一个词，三个人三种算法',
    question: '「GMV」到底指下单金额、支付金额，还是扣除退款后的净收入？',
    input: '业务问题 + 公司指标字典',
    output: '唯一口径：GMV = 支付订单金额 − 退款金额，按支付时间归属',
    tool: '指标树 + 口径字典',
    pitfall: '分析同学用支付口径、运营同学用下单口径，汇报现场当场打架。',
    artifact: '口径字典（含时间窗、过滤条件、边界案例）',
  },
  {
    short: '取数',
    icon: '③',
    title: '取数：先拿最小可用数据集，再逐步加维度',
    question: '需要哪些表？订单、明细、用户、流量、投放，怎么 join 才不重复计数？',
    input: '口径字典 + 数据字典',
    output: '可复现的 SQL 查询包：明细层 → 聚合层 → 校验查询',
    tool: 'SQL + 数据血缘',
    pitfall: '订单表 join 明细表后直接 sum，一对多把 GMV 放大了 3 倍。',
    artifact: '带注释与校验的 SQL 查询包',
  },
  {
    short: '清洗',
    icon: '④',
    title: '清洗：把「能跑」的数据变成「敢用」的数据',
    question: '重复订单、测试账号、空值、异常价格、时区错位，哪些必须处理？',
    input: '原始明细 + 数据质量规则',
    output: '清洗脚本 + 质量报告：每条规则删了多少行、为什么',
    tool: 'Pandas',
    pitfall: '静默 dropna，把 30% 的新客订单删掉了，结论直接偏到老客身上。',
    artifact: '可复用清洗脚本 + 质量报告',
  },
  {
    short: '诊断',
    icon: '⑤',
    title: 'EDA 与诊断：先看整体，再拆结构，最后定位异常',
    question: '跌幅集中在哪个月、哪个渠道、哪个品类、哪类用户、哪个漏斗环节？',
    input: '清洗后的分析基座',
    output: '趋势图、结构图、漏斗图、留存热力图，以及 3 个待验证假设',
    tool: 'Pandas + Matplotlib',
    pitfall: '一上来就做复杂模型，连「跌的是新客还是老客」都没拆。',
    artifact: '诊断图表集 + 假设清单',
  },
  {
    short: '归因',
    icon: '⑥',
    title: '归因与实验：把「相关」变成「因果」',
    question: '是投放减少、价格变化，还是产品改版？有没有混杂因素？',
    input: '假设清单 + 实验/自然实验数据',
    output: '贡献度分解 + 因果识别结论（哪些是真正的原因）',
    tool: '贡献度分解 + A/B + DID',
    pitfall: '把「用了券的人客单价高」直接说成「发券能提升客单价」。',
    artifact: '归因备忘 + 实验方案',
  },
  {
    short: '汇报',
    icon: '⑦',
    title: '结论与行动：老板只记得住第一页',
    question: '一句话结论是什么？建议做什么？预期收益与风险是什么？',
    input: '全部分析证据',
    output: '结论先行的一页纸报告 + 可执行的行动清单',
    tool: '金字塔原理 + 图表叙事',
    pitfall: '汇报从「我取了 8 张表」开始，讲到第 20 页才出现结论。',
    artifact: '一页纸报告 + 仪表盘蓝图 + 复盘讲法',
  },
];

export function BizWorkflowDemo() {
  const [step, setStep] = useState(0);
  const cur = WF_STEPS[step];

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 方法论</span>
        <span className="pro-title">数据分析七步法：从一句话到能开会的结论</span>
      </div>

      <div className="pro-wf">
        <div className="pro-wf-rail" role="tablist" aria-label="分析步骤">
          {WF_STEPS.map((s, i) => (
            <button
              key={s.short}
              type="button"
              role="tab"
              aria-selected={i === step}
              className={`pro-wf-step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}
              onClick={() => setStep(i)}
            >
              <span className="pro-wf-dot">{s.icon}</span>
              <span className="pro-wf-name">{s.short}</span>
            </button>
          ))}
          <div className="pro-wf-progress" style={{ height: `${(step / (WF_STEPS.length - 1)) * 100}%` }} />
        </div>

        <div className="pro-wf-panel">
          <div className="pro-wf-case">
            <span className="pro-wf-case-tag">主线案例</span>
            电商 2024 年 6 月 GMV 环比下降 12%，分析师要在周五前给出原因和动作。
          </div>
          <h4>{cur.title}</h4>
          <p className="pro-wf-question">{cur.question}</p>
          <div className="pro-wf-grid">
            <div>
              <span>输入</span>
              <b>{cur.input}</b>
            </div>
            <div>
              <span>输出</span>
              <b>{cur.output}</b>
            </div>
            <div>
              <span>工具</span>
              <b>{cur.tool}</b>
            </div>
            <div className="pro-wf-artifact">
              <span>本步交付物</span>
              <b>{cur.artifact}</b>
            </div>
          </div>
          <div className="pro-warn">
            <b>常见坑</b>：{cur.pitfall}
          </div>
        </div>
      </div>

      <div className="pro-note">
        <b>七步不是瀑布</b>：实际分析会在「诊断 → 归因 → 补取数」之间来回跳；但每一步的交付物必须留下，否则结论无法复现。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. 漏斗分析
   ═══════════════════════════════════════════════════════════ */

const FUNNEL_LABELS = ['曝光', '点击', '加购', '下单', '支付'];
const FUNNEL_CHANNELS = {
  all: { label: '全部流量', stages: [100000, 8200, 2100, 1200, 980] },
  organic: { label: '自然流量', stages: [46000, 5100, 1500, 880, 720] },
  paid: { label: '投放流量', stages: [38000, 2200, 410, 210, 160] },
  private: { label: '私域流量', stages: [16000, 1900, 690, 410, 350] },
} as const;

type ChannelKey = keyof typeof FUNNEL_CHANNELS;

const STAGE_TIPS: Record<string, string> = {
  曝光: '曝光量由渠道预算与人群包规模决定；先确认统计口径是否含重复曝光。',
  点击: '点击率是素材与人群匹配度的第一信号；分渠道、分素材、分人群拆开看。',
  加购: '加购率反映商品详情页的说服力：价格、评价、库存、时效都会影响。',
  下单: '下单率卡在优惠券、运费、支付方式与信任感；注意区分「下单未支付」。',
  支付: '支付率异常先查支付通道故障、风控拦截与库存锁定，再谈用户意愿。',
};

export function FunnelDemo() {
  const [channel, setChannel] = useState<ChannelKey>('all');
  const [selected, setSelected] = useState(2);
  const [fixLeak, setFixLeak] = useState(false);

  const data = FUNNEL_CHANNELS[channel];
  const stages = useMemo(() => {
    const raw = [...data.stages];
    if (!fixLeak) return raw;
    // 改善最大流失环节：该环节及下游按 1.2 倍相对提升
    const rates = raw.map((v, i) => (i === 0 ? 1 : v / raw[i - 1]));
    let leak = 1;
    for (let i = 2; i < rates.length; i += 1) if (rates[i] < rates[leak]) leak = i;
    return raw.map((v, i) => (i >= leak ? Math.round(v * 1.2) : v));
  }, [data, fixLeak]);

  const rates = stages.map((v, i) => (i === 0 ? 1 : v / stages[i - 1]));
  let leakIndex = 1;
  for (let i = 2; i < rates.length; i += 1) if (rates[i] < rates[leakIndex]) leakIndex = i;
  const overall = stages[stages.length - 1] / stages[0];

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 业务诊断</span>
        <span className="pro-title">漏斗：钱到底漏在哪一级？</span>
      </div>

      <div className="pro-tabs">
        {(Object.keys(FUNNEL_CHANNELS) as ChannelKey[]).map((k) => (
          <button
            key={k}
            type="button"
            className={`pro-tab ${k === channel ? 'active' : ''}`}
            onClick={() => setChannel(k)}
          >
            {FUNNEL_CHANNELS[k].label}
          </button>
        ))}
      </div>

      <div className="pro-funnel">
        {stages.map((v, i) => {
          const width = 12 + (v / stages[0]) * 88;
          const isLeak = i === leakIndex;
          return (
            <button
              key={FUNNEL_LABELS[i]}
              type="button"
              className={`pro-funnel-row ${selected === i ? 'active' : ''} ${isLeak ? 'leak' : ''}`}
              onClick={() => setSelected(i)}
            >
              <span className="pro-funnel-label">
                {FUNNEL_LABELS[i]}
                {isLeak && <em className="pro-funnel-leak">最大流失</em>}
              </span>
              <span className="pro-funnel-track">
                <span
                  className="pro-funnel-bar"
                  style={{
                    width: `${width}%`,
                    background: isLeak
                      ? `linear-gradient(90deg, ${C.red}, #f87171)`
                      : `linear-gradient(90deg, ${C.primary}, #6ea0ff)`,
                  }}
                >
                  <span className="pro-funnel-value">{fmt(v)}</span>
                </span>
              </span>
              <span className="pro-funnel-meta">
                {i === 0 ? '—' : `${(rates[i] * 100).toFixed(1)}%`}
                {i > 0 && <em>流失 {fmt(stages[i - 1] - v)}</em>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>整体转化率</span>
          <b>{pct(overall, 2)}</b>
        </div>
        <div className="pro-kpi">
          <span>最大流失环节</span>
          <b style={{ color: C.red }}>{FUNNEL_LABELS[leakIndex]}</b>
        </div>
        <div className="pro-kpi">
          <span>该环节转化率</span>
          <b style={{ color: C.red }}>{pct(rates[leakIndex], 1)}</b>
        </div>
      </div>

      <div className="pro-insight">
        <div>
          <b>{FUNNEL_LABELS[selected]}</b>
          <p>{STAGE_TIPS[FUNNEL_LABELS[selected]]}</p>
        </div>
        <button type="button" className={`pro-switch ${fixLeak ? 'on' : ''}`} onClick={() => setFixLeak(!fixLeak)}>
          {fixLeak ? '已模拟：最大流失环节 +20%' : '模拟：把最大流失环节改善 20%'}
        </button>
      </div>

      {fixLeak && (
        <div className="pro-verdict good">
          修复「{FUNNEL_LABELS[leakIndex]}」后，整体转化率从{' '}
          <b>{pct(data.stages[4] / data.stages[0], 2)}</b> 提升到 <b>{pct(overall, 2)}</b>——
          这就是漏斗分析的价值：先修最大的洞，而不是平均用力。
        </div>
      )}

      <div className="pro-note">
        <b>别只看整体</b>：投放流量曝光大但点击率低，私域流量曝光小但支付率高。分渠道拆漏斗，才能决定预算往哪挪。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. 留存热力图
   ═══════════════════════════════════════════════════════════ */

type Cohort = { label: string; size: number; values: number[] };

const COHORTS: Cohort[] = [
  { label: '1 月', size: 1200, values: [100, 62, 48, 41, 37, 34] },
  { label: '2 月', size: 1350, values: [100, 64, 50, 43, 39, 36] },
  { label: '3 月', size: 1280, values: [100, 66, 52, 45, 41, 38] },
  { label: '4 月', size: 1500, values: [100, 68, 55, 48, 44, 41] },
  { label: '5 月', size: 1620, values: [100, 71, 58, 51, 47, 44] },
  { label: '6 月', size: 1480, values: [100, 73, 61, 54, 50, 47] },
];

export function CohortRetentionDemo() {
  const [uplift, setUplift] = useState(0);
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);

  const data = useMemo(
    () =>
      COHORTS.map((co) => ({
        ...co,
        adjusted: co.values.map((v, i) => (i === 0 ? v : Math.min(96, v + uplift))),
      })),
    [uplift],
  );

  const m1 = data.map((d) => d.adjusted[1]);
  const avgM1 = m1.reduce((a, b) => a + b, 0) / m1.length;
  const latest = data[data.length - 1];
  const cell = hover ? data[hover.r].adjusted[hover.c] : null;

  const color = (v: number) => {
    const alpha = 0.08 + (v / 100) * 0.86;
    return `rgba(47, 107, 255, ${alpha.toFixed(3)})`;
  };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 留存分析</span>
        <span className="pro-title">分群留存：同一款产品，不同月份进来的用户活得不一样</span>
      </div>

      <div className="pro-cohort-head">
        <div className="pro-kpis compact">
          <div className="pro-kpi">
            <span>平均次月留存</span>
            <b>{avgM1.toFixed(1)}%</b>
          </div>
          <div className="pro-kpi">
            <span>最新 cohort 次月</span>
            <b>{latest.adjusted[1].toFixed(1)}%</b>
          </div>
          <div className="pro-kpi">
            <span>最新 cohort 第 6 月</span>
            <b>{latest.adjusted[5].toFixed(1)}%</b>
          </div>
        </div>
        <label className="pro-range">
          <span>模拟产品改进：后续留存 +{uplift}pp</span>
          <input
            type="range"
            min={0}
            max={15}
            step={1}
            value={uplift}
            aria-label="留存提升百分点"
            onChange={(e) => setUplift(parseInt(e.target.value, 10))}
          />
        </label>
      </div>

      <div className="pro-cohort" role="table" aria-label="留存热力图">
        <div className="pro-cohort-corner">cohort</div>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="pro-cohort-col">
            M{i}
          </div>
        ))}
        {data.map((row, r) => (
          <div key={row.label} className="pro-cohort-row">
            <div className="pro-cohort-label">
              {row.label}
              <em>{fmt(row.size)} 人</em>
            </div>
            {row.adjusted.map((v, c) => (
              <button
                key={c}
                type="button"
                className={`pro-cohort-cell ${hover && hover.r === r && hover.c === c ? 'hover' : ''}`}
                style={{ background: color(v), color: v > 55 ? '#fff' : C.ink }}
                onMouseEnter={() => setHover({ r, c })}
                onFocus={() => setHover({ r, c })}
                onMouseLeave={() => setHover(null)}
                onBlur={() => setHover(null)}
                aria-label={`${row.label} 第 ${c} 月留存 ${v}%`}
              >
                {v.toFixed(0)}%
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="pro-cohort-foot">
        <span className="pro-legend">
          <i style={{ background: color(20) }} /> 20%
          <i style={{ background: color(50) }} /> 50%
          <i style={{ background: color(80) }} /> 80%
        </span>
        <span className="pro-cohort-read">
          {hover && cell !== null
            ? `${data[hover.r].label} 第 ${hover.c} 月：${cell}%`
            : '悬停任意格子查看 cohort 与月份；M0 是注册当月。'}
        </span>
      </div>

      <div className="pro-note">
        <b>怎么读</b>：横向看同一 cohort 随时间衰减，纵向看不同月份进来的用户质量。6 月 cohort 的 M1 明显更高——先别急着归功于产品，也可能是渠道结构变了。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. RFM 分层矩阵
   ═══════════════════════════════════════════════════════════ */

type RfmCell = {
  name: string;
  count: number;
  value: number;
  color: string;
  action: string;
  detail: string;
};

const RFM_GRID: RfmCell[][] = [
  [
    { name: '重要价值', count: 820, value: 1860, color: C.green, action: '专属客服 + 新品优先', detail: '最近买过、买得频繁、客单高。别用折扣打扰，用身份感和新品留住。' },
    { name: '重要发展', count: 640, value: 980, color: C.cyan, action: '跨品类推荐 + 会员升级', detail: '最近买过、频次中等。目标是提升购买频次，而不是再发一张满减券。' },
    { name: '新客潜力', count: 1180, value: 420, color: C.primary, action: '首购后 7 天触达', detail: '最近买过但只买过一两次。用第二单券和新客任务把首购变复购。' },
  ],
  [
    { name: '重要保持', count: 510, value: 1520, color: C.purple, action: '召回 + 专属权益', detail: '买得频繁、客单高，但最近没来。优先做一对一召回，别只发群发短信。' },
    { name: '一般价值', count: 930, value: 760, color: C.orange, action: '场景化推荐', detail: '三项都中等。用品类偏好做个性化推荐，提升客单与频次。' },
    { name: '一般发展', count: 1420, value: 310, color: C.slate, action: '低成本的频次激励', detail: '最近买过、频次低、客单低。用凑单、包邮门槛提升客单。' },
  ],
  [
    { name: '重要挽留', count: 430, value: 1240, color: C.orange, action: '强召回 + 流失访谈', detail: '曾经高价值但很久没来。先访谈找原因，再用大额权益做最后召回。' },
    { name: '一般挽留', count: 860, value: 540, color: C.slate, action: '自动化流失挽回', detail: '价值中等且沉寂。用自动化邮件/短信做低成本挽回。' },
    { name: '流失预警', count: 2210, value: 150, color: C.red, action: '控制成本，不做大额补贴', detail: '低频、低客单、久未购买。大额补贴大概率打水漂，保留基础触达即可。' },
  ],
];

const RFM_R = ['R 高（最近买过）', 'R 中', 'R 低（很久没来）'];
const RFM_F = ['F 高', 'F 中', 'F 低'];

export function RfmMatrixDemo() {
  const [sel, setSel] = useState<[number, number]>([0, 0]);
  const cell = RFM_GRID[sel[0]][sel[1]];
  const total = RFM_GRID.flat().reduce((a, c) => a + c.count, 0);

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 用户分层</span>
        <span className="pro-title">RFM 九宫格：不是所有用户都值得发同一张券</span>
      </div>

      <div className="pro-rfm">
        <div className="pro-rfm-y">
          {RFM_R.map((r) => (
            <span key={r}>{r}</span>
          ))}
        </div>
        <div className="pro-rfm-grid">
          {RFM_GRID.map((row, r) =>
            row.map((c, f) => (
              <button
                key={c.name}
                type="button"
                className={`pro-rfm-cell ${sel[0] === r && sel[1] === f ? 'active' : ''}`}
                style={{ '--rfm-color': c.color } as CSSProperties}
                onClick={() => setSel([r, f])}
              >
                <b>{c.name}</b>
                <span>{fmt(c.count)} 人</span>
                <span>客单 ¥{fmt(c.value)}</span>
                <em>{((c.count / total) * 100).toFixed(1)}%</em>
              </button>
            )),
          )}
        </div>
        <div className="pro-rfm-x">
          {RFM_F.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      </div>

      <div className="pro-rfm-detail" style={{ borderColor: cell.color }}>
        <div>
          <span className="pro-rfm-tag" style={{ background: cell.color }}>
            {cell.name}
          </span>
          <b>{cell.action}</b>
          <p>{cell.detail}</p>
        </div>
        <div className="pro-rfm-metrics">
          <div>
            <span>人数</span>
            <b>{fmt(cell.count)}</b>
          </div>
          <div>
            <span>平均客单</span>
            <b>¥{fmt(cell.value)}</b>
          </div>
          <div>
            <span>分层占比</span>
            <b>{((cell.count / total) * 100).toFixed(1)}%</b>
          </div>
        </div>
      </div>

      <div className="pro-note">
        <b>RFM 的三条线不是拍脑袋</b>：R 用分位数（如 30 天内 / 31–90 天 / 90 天以上），F 与 M 同理。阈值要跟业务购买周期对齐——卖家具和卖咖啡的「很久没来」完全不是一回事。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   5. GMV 归因瀑布
   ═══════════════════════════════════════════════════════════ */

const BASE = { uv: 100000, cvr: 0.03, aov: 400 };

export function AttributionWaterfallDemo() {
  const [uv, setUv] = useState(88000);
  const [cvr, setCvr] = useState(2.7);
  const [aov, setAov] = useState(390);

  const baseGmv = BASE.uv * BASE.cvr * BASE.aov;
  const curGmv = uv * (cvr / 100) * aov;
  const dUv = (uv - BASE.uv) * BASE.cvr * BASE.aov;
  const dCvr = uv * (cvr / 100 - BASE.cvr) * BASE.aov;
  const dAov = uv * (cvr / 100) * (aov - BASE.aov);

  const bars = [
    { label: '上月 GMV', value: baseGmv, kind: 'base' as const, note: '基线' },
    { label: '流量', value: dUv, kind: 'delta' as const, note: `UV ${fmt(uv)}` },
    { label: '转化率', value: dCvr, kind: 'delta' as const, note: `CVR ${cvr.toFixed(1)}%` },
    { label: '客单价', value: dAov, kind: 'delta' as const, note: `AOV ¥${fmt(aov)}` },
    { label: '本月 GMV', value: curGmv, kind: 'total' as const, note: '结果' },
  ];

  let running = 0;
  const points = bars.map((b) => {
    if (b.kind === 'base') {
      running = b.value;
      return { from: 0, to: b.value, ...b };
    }
    if (b.kind === 'total') return { from: 0, to: b.value, ...b };
    const from = running;
    running += b.value;
    return { from, to: running, ...b };
  });

  const max = Math.max(...points.map((p) => Math.max(p.from, p.to)), 1);
  const min = Math.min(...points.map((p) => Math.min(p.from, p.to)), 0);
  const span = max - min || 1;
  const height = 190;

  const reset = () => {
    setUv(88000);
    setCvr(2.7);
    setAov(390);
  };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 归因分析</span>
        <span className="pro-title">GMV 跌了，到底是谁的锅？</span>
      </div>

      <div className="pro-formula">
        GMV = <b>UV</b> × <b>CVR</b> × <b>AOV</b>
        <span>拖动滑块，看每个因子对 GMV 变化的贡献</span>
      </div>

      <div className="pro-wf-controls">
        <label className="pro-range">
          <span>UV 访客数：{fmt(uv)}</span>
          <input type="range" min={70000} max={130000} step={1000} value={uv} onChange={(e) => setUv(parseInt(e.target.value, 10))} />
        </label>
        <label className="pro-range">
          <span>转化率 CVR：{cvr.toFixed(1)}%</span>
          <input type="range" min={15} max={50} step={1} value={cvr} onChange={(e) => setCvr(parseInt(e.target.value, 10) / 10)} />
        </label>
        <label className="pro-range">
          <span>客单价 AOV：¥{fmt(aov)}</span>
          <input type="range" min={300} max={520} step={10} value={aov} onChange={(e) => setAov(parseInt(e.target.value, 10))} />
        </label>
        <button type="button" className="pro-btn" onClick={reset}>
          重置
        </button>
      </div>

      <div className="pro-waterfall" style={{ height }}>
        {[0, 0.5, 1].map((g) => (
          <div key={g} className="pro-waterfall-grid" style={{ bottom: `${g * 100}%` }}>
            <span>¥{fmt(min + span * g, 0)}</span>
          </div>
        ))}
        {points.map((p) => {
          const top = Math.max(p.from, p.to);
          const bottom = Math.min(p.from, p.to);
          const h = Math.max(2, ((top - bottom) / span) * height);
          const y = ((bottom - min) / span) * height;
          const color =
            p.kind === 'base' ? C.slate : p.kind === 'total' ? C.primary : p.value >= 0 ? C.green : C.red;
          return (
            <div key={p.label} className="pro-waterfall-col">
              <div className="pro-waterfall-bar-wrap" style={{ height }}>
                <div
                  className="pro-waterfall-bar"
                  style={{ bottom: y, height: h, background: color }}
                  title={`${p.label}：${p.value >= 0 ? '+' : ''}${fmt(p.value)}`}
                >
                  <span>{p.kind === 'delta' ? `${p.value >= 0 ? '+' : ''}${(p.value / 10000).toFixed(1)}万` : `${(p.value / 10000).toFixed(1)}万`}</span>
                </div>
              </div>
              <b>{p.label}</b>
              <em>{p.note}</em>
            </div>
          );
        })}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>GMV 变化</span>
          <b style={{ color: curGmv - baseGmv >= 0 ? C.green : C.red }}>
            {curGmv - baseGmv >= 0 ? '+' : ''}¥{(curGmv - baseGmv).toLocaleString('zh-CN', { maximumFractionDigits: 0 })}
          </b>
        </div>
        <div className="pro-kpi">
          <span>环比</span>
          <b style={{ color: curGmv - baseGmv >= 0 ? C.green : C.red }}>{pct((curGmv - baseGmv) / baseGmv, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>最大拖累</span>
          <b style={{ color: C.red }}>
            {[
              ['流量', dUv],
              ['转化率', dCvr],
              ['客单价', dAov],
            ].sort((a, b) => (a[1] as number) - (b[1] as number))[0][0]}
          </b>
        </div>
      </div>

      <div className="pro-verdict">
        <b>乘法分解</b>：先动 UV 再动 CVR 最后动 AOV，三个 delta 之和恰好等于 GMV 总变化。
        顺序不同，单项贡献会变——所以汇报时要写清楚分解口径。
      </div>

      <div className="pro-note">
        <b>业务翻译</b>：流量跌了 <b>{(dUv / 10000).toFixed(1)} 万</b>、转化率贡献 <b>{(dCvr / 10000).toFixed(1)} 万</b>、客单价贡献{' '}
        <b>{(dAov / 10000).toFixed(1)} 万</b>。下一步不是「都优化」，而是先问：流量为什么跌？是投放停了，还是自然流量被竞品截走？
      </div>
    </figure>
  );
}
