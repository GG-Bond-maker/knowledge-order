/**
 * Excel 数据分析课专用响应式 SVG 图解库（按需懒加载，不进入首屏包）。
 * 在 Markdown 正文中以独立块标签调用：
 *   <ExcelSvg name="tidy-vs-messy-table" />
 */
import type { ReactNode } from 'react';
import './ExcelDiagrams.css';

export const EXCEL_SVG_NAMES = [
  'tidy-vs-messy-table',
  'cell-ref-grid',
  'excel-date-serial',
  'excel-errors-map',
  'sumifs-regions',
  'vlookup-anatomy',
  'dynamic-array-spill',
  'pivot-quadrants',
  'star-schema-excel',
  'cond-format-row',
] as const;

export type ExcelSvgName = (typeof EXCEL_SVG_NAMES)[number];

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
      <marker id="xl-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--xl-svg-green)" />
      </marker>
      <marker id="xl-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--xl-svg-blue)" />
      </marker>
      <marker id="xl-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--xl-svg-amber)" />
      </marker>
      <marker id="xl-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--xl-svg-red)" />
      </marker>
      <marker id="xl-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--xl-svg-muted)" />
      </marker>
    </defs>
  );
}

const SPECS: Record<ExcelSvgName, DiagramMeta> = {
  'tidy-vs-messy-table': {
    title: '二维合并报表 vs 一维明细表',
    caption: '图解：二维交叉表适合给人看汇总，但含合并单元格与横向月份列，函数和透视表会频频报错；转为一维明细表后，一行一条记录、一列一个字段，才能直接分析。',
    alt: '对比图：左侧是带有大标题合并单元格和 Q1、Q2 横向列头的脏报表，右侧是表头唯一、无合并单元格、包含城市季度销量三列的一维明细表，中间用箭头标注逆透视转换。',
    viewBox: '0 0 760 280',
    render: () => (
      <>
        <ArrowDefs />
        {/* 左侧：二维脏报表 */}
        <rect x="16" y="16" width="318" height="248" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-red)" strokeWidth="1.5" />
        <text x="175" y="42" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--xl-svg-red)">✗ 给人看的汇总表（不能直接分析）</text>

        <rect x="34" y="58" width="282" height="32" fill="var(--xl-svg-red-soft)" stroke="var(--xl-svg-red)" />
        <text x="175" y="79" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-text)">2025 上半年销量汇总（合并标题行）</text>

        {[
          { y: 90, vals: ['城市', 'Q1', 'Q2'], bg: 'var(--xl-svg-amber-soft)', bold: true },
          { y: 122, vals: ['北京', '120', '150'], bg: 'var(--xl-svg-bg)', bold: false },
          { y: 154, vals: ['（空白）', '80', '95'], bg: 'var(--xl-svg-red-soft)', bold: false },
          { y: 186, vals: ['上海', '98', '132'], bg: 'var(--xl-svg-bg)', bold: false },
        ].map((r, ri) => (
          <g key={ri}>
            {r.vals.map((v, ci) => (
              <g key={ci}>
                <rect x={34 + ci * 94} y={r.y} width="94" height="32" fill={r.bg} stroke="var(--xl-svg-border)" />
                <text x={34 + ci * 94 + 47} y={r.y + 21} textAnchor="middle" fontSize="12" fontWeight={r.bold ? '700' : '400'} fill="var(--xl-svg-text)">{v}</text>
              </g>
            ))}
          </g>
        ))}
        {/* 合并单元格虚线提示 */}
        <text x="175" y="242" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-red)">坑：合并单元格、空行、Q1/Q2 维度藏在列头里</text>

        {/* 中间箭头 */}
        <line x1="342" y1="140" x2="418" y2="140" stroke="var(--xl-svg-green)" strokeWidth="3" markerEnd="url(#xl-arr-green)" />
        <text x="380" y="124" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-green)">拆分 / 逆透视</text>
        <text x="380" y="160" textAnchor="middle" fontSize="11" fill="var(--xl-svg-muted)">Ctrl + T 建表</text>

        {/* 右侧：一维明细表 */}
        <rect x="426" y="16" width="318" height="248" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-green)" strokeWidth="1.5" />
        <text x="585" y="42" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--xl-svg-green)">✓ 一维明细表（Tidy Data）</text>

        {[
          { y: 58, vals: ['城市', '季度', '销量'], bg: 'var(--xl-svg-green-soft)', bold: true },
          { y: 90, vals: ['北京', 'Q1', '120'], bg: 'var(--xl-svg-bg)', bold: false },
          { y: 122, vals: ['北京', 'Q2', '150'], bg: 'var(--xl-svg-bg)', bold: false },
          { y: 154, vals: ['上海', 'Q1', '98'], bg: 'var(--xl-svg-bg)', bold: false },
          { y: 186, vals: ['上海', 'Q2', '132'], bg: 'var(--xl-svg-bg)', bold: false },
        ].map((r, ri) => (
          <g key={ri}>
            {r.vals.map((v, ci) => (
              <g key={ci}>
                <rect x={444 + ci * 94} y={r.y} width="94" height="32" fill={r.bg} stroke="var(--xl-svg-border)" />
                <text x={444 + ci * 94 + 47} y={r.y + 21} textAnchor="middle" fontSize="12" fontWeight={r.bold ? '700' : '400'} fill="var(--xl-svg-text)">{v}</text>
              </g>
            ))}
          </g>
        ))}
        <text x="585" y="242" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-green)">表头唯一 · 一行一记录 · 一列一类型 · 无合并</text>
      </>
    ),
  },

  'cell-ref-grid': {
    title: '四种单元格引用拖拽平移对照',
    caption: '图解：口诀“$ 贴在谁前面，谁就不动”。把公式向右拖 1 列、向下拖 1 行时，只有未加 $ 的列标或行号会跟着平移。',
    alt: '四宫格对比图，展示公式中的 A1、$A$1、A$1、$A1 在向右移动一列并向下移动一行后分别变成 B2、$A$1、B$1、$A2。',
    viewBox: '0 0 760 250',
    render: () => (
      <>
        <ArrowDefs />
        {[
          { x: 16, y: 16, label: '相对引用 A1', start: 'A1', end: 'B2', desc: '列+1，行+1（都动）', color: 'var(--xl-svg-blue)', soft: 'var(--xl-svg-blue-soft)' },
          { x: 392, y: 16, label: '绝对引用 $A$1', start: '$A$1', end: '$A$1', desc: '锁列又锁行（都不动）', color: 'var(--xl-svg-green)', soft: 'var(--xl-svg-green-soft)' },
          { x: 16, y: 132, label: '混合引用 A$1（锁行）', start: 'A$1', end: 'B$1', desc: '列+1，行不动（横向拉表头）', color: 'var(--xl-svg-amber)', soft: 'var(--xl-svg-amber-soft)' },
          { x: 392, y: 132, label: '混合引用 $A1（锁列）', start: '$A1', end: '$A2', desc: '列不动，行+1（纵向拉字段）', color: 'var(--xl-svg-purple)', soft: 'var(--xl-svg-purple-soft)' },
        ].map((c) => (
          <g key={c.label}>
            <rect x={c.x} y={c.y} width="352" height="102" rx="10" fill="var(--xl-svg-panel)" stroke={c.color} strokeWidth="1.5" />
            <text x={c.x + 16} y={c.y + 26} fontSize="13" fontWeight="700" fill={c.color}>{c.label}</text>
            <rect x={c.x + 20} y={c.y + 42} width="96" height="36" rx="6" fill={c.soft} stroke={c.color} />
            <text x={c.x + 68} y={c.y + 65} textAnchor="middle" className="xl-svg-mono" fontSize="14" fontWeight="700" fill="var(--xl-svg-text)">{c.start}</text>
            <line x1={c.x + 124} y1={c.y + 60} x2={c.x + 210} y2={c.y + 60} stroke={c.color} strokeWidth="2.5" markerEnd="url(#xl-arr-muted)" />
            <text x={c.x + 167} y={c.y + 52} textAnchor="middle" fontSize="10.5" fill="var(--xl-svg-muted)">右1格 · 下1格</text>
            <rect x={c.x + 218} y={c.y + 42} width="110" height="36" rx="6" fill="var(--xl-svg-bg)" stroke={c.color} strokeDasharray="4 2" />
            <text x={c.x + 273} y={c.y + 65} textAnchor="middle" className="xl-svg-mono" fontSize="14" fontWeight="700" fill={c.color}>{c.end}</text>
            <text x={c.x + 176} y={c.y + 93} textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-muted)">{c.desc}</text>
          </g>
        ))}
      </>
    ),
  },

  'excel-date-serial': {
    title: 'Excel 日期序列号与时间小数轴',
    caption: '图解：Excel 把日期存为自基准日以来的天数整数，把一天内的时刻存为小数部分（12:00 = 0.5）；1900 与 1904 两套系统整体相差 1462 天。',
    alt: '横轴展示 Excel 1900 日期系统的序列号映射：1900-01-01 为 1，2024-01-01 为 45292，2024-01-01 12:00 为 45292.5，下方对比 1904 系统差 1462 天。',
    viewBox: '0 0 760 225',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="16" width="728" height="194" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-border)" />
        <text x="380" y="42" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--xl-svg-text)">1900 日期系统（Windows 默认）：底层永远是一个浮点数</text>

        <line x1="60" y1="104" x2="700" y2="104" stroke="var(--xl-svg-blue)" strokeWidth="3.5" markerEnd="url(#xl-arr-blue)" />
        {[
          { x: 96, serial: '1', label: '1900-01-01', sub: '起点' },
          { x: 256, serial: '60', label: '1900-02-29*', sub: '历史兼容 bug' },
          { x: 454, serial: '45292', label: '2024-01-01', sub: '整数 = 日期' },
          { x: 632, serial: '45292.5', label: '2024-01-01 12:00', sub: '+0.5 = 半天' },
        ].map((p) => (
          <g key={p.serial}>
            <circle cx={p.x} cy="104" r="7" fill={p.serial === '60' ? 'var(--xl-svg-red)' : 'var(--xl-svg-blue)'} />
            <text x={p.x} y="86" textAnchor="middle" className="xl-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--xl-svg-text)">{p.serial}</text>
            <text x={p.x} y="128" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--xl-svg-text)">{p.label}</text>
            <text x={p.x} y="145" textAnchor="middle" fontSize="10.5" fill="var(--xl-svg-muted)">{p.sub}</text>
          </g>
        ))}

        <rect x="44" y="160" width="672" height="36" rx="6" fill="var(--xl-svg-amber-soft)" stroke="var(--xl-svg-amber)" />
        <text x="380" y="182" textAnchor="middle" fontSize="12" fill="var(--xl-svg-text)">
          ⚠ 1904 系统（Mac 旧版默认）基准为 1904-01-01 = 0 → 跨系统误切会整体偏移 1462 天（4 年零 1 天）
        </text>
      </>
    ),
  },

  'excel-errors-map': {
    title: 'Excel 八大常见错误值排查地图',
    caption: '图解：报错不是“公式坏了”，而是 Excel 在告诉你哪一类契约被打破。按卡片颜色快速定位原因和首查动作。',
    alt: '8 张卡片网格展示 #N/A、#VALUE!、#REF!、#DIV/0!、#NAME?、#NUM!、#####、#SPILL! 的含义与首选排查动作。',
    viewBox: '0 0 760 252',
    render: () => (
      <>
        {[
          { code: '#N/A', cause: '查找不到匹配值', fix: '查类型/空格/精确参数', color: 'var(--xl-svg-blue)', soft: 'var(--xl-svg-blue-soft)' },
          { code: '#VALUE!', cause: '参数类型不合法', fix: '查文本数字/日期文本', color: 'var(--xl-svg-red)', soft: 'var(--xl-svg-red-soft)' },
          { code: '#REF!', cause: '引用行或列被删除', fix: '撤销或改用结构化引用', color: 'var(--xl-svg-red)', soft: 'var(--xl-svg-red-soft)' },
          { code: '#DIV/0!', cause: '分母为 0 或空值', fix: '外层包 IF(分母=0,0,...)', color: 'var(--xl-svg-amber)', soft: 'var(--xl-svg-amber-soft)' },
          { code: '#NAME?', cause: '函数名或引号不认识', fix: '查拼写/中文引号/版本', color: 'var(--xl-svg-purple)', soft: 'var(--xl-svg-purple-soft)' },
          { code: '#NUM!', cause: '数值计算溢出非法', fix: '如 SQRT(-1) 或负日期差', color: 'var(--xl-svg-red)', soft: 'var(--xl-svg-red-soft)' },
          { code: '#####', cause: '列宽太窄或负日期', fix: '双击列边自动拉宽', color: 'var(--xl-svg-teal)', soft: 'var(--xl-svg-teal-soft)' },
          { code: '#SPILL!', cause: '动态数组溢出被挡', fix: '清空右侧/下方占位格', color: 'var(--xl-svg-green)', soft: 'var(--xl-svg-green-soft)' },
        ].map((item, i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const x = 16 + col * 184;
          const y = 16 + row * 114;
          return (
            <g key={item.code}>
              <rect x={x} y={y} width="174" height="100" rx="8" fill="var(--xl-svg-panel)" stroke={item.color} strokeWidth="1.4" />
              <rect x={x + 12} y={y + 12} width="84" height="26" rx="5" fill={item.soft} />
              <text x={x + 54} y={y + 30} textAnchor="middle" className="xl-svg-mono" fontSize="13" fontWeight="700" fill={item.color}>{item.code}</text>
              <text x={x + 12} y={y + 60} fontSize="12" fontWeight="600" fill="var(--xl-svg-text)">{item.cause}</text>
              <text x={x + 12} y={y + 82} fontSize="11" fill="var(--xl-svg-muted)">排查：{item.fix}</text>
            </g>
          );
        })}
      </>
    ),
  },

  'sumifs-regions': {
    title: 'SUMIFS 参数区域对应关系',
    caption: '图解：SUMIFS 把“求和区域”放在第 1 个参数（与 SUMIF 相反！），且所有区域的行数必须完全一致，按行号对齐做“与”筛选后求和。',
    alt: '三列数据表示意图：D2:D6 为求和区域，B2:B6 为城市条件区域筛选北京，C2:C6 为品类条件区域筛选手机，只有同时满足的行高亮并汇总相加。',
    viewBox: '0 0 760 256',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="14" width="728" height="36" rx="8" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-border)" />
        <text x="380" y="37" textAnchor="middle" className="xl-svg-mono" fontSize="13" fontWeight="700" fill="var(--xl-svg-text)">
          =SUMIFS( D2:D6 ,  B2:B6 , &quot;北京&quot; ,  C2:C6 , &quot;手机&quot; )
        </text>

        {/* 标注线 */}
        {[
          { x: 48, w: 150, title: '② 条件区域1：城市', sub: 'B2:B6 = &quot;北京&quot;', color: 'var(--xl-svg-blue)', soft: 'var(--xl-svg-blue-soft)', rows: ['北京', '上海', '北京', '北京', '深圳'], match: [true, false, true, true, false] },
          { x: 222, w: 150, title: '③ 条件区域2：品类', sub: 'C2:C6 = &quot;手机&quot;', color: 'var(--xl-svg-amber)', soft: 'var(--xl-svg-amber-soft)', rows: ['手机', '手机', '平板', '手机', '手机'], match: [true, true, false, true, true] },
          { x: 396, w: 150, title: '① 求和区域：金额', sub: 'D2:D6（放最前面）', color: 'var(--xl-svg-green)', soft: 'var(--xl-svg-green-soft)', rows: ['5000', '4200', '3000', '6800', '5500'], match: [true, false, false, true, false] },
        ].map((col) => (
          <g key={col.title}>
            <rect x={col.x} y="66" width={col.w} height="34" rx="5" fill={col.soft} stroke={col.color} />
            <text x={col.x + col.w / 2} y="88" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={col.color}>{col.title}</text>
            {col.rows.map((v, r) => (
              <g key={r}>
                <rect x={col.x} y={102 + r * 26} width={col.w} height="24" fill={col.match[r] ? col.soft : 'var(--xl-svg-bg)'} stroke="var(--xl-svg-border)" />
                <text x={col.x + col.w / 2} y={118 + r * 26} textAnchor="middle" fontSize="12" fontWeight={col.match[r] ? '700' : '400'} fill="var(--xl-svg-text)">{v}</text>
              </g>
            ))}
          </g>
        ))}

        {/* 结果卡片 */}
        <line x1="552" y1="114" x2="586" y2="148" stroke="var(--xl-svg-green)" strokeWidth="2.5" markerEnd="url(#xl-arr-green)" />
        <line x1="552" y1="192" x2="586" y2="162" stroke="var(--xl-svg-green)" strokeWidth="2.5" markerEnd="url(#xl-arr-green)" />
        <rect x="592" y="114" width="146" height="84" rx="10" fill="var(--xl-svg-green-soft)" stroke="var(--xl-svg-green)" strokeWidth="1.5" />
        <text x="665" y="140" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-green)">同时满足的行</text>
        <text x="665" y="162" textAnchor="middle" className="xl-svg-mono" fontSize="12" fill="var(--xl-svg-text)">5000 + 6800</text>
        <text x="665" y="185" textAnchor="middle" className="xl-svg-mono" fontSize="16" fontWeight="700" fill="var(--xl-svg-green)">= 11800</text>

        <text x="380" y="246" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-muted)">铁律：D2:D6、B2:B6、C2:C6 必须同样都是 5 行，错位哪怕 1 行就会报 #VALUE! 或静默算错</text>
      </>
    ),
  },

  'vlookup-anatomy': {
    title: 'VLOOKUP 四参数解剖与左查限制',
    caption: '图解：VLOOKUP 只能在查找表的“第 1 列”向下找键，然后向右数第 k 列取值；想向左查，请换 INDEX+MATCH 或 XLOOKUP。',
    alt: 'VLOOKUP 四参数示意图：查找值 SKU-02 在表区域第 1 列匹配，向右数到第 3 列取出单价 299，并用虚线警示不能向左查找第 0 列。',
    viewBox: '0 0 760 250',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="14" width="728" height="36" rx="8" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-border)" />
        <text x="380" y="37" textAnchor="middle" className="xl-svg-mono" fontSize="13" fontWeight="700" fill="var(--xl-svg-text)">
          =VLOOKUP( &quot;SKU-02&quot; ,  $B$2:$D$5 ,  3 ,  FALSE )
        </text>

        {/* 左侧禁区：不能向左查 */}
        <rect x="26" y="74" width="110" height="128" rx="6" fill="var(--xl-svg-red-soft)" stroke="var(--xl-svg-red)" strokeDasharray="5 3" />
        <text x="81" y="100" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-red)">A 列（左侧）</text>
        <text x="81" y="128" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-red)">仓库编码</text>
        <text x="81" y="156" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-red)">✗ 无法左查</text>

        {/* 查找区域 B:D */}
        <rect x="156" y="66" width="414" height="144" rx="8" fill="var(--xl-svg-bg)" stroke="var(--xl-svg-blue)" strokeWidth="2" />
        {[
          { x: 164, title: '第 1 列 (B)：查找列', vals: ['SKU-01', 'SKU-02', 'SKU-03', 'SKU-04'], bg: 'var(--xl-svg-blue-soft)' },
          { x: 300, title: '第 2 列 (C)：品名', vals: ['键盘', '鼠标', '支架', '耳机'], bg: 'var(--xl-svg-panel)' },
          { x: 436, title: '第 3 列 (D)：单价', vals: ['399', '299', '129', '599'], bg: 'var(--xl-svg-green-soft)' },
        ].map((c, ci) => (
          <g key={c.title}>
            <rect x={c.x} y="74" width="126" height="28" rx="4" fill={c.bg} />
            <text x={c.x + 63} y="92" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--xl-svg-text)">{c.title}</text>
            {c.vals.map((v, r) => {
              const hit = r === 1 && (ci === 0 || ci === 2);
              return (
                <g key={v}>
                  <rect x={c.x} y={106 + r * 24} width="126" height="22" fill={hit ? (ci === 2 ? 'var(--xl-svg-green-soft)' : 'var(--xl-svg-amber-soft)') : 'var(--xl-svg-bg)'} stroke="var(--xl-svg-border)" />
                  <text x={c.x + 63} y={121 + r * 24} textAnchor="middle" className="xl-svg-mono" fontSize="11.5" fontWeight={hit ? '700' : '400'} fill="var(--xl-svg-text)">{v}</text>
                </g>
              );
            })}
          </g>
        ))}

        {/* 右移箭头 */}
        <line x1="290" y1="141" x2="432" y2="141" stroke="var(--xl-svg-green)" strokeWidth="2.5" markerEnd="url(#xl-arr-green)" />
        <rect x="590" y="96" width="150" height="88" rx="10" fill="var(--xl-svg-green-soft)" stroke="var(--xl-svg-green)" />
        <text x="665" y="122" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-green)">第 4 参数 FALSE</text>
        <text x="665" y="144" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-text)">必须精确匹配</text>
        <text x="665" y="168" textAnchor="middle" className="xl-svg-mono" fontSize="14" fontWeight="700" fill="var(--xl-svg-green)">返回：299</text>

        <text x="380" y="236" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-muted)">三大铁律：① 查找列必在最左 ② 表范围必锁 $ ③ 精确匹配必写 FALSE/0（重复键只返回第一条）</text>
      </>
    ),
  },

  'dynamic-array-spill': {
    title: '动态数组溢出区域与 #SPILL! 阻塞',
    caption: '图解：在 Microsoft 365 / Excel 2021+ 中，只需在左上角单元格写一个公式，结果会自动“溢出”填充蓝框区域；若途中被任何杂物挡住，整块会报 #SPILL!。',
    alt: '左右对比图：左侧展示 E2 输入 FILTER 公式后自动向下向右溢出到 E2:F4 并在周边显示蓝框；右侧展示 F3 存在杂物文字导致溢出受阻并出现 #SPILL!。',
    viewBox: '0 0 760 230',
    render: () => (
      <>
        <ArrowDefs />
        {/* 左侧：正常溢出 */}
        <rect x="16" y="16" width="352" height="198" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-green)" strokeWidth="1.5" />
        <text x="192" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--xl-svg-green)">✓ 正常溢出（仅 E2 含公式）</text>

        <rect x="44" y="62" width="296" height="106" fill="var(--xl-svg-blue-soft)" stroke="var(--xl-svg-blue)" strokeWidth="2.5" rx="4" />
        {[
          ['北京 · 手机', '5000'],
          ['北京 · 平板', '3000'],
          ['北京 · 耳机', '1800'],
        ].map((r, ri) => (
          <g key={ri}>
            <rect x="48" y={66 + ri * 33} width="180" height="31" fill={ri === 0 ? 'var(--xl-svg-bg)' : 'transparent'} stroke="var(--xl-svg-border)" />
            <text x="138" y={86 + ri * 33} textAnchor="middle" fontSize="12" fontWeight={ri === 0 ? '700' : '400'} fill="var(--xl-svg-text)">{r[0]}</text>
            <rect x="228" y={66 + ri * 33} width="108" height="31" fill="transparent" stroke="var(--xl-svg-border)" />
            <text x="282" y={86 + ri * 33} textAnchor="middle" className="xl-svg-mono" fontSize="12" fill="var(--xl-svg-text)">{r[1]}</text>
          </g>
        ))}
        <text x="192" y="192" textAnchor="middle" className="xl-svg-mono" fontSize="11.5" fill="var(--xl-svg-blue)">引用整块动态结果可用：=E2#</text>

        {/* 右侧：#SPILL! */}
        <rect x="392" y="16" width="352" height="198" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-red)" strokeWidth="1.5" />
        <text x="568" y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--xl-svg-red)">✗ 溢出受阻（#SPILL!）</text>

        <rect x="420" y="62" width="296" height="106" fill="none" stroke="var(--xl-svg-red)" strokeWidth="2" strokeDasharray="6 4" rx="4" />
        <rect x="424" y="66" width="180" height="31" fill="var(--xl-svg-red-soft)" stroke="var(--xl-svg-red)" />
        <text x="514" y="86" textAnchor="middle" className="xl-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--xl-svg-red)">#SPILL!</text>

        <rect x="604" y="99" width="108" height="31" fill="var(--xl-svg-amber-soft)" stroke="var(--xl-svg-amber)" strokeWidth="2" />
        <text x="658" y="119" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-amber)">占位杂物 &quot;备注&quot;</text>

        <text x="568" y="192" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-red)">解决：清空虚线框内的非空单元格（哪怕只有一个空格）</text>
      </>
    ),
  },

  'pivot-quadrants': {
    title: '数据透视表四象限与输出映射',
    caption: '图解：把一维明细表的字段拖进四个区域，Excel 会自动完成“分组（行/列）→ 过滤（筛选）→ 聚合（值）”，无需手写一条公式。',
    alt: '左右映射图：左侧是筛选、列、行、值四个字段放置象限，右侧是对应的二维交叉汇总透视表结构。',
    viewBox: '0 0 760 236',
    render: () => (
      <>
        <ArrowDefs />
        {/* 左侧四象限 */}
        {[
          { x: 16, y: 20, title: '筛选（Filters）', val: '年份 = 2025', color: 'var(--xl-svg-purple)', soft: 'var(--xl-svg-purple-soft)' },
          { x: 184, y: 20, title: '列（Columns）', val: '季度 (Q1/Q2)', color: 'var(--xl-svg-blue)', soft: 'var(--xl-svg-blue-soft)' },
          { x: 16, y: 122, title: '行（Rows）', val: '城市 (北京/上海)', color: 'var(--xl-svg-amber)', soft: 'var(--xl-svg-amber-soft)' },
          { x: 184, y: 122, title: '值（Values）', val: '求和: 销量', color: 'var(--xl-svg-green)', soft: 'var(--xl-svg-green-soft)' },
        ].map((q) => (
          <g key={q.title}>
            <rect x={q.x} y={q.y} width="156" height="90" rx="8" fill={q.soft} stroke={q.color} strokeWidth="1.5" />
            <text x={q.x + 12} y={q.y + 26} fontSize="12" fontWeight="700" fill={q.color}>{q.title}</text>
            <rect x={q.x + 12} y={q.y + 42} width="132" height="32" rx="5" fill="var(--xl-svg-bg)" stroke="var(--xl-svg-border)" />
            <text x={q.x + 78} y={q.y + 62} textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-text)">{q.val}</text>
          </g>
        ))}

        <line x1="350" y1="118" x2="404" y2="118" stroke="var(--xl-svg-muted)" strokeWidth="3" markerEnd="url(#xl-arr-muted)" />

        {/* 右侧输出 */}
        <rect x="414" y="20" width="330" height="192" rx="10" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-border)" />
        <rect x="434" y="34" width="140" height="24" rx="4" fill="var(--xl-svg-purple-soft)" stroke="var(--xl-svg-purple)" />
        <text x="504" y="50" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--xl-svg-purple)">筛选：年份 = 2025</text>

        <rect x="434" y="68" width="90" height="28" fill="var(--xl-svg-bg)" stroke="var(--xl-svg-border)" />
        <rect x="524" y="68" width="96" height="28" fill="var(--xl-svg-blue-soft)" stroke="var(--xl-svg-blue)" />
        <rect x="620" y="68" width="96" height="28" fill="var(--xl-svg-blue-soft)" stroke="var(--xl-svg-blue)" />
        <text x="572" y="86" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-blue)">Q1</text>
        <text x="668" y="86" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-blue)">Q2</text>

        {[
          { y: 96, city: '北京', v1: '120', v2: '150' },
          { y: 128, city: '上海', v1: '98', v2: '132' },
          { y: 160, city: '总计', v1: '218', v2: '282' },
        ].map((r) => (
          <g key={r.city}>
            <rect x="434" y={r.y} width="90" height="32" fill="var(--xl-svg-amber-soft)" stroke="var(--xl-svg-border)" />
            <text x="479" y={r.y + 21} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--xl-svg-text)">{r.city}</text>
            <rect x="524" y={r.y} width="96" height="32" fill="var(--xl-svg-green-soft)" stroke="var(--xl-svg-border)" />
            <text x="572" y={r.y + 21} textAnchor="middle" className="xl-svg-mono" fontSize="12" fill="var(--xl-svg-text)">{r.v1}</text>
            <rect x="620" y={r.y} width="96" height="32" fill="var(--xl-svg-green-soft)" stroke="var(--xl-svg-border)" />
            <text x="668" y={r.y + 21} textAnchor="middle" className="xl-svg-mono" fontSize="12" fill="var(--xl-svg-text)">{r.v2}</text>
          </g>
        ))}
      </>
    ),
  },

  'star-schema-excel': {
    title: 'Power Pivot 星型模型（一对多关系）',
    caption: '图解：不要再把所有维度列都用 VLOOKUP 塞进一张宽表。让维度表通过主键“一对多（1 → *）”连向中心的事实表，模型更小、刷新更快、DAX 度量更准确。',
    alt: '星型模型示意图：中心是订单事实表，四周分别连接日期表、商品表和客户表，连线标注 1 对 * 一对多关系。',
    viewBox: '0 0 760 250',
    render: () => (
      <>
        <ArrowDefs />
        {/* 中心事实表 */}
        <rect x="275" y="74" width="210" height="106" rx="10" fill="var(--xl-svg-green-soft)" stroke="var(--xl-svg-green)" strokeWidth="2" />
        <text x="380" y="98" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--xl-svg-green)">事实表：订单明细</text>
        <text x="380" y="120" textAnchor="middle" className="xl-svg-mono" fontSize="11.5" fill="var(--xl-svg-text)">日期 · SKU · 客户ID</text>
        <text x="380" y="140" textAnchor="middle" className="xl-svg-mono" fontSize="11.5" fill="var(--xl-svg-text)">数量 · 成交金额</text>
        <text x="380" y="164" textAnchor="middle" fontSize="10.5" fill="var(--xl-svg-muted)">（只存外键与可度量数值）</text>

        {/* 维度表：日期 */}
        <rect x="20" y="24" width="166" height="82" rx="8" fill="var(--xl-svg-blue-soft)" stroke="var(--xl-svg-blue)" strokeWidth="1.5" />
        <text x="103" y="48" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--xl-svg-blue)">维度表：日期表</text>
        <text x="103" y="70" textAnchor="middle" className="xl-svg-mono" fontSize="11" fill="var(--xl-svg-text)">日期 (唯一主键)</text>
        <text x="103" y="88" textAnchor="middle" fontSize="11" fill="var(--xl-svg-muted)">年 / 季 / 月 / 工作日</text>

        {/* 维度表：商品 */}
        <rect x="20" y="146" width="166" height="82" rx="8" fill="var(--xl-svg-amber-soft)" stroke="var(--xl-svg-amber)" strokeWidth="1.5" />
        <text x="103" y="170" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--xl-svg-amber)">维度表：商品表</text>
        <text x="103" y="192" textAnchor="middle" className="xl-svg-mono" fontSize="11" fill="var(--xl-svg-text)">SKU (唯一主键)</text>
        <text x="103" y="210" textAnchor="middle" fontSize="11" fill="var(--xl-svg-muted)">品类 / 品牌 / 成本</text>

        {/* 维度表：客户 */}
        <rect x="574" y="86" width="166" height="82" rx="8" fill="var(--xl-svg-purple-soft)" stroke="var(--xl-svg-purple)" strokeWidth="1.5" />
        <text x="657" y="110" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--xl-svg-purple)">维度表：客户表</text>
        <text x="657" y="132" textAnchor="middle" className="xl-svg-mono" fontSize="11" fill="var(--xl-svg-text)">客户ID (唯一主键)</text>
        <text x="657" y="150" textAnchor="middle" fontSize="11" fill="var(--xl-svg-muted)">城市 / 渠道 / 等级</text>

        {/* 1:* 连线 */}
        <line x1="186" y1="68" x2="275" y2="108" stroke="var(--xl-svg-blue)" strokeWidth="2" markerEnd="url(#xl-arr-blue)" />
        <text x="208" y="64" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-blue)">1</text>
        <text x="256" y="102" fontSize="13" fontWeight="700" fill="var(--xl-svg-blue)">*</text>

        <line x1="186" y1="184" x2="275" y2="148" stroke="var(--xl-svg-amber)" strokeWidth="2" markerEnd="url(#xl-arr-amber)" />
        <text x="208" y="192" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-amber)">1</text>
        <text x="256" y="160" fontSize="13" fontWeight="700" fill="var(--xl-svg-amber)">*</text>

        <line x1="574" y1="127" x2="485" y2="127" stroke="var(--xl-svg-purple)" strokeWidth="2" markerEnd="url(#xl-arr-muted)" />
        <text x="556" y="119" fontSize="11.5" fontWeight="700" fill="var(--xl-svg-purple)">1</text>
        <text x="500" y="119" fontSize="13" fontWeight="700" fill="var(--xl-svg-purple)">*</text>
      </>
    ),
  },

  'cond-format-row': {
    title: '公式驱动条件格式：=$E2>1000 整行高亮',
    caption: '图解：应用范围选 A2:E5，规则公式只针对左上角 A2 编写：锁住列 $E 不锁行 2，检查到每一行的 A~E 列时都会回头判断该行的 E 列。',
    alt: '四行五列表格示意图，公式 =$E2>1000 作用于 A2:E5，第 2 行与第 4 行因金额大于 1000 被整行高亮标出。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        <rect x="16" y="14" width="728" height="36" rx="8" fill="var(--xl-svg-panel)" stroke="var(--xl-svg-border)" />
        <text x="380" y="37" textAnchor="middle" className="xl-svg-mono" fontSize="13" fontWeight="700" fill="var(--xl-svg-text)">
          应用范围：$A$2:$E$5   ｜   规则公式：=$E2&gt;1000
        </text>

        {[
          { y: 66, cols: ['A 单号', 'B 城市', 'C 品类', 'D 数量', 'E 金额'], hi: false, head: true },
          { y: 96, cols: ['O-01', '北京', '手机', '1', '5000'], hi: true, head: false },
          { y: 126, cols: ['O-02', '上海', '数据线', '3', '120'], hi: false, head: false },
          { y: 156, cols: ['O-03', '广州', '平板', '1', '2800'], hi: true, head: false },
        ].map((r, ri) => (
          <g key={ri}>
            {r.cols.map((txt, ci) => (
              <g key={ci}>
                <rect
                  x={44 + ci * 134}
                  y={r.y}
                  width="134"
                  height="30"
                  fill={r.head ? 'var(--xl-svg-panel)' : r.hi ? 'var(--xl-svg-amber-soft)' : 'var(--xl-svg-bg)'}
                  stroke={ci === 4 && !r.head ? 'var(--xl-svg-amber)' : 'var(--xl-svg-border)'}
                  strokeWidth={ci === 4 && !r.head ? '2' : '1'}
                />
                <text
                  x={44 + ci * 134 + 67}
                  y={r.y + 20}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={r.head || (r.hi && ci === 4) ? '700' : '400'}
                  fill="var(--xl-svg-text)"
                >
                  {txt}
                </text>
              </g>
            ))}
          </g>
        ))}
        <text x="380" y="206" textAnchor="middle" fontSize="11.5" fill="var(--xl-svg-muted)">若忘记写 $ 写成 =E2&gt;1000，B 列会误查 F2、C 列会误查 G2，导致整行高亮失效</text>
      </>
    ),
  },
};

export function ExcelSvgDiagram({ name }: { name: string }) {
  const spec = SPECS[name as ExcelSvgName];
  if (!spec) {
    return <div className="xl-svg-missing">未找到 Excel 图解：{name}</div>;
  }
  return (
    <figure className="xl-svg-figure">
      <div className="xl-svg-scroll">
        <svg
          className="xl-svg-canvas"
          viewBox={spec.viewBox}
          role="img"
          aria-label={spec.alt}
          preserveAspectRatio="xMidYMid meet"
        >
          {spec.render()}
        </svg>
      </div>
      <figcaption className="xl-svg-caption">{spec.caption}</figcaption>
    </figure>
  );
}
