/**
 * 《电商增长分析实战》专属交互：AB 实验计算器 / LTV-CAC 单位经济 / 数据体检
 *
 * 三个组件都对应用户在真实项目里必须亲手做的一次判断：
 *   1. 这个实验到底该不该上线？（样本量、显著性、置信区间）
 *   2. 这门生意靠投放能不能跑通？（LTV/CAC、回收周期）
 *   3. 这张看板的数到底能不能用？（重复、状态、测试单、缺失）
 */

import { useMemo, useState } from 'react';
import { C, fmt, pct } from './theme';
import './pro.css';
import './capstone.css';

/* ═══════════════════════════════════════════════════════════
   1. AB 实验：样本量、显著性与置信区间
   ═══════════════════════════════════════════════════════════ */

function normCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = 1 - d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? p : 1 - p;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 用正态近似抽一次二项分布（n 很大时足够真实） */
function binomial(n: number, p: number, rng: () => number): number {
  const mean = n * p;
  const sd = Math.sqrt(n * p * (1 - p));
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, Math.min(n, Math.round(mean + sd * g)));
}

export function AbTestSimulatorDemo() {
  const [base, setBase] = useState(3.2);
  const [lift, setLift] = useState(8);
  const [daily, setDaily] = useState(8000);
  const [days, setDays] = useState(14);
  const [sampleSeed, setSampleSeed] = useState(7);
  const [mode, setMode] = useState<'expected' | 'simulated'>('expected');

  const n = daily * days;
  const p1 = base / 100;
  const p2 = Math.max(0.0001, p1 * (1 + lift / 100));
  const d = p2 - p1;

  const observed = useMemo(() => {
    if (mode === 'expected') return { x1: n * p1, x2: n * p2 };
    const rng = mulberry32(sampleSeed);
    return { x1: binomial(n, p1, rng), x2: binomial(n, p2, rng) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, n, p1, p2, sampleSeed]);

  const r1 = observed.x1 / n;
  const r2 = observed.x2 / n;
  const diff = r2 - r1;
  const pooled = (observed.x1 + observed.x2) / (2 * n);
  const se0 = Math.sqrt(pooled * (1 - pooled) * (2 / n));
  const z = se0 > 0 ? diff / se0 : 0;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const seDiff = Math.sqrt((r1 * (1 - r1)) / n + (r2 * (1 - r2)) / n);
  const ciLow = diff - 1.96 * seDiff;
  const ciHigh = diff + 1.96 * seDiff;
  const power = d === 0 ? 0.05 : normCdf(Math.abs(d) / Math.max(seDiff, 1e-9) - 1.96);
  const requiredN = d === 0 ? Infinity : Math.ceil((2 * Math.pow(1.96 + 0.8416, 2) * p1 * (1 - p1)) / (d * d));
  const enough = n >= requiredN;

  const verdict =
    pValue < 0.05 && diff > 0
      ? { tone: 'good', title: '统计显著且为正', body: `在 α=0.05 下，实验组转化率高出 ${(diff * 100).toFixed(2)} 个百分点。落地前还要看：效应量是否够大、护栏指标有没有恶化、是否经过一轮完整周期。` }
      : pValue < 0.05 && diff < 0
        ? { tone: 'bad', title: '显著为负，别上线', body: '实验组显著更差。先排查埋点与分流，再判断是方案本身的问题，还是某类用户被伤害。' }
        : { tone: 'warn', title: '不显著：证据不足，不是「没效果」', body: `当前每组 ${fmt(n)} 人，检验力约 ${pct(power, 0)}。若真实提升是 ${lift}%，还需要每组约 ${Number.isFinite(requiredN) ? fmt(requiredN) : '—'} 人才能有 80% 把握检出。` };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · AB 实验</span>
        <span className="pro-title">样本量、显著性与置信区间：这次实验到底能不能下结论</span>
      </div>

      <div className="cap-grid">
        <label className="pro-range">
          <span>基线转化率：{base.toFixed(1)}%</span>
          <input type="range" min={0.5} max={10} step={0.1} value={base} onChange={(e) => setBase(parseFloat(e.target.value))} />
        </label>
        <label className="pro-range">
          <span>实验组真实相对提升：{lift > 0 ? '+' : ''}{lift}%</span>
          <input type="range" min={-20} max={30} step={1} value={lift} onChange={(e) => setLift(parseInt(e.target.value, 10))} />
        </label>
        <label className="pro-range">
          <span>每组每日流量：{fmt(daily)}</span>
          <input type="range" min={500} max={30000} step={500} value={daily} onChange={(e) => setDaily(parseInt(e.target.value, 10))} />
        </label>
        <label className="pro-range">
          <span>实验天数：{days} 天</span>
          <input type="range" min={7} max={28} step={1} value={days} onChange={(e) => setDays(parseInt(e.target.value, 10))} />
        </label>
      </div>

      <div className="cap-mode-row">
        <button type="button" className={`pro-switch ${mode === 'expected' ? 'on' : ''}`} onClick={() => setMode('expected')}>
          按期望值计算
        </button>
        <button type="button" className={`pro-switch ${mode === 'simulated' ? 'on' : ''}`} onClick={() => setMode('simulated')}>
          模拟一次真实实验
        </button>
        {mode === 'simulated' && (
          <button type="button" className="pro-btn" onClick={() => setSampleSeed((s) => s + 1)}>
            ↻ 重新抽样
          </button>
        )}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi"><span>每组样本</span><b>{fmt(n)}</b></div>
        <div className="pro-kpi"><span>对照组转化</span><b>{(r1 * 100).toFixed(2)}%</b></div>
        <div className="pro-kpi"><span>实验组转化</span><b>{(r2 * 100).toFixed(2)}%</b></div>
        <div className="pro-kpi"><span>z 值</span><b>{z.toFixed(2)}</b></div>
        <div className="pro-kpi"><span>p 值</span><b style={{ color: pValue < 0.05 ? C.green : C.orange }}>{pValue < 0.0001 ? '<0.0001' : pValue.toFixed(4)}</b></div>
        <div className="pro-kpi"><span>检验力</span><b>{pct(power, 0)}</b></div>
      </div>

      <div className="cap-ci">
        <div className="cap-ci-label">
          <span>差值 95% 置信区间</span>
          <b>
            [{(ciLow * 100).toFixed(2)} pp, {(ciHigh * 100).toFixed(2)} pp]
          </b>
        </div>
        <div className="cap-ci-track">
          <div className="cap-ci-zero" />
          <div
            className={`cap-ci-band ${ciLow > 0 ? 'good' : ciHigh < 0 ? 'bad' : 'warn'}`}
            style={{ left: `${clampPct((ciLow * 100 + 3) / 6)}%`, width: `${Math.max(1, clampPct((ciHigh - ciLow) * 100 / 6))}%` }}
          />
          <div className="cap-ci-dot" style={{ left: `${clampPct((diff * 100 + 3) / 6)}%` }} />
        </div>
        <div className="cap-ci-ticks"><span>-3pp</span><span>0</span><span>+3pp</span></div>
        <p className="cap-ci-note">
          区间跨过 0，就不能说「有效」；区间整体在 0 右侧，才有资格谈上线。区间宽度由样本量和基线转化率共同决定。
        </p>
      </div>

      <div className={`pro-verdict ${verdict.tone}`}>
        <b>{verdict.title}</b> {verdict.body}
      </div>

      <div className="pro-note">
        <b>业务提醒</b>：{enough ? '当前样本量已达到 80% 检验力要求。' : `当前每组 ${fmt(n)} 人，距 80% 检验力还差约 ${Number.isFinite(requiredN) ? fmt(Math.max(0, requiredN - n)) : '—'} 人/组。`}
        实验开始前就把样本量和停止规则写进文档，避免「看到显著就停」的偷看偏差。
      </div>
    </figure>
  );
}

function clampPct(n: number): number {
  return Math.min(100, Math.max(0, n));
}

/* ═══════════════════════════════════════════════════════════
   2. LTV / CAC 单位经济模型
   ═══════════════════════════════════════════════════════════ */

export function LtvCacDemo() {
  const [cac, setCac] = useState(180);
  const [arpu, setArpu] = useState(68);
  const [margin, setMargin] = useState(55);
  const [churn, setChurn] = useState(6);

  const m = margin / 100;
  const c = churn / 100;
  const ltv = (arpu * m) / c;
  const ratio = ltv / cac;
  // 按「每月月末到账、留存逐月衰减」计算回收期，与下方曲线保持同一口径
  const monthly = arpu * m;
  const paybackBase = 1 - (cac * c) / monthly;
  const payback = c > 0 && paybackBase > 0 ? Math.log(paybackBase) / Math.log(1 - c) : Infinity;
  const paybackText = Number.isFinite(payback) ? `${payback.toFixed(1)} 个月` : '不回本';
  const months = 36;

  const points: { month: number; value: number }[] = [];
  let cum = 0;
  for (let month = 1; month <= months; month += 1) {
    cum += arpu * m * Math.pow(1 - c, month - 1);
    points.push({ month, value: cum - cac });
  }
  const breakEven = points.find((p) => p.value >= 0)?.month ?? null;

  const x = (month: number) => 46 + ((month - 1) / (months - 1)) * 430;
  const maxAbs = Math.max(cac, points[points.length - 1].value, 1);
  const y = (v: number) => 150 - ((v + cac) / (maxAbs + cac)) * 120;

  const verdict =
    ratio >= 3
      ? { tone: 'good', title: '单位经济健康', body: `LTV/CAC = ${ratio.toFixed(2)}，回收期 ${paybackText}。每花 1 元获客，生命周期内能拿回约 ${ratio.toFixed(1)} 元毛利，具备放量基础。` }
      : ratio >= 1
        ? { tone: 'warn', title: '勉强为正，但不适合激进放量', body: `LTV/CAC = ${ratio.toFixed(2)}，安全垫很薄。任何 CAC 上涨或留存下滑都可能把模型打穿；先把留存或客单价做上去，再谈规模。` }
        : { tone: 'bad', title: '卖一单亏一单', body: `LTV/CAC = ${ratio.toFixed(2)} < 1：获客成本高于用户生命周期毛利。要么降 CAC，要么提升复购/客单价，否则投放越多亏得越快。` };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 单位经济</span>
        <span className="pro-title">LTV / CAC：这门生意到底能不能靠投放跑通</span>
      </div>

      <div className="cap-grid">
        <label className="pro-range"><span>CAC 获客成本：¥{cac}</span><input type="range" min={30} max={500} step={10} value={cac} onChange={(e) => setCac(parseInt(e.target.value, 10))} /></label>
        <label className="pro-range"><span>月 ARPU：¥{arpu}</span><input type="range" min={15} max={200} step={1} value={arpu} onChange={(e) => setArpu(parseInt(e.target.value, 10))} /></label>
        <label className="pro-range"><span>毛利率：{margin}%</span><input type="range" min={15} max={85} step={1} value={margin} onChange={(e) => setMargin(parseInt(e.target.value, 10))} /></label>
        <label className="pro-range"><span>月流失率：{churn}%</span><input type="range" min={1} max={20} step={0.5} value={churn} onChange={(e) => setChurn(parseFloat(e.target.value))} /></label>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi"><span>LTV（毛利口径）</span><b>¥{fmt(ltv)}</b></div>
        <div className="pro-kpi"><span>LTV / CAC</span><b style={{ color: ratio >= 3 ? C.green : ratio >= 1 ? C.orange : C.red }}>{ratio.toFixed(2)}</b></div>
        <div className="pro-kpi"><span>回收期</span><b>{paybackText}</b></div>
        <div className="pro-kpi"><span>36 个月净贡献</span><b>¥{fmt(points[months - 1].value)}</b></div>
      </div>

      <div className="cap-ltv">
        <svg viewBox="0 0 500 176" className="cap-ltv-svg" role="img" aria-label="累计毛利与获客成本回收曲线">
          <line x1={46} y1={y(0)} x2={476} y2={y(0)} className="cap-zero" />
          <line x1={46} y1={y(-cac)} x2={476} y2={y(-cac)} className="cap-cac-line" />
          <text x={478} y={y(-cac) + 4} className="pro-chart-tick">-CAC</text>
          <polyline
            points={points.map((p) => `${x(p.month)},${y(p.value)}`).join(' ')}
            className="cap-ltv-line"
          />
          {breakEven !== null && breakEven <= months && (
            <g>
              <line x1={x(breakEven)} y1={y(0)} x2={x(breakEven)} y2={y(0) + 6} className="cap-break" />
              <circle cx={x(breakEven)} cy={y(0)} r={4} className="cap-break-dot" />
              <text x={x(breakEven) + 8} y={y(0) - 8} className="cap-break-label">第 {breakEven} 个月累计回正</text>
            </g>
          )}
          {[1, 6, 12, 18, 24, 30, 36].map((mo) => (
            <text key={mo} x={x(mo)} y={166} textAnchor="middle" className="pro-chart-label">{mo}月</text>
          ))}
          <text x={46} y={166} textAnchor="middle" className="pro-chart-label">0</text>
        </svg>
      </div>

      <div className={`pro-verdict ${verdict.tone}`}>
        <b>{verdict.title}</b> {verdict.body}
      </div>

      <div className="pro-note">
        <b>口径提醒</b>：LTV 必须用「毛利」而不是「GMV」。用 GMV 算出来的 LTV/CAC 会虚高 2–4 倍，是业务里最常见的自欺欺人。流失率对 LTV 是一阶敏感：月流失 6% → 12%，LTV 直接腰斩。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. 数据体检：清洗规则如何改变 GMV
   ═══════════════════════════════════════════════════════════ */

interface DqRow {
  id: number;
  orderId: string;
  user: string;
  status: string;
  amount: number;
  channel: string | null;
  flags: Array<'duplicate' | 'unfinished' | 'test' | 'missing' | 'outlier'>;
}

const DQ_ROWS: DqRow[] = [
  { id: 1, orderId: 'A9001', user: 'U1024', status: '已完成', amount: 399, channel: '信息流投放', flags: [] },
  { id: 2, orderId: 'A9001', user: 'U1024', status: '已完成', amount: 399, channel: '信息流投放', flags: ['duplicate'] },
  { id: 3, orderId: 'A9002', user: 'U1188', status: '已完成', amount: 129, channel: '自然流量', flags: [] },
  { id: 4, orderId: 'A9003', user: 'U2031', status: '已取消', amount: 599, channel: '信息流投放', flags: ['unfinished'] },
  { id: 5, orderId: 'A9004', user: 'U0000', status: '已完成', amount: 0.01, channel: '信息流投放', flags: ['test'] },
  { id: 6, orderId: 'A9005', user: 'U3012', status: '已退款', amount: 899, channel: '私域', flags: ['unfinished'] },
  { id: 7, orderId: 'A9006', user: 'U3308', status: '已完成', amount: 259, channel: null, flags: ['missing'] },
  { id: 8, orderId: 'A9007', user: 'U4011', status: '待支付', amount: 159, channel: '搜索', flags: ['unfinished'] },
  { id: 9, orderId: 'A9008', user: 'U4102', status: '已完成', amount: 1299, channel: '信息流投放', flags: ['outlier'] },
  { id: 10, orderId: 'A9009', user: 'U5010', status: '已完成', amount: 79, channel: '私域', flags: [] },
  { id: 11, orderId: 'A9010', user: 'U9999', status: '已完成', amount: 199, channel: '自然流量', flags: ['test'] },
];

const DQ_FLAG_LABEL: Record<DqRow['flags'][number], string> = {
  duplicate: '重复订单',
  unfinished: '未完成/退款',
  test: '测试账号',
  missing: '渠道缺失',
  outlier: '金额异常',
};

export function DataQualityDemo() {
  const [rules, setRules] = useState({ duplicate: true, unfinished: true, test: true });
  const [impute, setImpute] = useState(false);

  const rawTotal = DQ_ROWS.reduce((s, r) => s + r.amount, 0);
  const kept = DQ_ROWS.filter((r) => {
    if (rules.duplicate && r.flags.includes('duplicate')) return false;
    if (rules.unfinished && r.flags.includes('unfinished')) return false;
    if (rules.test && r.flags.includes('test')) return false;
    return true;
  });
  const finalTotal = kept.reduce((s, r) => s + r.amount, 0);
  const dupCut = rules.duplicate ? DQ_ROWS.filter((r) => r.flags.includes('duplicate')).reduce((s, r) => s + r.amount, 0) : 0;
  const unfCut = rules.unfinished ? DQ_ROWS.filter((r) => r.flags.includes('unfinished')).reduce((s, r) => s + r.amount, 0) : 0;
  const testCut = rules.test ? DQ_ROWS.filter((r) => r.flags.includes('test')).reduce((s, r) => s + r.amount, 0) : 0;

  const channelOf = (r: DqRow) => (r.channel ?? (impute ? '未知' : '未分配'));
  const channelRows = useMemo(() => {
    const map = new Map<string, { n: number; gmv: number }>();
    for (const r of kept) {
      const key = channelOf(r);
      const cur = map.get(key) ?? { n: 0, gmv: 0 };
      cur.n += 1;
      cur.gmv += r.amount;
      map.set(key, cur);
    }
    return [...map.entries()].sort((a, b) => b[1].gmv - a[1].gmv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kept, impute]);

  const missingCount = kept.filter((r) => r.channel === null).length;
  const cleanRate = rawTotal ? finalTotal / rawTotal : 0;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 数据质量</span>
        <span className="pro-title">同一份订单，四套清洗规则，四个 GMV</span>
      </div>

      <div className="cap-dq-rules">
        {([
          ['duplicate', '订单去重'],
          ['unfinished', '排除未完成/退款'],
          ['test', '剔除测试账号'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`pro-switch ${rules[key] ? 'on' : ''}`}
            onClick={() => setRules({ ...rules, [key]: !rules[key] })}
          >
            {rules[key] ? '✓ ' : ''}{label}
          </button>
        ))}
        <button type="button" className={`pro-switch ${impute ? 'on' : ''}`} onClick={() => setImpute(!impute)}>
          {impute ? '✓ ' : ''}缺失渠道标记为「未知」
        </button>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi"><span>原始流水</span><b>¥{fmt(rawTotal)}</b></div>
        <div className="pro-kpi"><span>清洗后 GMV</span><b style={{ color: C.green }}>¥{fmt(finalTotal)}</b></div>
        <div className="pro-kpi"><span>保留比例</span><b>{pct(cleanRate)}</b></div>
        <div className="pro-kpi"><span>渠道缺失</span><b style={{ color: missingCount ? C.orange : C.green }}>{missingCount} 单</b></div>
      </div>

      <div className="pro-waterfall cap-dq-wf">
        {[
          { label: '原始流水', value: rawTotal, type: 'total' },
          { label: '重复订单', value: -dupCut, type: 'cut' },
          { label: '未完成/退款', value: -unfCut, type: 'cut' },
          { label: '测试账号', value: -testCut, type: 'cut' },
          { label: '清洗后 GMV', value: finalTotal, type: 'final' },
        ].map((b) => (
          <div className="pro-waterfall-col" key={b.label}>
            <div className="pro-waterfall-bar-wrap">
              <div
                className={`pro-waterfall-bar ${b.type}`}
                style={{ height: `${Math.max(3, (Math.abs(b.value) / rawTotal) * 130)}px` }}
              />
            </div>
            <b>¥{fmt(Math.abs(b.value))}</b>
            <span>{b.label}</span>
          </div>
        ))}
      </div>

      <div className="pro-table-wrap cap-dq-table">
        <table className="pro-table">
          <thead>
            <tr><th>订单号</th><th>用户</th><th>状态</th><th>金额</th><th>渠道</th><th>标记</th><th>是否保留</th></tr>
          </thead>
          <tbody>
            {DQ_ROWS.map((r) => {
              const keep = kept.includes(r);
              return (
                <tr key={r.id} className={keep ? '' : 'cap-dq-cut'}>
                  <td>{r.orderId}</td>
                  <td>{r.user}</td>
                  <td>{r.status}</td>
                  <td>¥{r.amount.toFixed(2)}</td>
                  <td>{r.channel ?? (impute ? '未知' : '—')}</td>
                  <td>
                    {r.flags.length === 0 ? <span className="cap-dq-ok">正常</span> : r.flags.map((f) => (
                      <span key={f} className={`cap-dq-flag ${f}`}>{DQ_FLAG_LABEL[f]}</span>
                    ))}
                  </td>
                  <td>{keep ? '✓' : '✕'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="cap-dq-channels">
        <b>清洗后分渠道 GMV</b>
        {channelRows.map(([ch, v]) => (
          <div className="cap-dq-ch" key={ch}>
            <span>{ch}</span>
            <div className="cap-dq-ch-track"><i style={{ width: `${(v.gmv / (finalTotal || 1)) * 100}%` }} /></div>
            <em>¥{fmt(v.gmv)} · {v.n} 单</em>
          </div>
        ))}
        {missingCount > 0 && (
          <p className="pro-warn">
            有 {missingCount} 单渠道为空。直接 <code>groupby</code> 会把它们静默丢掉，导致渠道 GMV 合计小于大盘。要么回溯源表补齐，要么显式归入「未知」并写进质量报告。
          </p>
        )}
      </div>

      <div className={`pro-verdict ${rules.duplicate && rules.unfinished && rules.test ? 'good' : 'warn'}`}>
        {rules.duplicate && rules.unfinished && rules.test ? (
          <><b>口径可用</b>：去重、排除未完成、剔除测试单后，GMV 为 ¥{fmt(finalTotal)}。每条规则删掉了什么、删了多少，都要能写进质量报告，而不是静默 dropna。</>
        ) : (
          <><b>还有规则没应用</b>：当前 GMV ¥{fmt(finalTotal)}。未去重会把同一笔订单算两次；把取消/退款计入 GMV 会虚增收入；测试单会污染客单价与转化率。</>
        )}
      </div>

      <div className="pro-note">
        <b>真实项目的第一课</b>：先对齐口径，再谈洞察。BI 看板、财务口径、运营口径对不上时，先做一张「差异校准表」，逐条列出差异来源与金额，而不是急着解释业务。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. 时间口径：同一段 30 天，环比和同比为什么会打架
   ═══════════════════════════════════════════════════════════ */

const WIN_DAY = 86400000;
const WIN_START = Date.UTC(2022, 6, 1);
const WIN_END = Date.UTC(2024, 11, 31);

/** 确定性的演示日 GMV：含趋势、星期效应、618/双11 大促脉冲 */
const WIN_SERIES: number[] = (() => {
  const n = Math.round((WIN_END - WIN_START) / WIN_DAY) + 1;
  const arr: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const d = new Date(WIN_START + i * WIN_DAY);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const day = d.getUTCDate();
    const wd = d.getUTCDay();
    let g = 5200 * (1 + 0.00042 * i) * (1 + 0.05 * Math.sin(i / 19));
    g *= [0.9, 0.94, 0.97, 1, 1.02, 1.14, 1.09][wd];
    if (m === 5) g *= 1.08;
    if (m === 5 && day >= 14 && day <= 20) g *= 1.55;
    if (m === 10 && day <= 11) g *= 1.45;
    if (m === 11 && day >= 10 && day <= 12) g *= 1.3;
    // 去年双11 力度更大，抬高同比基数
    if (y === 2023 && m === 10 && day <= 11) g *= 1.22;
    arr.push(Math.round(g));
  }
  return arr;
})();

const idxOf = (t: number) => Math.round((t - WIN_START) / WIN_DAY);
const WIN_MIN = idxOf(Date.UTC(2024, 1, 1));
const WIN_MAX = idxOf(Date.UTC(2024, 11, 20));

const winSum = (end: number, len = 30) => {
  let s = 0;
  for (let i = Math.max(0, end - len + 1); i <= end; i += 1) s += WIN_SERIES[i];
  return s;
};

const winDate = (idx: number) => {
  const d = new Date(WIN_START + idx * WIN_DAY);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

export function MetricWindowDemo() {
  const [end, setEnd] = useState(WIN_MAX);
  const [mode, setMode] = useState<'mom' | 'yoy'>('mom');

  const cur = winSum(end);
  const prev30 = winSum(end - 30);
  const lastYear = winSum(end - 365);
  const mom = (cur - prev30) / prev30;
  const yoy = (cur - lastYear) / lastYear;
  const refSum = mode === 'mom' ? prev30 : lastYear;
  const refChange = mode === 'mom' ? mom : yoy;
  const altChange = mode === 'mom' ? yoy : mom;

  const bars = useMemo(() => {
    const refEnd = mode === 'mom' ? end - 30 : end - 365;
    return Array.from({ length: 30 }, (_, k) => ({
      cur: WIN_SERIES[end - 29 + k],
      ref: WIN_SERIES[refEnd - 29 + k],
    }));
  }, [end, mode]);

  const max = Math.max(...bars.flatMap((b) => [b.cur, b.ref]), 1);
  const conflict = mom >= 0 !== yoy >= 0;
  const tone = refChange >= 0 ? 'good' : 'bad';

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 时间口径</span>
        <span className="pro-title">同一段 30 天，环比和同比为什么会打架？</span>
      </div>

      <div className="pro-formula">
        本期 = 截止日往前 30 天
        <span>拖动截止日、切换对比口径，看同一段数据给出多不一样的结论</span>
      </div>

      <div className="cap-grid">
        <label className="pro-range">
          <span>分析截止日：{winDate(end)}</span>
          <input
            type="range"
            min={WIN_MIN}
            max={WIN_MAX}
            step={1}
            value={end}
            onChange={(e) => setEnd(parseInt(e.target.value, 10))}
          />
        </label>
        <div className="cap-mode-row" style={{ marginBottom: 0 }}>
          <button type="button" className={`pro-btn ${mode === 'mom' ? 'active' : ''}`} onClick={() => setMode('mom')}>
            环比：前 30 天
          </button>
          <button type="button" className={`pro-btn ${mode === 'yoy' ? 'active' : ''}`} onClick={() => setMode('yoy')}>
            同比：去年同 30 天
          </button>
        </div>
      </div>

      <div className="cap-win-legend">
        <span><i className="cur" />本期 {winDate(end - 29)} ~ {winDate(end)}</span>
        <span>
          <i className="ref" />
          {mode === 'mom'
            ? `前 30 天 ${winDate(end - 59)} ~ ${winDate(end - 30)}`
            : `去年同期 ${winDate(end - 394)} ~ ${winDate(end - 365)}`}
        </span>
      </div>

      <div className="cap-win-bars" style={{ height: 150 }}>
        {bars.map((b, k) => (
          <div className="cap-win-col" key={k} title={`第 ${k + 1} 天：本期 ¥${fmt(b.cur)} / 对比 ¥${fmt(b.ref)}`}>
            <i className="ref" style={{ height: `${(b.ref / max) * 100}%` }} />
            <i className="cur" style={{ height: `${(b.cur / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="cap-win-axis">
        <span>第 1 天</span>
        <span>第 15 天</span>
        <span>第 30 天</span>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi"><span>本期 GMV</span><b>¥{fmt(cur)}</b></div>
        <div className="pro-kpi"><span>{mode === 'mom' ? '前 30 天' : '去年同期'} GMV</span><b>¥{fmt(refSum)}</b></div>
        <div className="pro-kpi">
          <span>{mode === 'mom' ? '环比' : '同比'}</span>
          <b style={{ color: refChange >= 0 ? C.green : C.red }}>{refChange >= 0 ? '+' : ''}{pct(refChange, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>另一个口径（{mode === 'mom' ? '同比' : '环比'}）</span>
          <b style={{ color: altChange >= 0 ? C.green : C.red }}>{altChange >= 0 ? '+' : ''}{pct(altChange, 1)}</b>
        </div>
      </div>

      <div className={`pro-verdict ${conflict ? 'warn' : tone}`}>
        {conflict ? (
          <>
            <b>两个口径方向相反</b>：环比 {mom >= 0 ? '+' : ''}{pct(mom, 1)}，同比 {yoy >= 0 ? '+' : ''}{pct(yoy, 1)}。
            这通常说明涨跌里混进了「去年同期的大促/基数」或「今年新增的大促」。只报一个数，要么邀功、要么背锅。
          </>
        ) : (
          <>
            <b>两个口径同向</b>：环比 {mom >= 0 ? '+' : ''}{pct(mom, 1)}，同比 {yoy >= 0 ? '+' : ''}{pct(yoy, 1)}。
            方向一致时结论更稳，但仍要写清时间窗、大促归属与退款口径，避免下次对账吵架。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>换成滚动 30 天也一样</b>：这里两段窗口都是「截止日往前 30 天」，避开自然月天数差异。若改口径为自然月，6 月 30 天、2 月 28 天，环比会再被日历多削一层。
        <br />
        <b>演示数据</b>：本图用固定生成的数据说明口径效应，数值与后文「拾光优选」案例无关。
      </div>
    </figure>
  );
}
