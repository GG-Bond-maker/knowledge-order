/**
 * 自由演练场抽屉（Alt+P）：任意页面随时呼出的临时练习环境。
 *
 * - Python：走 runPythonSmart（Pyodide 浏览器内；检测到 sklearn / torch / scipy / pandas
 *   等重型库时自动路由到本机 .venv-pytorch 后端），namespace 固定为 'playground'，
 *   多次运行之间保留同名变量，与题目命名空间互不污染；
 * - SQL：走 runSql（浏览器内 sql.js / SQLite），内置 retail / biz 两个数据集；
 * - 草稿分别保存在 draftStore 的 `knowledge-order:playground:python` / `:sql`；
 * - 仅在打开时挂载（AppLayout 条件渲染 + React.lazy）：CodeMirror / sqlRunner /
 *   hybridRunner 全部随本组件所在懒加载 chunk 进入，不占首屏预算。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodeEditor } from './CodeEditor';
import { OutputView } from './OutputView';
import { onPyodideStage } from '../engine/pyodideRunner';
import { runPythonSmart, toRunResult, type RunnerKind } from '../engine/hybridRunner';
import { runSql } from '../engine/sqlRunner';
import { SQL_DATASETS } from '../engine/judge';
import { getDraftRaw, setDraftRaw } from '../store/draftStore';
import type { RunResult } from '../engine/result';
import './playground.css';

export interface PlaygroundDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const PLAYGROUND_DRAFT_KEYS = {
  python: 'knowledge-order:playground:python',
  sql: 'knowledge-order:playground:sql',
  dataset: 'knowledge-order:playground:dataset',
} as const;

interface PythonPreset {
  name: string;
  code: string;
}

interface SqlPreset {
  name: string;
  dataset: string;
  code: string;
}

const PYTHON_PRESETS: PythonPreset[] = [
  {
    name: '基础语法与容器',
    code: `# 列表推导、字典与生成器：直接改一改再运行
scores = [88, 92, 79, 95, 68, 84]
avg = sum(scores) / len(scores)
passed = [s for s in scores if s >= 80]
names = ['甲', '乙', '丙', '丁', '戊', '己']
ranking = {name: s for name, s in zip(names, scores)}

print('平均分:', round(avg, 2))
print('80 分以上:', passed, '共', len(passed), '人')
print('最高分:', max(ranking, key=ranking.get), max(scores))
`,
  },
  {
    name: 'NumPy 向量化',
    code: `import numpy as np

rng = np.random.default_rng(42)
X = rng.normal(size=(200, 3))
w = np.array([1.5, -2.0, 0.5])
y = X @ w + 0.1 * rng.normal(size=200)

# 最小二乘闭式解 w_hat = (X^T X)^{-1} X^T y
w_hat = np.linalg.solve(X.T @ X, X.T @ y)
print('真实 w :', w)
print('估计 w :', np.round(w_hat, 4))
print('残差平方和:', round(float(((y - X @ w_hat) ** 2).sum()), 4))
`,
  },
  {
    name: 'scikit-learn 线性回归（自动走本地后端）',
    code: `import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score

rng = np.random.default_rng(0)
X = rng.normal(size=(120, 2))
y = 3.0 * X[:, 0] - 1.5 * X[:, 1] + 2.0 + rng.normal(scale=0.2, size=120)

model = LinearRegression().fit(X, y)
print('intercept_:', round(float(model.intercept_), 4))
print('coef_:', np.round(model.coef_, 4))
print('R^2:', round(float(r2_score(y, model.predict(X))), 4))
`,
  },
  {
    name: 'PyTorch 自动微分（自动走本地后端）',
    code: `import torch

# 用梯度下降拟合 y = 2x + 1
torch.manual_seed(0)
x = torch.linspace(-1, 1, 100)
y = 2 * x + 1 + 0.1 * torch.randn(100)
w = torch.zeros(1, requires_grad=True)
b = torch.zeros(1, requires_grad=True)
opt = torch.optim.SGD([w, b], lr=0.2)

for step in range(30):
    loss = ((w * x + b - y) ** 2).mean()
    opt.zero_grad()
    loss.backward()
    opt.step()

print('w =', round(float(w), 4), ' b =', round(float(b), 4), ' loss =', round(float(loss), 5))
`,
  },
];

const SQL_PRESETS: SqlPreset[] = [
  {
    name: '零售 · 各品类销售额',
    dataset: 'retail',
    code: `SELECT p.category,
       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS sales,
       COUNT(DISTINCT o.order_id) AS orders
FROM orders o
JOIN order_items oi ON oi.order_id = o.order_id
JOIN products p ON p.product_id = oi.product_id
WHERE o.status = '已完成'
GROUP BY p.category
ORDER BY sales DESC;`,
  },
  {
    name: '零售 · 各城市客单价',
    dataset: 'retail',
    code: `SELECT c.city,
       COUNT(DISTINCT o.order_id) AS order_cnt,
       ROUND(AVG(o_total), 2) AS avg_order_value
FROM customers c
JOIN (
  SELECT o.order_id, o.customer_id, SUM(oi.quantity * oi.unit_price) AS o_total
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.order_id
  WHERE o.status = '已完成'
  GROUP BY o.order_id
) o ON o.customer_id = c.customer_id
GROUP BY c.city
ORDER BY avg_order_value DESC;`,
  },
  {
    name: '电商 · 各渠道 GMV 与 UV',
    dataset: 'biz',
    code: `SELECT channel,
       ROUND(SUM(gmv), 2) AS gmv,
       SUM(uv) AS uv,
       ROUND(SUM(paid_orders) * 1.0 / SUM(uv), 4) AS pay_rate
FROM traffic
GROUP BY channel
ORDER BY gmv DESC;`,
  },
  {
    name: '电商 · 月度销售趋势',
    dataset: 'biz',
    code: `SELECT SUBSTR(order_date, 1, 7) AS month,
       COUNT(*) AS orders,
       ROUND(SUM(amount), 2) AS revenue
FROM orders
WHERE status = '已完成'
GROUP BY month
ORDER BY month;`,
  },
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

const DEFAULT_PY = PYTHON_PRESETS[0].code;
const DEFAULT_SQL = SQL_PRESETS[0].code;

export function PlaygroundDrawer({ open, onClose }: PlaygroundDrawerProps) {
  const [mode, setMode] = useState<'python' | 'sql'>('python');

  const [pyCode, setPyCodeState] = useState(() => getDraftRaw(PLAYGROUND_DRAFT_KEYS.python) ?? DEFAULT_PY);
  const [pyPreset, setPyPreset] = useState(0);
  const [pyResult, setPyResult] = useState<(RunResult & { images?: string[] }) | null>(null);
  const [pyRunner, setPyRunner] = useState<RunnerKind | null>(null);

  const [dataset, setDatasetState] = useState<string>(() => {
    const saved = getDraftRaw(PLAYGROUND_DRAFT_KEYS.dataset);
    return saved && SQL_DATASETS[saved] ? saved : SQL_PRESETS[0].dataset;
  });
  const [sqlCode, setSqlCodeState] = useState(() => getDraftRaw(PLAYGROUND_DRAFT_KEYS.sql) ?? DEFAULT_SQL);
  const [sqlPreset, setSqlPreset] = useState(0);
  const [sqlResult, setSqlResult] = useState<RunResult | null>(null);
  const [sqlNote, setSqlNote] = useState('');

  const [showSchema, setShowSchema] = useState(false);
  const [running, setRunning] = useState<'python' | 'sql' | null>(null);
  const [stage, setStage] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Pyodide 加载阶段（与 useDemoRunner 同法）
  useEffect(() => onPyodideStage((s) => setStage(s)), []);

  // 打开：记录焦点、锁定背景滚动、焦点移入抽屉；关闭：还原
  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      restoreRef.current?.focus?.();
    };
  }, [open]);

  const setPyCode = useCallback((v: string) => {
    setPyCodeState(v);
    setDraftRaw(PLAYGROUND_DRAFT_KEYS.python, v);
  }, []);

  const setSqlCode = useCallback((v: string) => {
    setSqlCodeState(v);
    setDraftRaw(PLAYGROUND_DRAFT_KEYS.sql, v);
  }, []);

  const setDataset = useCallback((id: string) => {
    setDatasetState(id);
    setDraftRaw(PLAYGROUND_DRAFT_KEYS.dataset, id);
  }, []);

  const pickPyPreset = useCallback(
    (i: number) => {
      const preset = PYTHON_PRESETS[i];
      if (!preset) return;
      setPyPreset(i);
      setPyCode(preset.code);
      setPyResult(null);
    },
    [setPyCode],
  );

  const pickSqlPreset = useCallback(
    (i: number) => {
      const preset = SQL_PRESETS[i];
      if (!preset) return;
      setSqlPreset(i);
      setDataset(preset.dataset);
      setSqlCode(preset.code);
      setSqlResult(null);
      setSqlNote('');
    },
    [setSqlCode],
  );

  const runPython = useCallback(async () => {
    if (running) return;
    setRunning('python');
    try {
      const r = await runPythonSmart(pyCode, { namespace: 'playground', timeoutMs: 30_000 });
      if (mountedRef.current) {
        setPyRunner(r.runner);
        setPyResult(toRunResult(r));
      }
    } finally {
      if (mountedRef.current) setRunning(null);
    }
  }, [pyCode, running]);

  const ds = SQL_DATASETS[dataset] ?? SQL_DATASETS.retail;
  const datasetIds = useMemo(() => Object.keys(SQL_DATASETS), []);

  const runSqlCode = useCallback(async () => {
    if (running) return;
    setRunning('sql');
    try {
      const r = await runSql(ds.id, ds.initSql, sqlCode);
      if (mountedRef.current) {
        setSqlResult({
          ok: r.ok,
          stdout: '',
          error: r.error,
          table: r.result,
          durationMs: r.durationMs,
        });
        setSqlNote(r.ok && r.results.length > 1 ? `共执行 ${r.results.length} 条语句，下方展示最后一条的结果。` : '');
      }
    } finally {
      if (mountedRef.current) setRunning(null);
    }
  }, [ds, running, sqlCode]);

  if (!open) return null;

  const onDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (e.shiftKey) {
        if (current === first || current === dialogRef.current || !dialogRef.current?.contains(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const pyTimedOut = Boolean(pyResult?.error && pyResult.error.includes('执行超时'));
  const runnerLabel = pyRunner === 'backend' ? '本地 .venv-pytorch 后端' : pyRunner === 'pyodide' ? 'Pyodide 浏览器内' : '';

  return (
    <div className="playground-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="playground-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="自由演练场"
        tabIndex={-1}
        onKeyDown={onDialogKeyDown}
      >
        <header className="playground-head">
          <div className="playground-title">🧪 自由演练场</div>
          <div className="playground-tabs" role="tablist" aria-label="演练模式">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'python'}
              className={`playground-tab ${mode === 'python' ? 'active' : ''}`}
              data-playground-tab="python"
              onClick={() => setMode('python')}
            >
              Python
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'sql'}
              className={`playground-tab ${mode === 'sql' ? 'active' : ''}`}
              data-playground-tab="sql"
              onClick={() => setMode('sql')}
            >
              SQL
            </button>
          </div>
          <span className="playground-head-spacer" />
          <button type="button" className="playground-close" onClick={onClose} aria-label="关闭自由演练场">
            Esc
          </button>
        </header>

        <div className="playground-body">
          {mode === 'python' ? (
            <>
              <p className="playground-hint">
                常规代码在浏览器 Pyodide 中运行；检测到 <code>sklearn</code> / <code>torch</code> / <code>scipy</code> /{' '}
                <code>pandas</code> 等重型库时自动路由到本机 <code>.venv-pytorch</code> 后端（需{' '}
                <code>pnpm run dev:all</code>）。命名空间 <code>playground</code> 在多次运行之间保留变量。
              </p>
              <div className="playground-presets" aria-label="Python 示例">
                <span className="playground-presets-label">示例</span>
                {PYTHON_PRESETS.map((p, i) => (
                  <button
                    key={p.name}
                    type="button"
                    className={`playground-preset ${pyPreset === i ? 'is-active' : ''}`}
                    onClick={() => pickPyPreset(i)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <CodeEditor value={pyCode} onChange={setPyCode} lang="python" height={320} onRun={runPython} />
              <div className="playground-actions">
                <button type="button" className="btn btn-primary" onClick={runPython} disabled={running === 'python'}>
                  {running === 'python' ? '运行中…' : '▶ 运行'} <span className="kbd">Ctrl+Enter</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => pickPyPreset(pyPreset)}
                  disabled={running === 'python'}
                >
                  ↺ 恢复示例
                </button>
                {running === 'python' && stage && <span className="playground-stage">⏳ {stage}</span>}
                {runnerLabel && (
                  <span
                    className={`playground-runner-badge ${pyRunner === 'backend' ? 'is-backend' : 'is-pyodide'}`}
                    data-runner={pyRunner ?? undefined}
                  >
                    {pyRunner === 'backend' ? '🖥️ ' : '🌐 '}
                    {runnerLabel}
                  </span>
                )}
              </div>
              {pyTimedOut && (
                <div className="playground-note" role="status">
                  运行超时已熔断并重建 Python 运行环境，此前定义的变量已全部清空。
                </div>
              )}
              <div className="playground-out">
                <OutputView
                  result={pyResult}
                  running={running === 'python'}
                  emptyHint="Ctrl/Cmd+Enter 运行 · Alt+P 呼出/关闭"
                />
              </div>
            </>
          ) : (
            <>
              <p className="playground-hint">
                SQL 在浏览器内由 sql.js（SQLite 方言）执行，内置 <code>retail</code> 与 <code>biz</code>{' '}
                两个数据集；可一次输入多条语句，下方展示最后一条的结果。
              </p>
              <div className="playground-presets" aria-label="SQL 示例">
                <span className="playground-presets-label">示例</span>
                {SQL_PRESETS.map((p, i) => (
                  <button
                    key={p.name}
                    type="button"
                    className={`playground-preset ${sqlPreset === i ? 'is-active' : ''}`}
                    onClick={() => pickSqlPreset(i)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="playground-schema-bar">
                <label className="playground-dataset-label">
                  数据集
                  <select
                    className="playground-dataset"
                    value={ds.id}
                    onChange={(e) => {
                      setDataset(e.target.value);
                      setSqlResult(null);
                      setSqlNote('');
                    }}
                  >
                    {datasetIds.map((id) => (
                      <option key={id} value={id}>
                        {SQL_DATASETS[id].title}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSchema((s) => !s)}>
                  {showSchema ? '▾ 收起表结构' : '▸ 表结构'}
                </button>
                <span className="muted playground-ds-tables">{ds.tables.map((t) => t.name).join(', ')}</span>
              </div>
              {showSchema && (
                <div className="playground-schema-box">
                  {ds.tables.map((t) => (
                    <div key={t.name} className="playground-schema-table">
                      <div className="playground-schema-name">{t.name}</div>
                      <div className="playground-schema-desc">{t.description}</div>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>字段</th>
                            <th>类型</th>
                            <th>说明</th>
                          </tr>
                        </thead>
                        <tbody>
                          {t.columns.map((c) => (
                            <tr key={c.name}>
                              <td>{c.name}</td>
                              <td>{c.type}</td>
                              <td>{c.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
              <CodeEditor value={sqlCode} onChange={setSqlCode} lang="sql" height={320} onRun={runSqlCode} />
              <div className="playground-actions">
                <button type="button" className="btn btn-primary" onClick={runSqlCode} disabled={running === 'sql'}>
                  {running === 'sql' ? '运行中…' : '▶ 运行 SQL'} <span className="kbd">Ctrl+Enter</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => pickSqlPreset(sqlPreset)}
                  disabled={running === 'sql'}
                >
                  ↺ 恢复示例
                </button>
                <span className="playground-runner-badge is-sqljs">🗄️ 浏览器内 sql.js（SQLite 方言）</span>
              </div>
              {sqlNote && (
                <div className="playground-note" role="status">
                  {sqlNote}
                </div>
              )}
              <div className="playground-out">
                <OutputView
                  result={sqlResult}
                  running={running === 'sql'}
                  emptyHint="Ctrl/Cmd+Enter 运行 SQL · Alt+P 呼出/关闭"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
