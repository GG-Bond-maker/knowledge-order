/**
 * 数据可视化与图表叙事课程专用响应式 SVG 图解库（按需懒加载，不进入首屏包）。
 * 在 Markdown 正文中以独立块标签调用：
 *   <VizSvg name="visual-channels-rank" />
 */
import type { ReactNode } from 'react';
import './VizDiagrams.css';

export const VIZ_SVG_NAMES = [
  'visual-channels-rank',
  'mpl-anatomy',
  'bar-sort-vs-chaos',
  'pie-vs-hbar',
  'hist-bins-trap',
  'boxplot-anatomy',
  'overplotting-fix',
  'heatmap-matrix',
  'colormap-families',
  'data-ink-makeover',
  'misleading-traps',
  'gridspec-layout',
] as const;

export type VizSvgName = (typeof VIZ_SVG_NAMES)[number];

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
      <marker id="vz-arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vz-svg-blue)" />
      </marker>
      <marker id="vz-arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vz-svg-green)" />
      </marker>
      <marker id="vz-arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vz-svg-red)" />
      </marker>
    </defs>
  );
}

const SPECS: Record<VizSvgName, DiagramMeta> = {
  'visual-channels-rank': {
    title: '视觉编码精度阶梯',
    caption: '图 1：人眼定量解码精度从高到低依次为：共同基线位置 > 长度 > 角度/斜率 > 面积 > 颜色饱和度/色相。核心指标应优先映射给位置与长度。',
    alt: '横条阶梯图展示位置、长度、角度、面积、颜色饱和度与色相五级视觉编码精确度由高到低排列',
    viewBox: '0 0 740 220',
    render: () => (
      <>
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--vz-svg-text)">
          定量数据的视觉通道精度阶梯（Cleveland &amp; McGill）
        </text>
        {[
          { label: '1. 共同基线位置', ex: '散点图 / 折线图 / 排序柱顶', w: 460, c: 'green', tag: '最精准' },
          { label: '2. 长度（零基线）', ex: '柱状图 / 水平条形图', w: 390, c: 'blue', tag: '很精准' },
          { label: '3. 角度 / 斜率', ex: '饼图 / 斜率图', w: 280, c: 'teal', tag: '一般' },
          { label: '4. 面积', ex: '气泡图 / 矩形树图', w: 210, c: 'amber', tag: '易高估/低估' },
          { label: '5. 亮度 / 色相', ex: '热力图 / 分级设色地图', w: 150, c: 'red', tag: '粗略趋势' },
        ].map((item, i) => (
          <g key={item.label}>
            <text x="155" y={62 + i * 32} textAnchor="end" fontSize="12" fontWeight="700" fill="var(--vz-svg-text)">
              {item.label}
            </text>
            <rect x="170" y={46 + i * 32} width={item.w} height="22" rx="5" fill={`var(--vz-svg-${item.c}-soft)`} stroke={`var(--vz-svg-${item.c})`} />
            <text x="180" y={61 + i * 32} fontSize="11" fill="var(--vz-svg-text)">{item.ex}</text>
            <text x={178 + item.w} y={61 + i * 32} fontSize="10.5" fontWeight="600" fill={`var(--vz-svg-${item.c})`}>{item.tag}</text>
          </g>
        ))}
        <text x="370" y="210" textAnchor="middle" fontSize="11" fill="var(--vz-svg-muted)">
          设计原则：把读者最需要精确比较的数字，交给排名最靠前的视觉通道。
        </text>
      </>
    ),
  },

  'mpl-anatomy': {
    title: 'Matplotlib 四层面向对象解剖',
    caption: '图 2：Figure 是整张画纸；Axes 是真正画图的一个坐标系子图（可含多个）；Axis 是 X/Y 坐标轴；Artist 是一切可见元素（线条、柱子、文字）。',
    alt: '嵌套框图展示外层 Figure 画布、内层 Axes 绘图区、Axis 坐标轴刻度和内部 Line2D/Text Artist',
    viewBox: '0 0 740 230',
    render: () => (
      <>
        <rect x="26" y="14" width="688" height="202" rx="12" fill="var(--vz-svg-blue-soft)" stroke="var(--vz-svg-blue)" strokeWidth="2" strokeDasharray="6 4" />
        <text x="44" y="36" className="viz-svg-mono" fontSize="12.5" fontWeight="700" fill="var(--vz-svg-blue)">
          Figure (整张画布：fig.suptitle / figsize / dpi)
        </text>
        {/* Axes 1 */}
        <rect x="74" y="54" width="380" height="138" rx="8" fill="var(--vz-svg-bg)" stroke="var(--vz-svg-green)" strokeWidth="2" />
        <text x="264" y="74" textAnchor="middle" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-green)">
          Axes（ax1 坐标系子图：ax.set_title）
        </text>
        <line x1="112" y1="86" x2="112" y2="168" stroke="var(--vz-svg-text)" strokeWidth="1.5" />
        <line x1="112" y1="168" x2="424" y2="168" stroke="var(--vz-svg-text)" strokeWidth="1.5" />
        <polyline points="124,154 190,128 260,136 330,104 408,94" fill="none" stroke="var(--vz-svg-blue)" strokeWidth="2.5" />
        <circle cx="330" cy="104" r="4" fill="var(--vz-svg-red)" />
        <text x="330" y="96" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-red)">Artist: Line/Text</text>
        <text x="268" y="185" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-muted)">X Axis（刻度 / ticks / set_xlabel）</text>
        <text x="93" y="128" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-muted)" transform="rotate(-90 93 128)">Y Axis</text>

        {/* Legend box on right */}
        <rect x="480" y="54" width="212" height="138" rx="8" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-border)" />
        <text x="586" y="78" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-text)">常用 OO 接口对照</text>
        {[
          ['创建', 'fig, ax = plt.subplots()'],
          ['标题', 'ax.set_title("...")'],
          ['轴名', 'ax.set_xlabel / ylabel'],
          ['范围', 'ax.set_xlim / ylim'],
          ['关闭', 'plt.close(fig)'],
        ].map(([k, v], i) => (
          <text key={k} x="494" y={102 + i * 19} fontSize="10.5" fill="var(--vz-svg-text)">
            <tspan fontWeight="700">{k}：</tspan>
            <tspan className="viz-svg-mono" fill="var(--vz-svg-blue)">{v}</tspan>
          </text>
        ))}
      </>
    ),
  },

  'bar-sort-vs-chaos': {
    title: '乱序柱状图 vs 降序水平条形图',
    caption: '图 3：无序分类做柱状图时，读者的视线要来回跳跃比高低；先按数值排序，标签较长时改用水平条形图（barh），结论一秒读懂。',
    alt: '左右并排对比乱序垂直柱状图和按数值降序排列的水平条形图',
    viewBox: '0 0 740 212',
    render: () => (
      <>
        <rect x="26" y="18" width="332" height="176" rx="10" fill="var(--vz-svg-red-soft)" stroke="var(--vz-svg-red)" />
        <text x="192" y="40" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--vz-svg-red)">✗ 乱序垂直柱（难比高低、标签易挤）</text>
        <line x1="60" y1="158" x2="328" y2="158" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        {[
          { x: 76, h: 42, lbl: 'Apparel' },
          { x: 132, h: 98, lbl: 'Electronics' },
          { x: 188, h: 28, lbl: 'Books' },
          { x: 244, h: 72, lbl: 'Home' },
        ].map(b => (
          <g key={b.lbl}>
            <rect x={b.x} y={158 - b.h} width="38" height={b.h} rx="3" fill="var(--vz-svg-red)" opacity="0.65" />
            <text x={b.x + 19} y="175" textAnchor="middle" fontSize="9.5" fill="var(--vz-svg-text)">{b.lbl}</text>
          </g>
        ))}

        <rect x="382" y="18" width="332" height="176" rx="10" fill="var(--vz-svg-green-soft)" stroke="var(--vz-svg-green)" />
        <text x="548" y="40" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="var(--vz-svg-green)">✓ 降序水平条（零基线、标签舒适）</text>
        <line x1="478" y1="58" x2="478" y2="174" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        {[
          { y: 66, w: 196, lbl: 'Electronics', val: '980', hi: true },
          { y: 94, w: 144, lbl: 'Home', val: '720', hi: false },
          { y: 122, w: 84, lbl: 'Apparel', val: '420', hi: false },
          { y: 150, w: 56, lbl: 'Books', val: '280', hi: false },
        ].map(b => (
          <g key={b.lbl}>
            <text x="470" y={b.y + 15} textAnchor="end" fontSize="10.5" fill="var(--vz-svg-text)">{b.lbl}</text>
            <rect x="478" y={b.y} width={b.w} height="20" rx="3" fill={b.hi ? 'var(--vz-svg-green)' : 'var(--vz-svg-border)'} />
            <text x={484 + b.w} y={b.y + 15} fontSize="10.5" fontWeight="700" fill="var(--vz-svg-text)">{b.val}</text>
          </g>
        ))}
      </>
    ),
  },

  'pie-vs-hbar': {
    title: '饼图 vs 排序水平条形图',
    caption: '图 4：A(24%)、B(22%)、C(20%)、D(19%)、E(15%) 在饼图中角度极难分辨；换用排序水平条形图，差距瞬间清晰。',
    alt: '左侧显示切片角度接近的多分类饼图，右侧用排序水平条形图直观呈现 24%、22%、20%、19%、15%',
    viewBox: '0 0 740 208',
    render: () => (
      <>
        <rect x="28" y="18" width="290" height="172" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-red)" />
        <text x="173" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-red)">✗ 5 类饼图：谁比谁大？</text>
        <circle cx="173" cy="112" r="56" fill="var(--vz-svg-blue-soft)" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <path d="M 173 112 L 173 56 A 56 56 0 0 1 229 109 Z" fill="var(--vz-svg-blue)" opacity="0.8" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <path d="M 173 112 L 229 109 A 56 56 0 0 1 188 166 Z" fill="var(--vz-svg-teal)" opacity="0.8" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <path d="M 173 112 L 188 166 A 56 56 0 0 1 124 139 Z" fill="var(--vz-svg-purple)" opacity="0.8" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <path d="M 173 112 L 124 139 A 56 56 0 0 1 128 79 Z" fill="var(--vz-svg-amber)" opacity="0.8" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <path d="M 173 112 L 128 79 A 56 56 0 0 1 173 56 Z" fill="var(--vz-svg-red)" opacity="0.8" stroke="var(--vz-svg-bg)" strokeWidth="2" />
        <text x="173" y="182" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-muted)">角度差异仅 2°~9°，人眼很难排序</text>

        <rect x="348" y="18" width="364" height="172" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-green)" />
        <text x="530" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-green)">✓ 排序水平条形图：一眼分出名次</text>
        <line x1="412" y1="54" x2="412" y2="176" stroke="var(--vz-svg-text)" strokeWidth="1.2" />
        {[
          ['A', 240, '24%'],
          ['B', 220, '22%'],
          ['C', 200, '20%'],
          ['D', 190, '19%'],
          ['E', 150, '15%'],
        ].map(([k, w, pct], i) => (
          <g key={k as string}>
            <text x="402" y={73 + i * 23} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--vz-svg-text)">{k}</text>
            <rect x="412" y={60 + i * 23} width={w as number} height="17" rx="3" fill={i === 0 ? 'var(--vz-svg-green)' : 'var(--vz-svg-blue)'} opacity={i === 0 ? 0.9 : 0.65} />
            <text x={418 + (w as number)} y={73 + i * 23} className="viz-svg-mono" fontSize="10.5" fill="var(--vz-svg-text)">{pct}</text>
          </g>
        ))}
      </>
    ),
  },

  'hist-bins-trap': {
    title: '直方图分箱 bins 过少/适中/过多对比',
    caption: '图 5：同一组双峰数据——bins 太少把两个峰抹平；bins 太多充满锯齿噪声；只有合适分箱（或辅以无分箱 ECDF）才能揭示真实分布形状。',
    alt: '三列对比直方图在 bins=3 过度平滑、bins=16 清晰展现双峰、bins=80 锯齿噪声严重三种形态',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        {[
          { x: 24, t: '✗ bins 过少 (如 3)', c: 'red', bars: [45, 82, 48], note: '抹平双峰，丢失关键结构' },
          { x: 264, t: '✓ bins 适中 (如 16)', c: 'green', bars: [12, 38, 76, 52, 22, 18, 44, 80, 48, 16], note: '清晰呈现真实双峰特征' },
          { x: 504, t: '✗ bins 过多 (如 80)', c: 'amber', bars: [6, 22, 4, 34, 10, 42, 8, 60, 14, 70, 6, 48, 2, 36, 12], note: '锯齿噪声干扰主趋势判断' },
        ].map(panel => (
          <g key={panel.t}>
            <rect x={panel.x} y="18" width="212" height="168" rx="10" fill="var(--vz-svg-panel)" stroke={`var(--vz-svg-${panel.c})`} strokeWidth="1.5" />
            <text x={panel.x + 106} y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill={`var(--vz-svg-${panel.c})`}>{panel.t}</text>
            <line x1={panel.x + 18} y1="146" x2={panel.x + 194} y2="146" stroke="var(--vz-svg-text)" strokeWidth="1.2" />
            {panel.bars.map((h, i) => {
              const bw = 168 / panel.bars.length;
              return (
                <rect
                  key={i}
                  x={panel.x + 22 + i * bw}
                  y={146 - h}
                  width={Math.max(bw - 1.5, 4)}
                  height={h}
                  fill={`var(--vz-svg-${panel.c})`}
                  opacity="0.7"
                />
              );
            })}
            <text x={panel.x + 106} y="170" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-text)">{panel.note}</text>
          </g>
        ))}
      </>
    ),
  },

  'boxplot-anatomy': {
    title: '箱线图五数概括解剖图',
    caption: '图 6：箱体包裹中间 50% 数据（Q1~Q3，高度即 IQR），粗线为中位数（Median）；上下须线延伸至 1.5×IQR 围栏内最远真实点，超出者标为离群圆点。',
    alt: '横向解剖箱线图的下须线最小值、Q1、中位数、Q3、上须线与 1.5 倍 IQR 外的离群点',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--vz-svg-text)">
          箱线图（Boxplot）解剖：一眼看清中心、离散与离群点
        </text>
        {/* Axis */}
        <line x1="70" y1="142" x2="670" y2="142" stroke="var(--vz-svg-muted)" strokeWidth="1.2" />
        {/* Whiskers */}
        <line x1="130" y1="96" x2="250" y2="96" stroke="var(--vz-svg-text)" strokeWidth="2" />
        <line x1="130" y1="78" x2="130" y2="114" stroke="var(--vz-svg-text)" strokeWidth="2" />
        <line x1="450" y1="96" x2="555" y2="96" stroke="var(--vz-svg-text)" strokeWidth="2" />
        <line x1="555" y1="78" x2="555" y2="114" stroke="var(--vz-svg-text)" strokeWidth="2" />
        {/* Box */}
        <rect x="250" y="62" width="200" height="68" rx="4" fill="var(--vz-svg-blue-soft)" stroke="var(--vz-svg-blue)" strokeWidth="2" />
        <line x1="335" y1="62" x2="335" y2="130" stroke="var(--vz-svg-red)" strokeWidth="3" />
        {/* Outliers */}
        <circle cx="615" cy="96" r="6" fill="var(--vz-svg-amber-soft)" stroke="var(--vz-svg-amber)" strokeWidth="2" />
        <circle cx="645" cy="96" r="6" fill="var(--vz-svg-amber-soft)" stroke="var(--vz-svg-amber)" strokeWidth="2" />
        {/* Labels */}
        <text x="130" y="162" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vz-svg-text)">下须线</text>
        <text x="130" y="177" textAnchor="middle" fontSize="9.5" fill="var(--vz-svg-muted)">≥ Q1 - 1.5×IQR</text>
        <text x="250" y="162" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vz-svg-blue)">Q1 (25%)</text>
        <text x="335" y="50" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-red)">中位数 Median (50%)</text>
        <text x="450" y="162" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vz-svg-blue)">Q3 (75%)</text>
        <text x="555" y="162" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vz-svg-text)">上须线</text>
        <text x="555" y="177" textAnchor="middle" fontSize="9.5" fill="var(--vz-svg-muted)">≤ Q3 + 1.5×IQR</text>
        <text x="630" y="76" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--vz-svg-amber)">离群点</text>
        <text x="350" y="186" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--vz-svg-blue)">←——— IQR = Q3 - Q1（中间 50% 样本）———→</text>
      </>
    ),
  },

  'overplotting-fix': {
    title: '散点过度绘制治理对比',
    caption: '图 7：数千上万个点重叠在一起会糊成一团黑块，看不清哪儿密集哪儿稀疏；调低 alpha 透明度或改用 hexbin 二维密度分箱即可显露核心聚集区。',
    alt: '对比默认不透明散点重叠成黑块与使用低透明度 alpha 或 hexbin 密度显示中心聚集区的区别',
    viewBox: '0 0 740 202',
    render: () => (
      <>
        <rect x="26" y="18" width="332" height="168" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-red)" />
        <text x="192" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-red)">✗ 不透明叠成一团（alpha=1）</text>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => (
          <circle
            key={i}
            cx={165 + ((i * 17) % 54)}
            cy={86 + ((i * 23) % 44)}
            r="16"
            fill="var(--vz-svg-text)"
            opacity="0.92"
          />
        ))}
        <text x="192" y="170" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-muted)">无法分辨中心密度是 10 点还是 1000 点</text>

        <rect x="382" y="18" width="332" height="168" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-green)" />
        <text x="548" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-green)">✓ alpha=0.25 或 hexbin 密度显影</text>
        <circle cx="548" cy="106" r="46" fill="var(--vz-svg-blue)" opacity="0.18" />
        <circle cx="548" cy="106" r="32" fill="var(--vz-svg-blue)" opacity="0.32" />
        <circle cx="548" cy="106" r="18" fill="var(--vz-svg-teal)" opacity="0.65" />
        <circle cx="548" cy="106" r="8" fill="var(--vz-svg-green)" opacity="0.95" />
        <text x="548" y="170" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-text)">一眼定位高密度核心簇与边缘稀疏点</text>
      </>
    ),
  },

  'heatmap-matrix': {
    title: '相关性矩阵热力图与对称发散色带',
    caption: '图 8：相关性 r 落在 [-1, +1] 且以 0 为中性中心，必须用发散色带（如 coolwarm）并锁定 vmin=-1, vmax=1，同时按背景明暗切换格内数字颜色。',
    alt: '3x3 相关矩阵热力图示例，对角线为 1.0，正相关蓝红深浅对照，并标明 vmin=-1 与 vmax=1',
    viewBox: '0 0 740 212',
    render: () => {
      const cells = [
        ['1.00', '0.82', '-0.65'],
        ['0.82', '1.00', '-0.40'],
        ['-0.65', '-0.40', '1.00'],
      ];
      const lbls = ['price', 'rev', 'disc'];
      const fillFor = (v: string) => {
        const n = Number(v);
        if (n >= 0.8) return 'var(--vz-svg-red-soft)';
        if (n > 0) return 'var(--vz-svg-amber-soft)';
        if (n <= -0.6) return 'var(--vz-svg-blue-soft)';
        return 'var(--vz-svg-teal-soft)';
      };
      return (
        <>
          <text x="370" y="24" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--vz-svg-text)">
            相关性热力图规范：发散色带 + 锁定 [-1, 1] + 数值标注
          </text>
          {lbls.map((lb, i) => (
            <g key={lb}>
              <text x={240 + i * 86} y="56" textAnchor="middle" className="viz-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-text)">{lb}</text>
              <text x="184" y={92 + i * 42} textAnchor="end" className="viz-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-text)">{lb}</text>
            </g>
          ))}
          {cells.map((row, r) =>
            row.map((val, c) => (
              <g key={`${r}-${c}`}>
                <rect x={198 + c * 86} y={66 + r * 42} width="84" height="40" rx="4" fill={fillFor(val)} stroke="var(--vz-svg-bg)" strokeWidth="2" />
                <text x={240 + c * 86} y={91 + r * 42} textAnchor="middle" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-text)">{val}</text>
              </g>
            ))
          )}
          {/* Colorbar legend */}
          <rect x="502" y="66" width="24" height="126" rx="4" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-border)" />
          <rect x="502" y="66" width="24" height="32" fill="var(--vz-svg-red-soft)" />
          <rect x="502" y="98" width="24" height="31" fill="var(--vz-svg-amber-soft)" />
          <rect x="502" y="129" width="24" height="31" fill="var(--vz-svg-teal-soft)" />
          <rect x="502" y="160" width="24" height="32" fill="var(--vz-svg-blue-soft)" />
          <text x="536" y="76" className="viz-svg-mono" fontSize="10.5" fontWeight="700" fill="var(--vz-svg-red)">+1.0 (vmax)</text>
          <text x="536" y="133" className="viz-svg-mono" fontSize="10.5" fill="var(--vz-svg-muted)">0.0 (中性)</text>
          <text x="536" y="190" className="viz-svg-mono" fontSize="10.5" fontWeight="700" fill="var(--vz-svg-blue)">-1.0 (vmin)</text>
        </>
      );
    },
  },

  'colormap-families': {
    title: '色彩映射三大家族对比',
    caption: '图 9：定性色板区分无序类别；顺序色板（如 viridis）表达低→高单调大小；发散色板（如 coolwarm）表达围绕中性零点的正负偏离；避免彩虹 jet。',
    alt: '四行色带示意定性色板、顺序色板、发散色板和应避免的彩虹 jet 色板',
    viewBox: '0 0 740 212',
    render: () => (
      <>
        {[
          { y: 26, title: '定性 Qualitative（无序类别，如城市/品类）', colors: ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0d9488'], tag: 'tab10 / Okabe-Ito' },
          { y: 74, title: '顺序 Sequential（单一大小，如销售额/密度）', colors: ['#eff6ff', '#bfdbfe', '#60a5fa', '#2563eb', '#1e3a8a'], tag: 'viridis / Blues' },
          { y: 122, title: '发散 Diverging（正负偏离，如同比/相关性）', colors: ['#1d4ed8', '#93c5fd', '#f1f5f9', '#fca5a5', '#b91c1c'], tag: 'coolwarm / RdBu' },
          { y: 170, title: '✗ 彩虹 jet（亮度跳跃、制造虚假边界、色盲不友好）', colors: ['#1e3a8a', '#06b6d4', '#84cc16', '#facc15', '#dc2626'], tag: '禁用 jet' },
        ].map((row, idx) => (
          <g key={row.title}>
            <text x="34" y={row.y} fontSize="11.5" fontWeight="700" fill={idx === 3 ? 'var(--vz-svg-red)' : 'var(--vz-svg-text)'}>
              {row.title}
            </text>
            {row.colors.map((hex, c) => (
              <rect key={c} x={34 + c * 98} y={row.y + 8} width="96" height="20" rx="2" fill={hex} stroke="var(--vz-svg-border)" strokeWidth="0.6" />
            ))}
            <text x="542" y={row.y + 22} className="viz-svg-mono" fontSize="11" fontWeight="700" fill={idx === 3 ? 'var(--vz-svg-red)' : 'var(--vz-svg-muted)'}>
              {row.tag}
            </text>
          </g>
        ))}
      </>
    ),
  },

  'data-ink-makeover': {
    title: '提高数据墨水比改造前后对比',
    caption: '图 10：删掉上/右框线、弱化网格、灰化陪衬系列只高亮主角、并用行动结论式标题替代干巴巴的“营收图”。',
    alt: '对比四边厚黑框线+密集网格+中性标题的默认图与去框线+单色高亮+结论式标题的清爽图',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <rect x="26" y="18" width="332" height="170" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-border)" />
        <text x="192" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-muted)">改造前：Revenue by Region</text>
        <rect x="64" y="48" width="260" height="114" fill="var(--vz-svg-bg)" stroke="var(--vz-svg-text)" strokeWidth="2" />
        {[72, 96, 120, 144].map(y => (
          <line key={y} x1="64" y1={y} x2="324" y2={y} stroke="var(--vz-svg-text)" strokeWidth="0.7" opacity="0.5" />
        ))}
        {[100, 150, 200, 250].map((x, i) => (
          <rect key={x} x={x - 16} y={162 - [48, 86, 56, 62][i]} width="32" height={[48, 86, 56, 62][i]} fill={['#ef4444', '#22c55e', '#3b82f6', '#eab308'][i]} />
        ))}
        <text x="192" y="179" textAnchor="middle" fontSize="10" fill="var(--vz-svg-red)">框线重、网格密、全彩虹无重点</text>

        <rect x="382" y="18" width="332" height="170" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-green)" />
        <text x="410" y="38" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-green)">East leads with 860 (up 38% vs avg)</text>
        <line x1="414" y1="162" x2="682" y2="162" stroke="var(--vz-svg-muted)" strokeWidth="1.2" />
        {[454, 514, 574, 634].map((x, i) => (
          <g key={x}>
            <rect x={x - 18} y={162 - [48, 86, 56, 62][i]} width="36" height={[48, 86, 56, 62][i]} rx="3" fill={i === 1 ? 'var(--vz-svg-blue)' : 'var(--vz-svg-border)'} />
            <text x={x} y={156 - [48, 86, 56, 62][i]} textAnchor="middle" fontSize="10" fontWeight={i === 1 ? '700' : '400'} fill={i === 1 ? 'var(--vz-svg-blue)' : 'var(--vz-svg-muted)'}>{[480, 860, 560, 620][i]}</text>
          </g>
        ))}
        <text x="548" y="179" textAnchor="middle" fontSize="10" fill="var(--vz-svg-green)">去上右框线 + 直标数值 + 灰陪衬高主角</text>
      </>
    ),
  },

  'misleading-traps': {
    title: '柱状图截断 Y 轴误导 vs 零基线还原',
    caption: '图 11：真实数据 98 vs 102（仅差 4%）。左图把 Y 轴从 95 起跳，视觉上 B 像 A 的两倍多！柱状图靠长度编码，基线必须从 0 开始。',
    alt: '左右对比相同数据 98 和 102 在 Y 轴 95 起跳下严重夸大与 Y 轴 0 起跳下还原真实差距的效果',
    viewBox: '0 0 740 205',
    render: () => (
      <>
        <rect x="26" y="18" width="332" height="170" rx="10" fill="var(--vz-svg-red-soft)" stroke="var(--vz-svg-red)" />
        <text x="192" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-red)">✗ 截断 Y 轴（ylim = [95, 104]）</text>
        <line x1="86" y1="58" x2="86" y2="156" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        <line x1="86" y1="156" x2="310" y2="156" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        <text x="76" y="159" textAnchor="end" className="viz-svg-mono" fontSize="10" fill="var(--vz-svg-red)">95</text>
        <text x="76" y="64" textAnchor="end" className="viz-svg-mono" fontSize="10" fill="var(--vz-svg-text)">104</text>
        <rect x="132" y="122" width="52" height="34" fill="var(--vz-svg-border)" />
        <text x="158" y="116" textAnchor="middle" className="viz-svg-mono" fontSize="11" fontWeight="700" fill="var(--vz-svg-text)">98</text>
        <rect x="220" y="78" width="52" height="78" fill="var(--vz-svg-red)" />
        <text x="246" y="72" textAnchor="middle" className="viz-svg-mono" fontSize="11" fontWeight="700" fill="var(--vz-svg-red)">102</text>
        <text x="192" y="176" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-red)">视觉夸大成 2.3 倍差距！</text>

        <rect x="382" y="18" width="332" height="170" rx="10" fill="var(--vz-svg-green-soft)" stroke="var(--vz-svg-green)" />
        <text x="548" y="40" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-green)">✓ 零基线还原真相（ylim = [0, 120]）</text>
        <line x1="442" y1="58" x2="442" y2="156" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        <line x1="442" y1="156" x2="666" y2="156" stroke="var(--vz-svg-text)" strokeWidth="1.4" />
        <text x="432" y="159" textAnchor="end" className="viz-svg-mono" fontSize="10" fontWeight="700" fill="var(--vz-svg-green)">0</text>
        <text x="432" y="64" textAnchor="end" className="viz-svg-mono" fontSize="10" fill="var(--vz-svg-text)">120</text>
        <rect x="488" y="76" width="52" height="80" fill="var(--vz-svg-border)" />
        <text x="514" y="70" textAnchor="middle" className="viz-svg-mono" fontSize="11" fontWeight="700" fill="var(--vz-svg-text)">98</text>
        <rect x="576" y="73" width="52" height="83" fill="var(--vz-svg-green)" />
        <text x="602" y="67" textAnchor="middle" className="viz-svg-mono" fontSize="11" fontWeight="700" fill="var(--vz-svg-green)">102</text>
        <text x="548" y="176" textAnchor="middle" fontSize="10.5" fill="var(--vz-svg-green)">真实比例：仅相差约 4%</text>
      </>
    ),
  },

  'gridspec-layout': {
    title: 'subplot_mosaic 非对称 4 面板仪表盘布局',
    caption: '图 12：使用 plt.subplot_mosaic([["trend", "trend"], ["bar", "box"], ["scat", "scat"]]) 像画字符画一样直觉拼装主次分明的多面板仪表盘。',
    alt: '展示用字符画定义跨列主趋势图与下方并排柱状/分布/散点面板的布局示意图',
    viewBox: '0 0 740 212',
    render: () => (
      <>
        <ArrowDefs />
        <rect x="28" y="18" width="268" height="176" rx="10" fill="var(--vz-svg-panel)" stroke="var(--vz-svg-blue)" strokeWidth="1.5" />
        <text x="162" y="42" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--vz-svg-blue)">代码字符画模板</text>
        <text x="52" y="80" className="viz-svg-mono" fontSize="12" fill="var(--vz-svg-text)">mosaic = [</text>
        <text x="64" y="106" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-blue)">  ["trend", "trend"],</text>
        <text x="64" y="132" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-green)">  ["bar",   "box"],</text>
        <text x="64" y="158" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-purple)">  ["scat",  "scat"],</text>
        <text x="52" y="180" className="viz-svg-mono" fontSize="12" fill="var(--vz-svg-text)">]</text>

        <line x1="306" y1="106" x2="352" y2="106" stroke="var(--vz-svg-blue)" strokeWidth="2" markerEnd="url(#vz-arr-blue)" />

        <rect x="364" y="18" width="348" height="176" rx="10" fill="var(--vz-svg-bg)" stroke="var(--vz-svg-border)" strokeWidth="1.5" />
        <rect x="380" y="32" width="316" height="44" rx="6" fill="var(--vz-svg-blue-soft)" stroke="var(--vz-svg-blue)" />
        <text x="538" y="59" textAnchor="middle" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-blue)">axd["trend"]（跨两列主趋势）</text>

        <rect x="380" y="86" width="152" height="44" rx="6" fill="var(--vz-svg-green-soft)" stroke="var(--vz-svg-green)" />
        <text x="456" y="113" textAnchor="middle" className="viz-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-green)">axd["bar"]</text>

        <rect x="544" y="86" width="152" height="44" rx="6" fill="var(--vz-svg-amber-soft)" stroke="var(--vz-svg-amber)" />
        <text x="620" y="113" textAnchor="middle" className="viz-svg-mono" fontSize="11.5" fontWeight="700" fill="var(--vz-svg-amber)">axd["box"]</text>

        <rect x="380" y="140" width="316" height="40" rx="6" fill="var(--vz-svg-purple-soft)" stroke="var(--vz-svg-purple)" />
        <text x="538" y="165" textAnchor="middle" className="viz-svg-mono" fontSize="12" fontWeight="700" fill="var(--vz-svg-purple)">axd["scat"]（跨两列关系分析）</text>
      </>
    ),
  },
};

export function VizSvgDiagram({ name }: { name: string }) {
  const spec = SPECS[name as VizSvgName];
  if (!spec) {
    return <div className="viz-svg-missing">未找到可视化图解：{name}</div>;
  }
  return (
    <figure className="viz-svg-figure">
      <div className="viz-svg-scroll">
        <svg
          className="viz-svg-canvas"
          viewBox={spec.viewBox}
          role="img"
          aria-label={spec.alt}
          preserveAspectRatio="xMidYMid meet"
        >
          {spec.render()}
        </svg>
      </div>
      <figcaption className="viz-svg-caption">{spec.caption}</figcaption>
    </figure>
  );
}
