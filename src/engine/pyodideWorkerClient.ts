/**
 * Pyodide Worker 客户端（主线程侧）。
 *
 * - 单例 Worker + 串行队列（promise 链）：同一时刻只执行一个任务；
 * - 超时熔断：计时器到期直接 `worker.terminate()` 真正中断死循环，所有挂起任务以
 *   `PyodideTaskError(timedOut=true)` 拒绝，阶段回到「未加载」，队列中后续任务自动在新
 *   Worker 上重新初始化；
 * - Worker 崩溃（onerror / onmessageerror）：同样拒绝挂起任务并标记「加载失败」。
 *
 * 本模块顶层不触碰 window / Worker，可在 Node（esbuild 守卫脚本）中安全导入；
 * 只有在真正执行任务时才会 `new PyodideWorker()`。
 */

import PyodideWorker from './pyodideWorker?worker';

export type StageListener = (stage: string) => void;

export interface RunTaskOptions {
  code: string;
  namespace?: string;
  allowImport?: boolean;
  allowedModules?: string[];
  timeoutMs?: number;
}

export interface JudgeTaskOptions {
  code: string;
  tests: string;
  setupCode?: string;
  allowedModules?: string[];
  timeoutMs?: number;
}

export interface JudgeTaskDetail {
  label: string;
  passed: boolean;
  actual?: string;
  expected?: string;
}

export interface JudgeTaskResult {
  passed: boolean;
  details: JudgeTaskDetail[];
  error?: string | null;
}

/** 任务失败（超时 / Worker 崩溃 / Python 侧异常） */
export class PyodideTaskError extends Error {
  timedOut: boolean;
  constructor(message: string, timedOut = false) {
    super(message);
    this.name = 'PyodideTaskError';
    this.timedOut = timedOut;
  }
}

const INIT_TIMEOUT_MS = 180_000;
const DEFAULT_RUN_TIMEOUT_MS = 15_000;
const DEFAULT_JUDGE_TIMEOUT_MS = 30_000;
const DEFAULT_RAW_TIMEOUT_MS = 30_000;
const RESET_TIMEOUT_MS = 10_000;

let worker: Worker | null = null;
let ready = false;
let initPromise: Promise<void> | null = null;
let stage = '未加载';
const stageListeners = new Set<StageListener>();
let nextId = 1;

interface PendingEntry {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const pending = new Map<number, PendingEntry>();

function emitStage(next: string): void {
  stage = next;
  stageListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      /* 监听器异常不影响同步层 */
    }
  });
}

export function onPyodideStage(fn: StageListener): () => void {
  stageListeners.add(fn);
  fn(stage);
  return () => {
    stageListeners.delete(fn);
  };
}

export function getPyodideStage(): string {
  return stage;
}

export function isPyodideReady(): boolean {
  return ready && stage === '就绪';
}

function formatSeconds(timeoutMs: number): string {
  return timeoutMs % 1000 === 0 ? String(timeoutMs / 1000) : (timeoutMs / 1000).toFixed(1);
}

function timeoutMessage(timeoutMs: number): string {
  return `执行超时（超过 ${formatSeconds(timeoutMs)} 秒），已终止 Python 运行环境，下次运行将重新初始化`;
}

function rejectAllPending(err: Error): void {
  const entries = Array.from(pending.values());
  pending.clear();
  for (const entry of entries) {
    clearTimeout(entry.timer);
    entry.reject(err);
  }
}

/** 终止并丢弃当前 Worker，重置初始化状态（下次任务会重新创建并 init） */
function disposeWorker(): void {
  const w = worker;
  worker = null;
  ready = false;
  initPromise = null;
  if (w) {
    try {
      w.terminate();
    } catch {
      /* ignore */
    }
  }
}

/** 超时熔断：终止 Worker（真正中断死循环），拒绝挂起任务，阶段回到「未加载」 */
function terminateOnTimeout(timeoutMs: number): void {
  disposeWorker();
  rejectAllPending(new PyodideTaskError(timeoutMessage(timeoutMs), true));
  emitStage('未加载');
}

function failWorker(w: Worker, message: string): void {
  if (w !== worker) return;
  disposeWorker();
  rejectAllPending(new PyodideTaskError(message));
  emitStage('加载失败');
}

function handleMessage(w: Worker, data: unknown): void {
  if (w !== worker) return;
  if (!data || typeof data !== 'object') return;
  const msg = data as {
    type?: unknown;
    stage?: unknown;
    id?: unknown;
    ok?: unknown;
    result?: unknown;
    error?: unknown;
  };
  if (msg.type === 'stage' && typeof msg.stage === 'string') {
    emitStage(msg.stage);
    return;
  }
  if (typeof msg.id !== 'number') return;
  const entry = pending.get(msg.id);
  if (!entry) return;
  pending.delete(msg.id);
  clearTimeout(entry.timer);
  if (msg.ok) entry.resolve(msg.result);
  else entry.reject(new PyodideTaskError(typeof msg.error === 'string' ? msg.error : 'Python 执行失败'));
}

function ensureWorker(): Worker {
  if (worker) return worker;
  const w = new PyodideWorker();
  w.onmessage = (ev: MessageEvent) => handleMessage(w, ev.data);
  w.onerror = (ev: ErrorEvent) => {
    try {
      ev.preventDefault();
    } catch {
      /* ignore */
    }
    failWorker(w, `Python 运行环境出错：${ev.message || '未知错误'}`);
  };
  w.onmessageerror = () => failWorker(w, 'Python 运行环境消息解析失败');
  worker = w;
  return w;
}

function request<T>(payload: Record<string, unknown>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let w: Worker;
    try {
      w = ensureWorker();
    } catch (e) {
      reject(new PyodideTaskError(e instanceof Error ? e.message : String(e)));
      return;
    }
    const id = nextId;
    nextId += 1;
    const timer = setTimeout(() => {
      if (!pending.has(id)) return;
      terminateOnTimeout(timeoutMs);
    }, timeoutMs);
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject, timer });
    try {
      w.postMessage({ ...payload, id });
    } catch (e) {
      clearTimeout(timer);
      pending.delete(id);
      reject(new PyodideTaskError(e instanceof Error ? e.message : String(e)));
    }
  });
}

function ensureInit(): Promise<void> {
  if (ready && worker) return Promise.resolve();
  if (initPromise) return initPromise;
  initPromise = (async () => {
    emitStage('正在加载 Python 运行时…');
    try {
      await request({ type: 'init' }, INIT_TIMEOUT_MS);
      ready = true;
    } catch (e) {
      initPromise = null;
      throw e;
    }
  })();
  return initPromise;
}

/** 串行队列：任务按提交顺序逐个执行，前一个失败不影响后续任务 */
let chain: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** 预加载（初始化）Worker 中的 Pyodide 运行时 */
export function preloadWorker(): Promise<void> {
  return enqueue(() => ensureInit());
}

export function runPythonTask(opts: RunTaskOptions): Promise<unknown> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_RUN_TIMEOUT_MS;
  return enqueue(async () => {
    await ensureInit();
    return request<unknown>(
      {
        type: 'run',
        code: opts.code,
        namespace: opts.namespace ?? 'default',
        allowImport: opts.allowImport !== false,
        allowedModules: opts.allowedModules ?? null,
      },
      timeoutMs,
    );
  });
}

export function judgePythonTask(opts: JudgeTaskOptions): Promise<JudgeTaskResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_JUDGE_TIMEOUT_MS;
  return enqueue(async () => {
    await ensureInit();
    return request<JudgeTaskResult>(
      {
        type: 'judge',
        code: opts.code,
        tests: opts.tests,
        setupCode: opts.setupCode ?? '',
        allowedModules: opts.allowedModules ?? null,
      },
      timeoutMs,
    );
  });
}

export function resetNamespaceTask(namespace: string): Promise<void> {
  return enqueue(async () => {
    if (!ready || !worker) return;
    await request({ type: 'reset', namespace }, RESET_TIMEOUT_MS);
  });
}

/** 兼容层：直接执行一段 Python 并返回结果值（纯 JS 值），供 getPyodide() 包装使用 */
export function runRawTask(code: string, timeoutMs = DEFAULT_RAW_TIMEOUT_MS): Promise<unknown> {
  return enqueue(async () => {
    await ensureInit();
    return request<unknown>({ type: 'raw', code }, timeoutMs);
  });
}
