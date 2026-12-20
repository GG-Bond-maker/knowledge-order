/**
 * 题目标签有效性判定（Phase 4 B4）
 *
 * 题库里的 `tags` 混有大量噪声（单字母 U/K/D、纯数字、web-crawling-c11 之类的章节 id、
 * 「开放题 / 填空题 / 编程 / 综合」这类题型与通用词）。薄弱点诊断与目录投影都用同一套口径
 * 过滤出可用于分组的「有效标签」。
 *
 * 本模块无任何依赖（纯函数），可被 esbuild 打包后由 phase4-guards.mjs 直接断言；
 * server/catalog.mjs 为 ESM 服务端模块无法加载 TS，内联了完全同口径的实现，
 * phase4-guards 会在同一组样例标签上校验两处结果逐项一致。
 */

/** 题型 / 通用噪声词（中文原样；英文按小写比较） */
const GENERIC_TAGS = new Set<string>([
  '开放题',
  '填空题',
  '判断题',
  '多选题',
  '单选题',
  '选择题',
  '简答题',
  '代码题',
  '编程题',
  '计算题',
  '分析题',
  '应用题',
  '概念题',
  '综合题',
  '基础题',
  '练习',
  '习题',
  '题目',
  '好问题',
  '单选',
  '多选',
  '判断',
  '填空',
  '简答',
  '编程',
  '代码',
  '综合',
  '综合分析',
  '综合操作',
  '综合大作业',
  '端到端实战',
  '概念',
  '概念辨析',
  '基础',
  '基础概念',
  '基本概念',
  '核心概念',
  '基础知识',
  '编程实操',
  '编程实战',
  '代码实战',
  '代码实现',
  '算法实战',
  'python编程',
  'sql',
  'sql题',
  'open',
  'code',
  'single',
  'multiple',
  'judge',
  'fill',
  'other',
  'misc',
  'question',
  'exercise',
]);

/** 有效标签：去空白后长度 2–32，非纯数字/标点，非题型通用词，非章节 id（如 web-crawling-c11） */
export function isUsefulTag(tag: unknown): tag is string {
  if (typeof tag !== 'string') return false;
  const t = tag.trim();
  if (t.length < 2 || t.length > 32) return false;
  if (GENERIC_TAGS.has(t) || GENERIC_TAGS.has(t.toLowerCase())) return false;
  // 纯数字 / 纯标点（如 429、200、--）
  if (/^[\d\s.,%/+-]+$/.test(t)) return false;
  // 课程章节 id 噪声：web-crawling-c11、llm-a1-c2、algo-ch3 …
  if (/^[a-z][a-z0-9-]*-(?:c|ch|l|e|ex|q)\d+$/i.test(t)) return false;
  return true;
}

/** 过滤出有效标签（去重、保持原顺序、最多 limit 个） */
export function filterUsefulTags(tags: unknown, limit = 3): string[] {
  if (!Array.isArray(tags)) return [];
  const out: string[] = [];
  for (const tag of tags) {
    if (!isUsefulTag(tag)) continue;
    const t = tag.trim();
    if (out.includes(t)) continue;
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}
