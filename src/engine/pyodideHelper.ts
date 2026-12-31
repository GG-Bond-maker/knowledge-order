/**
 * Pyodide Worker 内执行的 Python 辅助代码（以字符串形式注入 Worker 的 Python 全局命名空间）。
 *
 * 设计要点：
 * 1. 所有结果都在 Python 侧 json.dumps 成字符串再回传，JS 侧 JSON.parse 成纯对象后 postMessage，
 *    不再让 PyProxy 跨线程 / 长期滞留（避免代理泄漏）。
 * 2. 命名空间存放在 builtins._DA_NAMESPACES，同一 Worker 内按名称复用变量，reset 时清空。
 * 3. allowedModules 双层校验：执行前静态 AST 预检（含 __import__ / importlib.import_module 调用），
 *    执行期间临时替换 builtins.__import__ 拦截动态导入；语义与 src/engine/modulePolicy.ts 保持一致。
 * 4. 判分（_da_judge）按 AST 对测试脚本的顶层语句分类：assert / 裸表达式 / 含 assert 的复合语句
 *    才是测试用例；import、赋值、def、docstring、print(...) 等只作为准备语句执行、不计分。
 */

/** allowedModules 校验 + 运行时 __import__ 钩子（也用于后端执行路径的脚本前置代码） */
export const IMPORT_GUARD_CODE = String.raw`
import ast as _da_ast
import builtins as _da_builtins
import contextlib as _da_contextlib
import sys as _da_sys

_da_real_import = _da_builtins.__import__


def _da_is_module_allowed(name, allowed):
    """allowed 为 None 时不限制；否则按模块名 / 前缀 / 父包规则判断。"""
    if allowed is None:
        return True
    norm = str(name or "").strip()
    if not norm:
        return False
    for raw in allowed:
        rule = str(raw or "").strip()
        if not rule:
            continue
        if norm == rule or norm.startswith(rule + ".") or rule.startswith(norm + "."):
            return True
    return False


def _da_format_import_error(allowed, bad):
    seen = []
    for b in bad:
        if b and b not in seen:
            seen.append(b)
    bad_text = "、".join(seen) or "未知模块"
    if allowed is not None and len(allowed) == 0:
        return "本题不允许导入任何模块；检测到不允许的导入：" + bad_text
    return "本题仅允许导入模块：" + "、".join(str(a) for a in (allowed or [])) + "；检测到不允许的导入：" + bad_text


def _da_collect_imports(code):
    """静态收集代码引用的模块名；语法错误时返回 None（交给后续解析报错）。"""
    try:
        tree = _da_ast.parse(code, mode="exec")
    except SyntaxError:
        return None
    found = []

    def add(name):
        if name and name not in found:
            found.append(name)

    for node in _da_ast.walk(tree):
        if isinstance(node, _da_ast.Import):
            for alias in node.names:
                add(alias.name)
        elif isinstance(node, _da_ast.ImportFrom):
            if node.level and node.level > 0:
                add("." * node.level + (node.module or ""))
            else:
                add(node.module or "")
        elif isinstance(node, _da_ast.Call):
            fn = node.func
            is_dunder = isinstance(fn, _da_ast.Name) and fn.id == "__import__"
            is_importlib = (
                isinstance(fn, _da_ast.Attribute)
                and fn.attr == "import_module"
                and isinstance(fn.value, _da_ast.Name)
                and fn.value.id == "importlib"
            )
            if is_dunder or is_importlib:
                arg0 = node.args[0] if node.args else None
                if isinstance(arg0, _da_ast.Constant) and isinstance(arg0.value, str):
                    add(arg0.value)
                else:
                    add("<动态导入>")
    return found


def _da_check_imports(code, allowed):
    if allowed is None:
        return
    names = _da_collect_imports(code)
    if names is None:
        return
    bad = [n for n in names if not _da_is_module_allowed(n, allowed)]
    if bad:
        raise ImportError(_da_format_import_error(allowed, bad))


def _da_should_enforce(caller_globals, user_ns):
    """只约束用户代码自身发起的导入；白名单模块内部（含惰性）依赖导入放行。"""
    if user_ns is not None and caller_globals is user_ns:
        return True
    if caller_globals is None or not isinstance(caller_globals, dict):
        return True
    try:
        mod_name = caller_globals.get("__name__")
        mod = _da_sys.modules.get(mod_name) if isinstance(mod_name, str) else None
        return getattr(mod, "__dict__", None) is not caller_globals
    except Exception:  # noqa
        return True


@_da_contextlib.contextmanager
def _da_import_guard(allowed, user_ns=None):
    """执行期间临时替换 builtins.__import__，拦截绕过静态检查的动态导入。

    仅当导入由用户命名空间（user_ns）或非真实模块的 globals（如 eval 的自定义字典）发起时才校验；
    白名单模块在导入期或调用期对内部依赖的导入（如 urllib.parse → re、collections.most_common → heapq）放行。
    """
    if allowed is None:
        yield
        return
    real_import = _da_builtins.__import__

    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        if not _da_should_enforce(globals, user_ns):
            return real_import(name, globals, locals, fromlist, level)
        if level and level > 0:
            raise ImportError(_da_format_import_error(allowed, ["." * level + (name or "")]))
        if not _da_is_module_allowed(name, allowed):
            raise ImportError(_da_format_import_error(allowed, [name]))
        # 允许的模块：导入期间临时恢复原始 __import__，避免把模块自身依赖误判为用户导入
        _da_builtins.__import__ = real_import
        try:
            return real_import(name, globals, locals, fromlist, level)
        finally:
            _da_builtins.__import__ = guarded_import

    _da_builtins.__import__ = guarded_import
    try:
        yield
    finally:
        _da_builtins.__import__ = real_import
`;

/** 主辅助代码：结果捕获、表格转换、画布输出、判分与请求处理 */
export const HELPER_CODE =
  String.raw`
import sys, io, json, traceback, base64
` +
  IMPORT_GUARD_CODE +
  String.raw`

_da_datetime = _da_real_import("datetime")

_DA_STATE = {"stdout": "", "stderr": "", "table": None, "value": None}


def _da_to_jsonable(obj, depth=0):
    """把 Python 对象转成可 JSON 序列化的结构，供前端渲染。"""
    if depth > 6:
        return str(obj)
    try:
        _np = _da_real_import("numpy")
        _pd = _da_real_import("pandas")
    except Exception:  # noqa
        _np = None
        _pd = None

    if obj is None or isinstance(obj, (bool, str, int)):
        return obj
    if isinstance(obj, float):
        if obj != obj or obj in (float("inf"), float("-inf")):
            return str(obj)
        return obj
    if _pd is not None and isinstance(obj, _pd.DataFrame):
        df = obj
        if len(df.index.names) > 1 or (df.index.name is not None and df.index.name not in (None,)):
            cols = ([""] if df.index.name is None else [str(df.index.name)]) + [str(c) for c in df.columns]
            rows = []
            for idx, row in df.iterrows():
                idx_val = idx if not isinstance(idx, tuple) else idx
                rows.append([_da_scalar(idx_val)] + [_da_scalar(v) for v in row.tolist()])
        else:
            cols = [str(c) for c in df.columns]
            rows = [[_da_scalar(v) for v in r] for r in df.to_numpy().tolist()]
        dtypes = [str(t) for t in df.dtypes.tolist()]
        return {"__table__": True, "columns": cols, "rows": rows, "dtypes": dtypes,
                "shape": list(df.shape)}
    if _pd is not None and isinstance(obj, _pd.Series):
        return {"__series__": True, "name": str(obj.name), "values": [_da_scalar(v) for v in obj.tolist()],
                "index": [_da_scalar(i) for i in obj.index.tolist()], "dtype": str(obj.dtype)}
    if _np is not None and isinstance(obj, _np.ndarray):
        return {"__ndarray__": True, "shape": list(obj.shape), "values": _da_to_jsonable(obj.tolist(), depth + 1)}
    if _np is not None and isinstance(obj, _np.generic):
        return _da_scalar(obj)
    if isinstance(obj, (list, tuple)):
        return [_da_to_jsonable(x, depth + 1) for x in obj]
    if isinstance(obj, dict):
        return {str(k): _da_to_jsonable(v, depth + 1) for k, v in obj.items()}
    if isinstance(obj, (set, frozenset)):
        return [_da_to_jsonable(x, depth + 1) for x in obj]
    return str(obj)


def _da_scalar(v):
    try:
        _np = _da_real_import("numpy")
        _pd = _da_real_import("pandas")
        if _pd is not None and v is _pd.NA:
            return None
        if _pd is not None and v is _pd.NaT:
            return None
        if _np is not None and isinstance(v, _np.generic):
            v = v.item()
    except Exception:  # noqa
        pass
    if v is None:
        return None
    if isinstance(v, float):
        if v != v:
            return None
        return round(v, 10)
    if isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, (_da_datetime.date, _da_datetime.datetime, _da_datetime.timedelta)):
        return str(v)
    if isinstance(v, (list, tuple)):
        return [_da_scalar(x) for x in v]
    return str(v)


def _da_capture_images():
    imgs = []
    try:
        plt = sys.modules.get("matplotlib.pyplot")
        if plt is not None:
            for num in plt.get_fignums():
                fig = plt.figure(num)
                buf = io.BytesIO()
                fig.savefig(buf, format="png", bbox_inches="tight", dpi=90)
                imgs.append(base64.b64encode(buf.getvalue()).decode())
            plt.close("all")
    except Exception:  # noqa
        pass
    return imgs


async def _da_execute(user_code, namespace, allow_import=True, allowed_modules=None, max_stdout=200000):
    """执行用户代码，返回 dict。"""
    out_buf = io.StringIO()
    err_buf = io.StringIO()
    result = {"ok": True, "stdout": "", "stderr": "", "table": None, "value": None, "error": None,
              "images": []}

    if allowed_modules is None and not allow_import:
        # 训练场模式：禁止导入常见危险模块（旧行为，保持兼容）
        ns_builtins = dict(_da_builtins.__dict__)
        real_import = _da_builtins.__import__
        BLOCKED = {"os", "sys", "subprocess", "socket", "shutil", "pathlib", "ctypes", "requests",
                   "urllib", "http", "importlib", "multiprocessing", "threading", "builtins", "io"}

        def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
            root = name.split(".")[0]
            if root in BLOCKED:
                raise ImportError(f"[训练场] 出于安全限制，不允许导入 {name}")
            return real_import(name, globals, locals, fromlist, level)

        ns_builtins["__import__"] = guarded_import
        namespace["__builtins__"] = ns_builtins

    try:
        tree = _da_ast.parse(user_code, mode="exec")
    except SyntaxError as e:  # noqa
        result["ok"] = False
        result["error"] = f"SyntaxError: {e.msg} (第 {e.lineno} 行)"
        result["stdout"] = ""
        return result

    if allowed_modules is not None:
        try:
            _da_check_imports(user_code, allowed_modules)
        except ImportError as e:
            result["ok"] = False
            result["error"] = f"ImportError: {e}"
            result["stdout"] = ""
            return result

    # 拆分最后一条表达式语句，以便回显
    last_expr = None
    body = tree.body
    if body and isinstance(body[-1], _da_ast.Expr):
        last_expr = body[-1]
        body = body[:-1]

    try:
        with _da_contextlib.redirect_stdout(out_buf), _da_contextlib.redirect_stderr(err_buf), _da_import_guard(allowed_modules, namespace):
            if body:
                exec(compile(_da_ast.Module(body=body, type_ignores=[]), "<cell>", "exec"), namespace)
            if last_expr is not None:
                val = eval(compile(_da_ast.Expression(last_expr.value), "<cell>", "eval"), namespace)
                result["value_raw"] = _da_to_jsonable(val)
                if val is not None:
                    if hasattr(val, "_repr_html_") or type(val).__name__ in ("DataFrame", "Series", "Styler"):
                        result["table"] = _da_to_jsonable(val)
                    else:
                        result["value"] = _da_to_jsonable(val)
        result["images"] = _da_capture_images()
    except Exception as e:  # noqa
        result["ok"] = False
        tb = traceback.format_exc()
        # 精简 traceback：去掉本辅助函数自身的两帧
        lines = [l for l in tb.splitlines() if "exec(compile" not in l and "eval(compile" not in l]
        result["error"] = "\n".join(lines)[-4000:]
    result["stdout"] = out_buf.getvalue()[:max_stdout]
    result["stderr"] = err_buf.getvalue()[:max_stdout]
    return result


def _da_contains_assert(node):
    """判断复合语句子树是否包含 assert（不进入嵌套函数 / 类 / lambda 体）。"""
    for child in _da_ast.iter_child_nodes(node):
        if isinstance(child, _da_ast.Assert):
            return True
        if isinstance(child, (_da_ast.FunctionDef, _da_ast.AsyncFunctionDef, _da_ast.ClassDef, _da_ast.Lambda)):
            continue
        if _da_contains_assert(child):
            return True
    return False


def _da_classify_test(node):
    """把测试脚本的顶层语句分类：'assert' | 'expr' | 'compound' | 'setup'。"""
    if isinstance(node, _da_ast.Assert):
        return "assert"
    if isinstance(node, _da_ast.Expr):
        v = node.value
        if isinstance(v, _da_ast.Constant) and isinstance(v.value, str):
            return "setup"
        if isinstance(v, _da_ast.Call) and isinstance(v.func, _da_ast.Name) and v.func.id == "print":
            return "setup"
        return "expr"
    setup_types = (_da_ast.Import, _da_ast.ImportFrom, _da_ast.Assign, _da_ast.AnnAssign, _da_ast.AugAssign,
                   _da_ast.FunctionDef, _da_ast.AsyncFunctionDef, _da_ast.ClassDef, _da_ast.Delete,
                   _da_ast.Global, _da_ast.Nonlocal, _da_ast.Pass)
    if isinstance(node, setup_types):
        return "setup"
    compound_types = [_da_ast.For, _da_ast.AsyncFor, _da_ast.While, _da_ast.If, _da_ast.With,
                      _da_ast.AsyncWith, _da_ast.Try]
    try_star = getattr(_da_ast, "TryStar", None)
    if try_star is not None:
        compound_types.append(try_star)
    match_type = getattr(_da_ast, "Match", None)
    if match_type is not None:
        compound_types.append(match_type)
    if isinstance(node, tuple(compound_types)):
        return "compound" if _da_contains_assert(node) else "setup"
    return "setup"


def _da_judge(user_code, tests, setup_code="", allowed_modules=None):
    """判分：setup 不受限执行；用户代码在 allowedModules 约束下执行；测试按 AST 分类逐条计分。"""
    out = {"passed": False, "details": [], "error": None}
    ns = {"__name__": "__main__"}
    try:
        if setup_code:
            exec(setup_code, ns)
        tree = _da_ast.parse(user_code, mode="exec")
        last = None
        body = tree.body
        if body and isinstance(body[-1], _da_ast.Expr):
            last = body[-1]
            body = body[:-1]
        if allowed_modules is not None:
            _da_check_imports(user_code, allowed_modules)
        with _da_import_guard(allowed_modules, ns):
            if body:
                exec(compile(_da_ast.Module(body=body, type_ignores=[]), "<solution>", "exec"), ns)
            _last_val = eval(compile(_da_ast.Expression(last.value), "<solution>", "eval"), ns) if last is not None else None
            # 末尾表达式的值写入 out；但用户代码自己已经赋值 out（如 starterCode 以 out = [...] 结尾）时不覆盖
            if "out" not in ns:
                ns["out"] = _last_val
        tests_tree = _da_ast.parse(tests, mode="exec")
        n = 0
        for node in tests_tree.body:
            kind = _da_classify_test(node)
            if kind == "setup":
                exec(compile(_da_ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                continue
            n += 1
            label = f"测试 {n}"
            try:
                if kind == "assert":
                    exec(compile(_da_ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                elif kind == "expr":
                    val = eval(compile(_da_ast.Expression(node.value), "<test>", "eval"), ns)
                    if val is False:
                        raise AssertionError("表达式结果为 False：" + _da_ast.unparse(node)[:200])
                else:
                    exec(compile(_da_ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                out["details"].append({"label": label, "passed": True})
            except AssertionError as e:  # noqa
                out["details"].append({"label": label, "passed": False,
                                       "actual": str(e)[:500] if str(e) else "断言失败"})
            except Exception as e:  # noqa
                out["details"].append({"label": label, "passed": False,
                                       "actual": f"{type(e).__name__}: {e}"[:500]})
        out["passed"] = len(out["details"]) > 0 and all(d["passed"] for d in out["details"])
        if not out["details"]:
            out["error"] = "测试脚本中没有可执行的断言"
    except Exception:  # noqa
        out["error"] = traceback.format_exc()[-3000:]
    finally:
        try:
            _plt = sys.modules.get("matplotlib.pyplot")
            if _plt is not None:
                _plt.close("all")
        except Exception:  # noqa
            pass
    return json.dumps(out, ensure_ascii=False, default=str)


def _da_get_namespace(name):
    _all = getattr(_da_builtins, "_DA_NAMESPACES", None)
    if _all is None:
        _all = {}
        _da_builtins._DA_NAMESPACES = _all
    if name not in _all:
        _all[name] = {"__name__": "__main__"}
    return _all[name]


async def _da_handle_run(payload_json):
    p = json.loads(payload_json)
    ns = _da_get_namespace(p.get("namespace") or "default")
    res = await _da_execute(p.get("code") or "", ns,
                            allow_import=p.get("allowImport") is not False,
                            allowed_modules=p.get("allowedModules"))
    return json.dumps(res, ensure_ascii=False, default=str)


def _da_handle_judge(payload_json):
    p = json.loads(payload_json)
    return _da_judge(p.get("code") or "", p.get("tests") or "", p.get("setupCode") or "",
                     p.get("allowedModules"))


def _da_handle_reset(payload_json):
    p = json.loads(payload_json)
    _all = getattr(_da_builtins, "_DA_NAMESPACES", None)
    if _all is not None:
        _all.pop(p.get("namespace") or "", None)
    return "true"
`;

/** pandas / matplotlib 运行环境设置（numpy / pandas / matplotlib 安装完成后执行） */
export const PANDAS_SETUP_CODE = String.raw`
import pandas as pd, numpy as np
pd.set_option("display.max_rows", 200)
pd.set_option("display.max_columns", 60)
pd.set_option("display.width", 160)
pd.set_option("display.unicode.east_asian_width", True)
try:
    import matplotlib
    matplotlib.use("Agg")
except Exception:
    pass
`;
