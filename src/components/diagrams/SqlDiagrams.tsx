/**
 * SQL 数据库查询与分析课程专用响应式 SVG 图解库（按需懒加载，不进入首屏包）。
 * 在 Markdown 正文中以独立块标签调用：
 *   <SqlSvg name="retail-er-schema" />
 */
import type { ReactNode } from 'react';
import './SqlDiagrams.css';

export const SQL_SVG_NAMES = [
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
] as const;

export type SqlSvgName = (typeof SQL_SVG_NAMES)[number];

interface DiagramMeta {
  title: string;
  caption: string;
  alt: string;
  viewBox: string;
  render: () => ReactNode;
}

function ArrowDefs() {
  return (
    <defs>
      <marker id="sql-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--sql-svg-blue)" />
      </marker>
      <marker id="sql-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--sql-svg-green)" />
      </marker>
      <marker id="sql-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--sql-svg-amber)" />
      </marker>
      <marker id="sql-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--sql-svg-red)" />
      </marker>
      <marker id="sql-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--sql-svg-muted)" />
      </marker>
    </defs>
  );
}

const SPECS: Record<SqlSvgName, DiagramMeta> = {
  'retail-er-schema': {
    title: 'retail 零售数据库四表 ER 关系图',
    caption: '图解：课程内置 retail 库的 4 张核心表。customers 与 orders 是一对多（1:*），orders 与 order_items 是一对多（1:*），products 与 order_items 是一对多（1:*）。',
    alt: 'ER 实体关系图展示 customers、orders、order_items、products 四张表及主外键一对多连接线。',
    viewBox: '0 0 760 280',
    render: () => (
      <>
        <ArrowDefs />
        {[
          { x: 16, y: 20, w: 170, h: 122, title: 'customers (15行)', color: 'var(--sql-svg-blue)', soft: 'var(--sql-svg-blue-soft)', cols: ['PK customer_id', 'name, city, region', 'signup_date', 'member_level (含NULL)'] },
          { x: 230, y: 20, w: 162, h: 108, title: 'orders (45行)', color: 'var(--sql-svg-green)', soft: 'var(--sql-svg-green-soft)', cols: ['PK order_id', 'FK customer_id', 'order_date', 'status (已完成/已取消)'] },
          { x: 438, y: 20, w: 168, h: 124, title: 'order_items (明细)', color: 'var(--sql-svg-amber)', soft: 'var(--sql-svg-amber-soft)', cols: ['PK item_id', 'FK order_id', 'FK product_id', 'quantity, unit_price, discount'] },
          { x: 438, y: 174, w: 168, h: 92, title: 'products (12行)', color: 'var(--sql-svg-purple)', soft: 'var(--sql-svg-purple-soft)', cols: ['PK product_id', 'product_name, category', 'price, cost'] },
        ].map((t) => (
          <g key={t.title}>
            <rect x={t.x} y={t.y} width={t.w} height={t.h} rx="8" fill="var(--sql-svg-panel)" stroke={t.color} strokeWidth="1.5" />
            <rect x={t.x} y={t.y} width={t.w} height="28" rx="7" fill={t.soft} stroke={t.color} />
            <text x={t.x + t.w / 2} y={t.y + 18} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={t.color}>{t.title}</text>
            {t.cols.map((c, i) => (
              <text key={c} x={t.x + 10} y={t.y + 47 + i * 19} className="sql-svg-mono" fontSize="10.2" fill="var(--sql-svg-text)">{c}</text>
            ))}
          </g>
        ))}

        {/* 连线 1:* */}
        <line x1="186" y1="68" x2="230" y2="68" stroke="var(--sql-svg-blue)" strokeWidth="2" markerEnd="url(#sql-arr-blue)" />
        <text x="195" y="60" fontSize="11" fontWeight="700" fill="var(--sql-svg-blue)">1</text>
        <text x="216" y="60" fontSize="12" fontWeight="700" fill="var(--sql-svg-blue)">*</text>

        <line x1="392" y1="68" x2="438" y2="68" stroke="var(--sql-svg-green)" strokeWidth="2" markerEnd="url(#sql-arr-green)" />
        <text x="401" y="60" fontSize="11" fontWeight="700" fill="var(--sql-svg-green)">1</text>
        <text x="424" y="60" fontSize="12" fontWeight="700" fill="var(--sql-svg-green)">*</text>

        <line x1="522" y1="174" x2="522" y2="144" stroke="var(--sql-svg-purple)" strokeWidth="2" markerEnd="url(#sql-arr-muted)" />
        <text x="530" y="168" fontSize="11" fontWeight="700" fill="var(--sql-svg-purple)">1</text>
        <text x="530" y="156" fontSize="12" fontWeight="700" fill="var(--sql-svg-purple)">*</text>

        {/* 提示卡 */}
        <rect x="16" y="178" width="376" height="84" rx="8" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" strokeDasharray="4 3" />
        <text x="32" y="202" fontSize="12" fontWeight="700" fill="var(--sql-svg-text)">💡 业务口径速记</text>
        <text x="32" y="224" fontSize="11.5" fill="var(--sql-svg-muted)">• 实付金额 = quantity × unit_price × (1 - discount)</text>
        <text x="32" y="244" fontSize="11.5" fill="var(--sql-svg-muted)">• 统计营收时别忘了过滤 status = &apos;已完成&apos; 剔除取消单！</text>

        <rect x="624" y="20" width="120" height="246" rx="8" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="684" y="46" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--sql-svg-text)">键图例</text>
        <text x="636" y="80" className="sql-svg-mono" fontSize="11" fontWeight="700" fill="var(--sql-svg-blue)">PK 主键</text>
        <text x="636" y="100" fontSize="10.5" fill="var(--sql-svg-muted)">唯一且非空</text>
        <text x="636" y="138" className="sql-svg-mono" fontSize="11" fontWeight="700" fill="var(--sql-svg-green)">FK 外键</text>
        <text x="636" y="158" fontSize="10.5" fill="var(--sql-svg-muted)">引用主表 PK</text>
        <text x="636" y="196" className="sql-svg-mono" fontSize="11" fontWeight="700" fill="var(--sql-svg-amber)">1 → *</text>
        <text x="636" y="216" fontSize="10.5" fill="var(--sql-svg-muted)">主表 1 行可</text>
        <text x="636" y="232" fontSize="10.5" fill="var(--sql-svg-muted)">对应多行明细</text>
      </>
    ),
  },

  'sql-types-cast': {
    title: '整数除法陷阱与 CAST 显式类型转换',
    caption: '图解：在 SQLite 与 PostgreSQL 中，两个整数相除会自动截断小数（1 / 2 = 0）；先乘 1.0 或用 CAST(... AS REAL) 即可得到准确浮点比例。',
    alt: '左右对比图：左侧整数除法 1 除以 2 截断为 0；右侧通过乘以 1.0 或 CAST AS REAL 得到 0.5。',
    viewBox: '0 0 760 210',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="18" width="350" height="174" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-red)" strokeWidth="1.5" />
        <text x="191" y="46" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--sql-svg-red)">✗ 整数除法（截断小数）</text>
        <rect x="44" y="66" width="294" height="44" rx="6" fill="var(--sql-svg-red-soft)" stroke="var(--sql-svg-red)" />
        <text x="191" y="93" textAnchor="middle" className="sql-svg-mono" fontSize="15" fontWeight="700" fill="var(--sql-svg-text)">SELECT 3 / 4  →  0</text>
        <text x="191" y="136" textAnchor="middle" fontSize="12" fill="var(--sql-svg-muted)">SQLite / PostgreSQL：INT / INT 仍是 INT</text>
        <text x="191" y="160" textAnchor="middle" fontSize="11.5" fill="var(--sql-svg-red)">导致转化率、占比、毛利率批量变成 0！</text>

        <rect x="394" y="18" width="350" height="174" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-green)" strokeWidth="1.5" />
        <text x="569" y="46" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--sql-svg-green)">✓ 显式转浮点（推荐）</text>
        <rect x="422" y="66" width="294" height="44" rx="6" fill="var(--sql-svg-green-soft)" stroke="var(--sql-svg-green)" />
        <text x="569" y="93" textAnchor="middle" className="sql-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--sql-svg-text)">CAST(3 AS REAL) / 4 → 0.75</text>
        <text x="569" y="136" textAnchor="middle" fontSize="12" fill="var(--sql-svg-muted)">简写等价：3 * 1.0 / 4 → 0.75</text>
        <text x="569" y="160" textAnchor="middle" fontSize="11.5" fill="var(--sql-svg-green)">注：MySQL 中 3 / 4 默认即返回 0.7500</text>
      </>
    ),
  },

  'null-three-valued': {
    title: 'NULL 三值逻辑（TRUE / FALSE / UNKNOWN）真值矩阵',
    caption: '图解：NULL 不是 0 也不是空字符串，它代表“未知”。WHERE 子句只放行 TRUE，会把 FALSE 和 UNKNOWN 全部丢弃。',
    alt: '三值逻辑真值表对比 TRUE、FALSE、UNKNOWN 在 AND 与 OR 运算下的结果，并标注 UNKNOWN = NULL 会被 WHERE 过滤。',
    viewBox: '0 0 760 236',
    render: () => (
      <>
        <rect x="16" y="14" width="728" height="36" rx="8" fill="var(--sql-svg-amber-soft)" stroke="var(--sql-svg-amber)" />
        <text x="380" y="37" textAnchor="middle" className="sql-svg-mono" fontSize="13" fontWeight="700" fill="var(--sql-svg-amber)">
          NULL = NULL → UNKNOWN   ｜   NULL &lt;&gt; &apos;金卡&apos; → UNKNOWN   ｜   NULL IS NULL → TRUE
        </text>

        {/* AND 表 */}
        <g transform="translate(16, 66)">
          <text x="172" y="18" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--sql-svg-blue)">AND 运算规则</text>
          {[
            ['AND', 'TRUE', 'FALSE', 'UNKNOWN'],
            ['TRUE', 'TRUE', 'FALSE', 'UNKNOWN'],
            ['FALSE', 'FALSE', 'FALSE', 'FALSE'],
            ['UNKNOWN', 'UNKNOWN', 'FALSE', 'UNKNOWN'],
          ].map((row, r) => (
            <g key={r}>
              {row.map((cell, c) => (
                <g key={c}>
                  <rect
                    x={c * 86}
                    y={28 + r * 30}
                    width="86"
                    height="30"
                    fill={r === 0 || c === 0 ? 'var(--sql-svg-panel)' : cell === 'TRUE' ? 'var(--sql-svg-green-soft)' : cell === 'FALSE' ? 'var(--sql-svg-red-soft)' : 'var(--sql-svg-amber-soft)'}
                    stroke="var(--sql-svg-border)"
                  />
                  <text x={c * 86 + 43} y={48 + r * 30} textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fontWeight={r === 0 || c === 0 ? '700' : '600'} fill="var(--sql-svg-text)">{cell}</text>
                </g>
              ))}
            </g>
          ))}
        </g>

        {/* OR 表 */}
        <g transform="translate(400, 66)">
          <text x="172" y="18" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--sql-svg-purple)">OR 运算规则</text>
          {[
            ['OR', 'TRUE', 'FALSE', 'UNKNOWN'],
            ['TRUE', 'TRUE', 'TRUE', 'TRUE'],
            ['FALSE', 'TRUE', 'FALSE', 'UNKNOWN'],
            ['UNKNOWN', 'TRUE', 'UNKNOWN', 'UNKNOWN'],
          ].map((row, r) => (
            <g key={r}>
              {row.map((cell, c) => (
                <g key={c}>
                  <rect
                    x={c * 86}
                    y={28 + r * 30}
                    width="86"
                    height="30"
                    fill={r === 0 || c === 0 ? 'var(--sql-svg-panel)' : cell === 'TRUE' ? 'var(--sql-svg-green-soft)' : cell === 'FALSE' ? 'var(--sql-svg-red-soft)' : 'var(--sql-svg-amber-soft)'}
                    stroke="var(--sql-svg-border)"
                  />
                  <text x={c * 86 + 43} y={48 + r * 30} textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fontWeight={r === 0 || c === 0 ? '700' : '600'} fill="var(--sql-svg-text)">{cell}</text>
                </g>
              ))}
            </g>
          ))}
        </g>
        <text x="380" y="228" textAnchor="middle" fontSize="11.5" fill="var(--sql-svg-muted)">记忆：FALSE AND 任何 = FALSE；TRUE OR 任何 = TRUE；NOT(UNKNOWN) 仍是 UNKNOWN</text>
      </>
    ),
  },

  'where-not-in-null': {
    title: 'NOT IN 遇上 NULL 为何整条查询返回 0 行？',
    caption: '图解：x NOT IN (1, NULL) 会被展开成 x<>1 AND x<>NULL，后半截永远是 UNKNOWN，最终整个 AND 永远无法为 TRUE！改用 NOT EXISTS 可彻底免疫。',
    alt: '逻辑展开流程图展示 5 NOT IN (1, NULL) 展开为 5<>1 AND 5<>NULL 即 TRUE AND UNKNOWN 结果为 UNKNOWN 导致返回空集。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="18" width="728" height="90" rx="10" fill="var(--sql-svg-red-soft)" stroke="var(--sql-svg-red)" strokeWidth="1.5" />
        <text x="34" y="42" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-red)">✗ 危险写法：WHERE id NOT IN (1, NULL)</text>
        {[
          { x: 34, w: 132, txt: 'id = 5' },
          { x: 204, w: 184, txt: '5 <> 1  AND  5 <> NULL' },
          { x: 426, w: 152, txt: 'TRUE AND UNKNOWN' },
          { x: 616, w: 108, txt: 'UNKNOWN → 0行!' },
        ].map((b, i) => (
          <g key={b.txt}>
            <rect x={b.x} y="56" width={b.w} height="36" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-red)" />
            <text x={b.x + b.w / 2} y="79" textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fontWeight="700" fill={i === 3 ? 'var(--sql-svg-red)' : 'var(--sql-svg-text)'}>{b.txt}</text>
            {i < 3 && <line x1={b.x + b.w + 4} y1="74" x2={b.x + b.w + 34} y2="74" stroke="var(--sql-svg-red)" strokeWidth="2" markerEnd="url(#sql-arr-red)" />}
          </g>
        ))}

        <rect x="16" y="128" width="728" height="76" rx="10" fill="var(--sql-svg-green-soft)" stroke="var(--sql-svg-green)" strokeWidth="1.5" />
        <text x="34" y="152" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-green)">✓ 安全替代：NOT EXISTS 或过滤掉子查询中的 NULL</text>
        <text x="34" y="180" className="sql-svg-mono" fontSize="12" fill="var(--sql-svg-text)">
          WHERE NOT EXISTS (SELECT 1 FROM sub WHERE sub.id = main.id)   -- 天然免疫 NULL！
        </text>
      </>
    ),
  },

  'count-null-trap': {
    title: '三种 COUNT 与 AVG 对 NULL 的不同行为',
    caption: '图解：对 [金卡, 银卡, NULL, 金卡] 这 4 行数据，COUNT(*)=4、COUNT(列)=3、COUNT(DISTINCT 列)=2；AVG 分母同样只算非 NULL 行！',
    alt: '四行示例数据对比 COUNT(*)、COUNT(member_level)、COUNT(DISTINCT member_level) 分别返回 4、3、2。',
    viewBox: '0 0 760 226',
    render: () => (
      <>
        <rect x="16" y="18" width="210" height="190" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-border)" />
        <text x="121" y="42" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-text)">示例列 member_level</text>
        {['1. 金卡', '2. 银卡', '3. NULL（缺失）', '4. 金卡（重复）'].map((r, i) => (
          <g key={r}>
            <rect x="34" y={56 + i * 34} width="174" height="28" rx="4" fill={i === 2 ? 'var(--sql-svg-amber-soft)' : 'var(--sql-svg-bg)'} stroke="var(--sql-svg-border)" />
            <text x="121" y={75 + i * 34} textAnchor="middle" fontSize="12" fill="var(--sql-svg-text)">{r}</text>
          </g>
        ))}

        {[
          { y: 20, title: 'COUNT(*)', val: '4', desc: '数总行数（含全 NULL 行）', color: 'var(--sql-svg-blue)', soft: 'var(--sql-svg-blue-soft)' },
          { y: 86, title: 'COUNT(member_level)', val: '3', desc: '跳过第 3 行 NULL', color: 'var(--sql-svg-amber)', soft: 'var(--sql-svg-amber-soft)' },
          { y: 152, title: 'COUNT(DISTINCT member_level)', val: '2', desc: '跳过 NULL 且去重（仅金卡/银卡）', color: 'var(--sql-svg-green)', soft: 'var(--sql-svg-green-soft)' },
        ].map((c) => (
          <g key={c.title}>
            <rect x="256" y={c.y} width="488" height="56" rx="8" fill={c.soft} stroke={c.color} strokeWidth="1.5" />
            <text x="276" y={c.y + 24} className="sql-svg-mono" fontSize="13.5" fontWeight="700" fill={c.color}>{c.title}</text>
            <text x="276" y={c.y + 44} fontSize="11.5" fill="var(--sql-svg-muted)">{c.desc}</text>
            <rect x="668" y={c.y + 10} width="58" height="36" rx="6" fill="var(--sql-svg-bg)" stroke={c.color} />
            <text x="697" y={c.y + 34} textAnchor="middle" className="sql-svg-mono" fontSize="18" fontWeight="700" fill={c.color}>{c.val}</text>
          </g>
        ))}
      </>
    ),
  },

  'cond-agg-pivot': {
    title: '条件聚合（行转列透视）：一次扫描算出多口径指标',
    caption: '图解：利用 SUM(CASE WHEN ...) 或 FILTER (WHERE ...)（SQLite 3.30+/PostgreSQL），把原本竖排的多状态行汇总成清晰的一行多列报表。',
    alt: '左右映射图：左侧包含已完成与已取消状态的明细表，右侧通过条件聚合一次输出每城已完成数与已取消数列。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="18" width="268" height="184" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-border)" />
        <text x="150" y="42" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-text)">orders 明细行</text>
        {[
          ['北京', '已完成'],
          ['北京', '已取消'],
          ['北京', '已完成'],
          ['上海', '已完成'],
        ].map((r, i) => (
          <g key={i}>
            <rect x="36" y={56 + i * 32} width="110" height="26" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
            <text x="91" y={73 + i * 32} textAnchor="middle" fontSize="12" fill="var(--sql-svg-text)">{r[0]}</text>
            <rect x="146" y={56 + i * 32} width="118" height="26" fill={r[1] === '已完成' ? 'var(--sql-svg-green-soft)' : 'var(--sql-svg-red-soft)'} stroke="var(--sql-svg-border)" />
            <text x="205" y={73 + i * 32} textAnchor="middle" fontSize="12" fill="var(--sql-svg-text)">{r[1]}</text>
          </g>
        ))}

        <line x1="292" y1="110" x2="354" y2="110" stroke="var(--sql-svg-blue)" strokeWidth="3" markerEnd="url(#sql-arr-blue)" />
        <text x="323" y="96" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--sql-svg-blue)">GROUP BY</text>
        <text x="323" y="128" textAnchor="middle" fontSize="10" fill="var(--sql-svg-muted)">条件计数</text>

        <rect x="364" y="18" width="380" height="184" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-blue)" strokeWidth="1.5" />
        <text x="554" y="42" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-blue)">透视结果（一城一行）</text>
        {[
          { y: 58, vals: ['城市', 'done_cnt', 'cancel_cnt'], head: true },
          { y: 92, vals: ['北京', '2', '1'], head: false },
          { y: 124, vals: ['上海', '1', '0'], head: false },
        ].map((r, ri) => (
          <g key={ri}>
            {r.vals.map((v, ci) => (
              <g key={ci}>
                <rect x={386 + ci * 112} y={r.y} width="112" height="30" fill={r.head ? 'var(--sql-svg-blue-soft)' : 'var(--sql-svg-bg)'} stroke="var(--sql-svg-border)" />
                <text x={386 + ci * 112 + 56} y={r.y + 19} textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fontWeight={r.head ? '700' : '500'} fill="var(--sql-svg-text)">{v}</text>
              </g>
            ))}
          </g>
        ))}
        <text x="554" y="182" textAnchor="middle" className="sql-svg-mono" fontSize="10.5" fill="var(--sql-svg-muted)">
          COUNT(*) FILTER (WHERE status=&apos;已完成&apos;)
        </text>
      </>
    ),
  },

  'join-venn-rows': {
    title: '四种常见 JOIN 连接规则对照',
    caption: '图解：INNER 只取交集；LEFT 保全左表；RIGHT 保全右表（SQLite 3.39+/PG/MySQL）；FULL OUTER 两边全保留，未匹配处补 NULL。',
    alt: '四宫格韦恩图分别高亮 INNER JOIN、LEFT JOIN、RIGHT JOIN 和 FULL OUTER JOIN 保留的数据集合区域。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        {[
          { x: 16, name: 'INNER JOIN', desc: '仅保留两表都匹配', fillL: 'var(--sql-svg-bg)', fillR: 'var(--sql-svg-bg)', fillM: 'var(--sql-svg-blue-soft)', stroke: 'var(--sql-svg-blue)' },
          { x: 204, name: 'LEFT JOIN', desc: '左表全留，右缺补NULL', fillL: 'var(--sql-svg-green-soft)', fillR: 'var(--sql-svg-bg)', fillM: 'var(--sql-svg-green-soft)', stroke: 'var(--sql-svg-green)' },
          { x: 392, name: 'RIGHT JOIN', desc: '右表全留，左缺补NULL', fillL: 'var(--sql-svg-bg)', fillR: 'var(--sql-svg-amber-soft)', fillM: 'var(--sql-svg-amber-soft)', stroke: 'var(--sql-svg-amber)' },
          { x: 580, name: 'FULL OUTER', desc: '两边全留，互缺补NULL', fillL: 'var(--sql-svg-purple-soft)', fillR: 'var(--sql-svg-purple-soft)', fillM: 'var(--sql-svg-purple-soft)', stroke: 'var(--sql-svg-purple)' },
        ].map((j) => (
          <g key={j.name}>
            <rect x={j.x} y="16" width="166" height="188" rx="10" fill="var(--sql-svg-panel)" stroke={j.stroke} strokeWidth="1.4" />
            <text x={j.x + 83} y="42" textAnchor="middle" className="sql-svg-mono" fontSize="12.5" fontWeight="700" fill={j.stroke}>{j.name}</text>
            <circle cx={j.x + 62} cy="108" r="38" fill={j.fillL} stroke={j.stroke} strokeWidth="1.5" />
            <circle cx={j.x + 104} cy="108" r="38" fill={j.fillR} stroke={j.stroke} strokeWidth="1.5" />
            <clipPath id={`clip-${j.name.replace(/\s/g, '')}`}>
              <circle cx={j.x + 62} cy="108" r="38" />
            </clipPath>
            <circle cx={j.x + 104} cy="108" r="38" fill={j.fillM} clipPath={`url(#clip-${j.name.replace(/\s/g, '')})`} />
            <text x={j.x + 50} y="112" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--sql-svg-text)">L</text>
            <text x={j.x + 116} y="112" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--sql-svg-text)">R</text>
            <text x={j.x + 83} y="178" textAnchor="middle" fontSize="11" fill="var(--sql-svg-muted)">{j.desc}</text>
          </g>
        ))}
      </>
    ),
  },

  'join-fanout-trap': {
    title: 'JOIN 一对多行数扇出（金额翻倍）vs 先聚合再关联',
    caption: '图解：1 笔订单（实付 500）直接 JOIN 含 2 件商品的明细表会复制成 2 行，此时 SUM(order_amount) 变成 1000！务必先按 order_id 聚合到同粒度再 JOIN。',
    alt: '上下对比图：上方 1 行订单表关联 2 行明细后复制为 2 行导致金额翻倍；下方先将明细聚合为 1 行再关联保留准确金额。',
    viewBox: '0 0 760 236',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="14" width="728" height="98" rx="10" fill="var(--sql-svg-red-soft)" stroke="var(--sql-svg-red)" strokeWidth="1.4" />
        <text x="34" y="38" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-red)">✗ 直接 1:N JOIN 后 SUM 主表字段 → 金额虚高翻倍！</text>
        <rect x="34" y="50" width="160" height="44" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="114" y="76" textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fill="var(--sql-svg-text)">订单 1001 | 500元</text>
        <line x1="198" y1="72" x2="246" y2="72" stroke="var(--sql-svg-red)" strokeWidth="2" markerEnd="url(#sql-arr-red)" />
        <rect x="252" y="46" width="210" height="52" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="357" y="67" textAnchor="middle" className="sql-svg-mono" fontSize="11" fill="var(--sql-svg-text)">明细 A (1001) → 1001|500|A</text>
        <text x="357" y="87" textAnchor="middle" className="sql-svg-mono" fontSize="11" fill="var(--sql-svg-text)">明细 B (1001) → 1001|500|B</text>
        <line x1="466" y1="72" x2="516" y2="72" stroke="var(--sql-svg-red)" strokeWidth="2" markerEnd="url(#sql-arr-red)" />
        <rect x="522" y="50" width="202" height="44" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-red)" />
        <text x="623" y="76" textAnchor="middle" className="sql-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-red)">SUM = 1000（错了!）</text>

        <rect x="16" y="128" width="728" height="94" rx="10" fill="var(--sql-svg-green-soft)" stroke="var(--sql-svg-green)" strokeWidth="1.4" />
        <text x="34" y="152" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-green)">✓ 正解：先用 CTE/子查询按 order_id 聚合到 1:1，再 JOIN</text>
        <rect x="34" y="164" width="160" height="42" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="114" y="189" textAnchor="middle" className="sql-svg-mono" fontSize="11.5" fill="var(--sql-svg-text)">订单 1001 | 500元</text>
        <line x1="198" y1="185" x2="246" y2="185" stroke="var(--sql-svg-green)" strokeWidth="2" markerEnd="url(#sql-arr-green)" />
        <rect x="252" y="164" width="210" height="42" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="357" y="189" textAnchor="middle" className="sql-svg-mono" fontSize="11" fill="var(--sql-svg-text)">GROUP BY order_id (1行)</text>
        <line x1="466" y1="185" x2="516" y2="185" stroke="var(--sql-svg-green)" strokeWidth="2" markerEnd="url(#sql-arr-green)" />
        <rect x="522" y="164" width="202" height="42" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-green)" />
        <text x="623" y="189" textAnchor="middle" className="sql-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-green)">SUM = 500（准确!）</text>
      </>
    ),
  },

  'set-operations': {
    title: 'SQL 四大集合运算（纵向结果集合并）',
    caption: '图解：集合运算要求上下两个 SELECT 的列数相同且类型兼容；无需去重时永远优先用 UNION ALL（少一次排序去重，更快）。',
    alt: '四列对比图展示 A={1,2} 与 B={2,3} 执行 UNION、UNION ALL、INTERSECT、EXCEPT 后的结果集合。',
    viewBox: '0 0 760 210',
    render: () => (
      <>
        <rect x="16" y="14" width="728" height="32" rx="6" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-border)" />
        <text x="380" y="34" textAnchor="middle" className="sql-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--sql-svg-text)">
          假设查询 A 返回 {`{1, 2}`}   ｜   查询 B 返回 {`{2, 3}`}
        </text>
        {[
          { x: 16, name: 'UNION', res: '{1, 2, 3}', note: '并集 + 去重（较慢）', color: 'var(--sql-svg-blue)', soft: 'var(--sql-svg-blue-soft)' },
          { x: 204, name: 'UNION ALL', res: '{1, 2, 2, 3}', note: '并集不去重（推荐/快）', color: 'var(--sql-svg-green)', soft: 'var(--sql-svg-green-soft)' },
          { x: 392, name: 'INTERSECT', res: '{2}', note: '两结果集共有交集', color: 'var(--sql-svg-amber)', soft: 'var(--sql-svg-amber-soft)' },
          { x: 580, name: 'EXCEPT', res: '{1}', note: 'A 有但 B 没有的差集', color: 'var(--sql-svg-purple)', soft: 'var(--sql-svg-purple-soft)' },
        ].map((op) => (
          <g key={op.name}>
            <rect x={op.x} y="62" width="166" height="132" rx="10" fill="var(--sql-svg-panel)" stroke={op.color} strokeWidth="1.5" />
            <text x={op.x + 83} y="88" textAnchor="middle" className="sql-svg-mono" fontSize="13" fontWeight="700" fill={op.color}>{op.name}</text>
            <rect x={op.x + 18} y="106" width="130" height="40" rx="6" fill={op.soft} stroke={op.color} />
            <text x={op.x + 83} y="131" textAnchor="middle" className="sql-svg-mono" fontSize="14" fontWeight="700" fill="var(--sql-svg-text)">{op.res}</text>
            <text x={op.x + 83} y="172" textAnchor="middle" fontSize="11" fill="var(--sql-svg-muted)">{op.note}</text>
          </g>
        ))}
      </>
    ),
  },

  'window-rank-compare': {
    title: 'ROW_NUMBER vs RANK vs DENSE_RANK 并列分数对比',
    caption: '图解：面对 [100, 90, 90, 80] 四个得分，ROW_NUMBER 强制连续编号；RANK 并列跳号（1,2,2,4）；DENSE_RANK 并列不跳号（1,2,2,3）。',
    alt: '对比表格展示得分 100、90、90、80 在 ROW_NUMBER、RANK、DENSE_RANK 三个窗口函数下的不同排名结果。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        {[
          { y: 20, vals: ['金额得分', 'ROW_NUMBER()', 'RANK()', 'DENSE_RANK()'], head: true },
          { y: 58, vals: ['100', '1', '1', '1'], head: false },
          { y: 94, vals: ['90（并列）', '2', '2', '2'], head: false, hi: true },
          { y: 130, vals: ['90（并列）', '3', '2', '2'], head: false, hi: true },
          { y: 166, vals: ['80', '4', '4（跳号）', '3（不跳号）'], head: false },
        ].map((r, ri) => (
          <g key={ri}>
            {r.vals.map((v, ci) => {
              const bg = r.head
                ? 'var(--sql-svg-panel)'
                : r.hi && ci > 0
                  ? 'var(--sql-svg-amber-soft)'
                  : ri === 4 && ci >= 2
                    ? (ci === 2 ? 'var(--sql-svg-red-soft)' : 'var(--sql-svg-green-soft)')
                    : 'var(--sql-svg-bg)';
              return (
                <g key={ci}>
                  <rect x={24 + ci * 178} y={r.y} width="178" height="36" fill={bg} stroke="var(--sql-svg-border)" />
                  <text
                    x={24 + ci * 178 + 89}
                    y={r.y + 23}
                    textAnchor="middle"
                    className={r.head || ci === 0 ? '' : 'sql-svg-mono'}
                    fontSize={r.head ? '12.5' : '12.5'}
                    fontWeight={r.head || (ri === 4 && ci >= 2) ? '700' : '500'}
                    fill="var(--sql-svg-text)"
                  >
                    {v}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </>
    ),
  },

  'window-frame-slide': {
    title: '滑动窗口帧：ROWS BETWEEN 2 PRECEDING AND CURRENT ROW',
    caption: '图解：计算“近 3 月移动平均”时，窗口帧只覆盖当前行及前 2 行；前两行不足 3 行时自动按实际存在的 1 行 / 2 行求平均。',
    alt: '五个月度柱格示意图，高亮显示第 4 月对应的滑动窗口帧覆盖第 2、3、4 月共 3 行数据。',
    viewBox: '0 0 760 206',
    render: () => (
      <>
        <rect x="16" y="14" width="728" height="34" rx="6" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-border)" />
        <text x="380" y="36" textAnchor="middle" className="sql-svg-mono" fontSize="12" fontWeight="700" fill="var(--sql-svg-text)">
          AVG(rev) OVER (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)
        </text>
        {[
          { x: 34, m: '1月', v: '100', inWin: false, cur: false },
          { x: 174, m: '2月', v: '120', inWin: true, cur: false },
          { x: 314, m: '3月', v: '140', inWin: true, cur: false },
          { x: 454, m: '4月', v: '160', inWin: true, cur: true },
          { x: 594, m: '5月', v: '180', inWin: false, cur: false },
        ].map((b) => (
          <g key={b.m}>
            <rect
              x={b.x}
              y="72"
              width="126"
              height="68"
              rx="8"
              fill={b.cur ? 'var(--sql-svg-green-soft)' : b.inWin ? 'var(--sql-svg-blue-soft)' : 'var(--sql-svg-panel)'}
              stroke={b.cur ? 'var(--sql-svg-green)' : b.inWin ? 'var(--sql-svg-blue)' : 'var(--sql-svg-border)'}
              strokeWidth={b.cur ? '2.5' : '1.5'}
            />
            <text x={b.x + 63} y="98" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--sql-svg-text)">{b.m}</text>
            <text x={b.x + 63} y="122" textAnchor="middle" className="sql-svg-mono" fontSize="14" fill="var(--sql-svg-text)">{b.v}</text>
          </g>
        ))}
        {/* 括号覆盖 2月-4月 */}
        <path d="M 174 148 L 174 162 L 580 162 L 580 148" fill="none" stroke="var(--sql-svg-blue)" strokeWidth="2.5" />
        <text x="377" y="185" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--sql-svg-blue)">
          当前行 = 4月：窗口帧 = (120 + 140 + 160) / 3 = 140.0
        </text>
      </>
    ),
  },

  'btree-index-lookup': {
    title: '全表扫描（SCAN）vs B-Tree 索引查找（SEARCH）',
    caption: '图解：无索引时数据库必须从第 1 行逐行翻到最后 1 行（SCAN）；建立 B-Tree 索引后按有序树结构二分定位（SEARCH），查找成本从 O(n) 骤降至 O(log n)。',
    alt: '左右对比图：左侧全表扫描逐行遍历全部记录；右侧 B-Tree 索引经根节点和分支节点快速定位目标行，并标注覆盖索引免回表。',
    viewBox: '0 0 760 236',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="16" width="320" height="204" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-red)" strokeWidth="1.4" />
        <text x="176" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--sql-svg-red)">无索引：SCAN orders (O(n))</text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <rect x="44" y={60 + i * 26} width="264" height="20" rx="3" fill={i === 3 ? 'var(--sql-svg-amber-soft)' : 'var(--sql-svg-bg)'} stroke="var(--sql-svg-border)" />
            <text x="176" y={74 + i * 26} textAnchor="middle" className="sql-svg-mono" fontSize="10.5" fill="var(--sql-svg-text)">
              {i === 3 ? '→ 第 4 百万行：命中!' : `检查第 ${i + 1} 百万行…`}
            </text>
          </g>
        ))}
        <text x="176" y="206" textAnchor="middle" fontSize="11" fill="var(--sql-svg-red)">哪怕找到目标，仍得扫完整张大表</text>

        <rect x="358" y="16" width="386" height="204" rx="10" fill="var(--sql-svg-panel)" stroke="var(--sql-svg-green)" strokeWidth="1.4" />
        <text x="551" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--sql-svg-green)">B-Tree 索引：SEARCH USING INDEX (O(log n))</text>
        <rect x="491" y="58" width="120" height="30" rx="6" fill="var(--sql-svg-blue-soft)" stroke="var(--sql-svg-blue)" />
        <text x="551" y="77" textAnchor="middle" className="sql-svg-mono" fontSize="11" fontWeight="700" fill="var(--sql-svg-text)">根节点 [&lt;1030 | ≥1030]</text>
        <line x1="521" y1="88" x2="450" y2="114" stroke="var(--sql-svg-muted)" strokeWidth="1.5" />
        <line x1="581" y1="88" x2="646" y2="114" stroke="var(--sql-svg-green)" strokeWidth="2.5" markerEnd="url(#sql-arr-green)" />
        <rect x="386" y="116" width="120" height="28" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-border)" />
        <text x="446" y="134" textAnchor="middle" className="sql-svg-mono" fontSize="10.5" fill="var(--sql-svg-muted)">1001..1029</text>
        <rect x="590" y="116" width="128" height="28" rx="6" fill="var(--sql-svg-green-soft)" stroke="var(--sql-svg-green)" />
        <text x="654" y="134" textAnchor="middle" className="sql-svg-mono" fontSize="10.5" fontWeight="700" fill="var(--sql-svg-green)">1030..1045 ✓</text>
        <line x1="654" y1="144" x2="654" y2="164" stroke="var(--sql-svg-green)" strokeWidth="2" markerEnd="url(#sql-arr-green)" />
        <rect x="386" y="168" width="332" height="36" rx="6" fill="var(--sql-svg-bg)" stroke="var(--sql-svg-green)" />
        <text x="552" y="190" textAnchor="middle" fontSize="11.5" fill="var(--sql-svg-text)">
          只需 2~3 次跳转定位目标；若索引含全部查询列 = 覆盖索引（免回表）
        </text>
      </>
    ),
  },
};

export function SqlSvgDiagram({ name }: { name: string }) {
  const spec = SPECS[name as SqlSvgName];
  if (!spec) {
    return <div className="sql-svg-missing">未找到 SQL 图解：{name}</div>;
  }
  return (
    <figure className="sql-svg-figure">
      <div className="sql-svg-scroll">
        <svg
          className="sql-svg-canvas"
          viewBox={spec.viewBox}
          role="img"
          aria-label={spec.alt}
          preserveAspectRatio="xMidYMid meet"
        >
          {spec.render()}
        </svg>
      </div>
      <figcaption className="sql-svg-caption">{spec.caption}</figcaption>
    </figure>
  );
}
