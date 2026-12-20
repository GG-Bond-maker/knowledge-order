/**
 * Phase 1 判分 / 渲染 / 执行路由回归守卫
 *
 * 用法：node scripts/phase1-guards.mjs
 *
 * 覆盖：
 *   - B10 填空 `//` 按字面量匹配、空串判错；合法 /pattern/flags 仍按正则
 *   - B6  SQL 0 行结果保留列名，allowEmpty 题可正常判分
 *   - B8  Markdown 4 空格 / Tab 缩进代码块；列表续行不被误伤
 *   - B7  Markdown `\$` 字面量；合法行内公式仍渲染 KaTeX
 *   - S1  不安全链接降级为纯文本，安全链接带 noopener noreferrer
 *   - B4  混合执行路由（重型库 → 后端；字符串/注释中的示例 import 不误判）
 *         后端不可用时返回含启动提示的友好错误；toRunResult 字段映射
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.tmp-phase1-guards');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'guards.mjs');

const publicBase = join(root, 'public').replace(/\\/g, '/') + '/';

await build({
  stdin: {
    contents: `
export { parseRegexBlank, judgeFill, judgeSql, judgeCode } from './src/engine/judge.ts';
export {
  chooseRunner,
  stripPythonStringsAndComments,
  toRunResult,
  runInBackend,
  runPythonSmart,
  BACKEND_UNAVAILABLE_HINT,
} from './src/engine/hybridRunner.ts';
export { parseBlocks, parseInline } from './src/components/Markdown.tsx';
export { RETAIL_DATASET } from './src/engine/datasets.ts';
export { runSql } from './src/engine/sqlRunner.ts';
`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
  logLevel: 'error',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  define: {
    'import.meta.env': JSON.stringify({ BASE_URL: publicBase, VITE_API_BASE: '/api' }),
  },
  external: ['sql.js', 'react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom'],
  plugins: [
    {
      // Vite 的 `?worker` 导入在 Node 守卫里无法解析：替换为最小 stub（守卫不实际执行 Pyodide）
      name: 'vite-worker-stub',
      setup(b) {
        b.onResolve({ filter: /\?worker$/ }, (args) => ({ path: args.path, namespace: 'worker-stub' }));
        b.onLoad({ filter: /.*/, namespace: 'worker-stub' }, () => ({
          contents:
            'export default class WorkerStub { postMessage() {} terminate() {} addEventListener() {} removeEventListener() {} }',
          loader: 'js',
        }));
      },
    },
  ],
});

const mod = await import(pathToFileURL(outFile).href);
const {
  parseRegexBlank,
  judgeFill,
  judgeSql,
  chooseRunner,
  stripPythonStringsAndComments,
  toRunResult,
  runInBackend,
  runPythonSmart,
  BACKEND_UNAVAILABLE_HINT,
  parseBlocks,
  parseInline,
  RETAIL_DATASET,
  runSql,
} = mod;

let pass = 0;
let fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) {
    pass += 1;
    console.log(`✓ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    fail += 1;
    console.log(`✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
};

const flattenText = (nodes) =>
  nodes
    .map((n) => {
      if (typeof n === 'string' || typeof n === 'number') return String(n);
      if (n && typeof n === 'object' && n.props) {
        const c = n.props.children;
        return Array.isArray(c) ? flattenText(c) : c == null ? '' : String(c);
      }
      return '';
    })
    .join('');

const findElement = (nodes, type, className) =>
  nodes.find(
    (n) =>
      n &&
      typeof n === 'object' &&
      n.type === type &&
      (className === undefined || (n.props && n.props.className === className)),
  );

const hasElement = (nodes, type) => Boolean(findElement(nodes, type));

try {
  /* ───────────── B10：parseRegexBlank / judgeFill ───────────── */

  check('parseRegexBlank("//") 返回 null（按字面量处理）', parseRegexBlank('//') === null);
  const valid = parseRegexBlank('/^a$/i');
  check(
    'parseRegexBlank("/^a$/i") 解析为 pattern/flags',
    valid && valid.pattern === '^a$' && valid.flags === 'i',
    JSON.stringify(valid),
  );
  check('parseRegexBlank("/\\\\d+/") 合法', parseRegexBlank('/\\d+/') !== null);
  check(
    'parseRegexBlank 拒绝非法正则 / flags',
    parseRegexBlank('/[a/') === null && parseRegexBlank('/a/gg') === null && parseRegexBlank('/a') === null,
  );

  const slashBlank = {
    id: 'guard-slash',
    type: 'fill',
    question: '注释符号',
    explanation: '',
    blanks: [['//']],
  };
  const okSlash = judgeFill(slashBlank, ['//']);
  check('judgeFill：// 判为正确', okSlash.correct && okSlash.score === 1);
  const emptySlash = judgeFill(slashBlank, ['']);
  check('judgeFill：空串不匹配 //（防止空正则匹配一切）', !emptySlash.correct && emptySlash.score === 0);
  const wrongSlash = judgeFill(slashBlank, ['/']);
  check(
    'judgeFill：错误答案 expected 展示 // 字面量',
    !wrongSlash.correct && wrongSlash.details[0]?.expected === '//',
    String(wrongSlash.details[0]?.expected),
  );

  const regexBlank = {
    id: 'guard-regex',
    type: 'fill',
    question: '数字',
    explanation: '',
    blanks: [['/^foo\\d+$/']],
  };
  check(
    'judgeFill：合法 /pattern/flags 仍按正则匹配',
    judgeFill(regexBlank, ['foo12']).correct && !judgeFill(regexBlank, ['bar']).correct,
  );

  /* ───────────── B6：0 行 SQL 列名与判分 ───────────── */

  const zeroRun = await runSql(
    'phase1-guard-retail',
    RETAIL_DATASET.initSql,
    'SELECT 1 AS a, 2 AS b WHERE 0',
  );
  check(
    'runSql：0 行查询保留列名 [a, b] 且 ok=true',
    zeroRun.ok &&
      zeroRun.result &&
      zeroRun.result.columns.join(',') === 'a,b' &&
      zeroRun.result.rows.length === 0,
    JSON.stringify(zeroRun.result ?? zeroRun.error),
  );

  const zeroEx = {
    id: 'guard-zero',
    type: 'sql',
    question: '零行结果',
    explanation: '',
    dataset: 'retail',
    referenceSql: 'SELECT 1 AS a, 2 AS b WHERE 0',
    allowEmpty: true,
  };
  const zeroOk = await judgeSql(zeroEx, 'SELECT 1 AS a, 2 AS b WHERE 0');
  check(
    'judgeSql：allowEmpty 题 0 行参考/用户结果判为正确',
    zeroOk.correct && zeroOk.score === 1,
    zeroOk.message ?? '',
  );
  const zeroBad = await judgeSql(zeroEx, 'SELECT 1 AS a, 2 AS c WHERE 0');
  check('judgeSql：0 行结果列名不一致仍判错', !zeroBad.correct && zeroBad.score === 0);

  /* ───────────── B8 / B7 / S1：Markdown ───────────── */

  const blocks = parseBlocks('    第一行\n    第二行\n\n正文');
  check(
    'parseBlocks：4 空格缩进识别为代码块并去缩进',
    blocks.length === 2 &&
      blocks[0].type === 'code' &&
      blocks[0].code === '第一行\n第二行' &&
      blocks[1].type === 'paragraph' &&
      blocks[1].text === '正文',
    JSON.stringify(blocks),
  );
  const tabBlocks = parseBlocks('\tprint(1)\n正文');
  check(
    'parseBlocks：Tab 缩进识别为代码块',
    tabBlocks.length === 2 && tabBlocks[0].type === 'code' && tabBlocks[0].code === 'print(1)',
    JSON.stringify(tabBlocks),
  );
  const listBlocks = parseBlocks('- 项一\n  续行\n- 项二');
  check(
    'parseBlocks：列表续行不被误判为缩进代码块',
    listBlocks.length === 1 &&
      listBlocks[0].type === 'list' &&
      listBlocks[0].items.length === 2 &&
      listBlocks[0].items[0] === '项一\n续行',
    JSON.stringify(listBlocks),
  );

  const dollarNodes = parseInline('价格 \\$5 和 \\$3/M');
  const dollarText = flattenText(dollarNodes);
  check(
    'parseInline：\\$ 渲染为字面量 $，不触发 KaTeX',
    dollarText === '价格 $5 和 $3/M' && !hasElement(dollarNodes, 'span'),
    JSON.stringify(dollarText),
  );

  const mathNodes = parseInline('$x^2$');
  const mathSpan = findElement(mathNodes, 'span', 'katex-inline');
  check(
    'parseInline：合法行内公式仍渲染 katex-inline',
    Boolean(mathSpan) && /katex/.test(mathSpan?.props?.dangerouslySetInnerHTML?.__html ?? ''),
  );

  const unsafeNodes = parseInline('[点我](javascript:alert(1))');
  check(
    'parseInline：javascript: 链接降级为纯文本（不生成 <a>）',
    !hasElement(unsafeNodes, 'a') && flattenText(unsafeNodes).includes('点我'),
    JSON.stringify(flattenText(unsafeNodes)),
  );
  const dataNodes = parseInline('[x](data:text/html,<script>alert(1)</script>)');
  check('parseInline：data: 链接被拒绝', !hasElement(dataNodes, 'a'));

  const safeNodes = parseInline('[文档](https://example.com/a)');
  const link = findElement(safeNodes, 'a');
  check(
    'parseInline：安全链接带 rel="noopener noreferrer"',
    Boolean(link) &&
      link.props.href === 'https://example.com/a' &&
      link.props.rel === 'noopener noreferrer' &&
      link.props.target === '_blank',
    JSON.stringify(link?.props ?? null),
  );

  /* ───────────── B4：混合执行路由与错误提示 ───────────── */

  check('chooseRunner：import torch → backend', chooseRunner('import torch\nx = 1') === 'backend');
  check(
    'chooseRunner：from sklearn... → backend',
    chooseRunner('from sklearn.linear_model import LinearRegression') === 'backend',
  );
  check('chooseRunner：import scipy.stats → backend', chooseRunner('import scipy.stats as st') === 'backend');
  check(
    'chooseRunner：numpy/pandas → pyodide',
    chooseRunner('import numpy as np\nimport pandas as pd') === 'pyodide',
  );
  check(
    'chooseRunner：字符串/注释中的 import torch 不误判',
    chooseRunner('# import torch\nprint("import torch")') === 'pyodide',
  );
  check(
    'chooseRunner：三引号示例代码不误判',
    chooseRunner('"""\nfrom airflow import DAG\n"""\nprint(1)') === 'pyodide',
  );
  const cleaned = stripPythonStringsAndComments('x = 1  # import torch\ns = "import sklearn"\nprint(s)');
  check(
    'stripPythonStringsAndComments：去掉字符串与注释、保留代码',
    !cleaned.includes('torch') &&
      !cleaned.includes('sklearn') &&
      cleaned.includes('x = 1') &&
      cleaned.includes('print(s)'),
  );

  const offline = await runInBackend('print(1)', { timeoutMs: 1000 });
  check(
    'runInBackend：后端不可达时返回友好中文提示',
    !offline.ok &&
      typeof offline.error === 'string' &&
      offline.error.includes('pnpm run dev:all') &&
      offline.error.includes('.venv-pytorch'),
    offline.error ?? '',
  );
  check(
    'BACKEND_UNAVAILABLE_HINT 包含启动命令与 venv 提示',
    BACKEND_UNAVAILABLE_HINT.includes('pnpm run dev:all') && BACKEND_UNAVAILABLE_HINT.includes('.venv-pytorch'),
  );
  const smart = await runPythonSmart('import sklearn\nprint(1)', { timeoutMs: 1000 });
  check(
    'runPythonSmart：重型库路由到 backend 并带提示',
    smart.runner === 'backend' && !smart.ok && (smart.error ?? '').includes('pnpm run dev:all'),
    smart.error ?? '',
  );

  const okMap = toRunResult({
    ok: true,
    runner: 'backend',
    stdout: 'out',
    stderr: 'warn',
    error: null,
    images: [{ name: 'f.png', dataUrl: 'data:image/png;base64,AAAA' }],
    durationMs: 5,
  });
  check(
    'toRunResult：成功时合并 stderr 到 stdout 并映射图片 base64',
    okMap.ok && okMap.stdout === 'out\nwarn' && okMap.error === undefined && okMap.images?.[0] === 'AAAA',
    JSON.stringify(okMap),
  );
  const badMap = toRunResult({
    ok: false,
    runner: 'backend',
    stdout: '',
    stderr: 'Traceback: boom',
    error: '运行失败',
    images: [],
    durationMs: 7,
  });
  check(
    'toRunResult：失败时合并 stderr 到 error',
    !badMap.ok && badMap.error === '运行失败\nTraceback: boom' && badMap.stdout === '',
    JSON.stringify(badMap),
  );

  console.log(`\nPhase 1 守卫：${pass} 通过，${fail} 失败`);
  process.exitCode = fail === 0 ? 0 : 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
