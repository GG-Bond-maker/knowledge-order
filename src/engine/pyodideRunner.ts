/**
 * Pyodide（CPython on WebAssembly）执行引擎 —— 运行在 Web Worker 中。
 *
 * 设计要点：
 * 1. 全站懒加载、单例复用：第一次进入 Python/Pandas 练习页（或点击预加载）时才下载运行时。
 *    所有 Python 代码都在 Worker 线程执行，主线程不再被死循环 / 重计算卡死。
 * 2. 超时熔断：每次任务带 timeoutMs（run 默认 15s、judge 默认 30s、init 180s），
 *    到期由客户端 terminate() Worker 真正中断，下一次任务自动在新 Worker 上重新初始化。
 * 3. 每次执行在独立的命名空间（module globals）中跑，互不污染；
 *    自动展示最后一个非赋值语句 / 末尾表达式的值（类似 Jupyter）。
 * 4. 自动捕获 matplotlib 图形、DataFrame/Series 结果并结构化回传。
 * 5. 结果以 JSON 字符串跨 Worker 边界，不产生 PyProxy 泄漏。
 * 6. 支持"隔离训练场"（allowImport=false）与 allowedModules 白名单（静态 AST 预检 + 运行时钩子）。
 *
 * 本模块保持 Node 可导入（无顶层 window / document / Worker 引用），供守卫脚本打包测试。
 */

import type { RunResult, TableData } from './result';
import { clip } from './result';
import {
  getPyodideStage,
  isPyodideReady,
  judgePythonTask,
  onPyodideStage,
  preloadWorker,
  resetNamespaceTask,
  runPythonTask,
  runRawTask,
} from './pyodideWorkerClient';

export { getPyodideStage, isPyodideReady, onPyodideStage };

type ProgressCb = (stage: string, loaded?: number, total?: number) => void;

export interface RawPyResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string | null;
  table: unknown;
  value_raw?: unknown;
  value?: unknown;
  images?: string[];
}

export interface PyodideJudgeDetail {
  label: string;
  passed: boolean;
  actual?: string;
  expected?: string;
}

export interface PyodideJudgeResult {
  passed: boolean;
  details: PyodideJudgeDetail[];
  error?: string;
}

export function normalizePyResult(raw: RawPyResult, durationMs: number): RunResult & { images?: string[] } {
  let table: TableData | undefined;
  let valueText: string | undefined;

  if (raw.table && typeof raw.table === 'object') {
    const t = raw.table as Record<string, unknown>;
    if (t.__table__) {
      table = {
        columns: t.columns as string[],
        rows: t.rows as TableData['rows'],
        dtypes: t.dtypes as string[],
      };
      const shape = t.shape as number[] | undefined;
      valueText = shape ? `shape = ${shape.join(' × ')}` : undefined;
    } else if (t.__series__) {
      const name = (t.name as string) ?? 'Series';
      table = {
        columns: ['index', name],
        rows: (t.index as unknown[]).map((idx, i) => [idx as string | number, (t.values as unknown[])[i] as string | number]),
        dtypes: [String(t.dtype ?? '')],
      };
      valueText = `${name}，共 ${(t.values as unknown[]).length} 项，dtype=${String(t.dtype ?? '')}`;
    }
  } else if (raw.value_raw !== undefined && raw.value_raw !== null) {
    const v = raw.value_raw;
    valueText = typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  }

  return {
    ok: raw.ok,
    stdout: clip(raw.stdout ?? ''),
    error: raw.error ?? (raw.stderr ? clip(raw.stderr) : undefined),
    table,
    valueText,
    durationMs,
    images: raw.images,
  };
}

/**
 * 在 Worker 中执行一段 Python 代码。
 * @param code 用户代码
 * @param opts.namespace 命名空间名称，同名重复执行会保留变量（同一"会话"）
 * @param opts.allowImport false 时启用训练场（禁用 os/sys 等危险模块）
 * @param opts.allowedModules 模块白名单（undefined 不限；[] 禁止一切导入）
 * @param opts.timeoutMs 超时毫秒数（默认 15s），超时后终止 Worker 并自动重建
 */
export async function runPython(
  code: string,
  opts: { namespace?: string; allowImport?: boolean; allowedModules?: string[]; timeoutMs?: number } = {},
): Promise<RunResult & { images?: string[] }> {
  const t0 = performance.now();
  try {
    const raw = (await runPythonTask({
      code,
      namespace: opts.namespace,
      allowImport: opts.allowImport,
      allowedModules: opts.allowedModules,
      timeoutMs: opts.timeoutMs,
    })) as RawPyResult;
    return normalizePyResult(raw, performance.now() - t0);
  } catch (e) {
    return {
      ok: false,
      stdout: '',
      error: e instanceof Error ? e.message : String(e),
      durationMs: performance.now() - t0,
    };
  }
}

/** 重置某个命名空间（例如切换题目时） */
export async function resetNamespace(ns: string): Promise<void> {
  try {
    await resetNamespaceTask(ns);
  } catch {
    /* 重置失败不阻塞后续操作 */
  }
}

/**
 * 代码题判分：在隔离命名空间中重新执行用户代码，并运行测试断言。
 * 返回每个测试用例的结果；测试脚本的 AST 分类规则见 pyodideHelper.ts 的 _da_judge。
 */
export async function judgePython(
  code: string,
  tests: string,
  opts: { setupCode?: string; allowedModules?: string[]; timeoutMs?: number } = {},
): Promise<PyodideJudgeResult> {
  try {
    const res = await judgePythonTask({
      code,
      tests,
      setupCode: opts.setupCode,
      allowedModules: opts.allowedModules,
      timeoutMs: opts.timeoutMs,
    });
    return {
      passed: Boolean(res.passed),
      details: res.details ?? [],
      error: res.error ?? undefined,
    };
  } catch (e) {
    return { passed: false, details: [], error: e instanceof Error ? e.message : String(e) };
  }
}

/** 兼容层：返回 `{ runPythonAsync(code) }` 对象（供 verify-viz-browser 等校验脚本使用） */
export interface PyodideCompat {
  runPythonAsync: (code: string, options?: Record<string, unknown>) => Promise<unknown>;
}

export function getPyodide(progress?: ProgressCb): Promise<PyodideCompat> {
  return preloadPython(progress).then(() => ({
    runPythonAsync: (code: string) => runRawTask(code),
  }));
}

/** 预加载 Python 运行时（右上角按钮可手动触发） */
export function preloadPython(progress?: ProgressCb): Promise<void> {
  if (!progress) return preloadWorker();
  const off = onPyodideStage((s) => progress(s));
  return preloadWorker().finally(off);
}
