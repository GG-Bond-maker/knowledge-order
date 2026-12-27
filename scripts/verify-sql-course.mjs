/**
 * 阶段 4 SQL 课程专项校验脚本
 *
 * 用法：
 *   node scripts/verify-sql-course.mjs                 # 校验 content-data/courses/sql.json
 *   node scripts/verify-sql-course.mjs --dir <目录>    # 校验目录下所有 ch*.json（及可选 capstone.json）
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findCurrencyDollarIssues } from './phase1-content-checks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const initSqlJs = require('sql.js');

// 从 src/engine/datasets.ts 提取 RETAIL_INIT_SQL
const dsSrc = readFileSync(join(root, 'src', 'engine', 'datasets.ts'), 'utf8');
const sqlMatch = dsSrc.match(/export const RETAIL_INIT_SQL = `([\s\S]*?)`;/);
if (!sqlMatch) {
  console.error('✗ 无法从 src/engine/datasets.ts 提取 RETAIL_INIT_SQL');
  process.exit(1);
}
const RETAIL_INIT_SQL = sqlMatch[1];

const args = process.argv.slice(2);
const dirIdx = args.indexOf('--dir');
const scratchDir = dirIdx >= 0 ? resolve(args[dirIdx + 1]) : null;

const VALID_SQL_SVGS = new Set([
  'retail-er-schema',
  'sql-types-cast',
  'null-three-valued',
  'where-not-in-null',
  'count-null-trap',
  'cond-agg-pivot',
  'join-venn-rows',
  'join-fanout-trap',
  'set-operations',
  'window-rank-compare',
  'window-frame-slide',
  'btree-index-lookup',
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
  const course = JSON.parse(readFileSync(join(root, 'content-data', 'courses', 'sql.json'), 'utf8'));
  chapters = course.chapters ?? [];
  capstoneProject = course.capstoneProject ?? null;
  targetLabel = `content-data/courses/sql.json（${chapters.length} 章${capstoneProject ? ' + 结课项目' : ''}）`;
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
      errors.push(`${owner} mermaid 第 ${i + 1} 行疑似丢花括号：${ln}`);
    }
    const quotes = (ln.match(/"/g) || []).length;
    if (quotes % 2 !== 0) {
      errors.push(`${owner} mermaid 第 ${i + 1} 行引号未闭合：${ln}`);
    }
  }
}

function checkText(text, owner, isLesson = false) {
  for (const issue of findCurrencyDollarIssues(text)) {
    errors.push(`${owner} 货币/$ 风险：${issue}`);
  }
  if (isLesson) {
    for (let s = 1; s <= 10; s += 1) {
      if (!new RegExp(`^##\\s+${s}\\.\\s+\\S`, 'm').test(text)) {
        errors.push(`${owner} 缺少标准章节标题 "## ${s}. ..."`);
      }
    }
    const hasDiagram =
      /<SqlSvg\s+name="[^"]+"\s*\/>/.test(text) ||
      /<SqlJoinDemo\s*\/>/.test(text) ||
      /<Diagram\s+type="sqljoin"\s*\/>/.test(text) ||
      /```mermaid/i.test(text) ||
      /```step-trace/i.test(text);
    if (!hasDiagram) {
      errors.push(`${owner} 至少需要 1 张图解（SqlSvg / SqlJoinDemo / mermaid / step-trace）`);
    }
  }
  for (const m of text.matchAll(/<Term\s+id="([^"]+)"[^>]*>([^<]*)<\/Term>/g)) {
    if (!glossaryIds.has(m[1])) {
      errors.push(`${owner} 引用了不存在的术语 id="${m[1]}"`);
    }
  }
  for (const m of text.matchAll(/<SqlSvg\s+name="([^"]+)"\s*\/>/g)) {
    if (!VALID_SQL_SVGS.has(m[1])) {
      errors.push(`${owner} 引用了未知的 SqlSvg name="${m[1]}"`);
    }
  }
  for (const m of text.matchAll(/```(mermaid|step-trace)\s*\r?\n([\s\S]*?)```/gi)) {
    const kind = m[1].toLowerCase();
    const body = m[2];
    if (kind === 'mermaid') {
      if (!/^\s*%%\s*caption\s*:\s*\S/im.test(body)) errors.push(`${owner} mermaid 缺 "%% caption:"`);
      if (!/^\s*%%\s*alt\s*:\s*\S/im.test(body)) errors.push(`${owner} mermaid 缺 "%% alt:"`);
      checkMermaidSyntaxHazards(body, owner);
    } else if (kind === 'step-trace') {
      try {
        const spec = JSON.parse(body);
        if (!Array.isArray(spec.code) || !spec.code.length) errors.push(`${owner} step-trace 缺 code`);
        if (!Array.isArray(spec.frames) || !spec.frames.length) errors.push(`${owner} step-trace 缺 frames`);
        else {
          spec.frames.forEach((f, idx) => {
            if (!Number.isInteger(f?.line) || f.line < 1 || f.line > (spec.code?.length ?? 0)) {
              errors.push(`${owner} step-trace frames[${idx}].line=${f?.line} 越界`);
            }
          });
        }
        if (!spec.caption?.trim()) errors.push(`${owner} step-trace 缺 caption`);
        if (!spec.alt?.trim()) errors.push(`${owner} step-trace 缺 alt`);
      } catch (e) {
        errors.push(`${owner} step-trace JSON 错误：${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
}

const sqlDemos = [];
const sqlJudges = [];
const stats = { lessons: 0, exercises: 0, types: {}, singleDist: { A: 0, B: 0, C: 0, D: 0 }, projects: 0 };

for (const ch of chapters) {
  addUnique(ch.id, '章节');
  scanControls(ch, ch.id);
  const lessonIds = new Set();

  for (const l of ch.lessons ?? []) {
    addUnique(l.id, '小节');
    lessonIds.add(l.id);
    stats.lessons += 1;
    if (!l.content || l.content.trim().length < 400) errors.push(`小节 ${l.id} 正文过短或为空`);
    else checkText(l.content, `小节 ${l.id}`, true);
    (l.tips ?? []).forEach((t, i) => checkText(t?.text ?? '', `小节 ${l.id}.tips[${i}]`));
    const demos = l.demos ?? [];
    if (demos.length < 2) errors.push(`小节 ${l.id} demos 少于 2 个`);
    const sDemos = demos.filter((d) => d.lang === 'sql');
    if (sDemos.length < 1) errors.push(`小节 ${l.id} 至少需要 1 个可执行 SQL demo`);
    sDemos.forEach((d, i) => {
      if (!d.title?.trim() || !d.code?.trim()) errors.push(`小节 ${l.id} SQL demo[${i}] 缺 title/code`);
      else sqlDemos.push({ id: `${l.id}#sqlDemo${i + 1}`, code: d.code });
    });
    if (!Array.isArray(l.tips) || l.tips.length === 0) warnings.push(`小节 ${l.id} 没有 tips`);
  }

  const chSingleDist = { A: 0, B: 0, C: 0, D: 0 };
  let chSingleTotal = 0;

  for (const e of ch.exercises ?? []) {
    addUnique(e.id, '习题');
    stats.exercises += 1;
    stats.types[e.type] = (stats.types[e.type] ?? 0) + 1;
    if (!e.question?.trim()) errors.push(`习题 ${e.id} 缺题干`);
    else checkText(e.question, `习题 ${e.id}.question`);
    if (!e.explanation?.trim()) errors.push(`习题 ${e.id} 缺 explanation`);
    else checkText(e.explanation, `习题 ${e.id}.explanation`);
    if (!e.relatedLessonId || !lessonIds.has(e.relatedLessonId)) {
      errors.push(`习题 ${e.id} relatedLessonId 非法：${e.relatedLessonId}`);
    }
    if (!Array.isArray(e.hints) || e.hints.length !== 3 || e.hints.some((h) => typeof h !== 'string' || !h.trim() || h.length > 2000)) {
      errors.push(`习题 ${e.id} hints 必须是 3 条非空且 ≤2000 字的字符串`);
    }
    if (e.type === 'single' || e.type === 'multiple') {
      if (!Array.isArray(e.options) || e.options.length < 2) errors.push(`习题 ${e.id} 选项不足`);
      else {
        for (const o of e.options) {
          if ('label' in o || typeof o.text !== 'string' || !o.text.trim()) errors.push(`习题 ${e.id} 选项字段不合法`);
          if (!/^[A-D]$/.test(o.value)) errors.push(`习题 ${e.id} 选项 value 必须大写 A-D`);
        }
      }
      if (e.type === 'single') {
        if (!e.options?.some((o) => o.value === e.answer)) errors.push(`习题 ${e.id} 单选答案不在选项中`);
        else {
          chSingleTotal += 1;
          chSingleDist[e.answer] += 1;
          stats.singleDist[e.answer] += 1;
        }
      } else if (!Array.isArray(e.answer) || !e.answer.length || e.answer.some((a) => !e.options?.some((o) => o.value === a))) {
        errors.push(`习题 ${e.id} 多选答案非法`);
      }
    } else if (e.type === 'judge') {
      if (typeof e.answer !== 'boolean') errors.push(`习题 ${e.id} 判断题 answer 必须是布尔值`);
    } else if (e.type === 'fill') {
      if (!Array.isArray(e.blanks) || !e.blanks.length || e.blanks.some((b) => !Array.isArray(b) || !b.length)) {
        errors.push(`习题 ${e.id} 填空题 blanks 非法`);
      }
    } else if (e.type === 'sql') {
      if (!e.referenceSql?.trim()) errors.push(`SQL 题 ${e.id} 缺 referenceSql`);
      else {
        sqlJudges.push({
          id: e.id,
          kind: 'sql',
          referenceSql: e.referenceSql,
          starterSql: e.starterSql ?? '',
          allowEmpty: Boolean(e.allowEmpty),
          ordered: Boolean(e.ordered),
        });
      }
    } else if (e.type === 'open') {
      if (!e.referenceAnswer?.trim() || !Array.isArray(e.rubric) || !e.rubric.length) {
        errors.push(`开放题 ${e.id} 缺 referenceAnswer/rubric`);
      } else if (e.rubric.some((r) => !r || typeof r !== 'object' || typeof r.point !== 'string' || !r.point.trim() || typeof r.score !== 'number')) {
        errors.push(`开放题 ${e.id} rubric 项必须为 { point, score } 对象`);
      }
    }
  }

  if (chSingleTotal >= 4) {
    for (const k of ['A', 'B', 'C', 'D']) {
      const ratio = chSingleDist[k] / chSingleTotal;
      if (ratio > 0.45) errors.push(`章节 ${ch.id} 单选选项 ${k} 占比过高：${chSingleDist[k]}/${chSingleTotal} (${(ratio * 100).toFixed(1)}%)`);
    }
  }

  if (ch.miniProject) {
    const p = ch.miniProject;
    addUnique(p.id, '小项目');
    stats.projects += 1;
    if (!p.title || !p.summary || !p.requirements?.length || !p.acceptanceCriteria?.length || !p.referenceSolution?.trim()) {
      errors.push(`小项目 ${p.id} 必填字段缺失`);
    }
    if (p.lang === 'sql' && p.referenceSolution?.trim()) {
      sqlJudges.push({
        id: p.id,
        kind: 'miniProject',
        referenceSql: p.referenceSolution,
        starterSql: p.starterCode ?? '',
        allowEmpty: false,
        ordered: Boolean(p.ordered),
      });
    }
  }
}

if (capstoneProject) {
  const p = capstoneProject;
  addUnique(p.id, '结课项目');
  scanControls(p, p.id);
  stats.projects += 1;
  if (p.lang === 'sql' && p.referenceSolution?.trim()) {
    sqlJudges.push({
      id: p.id,
      kind: 'capstone',
      referenceSql: p.referenceSolution,
      starterSql: p.starterCode ?? '',
      allowEmpty: false,
      ordered: Boolean(p.ordered),
    });
  }
}

/* ───────────── 真实 sql.js SQLite 执行与判题校验 ───────────── */
const SQL = await initSqlJs();
const baseDb = new SQL.Database();
baseDb.exec(RETAIL_INIT_SQL);
const SNAPSHOT = baseDb.export();
const sqliteVer = baseDb.exec('SELECT sqlite_version()')[0].values[0][0];
baseDb.close();

function execSql(sql) {
  const db = new SQL.Database(SNAPSHOT);
  try {
    const res = db.exec(sql);
    const last = res.length ? res[res.length - 1] : null;
    return { ok: true, result: last };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    db.close();
  }
}

function normCell(v) {
  if (v === null || v === undefined) return '∅';
  if (typeof v === 'number') {
    const r = Math.round(v * 1e6) / 1e6;
    return Number.isInteger(r) ? String(r) : r.toFixed(6).replace(/0+$/, '');
  }
  return String(v).trim();
}

function sameResult(u, r, ordered) {
  if (!u || !r) return false;
  const uCols = u.columns.map((c) => c.toLowerCase());
  const rCols = r.columns.map((c) => c.toLowerCase());
  if ([...uCols].sort().join('|') !== [...rCols].sort().join('|')) return false;
  const idxMap = rCols.map((rc) => uCols.indexOf(rc));
  const uRows = u.values.map((row) => idxMap.map((i) => normCell(row[i])).join('\u0001'));
  const rRows = r.values.map((row) => row.map((v) => normCell(v)).join('\u0001'));
  if (ordered) return uRows.length === rRows.length && uRows.every((v, i) => v === rRows[i]);
  return uRows.sort().join('\u0002') === rRows.sort().join('\u0002');
}

let demoPass = 0;
for (const d of sqlDemos) {
  const r = execSql(d.code);
  if (r.ok) demoPass += 1;
  else errors.push(`SQL Demo 失败 ${d.id}: ${r.error}`);
}

let refPass = 0;
let badLeak = 0;
for (const j of sqlJudges) {
  const ref = execSql(j.referenceSql);
  if (!ref.ok) {
    errors.push(`${j.kind} 参考 SQL 失败 ${j.id}: ${ref.error}`);
    continue;
  }
  if (!ref.result && !j.allowEmpty) {
    errors.push(`${j.kind} 参考 SQL 无结果集 ${j.id}`);
    continue;
  }
  if (!j.allowEmpty && ref.result.values.length === 0) {
    errors.push(`${j.kind} 参考 SQL 返回空结果 ${j.id}（请检查数据或标记 allowEmpty）`);
    continue;
  }
  refPass += 1;
  if (j.starterSql.trim()) {
    const st = execSql(j.starterSql);
    if (st.ok && sameResult(st.result, ref.result, j.ordered)) {
      badLeak += 1;
      errors.push(`${j.kind} starterSql 竟匹配参考结果 ${j.id}`);
    }
  }
}

console.log(`\nSQL 课程校验（SQLite ${sqliteVer}）：${targetLabel}`);
console.log(`  统计：${chapters.length} 章 · ${stats.lessons} 节 · ${stats.exercises} 题 · ${stats.projects} 个项目`);
console.log(`  题型：${JSON.stringify(stats.types)}`);
console.log(`  单选分布：${JSON.stringify(stats.singleDist)}`);
console.log(`  SQL Demos：${demoPass}/${sqlDemos.length} 通过`);
console.log(`  判题：参考 SQL ${refPass}/${sqlJudges.length} 通过，starter 误过 ${badLeak} 题`);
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
  console.log('\n✓ 全部结构、10 段模板、图解、术语、单选均衡与真实 SQLite 执行校验通过！');
}
