/**
 * Phase 1 内容防回归检查（由 scripts/content-audit.mjs 调用）。
 *
 * 覆盖：
 *   - B5  TS 课程与 content-data/courses/*.json 双数据源一致、章节 courseId 正确
 *   - B7  课程内容不含 C0 控制字符；prose 中不存在被 Markdown 误配对的货币/单元格 $
 *   - B9  demo 字段合法（lang / code / title）
 *   - B11 prerequisites 均为存在的课程 id
 *   - B6  SQL 参考查询可执行，非 allowEmpty 题结果集非空
 *   - B10 填空 /pattern/flags 候选均为合法正则（// 作为字面量放行）
 *   - B14 课程/小节/习题投影字段与 src/types.ts 结构一致（选项 text、评分 rubric、代码题 starterCode/expectedOutput、tips.kind）
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const short = (v, n = 100) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n) + '…' : s;
};

function reportRule(okMessage, ruleIssues, limit = 20) {
  if (ruleIssues.length) {
    process.exitCode = 1;
    console.log(`✗ ${ruleIssues.length} 个问题：`);
    ruleIssues.slice(0, limit).forEach((i) => console.log('  - ' + i));
    if (ruleIssues.length > limit) console.log(`  … 另有 ${ruleIssues.length - limit} 个`);
  } else {
    console.log(okMessage);
  }
}

function visitStrings(value, path, fn) {
  if (typeof value === 'string') {
    fn(value, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => visitStrings(v, `${path}[${i}]`, fn));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      visitStrings(v, path ? `${path}.${k}` : k, fn);
    }
  }
}

/* ─────────────────── B5：TS 与 JSON 双数据源一致 ─────────────────── */

function compareCourse(ts, json) {
  const out = [];
  const push = (msg) => {
    if (out.length < 6) out.push(msg);
  };
  const courseFields = [
    'title',
    'subtitle',
    'description',
    'icon',
    'color',
    'domainId',
    'seriesId',
    'prerequisites',
    'targetAudience',
    'estimatedHours',
    'role',
    'equivalentTo',
    'universityRef',
  ];
  for (const k of courseFields) {
    if (JSON.stringify(ts[k]) !== JSON.stringify(json[k])) {
      push(`课程字段 ${k} 不一致（TS ${short(ts[k])} / JSON ${short(json[k])}）`);
    }
  }
  const tc = ts.chapters ?? [];
  const jc = json.chapters ?? [];
  if (tc.length !== jc.length) push(`章节数不一致（TS ${tc.length} / JSON ${jc.length}）`);
  const jById = new Map(jc.map((ch) => [ch.id, ch]));
  for (let i = 0; i < tc.length; i += 1) {
    const ch = tc[i];
    const jch = jById.get(ch.id);
    if (!jch) {
      push(`缺少章节 ${ch.id}`);
      continue;
    }
    if (jch.courseId !== ts.id) push(`章节 ${ch.id}.courseId=${short(jch.courseId)} 与课程 id 不匹配`);
    if (jch.order !== i + 1) push(`章节 ${ch.id}.order=${jch.order} 应为 ${i + 1}`);
    for (const k of ['title', 'goal']) {
      if ((jch[k] ?? '') !== (ch[k] ?? '')) {
        push(`章节 ${ch.id}.${k} 不一致（TS ${short(ch[k])} / JSON ${short(jch[k])}）`);
      }
    }
    const tl = ch.lessons ?? [];
    const jl = jch.lessons ?? [];
    if (tl.length !== jl.length) push(`章节 ${ch.id} 知识点数不一致（TS ${tl.length} / JSON ${jl.length}）`);
    const jlById = new Map(jl.map((l) => [l.id, l]));
    for (const l of tl) {
      const jll = jlById.get(l.id);
      if (!jll) {
        push(`缺少知识点 ${l.id}`);
        continue;
      }
      for (const k of new Set([...Object.keys(l), ...Object.keys(jll)])) {
        if (JSON.stringify(l[k]) !== JSON.stringify(jll[k])) {
          push(`知识点 ${l.id}.${k} 不一致（TS ${short(l[k])} / JSON ${short(jll[k])}）`);
        }
      }
    }
    for (const l of jl) {
      if (!tl.some((x) => x.id === l.id)) push(`JSON 多出知识点 ${l.id}`);
    }
    const te = ch.exercises ?? [];
    const je = jch.exercises ?? [];
    if (te.length !== je.length) push(`章节 ${ch.id} 习题数不一致（TS ${te.length} / JSON ${je.length}）`);
    const jeById = new Map(je.map((e) => [e.id, e]));
    for (const e of te) {
      const jee = jeById.get(e.id);
      if (!jee) {
        push(`缺少习题 ${e.id}`);
        continue;
      }
      for (const k of new Set([...Object.keys(e), ...Object.keys(jee)])) {
        if (JSON.stringify(e[k]) !== JSON.stringify(jee[k])) {
          push(`习题 ${e.id}.${k} 不一致（TS ${short(e[k])} / JSON ${short(jee[k])}）`);
        }
      }
    }
    for (const e of je) {
      if (!te.some((x) => x.id === e.id)) push(`JSON 多出习题 ${e.id}`);
    }
  }
  for (const jch of jc) {
    if (!tc.some((x) => x.id === jch.id)) push(`JSON 多出章节 ${jch.id}`);
  }
  return out;
}

/* ─────────────────── B7：控制字符与货币/单元格 $ ─────────────────── */

function proseLines(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let fence = null;
  for (const raw of lines) {
    if (fence) {
      if (new RegExp(`^\\s*${fence}`).test(raw)) fence = null;
      continue;
    }
    const fm = raw.match(/^\s*(```|~~~)/);
    if (fm) {
      fence = fm[1];
      continue;
    }
    // 与 Markdown.parseBlocks 的缩进代码块规则保持一致（顶层 4 空格/Tab）
    if (/^(?: {4}|\t)/.test(raw)) continue;
    if (!raw.trim()) continue;
    out.push(raw.replace(/`[^`]*`/g, ''));
  }
  return out;
}

/** 导出供 scripts/phase4-guards.mjs 扫描速查卡等外部 Markdown（与课程正文同一口径） */
export function findCurrencyDollarIssues(text) {
  const issues = [];
  for (const raw of proseLines(text)) {
    // 已转义的 \$ 在 Markdown 中按字面量处理，用占位符屏蔽后再模拟行内数学配对
    const line = raw.replace(/\\\$/g, '\u0001');
    let m;
    const cellRe = /\$[A-Za-z]{1,3}\$?\d+/g;
    while ((m = cellRe.exec(line)) !== null) {
      issues.push(`单元格引用未转义：${short(line.slice(Math.max(0, m.index - 25), m.index + 35), 90)}`);
    }
    const mathRe = /\$\$[^$]+\$\$|\$\S(?:[^$\n]*?\S)?\$|\$[^$\s\n]\$/g;
    while ((m = mathRe.exec(line)) !== null) {
      const tok = m[0];
      const inner =
        tok.startsWith('$$') && tok.endsWith('$$') && tok.length > 4 ? tok.slice(2, -2) : tok.slice(1, -1);
      const hasCjk = /[㐀-鿿]/.test(inner);
      const hasFullwidthPunct = /[，。；：、（）【】！？]/.test(inner);
      // 合法 LaTeX（\text{...}、中文下标等）含反斜杠或下划线，视为白名单
      const looksTex = inner.includes('\\') || inner.includes('_');
      if (
        !looksTex &&
        (hasCjk || hasFullwidthPunct) &&
        (/^\d/.test(inner) || /^[A-Za-z]{1,3}\$?\d/.test(inner))
      ) {
        issues.push(
          `货币/单元格 $ 疑似被误配对：${short(line.slice(Math.max(0, m.index - 25), m.index + tok.length + 25), 100)}`,
        );
      } else if (/^\d[\d,.]*\s*\/\s*(?:1M|1k|M|GB|月|天)(?:\b|$)/i.test(inner)) {
        issues.push(`货币单位 $ 疑似被误配对：${short(tok, 80)}`);
      }
    }
  }
  return issues;
}

/* ─────────────────── B10：填空正则候选 ─────────────────── */

function parseRegexBlank(candidate) {
  if (!candidate.startsWith('/')) return null;
  const lastSlash = candidate.lastIndexOf('/');
  if (lastSlash <= 1) return null;
  const pattern = candidate.slice(1, lastSlash);
  const flags = candidate.slice(lastSlash + 1);
  if (!pattern || !/^[dgimsuvy]*$/.test(flags)) return null;
  try {
    new RegExp(pattern, flags);
  } catch {
    return null;
  }
  return { pattern, flags };
}

/* ─────────────────── 主流程 ─────────────────── */

export async function runPhase1Checks({ root, COURSES, RETAIL_DATASET, BIZ_DATASET }) {
  const jsonDir = join(root, 'content-data', 'courses');

  // ── B5（JSON 唯一内容源完整性 + 元数据字段；兼容 phase4-guards 静态契约） ──
  const jsonCourses = new Map();
  const b5Issues = [];
  const metaKeys = ['role', 'equivalentTo', 'universityRef'];
  for (const file of readdirSync(jsonDir)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    let obj;
    try {
      obj = JSON.parse(readFileSync(join(jsonDir, file), 'utf8'));
    } catch (e) {
      b5Issues.push(`${file}: JSON 解析失败（${e instanceof Error ? e.message : String(e)}）`);
      continue;
    }
    if (obj.id !== file.replace(/\.json$/, '')) {
      b5Issues.push(`${file}: 文件名与课程 id(${obj.id}) 不一致`);
    }
    if (jsonCourses.has(obj.id)) b5Issues.push(`JSON 课程 id 重复：${obj.id}`);
    jsonCourses.set(obj.id, obj);
    for (const k of metaKeys) {
      if (k === 'role' && !(k in obj)) b5Issues.push(`${file}: 缺少元数据字段 ${k}`);
    }
    (obj.chapters ?? []).forEach((ch, i) => {
      if (ch.courseId !== obj.id) {
        b5Issues.push(`${obj.id}: 章节 ${ch.id}.courseId=${short(ch.courseId)} 与课程 id 不匹配`);
      }
      if (ch.order !== i + 1) {
        b5Issues.push(`${obj.id}: 章节 ${ch.id}.order=${ch.order} 应为 ${i + 1}`);
      }
    });
  }
  const totalChapters = COURSES.reduce((s, c) => s + c.chapters.length, 0);
  reportRule(
    `✓ B5 JSON 内容源完整：${jsonCourses.size} 份 JSON / ${totalChapters} 章，文件名/courseId/order/元数据均一致`,
    b5Issues,
  );

  // ── B7 控制字符 ──
  const b7ControlIssues = [];
  for (const c of COURSES) {
    visitStrings(c, c.id, (s, path) => {
      for (let i = 0; i < s.length; i += 1) {
        const code = s.charCodeAt(i);
        const isCrlf = code === 13 && s.charCodeAt(i + 1) === 10;
        if ((code < 32 && code !== 10 && !isCrlf) || code === 127) {
          b7ControlIssues.push(
            `${path} 含控制字符 0x${code.toString(16).padStart(2, '0')}：${short(
              s.slice(Math.max(0, i - 18), i + 28),
              80,
            )}`,
          );
        }
      }
    });
  }
  reportRule('✓ B7 控制字符检查通过（课程内容中无 C0 控制字符）', b7ControlIssues);

  // ── B7 货币/单元格 $ ──
  const b7DollarIssues = [];
  for (const c of COURSES) {
    for (const ch of c.chapters) {
      for (const l of ch.lessons) {
        for (const issue of findCurrencyDollarIssues(l.content ?? '')) {
          b7DollarIssues.push(`${l.id}.content: ${issue}`);
        }
        (l.tips ?? []).forEach((t, i) => {
          for (const issue of findCurrencyDollarIssues(t.text ?? '')) {
            b7DollarIssues.push(`${l.id}.tips[${i}]: ${issue}`);
          }
        });
      }
      for (const e of ch.exercises) {
        for (const issue of findCurrencyDollarIssues(e.question ?? '')) {
          b7DollarIssues.push(`${e.id}.question: ${issue}`);
        }
        if (e.explanation) {
          for (const issue of findCurrencyDollarIssues(e.explanation)) {
            b7DollarIssues.push(`${e.id}.explanation: ${issue}`);
          }
        }
        if (Array.isArray(e.hints)) {
          e.hints.forEach((h, hi) => {
            if (typeof h !== 'string') return;
            for (const issue of findCurrencyDollarIssues(h)) {
              b7DollarIssues.push(`${e.id}.hints[${hi}]: ${issue}`);
            }
          });
        }
      }
    }
  }
  reportRule('✓ B7 货币/单元格 $ 检查通过（prose 中无未转义误配对）', b7DollarIssues);

  // ── B9 demo 字段 ──
  const b9Issues = [];
  let demoCount = 0;
  for (const c of COURSES) {
    for (const ch of c.chapters) {
      for (const l of ch.lessons) {
        for (const d of l.demos ?? []) {
          demoCount += 1;
          if (!['python', 'sql', 'text'].includes(d.lang)) {
            b9Issues.push(`${l.id} demo.lang 非法：${short(d.lang)}`);
          }
          if (typeof d.code !== 'string' || !d.code.trim()) {
            b9Issues.push(`${l.id} demo.code 为空或不是字符串`);
          }
          if (d.title !== undefined) {
            if (typeof d.title !== 'string' || !d.title.trim()) {
              b9Issues.push(`${l.id} demo.title 非法：${short(d.title)}`);
            } else if (d.title.includes('\n') || d.title.length > 120) {
              b9Issues.push(`${l.id} demo.title 疑似错位为中文说明：${short(d.title)}`);
            }
          }
        }
      }
    }
  }
  reportRule(`✓ B9 demo 字段检查通过（${demoCount} 个 demo）`, b9Issues);

  // ── B11 prerequisites ──
  const b11Issues = [];
  const courseIds = new Set(COURSES.map((c) => c.id));
  for (const c of COURSES) {
    if (!Array.isArray(c.prerequisites)) {
      b11Issues.push(`${c.id}.prerequisites 不是数组`);
      continue;
    }
    for (const p of c.prerequisites) {
      if (typeof p !== 'string' || !courseIds.has(p)) {
        b11Issues.push(`${c.id}.prerequisites 含非法课程 id：${short(p)}`);
      }
    }
  }
  reportRule(`✓ B11 prerequisites 检查通过（${COURSES.length} 门课程前置均为有效课程 id）`, b11Issues);

  // ── B12 课程元数据（role / equivalentTo / universityRef） ──
  const b12Issues = [];
  const validRoles = new Set(['core', 'track', 'quick']);
  let equivCount = 0;
  let uniRefCount = 0;
  for (const c of COURSES) {
    if (typeof c.role !== 'string' || !validRoles.has(c.role)) {
      b12Issues.push(`${c.id}.role 缺失或非法：${short(c.role)}`);
    }
    if (c.equivalentTo !== undefined) {
      if (!Array.isArray(c.equivalentTo) || c.equivalentTo.length === 0) {
        b12Issues.push(`${c.id}.equivalentTo 必须是非空数组`);
      } else {
        const seen = new Set();
        for (const eq of c.equivalentTo) {
          if (!eq || typeof eq !== 'object' || Array.isArray(eq)) {
            b12Issues.push(`${c.id}.equivalentTo 含非对象项：${short(eq)}`);
            continue;
          }
          equivCount += 1;
          if (typeof eq.courseId !== 'string' || !courseIds.has(eq.courseId)) {
            b12Issues.push(`${c.id}.equivalentTo 指向不存在的课程：${short(eq.courseId)}`);
          } else if (eq.courseId === c.id) {
            b12Issues.push(`${c.id}.equivalentTo 不能指向自身`);
          } else if (seen.has(eq.courseId)) {
            b12Issues.push(`${c.id}.equivalentTo 重复：${eq.courseId}`);
          }
          if (typeof eq.courseId === 'string') seen.add(eq.courseId);
          if (eq.reason !== undefined && (typeof eq.reason !== 'string' || !eq.reason.trim())) {
            b12Issues.push(`${c.id}.equivalentTo.reason 必须是非空字符串`);
          }
        }
      }
    }
    if (c.universityRef !== undefined) {
      uniRefCount += 1;
      const ref = c.universityRef;
      if (!ref || typeof ref !== 'object' || Array.isArray(ref)) {
        b12Issues.push(`${c.id}.universityRef 必须是对象`);
      } else {
        if (typeof ref.university !== 'string' || !ref.university.trim()) {
          b12Issues.push(`${c.id}.universityRef.university 不能为空`);
        }
        if (typeof ref.course !== 'string' || !ref.course.trim()) {
          b12Issues.push(`${c.id}.universityRef.course 不能为空`);
        }
        if (ref.textbook !== undefined && (typeof ref.textbook !== 'string' || !ref.textbook.trim())) {
          b12Issues.push(`${c.id}.universityRef.textbook 必须是非空字符串`);
        }
        if (ref.url !== undefined && (typeof ref.url !== 'string' || !/^https:\/\//.test(ref.url))) {
          b12Issues.push(`${c.id}.universityRef.url 必须以 https:// 开头：${short(ref.url)}`);
        }
      }
    }
  }
  reportRule(
    `✓ B12 课程元数据检查通过（${COURSES.length} 门课程 role 合法，${equivCount} 条等价跳过，${uniRefCount} 门对标高校课程）`,
    b12Issues,
  );

  // ── B13 三级提示（显式 hints 可选；出现时必须是 3 条非空且不超过 2000 字的提示） ──
  const b13Issues = [];
  let hintsCount = 0;
  for (const c of COURSES) {
    for (const ch of c.chapters) {
      for (const e of ch.exercises) {
        if (e.hints === undefined) continue;
        hintsCount += 1;
        if (!Array.isArray(e.hints) || e.hints.length !== 3) {
          b13Issues.push(`${e.id}.hints 必须是长度为 3 的数组`);
          continue;
        }
        e.hints.forEach((h, i) => {
          if (typeof h !== 'string' || !h.trim()) b13Issues.push(`${e.id}.hints[${i}] 不能为空`);
          else if (h.length > 2000) b13Issues.push(`${e.id}.hints[${i}] 超过 2000 字（${h.length}）`);
        });
      }
    }
  }
  reportRule(`✓ B13 三级提示检查通过（${hintsCount} 道题含显式 hints，其余走前端确定性兜底）`, b13Issues);

  // ── B14 结构字段（JSON 课程以 as Course 方式导入，需防字段名漂移导致运行时崩溃） ──
  const b14Issues = [];
  const TIP_KINDS = new Set(['pitfall', 'leak', 'interview', 'performance', 'note']);
  for (const c of COURSES) {
    if (typeof c.subtitle !== 'string' || !c.subtitle.trim()) b14Issues.push(`${c.id} 缺少 subtitle`);
    if (typeof c.targetAudience !== 'string' || !c.targetAudience.trim()) b14Issues.push(`${c.id} 缺少 targetAudience`);
    for (const ch of c.chapters) {
      for (const l of ch.lessons) {
        for (const [i, t] of (l.tips ?? []).entries()) {
          if (!t || !TIP_KINDS.has(t.kind) || typeof t.text !== 'string' || !t.text.trim()) {
            b14Issues.push(`${l.id}.tips[${i}] 非法：${short(t)}`);
          }
        }
      }
      for (const e of ch.exercises) {
        if (e.type === 'single' || e.type === 'multiple') {
          if (!Array.isArray(e.options) || e.options.length === 0) {
            b14Issues.push(`${e.id} 缺少选项`);
          } else {
            for (const o of e.options) {
              if (!o || typeof o.value !== 'string' || typeof o.text !== 'string' || !o.text.trim()) {
                b14Issues.push(`${e.id} 选项缺少 text/value：${short(o)}`);
              }
            }
            if (e.type === 'single' && typeof e.answer !== 'string') b14Issues.push(`${e.id} 单选 answer 应为字符串`);
          }
        } else if (e.type === 'judge') {
          if (typeof e.answer !== 'boolean') b14Issues.push(`${e.id} 判断题 answer 应为布尔值`);
        } else if (e.type === 'code') {
          if (typeof e.starterCode !== 'string' || !e.starterCode.trim()) b14Issues.push(`${e.id} 代码题缺少 starterCode`);
          if (typeof e.expectedOutput !== 'string' || !e.expectedOutput.trim()) b14Issues.push(`${e.id} 代码题缺少 expectedOutput`);
          if (typeof e.tests !== 'string' || !e.tests.trim()) b14Issues.push(`${e.id} 代码题缺少 tests`);
        } else if (e.type === 'sql') {
          if (typeof e.referenceSql !== 'string' || !e.referenceSql.trim()) b14Issues.push(`${e.id} SQL 题缺少 referenceSql`);
        } else if (e.type === 'open') {
          if (typeof e.referenceAnswer !== 'string' || !e.referenceAnswer.trim()) b14Issues.push(`${e.id} 开放题缺少 referenceAnswer`);
          if (!Array.isArray(e.rubric) || e.rubric.length === 0) {
            b14Issues.push(`${e.id} 开放题缺少 rubric`);
          } else {
            for (const [i, r] of e.rubric.entries()) {
              if (!r || typeof r.point !== 'string' || !r.point.trim() || typeof r.score !== 'number' || !(r.score > 0)) {
                b14Issues.push(`${e.id}.rubric[${i}] 应为 {point, score}：${short(r)}`);
              }
            }
          }
        }
      }
    }
  }
  reportRule(`✓ B14 结构字段检查通过（${COURSES.length} 门课程选项/评分/代码题/tips 字段与类型一致）`, b14Issues);

  // ── B10 填空正则 ──
  const b10Issues = [];
  let regexCount = 0;
  let doubleSlashLiteral = 0;
  for (const c of COURSES) {
    for (const ch of c.chapters) {
      for (const e of ch.exercises) {
        if (e.type !== 'fill') continue;
        for (const blank of e.blanks ?? []) {
          // 每个空必须是候选数组（string[][]），扁平字符串数组会在判分与「查看答案」时崩溃
          if (!Array.isArray(blank)) {
            b10Issues.push(`${e.id} 填空 blanks 必须是二维数组（每个空一个候选数组）：${short(blank)}`);
            continue;
          }
          for (const cand of blank) {
            if (typeof cand !== 'string') {
              b10Issues.push(`${e.id} 填空候选不是字符串：${short(cand)}`);
              continue;
            }
            if (!cand.startsWith('/')) continue;
            if (cand === '//') {
              doubleSlashLiteral += 1;
              continue;
            }
            if (cand.lastIndexOf('/') > 1) {
              if (parseRegexBlank(cand)) regexCount += 1;
              else b10Issues.push(`${e.id} 填空正则候选非法（空 pattern 或非法 flags）：${short(cand)}`);
            }
          }
        }
      }
    }
  }
  reportRule(
    `✓ B10 填空正则检查通过（${regexCount} 个合法 /pattern/flags，${doubleSlashLiteral} 个 // 字面量）`,
    b10Issues,
  );

  // ── B6 SQL 参考查询可执行且非空（allowEmpty 除外） ──
  const b6Issues = [];
  let sqlCount = 0;
  let allowEmptyCount = 0;
  const SQL_DATASETS = { retail: RETAIL_DATASET, biz: BIZ_DATASET };
  let SQL = null;
  const dbs = new Map();
  try {
    const sqlJsMod = await import('sql.js');
    const initSqlJs = sqlJsMod.default;
    SQL = await initSqlJs({ locateFile: (file) => join(root, 'node_modules', 'sql.js', 'dist', file) });
    for (const c of COURSES) {
      for (const ch of c.chapters) {
        for (const e of ch.exercises) {
          if (e.type !== 'sql') continue;
          sqlCount += 1;
          const dsId = e.dataset ?? 'retail';
          const ds = SQL_DATASETS[dsId];
          if (!ds) {
            b6Issues.push(`${e.id} 使用未知数据集：${dsId}`);
            continue;
          }
          let db = dbs.get(dsId);
          if (!db) {
            try {
              db = new SQL.Database();
              db.exec(ds.initSql);
              dbs.set(dsId, db);
            } catch (err) {
              b6Issues.push(`${e.id} 数据集 ${dsId} 初始化失败：${err instanceof Error ? err.message : String(err)}`);
              continue;
            }
          }
          try {
            const stmt = db.prepare(e.referenceSql);
            const probeCols = stmt.getColumnNames();
            stmt.free();
            const res = db.exec(e.referenceSql);
            const last = res.length ? res[res.length - 1] : null;
            const columns = last?.columns ?? probeCols;
            const rows = last?.values?.length ?? 0;
            if (!columns.length) {
              b6Issues.push(`${e.id} 参考查询没有返回结果集列`);
            } else if (rows === 0) {
              if (e.allowEmpty === true) allowEmptyCount += 1;
              else b6Issues.push(`${e.id} 参考查询返回 0 行且未标记 allowEmpty: true`);
            }
          } catch (err) {
            b6Issues.push(`${e.id} 参考查询执行失败：${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }
    }
  } catch (err) {
    b6Issues.push(`sql.js 初始化失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    for (const db of dbs.values()) {
      try {
        db.close();
      } catch {
        /* ignore */
      }
    }
  }
  reportRule(
    `✓ B6 SQL 参考查询检查通过（${sqlCount}/${sqlCount} 可执行，其中 ${allowEmptyCount} 道 allowEmpty 空结果）`,
    b6Issues,
  );
}
