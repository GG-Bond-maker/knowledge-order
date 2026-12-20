/**
 * Phase 3 批次 ③ 端到端：Pyodide Web Worker、超时熔断、AST 判分与 allowedModules。
 *
 * 用法：node scripts/e2e-pyodide-worker.mjs [baseUrl]
 * 默认 baseUrl = http://127.0.0.1:5175（Vite dev，真实加载 public/pyodide 本地运行时）
 *
 * 覆盖：
 *   - 正常执行 / 命名空间复用与隔离 / DataFrame 表格结果 / 阶段状态（就绪 → 超时后未加载 → 重启后就绪）
 *   - `while True: pass` 在 timeoutMs=1500 下约 1.5s 返回超时，且后续任务在新 Worker 上自动恢复正常
 *   - judgePython AST 边界：顶层 print 不计分、循环 / if / with 内 assert 计数、def 辅助函数、
 *     裸比较表达式为 False 判失败、空测试报错、out 回显
 *   - allowedModules：拒绝 os / 允许 math / [] 拒绝一切导入 / 静态拦截 __import__ 与 importlib /
 *     运行时钩子拦截 getattr(__builtins__, "__import__") / from urllib.parse import / 判分路径与 setup 不受限
 */
import { chromium } from 'playwright-core';

const base = process.argv[2] || 'http://127.0.0.1:5175';
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
};

try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });

  // 在页面里加载 pyodideRunner（Vite dev 直接提供 TS 模块）并暴露到 window 便于多次 evaluate
  await page.evaluate(async () => {
    const mod = await import('/src/engine/pyodideRunner.ts');
    window.__py = mod;
    window.__stages = [];
    mod.onPyodideStage((s) => window.__stages.push(s));
  });

  /* ───────────── 初始化与正常执行 ───────────── */
  const init = await page.evaluate(async () => {
    const t0 = performance.now();
    try {
      await window.__py.preloadPython();
      return { ok: true, ms: performance.now() - t0, stage: window.__py.getPyodideStage(), ready: window.__py.isPyodideReady() };
    } catch (e) {
      return { ok: false, err: String(e), stage: window.__py.getPyodideStage() };
    }
  }, null);
  check('preloadPython 在 Worker 中初始化成功', init.ok, `耗时 ${Math.round(init.ms)} ms${init.err ? ' / ' + init.err : ''}`);
  check('初始化后阶段为「就绪」且 isPyodideReady() 为 true', init.stage === '就绪' && init.ready === true, `stage=${init.stage}`);

  const normal = await page.evaluate(async () => {
    const r = await window.__py.runPython('print("hello worker")\n1 + 1', { namespace: 'ns_main' });
    const plain = Object.getPrototypeOf(r) === Object.prototype;
    return { ok: r.ok, stdout: r.stdout, valueText: r.valueText, error: r.error, durationMs: r.durationMs, plain };
  });
  check('runPython 正常执行：stdout 与末尾表达式回显', normal.ok && normal.stdout.includes('hello worker') && normal.valueText === '2', JSON.stringify({ stdout: normal.stdout, valueText: normal.valueText, error: normal.error }));
  check('runPython 返回值为纯 JS 对象（无 PyProxy）', normal.plain === true);

  const ns = await page.evaluate(async () => {
    const a = await window.__py.runPython('x = 41\nprint("set")', { namespace: 'ns_reuse' });
    const b = await window.__py.runPython('x + 1', { namespace: 'ns_reuse' });
    const c = await window.__py.runPython('x + 1', { namespace: 'ns_other' });
    await window.__py.runPython('y = 1', { namespace: 'ns_reset' });
    await window.__py.resetNamespace('ns_reset');
    const d = await window.__py.runPython('y', { namespace: 'ns_reset' });
    return { aOk: a.ok, bOk: b.ok, bVal: b.valueText, cOk: c.ok, cErr: c.error, dOk: d.ok, dErr: d.error };
  });
  check('命名空间复用：同名命名空间保留变量', ns.aOk && ns.bOk && ns.bVal === '42', `valueText=${ns.bVal}`);
  check('命名空间隔离：不同命名空间互不可见', ns.cOk === false && /NameError/.test(ns.cErr ?? ''), (ns.cErr ?? '').split('\n').pop());
  check('resetNamespace 清空命名空间', ns.dOk === false && /NameError/.test(ns.dErr ?? ''), (ns.dErr ?? '').split('\n').pop());

  const table = await page.evaluate(async () => {
    const r = await window.__py.runPython(
      "import pandas as pd\ndf = pd.DataFrame({'a': [1, 2], 'b': ['x', 'y']})\ndf",
      { namespace: 'ns_df' },
    );
    return { ok: r.ok, cols: r.table?.columns, rows: r.table?.rows?.length, valueText: r.valueText, error: r.error };
  });
  check(
    'DataFrame 结果结构化回传（table + shape）',
    table.ok && Array.isArray(table.cols) && table.cols.join(',') === 'a,b' && table.rows === 2 && /shape = 2 × 2/.test(table.valueText ?? ''),
    JSON.stringify(table),
  );

  /* ───────────── 超时熔断 ───────────── */
  const timeout = await page.evaluate(async () => {
    const t0 = performance.now();
    const r = await window.__py.runPython('while True:\n    pass', { namespace: 'ns_hang', timeoutMs: 1500 });
    const elapsed = performance.now() - t0;
    const stageAfterTimeout = window.__py.getPyodideStage();
    const after = await window.__py.runPython('print("alive")\n6 * 7', { namespace: 'ns_hang', timeoutMs: 30000 });
    return {
      ok: r.ok,
      error: r.error,
      elapsed,
      stageAfterTimeout,
      afterOk: after.ok,
      afterOut: after.stdout,
      afterVal: after.valueText,
      stageAfterRestart: window.__py.getPyodideStage(),
      stages: window.__stages.slice(),
    };
  });
  check(
    '死循环在 timeoutMs=1500 下被 terminate 熔断（约 1.5s 返回超时）',
    timeout.ok === false && /执行超时/.test(timeout.error ?? '') && timeout.elapsed >= 1400 && timeout.elapsed < 4000,
    `elapsed=${Math.round(timeout.elapsed)}ms / ${(timeout.error ?? '').slice(0, 60)}`,
  );
  check('超时后阶段回到「未加载」', timeout.stageAfterTimeout === '未加载', `stage=${timeout.stageAfterTimeout}`);
  check(
    '熔断后下一次任务在新 Worker 上自动重启并正常执行',
    timeout.afterOk && timeout.afterOut.includes('alive') && timeout.afterVal === '42' && timeout.stageAfterRestart === '就绪',
    JSON.stringify({ afterOk: timeout.afterOk, afterVal: timeout.afterVal, stage: timeout.stageAfterRestart }),
  );
  check(
    '阶段流转包含 就绪 → 未加载 → 重新加载 → 就绪',
    timeout.stages.includes('就绪') && timeout.stages.includes('未加载') && timeout.stages.lastIndexOf('就绪') > timeout.stages.indexOf('未加载'),
    timeout.stages.join(' → '),
  );

  /* ───────────── judgePython AST 边界 ───────────── */
  const judge = await page.evaluate(async () => {
    const j = (code, tests, opts) => window.__py.judgePython(code, tests, opts ?? {});
    return {
      printNotCounted: await j('x = 1', 'print("checking...")\nassert x == 1'),
      loopPass: await j('def f(n):\n    return n * 2', 'for i in range(3):\n    assert f(i) == i * 2'),
      loopFail: await j('def f(n):\n    return n * 2', 'for i in range(3):\n    assert f(i) == i * 3, "倍数错误"'),
      ifPass: await j('def f(n):\n    return n * 2', 'if True:\n    assert f(1) == 2'),
      ifFail: await j('def f(n):\n    return n * 2', 'if True:\n    assert f(1) == 3'),
      withPass: await j('def f(n):\n    return n * 2', 'import contextlib\nwith contextlib.nullcontext():\n    assert f(2) == 4'),
      withFail: await j('def f(n):\n    return n * 2', 'import contextlib\nwith contextlib.nullcontext():\n    assert f(2) == 5'),
      defHelper: await j('def f(n):\n    return n * 2', 'def helper():\n    assert f(1) == 2\nhelper()\nassert f(2) == 4'),
      exprFalse: await j('x = 1', 'x == 2'),
      exprTrue: await j('x = 1', 'x == 1'),
      emptyTests: await j('x = 1', 'y = 2\nprint(y)'),
      outEcho: await j('1 + 2', 'assert out == 3'),
      outAssigned: await j('out = [i * 2 for i in range(3)]', 'assert out == [0, 2, 4]'),
      outAssignedPrint: await j('out = 5\nprint(out)', 'assert out == 5'),
      mixed: await j('def f(n):\n    return n', 'assert f(1) == 1\nfor i in range(2):\n    assert f(i) == i\nassert f(3) == 4'),
      syntax: await j('def f(:', 'assert True'),
    };
  });
  check(
    'judge：顶层 print 不计入测试用例（仅 1 条 assert）',
    judge.printNotCounted.passed === true && judge.printNotCounted.details.length === 1,
    JSON.stringify(judge.printNotCounted.details),
  );
  check(
    'judge：for 循环内 assert 整条作为 1 个用例，全部通过',
    judge.loopPass.passed === true && judge.loopPass.details.length === 1,
    JSON.stringify(judge.loopPass.details),
  );
  check(
    'judge：for 循环内 assert 失败 → 该用例失败并带断言消息',
    judge.loopFail.passed === false && judge.loopFail.details.length === 1 && judge.loopFail.details[0].passed === false && (judge.loopFail.details[0].actual ?? '').includes('倍数错误'),
    JSON.stringify(judge.loopFail.details),
  );
  check('judge：if 内 assert 通过计 1 条', judge.ifPass.passed === true && judge.ifPass.details.length === 1, JSON.stringify(judge.ifPass.details));
  check('judge：if 内 assert 失败计 1 条失败', judge.ifFail.passed === false && judge.ifFail.details.length === 1 && judge.ifFail.details[0].passed === false, JSON.stringify(judge.ifFail.details));
  check('judge：with 内 assert 通过计 1 条', judge.withPass.passed === true && judge.withPass.details.length === 1, JSON.stringify(judge.withPass.details));
  check('judge：with 内 assert 失败计 1 条失败', judge.withFail.passed === false && judge.withFail.details.length === 1 && judge.withFail.details[0].passed === false, JSON.stringify(judge.withFail.details));
  check(
    'judge：def 辅助函数不计分，helper() 与顶层 assert 各计 1 条',
    judge.defHelper.passed === true && judge.defHelper.details.length === 2,
    JSON.stringify(judge.defHelper.details),
  );
  check('judge：裸比较表达式为 False 判失败', judge.exprFalse.passed === false && judge.exprFalse.details.length === 1 && judge.exprFalse.details[0].passed === false, JSON.stringify(judge.exprFalse.details));
  check('judge：裸比较表达式为 True 判通过', judge.exprTrue.passed === true && judge.exprTrue.details.length === 1, JSON.stringify(judge.exprTrue.details));
  check(
    'judge：没有可执行断言的测试脚本 → passed=false 且 error 提示',
    judge.emptyTests.passed === false && judge.emptyTests.details.length === 0 && (judge.emptyTests.error ?? '').includes('没有可执行的断言'),
    JSON.stringify(judge.emptyTests),
  );
  check('judge：用户代码末尾表达式写入 out', judge.outEcho.passed === true && judge.outEcho.details.length === 1, JSON.stringify(judge.outEcho.details));
  check(
    'judge：用户代码自己赋值 out（starter 以 out = ... 结尾）不被覆盖为 None',
    judge.outAssigned.passed === true && judge.outAssigned.details.length === 1,
    JSON.stringify(judge.outAssigned.details),
  );
  check(
    'judge：用户赋值 out 后再 print(out) 仍保留 out 变量',
    judge.outAssignedPrint.passed === true && judge.outAssignedPrint.details.length === 1,
    JSON.stringify(judge.outAssignedPrint.details),
  );
  check(
    'judge：混合测试脚本按源码顺序计数（2 通过 + 1 失败）',
    judge.mixed.passed === false && judge.mixed.details.length === 3 && judge.mixed.details.filter((d) => d.passed).length === 2,
    JSON.stringify(judge.mixed.details),
  );
  check('judge：用户代码语法错误 → error 含 SyntaxError', judge.syntax.passed === false && /SyntaxError/.test(judge.syntax.error ?? ''), (judge.syntax.error ?? '').split('\n').slice(-1)[0]);

  /* ───────────── allowedModules ───────────── */
  const allow = await page.evaluate(async () => {
    const run = (code, opts) => window.__py.runPython(code, { namespace: 'ns_allow', ...(opts ?? {}) });
    return {
      rejectOs: await run('import os\nos.getcwd()', { allowedModules: ['math'] }),
      allowMath: await run('import math\nprint(math.sqrt(16))', { allowedModules: ['math'] }),
      emptyReject: await run('import json', { allowedModules: [] }),
      dunderStatic: await run('__import__("os")', { allowedModules: ['math'] }),
      dynamicStatic: await run('n = "o" + "s"\n__import__(n)', { allowedModules: ['math'] }),
      importlibStatic: await run('import importlib\nimportlib.import_module("os")', { allowedModules: ['math'] }),
      runtimeHook: await run('imp = __import__\nimp("os")', { allowedModules: ['math'] }),
      evalBypass: await run('eval("__import__(\'os\')", {})', { allowedModules: ['math'] }),
      fromParent: await run('from urllib import parse\nprint(parse.quote("a b"))', { allowedModules: ['urllib.parse'] }),
      fromChild: await run('from urllib.parse import quote\nprint(quote("a b"))', { allowedModules: ['urllib.parse'] }),
      prefixReject: await run('import urllib.request', { allowedModules: ['urllib.parse'] }),
      htmlParser: await run('from html.parser import HTMLParser\nclass P(HTMLParser):\n    pass\nprint(P.__name__)', { allowedModules: ['html.parser'] }),
      collections: await run('from collections import Counter\nprint(Counter("aab").most_common(1))', { allowedModules: ['collections'] }),
      judgeReject: await window.__py.judgePython('import os\nx = 1', 'assert x == 1', { allowedModules: [] }),
      judgeAllow: await window.__py.judgePython('import math\nout = int(math.sqrt(16))', 'assert out == 4', { allowedModules: ['math'] }),
      judgeSetupFree: await window.__py.judgePython('x = 1', 'assert x == 1', { setupCode: 'import os\nhelper = 1', allowedModules: [] }),
      judgeTestsFree: await window.__py.judgePython('x = 1', 'import os\nassert x == 1 and os.name', { allowedModules: [] }),
    };
  });
  check(
    'allowedModules=["math"] 拒绝 import os 并给出中文提示',
    allow.rejectOs.ok === false && (allow.rejectOs.error ?? '').includes('本题仅允许导入模块：math') && (allow.rejectOs.error ?? '').includes('os'),
    (allow.rejectOs.error ?? '').slice(0, 80),
  );
  check('allowedModules=["math"] 允许 import math', allow.allowMath.ok === true && allow.allowMath.stdout.includes('4.0'), JSON.stringify({ ok: allow.allowMath.ok, stdout: allow.allowMath.stdout, error: allow.allowMath.error }));
  check(
    'allowedModules=[] 拒绝一切导入',
    allow.emptyReject.ok === false && (allow.emptyReject.error ?? '').includes('本题不允许导入任何模块'),
    (allow.emptyReject.error ?? '').slice(0, 80),
  );
  check('静态预检拦截 __import__("os")', allow.dunderStatic.ok === false && (allow.dunderStatic.error ?? '').includes('不允许的导入：os'), (allow.dunderStatic.error ?? '').slice(0, 80));
  check('静态预检拦截动态 __import__(变量)', allow.dynamicStatic.ok === false && (allow.dynamicStatic.error ?? '').includes('<动态导入>'), (allow.dynamicStatic.error ?? '').slice(0, 80));
  check(
    '静态预检拦截 importlib.import_module',
    allow.importlibStatic.ok === false && (allow.importlibStatic.error ?? '').includes('importlib'),
    (allow.importlibStatic.error ?? '').slice(0, 80),
  );
  check(
    '运行时 __import__ 钩子拦截 imp = __import__; imp("os")（静态检查无法识别）',
    allow.runtimeHook.ok === false && (allow.runtimeHook.error ?? '').includes('本题仅允许导入模块：math'),
    (allow.runtimeHook.error ?? '').slice(-90),
  );
  check(
    '运行时钩子拦截 eval("__import__(\'os\')", {}) 绕过尝试',
    allow.evalBypass.ok === false && (allow.evalBypass.error ?? '').includes('本题仅允许导入模块：math'),
    (allow.evalBypass.error ?? '').slice(-90),
  );
  check('from urllib import parse 在 ["urllib.parse"] 下允许', allow.fromParent.ok === true && allow.fromParent.stdout.includes('a%20b'), JSON.stringify({ ok: allow.fromParent.ok, error: allow.fromParent.error }));
  check('from urllib.parse import quote 在 ["urllib.parse"] 下允许', allow.fromChild.ok === true && allow.fromChild.stdout.includes('a%20b'), JSON.stringify({ ok: allow.fromChild.ok, error: allow.fromChild.error }));
  check('import urllib.request 在 ["urllib.parse"] 下被拒绝', allow.prefixReject.ok === false && (allow.prefixReject.error ?? '').includes('urllib.request'), (allow.prefixReject.error ?? '').slice(0, 80));
  check(
    '白名单模块的内部依赖导入不被误拦（html.parser / collections）',
    allow.htmlParser.ok === true && allow.htmlParser.stdout.includes('P') && allow.collections.ok === true && allow.collections.stdout.includes("'a', 2"),
    JSON.stringify({ html: allow.htmlParser.error ?? allow.htmlParser.stdout, col: allow.collections.error ?? allow.collections.stdout }),
  );
  check(
    '判分路径 allowedModules=[] 拒绝用户代码 import（error 含中文提示）',
    allow.judgeReject.passed === false && allow.judgeReject.details.length === 0 && (allow.judgeReject.error ?? '').includes('本题不允许导入任何模块'),
    JSON.stringify(allow.judgeReject).slice(0, 160),
  );
  check('判分路径 allowedModules=["math"] 允许 import math', allow.judgeAllow.passed === true, JSON.stringify(allow.judgeAllow));
  check('判分：setupCode 不受 allowedModules 限制', allow.judgeSetupFree.passed === true, JSON.stringify(allow.judgeSetupFree));
  check('判分：测试脚本自身不受 allowedModules 限制', allow.judgeTestsFree.passed === true, JSON.stringify(allow.judgeTestsFree));

  /* ───────────── 兼容层 getPyodide().runPythonAsync ───────────── */
  const compat = await page.evaluate(async () => {
    const py = await window.__py.getPyodide();
    const raw = await py.runPythonAsync('import json\njson.dumps({"ok": True, "n": 3})');
    const dictVal = await py.runPythonAsync('{"a": 1}');
    return { raw, dictVal };
  });
  check('getPyodide().runPythonAsync 返回 Python 结果值', compat.raw === '{"ok": true, "n": 3}' && compat.dictVal?.a === 1, JSON.stringify(compat));

  check('页面无未捕获异常', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

  const passed = checks.filter((c) => c.ok).length;
  console.log(`\nPyodide Worker 端到端：${passed}/${checks.length} 通过`);
  process.exitCode = passed === checks.length ? 0 : 1;
} finally {
  await browser.close();
}
