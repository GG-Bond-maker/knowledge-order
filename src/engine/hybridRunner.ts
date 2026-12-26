/**
 * 混合 Python 执行器（方案 B）
 *
 * 两条执行路径，按代码依赖自动选择：
 *
 *   ① Pyodide（浏览器内）—— 纯 numpy / pandas / matplotlib
 *      · 零延迟、无需后端、隐私最佳
 *      · 12 篇 30u30 论文走这条路
 *
 *   ② 本地后端（Node → 本地 Python）—— torch / torchvision / gymnasium /
 *      sklearn / scipy / transformers 等重型依赖
 *      · 真正能跑 PyTorch 训练与本地机器学习工具链
 *      · 需要运行 pnpm run dev:all 且本地 .venv-pytorch 已安装依赖
 *
 * 选择策略见 chooseRunner()。
 */

import type { RunResult, TableData } from './result';
import { runPython as runInPyodide, judgePython } from './pyodideRunner';
import { wrapPythonWithModulePolicy } from './modulePolicy';

/** 只能在后端运行的包（Pyodide 未预装或体积/兼容性不适合 WASM） */
const BACKEND_ONLY_PACKAGES = [
  'torch',
  'torchvision',
  'torchaudio',
  'tensorflow',
  'jax',
  'flax',
  'gym',
  'gymnasium',
  'transformers',
  'datasets',
  'accelerate',
  'peft',
  'triton',
  // 数学符号计算：Pyodide 未预装 sympy，但后端 .venv-pytorch 已装（1.17.1）。
  // 推理模型课程的答案判等（c14）依赖它。
  'sympy',
  // 机器学习 / 科学计算 / 工具链：统一走本地 .venv-pytorch
  'sklearn',
  'scipy',
  'pydantic',
  'joblib',
  'requests',
  'airflow',
  // HuggingFace 生态的其他常用包（后端已装或可装）
  'safetensors',
  'huggingface_hub',
  'tokenizers',
];

/** 后端不可用或未开启时的统一中文提示 */
export const BACKEND_UNAVAILABLE_HINT =
  '本地 Python 执行接口默认关闭（纯静态部署或未启用本地后端时无法运行 torch/sklearn/scipy 等重型包）。如需启用，请先确认 .venv-pytorch 已安装 requirements-pytorch.txt 中的依赖，再设置 ENABLE_LOCAL_PYTHON=1 后运行 pnpm run dev:all 启动本地服务';

/** 执行后端类型 */
export type RunnerKind = 'pyodide' | 'backend';

/** 后端执行结果 */
export interface BackendRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string | null;
  images: { name: string; dataUrl: string }[];
  durationMs: number;
  killedByTimeout?: boolean;
}

/** 后端环境状态 */
export interface BackendStatus {
  ok: boolean;
  version?: string;
  interpreter?: string | null;
  packages?: Record<string, string | null>;
  error?: string;
  runner?: { running: number; maxConcurrent: number };
}

/**
 * 去掉 Python 注释与字符串字面量（保留换行），避免把说明文本里示例性
 * 的 `from airflow import DAG` / `import torch` 误判为真实依赖。
 */
export function stripPythonStringsAndComments(code: string): string {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    if (ch === '#') {
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const triple = code.startsWith(ch.repeat(3), i);
      const quote = triple ? ch.repeat(3) : ch;
      const step = quote.length;
      out += ' '.repeat(step);
      i += step;
      while (i < n) {
        if (code[i] === '\\') {
          out += '  ';
          i += 2;
          continue;
        }
        if (code.startsWith(quote, i)) {
          out += ' '.repeat(step);
          i += step;
          break;
        }
        if (!triple && code[i] === '\n') {
          // 未闭合的单行字符串：保留换行，继续按代码扫描
          out += '\n';
          i += 1;
          break;
        }
        out += code[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * 判断一段代码应该走哪个执行器。
 *
 * 规则：出现 BACKEND_ONLY_PACKAGES 中任一包的 import，就走后端。
 * 使用顶层包名精确匹配，忽略注释与字符串字面量中的示例代码。
 */
export function chooseRunner(code: string): RunnerKind {
  const cleaned = stripPythonStringsAndComments(code);
  // 匹配 import X / from X import / import X.Y
  const importRe = /(?:^|\n)\s*(?:import|from)\s+([a-zA-Z_][\w.]*)/g;
  let m: RegExpExecArray | null;
  while ((m = importRe.exec(cleaned)) !== null) {
    const top = m[1].split('.')[0].toLowerCase();
    if (BACKEND_ONLY_PACKAGES.includes(top)) return 'backend';
  }
  return 'pyodide';
}

/** 后端状态缓存（避免每次执行都探测） */
let backendStatusCache: BackendStatus | null = null;
let backendStatusPromise: Promise<BackendStatus> | null = null;

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

/**
 * 探测后端 Python 环境（带缓存）。
 * 强制刷新时传 force = true。
 */
export async function getBackendStatus(force = false): Promise<BackendStatus> {
  if (!force && backendStatusCache) return backendStatusCache;
  if (!force && backendStatusPromise) return backendStatusPromise;

  backendStatusPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/python/status`, {
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const status: BackendStatus = {
          ok: false,
          error: `后端返回 ${res.status}`,
        };
        backendStatusCache = status;
        return status;
      }
      const data = (await res.json()) as BackendStatus;
      backendStatusCache = data;
      return data;
    } catch (e) {
      const status: BackendStatus = {
        ok: false,
        error:
          e instanceof Error && e.name === 'TimeoutError'
            ? '探测超时（后端未启动？）'
            : e instanceof Error
              ? e.message
              : String(e),
      };
      backendStatusCache = status;
      return status;
    } finally {
      backendStatusPromise = null;
    }
  })();

  return backendStatusPromise;
}

/** 清空后端状态缓存 */
export function invalidateBackendStatus(): void {
  backendStatusCache = null;
}

/**
 * 在后端执行 Python 代码。
 */
export async function runInBackend(
  code: string,
  options: { setupCode?: string; timeoutMs?: number } = {},
): Promise<BackendRunResult> {
  try {
    const res = await fetch(`${API_BASE}/python/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        setupCode: options.setupCode,
        timeoutMs: options.timeoutMs,
      }),
      signal: AbortSignal.timeout((options.timeoutMs ?? 30_000) + 10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const hint =
        res.status === 403 || res.status >= 500 || res.status === 404
          ? ` ${BACKEND_UNAVAILABLE_HINT}`
          : '';
      return {
        ok: false,
        stdout: '',
        stderr: '',
        error: `本地 Python 后端返回 ${res.status}${text ? `：${text.slice(0, 200)}` : ''}。${hint}`.replace(/。\s*$/, '。'),
        images: [],
        durationMs: 0,
      };
    }
    return (await res.json()) as BackendRunResult;
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    const error =
      e instanceof Error && e.name === 'TimeoutError'
        ? `请求本地 Python 后端超时。${BACKEND_UNAVAILABLE_HINT}`
        : `无法连接本地 Python 后端（${detail}）。${BACKEND_UNAVAILABLE_HINT}`;
    return {
      ok: false,
      stdout: '',
      stderr: '',
      error,
      images: [],
      durationMs: 0,
    };
  }
}

/**
 * 统一的执行入口：自动选择 Pyodide 或后端。
 *
 * 返回统一结构，便于 UI 直接消费。
 */
export interface UnifiedRunResult {
  ok: boolean;
  runner: RunnerKind;
  stdout: string;
  stderr: string;
  error: string | null;
  images: { name: string; dataUrl: string }[];
  durationMs: number;
  /** Pyodide 专属：结构化结果（DataFrame / Series 等） */
  table?: TableData;
  valueText?: string;
  /** Pyodide 专属：结构化结果（DataFrame 等） */
  result?: unknown;
  /** Pyodide 专属：matplotlib 图片 */
  figures?: string[];
}

export async function runPythonSmart(
  code: string,
  options: {
    setupCode?: string;
    timeoutMs?: number;
    namespace?: string;
    allowedModules?: string[];
  } = {},
): Promise<UnifiedRunResult> {
  const kind = chooseRunner(`${options.setupCode ?? ''}\n${code}`);

  if (kind === 'pyodide') {
    // Pyodide 路径：setupCode 拼进代码前部（与判分器的语义一致）
    const fullCode = options.setupCode
      ? `${options.setupCode}\n\n${code}`
      : code;
    const r = await runInPyodide(fullCode, {
      namespace: options.namespace,
      timeoutMs: options.timeoutMs,
      allowedModules: options.allowedModules,
    });
    return {
      ok: r.ok,
      runner: 'pyodide',
      stdout: r.stdout ?? '',
      stderr: '',
      error: r.error ?? null,
      images: (r.images ?? []).map((f: string, i: number) => ({
        name: `figure-${i + 1}.png`,
        dataUrl: f.startsWith('data:') ? f : `data:image/png;base64,${f}`,
      })),
      durationMs: r.durationMs ?? 0,
      table: r.table,
      valueText: r.valueText,
      result: r.table ?? r.valueText,
      figures: r.images,
    };
  }

  // 后端路径：setupCode 由后端单独执行（不受限），用户代码在 allowedModules 约束下执行
  const guardedCode = wrapPythonWithModulePolicy(code, options.allowedModules);
  const r = await runInBackend(guardedCode, options);
  return {
    ok: r.ok,
    runner: 'backend',
    stdout: r.stdout,
    stderr: r.stderr,
    error: r.error,
    images: r.images,
    durationMs: r.durationMs,
  };
}

/** 供 UI 消费的 RunResult 映射（后端 stderr/错误/图片统一折算） */
export function toRunResult(r: UnifiedRunResult): RunResult & { images?: string[] } {
  const stderr = r.stderr.trim();
  let stdout = r.stdout;
  let error: string | undefined = r.error ?? undefined;
  if (stderr) {
    if (r.ok) stdout = [stdout, stderr].filter(Boolean).join('\n');
    else error = [error, stderr].filter(Boolean).join('\n');
  }
  if (!r.ok && !error) error = '执行失败';
  return {
    ok: r.ok,
    stdout,
    error,
    table: r.table,
    valueText: r.valueText,
    images: r.images.length
      ? r.images.map((img) => img.dataUrl.replace(/^data:image\/[^;]+;base64,/, ''))
      : r.figures,
    durationMs: r.durationMs,
  };
}

/**
 * 统一的判分入口。
 *
 * Pyodide 路径复用现有 judgePython；
 * 后端路径执行 setup + answer + tests，通过退出码判定。
 */
export async function judgeCodeSmart(
  exercise: { setupCode?: string; tests?: string; answer?: string; allowedModules?: string[] },
  userCode: string,
): Promise<{ ok: boolean; runner: RunnerKind; output: string }> {
  const probe = `${exercise.setupCode ?? ''}\n${userCode}\n${exercise.tests ?? ''}`;
  const kind = chooseRunner(probe);

  if (kind === 'pyodide') {
    const r = await judgePython(userCode, exercise.tests ?? '', {
      setupCode: exercise.setupCode,
      allowedModules: exercise.allowedModules,
      timeoutMs: 30_000,
    });
    const output = [
      ...(r.details ?? []).map(
        (d) => `${d.passed ? '✓' : '✗'} ${d.label}${d.actual ? ` (实际: ${d.actual})` : ''}`,
      ),
      r.error,
    ]
      .filter(Boolean)
      .join('\n');
    return { ok: r.passed, runner: 'pyodide', output };
  }

  // 后端：把 setup + 用户代码（受 allowedModules 约束）+ tests 拼成一个脚本，退出码 0 即通过
  const parts = [
    exercise.setupCode ?? '',
    wrapPythonWithModulePolicy(userCode, exercise.allowedModules),
    exercise.tests ?? '',
  ].filter(Boolean);
  const script = parts.join('\n\n');

  const r = await runInBackend(script, { timeoutMs: 60_000 });
  const output = [r.stdout, r.stderr, r.error].filter(Boolean).join('\n').trim();
  return { ok: r.ok, runner: 'backend', output };
}
