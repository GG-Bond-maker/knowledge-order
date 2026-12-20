/**
 * allowedModules 校验策略（纯函数，与 Python 侧 _da_is_module_allowed / _da_format_import_error 保持一致）。
 *
 * 语义：
 *  - allowed === undefined → 不限制；
 *  - allowed 为 [] → 不允许任何导入；
 *  - 非空列表 → 模块名 name 与某条规则 rule 满足任一：
 *      name === rule
 *      name.startsWith(rule + '.')   （允许规则的子模块，如 rule=urllib.parse 允许 urllib.parse.quote）
 *      rule.startsWith(name + '.')   （from <父包> import 子模块 时允许父包名）
 *
 * 另提供 wrapPythonWithModulePolicy：给本地后端执行路径生成“静态预检 + 运行时 __import__ 钩子”的包装代码，
 * 这样无需改动 POST /api/python/run 的契约也能让 allowedModules 在两条执行路径上同样生效。
 */

import { IMPORT_GUARD_CODE } from './pyodideHelper';

export type AllowedModules = string[] | undefined;

export function isModuleAllowed(name: string, allowed: AllowedModules): boolean {
  if (allowed === undefined) return true;
  const norm = name.trim();
  if (!norm) return false;
  return allowed.some((raw) => {
    const rule = String(raw ?? '').trim();
    if (!rule) return false;
    return norm === rule || norm.startsWith(`${rule}.`) || rule.startsWith(`${norm}.`);
  });
}

export function formatAllowedModulesError(allowed: AllowedModules, violations: string[]): string {
  const seen: string[] = [];
  for (const v of violations) {
    if (v && !seen.includes(v)) seen.push(v);
  }
  const bad = seen.join('、') || '未知模块';
  if (allowed !== undefined && allowed.length === 0) {
    return `本题不允许导入任何模块；检测到不允许的导入：${bad}`;
  }
  const list = (allowed ?? []).join('、');
  return `本题仅允许导入模块：${list}；检测到不允许的导入：${bad}`;
}

/** 把 JS 字符串 / 字符串数组转成合法的 Python 字面量（JSON 字面量与 Python 字面量兼容） */
function pyLiteral(value: string | string[]): string {
  return JSON.stringify(value);
}

/**
 * 生成带 allowedModules 校验的 Python 片段（供后端路径拼接进脚本）。
 * - allowed === undefined 时原样返回 code；
 * - 否则先对用户代码做静态 AST 预检，再在临时替换 builtins.__import__ 的钩子下执行用户代码；
 *   用户代码在调用方脚本的模块全局命名空间中执行，因此 out / 函数定义对后续测试脚本可见。
 */
export function wrapPythonWithModulePolicy(code: string, allowed: AllowedModules): string {
  if (allowed === undefined) return code;
  return [
    IMPORT_GUARD_CODE,
    `__da_user_code = ${pyLiteral(code)}`,
    `__da_allowed_modules = ${pyLiteral(allowed)}`,
    '_da_check_imports(__da_user_code, __da_allowed_modules)',
    '__da_user_ns = globals()',
    '__da_guard = _da_import_guard(__da_allowed_modules, __da_user_ns)',
    '__da_guard.__enter__()',
    'try:',
    '    exec(compile(__da_user_code, "<solution>", "exec"), globals())',
    'except BaseException as __da_exc:',
    '    __da_guard.__exit__(type(__da_exc), __da_exc, __da_exc.__traceback__)',
    '    raise',
    'else:',
    '    __da_guard.__exit__(None, None, None)',
    '',
  ].join('\n');
}
