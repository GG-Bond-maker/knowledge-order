/**
 * 量化机制图示：因子流水线 / PIT / IC 衰减 / 数据分层 / 事件驱动回测 /
 * 回测偏差 / 组合可行域 / 风险预算 / 三重屏障 / Purged CV /
 * 算法执行 / 订单状态机 / 三表联动 / 杜邦分解
 */

import { useMemo, useState } from 'react';
import { C, fmt, pct } from './theme';
import './pro.css';
import './quant.css';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function histogram(values: number[], lo: number, hi: number, bins: number): number[] {
  const out = new Array<number>(bins).fill(0);
  const step = (hi - lo) / bins;
  for (const v of values) {
    const idx = clamp(Math.floor((v - lo) / step), 0, bins - 1);
    out[idx] += 1;
  }
  return out;
}

/* ═══════════════════════════════════════════════════════════
   1. 因子预处理流水线
   ═══════════════════════════════════════════════════════════ */

const FP_RAW = [
  -4.6, -3.9, -3.2, -2.7, -2.3, -2.0, -1.8, -1.6, -1.4, -1.3, -1.2, -1.05, -0.9,
  -0.8, -0.7, -0.6, -0.5, -0.4, -0.3, -0.2, -0.1, 0, 0.05, 0.15, 0.3, 0.45, 0.6,
  0.75, 0.9, 1.1, 1.3, 1.5, 1.8, 2.1, 2.5, 3.0, 3.6, 4.2, 4.9, 5.6,
];
const FP_MEAN = FP_RAW.reduce((a, b) => a + b, 0) / FP_RAW.length;
const FP_STD = Math.sqrt(FP_RAW.reduce((a, b) => a + (b - FP_MEAN) ** 2, 0) / FP_RAW.length);
const FP_WINS = FP_RAW.map((v) => clamp(v, -2.5, 2.5));
const FP_Z = FP_RAW.map((v) => (v - FP_MEAN) / FP_STD);

const FP_STAGES = [
  { label: '全市场股票池', meta: '5,204 只' },
  { label: '可交易过滤', meta: '4,318 只' },
  { label: '去极值', meta: 'MAD ±3' },
  { label: '标准化', meta: 'z-score' },
  { label: '行业市值中性', meta: '残差因子' },
  { label: '合成打分', meta: 'Top Decile' },
];

const FP_FUNNEL = [
  { label: '全市场 A 股', n: 5204, w: 100 },
  { label: '剔除北交所 / 次新股', n: 5010, w: 96 },
  { label: '剔除 ST / 停牌 / 退市整理', n: 4620, w: 89 },
  { label: '剔除上市不足 60 日', n: 4318, w: 83 },
];

const FP_INDUSTRY = [
  { name: '银行', before: 0.18, after: 0.02 },
  { name: '医药', before: -0.22, after: -0.03 },
  { name: '电子', before: 0.31, after: 0.04 },
  { name: '消费', before: 0.12, after: 0.01 },
  { name: '新能源', before: -0.19, after: -0.02 },
];

const FP_TOP = [
  { code: '600519', name: '贵州茅台', raw: 2.84, neutral: 1.92 },
  { code: '300750', name: '宁德时代', raw: 2.31, neutral: 1.55 },
  { code: '601318', name: '中国平安', raw: 1.98, neutral: 1.31 },
  { code: '000858', name: '五粮液', raw: 1.76, neutral: 1.18 },
  { code: '002594', name: '比亚迪', raw: 1.52, neutral: 0.96 },
];

export function FactorPipelineDemo() {
  const [stage, setStage] = useState(2);
  const [winsor, setWinsor] = useState(true);

  const rawHist = useMemo(() => histogram(FP_RAW, -5.5, 5.8, 28), []);
  const winHist = useMemo(() => histogram(FP_WINS, -5.5, 5.8, 28), []);
  const zHist = useMemo(() => histogram(FP_Z, -3.2, 3.2, 24), []);
  const histMax = Math.max(...rawHist, ...winHist);
  const zMax = Math.max(...zHist);

  const ic = winsor ? 0.041 : 0.028;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 因子工程</span>
        <span className="pro-title">同一张原始因子表，经过六道工序后才配进入组合优化器</span>
      </div>

      <div className="q-pipe">
        {FP_STAGES.map((s, i) => (
          <button
            key={s.label}
            type="button"
            className={`q-pipe-step ${stage === i ? 'on' : ''}`}
            onClick={() => setStage(i)}
          >
            <span className="q-pipe-idx">STEP {i + 1}</span>
            <b>{s.label}</b>
            <em>{s.meta}</em>
          </button>
        ))}
      </div>

      <div className="q-panel">
        <div className="q-panel-head">
          <b>{FP_STAGES[stage].label}</b>
          <span>{[
            '原始因子带着全市场噪声，先砍掉不可交易样本。',
            'ST、停牌、次新股会污染截面分布，必须在计算 z-score 前剔除。',
            'MAD 法把超过 ±3 倍中位数绝对偏差的值拉回边界，避免单只股票绑架排名。',
            '减均值、除标准差，让不同量纲的因子可以横向比较与加权。',
            '对行业哑变量与对数市值回归，取残差，剥离风格暴露。',
            '按 IC 加权合成复合因子，输出 Top Decile 进入约束优化。',
          ][stage]}</span>
        </div>

        {stage <= 1 && (
          <div className="q-funnel">
            {FP_FUNNEL.map((r) => (
              <div className="q-funnel-row" key={r.label}>
                <span>{r.label}</span>
                <div className="q-funnel-bar">
                  <i style={{ width: `${r.w}%` }} />
                </div>
                <b>{fmt(r.n)} 只</b>
              </div>
            ))}
          </div>
        )}

        {stage === 2 && (
          <>
            <div className="pro-switches" style={{ marginBottom: 8 }}>
              <button
                type="button"
                className={`pro-switch ${winsor ? 'on' : ''}`}
                onClick={() => setWinsor(!winsor)}
              >
                {winsor ? '已开启 MAD 去极值' : '关闭去极值（保留极端值）'}
              </button>
            </div>
            <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="去极值前后因子分布">
              <line x1={46} y1={174} x2={504} y2={174} className="pro-chart-axis" />
              {rawHist.map((c, i) => {
                const h = (c / histMax) * 142;
                return (
                  <rect key={`r${i}`} x={46 + i * 16.3} y={174 - h} width={14} height={h} rx={2} fill="#dfe6f3" />
                );
              })}
              {(winsor ? winHist : rawHist).map((c, i) => {
                const h = (c / histMax) * 142;
                return (
                  <rect
                    key={`w${i}`}
                    x={48 + i * 16.3}
                    y={174 - h}
                    width={10}
                    height={h}
                    rx={2}
                    fill={winsor ? 'rgba(47,107,255,0.78)' : 'rgba(220,38,38,0.7)'}
                  />
                );
              })}
              {[-5, -3, -1, 1, 3, 5].map((t) => (
                <text key={t} x={46 + ((t + 5.5) / 11.3) * 456} y={192} textAnchor="middle" className="pro-chart-tick">
                  {t}
                </text>
              ))}
              <text x={276} y={18} textAnchor="middle" className="pro-chart-label">
                因子值分布（灰色 = 原始，彩色 = 处理后）
              </text>
              <text x={46} y={20} className="pro-chart-tick">
                股票数
              </text>
            </svg>
            <div className="q-chip-row">
              <span className="q-chip">原始峰度 <b>8.7</b></span>
              <span className="q-chip">处理后峰度 <b>{winsor ? '3.1' : '8.7'}</b></span>
              <span className="q-chip">被截断样本 <b>{winsor ? '108' : '0'} 只</b></span>
            </div>
          </>
        )}

        {stage === 3 && (
          <>
            <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="标准化后的因子分布">
              <line x1={46} y1={174} x2={504} y2={174} className="pro-chart-axis" />
              {zHist.map((c, i) => {
                const h = (c / zMax) * 142;
                return (
                  <rect
                    key={i}
                    x={46 + i * 19.1}
                    y={174 - h}
                    width={16}
                    height={h}
                    rx={2}
                    fill="rgba(47,107,255,0.75)"
                  />
                );
              })}
              <line x1={274} y1={24} x2={274} y2={174} stroke="#2f6bff" strokeDasharray="4 4" />
              <text x={280} y={34} className="pro-chart-tick">μ = 0.00</text>
              {[-3, -2, -1, 0, 1, 2, 3].map((t) => (
                <text key={t} x={274 + t * 71} y={192} textAnchor="middle" className="pro-chart-tick">
                  {t}σ
                </text>
              ))}
            </svg>
            <div className="q-chip-row">
              <span className="q-chip">均值 <b>0.000</b></span>
              <span className="q-chip">标准差 <b>1.000</b></span>
              <span className="q-chip">量纲 <b>已消除</b></span>
            </div>
          </>
        )}

        {stage === 4 && (
          <>
            <svg viewBox="0 0 520 200" className="pro-chart-svg" role="img" aria-label="行业暴露中性化前后">
              <line x1={260} y1={26} x2={260} y2={186} stroke="#c7d2e4" strokeWidth={1} />
              <text x={260} y={196} textAnchor="middle" className="pro-chart-tick">0</text>
              {FP_INDUSTRY.map((d, i) => {
                const y = 34 + i * 30;
                const bw = Math.abs(d.before) * 300;
                const aw = Math.abs(d.after) * 300;
                return (
                  <g key={d.name}>
                    <text x={118} y={y + 8} textAnchor="end" className="pro-chart-label">
                      {d.name}
                    </text>
                    <rect
                      x={d.before >= 0 ? 260 : 260 - bw}
                      y={y}
                      width={bw}
                      height={8}
                      rx={3}
                      fill="#cbd5e1"
                    />
                    <rect
                      x={d.after >= 0 ? 260 : 260 - aw}
                      y={y + 10}
                      width={aw}
                      height={7}
                      rx={3}
                      fill="#2f6bff"
                    />
                    <text x={d.before >= 0 ? 268 + bw : 252 - bw} y={y + 8} className="pro-chart-value">
                      {d.before > 0 ? '+' : ''}{d.before.toFixed(2)}
                    </text>
                  </g>
                );
              })}
              <text x={392} y={18} className="pro-chart-tick">灰：中性化前</text>
              <text x={392} y={30} className="pro-chart-tick">蓝：中性化后</text>
            </svg>
            <div className="pro-verdict warn" style={{ marginTop: 8 }}>
              行业中性化把「电子 +0.31」的暴露压到 +0.04，回归 <b>R² = 0.31</b>：
              原因子三成信息其实只是行业与市值风格，不是选股 Alpha。
            </div>
          </>
        )}

        {stage === 5 && (
          <>
            <table className="q-table">
              <thead>
                <tr>
                  <th>排名</th>
                  <th>代码</th>
                  <th>名称</th>
                  <th>原始因子</th>
                  <th>中性化后</th>
                  <th>行业</th>
                </tr>
              </thead>
              <tbody>
                {FP_TOP.map((s, i) => (
                  <tr key={s.code} className={i === 0 ? 'hl' : ''}>
                    <td>{i + 1}</td>
                    <td className="q-num">{s.code}</td>
                    <td>{s.name}</td>
                    <td className="q-num">{s.raw.toFixed(2)}</td>
                    <td className="q-num">{s.neutral.toFixed(2)}</td>
                    <td>—</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="q-inline-note">
              复合因子 = 0.42×价值 + 0.31×质量 + 0.18×动量 + 0.09×低波。Top Decile
              等权买入、月度调仓，2019–2024 样本内 Rank IC 约 <b>0.041</b>，扣费后年化超额 6.8%。
            </div>
          </>
        )}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>有效样本</span>
          <b>4,318</b>
        </div>
        <div className="pro-kpi">
          <span>极值占比</span>
          <b>{winsor ? '0.8%' : '2.5%'}</b>
        </div>
        <div className="pro-kpi">
          <span>中性化 R²</span>
          <b>0.31</b>
        </div>
        <div className="pro-kpi">
          <span>Rank IC</span>
          <b style={{ color: ic >= 0.04 ? C.green : C.red }}>{ic.toFixed(3)}</b>
        </div>
      </div>

      <div className={`pro-verdict ${winsor ? 'good' : 'bad'}`}>
        {winsor ? (
          <>
            去极值不是可选项：关闭后 IC 从 <b>0.041</b> 掉到 <b>0.028</b>，还会让
            Top Decile 被两三只极端值股票绑架。工业流水线的顺序是「过滤 → 去极值 →
            标准化 → 中性化 → 合成」，任何一步调换都会改变最终排序。
          </>
        ) : (
          <>
            极端值把截面均值和标准差同时拉偏，z-score 被压缩，排名失真。先做
            <b> MAD ±3 去极值</b>，再做标准化与中性化。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>记住这条铁律：</b>所有预处理参数（中位数、MAD、均值、标准差、回归系数）都只能
        用<b>当日及之前</b>的数据估计；用全样本参数回头处理历史因子，就是最隐蔽的前视偏差。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. PIT 点时数据时间轴
   ═══════════════════════════════════════════════════════════ */

const PIT_ANNUAL_DAY = 114;
const PIT_EXPRESS_DAY = 57;

function pitDate(day: number): string {
  const d = new Date(2025, 0, 1 + day);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export function PitTimelineDemo() {
  const [day, setDay] = useState(70);
  const [pit, setPit] = useState(true);

  const x = (d: number) => 54 + (clamp(d, 0, 179) / 179) * 434;
  const leaked = !pit && day < PIT_ANNUAL_DAY;
  const leakDays = leaked ? PIT_ANNUAL_DAY - day : 0;
  const visibleVersion = pit
    ? day >= PIT_ANNUAL_DAY
      ? '2024 年报（已公告）'
      : day >= PIT_EXPRESS_DAY
        ? '业绩快报（未经审计）'
        : '无 2024 年度数据'
    : '2024 年报（按报告期）';
  const contaminated = leaked ? Math.round(leakDays * 0.68) : 0;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · PIT 数据工程</span>
        <span className="pro-title">12 月 31 日报表就「存在」，但 4 月 25 日才「可见」——差的就是前视偏差</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${pit ? 'on' : ''}`} onClick={() => setPit(!pit)}>
          {pit ? 'PIT 模式：按公告日入库' : '朴素模式：按报告期入库（危险）'}
        </button>
      </div>

      <div className="pro-range" style={{ marginBottom: 10 }}>
        <label>
          回测信号日：<b>{pitDate(day)}</b>
        </label>
        <input
          type="range"
          min={0}
          max={179}
          value={day}
          onChange={(e) => setDay(Number(e.target.value))}
        />
      </div>

      <svg viewBox="0 0 520 220" className="pro-chart-svg" role="img" aria-label="PIT 数据可见时间轴">
        <line x1={54} y1={24} x2={54} y2={186} stroke="#e6eaf2" />
        {[0, 30, 57, 90, 114, 150, 179].map((d) => (
          <g key={d}>
            <line x1={x(d)} y1={20} x2={x(d)} y2={188} className="pro-chart-grid" />
            <text x={x(d)} y={204} textAnchor="middle" className="pro-chart-tick">
              {pitDate(d)}
            </text>
          </g>
        ))}

        {leaked && (
          <rect
            x={x(day)}
            y={28}
            width={Math.max(0, x(PIT_ANNUAL_DAY) - x(day))}
            height={150}
            fill="rgba(220,38,38,0.09)"
            stroke="none"
          />
        )}

        <text x={54} y={36} className="pro-chart-label">真实经营</text>
        <rect x={x(0)} y={44} width={x(179) - x(0)} height={9} rx={4} fill="#cbd5e1" />
        <circle cx={x(0)} cy={48.5} r={4} fill="#64748b" />
        <text x={x(0) + 8} y={66} className="pro-chart-tick">报告期末 2024-12-31</text>

        <text x={54} y={84} className="pro-chart-label">{pit ? 'PIT 数据库' : '朴素数据库'}</text>
        <rect x={x(0)} y={92} width={x(179) - x(0)} height={9} rx={4} fill="#eef1f6" />
        <rect
          x={x(pit ? PIT_ANNUAL_DAY : 0)}
          y={92}
          width={x(179) - x(pit ? PIT_ANNUAL_DAY : 0)}
          height={9}
          rx={4}
          fill={pit ? '#16a34a' : '#dc2626'}
        />
        <text x={x(PIT_ANNUAL_DAY) + 6} y={114} className="pro-chart-tick">
          {pit ? '年报公告 04-25 才入库' : '按报告期 12-31 入库（前视）'}
        </text>

        <text x={54} y={132} className="pro-chart-label">业绩快报</text>
        <rect x={x(PIT_EXPRESS_DAY)} y={140} width={x(179) - x(PIT_EXPRESS_DAY)} height={7} rx={3} fill="#d97706" opacity={0.55} />
        <text x={x(PIT_EXPRESS_DAY) + 6} y={160} className="pro-chart-tick">02-27 快报（部分科目）</text>

        <line x1={x(day)} y1={18} x2={x(day)} y2={188} stroke="#2f6bff" strokeWidth={1.6} strokeDasharray="5 4" />
        <circle cx={x(day)} cy={18} r={4} fill="#2f6bff" />
        <text x={x(day)} y={14} textAnchor="middle" className="pro-chart-value">
          {pitDate(day)}
        </text>
      </svg>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>当前可见版本</span>
          <b style={{ fontSize: 12.5 }}>{visibleVersion}</b>
        </div>
        <div className="pro-kpi">
          <span>前视天数</span>
          <b style={{ color: leakDays > 0 ? C.red : C.green }}>{leakDays} 天</b>
        </div>
        <div className="pro-kpi">
          <span>被污染样本</span>
          <b style={{ color: contaminated > 0 ? C.red : C.green }}>{contaminated} 个</b>
        </div>
        <div className="pro-kpi">
          <span>信息可用率</span>
          <b>{pit ? (day >= PIT_ANNUAL_DAY ? '100%' : '0%') : '100%（伪造）'}</b>
        </div>
      </div>

      <div className={`pro-verdict ${leaked ? 'bad' : 'good'}`}>
        {leaked ? (
          <>
            你在 <b>{pitDate(day)}</b> 用上了 {leakDays} 天后才公告的年报数据。
            回测里这叫 <b>look-ahead bias</b>；实盘里你根本拿不到这份报表，策略会凭空多出一段
            「未卜先知」的收益。修复方式：每行财务数据都带 <b>announce_date</b>，查询时强制
            <code>announce_date &lt;= signal_date</code>。
          </>
        ) : (
          <>
            PIT 数据库只返回公告日已到的版本，尚未公告的报表即使报告期已结束也不可见。
            同一报告期还可能存在 <b>更正 / 重述</b>，专业做法是保留每条记录的
            <code>valid_from</code> 与 <code>valid_to</code>，回测时按信号日做时间旅行查询。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>实操检查：</b>把任何基本面因子的「数据日期」字段打印出来，确认它不是
        <code>report_date</code> 而是 <code>announce_date</code>；再用信号日减公告日，
        负值样本必须为 0。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. 因子 IC 衰减
   ═══════════════════════════════════════════════════════════ */

const FD_HORIZONS = [1, 5, 10, 20, 60];
const FD_IC = [0.081, 0.062, 0.043, 0.026, 0.011];
const FD_ICIR = [1.35, 1.12, 0.88, 0.52, 0.21];
const FD_TURNOVER = [0.38, 0.22, 0.13, 0.07, 0.03];

export function FactorDecayDemo() {
  const [sel, setSel] = useState(2);
  const [delay, setDelay] = useState(false);

  const gross = FD_IC.map((ic) => ic * 225 * (delay ? 0.62 : 1));
  const cost = FD_TURNOVER.map((t, i) => t * 2 * 0.0008 * (252 / FD_HORIZONS[i]) * 100);
  const net = gross.map((g, i) => g - cost[i]);
  const best = net.indexOf(Math.max(...net));

  const scaleY = 20;
  const chartH = 150;
  const chartY = 178;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 因子评价</span>
        <span className="pro-title">IC 不是越高越好：持有期越短，Alpha 越强，但交易成本吃掉得也越快</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${delay ? 'on' : ''}`} onClick={() => setDelay(!delay)}>
          {delay ? '信号延迟 1 日执行（真实世界）' : '信号当日收盘执行（理想化）'}
        </button>
      </div>

      <div className="pro-chart">
        <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="不同持有期的 IC 与净超额">
          {[0, 5, 10, 15, 20].map((t) => {
            const y = chartY - (t / scaleY) * chartH;
            return (
              <g key={t}>
                <line x1={48} y1={y} x2={500} y2={y} className="pro-chart-grid" />
                <text x={40} y={y + 4} textAnchor="end" className="pro-chart-tick">{t}%</text>
              </g>
            );
          })}
          {FD_HORIZONS.map((h, i) => {
            const gx = 82 + i * 82;
            const gh = (gross[i] / scaleY) * chartH;
            const ch = (cost[i] / scaleY) * chartH;
            const nh = Math.max(2, (Math.max(0, net[i]) / scaleY) * chartH);
            return (
              <g key={h}>
                <rect x={gx} y={chartY - gh} width={26} height={gh} rx={3} fill="#bfd2ff" />
                <rect x={gx + 28} y={chartY - ch} width={14} height={Math.max(1, ch)} rx={2} fill="#fca5a5" />
                <rect x={gx + 44} y={chartY - nh} width={8} height={nh} rx={2} fill="#16a34a" />
                <text x={gx + 26} y={chartY + 16} textAnchor="middle" className="pro-chart-label">{h} 日</text>
                <text x={gx + 26} y={chartY + 30} textAnchor="middle" className="pro-chart-tick">
                  IC {FD_IC[i].toFixed(3)}
                </text>
                <text x={gx + 26} y={chartY - gh - 5} textAnchor="middle" className="pro-chart-value">
                  {gross[i].toFixed(1)}%
                </text>
              </g>
            );
          })}
          <line x1={48} y1={chartY} x2={500} y2={chartY} className="pro-chart-axis" />
        </svg>
        <div className="q-legend">
          <span><i style={{ background: '#bfd2ff' }} />年化毛超额</span>
          <span><i style={{ background: '#fca5a5' }} />年化交易成本</span>
          <span><i style={{ background: '#16a34a' }} />净超额</span>
        </div>
      </div>

      <div className="pro-tabs" style={{ marginTop: 12 }}>
        {FD_HORIZONS.map((h, i) => (
          <button
            key={h}
            type="button"
            className={`pro-tab ${sel === i ? 'active' : ''}`}
            onClick={() => setSel(i)}
          >
            {h} 日持有
          </button>
        ))}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>单期 IC</span>
          <b>{FD_IC[sel].toFixed(3)}</b>
        </div>
        <div className="pro-kpi">
          <span>ICIR</span>
          <b>{FD_ICIR[sel].toFixed(2)}</b>
        </div>
        <div className="pro-kpi">
          <span>单边换手</span>
          <b>{pct(FD_TURNOVER[sel], 0)}</b>
        </div>
        <div className="pro-kpi">
          <span>年化净超额</span>
          <b style={{ color: net[sel] >= 0 ? C.green : C.red }}>{net[sel].toFixed(1)}%</b>
        </div>
      </div>

      <div className={`pro-verdict ${best === sel ? 'good' : 'warn'}`}>
        净超额最高的是 <b>{FD_HORIZONS[best]} 日持有期</b>（{net[best].toFixed(1)}% / 年）。
        1 日持有期 IC 最亮眼（{FD_IC[0].toFixed(3)}），但换手 38% × 双边成本会把
        毛超额啃掉 {cost[0].toFixed(1)} 个百分点；60 日持有期成本几乎为零，可 Alpha
        已经衰减到 {FD_IC[4].toFixed(3)}，扣费后只剩 {net[4].toFixed(1)}%。
        {delay && ' 延迟一日执行让 IC 再打 6 折，短周期策略尤其脆弱。'}
      </div>

      <div className="pro-note">
        <b>怎么读：</b>IC 衰减曲线回答「这个因子能活多久」。半衰期 ≈ 14 日的因子适合
        周度调仓；半衰期 3 日的因子必须配合低延迟执行与更高换手预算，否则只是给券商打工。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. 数据湖分层
   ═══════════════════════════════════════════════════════════ */

const DL_LAYERS = [
  {
    id: 'L0',
    name: 'Tick / 逐笔',
    rows: '4.8 亿行 / 日',
    size: 38,
    width: 100,
    schema: 'symbol, ts, last, bid1..10, ask1..10, volume, turnover',
    use: '微观结构、冲击成本建模、盘口特征',
    freq: '实时 / 3 秒快照',
  },
  {
    id: 'L1',
    name: '1 分钟 K 线',
    rows: '1.2 亿行 / 日',
    size: 6.4,
    width: 88,
    schema: 'symbol, bar_ts, open, high, low, close, volume, amount',
    use: '日内动量、VWAP 执行、分钟级风控',
    freq: '1 分钟',
  },
  {
    id: 'L2',
    name: '日频行情',
    rows: '1,300 万行',
    size: 0.9,
    width: 74,
    schema: 'symbol, trade_date, adj_open..adj_close, volume, amount, limit_flag',
    use: '日频因子、回测主表、绩效归因',
    freq: 'T 日收盘后',
  },
  {
    id: 'L3',
    name: '因子宽表',
    rows: '9.2 亿单元格',
    size: 3.7,
    width: 60,
    schema: 'trade_date, symbol, factor_id, value, announce_date, valid_from',
    use: '多因子模型、PIT 查询、因子 IC 检验',
    freq: 'T+1 凌晨批量',
  },
  {
    id: 'L4',
    name: '特征矩阵',
    rows: '2,600 万样本',
    size: 2.1,
    width: 46,
    schema: 'sample_id, trade_date, symbol, x_1..x_86, label, t1, weight',
    use: '机器学习训练、Purged CV、元标签',
    freq: '按训练窗口快照',
  },
];

export function DataLakeLayersDemo() {
  const [layer, setLayer] = useState(2);
  const [columnar, setColumnar] = useState(true);

  const active = DL_LAYERS[layer];
  const total = columnar ? 51.1 : 51.1 * 6.8;
  const scan = columnar ? 1.8 : 100;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 数据基础设施</span>
        <span className="pro-title">从逐笔到特征矩阵：五层数据湖，越往下越贵，越往上越像「可直接训练的形状」</span>
      </div>

      <div className="q-layers">
        {DL_LAYERS.map((l, i) => (
          <div className="q-layer-row" key={l.id} style={{ width: `${l.width}%` }}>
            <button
              type="button"
              className={`q-layer ${layer === i ? 'on' : ''}`}
              onClick={() => setLayer(i)}
              style={{ width: '100%' }}
            >
              <b>{l.id} · {l.name}</b>
              <span>{l.size} GB</span>
            </button>
          </div>
        ))}
      </div>

      <div className="q-grid2">
        <div className="q-panel">
          <div className="q-panel-head">
            <b>{active.id} · {active.name}</b>
            <span>{active.freq}</span>
          </div>
          <table className="q-table">
            <tbody>
              <tr>
                <th style={{ width: 84 }}>数据规模</th>
                <td>{active.rows}</td>
              </tr>
              <tr>
                <th>主键 / 字段</th>
                <td className="q-num" style={{ lineHeight: 1.6 }}>{active.schema}</td>
              </tr>
              <tr>
                <th>主要用途</th>
                <td>{active.use}</td>
              </tr>
              <tr>
                <th>存储格式</th>
                <td>{columnar ? 'Parquet + ZSTD，按 trade_date 分区' : 'CSV 全表，无分区'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="q-panel">
          <div className="q-panel-head">
            <b>存储与查询代价</b>
            <span>Parquet 列式压缩 vs CSV 全表</span>
          </div>
          <div className="pro-switches" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`pro-switch ${columnar ? 'on' : ''}`}
              onClick={() => setColumnar(true)}
            >
              列式 Parquet
            </button>
            <button
              type="button"
              className={`pro-switch ${!columnar ? 'on' : ''}`}
              onClick={() => setColumnar(false)}
            >
              CSV 全表
            </button>
          </div>
          <svg viewBox="0 0 300 150" className="pro-chart-svg" role="img" aria-label="存储占用对比">
            <line x1={40} y1={128} x2={286} y2={128} className="pro-chart-axis" />
            <rect x={58} y={128 - (51.1 / 360) * 100} width={56} height={(51.1 / 360) * 100} rx={4} fill={columnar ? '#2f6bff' : '#cbd5e1'} />
            <rect x={158} y={128 - (347.5 / 360) * 100} width={56} height={(347.5 / 360) * 100} rx={4} fill={columnar ? '#cbd5e1' : '#dc2626'} />
            <text x={86} y={128 - (51.1 / 360) * 100 - 6} textAnchor="middle" className="pro-chart-value">51 GB</text>
            <text x={186} y={128 - (347.5 / 360) * 100 - 6} textAnchor="middle" className="pro-chart-value">348 GB</text>
            <text x={86} y={144} textAnchor="middle" className="pro-chart-tick">Parquet</text>
            <text x={186} y={144} textAnchor="middle" className="pro-chart-tick">CSV</text>
          </svg>
          <div className="q-chip-row">
            <span className="q-chip">总存储 <b>{total.toFixed(0)} GB</b></span>
            <span className="q-chip">单日因子查询扫描 <b>{scan}%</b></span>
            <span className="q-chip">压缩比 <b>{columnar ? '6.8×' : '1.0×'}</b></span>
          </div>
        </div>
      </div>

      <div className={`pro-verdict ${columnar ? 'good' : 'warn'}`}>
        {columnar ? (
          <>
            列式存储只读命中的列，配合 <b>trade_date 分区</b>，查某一天 86 个因子只需扫描
            全量的 <b>1.8%</b>；ZSTD 把 348 GB 压到 51 GB。研究环境里，
            <code>Parquet + DuckDB</code> 已经能替代大部分单机数据库场景。
          </>
        ) : (
          <>
            CSV 必须整行读入再过滤，查一天因子也要扫全表；无压缩、无列裁剪、无谓词下推，
            存储和 IO 都放大 6–50 倍。只适合人工抽查，不适合生产回测。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>分层原则：</b>L0/L1 只追加不修改；L2 做复权与交易日历对齐；L3 的每一行必须带
        <code>announce_date</code> / <code>valid_from</code>，保证任意历史时点都可重放；
        L4 是「训练快照」，必须记录特征版本与标签定义，否则模型无法复现。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   5. 事件驱动回测循环
   ═══════════════════════════════════════════════════════════ */

const EL_PRICES = [10.02, 10.06, 10.13];

export function EventLoopDemo() {
  const [cursor, setCursor] = useState(0);
  const [delay, setDelay] = useState(0);

  const fillPrice = EL_PRICES[delay];
  const slipBp = (fillPrice / 10 - 1) * 10000;
  const cost = (fillPrice - 10) * 20000;

  const events = [
    { src: 'MarketData', title: '行情事件：14:55 快照到达', detail: '最新价 10.00 · 买一 9.99 × 3.2 万股', side: '10.00' },
    { src: 'Signal', title: '信号事件：因子突破阈值', detail: '目标权重 +2.0% · 目标股数 20,000', side: '+2.0%' },
    { src: 'RiskCheck', title: '风控事件：事前检查通过', detail: '单票权重 4.6% < 5% 上限 · 可用资金充足', side: 'PASS' },
    { src: 'Order', title: '订单事件：限价买单已生成', detail: 'BUY 20,000 @ 10.03 · COID=Q20250612-0007', side: '20,000' },
    { src: 'Broker', title: '回执事件：交易所已接受', detail: `orderId=884201 · 撮合延迟 ${delay} 个快照`, side: 'ACK' },
    {
      src: 'Fill',
      title: '成交事件：订单完成',
      detail: `成交价 ${fillPrice.toFixed(2)} · 滑点 ${slipBp.toFixed(0)} bp · 成本 ¥${Math.round(cost)}`,
      side: `${(fillPrice * 20000).toFixed(0)}`,
    },
  ];

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 回测引擎</span>
        <span className="pro-title">事件驱动引擎：每一根 K 线内，行情 → 信号 → 风控 → 订单 → 成交依次排队</span>
      </div>

      <div className="pro-switches">
        <span className="q-sub" style={{ alignSelf: 'center' }}>撮合延迟</span>
        {[0, 1, 2].map((d) => (
          <button
            key={d}
            type="button"
            className={`pro-switch ${delay === d ? 'on' : ''}`}
            onClick={() => setDelay(d)}
          >
            {d === 0 ? '即时' : `+${d} 个快照`}
          </button>
        ))}
      </div>

      <div className="q-flow">
        {events.map((e, i) => (
          <div key={e.src}>
            <div className={`q-flow-node ${cursor === i ? 'on' : cursor > i ? 'done' : ''}`}>
              <span className="q-flow-idx">{i + 1}</span>
              <div className="q-flow-main">
                <b>{e.src} · {e.title}</b>
                <span>{e.detail}</span>
              </div>
              <div className="q-flow-side">
                <b>{e.side}</b>
                {i <= cursor ? '已处理' : '等待中'}
              </div>
            </div>
            {i < events.length - 1 && <div className="q-flow-arrow" />}
          </div>
        ))}
      </div>

      <div className="pro-switches" style={{ marginTop: 12, marginBottom: 0 }}>
        <button type="button" className="pro-btn" onClick={() => setCursor(Math.max(0, cursor - 1))}>
          ← 上一步
        </button>
        <button type="button" className="pro-btn" onClick={() => setCursor(Math.min(5, cursor + 1))}>
          下一步 →
        </button>
        <button type="button" className="pro-btn" onClick={() => setCursor(0)}>
          重置
        </button>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>信号价</span>
          <b>10.00</b>
        </div>
        <div className="pro-kpi">
          <span>成交价</span>
          <b style={{ color: delay === 0 ? C.green : delay === 1 ? C.orange : C.red }}>
            {fillPrice.toFixed(2)}
          </b>
        </div>
        <div className="pro-kpi">
          <span>滑点</span>
          <b style={{ color: delay === 0 ? C.green : delay === 1 ? C.orange : C.red }}>
            {slipBp.toFixed(0)} bp
          </b>
        </div>
        <div className="pro-kpi">
          <span>额外成本</span>
          <b>¥{Math.round(cost)}</b>
        </div>
      </div>

      <div className={`pro-verdict ${delay === 0 ? 'good' : delay === 1 ? 'warn' : 'bad'}`}>
        同一笔 2 万股订单，撮合晚 {delay} 个快照，成交价从 10.02 变到 {fillPrice.toFixed(2)}，
        滑点 {slipBp.toFixed(0)} bp。按年 250 个交易日、每天 20 笔估算，延迟 2 个快照的额外成本
        约 <b>¥{(cost * 20 * 250 / 10000).toFixed(1)} 万/年</b>。回测若用信号价直接成交，
        等于假设零延迟、零冲击。
      </div>

      <div className="pro-note">
        <b>为什么要事件驱动：</b>向量化回测一次算完整张信号矩阵，天然容易在同一根 K 线内
        「先看收盘价、再用收盘价成交」；事件驱动把行情、信号、订单、成交拆成带时间戳的事件，
        撮合发生在<b>下一时刻</b>，才能真实模拟延迟、部分成交与撤单。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   6. 回测偏差放大器
   ═══════════════════════════════════════════════════════════ */

export function BacktestBiasDemo() {
  const [surv, setSurv] = useState(true);
  const [look, setLook] = useState(true);
  const [over, setOver] = useState(false);

  const addSharpe = (surv ? 0.28 : 0) + (look ? 0.46 : 0) + (over ? 0.62 : 0);
  const reported = 0.82 + addSharpe;
  const addCagr = (surv ? 2.1 : 0) + (look ? 4.8 : 0) + (over ? 3.6 : 0);

  const paths = useMemo(() => {
    const honest = [100];
    const biased = [100];
    for (let i = 1; i <= 60; i += 1) {
      const r = 0.008 + 0.031 * Math.sin(i * 1.37) + 0.017 * Math.cos(i * 0.61);
      honest.push(honest[i - 1] * (1 + r));
      biased.push(biased[i - 1] * (1 + r + addCagr / 100 / 12));
    }
    return { honest, biased };
  }, [addCagr]);

  const lo = Math.min(...paths.honest, ...paths.biased) * 0.97;
  const hi = Math.max(...paths.honest, ...paths.biased) * 1.02;
  const px = (i: number) => 48 + (i / 60) * 446;
  const py = (v: number) => 186 - ((v - lo) / (hi - lo)) * 148;
  const line = (arr: number[]) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i)} ${py(v)}`).join(' ');

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 回测审计</span>
        <span className="pro-title">三个开关，把 0.82 的诚实夏普吹成「明星基金」——你的回测中了几个？</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${surv ? 'on' : ''}`} onClick={() => setSurv(!surv)}>
          幸存者偏差
        </button>
        <button type="button" className={`pro-switch ${look ? 'on' : ''}`} onClick={() => setLook(!look)}>
          前视偏差
        </button>
        <button type="button" className={`pro-switch ${over ? 'on' : ''}`} onClick={() => setOver(!over)}>
          参数过拟合
        </button>
      </div>

      <div className="pro-chart">
        <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="诚实与虚高净值曲线">
          {[0, 50, 100, 150, 200].map((v) => (
            <g key={v}>
              <line x1={48} y1={py(v)} x2={496} y2={py(v)} className="pro-chart-grid" />
              <text x={40} y={py(v) + 4} textAnchor="end" className="pro-chart-tick">{v}</text>
            </g>
          ))}
          <path d={line(paths.honest)} fill="none" stroke="#94a3b8" strokeWidth={1.8} strokeDasharray="5 4" />
          <path d={line(paths.biased)} fill="none" stroke="#2f6bff" strokeWidth={2.2} />
          <line x1={48} y1={186} x2={496} y2={186} className="pro-chart-axis" />
          <text x={500} y={py(paths.honest[60]) + 4} className="pro-chart-tick">诚实</text>
          <text x={500} y={py(paths.biased[60]) + 4} className="pro-chart-value">
            {Math.round(paths.biased[60])}
          </text>
          <text x={56} y={22} className="pro-chart-label">净值（起点 100）</text>
        </svg>
        <div className="q-legend">
          <span><i style={{ background: '#94a3b8' }} />诚实回测</span>
          <span><i style={{ background: '#2f6bff' }} />带偏差回测</span>
        </div>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>报告 Sharpe</span>
          <b style={{ color: reported > 1.2 ? C.red : C.green }}>{reported.toFixed(2)}</b>
        </div>
        <div className="pro-kpi">
          <span>诚实 Sharpe</span>
          <b>0.82</b>
        </div>
        <div className="pro-kpi">
          <span>虚增幅度</span>
          <b style={{ color: addSharpe > 0 ? C.red : C.green }}>+{addSharpe.toFixed(2)}</b>
        </div>
        <div className="pro-kpi">
          <span>年化虚增</span>
          <b>+{addCagr.toFixed(1)}%</b>
        </div>
      </div>

      <div className={`pro-verdict ${reported > 1.2 ? 'bad' : 'good'}`}>
        {reported > 1.2 ? (
          <>
            当前回测报告 Sharpe <b>{reported.toFixed(2)}</b>，真实只有 <b>0.82</b>。
            幸存者偏差来自「只回测今天还活着的股票」；前视偏差来自「用当日收盘价成交」；
            过拟合来自「试了 200 组参数挑最好看的一条」。三者都会让曲线更平滑、回撤更小，
            但实盘一个都兑现不了。
          </>
        ) : (
          <>
            三个开关全关时，策略只是一个 Sharpe 0.82、年化 9.8% 的普通策略——这才是可以
            拿去实盘讨论的起点。先承认它普通，再谈改进。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>自检清单：</b>① 股票池是否包含已退市 / ST 样本？② 信号日与成交日是否至少隔一根
        bar？③ 参数搜索次数是否记录？④ 样本外是否真正未参与任何选择？四项里有任何一项答不上来，
        报告里的 Sharpe 都要打问号。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   7. 组合可行域与有效前沿
   ═══════════════════════════════════════════════════════════ */

const PF_MU = [0.08, 0.035, 0.06];
const PF_VOL = [0.22, 0.06, 0.16];
const PF_CORR = [
  [1, 0.15, 0.25],
  [0.15, 1, 0.1],
  [0.25, 0.1, 1],
];
const PF_COV = PF_CORR.map((row, i) => row.map((r, j) => r * PF_VOL[i] * PF_VOL[j]));
const PF_NAMES = ['股票', '债券', '商品'];

interface PfPoint {
  w: number[];
  vol: number;
  ret: number;
  sharpe: number;
}

export function PortfolioFrontierDemo() {
  const [cap, setCap] = useState(1);
  const [rf, setRf] = useState(0.02);

  const cloud = useMemo(() => {
    const pts: PfPoint[] = [];
    const n = 20;
    for (let i = 0; i <= n; i += 1) {
      for (let j = 0; j <= n - i; j += 1) {
        const w = [i / n, j / n, (n - i - j) / n];
        if (w.some((x) => x > cap + 1e-9)) continue;
        const ret = w.reduce((s, x, t) => s + x * PF_MU[t], 0);
        let variance = 0;
        for (let a = 0; a < 3; a += 1) {
          for (let b = 0; b < 3; b += 1) variance += w[a] * w[b] * PF_COV[a][b];
        }
        const vol = Math.sqrt(variance);
        pts.push({ w, vol, ret, sharpe: (ret - rf) / vol });
      }
    }
    return pts;
  }, [cap, rf]);

  const tangency = cloud.reduce((a, b) => (b.sharpe > a.sharpe ? b : a));
  const minVar = cloud.reduce((a, b) => (b.vol < a.vol ? b : a));

  const frontier = useMemo(() => {
    if (cloud.length === 0) return [] as PfPoint[];
    const lo = Math.min(...cloud.map((p) => p.vol));
    const hi = Math.max(...cloud.map((p) => p.vol));
    const bins = 36;
    const out: PfPoint[] = [];
    for (let b = 0; b < bins; b += 1) {
      const l = lo + ((hi - lo) * b) / bins;
      const h = lo + ((hi - lo) * (b + 1)) / bins;
      const inBin = cloud.filter((p) => p.vol >= l && p.vol <= h);
      if (inBin.length > 0) out.push(inBin.reduce((a, q) => (q.ret > a.ret ? q : a)));
    }
    return out;
  }, [cloud]);

  const px = (v: number) => 46 + ((v - 0.02) / 0.3) * 452;
  const py = (v: number) => 188 - ((v - 0.02) / 0.1) * 158;

  const capBind = tangency.w.some((w) => Math.abs(w - cap) < 1e-6);
  const cmlEnd = 0.3;
  const cmlRet = rf + tangency.sharpe * cmlEnd;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 组合优化</span>
        <span className="pro-title">有效前沿不是一条线，而是一整片可行域的上边界——约束一加，最优解就换位置</span>
      </div>

      <div className="pro-chart" style={{ marginBottom: 12 }}>
        <svg viewBox="0 0 520 220" className="pro-chart-svg" role="img" aria-label="组合可行域与有效前沿">
            {[0.04, 0.06, 0.08, 0.1, 0.12].map((t) => (
              <g key={t}>
                <line x1={46} y1={py(t)} x2={498} y2={py(t)} className="pro-chart-grid" />
                <text x={40} y={py(t) + 4} textAnchor="end" className="pro-chart-tick">{(t * 100).toFixed(0)}%</text>
              </g>
            ))}
            {[0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((t) => (
              <text key={t} x={px(t)} y={205} textAnchor="middle" className="pro-chart-tick">
                {(t * 100).toFixed(0)}%
              </text>
            ))}

            {cloud.map((p, i) => (
              <circle key={i} cx={px(p.vol)} cy={py(p.ret)} r={1.7} fill="rgba(47,107,255,0.18)" />
            ))}

            {frontier.length > 1 && (
              <path
                d={frontier.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.vol)} ${py(p.ret)}`).join(' ')}
                fill="none"
                stroke="#2f6bff"
                strokeWidth={2}
              />
            )}

            <line x1={px(0.02)} y1={py(rf)} x2={px(cmlEnd)} y2={py(cmlRet)} stroke="#16a34a" strokeWidth={1.4} strokeDasharray="4 3" />
            <circle cx={px(tangency.vol)} cy={py(tangency.ret)} r={5} fill="#16a34a" />
            <circle cx={px(minVar.vol)} cy={py(minVar.ret)} r={4} fill="#d97706" />

            {PF_NAMES.map((name, i) => (
              <g key={name}>
                <circle cx={px(PF_VOL[i])} cy={py(PF_MU[i])} r={3.4} fill="#7c5cff" />
                <text x={px(PF_VOL[i]) + 6} y={py(PF_MU[i]) + 3} className="pro-chart-tick">{name}</text>
              </g>
            ))}

            <text x={px(tangency.vol) + 8} y={py(tangency.ret) - 6} className="pro-chart-value">
              切点 {pct(tangency.sharpe, 2)} Sharpe
            </text>
            <text x={px(minVar.vol) + 6} y={py(minVar.ret) + 12} className="pro-chart-tick">
              最小方差
            </text>
            <line x1={46} y1={188} x2={498} y2={188} className="pro-chart-axis" />
            <text x={270} y={216} textAnchor="middle" className="pro-chart-tick">年化波动率</text>
          </svg>
      </div>

      <div className="q-grid2">
        <div className="q-panel">
          <div className="q-panel-head">
            <b>约束与参数</b>
            <span>{cloud.length} 个可行组合</span>
          </div>
          <div className="pro-range" style={{ marginBottom: 10 }}>
            <label>单票权重上限：<b>{pct(cap, 0)}</b></label>
            <input type="range" min={0.35} max={1} step={0.05} value={cap} onChange={(e) => setCap(Number(e.target.value))} />
          </div>
          <div className="pro-range" style={{ marginBottom: 10 }}>
            <label>无风险利率：<b>{pct(rf, 1)}</b></label>
            <input type="range" min={0.01} max={0.04} step={0.005} value={rf} onChange={(e) => setRf(Number(e.target.value))} />
          </div>
          <div className="q-inline-note">
            下调单票上限，看可行域如何向内收缩、切点如何被迫离开原来的位置。
          </div>
        </div>

        <div className="q-panel">
          <div className="q-panel-head">
            <b>切点组合</b>
            <span>最大夏普</span>
          </div>
          <table className="q-table">
            <tbody>
              <tr><th>切点收益</th><td><b>{pct(tangency.ret, 2)}</b></td></tr>
              <tr><th>切点波动</th><td>{pct(tangency.vol, 2)}</td></tr>
              <tr><th>切点 Sharpe</th><td><b style={{ color: C.green }}>{tangency.sharpe.toFixed(2)}</b></td></tr>
              <tr><th>最小方差</th><td>{pct(minVar.vol, 2)} / {pct(minVar.ret, 2)}</td></tr>
            </tbody>
          </table>
          <div className="q-chip-row">
            {PF_NAMES.map((n, i) => (
              <span className="q-chip" key={n}>
                {n} <b>{pct(tangency.w[i], 0)}</b>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={`pro-verdict ${capBind ? 'warn' : 'good'}`}>
        {capBind ? (
          <>
            权重上限 <b>{pct(cap, 0)}</b> 正在生效：切点组合被约束「按」在边界上，少赚的部分
            就是约束的影子价格。机构组合常见约束还包括行业偏离 ≤2%、风格暴露 ≤0.3σ、
            换手 ≤30%，每加一条前沿都会向内收缩。
          </>
        ) : (
          <>
            无约束时切点组合会重仓预期收益最高的资产；一旦加入单票上限、行业中性或换手上限，
            最优解会被推到可行域边界，夏普随之下降。这个「下降多少」就是约束的成本，
            值得在报告里单独量化。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>注意：</b>图上每一个点都是一个完整权重向量。优化器不是「找一条漂亮的线」，
        而是在约束集合里最大化效用函数；<code>μ</code> 估计误差会被放大到权重上，
        所以实务里更常用 1/N、风险平价或压缩协方差作为稳健基准。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   8. 风险预算与风险贡献
   ═══════════════════════════════════════════════════════════ */

const RB_NAMES = ['沪深300', '中证500', '国债', '黄金'];
const RB_VOL = [0.2, 0.26, 0.05, 0.15];
const RB_CORR = [
  [1, 0.85, 0.05, 0.1],
  [0.85, 1, 0.05, 0.12],
  [0.05, 0.05, 1, 0.15],
  [0.1, 0.12, 0.15, 1],
];
const RB_COV = RB_CORR.map((row, i) => row.map((r, j) => r * RB_VOL[i] * RB_VOL[j]));

function solveErc(cov: number[][]): number[] {
  let w = [0.25, 0.25, 0.25, 0.25];
  for (let it = 0; it < 900; it += 1) {
    const sw = w.map((_, i) => w.reduce((s, x, j) => s + cov[i][j] * x, 0));
    const raw = w.map((_, i) => 1 / Math.max(sw[i], 1e-9));
    const sum = raw.reduce((a, b) => a + b, 0);
    w = raw.map((x) => x / sum);
  }
  return w;
}

const RB_ERC = solveErc(RB_COV);

export function RiskBudgetDemo() {
  const [mode, setMode] = useState<'equal' | 'cap' | 'erc'>('erc');

  const stats = useMemo(() => {
    const w = mode === 'equal' ? [0.25, 0.25, 0.25, 0.25] : mode === 'cap' ? [0.5, 0.25, 0.15, 0.1] : RB_ERC;
    const sw = w.map((_, i) => w.reduce((s, x, j) => s + RB_COV[i][j] * x, 0));
    const variance = w.reduce((s, x, i) => s + x * sw[i], 0);
    const rc = w.map((x, i) => (x * sw[i]) / variance);
    const vol = Math.sqrt(variance);
    const weightedVol = w.reduce((s, x, i) => s + x * RB_VOL[i], 0);
    return { w, rc, vol, hhi: rc.reduce((s, x) => s + x * x, 0), div: weightedVol / vol };
  }, [mode]);

  const maxBar = Math.max(...stats.w, ...stats.rc);
  const maxRc = Math.max(...stats.rc);

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 风险管理</span>
        <span className="pro-title">权重 50% 的资产，可能贡献 80% 的风险——风险预算管的是「风险贡献」不是「钱」</span>
      </div>

      <div className="pro-tabs">
        <button type="button" className={`pro-tab ${mode === 'equal' ? 'active' : ''}`} onClick={() => setMode('equal')}>
          等权 25% × 4
        </button>
        <button type="button" className={`pro-tab ${mode === 'cap' ? 'active' : ''}`} onClick={() => setMode('cap')}>
          市值 / 战略权重
        </button>
        <button type="button" className={`pro-tab ${mode === 'erc' ? 'active' : ''}`} onClick={() => setMode('erc')}>
          等风险贡献 ERC
        </button>
      </div>

      <div className="q-panel">
        <div className="q-panel-head">
          <b>权重 vs 风险贡献</b>
          <span>蓝 = 资金权重 · 橙 = 风险贡献（已归一化）</span>
        </div>
        {RB_NAMES.map((name, i) => (
          <div className="q-rb-row" key={name}>
            <span className="q-rb-name">{name}</span>
            <div className="q-rb-bars">
              <i style={{ width: `${(stats.w[i] / maxBar) * 100}%`, background: '#2f6bff' }} />
              <i style={{ width: `${(stats.rc[i] / maxBar) * 100}%`, background: '#d97706' }} />
            </div>
            <span className="q-rb-val">
              {pct(stats.w[i], 0)} / <b>{pct(stats.rc[i], 0)}</b>
            </span>
          </div>
        ))}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>组合年化波动</span>
          <b>{pct(stats.vol, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>最大风险贡献</span>
          <b style={{ color: maxRc > 0.4 ? C.red : C.green }}>{pct(maxRc, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>风险集中度 HHI</span>
          <b>{stats.hhi.toFixed(3)}</b>
        </div>
        <div className="pro-kpi">
          <span>分散化比率</span>
          <b>{stats.div.toFixed(2)}</b>
        </div>
      </div>

      <div className={`pro-verdict ${maxRc > 0.4 ? 'bad' : 'good'}`}>
        {mode === 'cap' ? (
          <>
            沪深300 拿 <b>50%</b> 资金却贡献 <b>{pct(stats.rc[0], 0)}</b> 风险；
            国债拿 15% 资金只贡献 {pct(stats.rc[2], 0)} 风险。这就是 60/40 组合的
            「伪均衡」：股票一跌，债券根本托不住。
          </>
        ) : mode === 'equal' ? (
          <>
            等权不等于等风险。中证500 波动 26%，风险贡献自然高于国债；组合波动
            {pct(stats.vol, 1)}，最大单一风险贡献 <b>{pct(maxRc, 0)}</b>。
          </>
        ) : (
          <>
            ERC 让四类资产的<b>风险贡献都接近 25%</b>：低波国债自动加杠杆式增配，
            高波中证500 自动减配。组合波动 {pct(stats.vol, 1)}，最大风险贡献
            {pct(maxRc, 1)}，这才是真正的「风险预算」。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>公式：</b>风险贡献 <code>RC_i = w_i (Σw)_i / wᵀΣw</code>，所有 <code>RC_i</code> 之和
        为 1。ERC 求解的是 <code>RC_i = 1/N</code> 的权重向量；实务中还要叠加杠杆约束、
        保证金与流动性上限，否则低波资产会被加到不切实际的比例。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   9. 三重屏障标签
   ═══════════════════════════════════════════════════════════ */

export function TripleBarrierDemo() {
  const [volMult, setVolMult] = useState(1);
  const [horizon, setHorizon] = useState(20);

  const width = 0.0135 * Math.sqrt(horizon);
  const path = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i <= 40; i += 1) {
      arr.push(1 + volMult * 0.06 * (Math.sin(i * 0.55 + 0.3) - Math.sin(0.3)) + 0.0011 * i);
    }
    return arr;
  }, [volMult]);

  let hit: 'upper' | 'lower' | null = null;
  let hitDay = -1;
  for (let i = 1; i <= horizon; i += 1) {
    if (path[i] >= 1 + width) {
      hit = 'upper';
      hitDay = i;
      break;
    }
    if (path[i] <= 1 - width) {
      hit = 'lower';
      hitDay = i;
      break;
    }
  }

  const label = hit === 'upper' ? 1 : hit === 'lower' ? -1 : 0;
  const holdDays = hitDay > 0 ? hitDay : horizon;
  const ret = hit === 'upper' ? width : hit === 'lower' ? -width : path[horizon] - 1;

  const px = (i: number) => 48 + (i / 40) * 444;
  const py = (v: number) => 190 - ((v - 0.84) / 0.32) * 156;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 标签工程</span>
        <span className="pro-title">三重屏障：先碰哪条线，标签就是什么——不是「20 天后涨没涨」</span>
      </div>

      <div className="q-sliders" style={{ marginTop: 0, marginBottom: 12 }}>
        <div className="q-slider">
          <div className="q-slider-head"><span>波动率倍数</span><b>{volMult.toFixed(1)}×</b></div>
          <input type="range" min={0.5} max={2} step={0.1} value={volMult} onChange={(e) => setVolMult(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>垂直屏障（持有上限）</span><b>{horizon} 日</b></div>
          <input type="range" min={5} max={40} step={1} value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>屏障宽度</span><b>±{(width * 100).toFixed(1)}%</b></div>
          <div className="q-inline-note" style={{ marginTop: 2 }}>上/下屏障 = 1 ± 0.0135·√H</div>
        </div>
      </div>

      <div className="pro-chart">
        <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="三重屏障价格路径">
          <line x1={48} y1={190} x2={492} y2={190} className="pro-chart-axis" />
          <line x1={48} y1={py(1 + width)} x2={492} y2={py(1 + width)} stroke="#16a34a" strokeDasharray="5 4" />
          <line x1={48} y1={py(1 - width)} x2={492} y2={py(1 - width)} stroke="#dc2626" strokeDasharray="5 4" />
          <line x1={48} y1={py(1)} x2={492} y2={py(1)} stroke="#cbd5e1" strokeDasharray="2 3" />
          <line x1={px(horizon)} y1={26} x2={px(horizon)} y2={190} stroke="#7c5cff" strokeWidth={1.5} />
          <text x={px(horizon) + 5} y={34} className="pro-chart-tick">垂直屏障 H={horizon}</text>
          <text x={56} y={py(1 + width) - 5} className="pro-chart-tick" fill="#16a34a">
            上屏障 +{(width * 100).toFixed(1)}% → 标签 +1
          </text>
          <text x={56} y={py(1 - width) + 12} className="pro-chart-tick" fill="#dc2626">
            下屏障 −{(width * 100).toFixed(1)}% → 标签 −1
          </text>
          <path
            d={path.slice(0, 41).map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i)} ${py(v)}`).join(' ')}
            fill="none"
            stroke="#2f6bff"
            strokeWidth={2}
          />
          {hitDay > 0 && (
            <circle cx={px(hitDay)} cy={py(path[hitDay])} r={5.5} fill={hit === 'upper' ? '#16a34a' : '#dc2626'} />
          )}
          <text x={56} y={24} className="pro-chart-label">归一化价格路径</text>
        </svg>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>首个触发</span>
          <b style={{ fontSize: 12.5 }}>
            {hit === 'upper' ? '上屏障' : hit === 'lower' ? '下屏障' : '垂直屏障（超时）'}
          </b>
        </div>
        <div className="pro-kpi">
          <span>标签</span>
          <b style={{ color: label > 0 ? C.green : label < 0 ? C.red : C.orange }}>
            {label > 0 ? '+1' : label < 0 ? '−1' : '0'}
          </b>
        </div>
        <div className="pro-kpi">
          <span>持有天数</span>
          <b>{holdDays} 日</b>
        </div>
        <div className="pro-kpi">
          <span>区间收益</span>
          <b style={{ color: ret >= 0 ? C.green : C.red }}>{pct(ret, 2)}</b>
        </div>
      </div>

      <div className="pro-verdict warn">
        {label === 0 ? (
          <>
            价格在 {horizon} 日内没有触碰任何水平屏障，按垂直屏障以时间止损，标签记为
            <b> 0</b>。这类样本常被简单二分类丢弃，但它恰恰携带「没有机会」的信息，
            在元标签模型里应保留为独立类别或作为样本权重的一部分。
          </>
        ) : (
          <>
            第 <b>{holdDays}</b> 日先触碰{hit === 'upper' ? '上' : '下'}屏障，标签为
            <b> {label > 0 ? '+1' : '−1'}</b>，收益 {pct(ret, 2)}。三重屏障同时定义了
            「方向」「止盈止损」与「时间上限」，比固定 20 日收益更贴近真实交易约束。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>关键细节：</b>重叠样本。若每天开一个新仓位，20 日持有期内会产生 20 个高度相关的
        标签，训练集的有效样本量远小于行数。López de Prado 用<b>样本唯一性权重</b>
        （average uniqueness）修正，再配合 Purged CV，才能避免「看起来样本很多、其实只有几段独立行情」。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   10. Purged & Embargoed 交叉验证
   ═══════════════════════════════════════════════════════════ */

const PCV_FOLDS = [0, 1, 2, 3, 4].map((i) => ({ s: i * 20, e: i * 20 + 20 }));
const PCV_H = 10;
const PCV_EMBARGO = 5;

export function PurgedCVTimelineDemo() {
  const [purge, setPurge] = useState(true);
  const [embargo, setEmbargo] = useState(true);

  const px = (d: number) => 66 + (d / 100) * 394;
  const trainSize = 80 - (purge ? PCV_H : 0) - (embargo ? PCV_EMBARGO : 0);
  const leak = purge ? 0 : PCV_H;
  const removed = (purge ? PCV_H : 0) + (embargo ? PCV_EMBARGO : 0);

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 时序验证</span>
        <span className="pro-title">普通 K 折会把「未来」混进训练集：Purge 切掉重叠标签，Embargo 隔离余波</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${purge ? 'on' : ''}`} onClick={() => setPurge(!purge)}>
          Purge：清除标签重叠样本
        </button>
        <button type="button" className={`pro-switch ${embargo ? 'on' : ''}`} onClick={() => setEmbargo(!embargo)}>
          Embargo：测试集后隔离 5 日
        </button>
      </div>

      <svg viewBox="0 0 520 220" className="pro-chart-svg" role="img" aria-label="Purged 交叉验证时间轴">
        <text x={18} y={30} className="pro-chart-tick">Fold 1</text>
        {PCV_FOLDS.map((f, i) => {
          const y = 20 + i * 36;
          const trainEnd = purge ? Math.max(0, f.s - PCV_H) : f.s;
          const afterStart = embargo ? Math.min(100, f.e + PCV_EMBARGO) : f.e;
          return (
            <g key={f.s}>
              <text x={18} y={y + 15} className="pro-chart-tick">Fold {i + 1}</text>
              <rect x={px(0)} y={y} width={px(trainEnd) - px(0)} height={17} rx={3} fill="#bcd0fa" />
              <rect x={px(f.s)} y={y} width={px(f.e) - px(f.s)} height={17} rx={3} fill="#f5b45a" />
              <rect x={px(afterStart)} y={y} width={px(100) - px(afterStart)} height={17} rx={3} fill="#bcd0fa" />
              {purge && (
                <rect x={px(f.s - PCV_H)} y={y} width={px(f.s) - px(f.s - PCV_H)} height={17} rx={3} fill="#fca5a5" opacity={0.85} />
              )}
              {embargo && (
                <rect x={px(f.e)} y={y} width={px(f.e + PCV_EMBARGO) - px(f.e)} height={17} rx={3} fill="#c4b5fd" opacity={0.9} />
              )}
              {!purge && (
                <line x1={px(f.s - PCV_H)} y1={y + 22} x2={px(f.s)} y2={y + 22} stroke="#dc2626" strokeWidth={3} />
              )}
            </g>
          );
        })}
        <line x1={px(0)} y1={202} x2={px(100)} y2={202} className="pro-chart-axis" />
        {[0, 20, 40, 60, 80, 100].map((d) => (
          <text key={d} x={px(d)} y={216} textAnchor="middle" className="pro-chart-tick">{d}</text>
        ))}
      </svg>

      <div className="q-legend">
        <span><i style={{ background: '#bcd0fa' }} />训练集</span>
        <span><i style={{ background: '#f5b45a' }} />测试集</span>
        <span><i style={{ background: '#fca5a5' }} />Purge 区（标签重叠）</span>
        <span><i style={{ background: '#c4b5fd' }} />Embargo 区（余波隔离）</span>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>每折训练样本</span>
          <b>{trainSize} 段</b>
        </div>
        <div className="pro-kpi">
          <span>被清除样本</span>
          <b style={{ color: removed > 0 ? C.orange : C.green }}>{removed} 段</b>
        </div>
        <div className="pro-kpi">
          <span>泄漏样本</span>
          <b style={{ color: leak > 0 ? C.red : C.green }}>{leak} 段 / 折</b>
        </div>
        <div className="pro-kpi">
          <span>泄漏占比</span>
          <b style={{ color: leak > 0 ? C.red : C.green }}>
            {leak > 0 ? pct(leak / 80, 1) : '0.0%'}
          </b>
        </div>
      </div>

      <div className={`pro-verdict ${leak > 0 ? 'bad' : 'good'}`}>
        {leak > 0 ? (
          <>
            测试集 <code>[{PCV_FOLDS[1].s}, {PCV_FOLDS[1].e})</code> 前 10 个训练样本的标签
            窗口延伸进了测试集，模型在训练时已经「看过」测试期的价格。金融时序里这不是
            小概率事件，而是每一折都会发生；必须 <b>Purge</b>。
          </>
        ) : (
          <>
            Purge 删除标签窗口与测试集重叠的训练样本，Embargo 再隔离测试集之后的 5 日，
            防止特征自相关把信息「渗」回来。代价是每折少 15 段训练数据，换来的是
            可信的样本外指标。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>为什么普通 K 折必错：</b>随机打乱后，测试集的「未来」样本会出现在训练集里；
        标签若依赖未来 10 日收益，训练集就包含测试期的答案。时间序列只能做
        <b>前向滚动</b>或 <b>Purged K-Fold</b>，且标准化、特征选择、超参搜索都必须放进
        每一折内部完成。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   11. 算法执行：TWAP / VWAP / POV
   ═══════════════════════════════════════════════════════════ */

const EX_VOL = [0.18, 0.12, 0.08, 0.06, 0.05, 0.05, 0.06, 0.08, 0.12, 0.2];
const EX_SLOTS = ['09:30', '10:00', '10:30', '11:00', '11:30', '13:30', '14:00', '14:30', '14:50', '15:00'];

type AlgoKind = 'twap' | 'vwap' | 'pov';

interface AlgoEval {
  alloc: number[];
  parts: number[];
  completion: number;
  impact: number;
  timing: number;
  total: number;
}

function evalAlgo(kind: AlgoKind, sizePct: number): AlgoEval {
  const s = sizePct / 100;
  let alloc: number[];
  let completion = 1;

  if (kind === 'twap') {
    alloc = EX_VOL.map(() => 1 / 10);
  } else if (kind === 'vwap') {
    alloc = [...EX_VOL];
  } else {
    let remaining = s;
    alloc = [];
    for (const v of EX_VOL) {
      const q = Math.min(v * 0.08, remaining);
      alloc.push(q / s);
      remaining -= q;
    }
    completion = 1 - remaining / s;
  }

  const parts = alloc.map((a, i) => (s * a) / EX_VOL[i]);
  const avg = parts.reduce((a, b) => a + b, 0) / parts.length;
  const std = Math.sqrt(parts.reduce((a, b) => a + (b - avg) ** 2, 0) / parts.length);
  const impact = 2.5 + 28 * Math.sqrt(avg);
  let timing: number;
  if (kind === 'twap') timing = 0.8 + 80 * std;
  else if (kind === 'vwap') timing = 1.4 + 0.4 * Math.max(0, sizePct - 10);
  else timing = 2.2 + 40 * (1 - completion);

  return { alloc, parts, completion, impact, timing, total: impact + timing + 2.4 };
}

export function ExecutionAlgoDemo() {
  const [algo, setAlgo] = useState<AlgoKind>('vwap');
  const [size, setSize] = useState(10);

  const all = useMemo(
    () => ({ twap: evalAlgo('twap', size), vwap: evalAlgo('vwap', size), pov: evalAlgo('pov', size) }),
    [size],
  );
  const cur = all[algo];
  const best = (['twap', 'vwap', 'pov'] as AlgoKind[]).reduce((a, b) => (all[b].total < all[a].total ? b : a));
  const maxVol = Math.max(...EX_VOL);
  const maxPart = Math.max(...all.twap.parts, ...all.vwap.parts, 0.1);

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 交易执行</span>
        <span className="pro-title">同一个大单，三种拆法：TWAP 均匀、VWAP 跟随量能、POV 控制参与率但可能做不完</span>
      </div>

      <div className="pro-tabs">
        <button type="button" className={`pro-tab ${algo === 'twap' ? 'active' : ''}`} onClick={() => setAlgo('twap')}>TWAP 等时</button>
        <button type="button" className={`pro-tab ${algo === 'vwap' ? 'active' : ''}`} onClick={() => setAlgo('vwap')}>VWAP 跟量</button>
        <button type="button" className={`pro-tab ${algo === 'pov' ? 'active' : ''}`} onClick={() => setAlgo('pov')}>POV 8% 参与率</button>
      </div>

      <div className="pro-range" style={{ marginBottom: 10 }}>
        <label>订单规模：<b>{size}% ADV</b>（占全天成交量）</label>
        <input type="range" min={5} max={20} step={1} value={size} onChange={(e) => setSize(Number(e.target.value))} />
      </div>

      <div className="pro-chart">
        <svg viewBox="0 0 520 210" className="pro-chart-svg" role="img" aria-label="成交量曲线与执行参与率">
          {EX_VOL.map((v, i) => {
            const h = (v / maxVol) * 150;
            return (
              <rect key={`v${i}`} x={52 + i * 45} y={178 - h} width={34} height={h} rx={3} fill="#e8edf7" />
            );
          })}
          {cur.parts.map((p, i) => {
            const h = (p / maxPart) * 150;
            return (
              <rect
                key={`p${i}`}
                x={56 + i * 45}
                y={178 - h}
                width={26}
                height={Math.max(1, h)}
                rx={3}
                fill="#2f6bff"
                opacity={0.82}
              />
            );
          })}
          {EX_SLOTS.map((t, i) =>
            i % 2 === 0 ? (
              <text key={t} x={69 + i * 45} y={194} textAnchor="middle" className="pro-chart-tick">{t}</text>
            ) : null,
          )}
          <line x1={48} y1={178} x2={500} y2={178} className="pro-chart-axis" />
          <text x={56} y={22} className="pro-chart-label">灰：成交量占比 · 蓝：本算法参与率</text>
        </svg>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>完成度</span>
          <b style={{ color: cur.completion < 1 ? C.orange : C.green }}>{pct(cur.completion, 0)}</b>
        </div>
        <div className="pro-kpi">
          <span>平均参与率</span>
          <b>{pct(cur.parts.reduce((a, b) => a + b, 0) / cur.parts.length, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>冲击成本</span>
          <b>{cur.impact.toFixed(1)} bp</b>
        </div>
        <div className="pro-kpi">
          <span>时机风险</span>
          <b>{cur.timing.toFixed(1)} bp</b>
        </div>
        <div className="pro-kpi">
          <span>合计</span>
          <b style={{ color: cur.total <= all[best].total + 0.1 ? C.green : C.red }}>{cur.total.toFixed(1)} bp</b>
        </div>
      </div>

      <table className="q-table" style={{ marginTop: 10 }}>
        <thead>
          <tr><th>算法</th><th>完成度</th><th>冲击</th><th>时机</th><th>合计</th></tr>
        </thead>
        <tbody>
          {(['twap', 'vwap', 'pov'] as AlgoKind[]).map((k) => (
            <tr key={k} className={algo === k ? 'hl' : ''}>
              <td>{k.toUpperCase()}</td>
              <td>{pct(all[k].completion, 0)}</td>
              <td>{all[k].impact.toFixed(1)} bp</td>
              <td>{all[k].timing.toFixed(1)} bp</td>
              <td><b>{all[k].total.toFixed(1)} bp</b></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className={`pro-verdict ${cur.completion < 1 ? 'warn' : 'good'}`}>
        {algo === 'pov' && cur.completion < 1 ? (
          <>
            订单 {size}% ADV，但 POV 只允许每档吃 8% 的量，全天最多完成 <b>{pct(cur.completion, 0)}</b>，
            剩余 {pct(1 - cur.completion, 0)} 只能留到次日。冲击看似最低，隔夜跳空风险却把
            时机成本推到 <b>{cur.timing.toFixed(1)} bp</b>——这就是「完成度」与「成本」的取舍。
          </>
        ) : (
          <>
            {algo === 'vwap'
              ? 'VWAP 把参与率摊平在成交量曲线上，跟踪基准误差最小，适合以 VWAP 考核的机构订单。'
              : 'TWAP 按时间均匀切片，实现简单；但在开盘、收盘低量时段参与率飙升，反而推高冲击。'}
            当前规模下总成本约 <b>{cur.total.toFixed(1)} bp</b>，三种算法里
            <b> {best.toUpperCase()}</b> 最低（{all[best].total.toFixed(1)} bp）。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>Almgren-Chriss 直觉：</b>拆得越慢，冲击越小，但价格漂移风险越大；拆得越快则相反。
        最优轨迹是「冲击成本 + 时机风险」的极小值。实盘还要叠加<b>盘口深度、涨跌停、T+1</b>
        与对手方撤单行为，回测里的固定滑点远远不够。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   12. 订单生命周期状态机
   ═══════════════════════════════════════════════════════════ */

type OState = 'PENDING_NEW' | 'NEW' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELED' | 'REJECTED' | 'DRAFT';

interface OLog {
  t: string;
  msg: string;
  tone: '' | 'ok' | 'warn' | 'bad' | 'dim';
}

const O_STATES: { key: OState; code: string; label: string; desc: string }[] = [
  { key: 'PENDING_NEW', code: 'PENDING_NEW', label: '待报', desc: '已发送，等待交易所回执' },
  { key: 'NEW', code: 'NEW', label: '已报', desc: '交易所接受，挂在订单簿' },
  { key: 'PARTIALLY_FILLED', code: 'PARTIALLY_FILLED', label: '部分成交', desc: '剩余数量继续排队' },
  { key: 'FILLED', code: 'FILLED', label: '全部成交', desc: '终态，不可再变更' },
  { key: 'CANCELED', code: 'CANCELED', label: '已撤单', desc: '终态，剩余数量释放' },
  { key: 'REJECTED', code: 'REJECTED', label: '废单', desc: '终态，参数或风控拒绝' },
];

export function OrderStateMachineDemo() {
  const [state, setState] = useState<OState>('DRAFT');
  const [filled, setFilled] = useState(0);
  const [idem, setIdem] = useState(true);
  const [log, setLog] = useState<OLog[]>([
    { t: '09:29:58', msg: 'OMS 就绪 · 策略等待下单', tone: 'dim' },
  ]);

  const push = (msg: string, tone: OLog['tone'] = '') => {
    setLog((prev) => {
      const t = `09:30:${String(prev.length).padStart(2, '0')}`;
      return [...prev, { t, msg, tone }];
    });
  };

  const submit = () => {
    if (state !== 'DRAFT') return;
    setState('PENDING_NEW');
    push('SEND BUY 20,000 @ 10.03 · COID=Q-20250612-0007', 'ok');
  };
  const ack = () => {
    if (state !== 'PENDING_NEW') return;
    setState('NEW');
    push('ACK 交易所已接受 · orderId=884201', 'ok');
  };
  const partial = () => {
    if (state !== 'NEW' && state !== 'PARTIALLY_FILLED') return;
    setFilled((f) => Math.min(20000, f + 8000));
    setState('PARTIALLY_FILLED');
    push('FILL 8,000 @ 10.02 · 剩余 12,000', 'ok');
  };
  const fill = () => {
    if (state !== 'NEW' && state !== 'PARTIALLY_FILLED') return;
    setFilled(20000);
    setState('FILLED');
    push('FILL 全部成交 · 均价 10.026', 'ok');
  };
  const cancel = () => {
    if (state !== 'NEW' && state !== 'PARTIALLY_FILLED') return;
    setState('CANCELED');
    push('CANCEL 剩余数量已撤单', 'warn');
  };
  const reject = () => {
    if (state !== 'PENDING_NEW') return;
    setState('REJECTED');
    push('REJECT 价格超出涨跌停限制', 'bad');
  };
  const duplicate = () => {
    if (state === 'DRAFT') return;
    if (idem) push('重复 COID 被 OMS 拒绝 · 幂等保护生效', 'warn');
    else push('重复 COID 生成第二笔订单 · 敞口翻倍！', 'bad');
  };

  const terminal = state === 'FILLED' || state === 'CANCELED' || state === 'REJECTED';
  const avg = filled === 0 ? 0 : filled <= 8000 ? 10.02 : 10.026;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 实盘 OMS</span>
        <span className="pro-title">订单不是「发了就成交」：六个状态、两种终态，任何一次重发都可能变成两倍仓位</span>
      </div>

      <div className="pro-switches">
        <button type="button" className={`pro-switch ${idem ? 'on' : ''}`} onClick={() => setIdem(!idem)}>
          {idem ? '幂等保护 ON（ClientOrderId 去重）' : '幂等保护 OFF（裸奔）'}
        </button>
      </div>

      <div className="q-state-grid">
        {O_STATES.map((s) => (
          <div
            key={s.key}
            className={`q-state ${state === s.key ? 'on' : ''} ${
              state === s.key && (s.key === 'CANCELED' || s.key === 'REJECTED') ? 'dead' : ''
            } ${state === s.key && s.key === 'FILLED' ? 'terminal' : ''} ${
              s.key === 'PENDING_NEW' ? 'pending' : ''
            }`}
          >
            <code>{s.code}</code>
            <b>{s.label}</b>
            <span>{s.desc}</span>
          </div>
        ))}
      </div>

      <div className="pro-switches" style={{ marginBottom: 0 }}>
        <button type="button" className="pro-btn" onClick={submit}>发送订单</button>
        <button type="button" className="pro-btn" onClick={ack}>交易所 ACK</button>
        <button type="button" className="pro-btn" onClick={partial}>部分成交</button>
        <button type="button" className="pro-btn" onClick={fill}>全部成交</button>
        <button type="button" className="pro-btn" onClick={cancel}>撤单</button>
        <button type="button" className="pro-btn" onClick={reject}>拒单</button>
        <button type="button" className="pro-btn" onClick={duplicate}>重复发送</button>
      </div>

      <div className="q-log">
        {log.map((l, i) => (
          <div key={i} className={l.tone}>
            <span className="dim">[{l.t}] </span>
            {l.msg}
          </div>
        ))}
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>当前状态</span>
          <b style={{ fontSize: 12 }}>{state === 'DRAFT' ? '未发送' : state}</b>
        </div>
        <div className="pro-kpi">
          <span>已成交 / 总量</span>
          <b>{fmt(filled)} / 20,000</b>
        </div>
        <div className="pro-kpi">
          <span>剩余</span>
          <b>{fmt(Math.max(0, 20000 - filled))}</b>
        </div>
        <div className="pro-kpi">
          <span>成交均价</span>
          <b>{avg > 0 ? avg.toFixed(3) : '—'}</b>
        </div>
      </div>

      <div className={`pro-verdict ${idem ? 'good' : 'bad'}`}>
        {idem ? (
          <>
            OMS 用 <b>ClientOrderId</b> 做幂等键：网络超时后策略重发同一个 COID，系统识别为同一笔
            订单，直接返回原状态，不会重复占用资金或放大仓位。这是实盘系统最重要的一行防御。
          </>
        ) : (
          <>
            没有幂等保护时，一次网络抖动 + 策略重试就会在交易所留下两笔真实订单。状态机本身
            无法阻止重复提交，必须在<b>入口层</b>用 COID 去重，并把「已发送」落盘后再发网络请求。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>状态机要点：</b><code>FILLED / CANCELED / REJECTED</code> 是终态，任何后续事件都必须
        丢弃或走人工对账；<code>PARTIALLY_FILLED</code> 的剩余数量可以继续成交也可以撤单。
        实盘还要处理<b>撤单被拒</b>（已成交）、<b>成交回报乱序</b>与<b>断线重连后的状态同步</b>。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   13. 三表联动
   ═══════════════════════════════════════════════════════════ */

export function ThreeStatementDemo() {
  const [revenue, setRevenue] = useState(1200);
  const [margin, setMargin] = useState(0.55);
  const [dividend, setDividend] = useState(30);

  const cogs = revenue * (1 - margin);
  const gross = revenue - cogs;
  const opex = revenue * 0.2;
  const da = revenue * 0.05;
  const interest = 15;
  const ebt = gross - opex - da - interest;
  const tax = Math.max(0, ebt * 0.15);
  const ni = ebt - tax;
  const nwcChg = revenue * 0.02;
  const cfo = ni + da - nwcChg;
  const capex = revenue * 0.06;
  const cfi = -capex;
  const cff = -dividend;
  const dCash = cfo + cfi + cff;
  const cash = 100 + dCash;
  const nwcEnd = 200 + nwcChg;
  const fixedEnd = 800 + capex - da;
  const assets = cash + nwcEnd + fixedEnd;
  const equity = 800 + ni - dividend;
  const liab = 300 + equity;
  const diff = assets - liab;
  const fcf = cfo - capex;

  const row = (label: string, value: number, total = false, neg = false) => (
    <div className={`q-stmt-line ${total ? 'total' : ''} ${neg ? 'neg' : ''}`} key={label}>
      <span>{label}</span>
      <b>{fmt(Math.round(value * 10) / 10, 1)}</b>
    </div>
  );

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 财务报表</span>
        <span className="pro-title">三表不是三张孤岛：净利润进现金流量表，现金再回到资产负债表</span>
      </div>

      <div className="q-sliders" style={{ marginTop: 0, marginBottom: 12 }}>
        <div className="q-slider">
          <div className="q-slider-head"><span>营业收入</span><b>¥{fmt(revenue)}</b></div>
          <input type="range" min={800} max={1500} step={10} value={revenue} onChange={(e) => setRevenue(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>毛利率</span><b>{pct(margin, 0)}</b></div>
          <input type="range" min={0.45} max={0.75} step={0.01} value={margin} onChange={(e) => setMargin(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>现金分红</span><b>¥{dividend}</b></div>
          <input type="range" min={0} max={100} step={5} value={dividend} onChange={(e) => setDividend(Number(e.target.value))} />
        </div>
      </div>

      <div className="q-stmt-grid">
        <div className="q-stmt">
          <h4>利润表 <span>单位：百万元</span></h4>
          {row('营业收入', revenue)}
          {row('营业成本', -cogs, false, true)}
          {row('毛利润', gross, true)}
          {row('销售 / 管理费用', -opex, false, true)}
          {row('折旧摊销', -da, false, true)}
          {row('利息费用', -interest, false, true)}
          {row('税前利润', ebt, true)}
          {row('所得税 15%', -tax, false, true)}
          {row('净利润', ni, true)}
        </div>

        <div className="q-stmt">
          <h4>现金流量表 <span>间接法</span></h4>
          {row('净利润', ni)}
          {row('+ 折旧摊销', da)}
          {row('营运资本增加（占用）', -nwcChg, false, true)}
          {row('经营现金流 CFO', cfo, true)}
          {row('资本开支 CAPEX', -capex, false, true)}
          {row('投资现金流 CFI', cfi, true)}
          {row('现金分红', -dividend, false, true)}
          {row('筹资现金流 CFF', cff, true)}
          {row('现金净变动', dCash, true)}
        </div>

        <div className="q-stmt">
          <h4>资产负债表 <span>期末</span></h4>
          {row('货币资金', cash)}
          {row('营运资本', nwcEnd)}
          {row('固定资产净额', fixedEnd)}
          {row('总资产', assets, true)}
          {row('有息负债', 300)}
          {row('股东权益', equity)}
          {row('负债 + 权益', liab, true)}
        </div>
      </div>

      <div className={`q-balance ${Math.abs(diff) < 0.01 ? '' : 'bad'}`}>
        {Math.abs(diff) < 0.01 ? '✓ 三表勾稽通过' : '✗ 三表不平'}：资产 {fmt(Math.round(assets * 10) / 10, 1)} = 负债 + 权益{' '}
        {fmt(Math.round(liab * 10) / 10, 1)}，差额 <b>¥{diff.toFixed(2)}</b>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>净利润</span>
          <b>{fmt(Math.round(ni * 10) / 10, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>经营现金流</span>
          <b>{fmt(Math.round(cfo * 10) / 10, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>自由现金流</span>
          <b>{fmt(Math.round(fcf * 10) / 10, 1)}</b>
        </div>
        <div className="pro-kpi">
          <span>资产负债率</span>
          <b>{pct(300 / assets, 1)}</b>
        </div>
      </div>

      <div className="pro-verdict good">
        提高毛利率会同时推高净利润、经营现金流与期末权益；分红则减少现金与权益，两边同减，
        所以表仍然平。真正需要警惕的是 <b>净利润高但 CFO 低</b>：应收账款或存货膨胀会把利润
        「锁」在营运资本里，这类公司最容易出现「盈利却缺钱」。
      </div>

      <div className="pro-note">
        <b>联动关系：</b>利润表净利润 → 现金流量表起点；CFO + CFI + CFF = 现金净变动 →
        资产负债表货币资金；净利润 − 分红 → 留存收益 → 股东权益。任何一张表单独看都可能
        被骗，三表交叉才能识别收入质量与偿债能力。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   14. 杜邦分解
   ═══════════════════════════════════════════════════════════ */

const DP_PRESETS = [
  { name: '贵州茅台型', margin: 0.5, turnover: 0.45, leverage: 1.25 },
  { name: '沃尔玛型', margin: 0.026, turnover: 2.45, leverage: 1.85 },
  { name: '银行型', margin: 0.32, turnover: 0.05, leverage: 11.5 },
  { name: '制造业中位', margin: 0.08, turnover: 0.85, leverage: 1.9 },
];

export function DupontDemo() {
  const [margin, setMargin] = useState(0.12);
  const [turnover, setTurnover] = useState(0.8);
  const [leverage, setLeverage] = useState(1.8);

  const roe = margin * turnover * leverage * 100;
  const median = 12;
  const marginDelta = 0.01 * turnover * leverage * 100;

  const apply = (p: (typeof DP_PRESETS)[number]) => {
    setMargin(p.margin);
    setTurnover(p.turnover);
    setLeverage(p.leverage);
  };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 财务分析</span>
        <span className="pro-title">ROE 三种活法：高毛利、高周转、高杠杆——同一个数字，风险完全不同</span>
      </div>

      <div className="q-presets">
        {DP_PRESETS.map((p) => (
          <button type="button" key={p.name} className="pro-btn" onClick={() => apply(p)}>
            {p.name}
          </button>
        ))}
      </div>

      <div className="q-tree">
        <div className="q-tree-node">
          <em>净利率</em>
          <b>{pct(margin, 1)}</b>
          <span>净利润 / 营业收入</span>
        </div>
        <div className="q-tree-op">×</div>
        <div className="q-tree-node">
          <em>总资产周转率</em>
          <b>{turnover.toFixed(2)}</b>
          <span>营业收入 / 总资产</span>
        </div>
        <div className="q-tree-op">×</div>
        <div className="q-tree-node">
          <em>权益乘数</em>
          <b>{leverage.toFixed(2)}</b>
          <span>总资产 / 股东权益</span>
        </div>
      </div>

      <div className="q-balance" style={{ background: roe >= median ? '#f0fdf4' : '#fffbeb', borderColor: roe >= median ? '#bbf7d0' : '#fde68a', color: roe >= median ? '#166534' : '#92400e' }}>
        ROE = {pct(margin, 1)} × {turnover.toFixed(2)} × {leverage.toFixed(2)} = <b>{roe.toFixed(1)}%</b>
        <span style={{ marginLeft: 'auto' }}>
          {roe >= median ? `高于行业中位 ${median}%` : `低于行业中位 ${median}%`}
        </span>
      </div>

      <div className="q-sliders">
        <div className="q-slider">
          <div className="q-slider-head"><span>净利率</span><b>{pct(margin, 1)}</b></div>
          <input type="range" min={0.02} max={0.55} step={0.005} value={margin} onChange={(e) => setMargin(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>总资产周转率</span><b>{turnover.toFixed(2)}</b></div>
          <input type="range" min={0.04} max={2.5} step={0.01} value={turnover} onChange={(e) => setTurnover(Number(e.target.value))} />
        </div>
        <div className="q-slider">
          <div className="q-slider-head"><span>权益乘数</span><b>{leverage.toFixed(2)}</b></div>
          <input type="range" min={1.2} max={12} step={0.1} value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} />
        </div>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi">
          <span>ROE</span>
          <b style={{ color: roe >= 20 ? C.green : roe >= median ? C.primary : C.orange }}>{roe.toFixed(1)}%</b>
        </div>
        <div className="pro-kpi">
          <span>较行业中位</span>
          <b style={{ color: roe >= median ? C.green : C.red }}>
            {roe >= median ? '+' : ''}{(roe - median).toFixed(1)} pp
          </b>
        </div>
        <div className="pro-kpi">
          <span>净利率 +1pp</span>
          <b>+{marginDelta.toFixed(2)} pp</b>
        </div>
        <div className="pro-kpi">
          <span>财务杠杆</span>
          <b>{leverage > 4 ? '高' : leverage > 2 ? '中' : '低'}</b>
        </div>
      </div>

      <div className={`pro-verdict ${leverage > 4 ? 'warn' : 'good'}`}>
        {leverage > 4 ? (
          <>
            高杠杆把 ROE 放大到 <b>{roe.toFixed(1)}%</b>，但权益乘数 {leverage.toFixed(1)} 意味着
            总资产里只有 {pct(1 / leverage, 0)} 是股东的钱。利率上行、资产减值或再融资收紧时，
            杠杆会反向放大亏损——银行与地产的高 ROE 必须配合资本充足率与久期一起看。
          </>
        ) : (
          <>
            当前 ROE <b>{roe.toFixed(1)}%</b>，主要由
            {margin >= 0.25 ? '高净利率' : turnover >= 1.5 ? '高周转' : '杠杆'}驱动。
            杜邦分解的价值在于：同样是 15% 的 ROE，靠品牌溢价、靠供应链效率、还是靠借钱，
            对应的可持续性与估值中枢完全不同。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>进阶：</b>五步杜邦把净利率再拆成「税负 × 利息负担 × 营业利润率」，
        可以看到 ROE 是被税收优惠、低息负债还是主营效率撑起来的。分析银行时还要把
        「权益乘数」换成「风险加权资产 / 权益」，否则杠杆会被严重低估。
      </div>
    </figure>
  );
}


