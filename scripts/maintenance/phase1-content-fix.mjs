/**
 * Phase 1 批量内容修复脚本（一次性、可复跑、默认 dry-run）。
 *
 * 用法：
 *   node scripts/maintenance/phase1-content-fix.mjs --dry-run
 *   node scripts/maintenance/phase1-content-fix.mjs --apply
 *   node scripts/maintenance/phase1-content-fix.mjs --apply --only=ts,json,b9,prereq,currency
 *   node scripts/maintenance/phase1-content-fix.mjs --dry-run --only=b5
 *
 * 阶段：
 *   ts       B7: 修复 TS 课程源码中单反斜杠 LaTeX 命令/标点与字面控制字符
 *   json     B7: 修复仅以 JSON 为数据源的课程（真实控制字符还原为 LaTeX 命令）
 *   b9       B9: 修复 26 个错位 demo（lang 中文说明 / code 标题）
 *   prereq   B11: ml-math / ml-python-data prerequisites
 *   currency B7: 16 行货币/Excel 单元格 $ 转义为 \$（JS 源码写 \\$）
 *   b5       B5: 将 JSON 侧已修复的换行字段回写到 TS 源码（viz/deep-learning/llm-b1）
 *
 * 说明：脚本默认只打印统计与 diff 抽样，传入 --apply 才落盘。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { build } from 'esbuild';

const BS = String.fromCharCode(92);
const DBS = BS + BS;
const ROOT = process.cwd();

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const onlyArg = args.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean) : null;
const enabled = (stage) => !ONLY || ONLY.includes(stage);

const COMMANDS = new Set([
  'alpha', 'approx', 'angle', 'arg', 'argmax', 'argmin', 'ast', 'atop', 'aleph', 'approxeq', 'arrow',
  'beta', 'bar', 'begin', 'big', 'bigg', 'Big', 'Bigg', 'bigcup', 'bigcap', 'bigoplus', 'bigotimes',
  'bigvee', 'bigwedge', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl', 'Biggr',
  'boldsymbol', 'mathbf', 'mathcal', 'mathbb', 'mathfrak', 'mathit', 'mathnormal', 'mathrm', 'mathscr',
  'mathsf', 'mathtt', 'bm', 'bmod', 'binom', 'bmatrix', 'boxed', 'bullet', 'backslash', 'bf', 'bold',
  'frac', 'forall', 'flat', 'frown',
  'gamma', 'ge', 'geq', 'gg', 'gets', 'hat', 'hbar', 'hline', 'hspace',
  'infty', 'int', 'iota', 'in', 'iff', 'implies', 'item', 'imath',
  'kappa', 'ket', 'ker', 'lambda', 'left', 'langle', 'lceil', 'lfloor', 'le', 'leq', 'log', 'lim',
  'limsup', 'liminf', 'll', 'ldots', 'lvert', 'lVert', 'lbrace', 'lbrack', 'longrightarrow', 'leftarrow',
  'leftrightarrow', 'Longrightarrow', 'Leftarrow', 'Leftrightarrow',
  'mu', 'mid', 'max', 'min', 'mp', 'mapsto', 'pmod', 'mod', 'nabla', 'neq', 'ne', 'nu', 'not', 'notin',
  'ni', 'newcommand', 'newline', 'norm', 'nRightarrow', 'nrightarrow', 'nleftrightarrow', 'nmid',
  'parallel', 'partial', 'pi', 'pm', 'prod', 'propto', 'phi', 'varphi', 'psi', 'prime', 'perp',
  'quad', 'qquad',
  'rho', 'right', 'rightarrow', 'rangle', 'rceil', 'rfloor', 'rbrace', 'rbrack', 'rVert', 'rvert', 'rm',
  'Rightarrow',
  'sigma', 'sum', 'sqrt', 'sim', 'simeq', 'subset', 'subseteq', 'supset', 'supseteq', 'succ', 'space',
  'theta', 'text', 'times', 'tau', 'tilde', 'tfrac', 'to', 'top', 'tanh', 'tan', 'triangle', 'therefore',
  'tiny', 'tt', 'textbf', 'textit', 'textrm', 'textcolor', 'textstyle', 'tag', 'tbinom', 'triangleq',
  'triangleright', 'triangledown',
  'upsilon', 'uparrow', 'updownarrow', 'underbrace', 'underline', 'unlhd',
  'varnothing', 'varepsilon', 'vartheta', 'vdots', 'vert', 'Vert', 'vee', 'vdash', 'vec', 'varrho',
  'varsigma', 'wedge', 'widehat', 'widetilde', 'xi', 'zeta', 'cdots', 'ddots', 'dfrac', 'dbinom',
  'cdot', 'cdots', 'vdots', 'ddots', 'ldots', 'dots', 'displaystyle', 'det', 'deg', 'dagger', 'div', 'downarrow', 'delta', 'ddot', 'dot', 'ell', 'emptyset',
  'equiv', 'end', 'exists', 'exp', 'epsilon', 'eta', 'odot', 'oplus', 'otimes', 'oint', 'operatorname',
  'overline', 'overbrace', 'overrightarrow', 'overset', 'underset',
  'omega', 'Omega', 'Delta', 'Gamma', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi',
  'omicron', 'varpi', 'chi', 'Longleftrightarrow', 'Longleftarrow', 'longleftarrow', 'longleftrightarrow',
  'longmapsto', 'impliedby', 'models', 'dashv', 'Vdash', 'bot', 'nexists', 'neg', 'lnot', 'land', 'lor',
  'ominus', 'oslash', 'setminus', 'smallsetminus', 'uplus', 'sqcup', 'sqcap', 'star', 'circ', 'diamond',
  'wr', 'ddagger', 'amalg', 'coprod', 'iint', 'iiint', 'bigodot', 'biguplus', 'bigsqcup', 'dddot', 'check',
  'breve', 'acute', 'grave', 'mathring', 'overleftarrow', 'overleftrightarrow', 'stackrel', 'limits',
  'nolimits', 'scriptstyle', 'scriptscriptstyle', 'textsf', 'texttt', 'textnormal', 'color', 'fbox',
  'framebox', 'phantom', 'hphantom', 'vphantom', 'enspace', 'thinspace', 'negthinspace', 'vspace', 'hfill',
  'vfill', 'linebreak', 'bigm', 'Bigm', 'biggm', 'Biggm', 'middle', 'slash', 'sin', 'cos', 'cot', 'sec',
  'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'coth', 'ln', 'lg', 'sup', 'inf', 'dim', 'gcd',
  'lcm', 'cong', 'asymp', 'doteq', 'prec', 'preceq', 'succeq', 'lesssim', 'gtrsim', 'leqslant', 'geqslant',
  'lt', 'gt', 'lll', 'ggg', 'Pr',
]);

const PUNCT = new Set([';', '%', '|']);
const LETTER = { 7: 'a', 8: 'b', 9: 't', 11: 'v', 12: 'f', 13: 'r' };

function writeMaybe(file, next, apply) {
  const prev = fs.readFileSync(file, 'utf8');
  if (prev === next) return false;
  if (apply) fs.writeFileSync(file, next, 'utf8');
  return true;
}

function lineOf(src, pos) {
  let line = 1;
  for (let i = 0; i < pos && i < src.length; i++) if (src.charCodeAt(i) === 10) line++;
  return line;
}

function short(s, n = 100) {
  const t = String(s).replace(/\r/g, '\\r').replace(/\n/g, '\\n');
  return t.length > n ? t.slice(0, n) + '…' : t;
}

/* ------------------------------------------------------------------ */
/* B7: TS 源码单反斜杠 LaTeX 修复 + 字面控制字符修复                   */
/* ------------------------------------------------------------------ */
const TS_B7_FILES = [
  'src/content/chapters/llm-a1-c13.ts',
  'src/content/chapters/llm-a1-c15.ts',
  'src/content/chapters/quant-xquant/c1.ts',
  'src/content/chapters/quant-xquant/c3.ts',
  'src/content/chapters/quant-xquant/c5.ts',
  'src/content/chapters/quant-xquant/c10.ts',
  'src/content/chapters/paper-theory2.ts',
  'src/content/chapters/quant/quant-math.ts',
];

function literalSegments(sf) {
  const segs = [];
  function visit(node) {
    const k = node.kind;
    if (k === ts.SyntaxKind.StringLiteral || k === ts.SyntaxKind.NoSubstitutionTemplateLiteral) {
      segs.push([node.getStart(sf) + 1, node.getEnd() - 1]);
    } else if (k === ts.SyntaxKind.TemplateHead || k === ts.SyntaxKind.TemplateMiddle) {
      segs.push([node.getStart(sf) + 1, node.getEnd() - 2]);
    } else if (k === ts.SyntaxKind.TemplateTail) {
      segs.push([node.getStart(sf) + 1, node.getEnd() - 1]);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  return segs;
}

function stageTs() {
  console.log('\n=== [ts] B7 TS 源码 LaTeX 转义修复 ===');
  let total = 0;
  for (const file of TS_B7_FILES) {
    const src = fs.readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
    const inserts = [];
    const samples = [];
    let cmdCount = 0;
    let punctCount = 0;
    for (const [a, b] of literalSegments(sf)) {
      const raw = src.slice(a, b);
      for (let i = 0; i < raw.length; i++) {
        if (raw[i] !== BS) continue;
        let n = 0;
        let j = i - 1;
        while (j >= 0 && raw[j] === BS) {
          n++;
          j--;
        }
        if (n % 2 === 1) continue; // 已经是 \\ 转义
        const next = raw[i + 1];
        if (!next) continue;
        if (PUNCT.has(next)) {
          inserts.push(a + i);
          punctCount++;
          if (samples.length < 4) {
            samples.push({ line: lineOf(src, a + i), kind: 'punct', text: src.slice(Math.max(0, a + i - 25), a + i + 30).replace(/\r?\n/g, ' ') });
          }
          i += 1;
          continue;
        }
        if (/[A-Za-z]/.test(next)) {
          let w = i + 1;
          while (w < raw.length && /[A-Za-z]/.test(raw[w])) w++;
          const word = raw.slice(i + 1, w);
          if (COMMANDS.has(word)) {
            inserts.push(a + i);
            cmdCount++;
            if (samples.length < 4) {
              samples.push({ line: lineOf(src, a + i), kind: 'cmd', text: src.slice(Math.max(0, a + i - 25), a + i + 32).replace(/\r?\n/g, ' ') });
            }
          }
          i = w - 1;
        }
      }
    }
    if (!inserts.length) {
      console.log(`  - ${file}: 0 处（已修复或无需修改）`);
      continue;
    }
    // 应用时从后往前插入一个反斜杠
    let next = src;
    for (const pos of [...inserts].sort((x, y) => y - x)) next = next.slice(0, pos) + BS + next.slice(pos);
    writeMaybe(file, next, APPLY);
    total += inserts.length;
    console.log(`  - ${file}: ${inserts.length} 处 (cmd ${cmdCount} / punct ${punctCount}) -> 源码单反斜杠改双反斜杠`);
    for (const s of samples) console.log(`      L${s.line} ${s.kind}: ${s.text}`);
  }

  // 字面控制字符：llm-b4b.ts 9 个 \x08 + "oxed"；quant-backtest.ts 1 行内 2 个字面 Tab
  {
    const file = 'src/content/chapters/llm-b4b.ts';
    const src = fs.readFileSync(file, 'utf8');
    const old = String.fromCharCode(8) + 'oxed';
    const count = src.split(old).length - 1;
    if (count) {
      const next = src.split(old).join(DBS + 'boxed');
      writeMaybe(file, next, APPLY);
      total += count;
      console.log(`  - ${file}: 字面退格字符 \\x08+oxed ${count} 处 -> \\\\boxed`);
      console.log(`      before: ${JSON.stringify(old)}  after: ${JSON.stringify(DBS + 'boxed')}`);
    } else {
      console.log(`  - ${file}: 0 处字面控制字符（已修复）`);
    }
  }
  {
    const file = 'src/content/chapters/quant/quant-backtest.ts';
    const src = fs.readFileSync(file, 'utf8');
    const TAB = String.fromCharCode(9);
    const old = `$$HWM_t = max_{${TAB}au le t} V_${TAB}au$$`;
    const neu = `$$HWM_t = max_{${DBS}tau ${DBS}le t} V_${DBS}tau$$`;
    const count = src.split(old).length - 1;
    if (count) {
      writeMaybe(file, src.split(old).join(neu), APPLY);
      total += count;
      console.log(`  - ${file}: 字面 Tab 损坏公式 ${count} 行 -> 还原 \\tau / \\le`);
      console.log(`      before: ${JSON.stringify(old)}`);
      console.log(`      after : ${JSON.stringify(neu)}`);
    } else {
      console.log(`  - ${file}: 0 处字面 Tab 损坏（已修复）`);
    }
  }

  // 校验：TS 课程文件中不应再有非 CRLF 控制字符或单反斜杠命令候选
  const badCtl = [];
  for (const file of TS_B7_FILES.concat(['src/content/chapters/llm-b4b.ts', 'src/content/chapters/quant/quant-backtest.ts'])) {
    const src = fs.readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
    for (const [a, b] of literalSegments(sf)) {
      const raw = src.slice(a, b);
      for (let i = 0; i < raw.length; i++) {
        const code = raw.charCodeAt(i);
        if (code < 32 && code !== 10 && !(code === 13 && raw.charCodeAt(i + 1) === 10)) {
          badCtl.push(`${file}:${lineOf(src, a + i)} 0x${code.toString(16)}`);
        }
      }
    }
  }
  if (badCtl.length && !APPLY) {
    console.log(`  [dry-run] 落盘后控制字符预计清零；当前仍见: ${badCtl.slice(0, 8).join(', ')}`);
  } else if (badCtl.length) {
    throw new Error(`仍有字面控制字符: ${badCtl.slice(0, 10).join(', ')}`);
  }
  console.log(`  [ts] 共修复 ${total} 处`);
}

/* ------------------------------------------------------------------ */
/* B7: 仅 JSON 源课程的控制字符还原                                   */
/* ------------------------------------------------------------------ */
const JSON_ONLY_COURSES = [
  'airflow-data-engineering',
  'ml-deep-learning',
  'ml-engineering',
  'ml-math',
  'python-llm-applications',
];

function repairControlString(s, samples) {
  let out = '';
  let i = 0;
  let changed = 0;
  while (i < s.length) {
    const code = s.charCodeAt(i);
    const implied = LETTER[code];
    if (implied) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const suffix = s.slice(i + 1, j);
      const cmd = implied + suffix;
      if (COMMANDS.has(cmd)) {
        if (samples && samples.length < 3) {
          samples.push({ before: JSON.stringify(s.slice(Math.max(0, i - 14), j + 14)), after: JSON.stringify((BS + cmd).slice(0, 24)) });
        }
        out += BS + cmd;
        changed++;
        i = j;
        continue;
      }
    }
    out += s[i];
    i++;
  }
  return { out, changed };
}

function stageJson() {
  console.log('\n=== [json] B7 JSON 课程控制字符 LaTeX 修复 ===');
  let total = 0;
  for (const id of JSON_ONLY_COURSES) {
    const file = `content-data/courses/${id}.json`;
    const raw = fs.readFileSync(file, 'utf8');
    const obj = JSON.parse(raw);
    const samples = [];
    let changed = 0;
    function walk(v) {
      if (typeof v === 'string') {
        const res = repairControlString(v, samples);
        changed += res.changed;
        return res.out;
      }
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') {
        const o = {};
        for (const [k, x] of Object.entries(v)) o[k] = walk(x);
        return o;
      }
      return v;
    }
    const nextObj = walk(obj);
    // 检查残留控制字符（不含 LF/CR 换行）
    const leftover = [];
    function scan(v) {
      if (typeof v === 'string') {
        for (let i = 0; i < v.length; i++) {
          const c = v.charCodeAt(i);
          if (c < 32 && c !== 10 && !(c === 13 && v.charCodeAt(i + 1) === 10)) {
            leftover.push(`0x${c.toString(16)}:${JSON.stringify(v.slice(Math.max(0, i - 8), i + 14))}`);
          }
        }
      } else if (Array.isArray(v)) v.forEach(scan);
      else if (v && typeof v === 'object') Object.values(v).forEach(scan);
    }
    scan(nextObj);
    if (!changed) {
      console.log(`  - ${file}: 0 处（已修复）`);
      continue;
    }
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const trailing = raw.endsWith('\n') ? eol : '';
    const next = JSON.stringify(nextObj, null, 2).replace(/\n/g, eol) + trailing;
    writeMaybe(file, next, APPLY);
    total += changed;
    console.log(`  - ${file}: ${changed} 个控制字符还原为 LaTeX 命令`);
    for (const s of samples) console.log(`      before ${s.before}  ->  after ${s.after}`);
    if (leftover.length) {
      if (APPLY) throw new Error(`${file} 仍有未还原控制字符: ${leftover.slice(0, 5).join(' ; ')}`);
      console.log(`      [dry-run] 预计残留控制字符: ${leftover.length}`);
    }
  }
  console.log(`  [json] 共修复 ${total} 个控制字符`);
}

/* ------------------------------------------------------------------ */
/* B9: 错位 demo 修复                                                  */
/* ------------------------------------------------------------------ */
const B9_COURSES = ['financial-statements', 'dbt-analytics-engineering', 'causal-inference'];

function stageB9() {
  console.log('\n=== [b9] 错位 demo.lang/code 修复 ===');
  let total = 0;
  for (const id of B9_COURSES) {
    const file = `content-data/courses/${id}.json`;
    const raw = fs.readFileSync(file, 'utf8');
    const obj = JSON.parse(raw);
    let changed = 0;
    const samples = [];
    function walk(v) {
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') {
        if (typeof v.lang === 'string' && !['python', 'sql', 'text'].includes(v.lang) && typeof v.code === 'string') {
          const out = { title: v.code, lang: 'text', code: v.lang };
          for (const [k, val] of Object.entries(v)) {
            if (!(k in out)) out[k] = val;
          }
          changed++;
          if (samples.length < 3) samples.push({ before: v, after: out });
          return out;
        }
        const o = {};
        for (const [k, x] of Object.entries(v)) o[k] = walk(x);
        return o;
      }
      return v;
    }
    const nextObj = walk(obj);
    if (!changed) {
      console.log(`  - ${file}: 0 处（已修复）`);
      continue;
    }
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const trailing = raw.endsWith('\n') ? eol : '';
    writeMaybe(file, JSON.stringify(nextObj, null, 2).replace(/\n/g, eol) + trailing, APPLY);
    total += changed;
    console.log(`  - ${file}: ${changed} 个错位 demo -> { title: 原标题, lang: 'text', code: 原说明 }`);
    for (const s of samples) {
      console.log(`      before: ${short(JSON.stringify(s.before), 130)}`);
      console.log(`      after : ${short(JSON.stringify(s.after), 130)}`);
    }
  }
  console.log(`  [b9] 共修复 ${total} 个 demo`);
}

/* ------------------------------------------------------------------ */
/* B11: prerequisites                                                   */
/* ------------------------------------------------------------------ */
function stagePrereq() {
  console.log('\n=== [prereq] B11 前置课程 ID ===');
  const plan = [
    ['ml-math', []],
    ['ml-python-data', ['python']],
  ];
  let total = 0;
  for (const [id, nextPrereq] of plan) {
    const file = `content-data/courses/${id}.json`;
    const raw = fs.readFileSync(file, 'utf8');
    const obj = JSON.parse(raw);
    if (JSON.stringify(obj.prerequisites) === JSON.stringify(nextPrereq)) {
      console.log(`  - ${file}: 已为 ${JSON.stringify(nextPrereq)}`);
      continue;
    }
    const before = obj.prerequisites;
    obj.prerequisites = nextPrereq;
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const trailing = raw.endsWith('\n') ? eol : '';
    writeMaybe(file, JSON.stringify(obj, null, 2).replace(/\n/g, eol) + trailing, APPLY);
    total++;
    console.log(`  - ${file}: ${JSON.stringify(before)} -> ${JSON.stringify(nextPrereq)}`);
  }
  // 校验所有 JSON 课程前置 ID 合法
  const dir = 'content-data/courses';
  const ids = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')));
  const invalid = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const p of o.prerequisites ?? []) if (!ids.has(p)) invalid.push(`${f}:${JSON.stringify(p)}`);
  }
  if (invalid.length && APPLY) throw new Error(`仍有非法 prerequisites: ${invalid.join(', ')}`);
  if (invalid.length) console.log(`  [dry-run] 落盘后预计非法 prerequisites 清零；当前: ${invalid.join(', ')}`);
  console.log(`  [prereq] 共修改 ${total} 门课程`);
}

/* ------------------------------------------------------------------ */
/* B7: 货币/单元格 $ 转义（源码写 \\$，运行时为 \$）                    */
/* ------------------------------------------------------------------ */
const escapeDollarsRaw = (s) => s.split('$').join(DBS + '$');

const CURRENCY_RULES = [
  // excel（内容在多个知识点中重复）
  {
    file: 'src/content/chapters/excel.ts',
    old: '2. 混合引用的 $ 加错方向：$A2 与 A$1 拖拽方向不同',
    expected: 3,
  },
  {
    file: 'src/content/chapters/excel.ts',
    old: '| 引用四形态 | A1（全相对）、$A$1（全绝对）、A$1（锁行）、$A1（锁列），$ 贴在谁前面谁不动 |',
    expected: 3,
  },
  {
    file: 'src/content/chapters/excel.ts',
    old: 'A1 → $A$1 → A$1 → $A1），在编辑状态下',
    expected: 1,
  },
  // ai-auto-m5
  {
    file: 'src/content/chapters/ai-auto-m5.ts',
    old: '退款任务 $0.02315（含两次重试翻倍）约为 FAQ（$0.00018）的 128 倍',
    expected: 1,
  },
  {
    file: 'src/content/chapters/ai-auto-m5.ts',
    old: 'ClickHouse 热存储约 $0.1/GB/月 → $15/月',
    expected: 1,
  },
  {
    file: 'src/content/chapters/ai-auto-m5.ts',
    old: '对象存储约 $0.02/GB/月 → $2/月',
    expected: 1,
  },
  {
    file: 'src/content/chapters/ai-auto-m5.ts',
    old: '**总存储成本约 $20/月**，相对于 50 万次/天的 LLM 成本（可能 $5000+/月）',
    expected: 1,
  },
  // llm-a1（4 个知识点含相同预期输出）
  {
    file: 'src/content/chapters/llm-a1.ts',
    old: '语料按 $0.002/1k ≈ $2.00',
    expected: 4,
  },
  // llm-b3
  {
    file: 'src/content/chapters/llm-b3.ts',
    old: 'API 单价 $0.5/1M$（in）与 $1.5/1M$（out）：',
    new: `API 单价 ${DBS}$0.5/1M（in）与 ${DBS}$1.5/1M（out）：`,
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3.ts',
    old: '= $0.001 + $0.00045 = **$0.00145**；',
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3.ts',
    old: '日成本 $72.5，**月账单 ≈ $2,175**；',
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3.ts',
    old: '基线 $2,175；输入缓存 $1,575（省 28%）；输出限长 $1,950（省 10%）；大小模型路由 $1,338（省 38%）',
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3-extra.ts',
    old: '| 模型档位 | 输入（$/M tokens） | 输出（$/M tokens） |',
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3-extra.ts',
    old: '未优化月成本 ≈ $6,800（系统提示占输入 56%）；精简提示+前缀缓存（10% 费率）→ ≈$5,200；70% 流量路由到小模型 → ≈$1,868',
    expected: 1,
  },
  {
    file: 'src/content/chapters/llm-b3-extra.ts',
    old: '即月成本从 $50,000 降到 $15,000~$22,000。',
    expected: 1,
  },
  // cs146s-w1
  {
    file: 'src/content/chapters/cs146s/w1.ts',
    old: '4. **总成本**（按输入 $1/M、输出 $3/M 计）：79.2K×$1/M + 1K×$3/M ≈ **$0.082**。',
    expected: 1,
  },
  // excel 条件格式常见错误（excel.ts 后半部分 3 个知识点重复出现）
  {
    file: 'src/content/chapters/excel.ts',
    old: '2. 对整列（A:A）套公式规则但引用没锁列（$A1 写成 A1），拖区后判断错位',
    expected: 3,
  },
  // excel-extra 扩展包中重复的常见错误 / 引用四形态表格
  {
    file: 'src/content/chapters/excel-extra.ts',
    old: '2. 混合引用的 $ 加错方向：$A2 与 A$1 拖拽方向不同',
    expected: 1,
  },
  {
    file: 'src/content/chapters/excel-extra.ts',
    old: '| 引用四形态 | A1（全相对）、$A$1（全绝对）、A$1（锁行）、$A1（锁列），$ 贴在谁前面谁不动 |',
    expected: 1,
  },
];

function stageCurrency() {
  console.log('\n=== [currency] B7 货币/Excel 单元格 $ 转义 ===');
  const byFile = new Map();
  for (const r of CURRENCY_RULES) {
    if (!byFile.has(r.file)) byFile.set(r.file, []);
    byFile.get(r.file).push(r);
  }
  let total = 0;
  for (const [file, rules] of byFile) {
    let text = fs.readFileSync(file, 'utf8');
    for (const r of rules) {
      const count = text.split(r.old).length - 1;
      const expectedEscaped = r.new ?? escapeDollarsRaw(r.old);
      const alreadyEscaped = text.split(expectedEscaped).length - 1;
      if (!count && alreadyEscaped >= r.expected) {
        console.log(`  - ${file}: 已转义 ${alreadyEscaped} 处（跳过）`);
        continue;
      }
      if (count !== r.expected) {
        console.log(`  [WARN] ${file}: 期望匹配 ${r.expected} 处，实际 ${count} 处 | ${short(r.old, 60)}`);
        if (!count) continue;
      }
      const neu = r.new ?? escapeDollarsRaw(r.old);
      text = text.split(r.old).join(neu);
      total += count;
      console.log(`  - ${file}: ${count} 处`);
      console.log(`      before(runtime文字): ${short(r.old, 100)}`);
      console.log(`      after (runtime文字): ${short(neu.split(DBS + '$').join(BS + '$'), 100)}`);
    }
    writeMaybe(file, text, APPLY);
  }
  console.log(`  [currency] 共转义 ${total} 处（源码中 \$ -> \\$）`);
}

/* ------------------------------------------------------------------ */
/* B5: JSON 已修复字段回写 TS 源码                                     */
/* ------------------------------------------------------------------ */
const B5_TARGETS = [
  {
    courseId: 'viz',
    file: 'src/content/chapters/viz.ts',
    fields: [
      ['exercise', 'viz-1-e18', 'referenceAnswer'],
      ['exercise', 'viz-2-e19', 'referenceAnswer'],
      ['exercise', 'viz-3-e19', 'referenceAnswer'],
    ],
  },
  {
    courseId: 'deep-learning',
    file: 'src/content/chapters/deep-learning.ts',
    fields: [
      ['exercise', 'deep-learning-c3-e9', 'question'],
      ['exercise', 'deep-learning-c3-e10', 'question'],
      ['exercise', 'deep-learning-c3-e11', 'question'],
      ['exercise', 'deep-learning-c3-e12', 'question'],
      ['exercise', 'deep-learning-c4-e9', 'question'],
      ['exercise', 'deep-learning-c4-e10', 'question'],
      ['exercise', 'deep-learning-c4-e11', 'question'],
      ['exercise', 'deep-learning-c4-e12', 'question'],
    ],
  },
  {
    courseId: 'llm-b1',
    file: 'src/content/chapters/llm-b1-extra.ts',
    fields: [
      ['exercise', 'llm-b1-c2-e6', 'starterCode'],
      ['exercise', 'llm-b1-c2-e6', 'answer'],
    ],
  },
];

async function loadTsCourses() {
  const tmp = path.join(ROOT, '.tmp-phase1-b5');
  fs.mkdirSync(tmp, { recursive: true });
  try {
    await build({
      entryPoints: [path.join(ROOT, 'src/content/index.ts')],
      bundle: true,
      format: 'esm',
      platform: 'node',
      outfile: path.join(tmp, 'content.mjs'),
      logLevel: 'error',
      define: { 'import.meta.env': '{}' },
      loader: { '.json': 'json' },
    });
    const mod = await import(pathToFileURL(path.join(tmp, 'content.mjs')).href + `?t=${Date.now()}`);
    return mod.COURSES;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function findExercise(course, id) {
  for (const ch of course.chapters ?? []) {
    for (const ex of ch.exercises ?? []) if (ex.id === id) return ex;
  }
  return null;
}

async function stageB5() {
  console.log('\n=== [b5] B5 JSON 已修复字段回写 TS ===');
  const tsCourses = await loadTsCourses();
  const tsMap = new Map(tsCourses.map((c) => [c.id, c]));
  let total = 0;
  for (const t of B5_TARGETS) {
    const tsCourse = tsMap.get(t.courseId);
    if (!tsCourse) throw new Error(`TS 中找不到课程 ${t.courseId}`);
    const jsonCourse = JSON.parse(fs.readFileSync(`content-data/courses/${t.courseId}.json`, 'utf8'));
    const src = fs.readFileSync(t.file, 'utf8');
    const sf = ts.createSourceFile(t.file, src, ts.ScriptTarget.Latest, true);
    const nodes = [];
    function visit(node) {
      const k = node.kind;
      if (k === ts.SyntaxKind.StringLiteral || k === ts.SyntaxKind.NoSubstitutionTemplateLiteral) {
        let value;
        try {
          value = Function('"use strict";return (' + node.getText(sf) + ')')();
        } catch {
          value = undefined;
        }
        if (typeof value === 'string') nodes.push({ node, value });
      }
      ts.forEachChild(node, visit);
    }
    visit(sf);
    const edits = [];
    for (const [kind, id, field] of t.fields) {
      const oldVal = findExercise(tsCourse, id)?.[field];
      const newVal = findExercise(jsonCourse, id)?.[field];
      if (typeof newVal !== 'string') throw new Error(`JSON 缺少 ${t.courseId} ${id}.${field}`);
      if (oldVal === newVal) {
        console.log(`  - ${t.courseId} ${id}.${field}: TS/JSON 已一致，跳过`);
        continue;
      }
      const matches = nodes.filter((n) => n.value === oldVal);
      if (matches.length !== 1) {
        throw new Error(`无法唯一定位 ${t.courseId} ${id}.${field} 的 TS 字面量（匹配 ${matches.length} 个）`);
      }
      const m = matches[0];
      const start = m.node.getStart(sf);
      const end = m.node.getEnd();
      const line = lineOf(src, start);
      edits.push({ start, end, line, newText: JSON.stringify(newVal), path: `${id}.${field}`, oldVal, newVal });
    }
    if (!edits.length) continue;
    let next = src;
    for (const e of [...edits].sort((x, y) => y.start - x.start)) {
      next = next.slice(0, e.start) + e.newText + next.slice(e.end);
    }
    writeMaybe(t.file, next, APPLY);
    total += edits.length;
    for (const e of edits) {
      console.log(`  - ${t.courseId} ${e.path} (L${e.line})`);
      console.log(`      TS  before: ${short(JSON.stringify(e.oldVal), 120)}`);
      console.log(`      JSON after: ${short(JSON.stringify(e.newVal), 120)}`);
    }
  }
  console.log(`  [b5] 共回写 ${total} 个字段`);
}

async function main() {
  console.log(`phase1-content-fix: ${APPLY ? 'APPLY（写入文件）' : 'DRY-RUN（不写入，传 --apply 落盘）'}`);
  if (enabled('ts')) stageTs();
  if (enabled('json')) stageJson();
  if (enabled('b9')) stageB9();
  if (enabled('prereq')) stagePrereq();
  if (enabled('currency')) stageCurrency();
  if (enabled('b5')) await stageB5();
  console.log('\n完成。');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
