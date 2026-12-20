/**
 * 三级提示阶梯（Hint Ladder）纯函数（Phase 4 B3）
 *
 * - 显式 hints（ExerciseBase.hints，子阶段 ② 新写题目）逐字采用；
 * - 存量题（无 hints / hints 非法）走 buildFallbackHints 确定性兜底：
 *   L1 按题型给思考方向；L2 给关键步骤 + explanation 去剧透后的线索；L3 固定核对引导语。
 *
 * 本模块不依赖 store / judge / React，可被 esbuild 打包后由 phase4-guards.mjs 直接断言。
 */
import type { Exercise, ExerciseHints, ExerciseType } from '../types';

/** 本地镜像 judge.ts 的 parseRegexBlank 判定（本模块不得 import judge，保持纯函数可独立打包） */
function isRegexBlank(candidate: string): boolean {
  if (!candidate.startsWith('/')) return false;
  const lastSlash = candidate.lastIndexOf('/');
  if (lastSlash <= 1) return false;
  const pattern = candidate.slice(1, lastSlash);
  const flags = candidate.slice(lastSlash + 1);
  if (!pattern || !/^[dgimsuvy]*$/.test(flags)) return false;
  try {
    new RegExp(pattern, flags);
  } catch {
    return false;
  }
  return true;
}

/** 统一的参考答案文本（用于「查看答案」与 L3 提示）；从 ExerciseRunner.tsx 迁出并保持逐字一致 */
export function answerText(ex: Exercise): string {
  switch (ex.type) {
    case 'single': {
      const o = ex.options.find((x) => x.value === ex.answer);
      return `${ex.answer}. ${o?.text ?? ''}`;
    }
    case 'multiple': {
      const list: string[] = ex.answer;
      return list
        .map((v) => {
          const o = ex.options.find((x) => x.value === v);
          return `${v}. ${o?.text ?? ''}`;
        })
        .join('\n');
    }
    case 'judge':
      return ex.answer ? '正确' : '错误';
    case 'fill':
      return ex.blanks
        .map((b, i) => {
          const literals = b.filter((x) => !isRegexBlank(x));
          return `空 ${i + 1}：${literals.length ? literals.join(' 或 ') : '见解析'}`;
        })
        .join('\n');
    case 'code':
      return ex.answer ?? (ex.starterCode.includes('___') ? '（见解析中的完整代码）' : ex.starterCode);
    case 'sql':
      return ex.answer ?? ex.referenceSql;
    case 'open':
      return ex.answer ?? ex.referenceAnswer;
    default:
      return '';
  }
}

/** 关联小节 id 归一化：兼容 43 道使用旧蛇形键 related_lesson_id 的题目；空白视为缺失 */
export function getRelatedLessonId(
  ex: Exercise | { relatedLessonId?: string; related_lesson_id?: string },
): string | undefined {
  const loose = ex as { relatedLessonId?: unknown; related_lesson_id?: unknown };
  for (const raw of [loose.relatedLessonId, loose.related_lesson_id]) {
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
  }
  return undefined;
}

export interface HintContext {
  /** 关联小节标题（来自目录），用于兜底 L1 提示先回想哪个知识点 */
  lessonTitle?: string;
}

export type HintLevelKey = 'l1' | 'l2' | 'l3';

export interface HintLevel {
  key: HintLevelKey;
  label: 'L1 思路' | 'L2 关键步骤' | 'L3 参考答案';
  text: string;
  source: 'authored' | 'fallback';
}

export interface ResolvedHints {
  levels: [HintLevel, HintLevel, HintLevel];
  answer: string;
  source: 'authored' | 'fallback';
}

const HINT_LABELS = {
  l1: 'L1 思路',
  l2: 'L2 关键步骤',
  l3: 'L3 参考答案',
} as const;

/** L3 固定引导语 */
export const L3_LEAD = '对照下方参考答案与完整解析逐条核对：先确认答案，再看解析中的关键推理。';

/** 显式 hints 合法性：长度 3、均为非空字符串且 ≤ 2000 字符（与 validateContent / B13 同口径） */
export function isValidHints(h: unknown): h is ExerciseHints {
  return (
    Array.isArray(h) &&
    h.length === 3 &&
    h.every((x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 2000)
  );
}

/* ─────────────────── 兜底 L1 / L2 文案 ─────────────────── */

const L1_BY_TYPE: Record<ExerciseType, string> = {
  single:
    '逐项比对题干核心概念与选项中的限定词，先排除含绝对化表述或偷换概念的选项，再把剩余选项代回定义核对。',
  multiple:
    '把每个选项当作独立判断：分别写下「成立 / 不成立」的理由，再汇总所有成立的选项（警惕「全选 / 全不选」）。',
  judge: '先定位题干中的关键限定词与前提条件，再尝试举出一个反例或边界情形，判断命题是否总是成立。',
  fill: '回忆对应的定义、公式或 API 签名，写出候选答案后核对单位、符号、大小写与参数顺序。',
  code: '先写清输入、输出与函数签名，再实现主逻辑，最后检查空输入、边界值与类型等特殊情况。',
  sql: '先确定要查的表、连接键（JOIN）与过滤条件（WHERE），再考虑分组、聚合、排序与去重。',
  open: '先列出 3–5 个答题要点（概念、步骤、例子），再按要点分段展开，确保覆盖评分标准里的关键词。',
};

const L2_STEPS_BY_TYPE: Record<ExerciseType, string> = {
  single: '关键步骤：① 划出题干的核心概念与限定词；② 逐一排除与定义矛盾的选项；③ 把剩余选项代回定义核对。',
  multiple: '关键步骤：① 把每个选项当作独立判断；② 为每项写出「成立 / 不成立」的一句话理由；③ 汇总全部成立的选项。',
  judge: '关键步骤：① 拆出题干的主语、条件与结论；② 检查条件是否缺失、是否存在反例；③ 再判断命题真假。',
  fill: '关键步骤：① 写出对应的定义或公式；② 对照上下文检查类型、单位与符号；③ 填入后通读一遍确认语义通顺。',
  code: '关键步骤：① 明确函数签名与返回值；② 写出主循环 / 主逻辑；③ 补充边界情况（空数据、单元素、非法输入）。',
  sql: '关键步骤：① 确定 FROM 表与 JOIN 关系；② 写出 WHERE 过滤条件；③ 按需加上 GROUP BY / HAVING / ORDER BY / LIMIT。',
  open: '关键步骤：① 先列答题提纲；② 每个要点用一句话加一个例子展开；③ 对照评分要点逐条打勾。',
};

/* ─────────────────── 去剧透 ─────────────────── */

/**
 * 句首结论 / 答案剧透词（需要明确分隔符才算剧透，避免误伤「正确做法是…」「正确实现是…」「答案不在…」）
 *
 * 1. 「正确答案是 B。」「答案：A」「正确选项为 C」「答案是 42。」（后接选项字母或数字）
 * 2. 「参考答案：……」等没有字母 / 数字结论的短语本身
 * 3. 「故选 B」「因此选 A」「故本题选 ABC」「应选择 A」
 * 4. 判断题结论词开头：「正确。」「错误，」「对。」「错，」「不正确：」
 * 5. 空格分隔的结论词：「正确 因为…」「错误 选项…」
 * 6. 「恰恰相反。」「反了。」「正相反，」
 * 7. 「全选。」「全不选。」「四项都正确。」「以上都对。」
 * 8. 英文："The answer is B." / "Answer: C"
 */
const SPOILER_PREFIX_RES: RegExp[] = [
  /^(?:本题的?|该题的?|此题的?)?(?:参考答案|正确答案|正确选项|答案)\s*(?:应?该?是|应为|应选|选|为|[:：])\s*(?:选项\s*)?(?:[A-Da-d]{1,4}|[+-]?\d+(?:\.\d+)?%?)\s*(?:[。.，,、；;：:！!—]+)?\s*/,
  /^(?:本题的?|该题的?|此题的?)?(?:参考答案|正确答案|正确选项|答案)\s*(?:应?该?是|应为|应选|选|为|[:：])\s*(?:[。.，,、；;：:！!—]+)?\s*/,
  /^(?:故|因此|所以|因而)?\s*(?:本题|此题|该题)?\s*应?选(?:择)?\s*[:：]?\s*[A-Da-d]{1,4}\s*(?:[。.，,、；;：:！!—]+)?\s*/,
  /^(?:不?正确|错(?:误)?|对|√|×)\s*(?:的说法|选项|答案)?\s*[。.，,、；;：:！!—]+\s*/,
  /^(?:不?正确|错误)\s+(?=\S)/,
  /^(?:恰恰相反|正相反|反了|说反了)\s*[。.，,、；;：:！!—]+\s*/,
  /^(?:全选|全不选|四项都正确|四项全对|以上(?:都|均)?(?:正确|对|错误|不对|错))\s*(?:[。.，,、；;：:！!—]+)?\s*/,
  /^(?:The\s+)?(?:correct\s+)?answer\s*(?:is|:)\s*(?:[A-Da-d]\.?\s*)?/i,
];

/** 剥离 explanation 句首的结论 / 答案剧透词，只保留思路与推理部分（可连续剥离多层） */
export function stripSpoilerPrefixes(text: string): string {
  let out = (text ?? '').trim();
  for (let round = 0; round < 4; round += 1) {
    let changed = false;
    for (const re of SPOILER_PREFIX_RES) {
      const next = out.replace(re, '');
      if (next !== out) {
        out = next.trim();
        changed = true;
        break;
      }
    }
    if (!changed || !out) break;
  }
  return out.trim();
}

/** 去除 Markdown 标记并压缩空白（保留 `\$` 等转义，交给 <Markdown> 原样渲染） */
export function stripMarkdownInline(text: string): string {
  return (text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*|__|~~/g, '')
    .replace(/(^|\s)\*(\S[^*]*)\*/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 从 explanation 提取 L2 线索：去剧透 → 去 Markdown → 截断约 maxLen 字（优先在句读处收尾） */
export function explanationClue(explanation: string | undefined, maxLen = 90): string {
  const plain = stripMarkdownInline(stripSpoilerPrefixes(explanation ?? ''));
  if (!plain) return '';
  if (plain.length <= maxLen) return plain;
  const slice = plain.slice(0, maxLen);
  const cut = Math.max(slice.lastIndexOf('；'), slice.lastIndexOf('。'), slice.lastIndexOf('，'), slice.lastIndexOf(' '));
  const out = cut >= Math.floor(maxLen * 0.5) ? slice.slice(0, cut) : slice;
  return out.replace(/[，,、；;：:\s]+$/, '') + '…';
}

/* ─────────────────── 兜底 / 解析 ─────────────────── */

/** 确定性兜底三级提示（存量题 100% 可用：5,814/5,814 题都有 explanation） */
export function buildFallbackHints(ex: Exercise, ctx: HintContext = {}): [string, string, string] {
  const title = ctx.lessonTitle?.trim();
  const direction = L1_BY_TYPE[ex.type] ?? L1_BY_TYPE.open;
  const l1 = title ? `先回想知识点「${title}」：${direction}` : direction;
  const steps = L2_STEPS_BY_TYPE[ex.type] ?? L2_STEPS_BY_TYPE.open;
  const clue = explanationClue(ex.explanation);
  const l2 = clue ? `${steps} 解析线索：${clue}` : steps;
  return [l1, l2, L3_LEAD];
}

/**
 * 解析一道题的三级提示：
 * - 显式 hints 合法 → 三级逐字采用（source: 'authored'）；
 * - 否则整体走 buildFallbackHints（source: 'fallback'）。
 */
export function resolveHints(ex: Exercise, ctx: HintContext = {}): ResolvedHints {
  const answer = answerText(ex);
  if (isValidHints(ex.hints)) {
    const [a, b, c] = ex.hints;
    return {
      source: 'authored',
      answer,
      levels: [
        { key: 'l1', label: HINT_LABELS.l1, text: a, source: 'authored' },
        { key: 'l2', label: HINT_LABELS.l2, text: b, source: 'authored' },
        { key: 'l3', label: HINT_LABELS.l3, text: c, source: 'authored' },
      ],
    };
  }
  const [a, b, c] = buildFallbackHints(ex, ctx);
  return {
    source: 'fallback',
    answer,
    levels: [
      { key: 'l1', label: HINT_LABELS.l1, text: a, source: 'fallback' },
      { key: 'l2', label: HINT_LABELS.l2, text: b, source: 'fallback' },
      { key: 'l3', label: HINT_LABELS.l3, text: c, source: 'fallback' },
    ],
  };
}
