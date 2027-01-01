Used tool: write_file

已完成对「知序学院 · Knowledge Order」的全方位体检（覆盖 **74 门课程 / 12 个学科 / 1,298 篇知识点 / 5,814 道习题** 的内容数据、全部前端页面与样式，以及后端服务、状态管理与 Pyodide/sql.js 执行引擎）。

先说客观结论：项目的**基础底子非常扎实**——单篇知识点的文字密度普遍在 2,500～7,000 字且没有空壳短篇、交互图示多达 200+、解析 100% 齐全、离线执行与艾宾浩斯复习框架也已成型。但对照「**不用到处找资源，靠本网站顺畅学完一门完整课程**」的目标，我按 **5 个维度**梳理出了全部不足，并整理了 **4 个阶段的改造计划**供你审阅拍板。

---

## 一、致命 Bug、内容损坏与安全隐患（P0，建议立刻修）

| 编号 | 问题与影响 | 精确位置 |
| :--- | :--- | :--- |
| **B1** | **3 门课程在侧边栏被静默隐藏**：`financial-statements`、`ml-transformer-llm`、`ml-llm-applications` 均无 `seriesId`，但 `quant`/`ml` 开启了系列分组，渲染循环直接 `continue` 跳过了它们（而学科进度徽章却照常计入了它们的题量） | [DomainNavGroup.tsx](file:///d:/Python_Project/knowledge-order/src/components/DomainNavGroup.tsx#L70-L75), [AppLayout.tsx](file:///d:/Python_Project/knowledge-order/src/components/AppLayout.tsx#L184-L191) |
| **B2** | **习题「↺ 再试一次」按钮永久失效**：点击只递增 `attemptKey`，未调用 `setResult(null)`，导致 `locked={Boolean(result)}` 恒为 `true`，重挂载后的作答区依然锁死，旧错题提示也清不掉 | [ExerciseRunner.tsx](file:///d:/Python_Project/knowledge-order/src/components/ExerciseRunner.tsx#L90-L168) |
| **B3** | **复习/错题/练习页答完瞬间卸载组件，看不到反馈与解析**：`SpacedReviewPage` 提交后立刻标记完成并切题；`PracticePage` 在“未做/错题”筛选下答对立刻移出列表；`ReviewPage` 错题答对立刻踢出队列 | [SpacedReviewPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/SpacedReviewPage.tsx#L43-L56), [PracticePage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/PracticePage.tsx#L41-L53), [ReviewPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/ReviewPage.tsx#L20-L43) |
| **B4** | **100+ 课内演示与 30+ 编程题在浏览器运行直接报 `ModuleNotFoundError`**：[hybridRunner.ts](file:///d:/Python_Project/knowledge-order/src/engine/hybridRunner.ts#L206-L288) 和后端 `/api/python/*` 完全未被前端调用；前端全部直连仅预装 `numpy`/`pandas`/`matplotlib` 的 Pyodide，导致依赖 `torch`（53 演示 / 25 题）、`sklearn`（45 演示 / 3 题）、`transformers`（9 演示）、`scipy`（7 演示 / 1 题）、`pydantic`/`joblib`/`requests`/`airflow` 的内容全部运行失败 | [useDemoRunner.ts](file:///d:/Python_Project/knowledge-order/src/hooks/useDemoRunner.ts#L4-L67), [judge.ts](file:///d:/Python_Project/knowledge-order/src/engine/judge.ts#L16-L141) |
| **B5** | **TS 与 JSON 双数据源漂移**：`src/content/` 与 `content-data/courses/` 不一致——`llm-a1`（「从零手写大模型」）TS 源码有 **16 章 / 44 节 / 313 题**，但后端实际服务的 JSON 只有 **12 章 / 34 节 / 188 题**（开启后端时凭空消失 4 章 125 题）；`viz`、`deep-learning`、`llm-b1` 也有漂移；且 `sync-content.mjs` 剥离了全部 400 章的 `courseId` | [contentStore.ts](file:///d:/Python_Project/knowledge-order/src/store/contentStore.ts#L134-L182), [sync-content.mjs](file:///d:/Python_Project/knowledge-order/scripts/sync-content.mjs#L82-L93) |
| **B6** | **7 道「空结果集」SQL 题判分必败**：`sql.js` 在 0 行查询时返回 `[]` 而非带列名的结果，导致 `runSql` 返回 `result: undefined`，`judgeSql` 直接报「参考查询执行失败」且拒绝所有合法 0 行答案（影响 `sql-1-e16` 等 7 题） | [sqlRunner.ts](file:///d:/Python_Project/knowledge-order/src/engine/sqlRunner.ts#L93-L106), [judge.ts](file:///d:/Python_Project/knowledge-order/src/engine/judge.ts#L231-L248) |
| **B7** | **250 处 LaTeX 公式被 JS 转义损坏**：7 门课程模板字符串未双写反斜杠，导致 `\theta`/`\frac`/`\text`/`\times`/`\bar`/`\big`/`\tau` 变成控制字符渲染乱码（仅 `ml-deep-learning` 就占 171 处、`ml-engineering` 39 处、`quant-xquant` 22 处）；另有 16 处货币/单元格符号（如 Excel `$A$1`、价格 `\$3/M`）被误解析为行内公式 | `content-data/courses/*.json`, [Markdown.tsx](file:///d:/Python_Project/knowledge-order/src/components/Markdown.tsx#L958) |
| **B8** | **103 篇知识点的 4 空格缩进代码块渲染损坏**：`Markdown.tsx` 仅支持围栏代码块（```` ``` ````），导致 25+ 门课中的 103 篇缩进代码被压扁成普通文本段落 | [Markdown.tsx](file:///d:/Python_Project/knowledge-order/src/components/Markdown.tsx#L786-L942) |
| **B9** | **26 个课内演示字段错位 + 纯文本假运行按钮**：`financial-statements`（18）、`dbt-analytics-engineering`（5）、`causal-inference`（3）把中文说明填进了 `demo.lang`、把标题填进了 `demo.code`；`LessonView` 仍给它们和 34 个 `text` 演示渲染了可点击的 Python 编辑器与「▶ 运行」按钮（点击毫无反应） | [LessonView.tsx](file:///d:/Python_Project/knowledge-order/src/components/LessonView.tsx#L29-L57), [useDemoRunner.ts](file:///d:/Python_Project/knowledge-order/src/hooks/useDemoRunner.ts#L60-L84) |
| **B10** | **填空题正则误判 `/` 答案**：`judgeFill` 把 `//`（Python 整除，`llm-a1-c1-e18`）解析成空正则 `new RegExp("")`，导致**填任何内容甚至空字符串都判对**，且「查看答案」显示空白 | [judge.ts](file:///d:/Python_Project/knowledge-order/src/engine/judge.ts#L88-L105), [ExerciseRunner.tsx](file:///d:/Python_Project/knowledge-order/src/components/ExerciseRunner.tsx#L66) |
| **B11** | **前置课程 ID 被写成中文句子**：`ml-math`、`ml-python-data` 的 `prerequisites` 填成了中文说明字符串而非课程 ID，导致前置检查与学习地图解锁逻辑失效 | `content-data/courses/{ml-math,ml-python-data}.json` |
| **B12** | **后台 JSON 源码编辑器无法手动编辑**：`<textarea>` 受控绑定 `JSON.stringify(draft)`，敲任何字符只要暂时不是合法 JSON 就会瞬间回弹 | [AdminPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/AdminPage.tsx#L488-L500) |
| **S1** | **安全隐患（本地 RCE + 路径穿越 + Markdown XSS）**：`server/index.mjs` 开启了无限制 `cors()`，任意外网网页都可请求 `127.0.0.1:3001/api/python/run` 在你本机执行任意 Python 并读取 `process.env`；`readCourse`/`deleteCourse` 未校验 `id` 允许 `..%2F` 读写删目录外 JSON；`Markdown.tsx` 放行 `javascript:` 链接且 KaTeX 异常兜底将原文直接注入 `dangerouslySetInnerHTML` | [server/index.mjs](file:///d:/Python_Project/knowledge-order/server/index.mjs#L85-L194), [server/pythonRunner.mjs](file:///d:/Python_Project/knowledge-order/server/pythonRunner.mjs#L183-L236), [Markdown.tsx](file:///d:/Python_Project/knowledge-order/src/components/Markdown.tsx#L120-L129) |

---

## 二、前端布局、视觉系统与交互体验短板

1. **移动端 / 窄屏分屏（`<= 820px`）导航彻底瘫痪**
   - [global.css](file:///d:/Python_Project/knowledge-order/src/styles/global.css#L760-L763) 直接把 `.sidebar` 设为 `display: none`，但顶栏没有汉堡按钮或抽屉菜单，且品牌标题不可点击回首页。手机、平板或电脑半屏对照学习时完全无法切课、回首页、进错题本/计划/后台。
2. **操作系统开启深色模式后，所有交互图示几乎不可读**
   - [global.css](file:///d:/Python_Project/knowledge-order/src/styles/global.css#L1-L27) 只有浅色文字变量（`--text: #1f2733`），但 [diagrams.css](file:///d:/Python_Project/knowledge-order/src/components/diagrams/diagrams.css#L308-L322) 在 `@media (prefers-color-scheme: dark)` 下单独将 `.diagram-block` 改成 `#131a26` 深黑底，导致深字配黑底（对比度约 1.2:1）。
   - 此外，[diagrams.css](file:///d:/Python_Project/knowledge-order/src/components/diagrams/diagrams.css) 与 [web-crawling-diagrams.css](file:///d:/Python_Project/knowledge-order/src/components/diagrams/web-crawling-diagrams.css) 有 **200+ 处**引用了从未定义的 CSS 变量 `--bg-soft`，全部退化为透明。
3. **首页学科筛选错乱 + 两套暗色大屏互相打架**
   - [HomePage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/HomePage.tsx#L11-L22) 硬编码 9 个 Tab，漏掉 **AI 自动化、论文导读、网络爬虫**（12 门课无 Tab）；第 104～106 行误用 `!course.seriesId` 筛选 AI，导致点「人工智能 · 大模型」把全站 74 门里的 **57 门课**都塞了进来。
   - 首页（`/`）与学习大屏（`/dashboard`）是两套高度重叠的暗色看板，且 [home-dashboard.css](file:///d:/Python_Project/knowledge-order/src/styles/home-dashboard.css#L278-L309) 同名类 `.dash-kpi-*` 覆盖破坏了 `/dashboard` 样式；[DashboardPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/DashboardPage.tsx#L435-L458) 存在 **9 张 KPI 卡放进 8 列网格落单 1 张**、硬编码 `dailyGoal = 20` 忽略用户计划、Logo 残留旧版 `DA`、以及时钟每 1 秒触发整页 6 个 ECharts 图表重建。
4. **74 门课柱状图压扁成一团**
   - [StatsPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/StatsPage.tsx#L302)（高 `220px`）与 [DashboardPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/DashboardPage.tsx#L505)（高 `214px`）把全部 74 门课硬塞进单张横向柱状图，每门课不足 3px，完全不可读。
5. **侧边栏在大规模课程下的体验与高亮 Bug**
   - 深色侧边栏（`#0f172a`）混用了浅色 CSS（[llm-nav.css](file:///d:/Python_Project/knowledge-order/src/components/llm-nav.css#L19-L110) hover 闪白底、子项文字对比度仅 3.1:1），且 `.nav-badge-due` 完全未定义样式。
   - 用 `.includes('/course/' + c.id)` 判断高亮造成前缀碰撞：打开 `/course/python-foundations-data` 会同时高亮 `数据分析/python`；打开 `/learning-map/quant` 会同时高亮「人工智能」学习地图。
   - 桌面端缺少「折叠侧边栏」按钮（`268px` 侧栏 + `260px` 章节目录占了 `528px`，笔记本屏幕正文偏窄），跳转进课后侧栏对应学科手风琴也不会自动展开。
6. **学习地图仅覆盖 6/12 学科且站点裁剪重叠**
   - [LearningMapPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/LearningMapPage.tsx#L39-L106) 缺少 `data`、`python-track`、`data-engineering`、`ml`、`coding`、`crawling` 6 个学科；左右边缘站点（5% / 92%）在 `< 1200px` 屏幕被 `overflow: hidden` 裁切，11 站路线（CS146S）严重重叠；锁定提示暴露原始英文 ID（如 `llm-a1`）；未订阅 `useStudyState` 导致进度不实时刷新。
7. **长文阅读、做题与细节缺陷**
   - 正文代码块**无复制按钮、无语法高亮、无语言标签**；宽表格桌面端无横向滚动容易溢出；长小节 ScrollSpy 易失效；单节模式点「上一节」不回滚顶部；缺少阅读进度条、回到顶部按钮与快捷键；正文大量出现 `###` 下嵌套 `##` 的标题层级倒置。
   - `PracticePage` 缺少「← 返回本章知识点」按钮，切换章节也不重置结课状态；[ExerciseRunner.tsx](file:///d:/Python_Project/knowledge-order/src/components/ExerciseRunner.tsx#L435-L447) 的 `SqlAnswer` 违反 React Hooks 顺序规则；选项/折叠栏/后台列表全部用无键盘事件的 `<div>`，无法纯键盘刷题。
   - **假控件与口径矛盾**：[PlanPage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/PlanPage.tsx#L73-L93) 的「每日提醒时间/开关」没有任何触发代码；[HomePage.tsx](file:///d:/Python_Project/knowledge-order/src/pages/HomePage.tsx#L141) 静态写死「WebAssembly 沙箱已就绪」；「已掌握」在首页/练习页按答对 1 次算，在统计页/大屏和提示文案里按连续答对 2 次算。

---

## 三、课程知识是否全面？（体系结构、重复与盲区审计）

### 1. 跨学科严重重复与路线割裂（容易让人不知道该先学哪套）
- **Python 散落在 4 个学科**：`数据分析/python` + `pandas`、`Python/python-foundations-data`、`机器学习/ml-python-data`、`量化交易/quant-python`。四套课内容大量重叠，且其它课程的前置依赖指向不统一（有的指旧 `python`，有的指新 `python-engineering-practices`）。
- **深度学习 / Transformer / LLM / RAG / Agent 重复出现 4～5 遍**：横跨 `人工智能`（10 门）、`机器学习`（后 3 门）、`Python`（后 2 门）、`AI 自动化`（5 门）、`论文导读`（6 门）和 `AI 原生软件工程`（11 门），缺少「主干底层线 vs 应用工程线 vs 速通复习」的清晰定位与跳过引导。
- **量化交易内部双轨并行**：`quant-xquant`（10 章 43 节 438 题，深度极佳）与 10 门固定模板的 `quant-*` 课程（每门严格 3 章 30 题）定位重叠，且学习地图文案说 `quant-xquant` 是入口，按钮却跳向 `quant-market`。

### 2. 单门课程与学科的知识盲区 / 实操断层
- **编程开发（`coding`）太单薄，缺少通用工程地基与算法进阶**：
  - 目前仅 1 门 `algo`（8 章 22 节），缺少高频实战必备的：**回溯搜索与剪枝、贪心算法、并查集（Union-Find）、字典树（Trie）、树状数组/线段树、位运算、字符串匹配（KMP/滚动哈希）**。
  - 全站缺少所有技术赛道都绕不开的**工程地基课**：`Git 版本控制`、`Linux / Shell 命令行`、`计算机网络基础（HTTP/TCP/TLS/DNS）`、`数据库底层原理（B+树索引/事务隔离/锁/MVCC）`、`Docker 容器与部署`。
- **数据分析（`data`）理论极深，但实操与现代可视化严重脱节**：
  - `stats-foundations`（18 章 133 节 246 题）与 `causal-inference`（16 章 112 节 214 题）理论达到教科书级，但**分别仅有 3 个 / 5 个演示、各仅 6 道编程题**（其中因果推断还有 3 个演示损坏）。学完公式仍不会用 Python 动手跑实验。
  - `viz` 仅 3 章 12 节，停留在 Matplotlib/Seaborn 基础，缺少**交互式可视化（Plotly/ECharts）、商业 BI 看板设计规范、地理空间可视化与配色无障碍**。
  - `sql` 全程单机 SQLite，缺少**生产数据库方言（PostgreSQL/MySQL）、EXPLAIN ANALYZE 执行计划读图、表设计范式与反范式、事务与并发锁**。
- **机器学习（`ml`）题量偏薄 + 运行断裂**：
  - 8 门课虽然目录完整，但每门仅 30～43 题、每章仅 1 道编程题（如 `ml-classical-algorithms` 涵盖 10+ 种经典算法，全课仅 5 道编程题），且核心 `sklearn`/`torch`/`scipy` 演示目前在浏览器直接报错。
- **数据挖掘 / 论文导读 / AI 自动化颗粒度过粗**：
  - 普遍是「**1 章 = 1 篇 5,000～11,700 字巨型长文**」（无小节拆分、无中间随堂检测），单次阅读认知负荷很高。
- **数据工程（`data-engineering`）只有中游**：
  - `dbt` 与 `Airflow` 本身很扎实（各 70 节），但缺少上游采集/流式消息（Kafka/CDC）、批流计算引擎（Spark/Flink/DuckDB）与数据湖仓格式（Parquet/Iceberg）；且 140 节中仅 23 道编程题，缺少真实本地 Docker 实战包指引。
- **量化交易（`quant`）实操与衍生品盲区**：
  - `financial-statements`（18 章 126 节）内容很全但 18 个演示全坏、仅 6 道编程题；10 门 `quant-*` 模板化偏薄（每门 1～4 个演示），对**期权与衍生品（BS/Greeks）、期货展期与保证金、A 股交易微结构（T+1/涨跌停/停牌）**覆盖不足。
- **外部依赖（555 条外链）**：课程正文含 555 条外链（arXiv、Python/Pandas Docs、RFC 等），站内缺少每门课的「**速查卡（Cheat Sheet）/ 术语表**」，忘记语法或公式时仍容易跳出查搜索引擎。

---

## 四、「一站式学完一门课」的学习闭环缺口

1. **无全站搜索（`Ctrl+K`）**：74 门课、1,298 个知识点、5,814 道题里想回查一个概念，目前只能一门门翻目录。
2. **无渐进式提示（Hint Ladder）**：不会做时没有「L1 思路提示 → L2 关键步骤 → L3 参考答案」的阶梯，只有直接看全答案；且答错后「查看答案」按钮还会被锁死。
3. **无小节级深链与精准续学**：首页「继续学习」和错题「温习小节」都只能跳回整章第一节，不会定位到具体小节或上次阅读位置。
4. **未利用已有元数据的薄弱点专项练**：99% 的习题已标注 `relatedLessonId` 和 `tags`，却没有「本课薄弱知识点排行 + 一键生成薄弱项强化练」。
5. **缺少自由演练场（Playground）与多文件项目实战工作台**：除 `llm-a1` 专属 GuppyLM 页外，其余 73 门课缺乏可随时打开写代码验证想法的沙箱抽屉。
6. **艾宾浩斯复习与每日打卡 4 处逻辑 Bug**（[studyState.ts](file:///d:/Python_Project/knowledge-order/src/store/studyState.ts#L191-L226), [reviewScheduler.ts](file:///d:/Python_Project/knowledge-order/src/store/reviewScheduler.ts#L50-L133)）：
   - 未到期的题反复提交，1 分钟就能刷到阶段 7（120 天毕业），并虚增当日复习完成数；
   - `daily.solved` 把**答错的题**也算进每日目标，且当天先错后对反而不再计入；
   - 未来 7 天预测按「当前时间 + 24h」滚动切片却标为「今天/明天」，晚上 10 点会把明早的复习算到今天；
   - `streakDays` 仅在答题时重算，断签数周后再打开仍显示旧连续天数。

---

## 五、性能、存储与工程架构隐患

1. **首屏单体 JS 高达 19.3 MB + 启动并发 76 请求（13.6 MB）**：
   - [contentStore.ts](file:///d:/Python_Project/knowledge-order/src/store/contentStore.ts#L11) 把全部 74 门课静态打包进了主入口，`App.tsx` 零 `React.lazy`，38 个图示文件也全部静态打入，导致 `dist/assets/index-*.js` 达 **19.3 MB**（首屏总下载 ~21.6 MB）。
   - 启动时 `loadContent()` 并发发 76 个 HTTP 请求重新拉取 13.6 MB JSON，后台每次保存课程还会重拉全部 76 个请求。
2. **`localStorage` 5 MB 爆仓静默丢数据**：
   - 主状态单键全量序列化（全站做完可达 2～3+ MB）叠加 **2,624 个永不清理的草稿键**，触碰 5 MB 配额后 [studyState.ts](file:///d:/Python_Project/knowledge-order/src/store/studyState.ts#L132-L134) 会**静默吞掉 `QuotaExceededError`**，用户刷新后丢失全部新增进度/笔记；另外 `resetProgress()` 会在清进度时悄悄删掉所有 `notes`。
3. **Pyodide 主线程假死与内存泄漏**：
   - 运行在主线程且忽略 `timeoutMs`，写出死循环直接卡死标签页；`runPython` 每次泄漏一个 `PyProxy`；`judgePython` 会把顶层 `print` 当作通过的测试用例，却漏判放在 `for`/`if` 里的 `assert`；78 题声明的 `allowedModules` 从未生效。
4. **后端与依赖细节**：
   - `GET /api/backups` 同步 `readFileSync` 读取 548 个备份文件（82.8 MB）只为拿文件大小；`deleteCourse` 每次生成两份重复备份；`atomicWrite` 固定 `.tmp` 名存在并发写竞争；`package.json` 装了整套 `antd` 却零组件引用（只用了 `reset.css`）。

---

## 六、分阶段改造计划

```mermaid
flowchart LR
  P1["Phase 1: P0 止血与安全修复\n修交互阻断 / 判分 / 坏数据 / 后端安全 / 混合执行"]
  P2["Phase 2: 前端布局与体验升级\n移动抽屉 / 暗色修复 / 74课图表 / 全站搜索 / 阅读增强"]
  P3["Phase 3: 性能与存储底座升级\n拆19MB包按需加载 / 进度持久化升级 / Worker沙箱 / 修复习算法"]
  P4["Phase 4: 知识体系梳理与闭环补全\n去重主干路线 / Hint阶梯 / 薄弱点专练 / 演练场 / 补齐内容盲区"]
  P1 --> P2 --> P3 --> P4
```

- **Phase 1（P0 止血与安全修复）**：
  - 后端 CORS 白名单 + `assertValidCourseId` 封堵 RCE/路径穿越 + 最小化子进程环境变量 + 备份改 `statSync` 并清理冗余；
  - 修复「再试一次」、复习/练习/错题页答完冻结展示解析、Practice 返回本章与切章重置、Hooks 顺序、Admin JSON 编辑回弹；
  - 修复 0 行 SQL 判分、填空 `//` 正则漏洞、接入 `hybridRunner`（或明确包运行策略）；
  - 批量修复 250 处 LaTeX 转义、16 处货币 `$`、103 篇缩进代码块、26 处错位 `demo.lang`、2 门中文前置 ID、3 门侧边栏丢失课程、`llm-a1` 等 4 门课 TS→JSON 同步，并把这些规则写进 `pnpm run audit` 防止回归。
- **Phase 2（前端布局重构与沉浸式体验）**：
  - 新增移动端抽屉导航 + 桌面端可折叠侧边栏，彻底修复侧边栏深色样式、高亮前缀碰撞与自动展开；
  - 定义 `--bg-soft`、统一明暗主题并修复深色模式图示不可读、消除首页与大屏 CSS 冲突、修复首页 12 学科筛选与大屏 9 卡落单/每秒重绘；
  - 改造 74 门课柱状图（按学科聚合+下钻或可滚动动态高度），将学习地图扩展至全部 12 学科并修复溢出与中文前置名；
  - 上线全站 `Ctrl+K` 搜索、小节级 URL 深链续学、代码块高亮/复制、宽表格横向滚动、阅读进度条、快捷键与键盘无障碍；移除未使用的 `antd`。
- **Phase 3（性能、存储与核心算法底座）**：
  - 后端新增 `GET /api/catalog` 轻目录接口，前端路由/图示/课程全部按需懒加载（首屏 JS 从 19.3 MB 降至 `< 1 MB`，启动从 76 请求降至 1 请求），建立 `Map` 索引；
  - 将学习状态/笔记/知识库持久化升级（本地后端 JSON 或 IndexedDB + 配额告警），拆分轻量进度备份，修复 `resetProgress` 误删笔记；
  - Pyodide 迁入 Web Worker 实现真超时熔断 + 修复 `PyProxy` 泄漏与判分 AST 边界；修复艾宾浩斯复习与每日目标 4 处统计 Bug。
- **Phase 4（知识体系重构与“一站式闭环”内容补齐）**：
  - 标注主修主线 vs 速通/专题课程关系，打通重复课程的衔接与跳过建议；
  - 上线渐进提示（Hint Ladder）、薄弱知识点诊断与一键专项练、可随时呼出的自由代码演练场、每课速查卡（Cheat Sheet）；
  - 按优先级分批补齐内容盲区与实操短板（统计/因果/财报/ML 的动手编程题、长文拆小节、算法进阶与 Git/Linux/网络/数据库/Docker 地基课等）。

---

## 七、动工前需要你拍板的 4 个问题

为了不自作主张改偏方向，请你确认一下你的偏好，我确认后立刻按方案推进：

1. **推进节奏**：是否同意按 **Phase 1 → Phase 2 → Phase 3 → Phase 4** 逐阶段执行并每阶段做完整回归验证？还是想先优先只做其中某几个阶段？
2. **`torch` / `sklearn` / `scipy` 的运行方案**：项目根目录已经有 `.venv-pytorch` 和 Express 后端，你希望**启用并加固本地后端混合执行（`hybridRunner`，基础课走浏览器 Pyodide，深度学习/机器学习库自动路由到本机 Python 虚拟环境）**，还是希望坚持**纯浏览器离线运行**（把重型库题改写或降级为纯 NumPy / 静态演示）？
3. **学习记录持久化方式**：为了彻底解决 `localStorage` 5 MB 上限和换浏览器丢记录的问题，你是否希望把学习进度、笔记和知识库**自动同步保存到本机 `content-data/` 目录（通过 Express API，可直接 Git 管理）**，同时保留 `localStorage` 作为无后端时的离线兜底？
4. **内容建设方向（Phase 4）**：你接下来最想先拿这个网站主攻哪 1～2 个学科？对于重叠的课程（如 4 套 Python、多套 LLM/Agent），你更倾向于**保留全部课程并清晰标注「主线 / 速通 / 专题」**，还是直接**合并精简**？