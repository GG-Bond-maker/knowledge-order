/**
 * 阶段 4 数据可视化（/course/viz）课程专项校验脚本
 *
 * 用法：
 *   node scripts/verify-viz-course.mjs                 # 校验 content-data/courses/viz.json
 *   node scripts/verify-viz-course.mjs --dir <目录>    # 校验目录下所有 ch*.json（及可选 capstone.json）
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findCurrencyDollarIssues } from './phase1-content-checks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dirIdx = args.indexOf('--dir');
const scratchDir = dirIdx >= 0 ? resolve(args[dirIdx + 1]) : null;

const pythonExeCandidates = [
  join(root, '.venv-pytorch', 'Scripts', 'python.exe'),
  join(root, '.venv', 'Scripts', 'python.exe'),
  'python',
  'python3',
];
const PYTHON_EXE = pythonExeCandidates.find((p) => (p.includes('/') || p.includes('\\') ? existsSync(p) : true));

const VALID_VIZ_SVGS = new Set([
  'visual-channels-rank',
  'mpl-anatomy',
  'bar-sort-vs-chaos',
  'pie-vs-hbar',
  'hist-bins-trap',
  'boxplot-anatomy',
  'overplotting-fix',
  'heatmap-matrix',
  'colormap-families',
  'data-ink-makeover',
  'misleading-traps',
  'gridspec-layout',
]);

const glossary = JSON.parse(readFileSync(join(root, 'content-data', 'glossary.json'), 'utf8'));
const glossaryIds = new Set((glossary.terms ?? []).map((t) => t.id));

let chapters = [];
let capstoneProject = null;
let targetLabel = '';

if (scratchDir) {
  if (!existsSync(scratchDir)) {
    console.error(`✗ 目录不存在：${scratchDir}`);
    process.exit(1);
  }
  const files = readdirSync(scratchDir).sort();
  const chFiles = files.filter((f) => /^ch\d+\.json$/i.test(f));
  if (chFiles.length === 0) {
    console.error(`✗ 目录中未找到任何 ch*.json：${scratchDir}`);
    process.exit(1);
  }
  chapters = chFiles.map((f) => JSON.parse(readFileSync(join(scratchDir, f), 'utf8')));
  if (files.includes('capstone.json')) {
    capstoneProject = JSON.parse(readFileSync(join(scratchDir, 'capstone.json'), 'utf8'));
  }
  targetLabel = `目录 ${scratchDir}（${chFiles.length} 章${capstoneProject ? ' + 结课项目' : ''}）`;
} else {
  const course = JSON.parse(readFileSync(join(root, 'content-data', 'courses', 'viz.json'), 'utf8'));
  chapters = course.chapters ?? [];
  capstoneProject = course.capstoneProject ?? null;
  targetLabel = `content-data/courses/viz.json（${chapters.length} 章${capstoneProject ? ' + 结课项目' : ''}）`;
}

const errors = [];
const warnings = [];
const seenIds = new Set();
const addUnique = (id, label) => {
  if (!id || typeof id !== 'string') {
    errors.push(`${label} 缺少合法 id`);
    return;
  }
  if (seenIds.has(id)) errors.push(`${label} id 重复：${id}`);
  seenIds.add(id);
};

function scanControls(val, path) {
  if (typeof val === 'string') {
    for (let i = 0; i < val.length; i += 1) {
      const code = val.charCodeAt(i);
      if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
        errors.push(`${path} 含非法 C0 控制字符 0x${code.toString(16)}`);
        break;
      }
    }
    return;
  }
  if (Array.isArray(val)) val.forEach((v, i) => scanControls(v, `${path}[${i}]`));
  else if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) scanControls(v, `${path}.${k}`);
  }
}

function checkMermaidSyntaxHazards(body, owner) {
  const lines = body.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i].trim();
    if (!ln || ln.startsWith('%%')) continue;
    if (/[A-Za-z0-9_]+"[^"]+\?"/.test(ln)) {
      errors.push(`${owner} mermaid 第 ${i + 1} 行疑似被 f-string 吞掉花括号：${ln}`);
    }
    const quotes = (ln.match(/"/g) || []).length;
    if (quotes % 2 !== 0) {
      errors.push(`${owner} mermaid 第 ${i + 1} 行引号未闭合：${ln}`);
    }
  }
}

function checkMarkdown(text, owner, isLesson = false) {
  for (const issue of findCurrencyDollarIssues(text)) {
    errors.push(`${owner} 货币/$ 风险：${issue}`);
  }
  if (isLesson) {
    for (let s = 1; s <= 10; s += 1) {
      const re = new RegExp(`^##\\s+${s}\\.\\s+\\S`, 'm');
      if (!re.test(text)) {
        errors.push(`${owner} 缺少标准章节标题 "## ${s}. ..."`);
      }
    }
    const hasDiagram =
      /<VizSvg\s+name="[^"]+"\s*\/>/.test(text) ||
      /<ChartTypeDemo\s*\/>/.test(text) ||
      /<FatTailDemo\s*\/>/.test(text) ||
      /<CorrelationDemo\s*\/>/.test(text) ||
      /```mermaid/i.test(text) ||
      /```step-trace/i.test(text);
    if (!hasDiagram) {
      errors.push(`${owner} 至少需要 1 张图解（VizSvg / 交互图 / mermaid / step-trace）`);
    }
  }
  for (const m of text.matchAll(/<Term\s+id="([^"]+)"[^>]*>([^<]*)<\/Term>/g)) {
    if (!glossaryIds.has(m[1])) {
      errors.push(`${owner} 引用了不存在的术语 id="${m[1]}"`);
    }
  }
  for (const m of text.matchAll(/<VizSvg\s+name="([^"]+)"\s*\/>/g)) {
    if (!VALID_VIZ_SVGS.has(m[1])) {
      errors.push(`${owner} 引用了未知的 VizSvg name="${m[1]}"`);
    }
  }
  for (const m of text.matchAll(/```(mermaid|step-trace)\s*\r?\n([\s\S]*?)```/gi)) {
    const kind = m[1].toLowerCase();
    const body = m[2];
    if (kind === 'mermaid') {
      if (!/^\s*%%\s*caption\s*:\s*\S/im.test(body)) {
        errors.push(`${owner} 的 mermaid 图解缺少 "%% caption:" 说明注释`);
      }
      if (!/^\s*%%\s*alt\s*:\s*\S/im.test(body)) {
        errors.push(`${owner} 的 mermaid 图解缺少 "%% alt:" 替代文本注释`);
      }
      checkMermaidSyntaxHazards(body, owner);
    } else if (kind === 'step-trace') {
      try {
        const spec = JSON.parse(body);
        if (!Array.isArray(spec.code) || spec.code.length === 0) {
          errors.push(`${owner} 的 step-trace 缺少非空 code 数组`);
        }
        if (!Array.isArray(spec.frames) || spec.frames.length === 0) {
          errors.push(`${owner} 的 step-trace 缺少非空 frames 数组`);
        } else {
          for (let i = 0; i < spec.frames.length; i += 1) {
            const ln = spec.frames[i]?.line;
            if (!Number.isInteger(ln) || ln < 1 || ln > (spec.code?.length ?? 0)) {
              errors.push(`${owner} 的 step-trace frames[${i}].line=${ln} 越界 (1..${spec.code?.length ?? 0})`);
            }
          }
        }
        if (!spec.caption?.trim()) errors.push(`${owner} 的 step-trace 缺少 caption`);
        if (!spec.alt?.trim()) errors.push(`${owner} 的 step-trace 缺少 alt`);
      } catch (e) {
        errors.push(`${owner} 的 step-trace JSON 解析失败：${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
}

const pyDemos = [];
const pyJudges = [];
const stats = { lessons: 0, exercises: 0, types: {}, singleDist: { A: 0, B: 0, C: 0, D: 0 }, projects: 0 };

for (const ch of chapters) {
  addUnique(ch.id, '章节');
  scanControls(ch, ch.id);
  const lessonIds = new Set();

  for (const l of ch.lessons ?? []) {
    addUnique(l.id, '小节');
    lessonIds.add(l.id);
    stats.lessons += 1;
    if (!l.content || l.content.trim().length < 400) {
      errors.push(`小节 ${l.id} 正文过短或为空`);
    } else {
      checkMarkdown(l.content, `小节 ${l.id}`, true);
    }
    const allDemos = l.demos ?? [];
    if (allDemos.length < 2) {
      errors.push(`小节 ${l.id} demos 少于 2 个（当前 ${allDemos.length}）`);
    }
    const pDemos = allDemos.filter((d) => d.lang === 'python');
    if (pDemos.length < 2) {
      errors.push(`小节 ${l.id} 至少需要 2 个可运行 Python demo（当前 ${pDemos.length}）`);
    }
    for (let i = 0; i < allDemos.length; i += 1) {
      if (!allDemos[i].title?.trim() || !allDemos[i].code?.trim()) {
        errors.push(`小节 ${l.id} demos[${i}] 缺少 title 或 code`);
      }
    }
    for (let i = 0; i < pDemos.length; i += 1) {
      pyDemos.push({ id: `${l.id}#pyDemo${i + 1}`, code: pDemos[i].code });
    }
    if (!Array.isArray(l.tips) || l.tips.length === 0) {
      warnings.push(`小节 ${l.id} 没有 tips`);
    } else {
      l.tips.forEach((t, ti) => {
        if (t?.text) checkMarkdown(t.text, `小节 ${l.id}.tips[${ti}]`);
      });
    }
  }

  const chSingleDist = { A: 0, B: 0, C: 0, D: 0 };
  let chSingleTotal = 0;

  for (const e of ch.exercises ?? []) {
    addUnique(e.id, '习题');
    stats.exercises += 1;
    stats.types[e.type] = (stats.types[e.type] ?? 0) + 1;

    if (!e.question?.trim()) errors.push(`习题 ${e.id} 缺少题干`);
    else checkMarkdown(e.question, `习题 ${e.id}.question`);
    if (!e.explanation?.trim()) errors.push(`习题 ${e.id} 缺少 explanation`);
    else checkMarkdown(e.explanation, `习题 ${e.id}.explanation`);

    if (!e.relatedLessonId || !lessonIds.has(e.relatedLessonId)) {
      errors.push(`习题 ${e.id} relatedLessonId 非法：${e.relatedLessonId}`);
    }
    if (
      !Array.isArray(e.hints) ||
      e.hints.length !== 3 ||
      e.hints.some((h) => typeof h !== 'string' || !h.trim() || h.length > 2000)
    ) {
      errors.push(`习题 ${e.id} hints 必须是 3 条非空且不超过 2000 字的字符串`);
    }

    if (e.type === 'single' || e.type === 'multiple') {
      if (!Array.isArray(e.options) || e.options.length < 2) {
        errors.push(`习题 ${e.id} 选项不足`);
      } else {
        for (const o of e.options) {
          if ('label' in o || typeof o.text !== 'string' || !o.text.trim()) {
            errors.push(`习题 ${e.id} 选项字段不合法（禁 label，需非空 text）`);
          }
          if (!/^[A-D]$/.test(o.value)) {
            errors.push(`习题 ${e.id} 选项 value 必须是大写 A-D，实际 ${o.value}`);
          }
        }
      }
      if (e.type === 'single') {
        if (!e.options?.some((o) => o.value === e.answer)) {
          errors.push(`习题 ${e.id} 单选答案 ${e.answer} 不在选项中`);
        } else {
          chSingleTotal += 1;
          chSingleDist[e.answer] = (chSingleDist[e.answer] ?? 0) + 1;
          stats.singleDist[e.answer] = (stats.singleDist[e.answer] ?? 0) + 1;
        }
      } else {
        if (!Array.isArray(e.answer) || e.answer.length === 0 || e.answer.some((a) => !e.options?.some((o) => o.value === a))) {
          errors.push(`习题 ${e.id} 多选答案非法`);
        }
      }
    } else if (e.type === 'judge') {
      if (typeof e.answer !== 'boolean') errors.push(`习题 ${e.id} 判断题 answer 必须是布尔值`);
    } else if (e.type === 'fill') {
      if (!Array.isArray(e.blanks) || e.blanks.length === 0 || e.blanks.some((b) => !Array.isArray(b) || b.length === 0)) {
        errors.push(`习题 ${e.id} 填空题 blanks 非法`);
      }
    } else if (e.type === 'code') {
      if (!e.answer?.trim()) errors.push(`编程题 ${e.id} 缺少 answer`);
      if (!e.tests?.trim()) errors.push(`编程题 ${e.id} 缺少 tests`);
      if (!e.starterCode?.trim() && e.starterCode !== '') errors.push(`编程题 ${e.id} 缺少 starterCode`);
      if (!e.expectedOutput?.trim()) errors.push(`编程题 ${e.id} 缺少 expectedOutput`);
      if (e.answer?.trim() && e.tests?.trim()) {
        pyJudges.push({
          id: e.id,
          kind: 'code',
          answer: e.answer,
          starterCode: e.starterCode ?? '',
          setupCode: e.setupCode ?? '',
          tests: e.tests,
        });
      }
    } else if (e.type === 'open') {
      if (!e.referenceAnswer?.trim() || !Array.isArray(e.rubric) || e.rubric.length === 0) {
        errors.push(`开放题 ${e.id} 缺少 referenceAnswer 或 rubric`);
      } else {
        for (let ri = 0; ri < e.rubric.length; ri += 1) {
          const item = e.rubric[ri];
          if (!item || typeof item !== 'object' || typeof item.point !== 'string' || typeof item.score !== 'number') {
            errors.push(`开放题 ${e.id} rubric[${ri}] 必须是 { point: string, score: number }`);
          }
        }
      }
    }
  }

  if (chSingleTotal >= 4) {
    for (const k of ['A', 'B', 'C', 'D']) {
      const ratio = chSingleDist[k] / chSingleTotal;
      if (ratio > 0.45) {
        errors.push(`章节 ${ch.id} 单选题选项 ${k} 占比过高：${chSingleDist[k]}/${chSingleTotal} (${(ratio * 100).toFixed(1)}%)`);
      }
    }
  }

  if (ch.miniProject) {
    const p = ch.miniProject;
    addUnique(p.id, '小项目');
    stats.projects += 1;
    if (!p.title || !p.summary || !p.requirements?.length || !p.acceptanceCriteria?.length || !p.referenceSolution?.trim()) {
      errors.push(`小项目 ${p.id} 必填字段缺失`);
    }
    if (p.lang === 'python' && p.tests?.trim()) {
      pyJudges.push({
        id: p.id,
        kind: 'project',
        answer: p.referenceSolution,
        starterCode: p.starterCode ?? '',
        setupCode: p.setupCode ?? '',
        tests: p.tests,
      });
    }
  }
}

if (capstoneProject) {
  const p = capstoneProject;
  addUnique(p.id, '结课项目');
  scanControls(p, p.id);
  stats.projects += 1;
  if (p.lang === 'python' && p.tests?.trim()) {
    pyJudges.push({
      id: p.id,
      kind: 'capstone',
      answer: p.referenceSolution,
      starterCode: p.starterCode ?? '',
      setupCode: p.setupCode ?? '',
      tests: p.tests,
    });
  }
}

const tmpDir = join(root, '.tmp-verify-viz');
mkdirSync(tmpDir, { recursive: true });
const payloadPath = join(tmpDir, 'payload.json');
const runnerPath = join(tmpDir, 'runner.py');

const PY_RUNNER = `
import ast, io, json, sys, contextlib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import numpy as np

with open(sys.argv[1], "r", encoding="utf-8") as f:
    data = json.load(f)

def _contains_assert(node):
    for child in ast.iter_child_nodes(node):
        if isinstance(child, ast.Assert):
            return True
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)):
            continue
        if _contains_assert(child):
            return True
    return False

def _classify_test(node):
    if isinstance(node, ast.Assert):
        return "assert"
    if isinstance(node, ast.Expr):
        v = node.value
        if isinstance(v, ast.Constant) and isinstance(v.value, str):
            return "setup"
        if isinstance(v, ast.Call) and isinstance(v.func, ast.Name) and v.func.id == "print":
            return "setup"
        return "expr"
    setup_types = (ast.Import, ast.ImportFrom, ast.Assign, ast.AnnAssign, ast.AugAssign,
                   ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Delete,
                   ast.Global, ast.Nonlocal, ast.Pass)
    if isinstance(node, setup_types):
        return "setup"
    compound_types = [ast.For, ast.AsyncFor, ast.While, ast.If, ast.With, ast.AsyncWith, ast.Try]
    try_star = getattr(ast, "TryStar", None)
    if try_star is not None:
        compound_types.append(try_star)
    match_type = getattr(ast, "Match", None)
    if match_type is not None:
        compound_types.append(match_type)
    if isinstance(node, tuple(compound_types)):
        return "compound" if _contains_assert(node) else "setup"
    return "setup"

def run_judge(user_code, tests, setup_code=""):
    plt.close("all")
    ns = {"__name__": "__main__"}
    details = []
    try:
        if setup_code:
            exec(setup_code, ns)
        tree = ast.parse(user_code, mode="exec")
        last = None
        body = tree.body
        if body and isinstance(body[-1], ast.Expr):
            last = body[-1]
            body = body[:-1]
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            if body:
                exec(compile(ast.Module(body=body, type_ignores=[]), "<solution>", "exec"), ns)
            last_val = eval(compile(ast.Expression(last.value), "<solution>", "eval"), ns) if last is not None else None
        if "out" not in ns:
            ns["out"] = last_val
        tests_tree = ast.parse(tests, mode="exec")
        for node in tests_tree.body:
            kind = _classify_test(node)
            if kind == "setup":
                exec(compile(ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                continue
            try:
                if kind == "assert":
                    exec(compile(ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                elif kind == "expr":
                    val = eval(compile(ast.Expression(node.value), "<test>", "eval"), ns)
                    if val is False:
                        raise AssertionError("False expr")
                else:
                    exec(compile(ast.Module(body=[node], type_ignores=[]), "<test>", "exec"), ns)
                details.append({"passed": True})
            except Exception as e:
                details.append({"passed": False, "error": f"{type(e).__name__}: {e}"[:300]})
        passed = len(details) > 0 and all(d["passed"] for d in details)
        return {"passed": passed, "details": details, "error": None if details else "no assertions"}
    except Exception as e:
        return {"passed": False, "details": details, "error": f"{type(e).__name__}: {e}"[:500]}
    finally:
        plt.close("all")

demo_results = []
for d in data["demos"]:
    plt.close("all")
    buf = io.StringIO()
    try:
        ns = {"__name__": "__main__"}
        with contextlib.redirect_stdout(buf):
            exec(compile(d["code"], d["id"], "exec"), ns)
        demo_results.append({"id": d["id"], "ok": True})
    except Exception as e:
        demo_results.append({"id": d["id"], "ok": False, "error": f"{type(e).__name__}: {e}"[:300]})
    finally:
        plt.close("all")

judge_results = []
for j in data["judges"]:
    ref = run_judge(j["answer"], j["tests"], j["setupCode"])
    starter = run_judge(j["starterCode"], j["tests"], j["setupCode"])
    empty = run_judge("", j["tests"], j["setupCode"])
    judge_results.append({
        "id": j["id"],
        "kind": j["kind"],
        "refPassed": ref["passed"],
        "refError": ref.get("error") or ("; ".join(d.get("error","") for d in ref["details"] if not d["passed"])[:300]),
        "starterPassed": starter["passed"],
        "emptyPassed": empty["passed"],
    })

print(json.dumps({
    "demos": demo_results,
    "judges": judge_results,
    "versions": {"matplotlib": matplotlib.__version__, "pandas": pd.__version__, "numpy": np.__version__}
}, ensure_ascii=False))
`;

let pyResult = { demos: [], judges: [], versions: {} };
try {
  writeFileSync(payloadPath, JSON.stringify({ demos: pyDemos, judges: pyJudges }), 'utf8');
  writeFileSync(runnerPath, PY_RUNNER, 'utf8');
  const raw = execFileSync(PYTHON_EXE, [runnerPath, payloadPath], {
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  pyResult = JSON.parse(raw);
} catch (e) {
  errors.push(`Python 执行器调用失败 (${PYTHON_EXE}): ${e instanceof Error ? e.message : String(e)}`);
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

let demoPass = 0;
for (const r of pyResult.demos) {
  if (r.ok) demoPass += 1;
  else errors.push(`Demo 执行失败 ${r.id}: ${r.error}`);
}

let refPass = 0;
let badLeak = 0;
for (const r of pyResult.judges) {
  if (r.refPassed) refPass += 1;
  else errors.push(`${r.kind} 参考答案未通过 ${r.id}: ${r.refError}`);
  if (r.starterPassed) {
    badLeak += 1;
    errors.push(`${r.kind} starterCode 竟通过了测试 ${r.id}`);
  }
  if (r.emptyPassed) {
    badLeak += 1;
    errors.push(`${r.kind} 空代码竟通过了测试 ${r.id}`);
  }
}

console.log(`\nViz 课程校验（matplotlib ${pyResult.versions?.matplotlib ?? '?'} / pandas ${pyResult.versions?.pandas ?? '?'}）：${targetLabel}`);
console.log(`  统计：${chapters.length} 章 · ${stats.lessons} 节 · ${stats.exercises} 题 · ${stats.projects} 个项目`);
console.log(`  题型：${JSON.stringify(stats.types)}`);
console.log(`  单选分布：${JSON.stringify(stats.singleDist)}`);
console.log(`  Python Demos：${demoPass}/${pyDemos.length} 通过`);
console.log(`  判题：参考答案 ${refPass}/${pyJudges.length} 通过，starter/空代码误过 ${badLeak} 题`);
if (warnings.length) {
  console.log(`  警告 (${warnings.length})：`);
  warnings.forEach((w) => console.log(`    ⚠ ${w}`));
}
if (errors.length) {
  console.log(`\n✗ 发现 ${errors.length} 个错误：`);
  errors.slice(0, 40).forEach((e) => console.log(`  - ${e}`));
  if (errors.length > 40) console.log(`  … 另有 ${errors.length - 40} 个`);
  process.exitCode = 1;
} else {
  console.log('\n✓ 全部结构、10 段模板、图解、术语、单选均衡与真实 Matplotlib 执行校验通过！');
}
