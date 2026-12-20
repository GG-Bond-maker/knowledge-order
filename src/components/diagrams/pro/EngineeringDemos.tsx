/**
 * 数据工程侧实战图示：groupby 流水线 / SQL 窗口帧 / B+ 树索引 / Excel 引用
 */

import { useMemo, useState } from 'react';
import { C, fmt } from './theme';
import './pro.css';

/* ═══════════════════════════════════════════════════════════
   1. split-apply-combine
   ═══════════════════════════════════════════════════════════ */

const ORDERS = [
  { id: 1001, city: '北京', category: '数码', amount: 299 },
  { id: 1002, city: '上海', category: '服装', amount: 168 },
  { id: 1003, city: '北京', category: '食品', amount: 88 },
  { id: 1004, city: '广州', category: '数码', amount: 499 },
  { id: 1005, city: '上海', category: '家居', amount: 320 },
  { id: 1006, city: '北京', category: '服装', amount: 210 },
  { id: 1007, city: '广州', category: '食品', amount: 66 },
  { id: 1008, city: '上海', category: '数码', amount: 899 },
];

const GROUP_COLORS: Record<string, string> = {
  北京: C.primary,
  上海: C.green,
  广州: C.orange,
};

const GROUP_STEPS = [
  {
    name: '原始表',
    code: 'df',
    desc: '8 行订单明细，每行是一笔订单。现在想看「每个城市花了多少钱」。',
  },
  {
    name: 'Split',
    code: 'grouped = df.groupby("city")',
    desc: '按 city 把行拆成 3 组：北京、上海、广州。此时还没有计算，只是分好组。',
  },
  {
    name: 'Apply',
    code: 'grouped["amount"].sum()',
    desc: '对每一组分别求和。北京的 3 行加起来、上海的 3 行加起来、广州的 2 行加起来。',
  },
  {
    name: 'Combine',
    code: '# 每个城市一行，index 是 city',
    desc: '把 3 个计算结果拼回一张表：索引是城市，值是该城市的总金额。',
  },
];

export function GroupByPipelineDemo() {
  const [step, setStep] = useState(0);
  const groups = useMemo(() => {
    const map = new Map<string, typeof ORDERS>();
    for (const o of ORDERS) {
      if (!map.has(o.city)) map.set(o.city, []);
      map.get(o.city)!.push(o);
    }
    return [...map.entries()].map(([city, rows]) => ({
      city,
      rows,
      sum: rows.reduce((a, r) => a + r.amount, 0),
      avg: rows.reduce((a, r) => a + r.amount, 0) / rows.length,
    }));
  }, []);

  const cur = GROUP_STEPS[step];

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · Pandas</span>
        <span className="pro-title">groupby 的三步：Split → Apply → Combine</span>
      </div>

      <div className="pro-stepbar">
        {GROUP_STEPS.map((s, i) => (
          <button
            key={s.name}
            type="button"
            className={`pro-step ${i === step ? 'active' : ''}`}
            onClick={() => setStep(i)}
          >
            <em>{i + 1}</em>
            {s.name}
          </button>
        ))}
      </div>

      <div className="pro-groupby">
        {step < 3 && (
          <div className="pro-table-wrap">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>order_id</th>
                  <th>city</th>
                  <th>category</th>
                  <th className="num">amount</th>
                </tr>
              </thead>
              <tbody>
                {ORDERS.map((o) => (
                  <tr
                    key={o.id}
                    className={step >= 1 ? 'grouped' : ''}
                    style={step >= 1 ? { borderLeft: `4px solid ${GROUP_COLORS[o.city]}` } : undefined}
                  >
                    <td className="mono">{o.id}</td>
                    <td>
                      <span className="pro-city-dot" style={{ background: GROUP_COLORS[o.city] }} />
                      {o.city}
                    </td>
                    <td>{o.category}</td>
                    <td className="num mono">{o.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {step === 2 && (
          <div className="pro-group-cards">
            {groups.map((g) => (
              <div key={g.city} className="pro-group-card" style={{ borderColor: GROUP_COLORS[g.city] }}>
                <b style={{ color: GROUP_COLORS[g.city] }}>{g.city}</b>
                <span>{g.rows.map((r) => r.amount).join(' + ')}</span>
                <strong>= {g.sum}</strong>
              </div>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="pro-table-wrap">
            <table className="pro-table">
              <thead>
                <tr>
                  <th>city（index）</th>
                  <th className="num">amount</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.city}>
                    <td>
                      <span className="pro-city-dot" style={{ background: GROUP_COLORS[g.city] }} />
                      {g.city}
                    </td>
                    <td className="num mono">{g.sum}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pro-inline-note">
              注意：结果的 index 变成了 city，不再是 0,1,2。要还原成普通列，用 <code>reset_index()</code>。
            </div>
          </div>
        )}
      </div>

      <div className="pro-code">
        <code>{cur.code}</code>
        <p>{cur.desc}</p>
      </div>

      <div className="pro-note">
        <b>心智模型</b>：groupby 不是「循环」，而是「把一张表按 key 切成多张子表，分别算，再拼回去」。理解这三步，<code>agg</code>、<code>transform</code>、<code>apply</code> 的区别就都通了。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. SQL 窗口帧
   ═══════════════════════════════════════════════════════════ */

const WINDOW_VALUES = [120, 135, 128, 150, 142, 160, 155, 170];

const FRAMES = [
  {
    key: 'trailing',
    label: '前 2 行 + 当前',
    sql: 'ROWS BETWEEN 2 PRECEDING AND CURRENT ROW',
    range: (i: number) => [Math.max(0, i - 2), i],
    story: '3 日移动平均：看最近 3 天的平滑趋势。',
  },
  {
    key: 'centered',
    label: '前 1 + 后 1',
    sql: 'ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING',
    range: (i: number) => [Math.max(0, i - 1), Math.min(WINDOW_VALUES.length - 1, i + 1)],
    story: '居中窗口：用前后一天一起平滑，适合离线分析。',
  },
  {
    key: 'cumulative',
    label: '累计到当前',
    sql: 'ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW',
    range: (i: number) => [0, i],
    story: '累计求和：本月至今 GMV、年初至今收入。',
  },
  {
    key: 'forward',
    label: '当前 + 后 1',
    sql: 'ROWS BETWEEN CURRENT ROW AND 1 FOLLOWING',
    range: (i: number) => [i, Math.min(WINDOW_VALUES.length - 1, i + 1)],
    story: '前向窗口：做次日对比、提前量指标。',
  },
] as const;

export function WindowFrameDemo() {
  const [row, setRow] = useState(3);
  const [frameKey, setFrameKey] = useState<(typeof FRAMES)[number]['key']>('trailing');
  const frame = FRAMES.find((f) => f.key === frameKey)!;
  const [from, to] = frame.range(row);
  const slice = WINDOW_VALUES.slice(from, to + 1);
  const sum = slice.reduce((a, b) => a + b, 0);
  const avg = sum / slice.length;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · SQL</span>
        <span className="pro-title">窗口帧：同样是 AVG() OVER，框住哪几行结果完全不同</span>
      </div>

      <div className="pro-tabs">
        {FRAMES.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`pro-tab ${f.key === frameKey ? 'active' : ''}`}
            onClick={() => setFrameKey(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="pro-window">
        <div className="pro-table-wrap">
          <table className="pro-table">
            <thead>
              <tr>
                <th>day</th>
                <th className="num">sales</th>
                <th className="num">窗口内</th>
              </tr>
            </thead>
            <tbody>
              {WINDOW_VALUES.map((v, i) => {
                const inFrame = i >= from && i <= to;
                return (
                  <tr key={i} className={i === row ? 'current' : inFrame ? 'in-frame' : 'out-frame'}>
                    <td className="mono">D{i + 1}</td>
                    <td className="num mono">{v}</td>
                    <td className="num mono">{inFrame ? v : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pro-window-panel">
          <div className="pro-window-frame">
            <span className="pro-window-bracket">[{from + 1} … {to + 1}]</span>
            <b>{slice.join(' + ')}</b>
            <div>
              <span>SUM</span>
              <strong>{sum}</strong>
            </div>
            <div>
              <span>AVG</span>
              <strong>{avg.toFixed(1)}</strong>
            </div>
          </div>
          <label className="pro-range">
            <span>当前行：D{row + 1}</span>
            <input
              type="range"
              min={0}
              max={WINDOW_VALUES.length - 1}
              step={1}
              value={row}
              onChange={(e) => setRow(parseInt(e.target.value, 10))}
            />
          </label>
          <p className="pro-window-story">{frame.story}</p>
        </div>
      </div>

      <div className="pro-code">
        <code>{`AVG(sales) OVER (ORDER BY day ${frame.sql}) AS avg_sales`}</code>
      </div>

      <div className="pro-note">
        <b>最容易错的点</b>：没有写 <code>ORDER BY</code> 时，默认窗口是整张表；写了 <code>ORDER BY</code> 但没写帧，默认是 <code>RANGE UNBOUNDED PRECEDING</code>，遇到并列值会一起进窗口。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. B+ 树索引寻址
   ═══════════════════════════════════════════════════════════ */

const IDS = [3, 7, 12, 20, 25, 30, 42, 50, 60, 77, 88, 95];
const LEAVES = [
  [3, 7, 12, 20, 25],
  [30, 42, 50],
  [60, 77, 88, 95],
];

function pathFor(q: number) {
  if (q < 30) return { child: 0, rootCmp: 1, edge: 'L' };
  if (q < 60) return { child: 1, rootCmp: 2, edge: 'M' };
  return { child: 2, rootCmp: 2, edge: 'R' };
}

export function BTreeIndexDemo() {
  const [query, setQuery] = useState<number | 'scan'>(42);
  const [step, setStep] = useState(0);
  const isScan = query === 'scan';

  const { child, rootCmp, edge } = isScan ? { child: -1, rootCmp: 0, edge: '' } : pathFor(query as number);
  const leaf = child >= 0 ? LEAVES[child] : [];
  const pos = leaf.indexOf(query as number);
  const found = pos >= 0;
  const leafCmp = found ? pos + 1 : leaf.length;
  const totalCmp = isScan ? IDS.length : rootCmp + leafCmp;
  const maxSteps = isScan ? 1 : 3;
  const curStep = Math.min(step, maxSteps);

  const desc = isScan
    ? '全表扫描：从第 1 行读到第 12 行，逐行比较。'
    : curStep === 0
      ? `从根节点开始：将 ${query} 与根节点的分隔键 30、60 比较。`
      : curStep === 1
        ? `${query} 落在${edge === 'L' ? '左' : edge === 'M' ? '中' : '右'}子树，沿指针向下。`
        : found
          ? `在叶子节点第 ${pos + 1} 个位置找到 ${query}。`
          : `扫描完该叶子节点，仍未找到 ${query}——查询结果为空。`;

  const activeRoot = !isScan && curStep >= 0;
  const activeEdge = !isScan && curStep >= 1;
  const activeLeaf = !isScan && curStep >= 2;

  const node = (x: number, y: number, keys: number[], active: boolean, label: string) => (
    <g className={`pro-bt-node ${active ? 'active' : ''}`}>
      <rect x={x} y={y} width={110} height={34} rx={8} />
      <text x={x + 55} y={y + 22} textAnchor="middle">
        {keys.join(' | ')}
      </text>
      <text x={x + 55} y={y - 6} textAnchor="middle" className="pro-bt-label">
        {label}
      </text>
    </g>
  );

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · SQL</span>
        <span className="pro-title">索引为什么快：B+ 树把 12 行扫描变成 2 次节点跳转</span>
      </div>

      <div className="pro-tabs">
        {[7, 42, 77, 99].map((q) => (
          <button
            key={q}
            type="button"
            className={`pro-tab ${query === q ? 'active' : ''}`}
            onClick={() => {
              setQuery(q);
              setStep(0);
            }}
          >
            查 id = {q}
          </button>
        ))}
        <button
          type="button"
          className={`pro-tab ${isScan ? 'active' : ''}`}
          onClick={() => {
            setQuery('scan');
            setStep(0);
          }}
        >
          全表扫描
        </button>
      </div>

      <div className="pro-btree">
        <svg viewBox="0 0 560 210" className="pro-bt-svg" role="img" aria-label="B+ 树索引结构">
          {node(225, 18, [30, 60], activeRoot, '根节点')}
          {[
            { x: 55, y: 118, label: '叶子 L', child: 0 },
            { x: 225, y: 118, label: '叶子 M', child: 1 },
            { x: 395, y: 118, label: '叶子 R', child: 2 },
          ].map((l) => (
            <g key={l.label}>
              <path
                d={`M280 52 C280 85, ${l.x + 55} 85, ${l.x + 55} 118`}
                className={`pro-bt-edge ${activeEdge && child === l.child ? 'active' : ''}`}
              />
              {node(l.x, l.y, LEAVES[l.child], activeLeaf && child === l.child, l.label)}
              {LEAVES[l.child].map((v, i) => (
                <g key={v} className={`pro-bt-row ${activeLeaf && child === l.child ? 'active' : ''} ${query === v ? 'found' : ''}`}>
                  <rect x={l.x} y={158 + i * 10} width={110} height={9} rx={2} />
                  <text x={l.x + 55} y={166 + i * 10} textAnchor="middle">
                    {v}
                  </text>
                </g>
              ))}
            </g>
          ))}
        </svg>

        <div className="pro-bt-panel">
          <div className="pro-stepbar mini">
            <button type="button" className="pro-step" disabled={curStep <= 0} onClick={() => setStep(Math.max(0, curStep - 1))}>
              ←
            </button>
            <span className="pro-step-count">
              {isScan ? '1 / 1' : `${curStep + 1} / 3`}
            </span>
            <button type="button" className="pro-step" disabled={curStep >= maxSteps} onClick={() => setStep(Math.min(maxSteps, curStep + 1))}>
              →
            </button>
          </div>
          <p className="pro-bt-desc">{desc}</p>
          <div className="pro-kpis compact">
            <div className="pro-kpi">
              <span>节点/行比较</span>
              <b style={{ color: isScan ? C.red : C.green }}>{totalCmp}</b>
            </div>
            <div className="pro-kpi">
              <span>扫描行数</span>
              <b style={{ color: isScan ? C.red : C.green }}>{isScan ? IDS.length : leafCmp}</b>
            </div>
            <div className="pro-kpi">
              <span>复杂度</span>
              <b>{isScan ? 'O(n)' : 'O(log n)'}</b>
            </div>
          </div>
        </div>
      </div>

      <div className="pro-note">
        <b>索引不是免费的</b>：每次 INSERT / UPDATE 都要维护 B+ 树；区分度低的列（如性别）建索引，优化器往往宁可不走。先用 <code>EXPLAIN</code> 看执行计划，再谈优化。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. Excel 相对 / 绝对引用
   ═══════════════════════════════════════════════════════════ */

const REF_MODES = [
  { key: 'relative', label: '相对引用', formula: (r: number) => `=A${r}*2`, lock: '', desc: '向下填充时行号跟着变：A2 → A3 → A4。' },
  { key: 'absolute', label: '绝对引用', formula: () => '=$A$2*2', lock: '$A$2', desc: '行和列都锁死：永远引用 A2。' },
  { key: 'row', label: '混合：锁行', formula: () => '=A$2*2', lock: '$A$2', desc: '锁住第 2 行，列仍相对；向左/右填充时列会变。' },
  { key: 'col', label: '混合：锁列', formula: (r: number) => `=$A${r}*2`, lock: '$A', desc: '锁住 A 列，行仍相对；向下填充时行号会变。' },
] as const;

const A_VALUES = [0, 10, 20, 30, 40]; // index = row

export function ExcelRefTrackerDemo() {
  const [mode, setMode] = useState<(typeof REF_MODES)[number]['key']>('relative');
  const [filled, setFilled] = useState(true);
  const [sel, setSel] = useState(2);
  const cur = REF_MODES.find((m) => m.key === mode)!;

  const refRow = mode === 'relative' || mode === 'col' ? sel : 2;
  const result = A_VALUES[refRow - 1] * 2;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · Excel</span>
        <span className="pro-title">$ 到底锁什么：相对、绝对与混合引用</span>
      </div>

      <div className="pro-tabs">
        {REF_MODES.map((m) => (
          <button key={m.key} type="button" className={`pro-tab ${m.key === mode ? 'active' : ''}`} onClick={() => setMode(m.key)}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="pro-excel">
        <div className="pro-table-wrap">
          <table className="pro-table pro-excel-table">
            <thead>
              <tr>
                <th />
                <th>A</th>
                <th>B</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((r) => {
                const isHeader = r === 1;
                const isRef = r === refRow;
                const isSel = r === sel;
                return (
                  <tr key={r} className={isSel ? 'current' : ''}>
                    <th className="pro-excel-rowhead">{r}</th>
                    <td className={`mono ${isRef ? 'ref' : ''}`}>{isHeader ? '数量' : A_VALUES[r - 1]}</td>
                    <td className={`mono formula ${isHeader ? '' : isSel ? 'current' : ''}`}>
                      {isHeader ? '金额' : r === 2 ? `= ${cur.formula(2).slice(1)}` : filled ? `= ${cur.formula(r).slice(1)}` : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pro-excel-panel">
          <div className="pro-excel-formula">
            <span>B{sel} =</span>
            <code>{cur.formula(sel)}</code>
          </div>
          <div className="pro-excel-result">
            <span>结果</span>
            <b>{result}</b>
          </div>
          <p>{cur.desc}</p>
          <label className="pro-range">
            <span>选中第 {sel} 行</span>
            <input type="range" min={2} max={5} step={1} value={sel} onChange={(e) => setSel(parseInt(e.target.value, 10))} />
          </label>
          <button type="button" className={`pro-switch ${filled ? 'on' : ''}`} onClick={() => setFilled(!filled)}>
            {filled ? '已向下填充 B2:B5' : '点击模拟：把 B2 向下填充'}
          </button>
        </div>
      </div>

      <div className="pro-note">
        <b>记住一句话</b>：<code>$</code> 在谁前面，谁就被锁住——<code>$A$2</code> 行列都锁，<code>A$2</code> 锁行，<code>$A2</code> 锁列。填充前先问：这个引用应该跟着我走，还是钉死在原地？
      </div>
    </figure>
  );
}
