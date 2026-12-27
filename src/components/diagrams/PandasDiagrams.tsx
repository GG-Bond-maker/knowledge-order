/**
 * Pandas 数据清洗与分析课程专用响应式 SVG 图解库（按需懒加载，不进入首屏包）。
 * 在 Markdown 正文中以独立块标签调用：
 *   <PandasSvg name="numpy-broadcast-grid" />
 */
import type { ReactNode } from 'react';
import './PandasDiagrams.css';

export const PANDAS_SVG_NAMES = [
  'numpy-broadcast-grid',
  'series-df-alignment',
  'loc-iloc-slice',
  'cow-assignment-trap',
  'missing-decision-tree',
  'cut-qcut-bins',
  'groupby-sac-flow',
  'agg-transform-filter',
  'merge-validate-fanout',
  'melt-pivot-tidy',
  'resample-rolling-shift',
  'pipe-memory-opt',
] as const;

export type PandasSvgName = (typeof PANDAS_SVG_NAMES)[number];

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
      <marker id="pd-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--pd-svg-blue)" />
      </marker>
      <marker id="pd-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--pd-svg-green)" />
      </marker>
      <marker id="pd-arr-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--pd-svg-amber)" />
      </marker>
      <marker id="pd-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--pd-svg-red)" />
      </marker>
    </defs>
  );
}

const SPECS: Record<PandasSvgName, DiagramMeta> = {
  'numpy-broadcast-grid': {
    title: 'NumPy 向量化与广播维度扩展',
    caption: '图 1：NumPy 在底层用连续内存批量计算；当两个数组形状不同但末尾维度兼容（如 (3,3) + (1,3)），广播机制会虚拟复制行/列完成逐元素运算。',
    alt: '展示 (3,3) 矩阵与 (3,) 行向量相加时广播扩展为 (3,3) 后逐元素相加的网格示意图',
    viewBox: '0 0 740 220',
    render: () => (
      <>
        <ArrowDefs />
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          NumPy 广播机制：(3, 3) 矩阵 + (3,) 行向量 → (3, 3)
        </text>
        {/* Left matrix */}
        <text x="108" y="50" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--pd-svg-blue)">A: shape (3, 3)</text>
        {[0, 1, 2].map(r =>
          [0, 1, 2].map(c => (
            <g key={`a-${r}-${c}`}>
              <rect x={36 + c * 48} y={62 + r * 38} width="46" height="34" rx="4" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" />
              <text x={59 + c * 48} y={83 + r * 38} textAnchor="middle" className="pandas-svg-mono" fontSize="12" fill="var(--pd-svg-text)">
                {(r + 1) * 10 + (c + 1)}
              </text>
            </g>
          ))
        )}
        <text x="206" y="124" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--pd-svg-text)">+</text>
        {/* Broadcasted vector */}
        <text x="312" y="50" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--pd-svg-amber)">b: (3,) 虚拟广播为 (3, 3)</text>
        {[0, 1, 2].map(r =>
          [0, 1, 2].map(c => (
            <g key={`b-${r}-${c}`}>
              <rect
                x={240 + c * 48}
                y={62 + r * 38}
                width="46"
                height="34"
                rx="4"
                fill="var(--pd-svg-amber-soft)"
                stroke="var(--pd-svg-amber)"
                strokeDasharray={r === 0 ? undefined : '4 3'}
                opacity={r === 0 ? 1 : 0.72}
              />
              <text x={263 + c * 48} y={83 + r * 38} textAnchor="middle" className="pandas-svg-mono" fontSize="12" fill="var(--pd-svg-text)">
                {[1, 2, 3][c]}
              </text>
            </g>
          ))
        )}
        <text x="312" y="196" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-muted)">虚线行不额外复制内存</text>
        <text x="412" y="124" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--pd-svg-text)">=</text>
        {/* Result */}
        <text x="516" y="50" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--pd-svg-green)">结果: shape (3, 3)</text>
        {[0, 1, 2].map(r =>
          [0, 1, 2].map(c => (
            <g key={`r-${r}-${c}`}>
              <rect x={444 + c * 48} y={62 + r * 38} width="46" height="34" rx="4" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
              <text x={467 + c * 48} y={83 + r * 38} textAnchor="middle" className="pandas-svg-mono" fontSize="12" fontWeight="700" fill="var(--pd-svg-text)">
                {(r + 1) * 10 + (c + 1) + (c + 1)}
              </text>
            </g>
          ))
        )}
        {/* Rule box */}
        <rect x="610" y="64" width="114" height="108" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-border)" />
        <text x="667" y="88" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">广播对齐规则</text>
        <text x="667" y="110" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-muted)">从最右维向左比对</text>
        <text x="667" y="130" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-green)">相等 或 其中为 1</text>
        <text x="667" y="148" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-green)">→ 可广播 ✓</text>
        <text x="667" y="166" textAnchor="middle" fontSize="10" fill="var(--pd-svg-red)">否则 ValueError</text>
      </>
    ),
  },

  'series-df-alignment': {
    title: 'Series 与 DataFrame 索引自动对齐',
    caption: '图 2：Pandas 算术运算不是“按第几行硬加”，而是按索引标签对齐；只在一边出现的标签会生成 NaN（缺失值）。',
    alt: '两个索引分别为 a,b,c 与 b,c,d 的 Series 相加，对齐后 a 和 d 变成 NaN，b 和 c 相加',
    viewBox: '0 0 740 220',
    render: () => (
      <>
        <ArrowDefs />
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          按索引标签自动对齐（Index Alignment）
        </text>
        {/* Series s1 */}
        <text x="115" y="50" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--pd-svg-blue)">s1（北京/上海/广州）</text>
        {[['北京', '100'], ['上海', '200'], ['广州', '150']].map(([k, v], i) => (
          <g key={`s1-${k}`}>
            <rect x="42" y={62 + i * 38} width="66" height="32" rx="4" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" />
            <text x="75" y={83 + i * 38} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--pd-svg-text)">{k}</text>
            <rect x="112" y={62 + i * 38} width="72" height="32" rx="4" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-border)" />
            <text x="148" y={83 + i * 38} textAnchor="middle" className="pandas-svg-mono" fontSize="12" fill="var(--pd-svg-text)">{v}</text>
          </g>
        ))}
        <text x="216" y="124" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--pd-svg-text)">+</text>
        {/* Series s2 */}
        <text x="322" y="50" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--pd-svg-purple)">s2（上海/广州/深圳）</text>
        {[['上海', '50'], ['广州', '30'], ['深圳', '80']].map(([k, v], i) => (
          <g key={`s2-${k}`}>
            <rect x="248" y={62 + i * 38} width="66" height="32" rx="4" fill="var(--pd-svg-purple-soft)" stroke="var(--pd-svg-purple)" />
            <text x="281" y={83 + i * 38} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--pd-svg-text)">{k}</text>
            <rect x="318" y={62 + i * 38} width="72" height="32" rx="4" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-border)" />
            <text x="354" y={83 + i * 38} textAnchor="middle" className="pandas-svg-mono" fontSize="12" fill="var(--pd-svg-text)">{v}</text>
          </g>
        ))}
        <line x1="406" y1="120" x2="452" y2="120" stroke="var(--pd-svg-green)" strokeWidth="2" markerEnd="url(#pd-arr-green)" />
        {/* Result */}
        <text x="590" y="50" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--pd-svg-green)">s1 + s2（并集索引）</text>
        {[
          ['北京', 'NaN', true],
          ['上海', '250.0', false],
          ['广州', '180.0', false],
          ['深圳', 'NaN', true],
        ].map(([k, v, isNa], i) => (
          <g key={`res-${k}`}>
            <rect x="468" y={60 + i * 34} width="68" height="30" rx="4" fill={isNa ? 'var(--pd-svg-red-soft)' : 'var(--pd-svg-green-soft)'} stroke={isNa ? 'var(--pd-svg-red)' : 'var(--pd-svg-green)'} />
            <text x="502" y={80 + i * 34} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--pd-svg-text)">{k}</text>
            <rect x="540" y={60 + i * 34} width="160" height="30" rx="4" fill="var(--pd-svg-bg)" stroke={isNa ? 'var(--pd-svg-red)' : 'var(--pd-svg-green)'} />
            <text x="620" y={80 + i * 34} textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fontWeight={isNa ? '700' : '600'} fill={isNa ? 'var(--pd-svg-red)' : 'var(--pd-svg-text)'}>
              {isNa ? 'NaN (单边缺失)' : v}
            </text>
          </g>
        ))}
        <text x="370" y="206" textAnchor="middle" fontSize="11" fill="var(--pd-svg-muted)">提示：用 s1.add(s2, fill_value=0) 可将缺失单边自动视作 0 参与相加</text>
      </>
    ),
  },

  'loc-iloc-slice': {
    title: 'loc 标签切片与 iloc 位置切片对比',
    caption: '图 3：最容易踩的切片坑——df.loc[1:3] 包含两端标签（闭区间），而 df.iloc[1:3] 不包含右端点（左闭右开，与 Python 列表一致）。',
    alt: '对照展示 DataFrame 在 loc[10:30] 与 iloc[0:2] 下分别选中哪些行',
    viewBox: '0 0 740 218',
    render: () => (
      <>
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          loc（按标签，闭区间）vs iloc（按位置，左闭右开）
        </text>
        {/* Left: loc */}
        <rect x="30" y="42" width="320" height="158" rx="10" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-blue)" strokeWidth="1.5" />
        <text x="190" y="64" textAnchor="middle" className="pandas-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-blue)">
          df.loc[10:30, 'name':'amt']
        </text>
        {[
          ['pos 0', '10', '张明', '100', true],
          ['pos 1', '20', '李华', '250', true],
          ['pos 2', '30', '王芳', '180', true],
          ['pos 3', '40', '赵强', '90', false],
        ].map(([pos, idx, nm, amt, hit], i) => (
          <g key={`loc-${idx}`}>
            <text x="58" y={96 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="10" fill="var(--pd-svg-muted)">{pos}</text>
            <rect x="86" y={80 + i * 24} width="242" height="21" rx="3" fill={hit ? 'var(--pd-svg-blue-soft)' : 'var(--pd-svg-bg)'} stroke={hit ? 'var(--pd-svg-blue)' : 'var(--pd-svg-border)'} />
            <text x="115" y={95 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-text)">{idx}</text>
            <text x="192" y={95 + i * 24} textAnchor="middle" fontSize="11" fill="var(--pd-svg-text)">{nm}</text>
            <text x="275" y={95 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">{amt}</text>
          </g>
        ))}
        <text x="190" y="186" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--pd-svg-blue)">选中 3 行：含 10、20、30（含右端）</text>

        {/* Right: iloc */}
        <rect x="390" y="42" width="320" height="158" rx="10" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-amber)" strokeWidth="1.5" />
        <text x="550" y="64" textAnchor="middle" className="pandas-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-amber)">
          df.iloc[0:2, 0:2]
        </text>
        {[
          ['pos 0', '10', '张明', '100', true],
          ['pos 1', '20', '李华', '250', true],
          ['pos 2', '30', '王芳', '180', false],
          ['pos 3', '40', '赵强', '90', false],
        ].map(([pos, idx, nm, amt, hit], i) => (
          <g key={`iloc-${idx}`}>
            <text x="418" y={96 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="10" fill={hit ? 'var(--pd-svg-amber)' : 'var(--pd-svg-muted)'} fontWeight={hit ? '700' : '400'}>{pos}</text>
            <rect x="446" y={80 + i * 24} width="242" height="21" rx="3" fill={hit ? 'var(--pd-svg-amber-soft)' : 'var(--pd-svg-bg)'} stroke={hit ? 'var(--pd-svg-amber)' : 'var(--pd-svg-border)'} />
            <text x="475" y={95 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">{idx}</text>
            <text x="552" y={95 + i * 24} textAnchor="middle" fontSize="11" fill="var(--pd-svg-text)">{nm}</text>
            <text x="635" y={95 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">{amt}</text>
          </g>
        ))}
        <text x="550" y="186" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--pd-svg-amber)">选中 2 行：仅 pos 0、1（不含 pos 2）</text>
      </>
    ),
  },

  'cow-assignment-trap': {
    title: '链式赋值陷阱与 Copy-on-Write 安全写法',
    caption: '图 4：df[条件][列名] = 新值 是在临时切片上写入，在 pandas 2.x 可能静默失效或警告，在 pandas 3.0（CoW 默认开启）完全不会改原表。务必使用 df.loc[条件, 列名] = 新值。',
    alt: '对比链式赋值失效路径与 df.loc 一步原位安全赋值的对比流程图',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <ArrowDefs />
        {/* Bad path */}
        <rect x="26" y="20" width="688" height="72" rx="10" fill="var(--pd-svg-red-soft)" stroke="var(--pd-svg-red)" />
        <text x="46" y="42" fontSize="12" fontWeight="700" fill="var(--pd-svg-red)">✗ 危险：链式赋值</text>
        <rect x="46" y="50" width="180" height="30" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" />
        <text x="136" y="69" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fill="var(--pd-svg-text)">df[df['amt'] &gt; 100]</text>
        <line x1="226" y1="65" x2="270" y2="65" stroke="var(--pd-svg-red)" strokeWidth="2" markerEnd="url(#pd-arr-red)" />
        <rect x="274" y="50" width="176" height="30" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" strokeDasharray="4 3" />
        <text x="362" y="69" textAnchor="middle" fontSize="11.5" fill="var(--pd-svg-text)">临时副本/视图（被丢弃）</text>
        <line x1="450" y1="65" x2="494" y2="65" stroke="var(--pd-svg-red)" strokeWidth="2" markerEnd="url(#pd-arr-red)" />
        <rect x="498" y="50" width="198" height="30" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" />
        <text x="597" y="69" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--pd-svg-red)">原表 df 完全未被修改！</text>

        {/* Good path */}
        <rect x="26" y="110" width="688" height="74" rx="10" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
        <text x="46" y="132" fontSize="12" fontWeight="700" fill="var(--pd-svg-green)">✓ 安全：一步 loc 赋值（pandas 2.3 与 3.0 均生效）</text>
        <rect x="46" y="142" width="290" height="30" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-green)" />
        <text x="191" y="161" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">df.loc[df['amt'] &gt; 100, 'tag'] = '高'</text>
        <line x1="336" y1="157" x2="394" y2="157" stroke="var(--pd-svg-green)" strokeWidth="2" markerEnd="url(#pd-arr-green)" />
        <rect x="398" y="142" width="298" height="30" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-green)" />
        <text x="547" y="161" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--pd-svg-green)">直接命中原表坐标，无警告、零歧义 ✓</text>
      </>
    ),
  },

  'missing-decision-tree': {
    title: '缺失值处理决策树',
    caption: '图 5：缺失值不能一刀切全填 0 或全删掉——应先判断缺失比例与业务语义，再决定保留、按主键删行、统计填充还是时序前向填充。',
    alt: '根据缺失比例、是否为关键主键、数据是否为时间序列与偏态分布选择缺失值处理方式的决策树',
    viewBox: '0 0 740 245',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="260" y="14" width="220" height="38" rx="8" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" strokeWidth="1.5" />
        <text x="370" y="38" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-text)">发现缺失值 NaN / NA / NaT</text>

        <line x1="300" y1="52" x2="115" y2="92" stroke="var(--pd-svg-red)" strokeWidth="1.6" markerEnd="url(#pd-arr-red)" />
        <line x1="370" y1="52" x2="370" y2="92" stroke="var(--pd-svg-amber)" strokeWidth="1.6" markerEnd="url(#pd-arr-amber)" />
        <line x1="440" y1="52" x2="625" y2="92" stroke="var(--pd-svg-green)" strokeWidth="1.6" markerEnd="url(#pd-arr-green)" />

        {/* Left branch */}
        <rect x="22" y="96" width="190" height="44" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-red)" />
        <text x="117" y="115" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">关键主键/金额缺失</text>
        <text x="117" y="131" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-muted)">占比极小（如 &lt; 2%）</text>
        <line x1="117" y1="140" x2="117" y2="168" stroke="var(--pd-svg-red)" strokeWidth="1.6" markerEnd="url(#pd-arr-red)" />
        <rect x="22" y="172" width="190" height="54" rx="8" fill="var(--pd-svg-red-soft)" stroke="var(--pd-svg-red)" />
        <text x="117" y="194" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-red)">dropna(subset=['id'])</text>
        <text x="117" y="213" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-text)">剔除并记录剔除条数日志</text>

        {/* Middle branch */}
        <rect x="255" y="96" width="230" height="44" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-amber)" />
        <text x="370" y="115" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">分类属性或业务字段缺失</text>
        <text x="370" y="131" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-muted)">“未知”本身有业务含义</text>
        <line x1="370" y1="140" x2="370" y2="168" stroke="var(--pd-svg-amber)" strokeWidth="1.6" markerEnd="url(#pd-arr-amber)" />
        <rect x="242" y="172" width="256" height="54" rx="8" fill="var(--pd-svg-amber-soft)" stroke="var(--pd-svg-amber)" />
        <text x="370" y="194" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-amber)">fillna('未知') / 分组中位数</text>
        <text x="370" y="213" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-text)">保留行数，避免损失关联信息</text>

        {/* Right branch */}
        <rect x="526" y="96" width="192" height="44" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-green)" />
        <text x="622" y="115" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">有序时间序列断点</text>
        <text x="622" y="131" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-muted)">如库存/收盘价/状态</text>
        <line x1="622" y1="140" x2="622" y2="168" stroke="var(--pd-svg-green)" strokeWidth="1.6" markerEnd="url(#pd-arr-green)" />
        <rect x="526" y="172" width="192" height="54" rx="8" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
        <text x="622" y="194" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-green)">.ffill() / .bfill()</text>
        <text x="622" y="213" textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-text)">先按时间排序再前向填充</text>
      </>
    ),
  },

  'cut-qcut-bins': {
    title: 'pd.cut 等宽分箱与 pd.qcut 等频分箱对比',
    caption: '图 6：遇到长尾偏态数据（如客单价）时，pd.cut 切出区间宽度相等但人数极不均；pd.qcut 按分位数切分，每箱人数基本相等但区间宽度不等。',
    alt: '数轴上同一组右偏数据分别被 cut（等宽）和 qcut（等频）划分成 3 个箱的对比图',
    viewBox: '0 0 740 210',
    render: () => (
      <>
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          同一批右偏金额 [10, 18, 22, 30, 45, 55, 80, 180, 310] 切 3 箱
        </text>
        {/* Top: cut */}
        <text x="40" y="60" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-blue)">pd.cut(s, bins=3) — 等宽分箱（每箱跨度 ≈ 100）</text>
        <rect x="40" y="72" width="220" height="36" rx="6" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" />
        <rect x="260" y="72" width="220" height="36" rx="6" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-blue)" />
        <rect x="480" y="72" width="220" height="36" rx="6" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-blue)" />
        <text x="150" y="94" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-blue)">[10, 110]：7 个值 ●●●●●●●</text>
        <text x="370" y="94" textAnchor="middle" fontSize="11.5" fill="var(--pd-svg-text)">(110, 210]：1 个值 ●</text>
        <text x="590" y="94" textAnchor="middle" fontSize="11.5" fill="var(--pd-svg-text)">(210, 310]：1 个值 ●</text>

        {/* Bottom: qcut */}
        <text x="40" y="138" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-green)">pd.qcut(s, q=3) — 等频分箱（每箱人数 = 3）</text>
        <rect x="40" y="150" width="90" height="36" rx="6" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
        <rect x="130" y="150" width="120" height="36" rx="6" fill="var(--pd-svg-teal-soft)" stroke="var(--pd-svg-teal)" />
        <rect x="250" y="150" width="450" height="36" rx="6" fill="var(--pd-svg-amber-soft)" stroke="var(--pd-svg-amber)" />
        <text x="85" y="172" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-green)">10~22 (3人)</text>
        <text x="190" y="172" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-teal)">30~55 (3人)</text>
        <text x="475" y="172" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-amber)">80~310 (3人，区间最宽)</text>
      </>
    ),
  },

  'groupby-sac-flow': {
    title: 'GroupBy Split-Apply-Combine 三阶段',
    caption: '图 7：groupby 的底层心智模型永远是三步：按分组键拆桶（Split）→ 桶内独立计算（Apply）→ 拼回结果表（Combine）。',
    alt: '展示原始订单表按城市拆成北京、上海两个子桶，分别求金额合计后再合并回摘要表的流程图',
    viewBox: '0 0 740 218',
    render: () => (
      <>
        <ArrowDefs />
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          Split（拆桶） → Apply（计算） → Combine（合并）
        </text>
        {/* Original */}
        <rect x="22" y="54" width="142" height="132" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-border)" />
        <text x="93" y="74" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">原表 df</text>
        {[['北京', '100'], ['上海', '200'], ['北京', '150'], ['上海', '80']].map(([c, a], i) => (
          <g key={`o-${i}`}>
            <rect x="34" y={84 + i * 24} width="118" height="20" rx="3" fill={c === '北京' ? 'var(--pd-svg-blue-soft)' : 'var(--pd-svg-purple-soft)'} stroke={c === '北京' ? 'var(--pd-svg-blue)' : 'var(--pd-svg-purple)'} />
            <text x="93" y={98 + i * 24} textAnchor="middle" fontSize="10.5" fill="var(--pd-svg-text)">{c} · {a}</text>
          </g>
        ))}

        <line x1="168" y1="100" x2="212" y2="82" stroke="var(--pd-svg-blue)" strokeWidth="1.8" markerEnd="url(#pd-arr-blue)" />
        <line x1="168" y1="140" x2="212" y2="156" stroke="var(--pd-svg-blue)" strokeWidth="1.8" markerEnd="url(#pd-arr-blue)" />
        <text x="190" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-blue)">1. Split</text>

        {/* Split buckets */}
        <rect x="218" y="52" width="132" height="62" rx="8" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" />
        <text x="284" y="70" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-blue)">北京 桶</text>
        <text x="284" y="88" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">[100, 150]</text>
        <text x="284" y="105" textAnchor="middle" fontSize="10" fill="var(--pd-svg-muted)">2 行</text>

        <rect x="218" y="128" width="132" height="62" rx="8" fill="var(--pd-svg-purple-soft)" stroke="var(--pd-svg-purple)" />
        <text x="284" y="146" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-purple)">上海 桶</text>
        <text x="284" y="164" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">[200, 80]</text>
        <text x="284" y="181" textAnchor="middle" fontSize="10" fill="var(--pd-svg-muted)">2 行</text>

        <line x1="354" y1="83" x2="398" y2="83" stroke="var(--pd-svg-amber)" strokeWidth="1.8" markerEnd="url(#pd-arr-amber)" />
        <line x1="354" y1="159" x2="398" y2="159" stroke="var(--pd-svg-amber)" strokeWidth="1.8" markerEnd="url(#pd-arr-amber)" />
        <text x="376" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-amber)">2. Apply</text>

        {/* Apply */}
        <rect x="404" y="62" width="112" height="42" rx="8" fill="var(--pd-svg-amber-soft)" stroke="var(--pd-svg-amber)" />
        <text x="460" y="88" textAnchor="middle" className="pandas-svg-mono" fontSize="12" fontWeight="700" fill="var(--pd-svg-text)">sum = 250</text>
        <rect x="404" y="138" width="112" height="42" rx="8" fill="var(--pd-svg-amber-soft)" stroke="var(--pd-svg-amber)" />
        <text x="460" y="164" textAnchor="middle" className="pandas-svg-mono" fontSize="12" fontWeight="700" fill="var(--pd-svg-text)">sum = 280</text>

        <line x1="520" y1="83" x2="564" y2="112" stroke="var(--pd-svg-green)" strokeWidth="1.8" markerEnd="url(#pd-arr-green)" />
        <line x1="520" y1="159" x2="564" y2="132" stroke="var(--pd-svg-green)" strokeWidth="1.8" markerEnd="url(#pd-arr-green)" />
        <text x="542" y="54" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-green)">3. Combine</text>

        {/* Combined */}
        <rect x="570" y="76" width="146" height="90" rx="8" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" strokeWidth="1.5" />
        <text x="643" y="96" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-green)">汇总表 (2 行)</text>
        <text x="643" y="122" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fill="var(--pd-svg-text)">上海 → 280</text>
        <text x="643" y="146" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fill="var(--pd-svg-text)">北京 → 250</text>
      </>
    ),
  },

  'agg-transform-filter': {
    title: 'agg / transform / filter 输出行数对比',
    caption: '图 8：三剑客的区别全在输出形状——agg 每组压成 1 行（降维）；transform 保持与原表完全相同行数（广播）；filter 按整组条件保留或丢弃原行。',
    alt: '对比 4 行 2 组的输入表经过 agg 返回 2 行、transform 返回 4 行、filter 返回符合条件整组行的示意图',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <ArrowDefs />
        {[
          {
            x: 24,
            color: 'blue',
            title: 'agg (降维汇总)',
            sub: '2 组 → 2 行',
            rows: ['A组: 均值 20', 'B组: 均值 50'],
            note: '用于出报表/摘要',
          },
          {
            x: 264,
            color: 'green',
            title: 'transform (等长广播)',
            sub: '4 行 → 4 行',
            rows: ['A1 → 20', 'A2 → 20', 'B1 → 50', 'B2 → 50'],
            note: '组内占比/均值填缺失',
          },
          {
            x: 504,
            color: 'purple',
            title: 'filter (整组筛留)',
            sub: '按组均值>30 留整组',
            rows: ['B1 (保留)', 'B2 (保留)'],
            note: '只留达标分组明细',
          },
        ].map(box => (
          <g key={box.title}>
            <rect x={box.x} y="18" width="212" height="168" rx="10" fill="var(--pd-svg-panel)" stroke={`var(--pd-svg-${box.color})`} strokeWidth="1.5" />
            <text x={box.x + 106} y="42" textAnchor="middle" fontSize="13" fontWeight="700" fill={`var(--pd-svg-${box.color})`}>{box.title}</text>
            <text x={box.x + 106} y="60" textAnchor="middle" fontSize="11" fill="var(--pd-svg-muted)">{box.sub}</text>
            {box.rows.map((r, i) => (
              <g key={r}>
                <rect x={box.x + 22} y={72 + i * 24} width="168" height="20" rx="4" fill={`var(--pd-svg-${box.color}-soft)`} stroke={`var(--pd-svg-${box.color})`} />
                <text x={box.x + 106} y={86 + i * 24} textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-text)">{r}</text>
              </g>
            ))}
            <text x={box.x + 106} y="176" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="var(--pd-svg-text)">{box.note}</text>
          </g>
        ))}
      </>
    ),
  },

  'merge-validate-fanout': {
    title: 'pd.merge 扇出风险与 validate 护栏',
    caption: '图 9：维表主键一旦出现重复，LEFT JOIN 会悄无声息把金额翻倍；加上 validate="many_to_one" 就能在合并瞬间立刻抛错拦截。',
    alt: '对比右表键重复导致行数放大金额翻倍与 validate="many_to_one" 报错拦截的示意图',
    viewBox: '0 0 740 212',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="24" y="20" width="334" height="172" rx="10" fill="var(--pd-svg-red-soft)" stroke="var(--pd-svg-red)" />
        <text x="191" y="44" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-red)">✗ 维表重复键 → 静默扇出翻倍</text>
        <text x="90" y="70" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--pd-svg-text)">orders (1行)</text>
        <rect x="42" y="78" width="96" height="28" rx="4" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-border)" />
        <text x="90" y="96" textAnchor="middle" className="pandas-svg-mono" fontSize="10.5" fill="var(--pd-svg-text)">C1 | ¥100</text>
        <text x="275" y="70" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--pd-svg-text)">cust (重复 2 行!)</text>
        <rect x="216" y="78" width="118" height="26" rx="4" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" />
        <text x="275" y="95" textAnchor="middle" className="pandas-svg-mono" fontSize="10.5" fill="var(--pd-svg-text)">C1 | 金卡</text>
        <rect x="216" y="108" width="118" height="26" rx="4" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" />
        <text x="275" y="125" textAnchor="middle" className="pandas-svg-mono" fontSize="10.5" fill="var(--pd-svg-text)">C1 | 铂金</text>
        <line x1="142" y1="92" x2="212" y2="92" stroke="var(--pd-svg-red)" strokeWidth="1.5" markerEnd="url(#pd-arr-red)" />
        <line x1="142" y1="92" x2="212" y2="120" stroke="var(--pd-svg-red)" strokeWidth="1.5" markerEnd="url(#pd-arr-red)" />
        <rect x="42" y="146" width="292" height="32" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-red)" />
        <text x="188" y="166" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-red)">输出 2 行 → 总金额误变 ¥200！</text>

        <rect x="382" y="20" width="334" height="172" rx="10" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
        <text x="549" y="44" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-green)">✓ 加上 validate 护栏立刻报警</text>
        <rect x="404" y="64" width="290" height="44" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-green)" />
        <text x="549" y="82" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-text)">pd.merge(orders, cust, on='cid',</text>
        <text x="549" y="99" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-green)">how='left', validate='many_to_one')</text>
        <line x1="549" y1="112" x2="549" y2="136" stroke="var(--pd-svg-green)" strokeWidth="1.8" markerEnd="url(#pd-arr-green)" />
        <rect x="404" y="140" width="290" height="38" rx="6" fill="var(--pd-svg-bg)" stroke="var(--pd-svg-green)" />
        <text x="549" y="164" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--pd-svg-text)">若 cust 键不唯一 → 抛出 MergeError 拦住脏数据</text>
      </>
    ),
  },

  'melt-pivot-tidy': {
    title: '宽表与长表双向转换（melt ↔ pivot_table）',
    caption: '图 10：宽表适合人类肉眼阅读与打印，长表（Tidy Data）适合 groupby 分组和画图；用 melt 把宽表拉长，用 pivot_table 把长表展开。',
    alt: '左侧宽表含城市与1月、2月列，经 melt 转换为右侧城市、月份、销售额三列长表，也可经 pivot_table 转回',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <ArrowDefs />
        {/* Wide table */}
        <rect x="26" y="34" width="260" height="140" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-blue)" strokeWidth="1.5" />
        <text x="156" y="56" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-blue)">宽表（展示友好）</text>
        {[['城市', '1月', '2月'], ['北京', '100', '120'], ['上海', '150', '180']].map((row, r) =>
          row.map((cell, c) => (
            <g key={`w-${r}-${c}`}>
              <rect x={44 + c * 74} y={68 + r * 30} width="70" height="26" rx="3" fill={r === 0 ? 'var(--pd-svg-blue-soft)' : 'var(--pd-svg-bg)'} stroke="var(--pd-svg-border)" />
              <text x={79 + c * 74} y={85 + r * 30} textAnchor="middle" fontSize="11.5" fontWeight={r === 0 ? '700' : '400'} fill="var(--pd-svg-text)">{cell}</text>
            </g>
          ))
        )}

        {/* Arrows */}
        <line x1="294" y1="84" x2="430" y2="84" stroke="var(--pd-svg-green)" strokeWidth="2" markerEnd="url(#pd-arr-green)" />
        <text x="362" y="75" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-green)">pd.melt()</text>
        <line x1="430" y1="126" x2="294" y2="126" stroke="var(--pd-svg-amber)" strokeWidth="2" markerEnd="url(#pd-arr-amber)" />
        <text x="362" y="145" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-amber)">pivot_table()</text>

        {/* Long table */}
        <rect x="438" y="20" width="276" height="170" rx="8" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-green)" strokeWidth="1.5" />
        <text x="576" y="42" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--pd-svg-green)">长表 / Tidy Data（分析友好）</text>
        {[
          ['城市', '月份', '金额'],
          ['北京', '1月', '100'],
          ['北京', '2月', '120'],
          ['上海', '1月', '150'],
          ['上海', '2月', '180'],
        ].map((row, r) =>
          row.map((cell, c) => (
            <g key={`l-${r}-${c}`}>
              <rect x={456 + c * 80} y={52 + r * 26} width="76" height="23" rx="3" fill={r === 0 ? 'var(--pd-svg-green-soft)' : 'var(--pd-svg-bg)'} stroke="var(--pd-svg-border)" />
              <text x={494 + c * 80} y={67 + r * 26} textAnchor="middle" fontSize="11" fontWeight={r === 0 ? '700' : '400'} fill="var(--pd-svg-text)">{cell}</text>
            </g>
          ))
        )}
      </>
    ),
  },

  'resample-rolling-shift': {
    title: '时间序列三大动作：shift、rolling 与 resample',
    caption: '图 11：shift(1) 把序列整体下移 1 格做上期对比；rolling(3) 取当前与前 2 期滑动均值；resample("ME") 把日频数据聚合压成月末月频。',
    alt: '在连续时间轴上对比展示原序列、shift(1) 下移、rolling(3) 滑动窗口与 resample 月度聚合',
    viewBox: '0 0 740 218',
    render: () => (
      <>
        <ArrowDefs />
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          日频序列三大操作对照（按时间索引升序）
        </text>
        {['D1', 'D2', 'D3', 'D4', 'D5', 'D6'].map((d, i) => (
          <g key={d}>
            <text x={182 + i * 82} y="50" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-muted)">{d}</text>
          </g>
        ))}
        {/* Raw */}
        <text x="86" y="79" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-text)">原始销量</text>
        {[10, 20, 30, 40, 20, 60].map((v, i) => (
          <g key={`raw-${i}`}>
            <rect x={146 + i * 82} y="60" width="72" height="28" rx="4" fill="var(--pd-svg-blue-soft)" stroke="var(--pd-svg-blue)" />
            <text x={182 + i * 82} y="79" textAnchor="middle" className="pandas-svg-mono" fontSize="11.5" fill="var(--pd-svg-text)">{v}</text>
          </g>
        ))}
        {/* Shift */}
        <text x="86" y="121" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-purple)">shift(1)</text>
        {['NaN', '10', '20', '30', '40', '20'].map((v, i) => (
          <g key={`sh-${i}`}>
            <rect x={146 + i * 82} y="102" width="72" height="28" rx="4" fill="var(--pd-svg-purple-soft)" stroke="var(--pd-svg-purple)" />
            <text x={182 + i * 82} y="121" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill={v === 'NaN' ? 'var(--pd-svg-red)' : 'var(--pd-svg-text)'}>{v}</text>
          </g>
        ))}
        {/* Rolling */}
        <text x="86" y="163" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-green)">rolling(3).mean()</text>
        {['NaN', 'NaN', '20.0', '30.0', '30.0', '40.0'].map((v, i) => (
          <g key={`rl-${i}`}>
            <rect x={146 + i * 82} y="144" width="72" height="28" rx="4" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
            <text x={182 + i * 82} y="163" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fill={v === 'NaN' ? 'var(--pd-svg-red)' : 'var(--pd-svg-text)'}>{v}</text>
          </g>
        ))}
        {/* Resample */}
        <text x="86" y="201" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-amber)">resample('ME')</text>
        <rect x="146" y="182" width="482" height="26" rx="6" fill="var(--pd-svg-amber-soft)" stroke="var(--pd-svg-amber)" />
        <text x="387" y="199" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--pd-svg-amber)">合并为当月末 1 行（例如 sum = 180，替代已废弃的 'M'）</text>
      </>
    ),
  },

  'pipe-memory-opt': {
    title: 'dtype 瘦身与向量化性能阶梯',
    caption: '图 12：百万行大表的内存瓶颈大多来自 float64/int64 与重复字符串；降精度 + category 可省 60%~90% 内存，向量化比 iterrows 快数十倍。',
    alt: '上方展示方法链 .pipe() 无副作用管道，下方对比 int64/object 与 int32/category 的内存占用柱形',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <ArrowDefs />
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--pd-svg-text)">
          工程优化双抓手：可读管道 + 类型瘦身
        </text>
        {/* Pipe chain */}
        {['read_csv', '.pipe(clean)', '.pipe(enrich)', '.pipe(check)', 'export'].map((st, i) => (
          <g key={st}>
            <rect x={28 + i * 142} y="42" width="114" height="36" rx="8" fill={i === 4 ? 'var(--pd-svg-green-soft)' : 'var(--pd-svg-blue-soft)'} stroke={i === 4 ? 'var(--pd-svg-green)' : 'var(--pd-svg-blue)'} />
            <text x={85 + i * 142} y="65" textAnchor="middle" className="pandas-svg-mono" fontSize="11" fontWeight="700" fill="var(--pd-svg-text)">{st}</text>
            {i < 4 && <line x1={142 + i * 142} y1="60" x2={166 + i * 142} y2="60" stroke="var(--pd-svg-blue)" strokeWidth="1.8" markerEnd="url(#pd-arr-blue)" />}
          </g>
        ))}
        {/* Memory bars */}
        <rect x="34" y="102" width="672" height="84" rx="10" fill="var(--pd-svg-panel)" stroke="var(--pd-svg-border)" />
        <text x="52" y="126" fontSize="12" fontWeight="700" fill="var(--pd-svg-text)">同样 100 万行低基数列（如城市 / 会员等级）：</text>
        <text x="52" y="150" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-red)">object / str 默认</text>
        <rect x="190" y="137" width="440" height="18" rx="4" fill="var(--pd-svg-red-soft)" stroke="var(--pd-svg-red)" />
        <text x="640" y="150" fontSize="10.5" fontWeight="700" fill="var(--pd-svg-red)">高（每行存字符串）</text>

        <text x="52" y="176" className="pandas-svg-mono" fontSize="11" fill="var(--pd-svg-green)">category 编码</text>
        <rect x="190" y="163" width="64" height="18" rx="4" fill="var(--pd-svg-green-soft)" stroke="var(--pd-svg-green)" />
        <text x="266" y="176" fontSize="10.5" fontWeight="700" fill="var(--pd-svg-green)">极低（仅存字典编号，省内存且分组更快）</text>
      </>
    ),
  },
};

export function PandasSvgDiagram({ name }: { name: string }) {
  const spec = SPECS[name as PandasSvgName];
  if (!spec) {
    return <div className="pandas-svg-missing">未找到 Pandas 图解：{name}</div>;
  }
  return (
    <figure className="pandas-svg-figure">
      <div className="pandas-svg-scroll">
        <svg
          className="pandas-svg-canvas"
          viewBox={spec.viewBox}
          role="img"
          aria-label={spec.alt}
          preserveAspectRatio="xMidYMid meet"
        >
          {spec.render()}
        </svg>
      </div>
      <figcaption className="pandas-svg-caption">{spec.caption}</figcaption>
    </figure>
  );
}
