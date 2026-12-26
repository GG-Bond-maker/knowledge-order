/**
 * Python 样板课专用响应式 SVG 图解库（按需懒加载，不进入首屏包）。
 * 在 Markdown 正文中以独立块标签调用：
 *   <PythonSvg name="var-reference" />
 */
import type { ReactNode } from 'react';
import './PythonDiagrams.css';

export const PYTHON_SVG_NAMES = [
  'traceback-anatomy',
  'var-reference',
  'float-precision',
  'str-slice-ruler',
  'list-copy-memory',
  'tuple-unpack-star',
  'dict-hash-lookup',
  'gen-vs-list-memory',
  'venv-isolation',
  'json-python-mapping',
  'class-instance-memory',
  'boundary-equivalence',
] as const;

export type PythonSvgName = (typeof PYTHON_SVG_NAMES)[number];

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
      <marker id="py-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--py-svg-blue)" />
      </marker>
      <marker id="py-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--py-svg-green)" />
      </marker>
      <marker id="py-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--py-svg-amber)" />
      </marker>
      <marker id="py-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--py-svg-red)" />
      </marker>
      <marker id="py-arr-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--py-svg-muted)" />
      </marker>
    </defs>
  );
}

const SPECS: Record<PythonSvgName, DiagramMeta> = {
  'traceback-anatomy': {
    title: 'Traceback 四要素解剖图',
    caption: '图解：读报错永远“从下往上”——先看第 ① 步错误类型与原因，再回看第 ②~④ 步定位代码行与文件名。',
    alt: 'Python Traceback 四要素标注图，展示自底向上阅读顺序：错误类型与说明、出错代码行、行号与文件名、调用栈顶层提示。',
    viewBox: '0 0 760 270',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="16" width="510" height="238" rx="10" fill="var(--py-svg-panel)" stroke="var(--py-svg-border)" />
        <text x="34" y="42" fontSize="13" fontWeight="700" fill="var(--py-svg-muted)">Python 报错输出（从上到下是调用顺序）</text>

        <rect x="30" y="56" width="482" height="36" rx="6" fill="var(--py-svg-bg)" stroke="var(--py-svg-border)" />
        <text x="42" y="79" className="py-svg-mono" fontSize="13" fill="var(--py-svg-muted)">Traceback (most recent call last):</text>

        <rect x="30" y="102" width="482" height="40" rx="6" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" />
        <text x="42" y="127" className="py-svg-mono" fontSize="13" fill="var(--py-svg-text)">  File &quot;card.py&quot;, line 4, in &lt;module&gt;</text>

        <rect x="30" y="152" width="482" height="40" rx="6" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" />
        <text x="42" y="177" className="py-svg-mono" fontSize="13" fill="var(--py-svg-text)">    print(&quot;平均分:&quot;, 100 / 0)</text>

        <rect x="30" y="202" width="482" height="40" rx="6" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
        <text x="42" y="227" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-red)">ZeroDivisionError: division by zero</text>

        {/* 自底向上箭头 */}
        <line x1="556" y1="226" x2="556" y2="74" stroke="var(--py-svg-red)" strokeWidth="3" markerEnd="url(#py-arr-red)" />
        <text x="546" y="58" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--py-svg-red)">阅读方向</text>

        {/* 四要素标注 */}
        <line x1="512" y1="222" x2="582" y2="222" stroke="var(--py-svg-red)" strokeDasharray="4 3" />
        <text x="588" y="218" fontSize="13" fontWeight="700" fill="var(--py-svg-red)">① 错误类型与原因</text>
        <text x="588" y="236" fontSize="11.5" fill="var(--py-svg-muted)">先看：到底发生了什么错</text>

        <line x1="512" y1="172" x2="582" y2="172" stroke="var(--py-svg-amber)" strokeDasharray="4 3" />
        <text x="588" y="168" fontSize="13" fontWeight="700" fill="var(--py-svg-amber)">② 出错代码行</text>
        <text x="588" y="186" fontSize="11.5" fill="var(--py-svg-muted)">定位：具体哪一句触发异常</text>

        <line x1="512" y1="122" x2="582" y2="122" stroke="var(--py-svg-blue)" strokeDasharray="4 3" />
        <text x="588" y="118" fontSize="13" fontWeight="700" fill="var(--py-svg-blue)">③ 文件名与行号</text>
        <text x="588" y="136" fontSize="11.5" fill="var(--py-svg-muted)">去 card.py 的第 4 行检查</text>

        <line x1="512" y1="74" x2="582" y2="74" stroke="var(--py-svg-muted)" strokeDasharray="4 3" />
        <text x="588" y="70" fontSize="13" fontWeight="700" fill="var(--py-svg-text)">④ 调用回溯起点</text>
        <text x="588" y="88" fontSize="11.5" fill="var(--py-svg-muted)">多层调用时按栈从外到内列</text>
      </>
    ),
  },

  'var-reference': {
    title: '变量是“标签”，不是“盒子”',
    caption: '图解：b = a 让两个标签指向同一个整数对象 10；随后 a = 20 只是把标签 a 撕下来贴到新对象 20 上，b 仍指向 10。',
    alt: '三阶段内存引用图：首先 a 指向对象 10，然后 b = a 使 a 和 b 同时指向对象 10，最后 a = 20 使 a 改指新对象 20 而 b 仍指向 10。',
    viewBox: '0 0 760 230',
    render: () => (
      <>
        <ArrowDefs />
        {[
          { x: 14, title: '① a = 10', sub: '创建 10，贴上标签 a' },
          { x: 264, title: '② b = a', sub: '复制标签，共享同一对象' },
          { x: 514, title: '③ a = 20', sub: '撕下 a 贴到新对象 20' },
        ].map((col, idx) => (
          <g key={col.title}>
            <rect x={col.x} y="16" width="232" height="198" rx="10" fill="var(--py-svg-panel)" stroke="var(--py-svg-border)" />
            <text x={col.x + 116} y="42" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-text)">
              {col.title}
            </text>
            <text x={col.x + 116} y="62" textAnchor="middle" fontSize="11.5" fill="var(--py-svg-muted)">
              {col.sub}
            </text>
            {/* labels */}
            <rect x={col.x + 22} y="92" width="52" height="32" rx="6" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" />
            <text x={col.x + 48} y="113" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-blue)">a</text>
            {idx >= 1 && (
              <>
                <rect x={col.x + 22} y="148" width="52" height="32" rx="6" fill="var(--py-svg-purple-soft)" stroke="var(--py-svg-purple)" />
                <text x={col.x + 48} y="169" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-purple)">b</text>
              </>
            )}
            {/* objects */}
            {idx < 2 ? (
              <>
                <circle cx={col.x + 168} cy="134" r="32" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" strokeWidth="2" />
                <text x={col.x + 168} y="132" textAnchor="middle" className="py-svg-mono" fontSize="16" fontWeight="700" fill="var(--py-svg-text)">10</text>
                <text x={col.x + 168} y="149" textAnchor="middle" fontSize="10" fill="var(--py-svg-muted)">int</text>
                <line x1={col.x + 74} y1="108" x2={col.x + 132} y2="124" stroke="var(--py-svg-blue)" strokeWidth="2.2" markerEnd="url(#py-arr-blue)" />
                {idx === 1 && (
                  <line x1={col.x + 74} y1="164" x2={col.x + 132} y2="144" stroke="var(--py-svg-blue)" strokeWidth="2.2" markerEnd="url(#py-arr-blue)" />
                )}
              </>
            ) : (
              <>
                <circle cx={col.x + 168} cy="106" r="28" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" strokeWidth="2" />
                <text x={col.x + 168} y="106" textAnchor="middle" className="py-svg-mono" fontSize="15" fontWeight="700" fill="var(--py-svg-text)">20</text>
                <text x={col.x + 168} y="121" textAnchor="middle" fontSize="9.5" fill="var(--py-svg-muted)">int (新)</text>

                <circle cx={col.x + 168} cy="168" r="28" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" strokeWidth="2" />
                <text x={col.x + 168} y="168" textAnchor="middle" className="py-svg-mono" fontSize="15" fontWeight="700" fill="var(--py-svg-text)">10</text>
                <text x={col.x + 168} y="183" textAnchor="middle" fontSize="9.5" fill="var(--py-svg-muted)">int (原)</text>

                <line x1={col.x + 74} y1="108" x2={col.x + 136} y2="106" stroke="var(--py-svg-amber)" strokeWidth="2.2" markerEnd="url(#py-arr-amber)" />
                <line x1={col.x + 74} y1="164" x2={col.x + 136} y2="168" stroke="var(--py-svg-green)" strokeWidth="2.2" markerEnd="url(#py-arr-green)" />
              </>
            )}
          </g>
        ))}
      </>
    ),
  },

  'float-precision': {
    title: '为什么 0.1 + 0.2 != 0.3：二进制 float vs 十进制 Decimal',
    caption: '图解：十进制 0.1 换算成二进制是无限循环小数，IEEE 754 64 位浮点只能截断到 53 位有效数字，相加后误差被放大为 0.30000000000000004；金额计算应改用 Decimal("0.1")。',
    alt: '对比图：上方显示 float 将 0.1 和 0.2 存储为无限循环二进制的近似值，相加得 0.30000000000000004；下方显示 Decimal 按十进制精确存储，相加得 0.3。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        <rect x="16" y="16" width="728" height="90" rx="10" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
        <text x="34" y="42" fontSize="14" fontWeight="700" fill="var(--py-svg-red)">float（IEEE 754 二进制浮点）：近似值截断</text>
        <text x="34" y="68" className="py-svg-mono" fontSize="12.5" fill="var(--py-svg-text)">
          0.1 → 0.00011001100110011...₂ （无限循环，53 位处四舍五入截断）
        </text>
        <text x="34" y="92" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-red)">
          0.1 + 0.2  ==  0.30000000000000004   →   0.1 + 0.2 == 0.3 结果为 False
        </text>

        <rect x="16" y="122" width="728" height="82" rx="10" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
        <text x="34" y="148" fontSize="14" fontWeight="700" fill="var(--py-svg-green)">decimal.Decimal（十进制精确表示）：必须传字符串构造</text>
        <text x="34" y="172" className="py-svg-mono" fontSize="12.5" fill="var(--py-svg-text)">
          Decimal(&quot;0.1&quot;) → 1 × 10⁻¹  （精确无误差）
        </text>
        <text x="34" y="194" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-green)">
          Decimal(&quot;0.1&quot;) + Decimal(&quot;0.2&quot;) == Decimal(&quot;0.3&quot;)   →   结果为 True
        </text>
      </>
    ),
  },

  'str-slice-ruler': {
    title: '字符串正负索引与切片左闭右开坐标尺',
    caption: '图解：切刀位置在字符之间；s[1:4] 取索引 1、2、3（不含终点 4），得到 "YTH"；s[-4:-1] 同样得到 "YTH"；s[::-1] 反向步长得到 "NOHTYP"。',
    alt: '字符串 PYTHON 的索引坐标尺，上方标出正索引 0 到 5，下方标出负索引 -6 到 -1，并高亮切片 s[1:4] 为 YTH。',
    viewBox: '0 0 760 225',
    render: () => {
      const chars = ['P', 'Y', 'T', 'H', 'O', 'N'];
      const startX = 110;
      const cellW = 90;
      return (
        <>
          <text x="380" y="28" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--py-svg-text)">
            s = &quot;PYTHON&quot;  （长度 len(s) == 6）
          </text>
          {/* 正索引 */}
          <text x="48" y="64" fontSize="12" fontWeight="700" fill="var(--py-svg-blue)">正索引</text>
          {chars.map((c, i) => {
            const x = startX + i * cellW;
            const inSlice = i >= 1 && i < 4;
            return (
              <g key={c + i}>
                <text x={x + cellW / 2} y="64" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-blue)">
                  {i}
                </text>
                <rect
                  x={x}
                  y="76"
                  width={cellW}
                  height="54"
                  fill={inSlice ? 'var(--py-svg-amber-soft)' : 'var(--py-svg-panel)'}
                  stroke={inSlice ? 'var(--py-svg-amber)' : 'var(--py-svg-border)'}
                  strokeWidth={inSlice ? '2.5' : '1.5'}
                />
                <text x={x + cellW / 2} y="110" textAnchor="middle" className="py-svg-mono" fontSize="22" fontWeight="700" fill="var(--py-svg-text)">
                  {c}
                </text>
                <text x={x + cellW / 2} y="152" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-purple)">
                  {i - 6}
                </text>
              </g>
            );
          })}
          <text x="48" y="152" fontSize="12" fontWeight="700" fill="var(--py-svg-purple)">负索引</text>

          {/* 切片括号 s[1:4] */}
          <line x1={startX + cellW} y1="170" x2={startX + 4 * cellW} y2="170" stroke="var(--py-svg-amber)" strokeWidth="3" />
          <line x1={startX + cellW} y1="162" x2={startX + cellW} y2="176" stroke="var(--py-svg-amber)" strokeWidth="3" />
          <line x1={startX + 4 * cellW} y1="162" x2={startX + 4 * cellW} y2="176" stroke="var(--py-svg-amber)" strokeWidth="3" />
          <text x={startX + 2.5 * cellW} y="192" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-amber)">
            s[1:4] == &quot;YTH&quot;  （含起点 1，不含终点 4）
          </text>
          <text x="380" y="214" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-muted)">
            常用速记：s[:3] == &quot;PYT&quot;   |   s[3:] == &quot;HON&quot;   |   s[-2:] == &quot;ON&quot;   |   s[::-1] == &quot;NOHTYP&quot;
          </text>
        </>
      );
    },
  },

  'list-copy-memory': {
    title: '列表：别名、浅拷贝与深拷贝内存对比',
    caption: '图解：b = a 共享整个外层列表；a.copy() 只复制外层，内层子列表仍共享；copy.deepcopy(a) 连同内层对象全部独立复制。',
    alt: '三栏内存图对比列表赋值别名、浅拷贝和深拷贝的内外层对象共享关系。',
    viewBox: '0 0 760 230',
    render: () => (
      <>
        <ArrowDefs />
        {[
          { x: 14, t: '别名：b = a', d: '内外层全共享', mode: 'alias' },
          { x: 264, t: '浅拷贝：b = a.copy()', d: '外层独立，内层共享', mode: 'shallow' },
          { x: 514, t: '深拷贝：deepcopy(a)', d: '内外层完全独立', mode: 'deep' },
        ].map((c) => (
          <g key={c.mode}>
            <rect x={c.x} y="14" width="232" height="202" rx="10" fill="var(--py-svg-panel)" stroke="var(--py-svg-border)" />
            <text x={c.x + 116} y="38" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-text)">{c.t}</text>
            <text x={c.x + 116} y="56" textAnchor="middle" fontSize="11.5" fill="var(--py-svg-muted)">{c.d}</text>

            <rect x={c.x + 18} y="76" width="36" height="24" rx="5" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" />
            <text x={c.x + 36} y="93" textAnchor="middle" className="py-svg-mono" fontSize="12" fontWeight="700" fill="var(--py-svg-blue)">a</text>
            <rect x={c.x + 18} y="138" width="36" height="24" rx="5" fill="var(--py-svg-purple-soft)" stroke="var(--py-svg-purple)" />
            <text x={c.x + 36} y="155" textAnchor="middle" className="py-svg-mono" fontSize="12" fontWeight="700" fill="var(--py-svg-purple)">b</text>

            {c.mode === 'alias' && (
              <>
                <rect x={c.x + 86} y="102" width="52" height="32" rx="6" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" />
                <text x={c.x + 112} y="123" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[●]</text>
                <rect x={c.x + 162} y="102" width="54" height="32" rx="6" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
                <text x={c.x + 189} y="123" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[1,2]</text>
                <line x1={c.x + 54} y1="88" x2={c.x + 84} y2="112" stroke="var(--py-svg-blue)" strokeWidth="2" markerEnd="url(#py-arr-blue)" />
                <line x1={c.x + 54} y1="150" x2={c.x + 84} y2="124" stroke="var(--py-svg-blue)" strokeWidth="2" markerEnd="url(#py-arr-blue)" />
                <line x1={c.x + 138} y1="118" x2={c.x + 160} y2="118" stroke="var(--py-svg-amber)" strokeWidth="2" markerEnd="url(#py-arr-amber)" />
              </>
            )}
            {c.mode === 'shallow' && (
              <>
                <rect x={c.x + 82} y="74" width="52" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 108} y="92" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[●]</text>
                <rect x={c.x + 82} y="136" width="52" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 108} y="154" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[●]</text>
                <rect x={c.x + 162} y="102" width="54" height="32" rx="6" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
                <text x={c.x + 189} y="123" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[1,2]</text>
                <line x1={c.x + 54} y1="88" x2={c.x + 80} y2="88" stroke="var(--py-svg-blue)" strokeWidth="2" markerEnd="url(#py-arr-blue)" />
                <line x1={c.x + 54} y1="150" x2={c.x + 80} y2="150" stroke="var(--py-svg-blue)" strokeWidth="2" markerEnd="url(#py-arr-blue)" />
                <line x1={c.x + 134} y1="88" x2={c.x + 160} y2="112" stroke="var(--py-svg-red)" strokeWidth="2" markerEnd="url(#py-arr-red)" />
                <line x1={c.x + 134} y1="150" x2={c.x + 160} y2="124" stroke="var(--py-svg-red)" strokeWidth="2" markerEnd="url(#py-arr-red)" />
              </>
            )}
            {c.mode === 'deep' && (
              <>
                <rect x={c.x + 82} y="74" width="52" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 108} y="92" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[●]</text>
                <rect x={c.x + 162} y="74" width="54" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 189} y="92" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[1,2]</text>
                <rect x={c.x + 82} y="136" width="52" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 108} y="154" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[●]</text>
                <rect x={c.x + 162} y="136" width="54" height="28" rx="6" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
                <text x={c.x + 189} y="154" textAnchor="middle" className="py-svg-mono" fontSize="11" fill="var(--py-svg-text)">[1,2]</text>
                <line x1={c.x + 54} y1="88" x2={c.x + 80} y2="88" stroke="var(--py-svg-green)" strokeWidth="2" markerEnd="url(#py-arr-green)" />
                <line x1={c.x + 134} y1="88" x2={c.x + 160} y2="88" stroke="var(--py-svg-green)" strokeWidth="2" markerEnd="url(#py-arr-green)" />
                <line x1={c.x + 54} y1="150" x2={c.x + 80} y2="150" stroke="var(--py-svg-green)" strokeWidth="2" markerEnd="url(#py-arr-green)" />
                <line x1={c.x + 134} y1="150" x2={c.x + 160} y2="150" stroke="var(--py-svg-green)" strokeWidth="2" markerEnd="url(#py-arr-green)" />
              </>
            )}
            <text x={c.x + 116} y="196" textAnchor="middle" fontSize="11" fill="var(--py-svg-muted)">
              {c.mode === 'alias' ? '改 b[0] 或 b[0][0] 都会影响 a' : c.mode === 'shallow' ? '改 b[0][0] 仍会影响 a[0][0]' : '任何层级互不影响'}
            </text>
          </g>
        ))}
      </>
    ),
  },

  'tuple-unpack-star': {
    title: '星号解包元素分配图',
    caption: '图解：first, *middle, last = items 会把首尾各分配一个元素，其余所有中间元素打包成列表 middle（即使只有 0 个或 1 个元素）。',
    alt: '序列 10, 20, 30, 40, 50 通过 first, *middle, last 解包，10 给 first，20/30/40 打包成列表给 middle，50 给 last。',
    viewBox: '0 0 760 190',
    render: () => {
      const vals = ['10', '20', '30', '40', '50'];
      return (
        <>
          <ArrowDefs />
          <text x="380" y="28" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-text)">
            first, *middle, last = (10, 20, 30, 40, 50)
          </text>
          {vals.map((v, i) => (
            <g key={v}>
              <rect x={125 + i * 104} y="46" width="84" height="42" rx="8" fill={i === 0 ? 'var(--py-svg-blue-soft)' : i === 4 ? 'var(--py-svg-green-soft)' : 'var(--py-svg-amber-soft)'} stroke={i === 0 ? 'var(--py-svg-blue)' : i === 4 ? 'var(--py-svg-green)' : 'var(--py-svg-amber)'} strokeWidth="2" />
              <text x={167 + i * 104} y="73" textAnchor="middle" className="py-svg-mono" fontSize="16" fontWeight="700" fill="var(--py-svg-text)">{v}</text>
            </g>
          ))}
          <line x1="167" y1="88" x2="167" y2="122" stroke="var(--py-svg-blue)" strokeWidth="2.2" markerEnd="url(#py-arr-blue)" />
          <line x1="375" y1="90" x2="375" y2="122" stroke="var(--py-svg-amber)" strokeWidth="2.2" markerEnd="url(#py-arr-amber)" />
          <line x1="583" y1="88" x2="583" y2="122" stroke="var(--py-svg-green)" strokeWidth="2.2" markerEnd="url(#py-arr-green)" />

          <rect x="115" y="128" width="104" height="42" rx="8" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" />
          <text x="167" y="154" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-blue)">first = 10</text>

          <rect x="265" y="128" width="220" height="42" rx="8" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" />
          <text x="375" y="154" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-amber)">middle = [20, 30, 40]  (list)</text>

          <rect x="531" y="128" width="104" height="42" rx="8" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
          <text x="583" y="154" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-green)">last = 50</text>
        </>
      );
    },
  },

  'dict-hash-lookup': {
    title: '字典哈希查找直觉图',
    caption: '图解：字典把键交给 hash() 算出整数槽位下标，直接跳转到对应格子取值，因此平均查找复杂度是 O(1)，而不必从头扫描。',
    alt: '字典哈希查找流程图：键 apple 经 hash 函数定位到哈希表槽位 3，直接读取对应值 12 元。',
    viewBox: '0 0 760 205',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="24" y="72" width="130" height="58" rx="10" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" strokeWidth="2" />
        <text x="89" y="96" textAnchor="middle" fontSize="12" fill="var(--py-svg-muted)">查找键</text>
        <text x="89" y="116" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-blue)">&quot;apple&quot;</text>

        <line x1="154" y1="101" x2="210" y2="101" stroke="var(--py-svg-blue)" strokeWidth="2.4" markerEnd="url(#py-arr-blue)" />

        <rect x="216" y="66" width="160" height="70" rx="10" fill="var(--py-svg-purple-soft)" stroke="var(--py-svg-purple)" strokeWidth="2" />
        <text x="296" y="96" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-purple)">hash(key) % 5</text>
        <text x="296" y="118" textAnchor="middle" fontSize="12" fill="var(--py-svg-muted)">计算槽位下标 → 3</text>

        <line x1="376" y1="101" x2="438" y2="124" stroke="var(--py-svg-green)" strokeWidth="2.4" markerEnd="url(#py-arr-green)" />

        {[
          { idx: 0, text: '空' },
          { idx: 1, text: '"pear": 8' },
          { idx: 2, text: '空' },
          { idx: 3, text: '"apple": 12', active: true },
          { idx: 4, text: '"tea": 15' },
        ].map((slot) => (
          <g key={slot.idx}>
            <rect
              x="446"
              y={18 + slot.idx * 34}
              width="280"
              height="30"
              rx="6"
              fill={slot.active ? 'var(--py-svg-green-soft)' : 'var(--py-svg-panel)'}
              stroke={slot.active ? 'var(--py-svg-green)' : 'var(--py-svg-border)'}
              strokeWidth={slot.active ? '2.2' : '1'}
            />
            <text x="466" y={38 + slot.idx * 34} className="py-svg-mono" fontSize="12" fill="var(--py-svg-muted)">槽 {slot.idx}</text>
            <text x="530" y={38 + slot.idx * 34} className="py-svg-mono" fontSize="12.5" fontWeight={slot.active ? '700' : '400'} fill={slot.active ? 'var(--py-svg-green)' : 'var(--py-svg-text)'}>
              {slot.text}
            </text>
          </g>
        ))}
        <text x="200" y="182" textAnchor="middle" fontSize="12" fill="var(--py-svg-muted)">
          前提：键必须可哈希（不可变），如 str / int / tuple；list 和 dict 不能作键
        </text>
      </>
    ),
  },

  'gen-vs-list-memory': {
    title: '列表推导式 vs 生成器表达式内存对比',
    caption: '图解：列表推导式 [x*x for x in range(N)] 会一次性把全部结果放进内存；生成器表达式 (x*x for x in range(N)) 每次只计算并吐出一个值。',
    alt: '对比图：上方列表推导式一次性在内存中存放全部 5 个结果；下方生成器表达式仅保留当前状态，每次调用 next 产出 1 个值。',
    viewBox: '0 0 760 205',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="16" y="16" width="728" height="80" rx="10" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" />
        <text x="34" y="42" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-amber)">列表推导式：[x * x for x in range(5)]  （全量驻留内存，可反复遍历）</text>
        {['0', '1', '4', '9', '16', '... N 项'].map((v, i) => (
          <g key={v}>
            <rect x={34 + i * 112} y="54" width="96" height="30" rx="6" fill="var(--py-svg-bg)" stroke="var(--py-svg-amber)" />
            <text x={82 + i * 112} y="74" textAnchor="middle" className="py-svg-mono" fontSize="13" fill="var(--py-svg-text)">{v}</text>
          </g>
        ))}

        <rect x="16" y="112" width="728" height="80" rx="10" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
        <text x="34" y="138" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-green)">生成器表达式：(x * x for x in range(5))  （惰性按需产出，只能消费一次）</text>
        <rect x="34" y="150" width="210" height="30" rx="6" fill="var(--py-svg-bg)" stroke="var(--py-svg-green)" />
        <text x="139" y="170" textAnchor="middle" className="py-svg-mono" fontSize="12.5" fill="var(--py-svg-text)">当前游标状态（恒定小内存）</text>
        <line x1="244" y1="165" x2="320" y2="165" stroke="var(--py-svg-green)" strokeWidth="2.4" markerEnd="url(#py-arr-green)" />
        <rect x="328" y="150" width="110" height="30" rx="6" fill="var(--py-svg-bg)" stroke="var(--py-svg-green)" strokeWidth="2" />
        <text x="383" y="170" textAnchor="middle" className="py-svg-mono" fontSize="13" fontWeight="700" fill="var(--py-svg-green)">next() → 4</text>
        <text x="458" y="170" fontSize="12" fill="var(--py-svg-muted)">用完即丢，百万条数据也不撑爆内存</text>
      </>
    ),
  },

  'venv-isolation': {
    title: '虚拟环境（venv）依赖隔离结构图',
    caption: '图解：每个项目各自拥有独立的 .venv 目录与第三方包版本，互不覆盖，也不会污染系统全局 Python。',
    alt: '虚拟环境隔离图：系统全局 Python 作为基础解释器，派生出项目 A 和项目 B 各自独立的 .venv 目录与互不冲突的包版本。',
    viewBox: '0 0 760 220',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="260" y="16" width="240" height="52" rx="10" fill="var(--py-svg-panel)" stroke="var(--py-svg-border)" strokeWidth="2" />
        <text x="380" y="39" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="var(--py-svg-text)">系统全局 Python 3.13</text>
        <text x="380" y="57" textAnchor="middle" fontSize="11.5" fill="var(--py-svg-muted)">保持干净，不随意 pip install</text>

        <line x1="330" y1="68" x2="190" y2="106" stroke="var(--py-svg-blue)" strokeWidth="2" markerEnd="url(#py-arr-blue)" />
        <line x1="430" y1="68" x2="570" y2="106" stroke="var(--py-svg-green)" strokeWidth="2" markerEnd="url(#py-arr-green)" />

        <rect x="36" y="112" width="310" height="92" rx="10" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" strokeWidth="2" />
        <text x="191" y="138" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-blue)">project-a/.venv</text>
        <text x="191" y="162" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">requests == 2.31.0</text>
        <text x="191" y="182" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">pandas == 2.1.4</text>

        <rect x="414" y="112" width="310" height="92" rx="10" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" strokeWidth="2" />
        <text x="569" y="138" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-green)">project-b/.venv</text>
        <text x="569" y="162" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">requests == 2.32.3</text>
        <text x="569" y="182" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">pytest == 8.3.0</text>
      </>
    ),
  },

  'json-python-mapping': {
    title: 'Python 对象与 JSON 类型双向映射表',
    caption: '图解：json.dumps() 把 Python 对象序列化为 JSON 字符串，json.loads() 反向解析；注意 tuple 会变成数组，再次读回变成 list，且 JSON 不支持 set 与 datetime。',
    alt: 'Python 与 JSON 类型对照图：dict 对应 object，list/tuple 对应 array，str 对应 string，int/float 对应 number，True/False 对应 true/false，None 对应 null。',
    viewBox: '0 0 760 230',
    render: () => {
      const rows = [
        ['dict', 'object { ... }'],
        ['list / tuple', 'array [ ... ]'],
        ['str', 'string "..."'],
        ['int / float', 'number'],
        ['True / False', 'true / false'],
        ['None', 'null'],
      ];
      return (
        <>
          <text x="200" y="28" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--py-svg-blue)">Python 类型</text>
          <text x="380" y="28" textAnchor="middle" fontSize="12" fill="var(--py-svg-muted)">dumps ⇄ loads</text>
          <text x="560" y="28" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--py-svg-teal)">JSON 类型</text>
          {rows.map(([py, js], i) => (
            <g key={py}>
              <rect x="70" y={42 + i * 30} width="260" height="24" rx="5" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" />
              <text x="200" y={59 + i * 30} textAnchor="middle" className="py-svg-mono" fontSize="12.5" fill="var(--py-svg-text)">{py}</text>
              <text x="380" y={59 + i * 30} textAnchor="middle" fontSize="14" fill="var(--py-svg-muted)">⇄</text>
              <rect x="430" y={42 + i * 30} width="260" height="24" rx="5" fill="var(--py-svg-teal-soft)" stroke="var(--py-svg-teal)" />
              <text x="560" y={59 + i * 30} textAnchor="middle" className="py-svg-mono" fontSize="12.5" fill="var(--py-svg-text)">{js}</text>
            </g>
          ))}
        </>
      );
    },
  },

  'class-instance-memory': {
    title: '类蓝图与多个实例的内存关系图',
    caption: '图解：类只存一份方法定义与类属性；每次调用 Product(...) 都会在内存中新建独立实例字典 __dict__，彼此修改实例属性互不干扰。',
    alt: '内存关系图：一个 Product 类对象包含类属性 currency 和方法 discount，下方两个独立实例 p1 和 p2 各自拥有独立的 __dict__ 存储 name 和 price，并指向类对象。',
    viewBox: '0 0 760 225',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="230" y="14" width="300" height="72" rx="10" fill="var(--py-svg-purple-soft)" stroke="var(--py-svg-purple)" strokeWidth="2" />
        <text x="380" y="38" textAnchor="middle" className="py-svg-mono" fontSize="14" fontWeight="700" fill="var(--py-svg-purple)">class Product（一份）</text>
        <text x="380" y="60" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">类属性: currency = &quot;CNY&quot; | 方法: apply_discount()</text>

        <line x1="205" y1="120" x2="320" y2="88" stroke="var(--py-svg-blue)" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#py-arr-blue)" />
        <line x1="555" y1="120" x2="440" y2="88" stroke="var(--py-svg-green)" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#py-arr-green)" />

        <rect x="46" y="122" width="300" height="86" rx="10" fill="var(--py-svg-blue-soft)" stroke="var(--py-svg-blue)" strokeWidth="2" />
        <text x="196" y="146" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-blue)">实例 p1（独立 __dict__）</text>
        <text x="196" y="170" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">name: &quot;水杯&quot;,  price: 49</text>
        <text x="196" y="192" textAnchor="middle" fontSize="11.5" fill="var(--py-svg-muted)">__class__ → Product</text>

        <rect x="414" y="122" width="300" height="86" rx="10" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" strokeWidth="2" />
        <text x="564" y="146" textAnchor="middle" className="py-svg-mono" fontSize="13.5" fontWeight="700" fill="var(--py-svg-green)">实例 p2（独立 __dict__）</text>
        <text x="564" y="170" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">name: &quot;键盘&quot;,  price: 299</text>
        <text x="564" y="192" textAnchor="middle" fontSize="11.5" fill="var(--py-svg-muted)">__class__ → Product</text>
      </>
    ),
  },

  'boundary-equivalence': {
    title: '输入空间等价类与边界点测试分布图',
    caption: '图解：大多数 Bug 藏在区间切换点而不是区间正中间。设计测试时每类至少取一个代表值，并重点压测 0、-1、阈值前后与空值/非法类型。',
    alt: '数轴分布图：展示负数无效区、零边界点、正数正常有效区、上限阈值点和非法类型或空输入独立测试区域。',
    viewBox: '0 0 760 190',
    render: () => (
      <>
        <rect x="24" y="48" width="160" height="58" rx="8" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
        <text x="104" y="74" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--py-svg-red)">无效区（负数）</text>
        <text x="104" y="94" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">-1, -100</text>

        <rect x="194" y="48" width="230" height="58" rx="8" fill="var(--py-svg-green-soft)" stroke="var(--py-svg-green)" />
        <text x="309" y="74" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--py-svg-green)">有效区（1 ~ 100）</text>
        <text x="309" y="94" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">代表值: 42</text>

        <rect x="434" y="48" width="150" height="58" rx="8" fill="var(--py-svg-red-soft)" stroke="var(--py-svg-red)" />
        <text x="509" y="74" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--py-svg-red)">超限区（&gt; 100）</text>
        <text x="509" y="94" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">101, 10000</text>

        <rect x="598" y="48" width="138" height="58" rx="8" fill="var(--py-svg-amber-soft)" stroke="var(--py-svg-amber)" />
        <text x="667" y="74" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--py-svg-amber)">特殊/非法输入</text>
        <text x="667" y="94" textAnchor="middle" className="py-svg-mono" fontSize="12" fill="var(--py-svg-text)">None, &quot;&quot;, &quot;abc&quot;</text>

        {/* 边界点标记 */}
        {[
          { x: 189, lbl: '0 / 1' },
          { x: 429, lbl: '100 / 101' },
        ].map((b) => (
          <g key={b.lbl}>
            <circle cx={b.x} cy="130" r="8" fill="var(--py-svg-amber)" />
            <line x1={b.x} y1="106" x2={b.x} y2="122" stroke="var(--py-svg-amber)" strokeWidth="2.5" />
            <text x={b.x} y="156" textAnchor="middle" className="py-svg-mono" fontSize="12" fontWeight="700" fill="var(--py-svg-amber)">
              必测边界：{b.lbl}
            </text>
          </g>
        ))}
        <text x="380" y="178" textAnchor="middle" fontSize="12" fill="var(--py-svg-muted)">
          规律：如果规则写的是 0 &lt; x &lt;= 100，最容易写错成 &lt; 100 或 &gt;= 0，必测临界值两侧
        </text>
      </>
    ),
  },
};

export function PythonSvgDiagram({ name }: { name: string }) {
  const spec = SPECS[name as PythonSvgName];
  if (!spec) {
    return <div className="py-svg-missing">未找到 Python 图解：{name}</div>;
  }
  return (
    <figure className="py-svg-figure">
      <div className="py-svg-scroll">
        <svg
          className="py-svg-canvas"
          viewBox={spec.viewBox}
          role="img"
          aria-label={spec.alt}
          preserveAspectRatio="xMidYMid meet"
        >
          {spec.render()}
        </svg>
      </div>
      <figcaption className="py-svg-caption">{spec.caption}</figcaption>
    </figure>
  );
}
