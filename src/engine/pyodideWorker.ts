/**
 * Pyodide Web Worker：在独立线程中加载并执行 Python。
 *
 * - 主线程通过 pyodideWorkerClient 发消息（带自增 id），Worker 串行处理；
 * - 超时由主线程 `worker.terminate()` 强制熔断（死循环也能真正中断）；
 * - 所有结果在 Python 侧 json.dumps 为字符串，Worker 内 JSON.parse 后 postMessage 纯对象，
 *   不把 PyProxy 传回主线程；
 * - 加载 pyodide.js：生产构建是 classic worker（importScripts 可用）；Vite dev 默认是
 *   module worker（没有 importScripts），此时退化为动态 import —— pyodide.js 结尾会把
 *   loadPyodide 显式写回 globalThis，因此两种环境都能加载。
 */

import { HELPER_CODE, PANDAS_SETUP_CODE } from './pyodideHelper';

interface PyodideLike {
  runPythonAsync: (code: string, options?: Record<string, unknown>) => Promise<unknown>;
  runPython: (code: string, options?: Record<string, unknown>) => unknown;
  loadPackage: (pkgs: string | string[]) => Promise<void>;
  globals: {
    get: (name: string) => unknown;
    set: (name: string, v: unknown) => void;
  };
  version?: string;
}

type PyodideLoader = (opts: { indexURL: string }) => Promise<PyodideLike>;

interface WorkerScope {
  loadPyodide?: PyodideLoader;
  importScripts?: (url: string) => void;
  postMessage: (msg: unknown) => void;
  onmessage: ((ev: MessageEvent) => void) | null;
}

const scope = self as unknown as WorkerScope;

const PYODIDE_VERSION = '0.29.5';
const CDN_BASES = [
  `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
  `https://fastly.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
  `https://unpkg.com/pyodide@${PYODIDE_VERSION}/`,
];

type WorkerRequestType = 'init' | 'run' | 'judge' | 'reset' | 'raw';

interface WorkerRequest {
  id: number;
  type: WorkerRequestType;
  code?: string;
  tests?: string;
  setupCode?: string;
  namespace?: string;
  allowImport?: boolean;
  allowedModules?: string[] | null;
}

let pyodide: PyodideLike | null = null;
let initPromise: Promise<PyodideLike> | null = null;

function post(msg: unknown): void {
  scope.postMessage(msg);
}

function postStage(stage: string): void {
  post({ type: 'stage', stage });
}

async function loadPyodideScript(url: string): Promise<void> {
  if (typeof scope.loadPyodide === 'function') return;
  let importErr: unknown = null;
  if (typeof scope.importScripts === 'function') {
    // 经典 Worker（生产构建默认 iife）：同步加载脚本
    try {
      scope.importScripts(url);
    } catch (e) {
      // 模块 Worker（Vite dev 默认）下 importScripts 存在但会抛
      // "Module scripts don't support importScripts()"；经典 Worker 加载失败也会抛
      importErr = e;
    }
  }
  if (typeof scope.loadPyodide !== 'function') {
    // 模块 Worker 退化为动态 import（pyodide.js 结尾会把 loadPyodide 写回 globalThis）；
    // 经典 Worker 中 importScripts 已失败时这里会再次失败并抛出真实错误
    await import(/* @vite-ignore */ url);
  }
  if (typeof scope.loadPyodide !== 'function') {
    throw importErr instanceof Error ? importErr : new Error(`已加载 ${url}，但未找到 loadPyodide`);
  }
}

async function boot(): Promise<PyodideLike> {
  // 优先使用本地拷贝的 pyodide（public/pyodide/），失败再回退到 CDN
  const base = `${import.meta.env.BASE_URL || '/'}pyodide/`;
  const candidates = [base, ...CDN_BASES];
  let lastErr: unknown = null;
  for (const b of candidates) {
    try {
      await loadPyodideScript(`${b}pyodide.js`);
      const loader = scope.loadPyodide;
      if (typeof loader !== 'function') throw new Error('loadPyodide 不可用');
      return await loader({ indexURL: b });
    } catch (e) {
      lastErr = e;
      try {
        scope.loadPyodide = undefined;
      } catch {
        /* ignore */
      }
    }
  }
  throw new Error(
    `Python 运行时加载失败，请检查网络后重试。${lastErr instanceof Error ? lastErr.message : String(lastErr ?? '')}`,
  );
}

function ensurePyodide(): Promise<PyodideLike> {
  if (pyodide) return Promise.resolve(pyodide);
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      postStage('正在加载 Python 运行时…');
      const py = await boot();
      postStage('正在加载 numpy / pandas / matplotlib…');
      // matplotlib 是数据可视化课程的核心依赖；若下载失败不影响 pandas 类练习
      try {
        await py.loadPackage(['numpy', 'pandas', 'matplotlib']);
      } catch (e) {
        console.warn('[pyodide-worker] matplotlib 加载失败，将只加载 numpy / pandas', e);
        await py.loadPackage(['numpy', 'pandas']);
      }
      py.runPython(HELPER_CODE);
      py.runPython(PANDAS_SETUP_CODE);
      pyodide = py;
      postStage('就绪');
      return py;
    } catch (e) {
      initPromise = null;
      postStage('加载失败');
      throw e;
    }
  })();
  return initPromise;
}

/** 把 runPythonAsync 的返回值转成可 postMessage 的纯 JS 值；Python 对象代理用完即销毁 */
function toPlainValue(py: PyodideLike, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  const t = typeof value;
  if (t === 'string' || t === 'number' || t === 'boolean') return value;
  if (t === 'bigint') return String(value);
  const proxy = value as { destroy?: () => void };
  try {
    py.globals.set('_da_raw_result', value);
    const dumped = py.runPython('json.dumps(_da_raw_result, ensure_ascii=False, default=str)');
    py.runPython('_da_raw_result = None');
    return JSON.parse(String(dumped));
  } catch {
    return String(value);
  } finally {
    try {
      proxy.destroy?.();
    } catch {
      /* ignore */
    }
  }
}

async function handle(msg: WorkerRequest): Promise<void> {
  const { id, type } = msg;
  try {
    if (type === 'init') {
      await ensurePyodide();
      post({ id, ok: true, result: true });
      return;
    }
    const py = await ensurePyodide();
    if (type === 'run') {
      py.globals.set(
        '_da_payload',
        JSON.stringify({
          code: msg.code ?? '',
          namespace: msg.namespace ?? 'default',
          allowImport: msg.allowImport !== false,
          allowedModules: msg.allowedModules ?? null,
        }),
      );
      const jsonText = await py.runPythonAsync('_da_handle_run(_da_payload)');
      post({ id, ok: true, result: JSON.parse(String(jsonText)) });
      return;
    }
    if (type === 'judge') {
      py.globals.set(
        '_da_payload',
        JSON.stringify({
          code: msg.code ?? '',
          tests: msg.tests ?? '',
          setupCode: msg.setupCode ?? '',
          allowedModules: msg.allowedModules ?? null,
        }),
      );
      const jsonText = await py.runPythonAsync('_da_handle_judge(_da_payload)');
      post({ id, ok: true, result: JSON.parse(String(jsonText)) });
      return;
    }
    if (type === 'reset') {
      py.globals.set('_da_payload', JSON.stringify({ namespace: msg.namespace ?? '' }));
      await py.runPythonAsync('_da_handle_reset(_da_payload)');
      post({ id, ok: true, result: true });
      return;
    }
    if (type === 'raw') {
      const value = await py.runPythonAsync(String(msg.code ?? ''));
      post({ id, ok: true, result: toPlainValue(py, value) });
      return;
    }
    post({ id, ok: false, error: `未知的请求类型：${String(type)}` });
  } catch (e) {
    post({ id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
}

scope.onmessage = (ev: MessageEvent) => {
  const data = ev.data as Partial<WorkerRequest> | null;
  if (!data || typeof data !== 'object' || typeof data.id !== 'number' || typeof data.type !== 'string') {
    return;
  }
  void handle(data as WorkerRequest);
};
