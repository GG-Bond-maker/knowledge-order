/**
 * 统计与可视化实战图示：误导图 / 抽样分布 / 辛普森悖论
 */

import { useMemo, useState } from 'react';
import { C, pct } from './theme';
import './pro.css';

/* ═══════════════════════════════════════════════════════════
   1. 误导性图表
   ═══════════════════════════════════════════════════════════ */

const REVENUE = [
  { q: 'Q1', v: 128 },
  { q: 'Q2', v: 141 },
  { q: 'Q3', v: 155 },
  { q: 'Q4', v: 302 },
];

export function MisleadingChartDemo() {
  const [truncate, setTruncate] = useState(true);
  const [threeD, setThreeD] = useState(false);

  const yMin = truncate ? 120 : 0;
  const yMax = 320;
  const span = yMax - yMin;
  const actualRatio = REVENUE[3].v / REVENUE[2].v;
  const visualRatio =
    ((REVENUE[3].v - yMin) / span) / ((REVENUE[2].v - yMin) / span) * (threeD ? 1.22 : 1);
  const index = visualRatio / actualRatio;

  const ticks = truncate ? [120, 160, 200, 240, 280, 320] : [0, 80, 160, 240, 320];

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 数据可视化</span>
        <span className="pro-title">同一组数据，两种画法：Q4 到底是「暴涨」还是「正常增长」？</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${truncate ? 'on' : ''}`} onClick={() => setTruncate(!truncate)}>
          {truncate ? '坐标轴从 120 开始（截断）' : '坐标轴从 0 开始'}
        </button>
        <button type="button" className={`pro-switch ${threeD ? 'on' : ''}`} onClick={() => setThreeD(!threeD)}>
          {threeD ? '已开启 3D 透视' : '开启 3D 透视'}
        </button>
      </div>

      <div className="pro-chart">
        <svg viewBox="0 0 520 230" className="pro-chart-svg" role="img" aria-label="季度营收柱状图">
          {ticks.map((t) => {
            const y = 200 - ((t - yMin) / span) * 160;
            return (
              <g key={t}>
                <line x1={52} y1={y} x2={500} y2={y} className="pro-chart-grid" />
                <text x={44} y={y + 4} textAnchor="end" className="pro-chart-tick">
                  {t}
                </text>
              </g>
            );
          })}
          {REVENUE.map((d, i) => {
            const h = Math.max(2, ((d.v - yMin) / span) * 160);
            const x = 78 + i * 108;
            const y = 200 - h;
            const isQ4 = i === 3;
            return (
              <g key={d.q} className={threeD ? 'pro-chart-3d' : ''}>
                {threeD && <rect x={x + 10} y={y + 8} width={62} height={h} rx={4} fill="rgba(47,107,255,0.16)" />}
                <rect
                  x={x}
                  y={y}
                  width={62}
                  height={h}
                  rx={4}
                  fill={isQ4 ? 'url(#q4grad)' : 'url(#bargrad)'}
                />
                {threeD && <path d={`M${x} ${y} L${x + 10} ${y - 8} L${x + 72} ${y - 8} L${x + 62} ${y} Z`} fill={isQ4 ? '#1e4fd8' : '#8fb2ff'} />}
                <text x={x + 31} y={218} textAnchor="middle" className="pro-chart-label">
                  {d.q}
                </text>
                <text x={x + 31} y={y - 8} textAnchor="middle" className="pro-chart-value">
                  {d.v}
                </text>
              </g>
            );
          })}
          <defs>
            <linearGradient id="bargrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6ea0ff" />
              <stop offset="100%" stopColor="#2f6bff" />
            </linearGradient>
            <linearGradient id="q4grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#16a34a" />
            </linearGradient>
          </defs>
          <line x1={52} y1={200} x2={500} y2={200} className="pro-chart-axis" />
        </svg>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>真实倍数</span>
          <b>{actualRatio.toFixed(2)}×</b>
        </div>
        <div className="pro-kpi">
          <span>视觉倍数</span>
          <b style={{ color: index > 1.3 ? C.red : C.green }}>{visualRatio.toFixed(2)}×</b>
        </div>
        <div className="pro-kpi">
          <span>误导指数</span>
          <b style={{ color: index > 1.3 ? C.red : C.green }}>{index.toFixed(2)}×</b>
        </div>
      </div>

      <div className={`pro-verdict ${index > 1.3 ? 'bad' : 'good'}`}>
        {index > 1.3 ? (
          <>
            <b>这张图在骗人</b>：Q3 到 Q4 的真实增长是 {(actualRatio - 1) * 100 | 0}%，但视觉上看起来像涨了{' '}
            {((visualRatio - 1) * 100).toFixed(0)}%。截断坐标轴 + 3D 透视，是汇报里最常见的两种「合法欺骗」。
          </>
        ) : (
          <>
            <b>这张图是诚实的</b>：视觉倍数与真实倍数一致（{actualRatio.toFixed(2)}×）。坐标轴从 0 开始，读者不会被柱子的高度差误导。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>三条自检</b>：柱状图 y 轴是否从 0 开始？是否用了 3D / 透视？双 Y 轴的两条线是否只是在「凑相似」？任何一条踩中，先改图再下结论。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. 抽样分布与中心极限定理
   ═══════════════════════════════════════════════════════════ */

type DistKey = 'uniform' | 'skewed' | 'bimodal';

function mulberry32(seed: number) {
  return function next() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  const u = Math.max(r(), 1e-9);
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function makePopulation(kind: DistKey, r: () => number) {
  const n = 4000;
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (kind === 'uniform') out.push(r() * 100);
    else if (kind === 'skewed') out.push(Math.pow(r(), 3) * 100);
    else out.push(50 + (r() < 0.5 ? -1 : 1) * 18 + gauss(r) * 7);
  }
  return out;
}

function stats(xs: number[]) {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return { mean, sd };
}

function histogram(xs: number[], bins: number, lo: number, hi: number) {
  const counts = new Array(bins).fill(0);
  const w = (hi - lo) / bins;
  for (const x of xs) {
    const i = Math.min(bins - 1, Math.max(0, Math.floor((x - lo) / w)));
    counts[i] += 1;
  }
  return counts;
}

const DIST_META: Record<DistKey, { label: string; desc: string }> = {
  uniform: { label: '均匀分布', desc: '总体本身就是平的，样本均值很容易接近正态。' },
  skewed: { label: '右偏分布', desc: '收入、订单金额常见：少数极大值拖出长尾。' },
  bimodal: { label: '双峰分布', desc: '两类人群混在一起（如新客与老客）。' },
};

export function SamplingCltDemo() {
  const [dist, setDist] = useState<DistKey>('skewed');
  const [n, setN] = useState(5);

  const { pop, popStats, means, bins, lo, hi, seTheory } = useMemo(() => {
    const r = mulberry32(20240601);
    const population = makePopulation(dist, r);
    const ps = stats(population);
    const reps = 600;
    const ms: number[] = [];
    for (let k = 0; k < reps; k += 1) {
      let s = 0;
      for (let i = 0; i < n; i += 1) s += population[Math.floor(r() * population.length)];
      ms.push(s / n);
    }
    const mlo = Math.min(...ms);
    const mhi = Math.max(...ms);
    const pad = (mhi - mlo) * 0.08 || 1;
    return {
      pop: population,
      popStats: ps,
      means: ms,
      bins: histogram(ms, 24, mlo - pad, mhi + pad),
      lo: mlo - pad,
      hi: mhi + pad,
      seTheory: ps.sd / Math.sqrt(n),
    };
  }, [dist, n]);

  const meanStats = stats(means);
  const popBins = useMemo(() => histogram(pop, 20, 0, 100), [pop]);

  const w = 500;
  const h = 150;
  const bw = w / bins.length;
  const maxBin = Math.max(...bins);

  // 正态曲线：用样本均值的标准差近似
  const curve = useMemo(() => {
    const pts: string[] = [];
    const sd = meanStats.sd || 1;
    for (let i = 0; i <= 100; i += 1) {
      const x = lo + ((hi - lo) * i) / 100;
      const y = Math.exp(-((x - meanStats.mean) ** 2) / (2 * sd * sd));
      const px = (i / 100) * w;
      const py = h - (y / 1) * (h * 0.9);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return `M${pts.join(' L')}`;
  }, [lo, hi, meanStats]);

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 统计</span>
        <span className="pro-title">中心极限定理：不管总体多歪，样本均值都会变正态</span>
      </div>

      <div className="pro-tabs">
        {(Object.keys(DIST_META) as DistKey[]).map((k) => (
          <button key={k} type="button" className={`pro-tab ${dist === k ? 'active' : ''}`} onClick={() => setDist(k)}>
            {DIST_META[k].label}
          </button>
        ))}
      </div>

      <div className="pro-clt">
        <div className="pro-clt-block">
          <div className="pro-clt-title">
            <b>总体分布</b>
            <span>μ = {popStats.mean.toFixed(1)}，σ = {popStats.sd.toFixed(1)}</span>
          </div>
          <div className="pro-mini-bars">
            {popBins.map((c, i) => (
              <span key={i} style={{ height: `${(c / Math.max(...popBins)) * 100}%` }} />
            ))}
          </div>
          <p>{DIST_META[dist].desc}</p>
        </div>

        <div className="pro-clt-block grow">
          <div className="pro-clt-title">
            <b>600 次抽样的均值分布</b>
            <span>每次抽 n = {n}</span>
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="pro-clt-svg" role="img" aria-label="样本均值分布直方图">
            {bins.map((c, i) => {
              const bh = (c / maxBin) * (h - 10);
              return <rect key={i} x={i * bw + 1} y={h - bh} width={bw - 2} height={bh} rx={2} className="pro-clt-bar" />;
            })}
            <path d={curve} className="pro-clt-curve" />
            <line x1={0} y1={h} x2={w} y2={h} className="pro-chart-axis" />
          </svg>
          <label className="pro-range">
            <span>每次抽样样本量 n = {n}</span>
            <input type="range" min={2} max={100} step={1} value={n} onChange={(e) => setN(parseInt(e.target.value, 10))} />
          </label>
        </div>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>均值分布的均值</span>
          <b>{meanStats.mean.toFixed(1)}</b>
        </div>
        <div className="pro-kpi">
          <span>实测标准误</span>
          <b>{meanStats.sd.toFixed(2)}</b>
        </div>
        <div className="pro-kpi">
          <span>理论 σ/√n</span>
          <b style={{ color: C.primary }}>{seTheory.toFixed(2)}</b>
        </div>
        <div className="pro-kpi">
          <span>均值分布偏度</span>
          <b>{skewness(means).toFixed(2)}</b>
        </div>
      </div>

      <div className="pro-verdict good">
        <b>读图</b>：把 n 从 2 拉到 30，直方图从「跟着总体歪」变成「钟形」。标准误按 σ/√n 缩小——想让误差减半，样本量要翻 4 倍。
      </div>

      <div className="pro-note">
        <b>别混淆</b>：总体分布可以很歪；样本均值的分布才趋近正态。置信区间、t 检验、A/B 实验的 z 值，全都建立在这张图上。
      </div>
    </figure>
  );
}

function skewness(xs: number[]) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
  return xs.reduce((a, b) => a + ((b - m) / sd) ** 3, 0) / xs.length;
}

/* ═══════════════════════════════════════════════════════════
   3. 辛普森悖论
   ═══════════════════════════════════════════════════════════ */

const SEGMENTS = [
  { name: '新客', control: 0.1, treat: 0.18, color: C.primary },
  { name: '老客', control: 0.4, treat: 0.52, color: C.green },
];

export function SimpsonDemo() {
  const [treatNewShare, setTreatNewShare] = useState(80);
  const controlNewShare = 50;
  const t = treatNewShare / 100;
  const c = controlNewShare / 100;

  const controlOverall = c * SEGMENTS[0].control + (1 - c) * SEGMENTS[1].control;
  const treatOverall = t * SEGMENTS[0].treat + (1 - t) * SEGMENTS[1].treat;
  const paradox = treatOverall < controlOverall;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 统计陷阱</span>
        <span className="pro-title">辛普森悖论：每个分层都变好，总体却变差</span>
      </div>

      <div className="pro-simpson">
        <div className="pro-seg-list">
          {SEGMENTS.map((s) => {
            const delta = s.treat - s.control;
            return (
              <div key={s.name} className="pro-seg-row">
                <div className="pro-seg-name">
                  <span style={{ background: s.color }} />
                  {s.name}
                </div>
                <div className="pro-seg-bars">
                  <div className="pro-seg-bar">
                    <span>对照组</span>
                    <div>
                      <i style={{ width: `${s.control * 100}%`, background: '#cbd5e1' }} />
                    </div>
                    <b>{pct(s.control, 0)}</b>
                  </div>
                  <div className="pro-seg-bar">
                    <span>实验组</span>
                    <div>
                      <i style={{ width: `${s.treat * 100}%`, background: s.color }} />
                    </div>
                    <b>{pct(s.treat, 0)}</b>
                  </div>
                </div>
                <em className="pro-seg-delta up">+{(delta * 100).toFixed(0)}pp</em>
              </div>
            );
          })}
        </div>

        <div className="pro-overall">
          <div className="pro-overall-title">总体（加权平均）</div>
          <div className="pro-seg-bars">
            <div className="pro-seg-bar">
              <span>对照组</span>
              <div>
                <i style={{ width: `${controlOverall * 100}%`, background: '#cbd5e1' }} />
              </div>
              <b>{pct(controlOverall, 1)}</b>
            </div>
            <div className="pro-seg-bar">
              <span>实验组</span>
              <div>
                <i style={{ width: `${treatOverall * 100}%`, background: paradox ? C.red : C.green }} />
              </div>
              <b>{pct(treatOverall, 1)}</b>
            </div>
          </div>
          <em className={`pro-seg-delta ${treatOverall >= controlOverall ? 'up' : 'down'}`}>
            {treatOverall >= controlOverall ? '+' : ''}
            {((treatOverall - controlOverall) * 100).toFixed(1)}pp
          </em>
        </div>
      </div>

      <label className="pro-range">
        <span>实验组里新客的占比：{treatNewShare}%（对照组固定 50%）</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={treatNewShare}
          onChange={(e) => setTreatNewShare(parseInt(e.target.value, 10))}
        />
      </label>

      <div className={`pro-verdict ${paradox ? 'bad' : 'good'}`}>
        {paradox ? (
          <>
            <b>辛普森悖论出现了</b>：新客转化率 +8pp、老客 +12pp，但总体反而下降{' '}
            {((controlOverall - treatOverall) * 100).toFixed(1)}pp。原因是实验组里低转化的新客占比更高——
            这是「分组不均衡」造成的，不是策略无效。
          </>
        ) : (
          <>
            <b>总体与分层方向一致</b>：当两组的用户结构接近时，总体结论与分层结论一致。但真实实验里，结构很少恰好一致。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>正确做法</b>：A/B 实验先做 SRM 检查（样本比例是否异常），再按关键分层（新老客、渠道、机型）做分层分析；汇报时同时给总体与分层，别只挑一个方向讲。
      </div>
    </figure>
  );
}
