/**
 * 因果推断实战图示：DAG 后门路径 / 双重差分
 */

import { useState } from 'react';
import { C } from './theme';
import './pro.css';

/* ═══════════════════════════════════════════════════════════
   1. DAG 与后门路径
   ═══════════════════════════════════════════════════════════ */

type ControlKey = 'Z' | 'M' | 'C';

const DAG_NODES = [
  { id: 'Z', x: 250, y: 22, label: 'Z', sub: '混杂（活跃度）', color: C.orange },
  { id: 'T', x: 90, y: 112, label: 'T', sub: '处理（发券）', color: C.primary },
  { id: 'M', x: 250, y: 112, label: 'M', sub: '中介（加购）', color: C.purple },
  { id: 'Y', x: 410, y: 112, label: 'Y', sub: '结果（GMV）', color: C.green },
  { id: 'C', x: 250, y: 202, label: 'C', sub: '碰撞体（投诉）', color: C.red },
];

const DAG_EDGES = [
  { from: 'Z', to: 'T', kind: 'confound' },
  { from: 'Z', to: 'Y', kind: 'confound' },
  { from: 'T', to: 'Y', kind: 'causal' },
  { from: 'T', to: 'M', kind: 'mediated' },
  { from: 'M', to: 'Y', kind: 'mediated' },
  { from: 'T', to: 'C', kind: 'collider' },
  { from: 'Y', to: 'C', kind: 'collider' },
] as const;

const nodePos = (id: string) => DAG_NODES.find((n) => n.id === id)!;

export function DagBackdoorDemo() {
  const [ctrl, setCtrl] = useState<Record<ControlKey, boolean>>({ Z: false, M: false, C: false });

  const confoundingOpen = !ctrl.Z;
  const mediatorControlled = ctrl.M;
  const colliderControlled = ctrl.C;

  let verdict: { tone: 'good' | 'bad' | 'warn'; title: string; body: string };
  if (colliderControlled) {
    verdict = {
      tone: 'bad',
      title: '有偏：你控制了碰撞体',
      body: '碰撞体 C 同时被 T 与 Y 影响。控制 C 会打开 T → C ← Y 这条非因果路径，制造出虚假关联。这是「控制变量越多越好」的经典反例。',
    };
  } else if (confoundingOpen) {
    verdict = {
      tone: 'bad',
      title: '有偏：Z 是混杂，尚未控制',
      body: 'Z 同时影响 T 与 Y。不控制 Z，T 与 Y 的关联里混着「活跃用户本来就买得多」的部分，不能解释为发券的因果效应。',
    };
  } else if (mediatorControlled) {
    verdict = {
      tone: 'warn',
      title: '只能估计直接效应：M 是中介',
      body: '控制 M 会挡住 T → M → Y 这条真实的作用路径。若你想问「发券总共带来多少增量」，不该控制中介；若只问「不经过加购的直接效应」，才可以控制。',
    };
  } else {
    verdict = {
      tone: 'good',
      title: '可识别总效应：调整集 = { Z }',
      body: '控制 Z 后，T 与 Y 之间只剩因果路径，后门被关闭。这就是「按活跃度分层后再比较」能还原真实效应的原因。',
    };
  }

  const edgeColor = (kind: string, from: string, to: string) => {
    if (kind === 'confound') return confoundingOpen ? C.red : C.slate;
    if (kind === 'causal') return C.green;
    if (kind === 'mediated') return mediatorControlled ? C.orange : C.green;
    if (kind === 'collider') return colliderControlled ? C.red : '#cbd5e1';
    return C.slate;
  };

  const edgeDash = (kind: string) =>
    kind === 'collider' && !colliderControlled ? '4 4' : kind === 'mediated' && mediatorControlled ? '5 4' : '0';

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 因果推断</span>
        <span className="pro-title">该控制谁、不该控制谁：点节点，看后门路径怎么开合</span>
      </div>

      <div className="pro-dag">
        <svg viewBox="0 0 520 260" className="pro-dag-svg" role="img" aria-label="因果图">
          <defs>
            <marker id="dagArrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 z" fill="context-stroke" />
            </marker>
          </defs>
          {DAG_EDGES.map((e) => {
            const a = nodePos(e.from);
            const b = nodePos(e.to);
            const color = edgeColor(e.kind, e.from, e.to);
            const dash = edgeDash(e.kind);
            return (
              <line
                key={`${e.from}-${e.to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={color}
                strokeWidth={e.kind === 'causal' ? 3 : 2.4}
                strokeDasharray={dash}
                markerEnd="url(#dagArrow)"
                className="pro-dag-edge"
              />
            );
          })}
          {DAG_NODES.map((n) => {
            const controllable = ['Z', 'M', 'C'].includes(n.id);
            const isCtrl = controllable && ctrl[n.id as ControlKey];
            return (
              <g
                key={n.id}
                className={`pro-dag-node ${isCtrl ? 'controlled' : ''} ${controllable ? 'clickable' : ''}`}
                onClick={() => controllable && setCtrl({ ...ctrl, [n.id]: !isCtrl })}
                role={controllable ? 'button' : undefined}
                tabIndex={controllable ? 0 : undefined}
                onKeyDown={(ev) => {
                  if (controllable && (ev.key === 'Enter' || ev.key === ' ')) {
                    ev.preventDefault();
                    setCtrl({ ...ctrl, [n.id]: !isCtrl });
                  }
                }}
              >
                <circle cx={n.x} cy={n.y} r={25} fill={isCtrl ? n.color : '#fff'} stroke={n.color} strokeWidth={2.4} />
                <text x={n.x} y={n.y + 5} textAnchor="middle" className="pro-dag-label" fill={isCtrl ? '#fff' : n.color}>
                  {n.label}
                </text>
                <text x={n.x} y={n.y + 42} textAnchor="middle" className="pro-dag-sub">
                  {n.sub}
                </text>
                {isCtrl && (
                  <text x={n.x} y={n.y - 34} textAnchor="middle" className="pro-dag-ctrl">
                    已控制 ✓
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="pro-dag-panel">
          <div className="pro-dag-controls">
            {(['Z', 'M', 'C'] as ControlKey[]).map((k) => (
              <button
                key={k}
                type="button"
                className={`pro-switch ${ctrl[k] ? 'on' : ''}`}
                onClick={() => setCtrl({ ...ctrl, [k]: !ctrl[k] })}
              >
                控制 {k}
              </button>
            ))}
          </div>
          <div className="pro-path-list">
            <div className={`pro-path ${confoundingOpen ? 'open' : 'closed'}`}>
              <b>{confoundingOpen ? 'OPEN' : 'CLOSED'}</b>
              T ← Z → Y <span>后门（混杂）</span>
            </div>
            <div className="pro-path causal">
              <b>CAUSAL</b>
              T → Y <span>直接因果</span>
            </div>
            <div className={`pro-path ${mediatorControlled ? 'blocked' : 'causal'}`}>
              <b>{mediatorControlled ? 'BLOCKED' : 'CAUSAL'}</b>
              T → M → Y <span>中介路径</span>
            </div>
            <div className={`pro-path ${colliderControlled ? 'open' : 'closed'}`}>
              <b>{colliderControlled ? 'OPEN' : 'CLOSED'}</b>
              T → C ← Y <span>碰撞体路径</span>
            </div>
          </div>
        </div>
      </div>

      <div className={`pro-verdict ${verdict.tone}`}>
        <b>{verdict.title}</b> {verdict.body}
      </div>

      <div className="pro-note">
        <b>判断口诀</b>：混杂要控制，中介看问题，碰撞体千万别控制。每加一个控制变量，先问「它在 T 与 Y 之间扮演什么角色」，再决定要不要放进模型。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. 双重差分 DID
   ═══════════════════════════════════════════════════════════ */

const PERIODS = [0, 1, 2, 3, 4, 5, 6, 7];

export function DidDemo() {
  const [effect, setEffect] = useState(10);
  const [parallel, setParallel] = useState(true);

  const control = PERIODS.map((p) => 100 + 4 * p);
  const counterfactual = PERIODS.map((p) => 80 + (parallel ? 4 : 6) * p);
  const treated = counterfactual.map((v, p) => v + (p >= 4 ? effect : 0));

  const pre = [0, 1, 2, 3];
  const post = [4, 5, 6, 7];
  const avg = (arr: number[], idx: number[]) => idx.reduce((a, i) => a + arr[i], 0) / idx.length;
  const did =
    avg(treated, post) - avg(treated, pre) - (avg(control, post) - avg(control, pre));
  const bias = did - effect;

  const x = (p: number) => 52 + p * 58;
  const y = (v: number) => 196 - ((v - 60) / 90) * 160;
  const line = (arr: number[]) => arr.map((v, i) => `${x(i)},${y(v)}`).join(' ');

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 因果推断</span>
        <span className="pro-title">DID：没有随机分组时，用「对照组的趋势」当反事实</span>
      </div>

      <div className="pro-did">
        <svg viewBox="0 0 520 230" className="pro-did-svg" role="img" aria-label="双重差分折线图">
          {[60, 80, 100, 120, 140].map((v) => (
            <g key={v}>
              <line x1={52} y1={y(v)} x2={500} y2={y(v)} className="pro-chart-grid" />
              <text x={44} y={y(v) + 4} textAnchor="end" className="pro-chart-tick">
                {v}
              </text>
            </g>
          ))}
          <rect x={x(3.5)} y={30} width={x(7) - x(3.5)} height={166} className="pro-did-shade" />
          <line x1={x(3.5)} y1={30} x2={x(3.5)} y2={196} className="pro-did-cut" />
          <text x={x(3.5) + 8} y={42} className="pro-did-cut-label">
            政策 / 改版上线
          </text>

          <polyline points={line(counterfactual)} className="pro-did-line counterfactual" />
          <polyline points={line(treated)} className="pro-did-line treated" />
          <polyline points={line(control)} className="pro-did-line control" />

          {PERIODS.map((p) => (
            <g key={p}>
              <circle cx={x(p)} cy={y(treated[p])} r={3.2} className="pro-did-dot treated" />
              <circle cx={x(p)} cy={y(control[p])} r={3.2} className="pro-did-dot control" />
              <text x={x(p)} y={216} textAnchor="middle" className="pro-chart-label">
                T{p + 1}
              </text>
            </g>
          ))}
        </svg>

        <div className="pro-did-panel">
          <label className="pro-range">
            <span>真实处理效应：+{effect}</span>
            <input type="range" min={0} max={20} step={1} value={effect} onChange={(e) => setEffect(parseInt(e.target.value, 10))} />
          </label>
          <button type="button" className={`pro-switch ${parallel ? 'on' : ''}`} onClick={() => setParallel(!parallel)}>
            {parallel ? '平行趋势成立' : '平行趋势不成立（处理组原本增长更快）'}
          </button>
          <div className="pro-kpis compact">
            <div className="pro-kpi">
              <span>真实效应</span>
              <b>+{effect}</b>
            </div>
            <div className="pro-kpi">
              <span>DID 估计</span>
              <b style={{ color: Math.abs(bias) > 0.5 ? C.red : C.green }}>{did.toFixed(1)}</b>
            </div>
            <div className="pro-kpi">
              <span>偏差</span>
              <b style={{ color: Math.abs(bias) > 0.5 ? C.red : C.green }}>{bias >= 0 ? '+' : ''}{bias.toFixed(1)}</b>
            </div>
          </div>
          <div className="pro-did-legend">
            <span><i className="treated" />处理组</span>
            <span><i className="control" />对照组</span>
            <span><i className="counterfactual" />反事实（虚线）</span>
          </div>
        </div>
      </div>

      <div className={`pro-verdict ${Math.abs(bias) < 0.5 ? 'good' : 'bad'}`}>
        {Math.abs(bias) < 0.5 ? (
          <>
            <b>估计无偏</b>：处理组与对照组在干预前走势平行，DID 把「共同的时间趋势」差掉，剩下的 {did.toFixed(1)} 就是处理效应。
          </>
        ) : (
          <>
            <b>平行趋势不成立，DID 有偏</b>：处理组原本就增长更快，DID 会把「本来就会发生的增长」误算成政策效果，高估约 {bias.toFixed(1)}。
            所以做 DID 前必须先画干预前趋势图，并做事件研究（event study）检验。
          </>
        )}
      </div>

      <div className="pro-note">
        <b>业务里怎么用</b>：某城市先上线新功能，其他城市没上——用「城市 × 月份」面板数据做 DID。前提是上线城市与未上线城市在干预前趋势相近；如果上线城市本来就是增长最快的，结论会骗人。
      </div>
    </figure>
  );
}
