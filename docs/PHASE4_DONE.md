# Phase 4 子阶段 ① 完成报告（课程元数据体系、三大主线、提示阶梯、薄弱点强化练、自由演练场、深度速查卡）

- 完成日期：2026-12-20
- 范围：Phase 4 子阶段 ①（基础设施）的 7 个批次 B1–B7：
  1. **B1** 课程元数据契约（`role` / `equivalentTo` / `universityRef`）+ 74 门课全覆盖 + 目录透传 + 课程页展示；
  2. **B2** Python / 数据分析 / AI 三条主线（首页 + 学习地图）；
  3. **B3** 三级提示阶梯 Hint Ladder（显式 hints + 存量题确定性兜底）与「查看答案」锁定 Bug 修复；
  4. **B4** 薄弱知识点诊断（`/weak-points`）+ 一键强化练队列（`/weak-practice`）；
  5. **B5** 自由演练场抽屉（Python Hybrid + SQL，懒加载 + 条件挂载 + Alt+P）；
  6. **B6** 6 张深度速查卡（`/cheatsheets`、`/cheatsheets/:slug`，懒加载 Markdown + 公式 + 打印样式）；
  7. **B7** 补全 `phase4-guards.mjs`、`scripts/e2e-phase4.mjs`、`package.json`（`test:phase4`）、本报告。
- 明确未做（按计划留给后续子阶段）：
  - **子阶段 ②**：`ml-classical-algorithms` 由 5 章 / 15 节 / 37 题重写为 8 章 / 26 节 / 107 题（六段式讲义、每节 ≥ 3,000 字、每题显式 3 级 `hints`、每章 1 个 Lab；每次只写 1 章共 8 批）；未写任何讲义正文，未改任何章节文件。
  - **子阶段 ③**：4 门新地基课（Git、Linux/Shell、计算机网络与 API、Docker 与 AI 部署）。
  - 非主攻学科（量化、财报、数据工程等）只做元数据标注，不扩写内容；74 门课全部保留。
- **子阶段 ② 进展**（2026-12-26 起，按「每次 1 章」共 8 批推进）：第 1 章已重写并提交，进度、改动与每批验证见文末「七、子阶段 ② 写作批次记录」。
- 数据兼容：
  - `knowledge-order:state:v2` 既有结构**未改动**（`version` 仍为 2，无新增字段）；薄弱点完全由既有 `mastery` 推导。
  - 内容 JSON 仅有两类改动：① B1 元数据补丁只写 `role` / `equivalentTo` / `universityRef` 三个顶层键（`apply-course-meta.mjs --check` 无漂移）；② 两批内容数据修复（`97f659c`、`991b8b8`）修复基础课 JSON 的结构漂移，未改题目语义。`llm-a1` 保持 16 章 / 44 节 / 313 题（`content-audit` 实测）。
  - 未修改 `server/pythonRunner.mjs` 子进程环境变量白名单；未修改 `server/search.mjs` 与搜索文档类型。
- 相关提交：
  - `0a8e239` feat(content): add course role, equivalent and university metadata to all 74 courses（B1）
  - `c1a421a` feat(tracks): add Python, data analysis and AI main learning tracks（B2）
  - `97f659c` fix(content): normalize flat fill blanks to 2D arrays in causal-inference and stats-foundations（数据修复）
  - `ba0857a` feat(hints): add progressive hint ladder with deterministic fallback and unlock answer peek（B3）
  - `991b8b8` fix(content): repair schema drift in foundation course JSON files（数据修复）
  - `67294bd` feat(review): diagnose weak knowledge points and add reinforcement practice queue（B4）
  - `3367406` feat(playground): add lazy global playground drawer for Python hybrid and SQL（B5）
  - `dda4a8c` feat(cheatsheets): add six in-depth cheat sheets with lazy markdown rendering（B6）
  - `test(phase4): add Phase 4 guards and end-to-end regression suite`（B7，本批次提交）
  - `docs: add Phase 4 completion report`（本文件）

## 一、改动清单

### B1 课程元数据契约与 74 门课全覆盖（`0a8e239`）

- `src/types.ts`：新增 `CourseRole = 'core' | 'track' | 'quick'`、`CourseEquivalent { courseId; reason? }`、`UniversityRef { university; course; textbook?; url? }`、`ExerciseHints = [string, string, string]`；`Course` 增加可选 `role? / equivalentTo? / universityRef?`，`ExerciseBase` 增加可选 `hints?`（全部可选，不破坏既有结构）。
- 新增 `src/data/courseMeta.ts`（单一事实源，74 门）：
  - 角色分布：**core 26 / track 36 / quick 12**；
  - `equivalentTo`：**14 门课共 16 条**等价跳过关系（`python` → `python-foundations-data`、`ml-python-data` → `python-foundations-data`、`ml-llm-applications` → `llm-b1/llm-b2/llm-b3`、`deep-learning`（ai）→ `ml-deep-learning`、10 门 `quant-*` → `quant-xquant`；`excel` 为纯工具速通课无等价课）；
  - `universityRef`：**74 门全部填写**（`university` + `course` 必填），其中 47 门附 `textbook`；未编造任何 `url`（0 条）；
  - 导出 `COURSE_ROLE_META`（主线 🧭 / 专题 🧩 / 速通 ⚡）、`getCourseRole`（缺省 `track`）、`applyCourseMeta`。
- 新增 `scripts/apply-course-meta.mjs`：esbuild 打包 `courseMeta.ts`，逐份补丁 `content-data/courses/*.json` 的 3 个顶层键（不触碰 `chapters`、`updatedAt` 等任何其它键；文本无变化不写盘）；`--check` 漂移即退出码 1。实测 `✓ 74 份课程 JSON 的元数据与 COURSE_META 一致`。
- `src/content/index.ts`：`COURSES = RAW_COURSES.map(applyCourseMeta)`（57 门 TS 构建课与 17 门 JSON 导入课一次性覆盖，`courses.ts` 与章节文件零改动）；`validateContent()` 增加 `role` 合法性、`equivalentTo`（目标存在、≠ 自身、无重复）、`universityRef`（必填非空、`url` 以 `https://` 开头）、`hints`（长度 3、非空、≤ 2000 字符）校验。
- `scripts/sync-content.mjs`：写回课程 JSON 时保留 `role` / `equivalentTo` / `universityRef`（子阶段 ② 同步 `hints` 不会丢元数据）。
- `scripts/phase1-content-checks.mjs`：`courseFields` 增加 3 个字段；新增 **B12 课程元数据**、**B13 三级提示**（存在则必须合法）；B7 的 `$` 扫描扩展到 `e.hints`；导出 `findCurrencyDollarIssues` 供速查卡守卫复用。
- `server/catalog.mjs`：`CATALOG_VERSION` 升为 **2**，`toCatalogCourse` 透传 `role` / `equivalentTo` / `universityRef`（`/api/catalog` 与 `builtin/catalog.json` 同一实现）；`src/store/contentStore.ts` 的 `CatalogCourse` 镜像三个可选字段。
- `src/pages/CoursePage.tsx` + 新增 `src/pages/course-meta.css`：hero 徽章行新增 `.course-role-badge.is-<role>`、`.course-uni-badge`（🎓 对标：…）；等价跳过面板 `.course-equivalent`（按 `useStudyState()` 实时进度：≥ 60% 显示「你已完成《目标课》xx%，可跳过本课或只做薄弱练习」+ `reason` + 跳转链接；否则显示当前进度 + `reason` + 链接）。
- 新增 `scripts/phase4-guards.mjs`（B1 初版）并接入 `package.json`：`audit` 追加 `node scripts/phase4-guards.mjs`；新增 `"meta:apply": "node scripts/apply-course-meta.mjs"`。

### B2 三大主线（`c1a421a`）

- 新增 `src/data/tracks.ts`：`MAIN_TRACKS`（3 条、26 站）与 `tracksForDomain`（`python-track → python`，`data → data`，`ai / ml → ai`，其余 `[]`）、`findTrack`：
  - **Python 主线**（4 站）：python-foundations-data → python-engineering-practices → python-llm-applications → python-agent-development；
  - **数据分析主线**（8 站）：python → pandas → sql → stats-foundations → viz → methodology → causal-inference → biz-analysis；
  - **AI 主线**（14 站）：ml-math、ml-python-data、ml-foundations → ml-classical-algorithms → ml-deep-learning、deep-learning（`note`：「已学完 ml-deep-learning 可跳至第 6–7 章」）→ ml-transformer-llm、llm-a1、llm-a2、llm-a3 → llm-b4 → llm-b1、llm-b2、llm-b3。
- 新增 `src/components/TrackRail.tsx` + `src/styles/tracks.css`：头部（图标、标题、`goal`、「已完成 x / y 站」+ 进度条）与 `ol.track-steps` 站点列表（序号、`CourseIcon`、课程标题、角色徽章 `.track-role-badge.is-<role>`、迷你进度条、`is-done`（该课全部题掌握率 ≥ 60%）/ `is-active` 状态、`note`）；只渲染课程标题，不输出原始课程 id；`dark`（首页）与 `light`（学习地图）两种变体；`--db-*` 自定义属性仅写在 `.dark-dashboard` 作用域内。
- `src/pages/HomePage.tsx` + `home-dashboard.css`：`.dash-kpi-grid` 之后新增 `<section className="dash-tracks">`（三列 `.dash-tracks-grid` → 3 个 `<TrackRail variant="dark" />`）；课程卡片新增独立类名 `.dash-role-badge`（不复用 `.dash-tag`）；不新增任何被钉死的 `.dash-tab-btn` / `.dash-tab-count` / `.dash-course-card` / `.dash-kpi-card`。
- `src/pages/LearningMapPage.tsx` + `learning-map.css`：`tracksForDomain(domainId)` 非空时（`python-track` / `data` / `ai` / `ml`）在时间线前渲染 `<section className="map-tracks">` + `<TrackRail variant="light" />`；不改动站点生成、`MAP_META`、12 个 `.map-domain-tab` 与 `.map-timeline`。实测 `/learning-map/ai` 仍为 10 个 `.map-station`、`/learning-map/quant` 仍为 12 个且无 `.map-tracks`。

### B3 三级提示阶梯与「查看答案」修复（`ba0857a`）

- 新增 `src/utils/hints.ts`（纯函数，无 store / judge / React 依赖，可被守卫直接打包）：
  - `answerText(ex)` 自 `ExerciseRunner.tsx` 迁出并保持逐字一致（`ExerciseRunner` 继续再导出）；
  - `getRelatedLessonId(ex)` 兼容 43 道旧蛇形键 `related_lesson_id`；
  - `isValidHints`：显式 `hints` 必须是长度 3 的非空字符串数组，逐字采用（`source: 'authored'`）；
  - `buildFallbackHints(ex, ctx)`：存量题按 7 种题型给确定性兜底 —— L1 思路（有 `lessonTitle` 时前缀「先回想知识点「…」：」）、L2 关键步骤（题型步骤 + `explanation` 线索约 90 字，先经 `stripSpoilerPrefixes` 剥离句首「正确答案是… / 本题选… / 正确/错误，/ 答案：」等答案剧透词，再去除 Markdown 标记）、L3 参考答案（固定核对引导语）；`resolveHints` 返回 `{ levels, answer, source }`。
- 新增 `src/components/HintLadder.tsx` + `HintLadder.css`：`section.hint-ladder[role=region][aria-label="渐进提示"][data-hint-source]`；L1 → L2 → L3 严格顺序解锁（未解锁按钮 `disabled`），已展开层级可折叠 / 再展开；容器内部使用 `Markdown` 渲染 L1 / L2；L3 仅在展开后才渲染 `<pre className="console value">{answer}</pre>`（初始 DOM 不含答案）；兜底来源显示「自动生成」徽标；随 `exercise.id` 重置。
- `src/components/ExerciseRunner.tsx`：在 `.ex-question` 与 `<AnswerArea>` 之间接入 `<HintLadder exercise={exercise} />`；修复「查看答案」永久锁定 Bug：`{showAnswer && !result?.correct && (`、`disabled={Boolean(result?.correct)}`（未作答可看、答错后仍可看且可「↺ 再试一次」、答对后禁用）；保留「👀 查看答案 / 隐藏答案」文案、`.answer-peek` 结构、`allowedModules: exercise.allowedModules` 字面量。

### 数据修复（`97f659c`、`991b8b8`）

B1 把 17 门基础课的 JSON 提升为运行时唯一事实源后，`content-audit` 暴露出的存量结构漂移被逐项修复（仅修字段结构与类型，不改题目语义与数量）：

- `97f659c`：**32 道填空题**（causal-inference 26、stats-foundations 6）的 `blanks` 被写成扁平字符串数组，`judgeFill` 与 `answerText`（查看答案 / L3 提示）会在运行时抛 `TypeError`；恢复为 `string[][]`（每空一个候选数组），并在 `phase1-content-checks` B10 增加二维结构校验。
- `991b8b8`：
  - 单选 / 多选选项使用 `label` 而非 `text`（9 门课，**2,517 个选项**）→ 统一为 `text`；
  - 判断题答案存成 `正确 / 错误 / true / false` 字符串而非布尔（**80 道题**）→ 统一为 boolean；
  - 开放题评分细则用 `points / description` 而非 `point / score`（**48 条**）→ 统一；
  - 代码题缺少 `starterCode` / `expectedOutput`（**28 道题**）→ 补全；
  - 小节 `tips` 含非法 `kind` 或 `kind / text` 互换（**261 条**）→ 修复；
  - `ml-llm-applications` / `ml-transformer-llm` 缺 `subtitle` 与 `targetAudience` → 补全；
  - `phase1-content-checks` 新增 **B14 结构字段检查**，`validateContent()` 增加选项 `text` 校验。

### B4 薄弱知识点诊断 + 一键强化练（`67294bd`）

- `server/catalog.mjs`：新增 `toCatalogExercise`，题目投影扩展为 `{ id, type, difficulty, relatedLessonId, tags }` —— `relatedLessonId` 归一化旧蛇形键（目录实测 5,806 / 5,814 题有值）；`tags` 复用 `isUsefulTag` 过滤噪声（单字符、纯数字、`xxx-c12` 式 id、`开放题` 等通用词）并**每题最多保留 3 个**（目录实测 5,706 题带有效 tag）。
- 新增 `src/utils/tagFilter.ts`：`isUsefulTag` / `filterUsefulTags`（守卫断言与 `server/catalog.mjs` 口径一致）。
- `src/store/contentStore.ts`：`CatalogExercise` 镜像 `relatedLessonId?` / `tags?`。
- 新增 `src/store/weakPoints.ts`（纯函数，仅依赖目录元数据 + `mastery`）：
  - `computeWeakPoints`：只统计 `attemptCount > 0` 的题；有 `relatedLessonId` 的按 `lesson:{id}` 归组，无 lesson id 的按首个有效 tag `tag:{tag}` 归组（兜底覆盖 `llm-a1-c2-e1..e8`）；`score = wrong * 2 + unresolved * 3 + (1 - accuracy) * 4 - mastered`，仅保留 `score > 0`，按 `score` 降序、`lastAttemptAt` 降序、`key` 升序，默认取前 12；
  - `buildReinforcementQueue`：分层候选 ① 单元内已作答错题（未解决优先）→ ② 同单元其余未掌握题（已作答次之、未作答复次）→ ③ 与单元内有效 tag 相交的题（tag 全局出现 2–30 题才参与）；排除 `isMasteredRecord`（`consecutiveCorrect >= 2`）；去重；同优先级按 `difficulty` 升序、`id` 升序；默认上限 10、硬上限 20；
  - `computeWrongTags` / `aggregateWeakPoint` / `lessonIdOf` / `usefulTagsOf` / `isMasteredMastery`。
- 新增 `src/pages/WeakPointsPage.tsx`（`/weak-points`，懒加载）：**只读目录 + `mastery`，不加载任何课程 JSON**；顶部统计条（薄弱知识点数 / 累计错题 / 待攻克未解决数）、学科 / 课程筛选、`.weak-row[data-weak-key]`（小节标题、课程 / 章节、作答 / 答错 / 正确率条、`score` 徽标、「温习小节 →」、「一键强化练（n）」→ `/weak-practice?lesson=…` / `?tag=…`）、次级「常错标签」chips；空状态「先做几道题，系统会自动找出你的薄弱知识点」。
- 新增 `src/pages/WeakPracticePage.tsx`（`/weak-practice`，懒加载）：读取 `?lesson=` / `?tag=`（可选 `?course=`）重建目标薄弱单元与队列；按目录解析队列题目所属课程并 `ensureCoursesLoaded` 懒加载；首次判题后冻结队列快照（避免 `recordAttempt` 改变队列导致题目跳动）；每题 `ExerciseRunner key={currentId}`，`onJudged` → `recordAttempt`；进度「第 i / n 题」；完成页显示本轮正确率与「回到薄弱点 / 再来一轮」；无有效参数或队列为空 → 空状态。
- `src/components/ExerciseRunner.tsx`：答错时反馈区（`.feedback-related-lesson`）显示「🎯 强化这个知识点」→ `/weak-practice?lesson={relatedLessonId}`（答对不显示），并保留「温习小节 →」。
- 接线：`src/App.tsx` 新增两条懒加载路由；`src/components/AppLayout.tsx`「复盘与计划」分组新增「🎯 薄弱点诊断」入口；`HomePage` 提醒条增加 `/weak-points` 链接；新增 `src/pages/weak-points.css`（浅色页面，无 `--db-*`）。

### B5 自由演练场抽屉（`3367406`）

- 新增 `src/components/PlaygroundDrawer.tsx` + `playground.css`：
  - 模态范式照搬 `SearchPalette`：`.playground-overlay` 点击遮罩关闭、`.playground-drawer` 右侧抽屉（桌面 `min(760px, 100vw)`，≤ 820px 全宽）、`role="dialog"` / `aria-modal="true"` / `aria-label="自由演练场"`、Esc 关闭、滚动锁与焦点管理；**只在打开时挂载**；
  - 头部：标题「🧪 自由演练场」、模式页签 `.playground-tab[data-playground-tab="python"|"sql"]`、关闭按钮；
  - Python 模式：预设示例、`CodeEditor lang="python"`、草稿键 `knowledge-order:playground:python`（`getDraftRaw` / `setDraftRaw`）、运行 `runPythonSmart(code, { namespace: 'playground', timeoutMs: 30_000 })` → `toRunResult` → `<OutputView>`，显示运行器徽标（`backend` →「🖥️ 本地 .venv-pytorch 后端」，否则「🌐 Pyodide 浏览器内」）与 Pyodide 加载阶段，`running` 防重入、卸载后丢弃结果；
  - SQL 模式：数据集选择 `.playground-dataset`（`SQL_DATASETS` 的 `retail` / `biz`）、表结构折叠面板、`CodeEditor lang="sql"`、草稿键 `knowledge-order:playground:sql`、运行 `runSql(ds.id, ds.initSql, code)` → `OutputView`（内部 `DataTable`）；多语句时提示「共执行 n 条」；
  - `PLAYGROUND_DRAFT_KEYS` 三个键（python / sql / dataset）。
- `src/components/AppLayout.tsx`：`const PlaygroundDrawer = lazy(() => import('./PlaygroundDrawer')…)`；`playgroundOpen` 状态；全局 keydown 追加 `if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyP') { e.preventDefault(); setPlaygroundOpen((v) => !v); }`；`.topbar-right` 在 `.topbar-search-btn` 之前新增 `.topbar-playground-btn`（`aria-label="打开自由演练场"`、🧪「演练场」、`<kbd>Alt P</kbd>`）；`{playgroundOpen && (<Suspense fallback={null}><PlaygroundDrawer open onClose={…} /></Suspense>)}`；**顶层静态导入不含** `PlaygroundDrawer` / `CodeEditor` / `sqlRunner` / `hybridRunner` / `SQL_DATASETS` / `Markdown` / `playground.css`。
- `src/styles/global.css`：`.topbar-playground-btn` 对齐 `.topbar-search-btn`（含 `.topbar.topbar-dark` 变体）；≤ 820px 隐藏 `kbd` 与文字标签只留图标。

### B6 深度速查卡（`dda4a8c`）

- 新增 `src/cheatsheets/meta.ts`：`CheatCategory = 'python' | 'data' | 'stats' | 'dl' | 'llm'`、`CHEAT_SHEETS`（6 张，按约定顺序）、`CHEAT_CATEGORY_META`（Python / 数据 / 统计与因果 / 深度学习 / 大模型）、`CHEAT_CATEGORY_ORDER`、`findCheatSheet`；纯数据，不导入 `?raw` 或 React。
- 新增 `src/cheatsheets/loaders.ts`：`CHEAT_SHEET_LOADERS` 每张卡一条显式动态 `import('./sheets/<slug>.md?raw')` + `loadCheatSheetBody(slug)`；无静态导入，每张卡各自成为独立懒加载 chunk。
- 新增 6 份 Markdown 速查卡（`src/cheatsheets/sheets/*.md`，保留原始反斜杠公式与反引号，无控制字符、无未转义货币 `$`）：

| slug | 字数 | `$$` 公式块 | 常见坑 | 自检清单 | 构建后 chunk |
| --- | ---: | ---: | ---: | ---: | --- |
| `python-advanced` | 13,514 | 6 | 10 | 8 | 21,110 B |
| `numpy-pandas` | 12,322 | 5 | 10 | 8 | 18,687 B |
| `sql-execution-plan` | 12,501 | 4 | 12 | 10 | 19,864 B |
| `probability-causal` | 13,006 | 11 | 12 | 10 | 21,488 B |
| `pytorch-autograd` | 15,192 | 9 | 13 | 8 | 21,408 B |
| `transformer-llm` | 17,709 | 16 | 12 | 10 | 25,909 B |

- 新增 `src/pages/CheatSheetsPage.tsx`（`/cheatsheets`，懒加载）：标题区、「全部 + 5 类」`.cheat-filter-tab` 分类筛选（含计数）、`.cheat-search` 搜索（标题 / 副标题 / 标签 / 章节名）、`.cheat-grid` 6 张 `.cheat-card[data-cheat-slug][data-category]`（图标、分类、约 N 分钟、标题、副标题、标签、章节概览、「打开速查卡 →」）、`.cheat-empty` 空状态；不导入 `Markdown`。
- 新增 `src/pages/CheatSheetPage.tsx`（`/cheatsheets/:slug`，懒加载）：`findCheatSheet` 无效 slug 渲染 `.cheat-missing`（「未找到该速查卡」+ 返回列表）；有效 slug 渲染返回栏（「← 全部速查卡」+「🖨️ 打印」`window.print()`）、头部（图标、标题、副标题、分类、预计时间、标签）、`useEffect` 带取消标记调用 `loadCheatSheetBody`、加载 / 失败提示、正文 `<article className="cheat-body panel"><Markdown text={body} /></article>`（公式、表格、代码块由 `Markdown` 渲染，`vendor-katex` / `vendor-hljs` 随该页按需加载）。
- 新增 `src/pages/cheatsheets.css`：卡片网格、正文排版（隐藏正文内重复 H1、公式与表格横向滚动）、≤ 820px 单列折叠、`@media print`（隐藏侧栏 / 顶栏 / 按钮，只留正文与头部，`break-inside: avoid`）；不定义 `--db-*`。
- 接线：`src/App.tsx` 两条懒加载路由；`src/components/AppLayout.tsx`「学习」分组在「知识库」之后新增 `📇 速查卡`（`to="/cheatsheets"`）；搜索集成（第 5 类文档、`/api/search`）v1 未做（`phase2-guards` 的 4 类搜索文档与前后端同构保持不变）。

### B7 守卫、端到端与文档

- `scripts/phase4-guards.mjs`（最终 **86 项**，全部通过）：B1 元数据（`COURSE_META` 覆盖 74 份 JSON、role / equivalentTo / universityRef 合法、`apply-course-meta --check` 无漂移、`applyCourseMeta` / `getCourseRole`、目录透传、`CatalogCourse` 镜像、`llm-a1` 16 / 44 / 313）；B2 主线（3 条、26 站、去重、`role === 'core'`、`tracksForDomain`、首页 `.dash-tracks` / `<TrackRail` / `.dash-role-badge`、学习地图 `.map-tracks`、`tracks.css`）；B3 提示（7 种题型 fixture 的 `resolveHints` 三级非空与确定性、显式 hints 逐字采用、非法回退、蛇形键归一化、`lessonTitle` 前缀、`answerText` 一致、L2 去剧透、`HintLadder` 顺序解锁与「L3 才渲染答案」、`ExerciseRunner` 集成与查看答案修复、`disabled={Boolean(result?.correct)}` 且不含 `disabled={Boolean(result)}`）；B4 薄弱点（聚合 / 评分 / 排序 / 蛇形键 / tag 兜底 / `isUsefulTag` 噪声拒绝 / 队列三层顺序与上限、`toCatalogExercise` 透传与 ≤ 3 个有效 tag、`isUsefulTag` 两处口径一致、两个页面与路由 / 侧栏 / 反馈链接 / 首页链接接线、`weak-points.css`）；B5/B7 静态接线（`App.tsx` lazy ≥ 18 且含 `/weak-points`、`/weak-practice`、`/cheatsheets`、`/cheatsheets/:slug`，无静态页面导入；`AppLayout.tsx` 顶层静态导入不含 7 项重依赖、懒加载 + 条件挂载 + `KeyP` + `altKey` + `.topbar-playground-btn`、钉死字面量 `<SearchPalette` / `<StudyReminder` / `effectiveStreak(`；`PlaygroundDrawer.tsx` 契约与对话框语义；`playground.css` 无 `--db-*` 且含 820px 与 `prefers-reduced-motion`；`package.json` 的 `audit` / `meta:apply` / `test:phase4`）；B6 速查卡（6 张 meta ↔ 6 份 md、字数 / 公式块 / 表格 / 代码围栏 / 常见坑 / 自检清单 / 延伸阅读 / 行内公式 / 控制字符 / `findCurrencyDollarIssues`、`meta.ts` 无 `?raw`、`loaders.ts` 6 条动态导入、两个页面与路由 / 侧栏接线、`cheatsheets.css`）。
- 新增 `scripts/e2e-phase4.mjs`（Playwright + 本机 Chrome；**38 项**，全部通过；沿用 `e2e-phase3.mjs` 的 `[baseUrl]` 双模式，默认 `http://127.0.0.1:5175`，自起 `vite preview` **4182**，不启后端）：
  - **A. 生产预览**（18 项）：首屏 JS < 1,000,000 字节（实测 284,367 字节 / 10 个脚本，入口 + `vendor-react` + 少量首屏 chunk，无 echarts / codemirror / katex / hljs / sqljs）；首屏内容请求只有 `/builtin/catalog.json` 1 次；首页 3 条 `TrackRail` / 26 站；点击第一站 → `/course/python-foundations-data` 并渲染角色 / 对标徽章；`/cheatsheets` 6 张 `.cheat-card` 且列表页不加载 `vendor-katex` / `vendor-hljs` / `Markdown` chunk；打开第一张 → `.cheat-body .katex` = 43、`pre` = 8，此时才加载 `vendor-katex`（与 `Markdown` / `vendor-hljs`）；`/cheatsheets/not-exist` 显示「未找到该速查卡」；回首页未打开演练场不加载 `vendor-codemirror` / `vendor-sqljs`；`Alt+P` 打开 `.playground-drawer[role="dialog"][aria-modal="true"]`，此时才加载 `vendor-codemirror` 且尚未加载 `vendor-sqljs`；`Esc` 关闭；重新打开 → SQL 页签输入 `SELECT 1 AS a` → 运行 → 表格显示 `1`，此时才加载 `vendor-sqljs`；Python 页签运行 `print(1+1)` → 输出 `2`（预览内 Pyodide 冷启动）。
  - **B. 离线开发服务器**（19 项 + 全局「页面无未捕获异常」1 项）：`/course/python` 显示「🧭 主线」、`.course-uni-badge`、`.course-equivalent`（含 `/course/python-foundations-data` 链接）；`/learning-map/ai` 有 1 个 `.map-tracks` + 1 条 `TrackRail` 且 `.map-station` 保持 10 个，`/learning-map/quant` 无 `.map-tracks` 且保持 12 个；`/practice/python/python-1?exercise=py-1-e1`：`.hint-ladder` 存在、L2 / L3 初始禁用、点 L1 → `.hint-level.is-l1` 出现且 L2 解锁 L3 仍禁用、点 L2 → `.hint-level.is-l2` 出现且 L3 解锁、点 L3 → `.hint-level.is-l3 pre` 显示 `B. [1, 2, 3, 4]`；选 A（错）→ `.feedback.no` +「🎯 强化这个知识点」`href=/weak-practice?lesson=py-l-1-1`、「查看答案」仍可用 → 点击出现 `.answer-peek` →「↺ 再试一次」后反馈 / 答案区复位、选项可重新作答、「查看答案」恢复可用；注入 `knowledge-order:state:v2`（`py-1-e1` 错 1 次未解决）→ `/weak-points` 出现 `.weak-row[data-weak-key="lesson:py-l-1-1"]` 且诊断页 0 次课程 JSON 请求 → 点「一键强化练」→ `/weak-practice?lesson=py-l-1-1` → 按需加载 `builtin/courses/python.json`（及同单元 tag 相关题涉及课程的 JSON：`excel`、`python-engineering-practices`）→ `.ex-runner` 渲染且首题为原错题 `py-1-e1`；侧栏存在 `a[href="/cheatsheets"]` 与 `a[href="/weak-points"]`；375px 下 `/`、`/weak-points`、`/cheatsheets`、`/learning-map/ai` 无横向溢出（`scrollWidth = 375`），演练场抽屉宽度 = 375，速查卡详情无溢出且 43 个 `.katex` 无 `.katex-error`；全程无 `pageerror`。
- `package.json`：`"test:phase4": "node scripts/e2e-phase4.mjs"`。

## 二、关键指标

### 首屏 JS 与懒加载分包

| 项目 | Phase 3 末 | Phase 4 子阶段 ① 末 |
| --- | ---: | ---: |
| 首屏 JS（`pnpm budget`：`index.html` 入口 + `modulepreload`） | 248,650 B | **251,337 B**（`vendor-react` 166,385 + `index` 84,952，+2,687 B） |
| 首屏 JS 预算 | 1,000,000 B | 1,000,000 B（余量 748,663 B） |
| 预览实测首屏脚本（e2e 累加全部首屏 script 响应） | — | 284,367 B / 10 个脚本 |
| 首页 `TrackRail` 数据（`tracks` chunk） | — | 6,902 B + CSS 4,290 B |
| `courseMeta` chunk | — | 394 B |
| `PlaygroundDrawer`（懒加载，仅打开时加载） | — | 11,734 B + CSS 4,398 B（另加载 `vendor-codemirror` 488,559 B） |
| `WeakPointsPage` / `WeakPracticePage`（懒加载） | — | 8,218 B / 9,578 B + CSS 5,963 B |
| `CheatSheetsPage` / `CheatSheetPage`（懒加载） | — | 3,080 B / 3,195 B + 共享 `cheatsheets` 3,975 B + CSS 6,422 B |
| 速查卡正文（每张独立 chunk，`?raw`） | — | 18,687 – 25,909 B |
| `Markdown` chunk / CSS、`vendor-katex`、`vendor-hljs` | 97,125 B / 166,635 B / 261,602 B / 75,085 B | 不变（仅进入章节或速查卡详情时加载） |

### 网络请求与按需加载行为（e2e-phase4 实测）

| 场景 | 结果 |
| --- | --- |
| 生产预览首屏 | 1 次内容 JSON（`/builtin/catalog.json`）；无课程 JSON；脚本仅入口 + `vendor-react` + 少量首屏 chunk（PyodideStatus / pyodideRunner / usePyodideStage / pyodideWorkerClient / exerciseMeta / HomePage / courseMeta / tracks） |
| `/cheatsheets` 列表页 | 不加载 `vendor-katex` / `vendor-hljs` / `Markdown` chunk |
| 打开速查卡详情 | 新增 `CheatSheetPage` + `Markdown`（JS + CSS）+ `vendor-hljs` + `vendor-katex`（JS + CSS）+ 该卡正文 chunk |
| 首页未打开演练场 | 不加载 `vendor-codemirror` / `vendor-sqljs` |
| `Alt+P` 打开演练场 | 新增 `PlaygroundDrawer` chunk + `vendor-codemirror`；**尚未**加载 `vendor-sqljs` |
| 切到 SQL 页签并运行 | 才加载 `vendor-sqljs` |
| `/weak-points` 诊断 | 0 次课程 JSON 请求（只读目录 + `mastery`） |
| `/weak-practice?lesson=py-l-1-1` | 按需加载队列涉及课程的 `builtin/courses/<id>.json`（`python` + 同单元 tag 相关候选题所在课程） |

`/api/catalog` 与 `builtin/catalog.json` 体积：Phase 3 的 636,210 B（version 1，题目仅 `{id,type,difficulty}`）→ **1,041,576 B**（version 2：+ 课程元数据 `role/equivalentTo/universityRef`、题目 `relatedLessonId`（5,806 题）与 ≤ 3 个过滤后有效 `tags`（5,706 题））；仍为 1 次请求，距离「70 万课程卡死」的旧状态（76 请求 / 21 MB 全量内容）相差两个数量级。

## 三、守卫与端到端测试设计

见上文 B7 节。补充说明：
- `phase4-guards.mjs` 沿用 phase2 / phase3 守卫范式：esbuild 把纯模块（`courseMeta.ts`、`tracks.ts`、`hints.ts`、`tagFilter.ts`、`weakPoints.ts`、`cheatsheets/meta.ts`）打进临时 ESM 后直接断言；不打包 `src/content/index.ts`（B5 / B12 / B13 / B14 由 `content-audit` 负责）；不解析 21 MB 全量 JSON（只读 `content-data/courses` 文件名与 `llm-a1.json`）。
- `e2e-phase4.mjs` 的 B 阶段开始前断言 3001 端口无后端（离线语义）；A 阶段自起 `vite preview` 4182 并在 `finally` 中停止，全程不依赖后端。

## 四、最终验证命令与输出

以下命令在最终提交状态重新执行并通过：

```text
$ pnpm typecheck
$ tsc -b --noEmit
（通过，无输出）

$ pnpm build
✓ 850 modules transformed.
✓ built in 9.32s
（无 chunk 体积告警；最大 chunk vendor-echarts 1,145.86 kB < chunkSizeWarningLimit 1500）

$ pnpm run audit
合计：74 门课程 · 404 章 · 1298 个知识点 · 5814 道习题
题型合计：单选 1480 · 判断 1011 · 多选 816 · 填空 802 · 编程 985 · 简答 560 · SQL 160
✓ 内容校验通过（id 唯一、必填字段齐全）
✓ 题目体检通过（解析齐全、答案合法）
✓ B5 双数据源一致：74 门课程 / 74 份 JSON / 404 章，章节 courseId 全部匹配
✓ B12 课程元数据检查通过（74 门课程 role 合法，16 条等价跳过，74 门对标高校课程）
✓ B13 三级提示检查通过（0 道题含显式 hints，其余走前端确定性兜底）
✓ B14 结构字段检查通过（74 门课程选项/评分/代码题/tips 字段与类型一致）
✓ B10 填空正则检查通过（19 个合法 /pattern/flags，1 个 // 字面量）
✓ B6 SQL 参考查询检查通过（160/160 可执行，其中 7 道 allowEmpty 空结果）
Phase 1 守卫：31 通过，0 失败
Phase 2 守卫：64 通过，0 失败
Phase 3 守卫：90 通过，0 失败
Phase 4 守卫：86 通过，0 失败

$ node scripts/apply-course-meta.mjs --check
✓ 74 份课程 JSON 的元数据与 COURSE_META 一致

$ pnpm budget
首屏 JS（index.html 入口 + modulepreload）：
  assets/vendor-react-DGXGCW5q.js                          166385 字节  (162.5 KiB)
  assets/index-Bwm1U6xf.js                                  84952 字节  (83.0 KiB)
  合计                                                     251337 字节  (245.4 KiB)
预算上限：1000000 字节
✓ 首屏 JS 在预算内：251337 < 1000000

$ pnpm test:phase4        # 默认 base=5175（无后端）；脚本自起 vite preview(4182)
Phase 4 端到端：38/38 通过

$ node scripts/test-api.mjs             # 临时 USER_DATA_DIR=.tmp-user-p4reg 启动 node server/index.mjs(3001)，跑完清理
结果：11/11 通过

$ node scripts/security-guards.mjs      # 同一临时后端
安全守卫：28 通过，0 失败

$ node scripts/test-user-api.mjs        # 同一临时后端
结果：26/26 通过

$ node scripts/e2e-platform.mjs         # dev 5175 + 后端 3001
结果：17/17 通过

$ node scripts/e2e-nav-group.mjs        # dev 5175
结果：28/28 通过

$ node scripts/e2e-knowledge.mjs http://127.0.0.1:5175
结果：15/15 通过

$ node scripts/e2e-phase2.mjs           # dev 5175，无后端
Phase 2 端到端回归：112/112 通过

$ pnpm test:phase3                      # 脚本自起 vite preview(4181) 与临时后端(3001)
Phase 3 端到端：50/50 通过

$ node scripts/e2e-migrate.mjs          # dev 5175
结果：10/10 通过

$ node scripts/e2e-pyodide-worker.mjs   # dev 5175
Pyodide Worker 端到端：46/46 通过
```

批次验证汇总：

| 批次 / 测试 | 结果 |
| --- | --- |
| B1 `phase1-guards` / `phase2-guards` / `phase3-guards` / `phase4-guards` / `content-audit` / `apply-course-meta --check` | 31/31、64/64、90/90、24/24（初版）、B12 / B13 通过、`llm-a1` 16 / 44 / 313、✓ |
| B2 `phase4-guards` / `bundle-budget` / `e2e-phase2` / `e2e-nav-group` / `e2e-phase3` | 34/34、在预算内、112/112、28/28、50/50 |
| B3 `phase4-guards` / `bundle-budget` / `e2e-phase2` | 通过（新增 B3 动态 / 静态断言，全绿）、在预算内、112/112 |
| 数据修复 `content-audit`（B5 / B7 / B10 / B14） | ✓ 74 门 / 404 章 / 1,298 节 / 5,814 题不变 |
| B4 `phase4-guards` / `e2e-phase3` / `e2e-nav-group` | 通过、50/50（目录仍 1 请求）、28/28 |
| B5 `phase4-guards` / `bundle-budget` / `e2e-phase3` | 通过、251,337 < 1,000,000、50/50（首屏无 codemirror / sqljs / katex / hljs） |
| B6 `phase4-guards` / `content-audit` / `bundle-budget` / `e2e-phase3` | 通过（6 张卡）、B7 `$` / 控制字符通过、在预算内、50/50 |
| B7 `phase4-guards` / `e2e-phase4` | 86/86、38/38 |
| 全量回归（最终状态） | `typecheck` ✓、`build` ✓、`audit` ✓（31 / 64 / 90 / 86）、`budget` 251,337 ✓、`test-api` 11/11、`security-guards` 28/28、`test-user-api` 26/26、`e2e-platform` 17/17、`e2e-nav-group` 28/28、`e2e-knowledge` 15/15、`e2e-phase2` 112/112、`e2e-phase3` 50/50、`e2e-phase4` 38/38、`e2e-migrate` 10/10、`e2e-pyodide-worker` 46/46 |

> 说明：`test:api`、`security-guards`、`test-user-api`、`e2e-platform` 依赖本地 Express（`PORT=3001 USER_DATA_DIR=.tmp-user-p4reg node server/index.mjs`，跑完已停止进程并删除临时目录，未触碰 `.tmp-guppylm` 与 `content-data/user/`）；`e2e-phase3` / `e2e-phase4` 自起 `vite preview`（4181 / 4182）并在 `finally` 中清理；`e2e-phase4` 的 B 阶段要求 3001 无后端。

## 五、与原计划的出入与设计说明

1. **`deep-learning`（ai）的 `equivalentTo`**：按用户批注指向 `ml-deep-learning`，并在 AI 主线节点的 `note` 写明「已学完 ml-deep-learning 可跳至第 6–7 章」；`python` 同时是数据主线第 1 站与 `quick` 角色并带 `equivalentTo → python-foundations-data`（跳过指引与角色不冲突）。
2. **`universityRef.url` 全部省略**：按「不确定则省略、不编造链接」的规则，74 门课均只填 `university` / `course`（47 门附 `textbook`），没有写入任何未经核实的 URL；校验逻辑对 `url` 的要求（存在则 `https://`）已实现并有守卫覆盖。
3. **存量题提示 100% 走兜底**：子阶段 ① 不向存量 5,814 题补写 `hints`（`content-audit` B13 实测「0 道题含显式 hints」）；显式 `hints` 只随子阶段 ② 新写 / 重写章节编写（每题 3 级），`ExerciseHints` 类型、B13 校验、`resolveHints` 的 `authored` 路径与守卫 fixture 已就绪。
4. **L2 去剧透**：`buildFallbackHints` 的 `explanationClue` 先经 `stripSpoilerPrefixes` 剥离句首结论 / 答案剧透词（「正确答案是…」「本题选…」「正确/错误，」「答案：」等），再去除 Markdown 标记并截断约 90 字；守卫断言剧透词不出现在 L2、且仅保留思路与推理部分。
5. **目录题目 `tags` 瘦身**：`toCatalogExercise` 复用 `isUsefulTag` 过滤并截断到每题最多 3 个，catalog version 2 最终 1,041,576 B（比版本 1 增加约 405 KB，其中 `relatedLessonId` 5,806 条、`tags` 5,706 题共 10,059 条、每题 ≤ 3 条）；`contentStore.ts` 的 `CatalogExercise` 镜像字段与守卫断言 `isUsefulTag` 两处口径一致。
6. **强化练队列会跨课程**：同单元题目的有效 tag 在全局出现 2–30 题时，队列第 ③ 层会补入 tag 相关题（例：lesson `py-l-1-1` 的队列包含 `excel`、`python-engineering-practices` 的题目），因此 `/weak-practice` 会按需加载多门课的 JSON；`e2e-phase4` 实测按需课程 = `excel,python,python-engineering-practices`，首题仍为原错题 `py-1-e1`（诊断页本身仍 0 次课程 JSON）。
7. **速查卡自检清单用 `- □ ` 而非 `- [ ]`**：`Markdown.tsx` 不支持任务列表语法，`- [ ]` 会原样显示；6 张卡统一写作 `- □ …`，守卫同时接受两种写法且要求 ≥ 6 条。同理，KaTeX 不支持 `\mathbb{1}`，`pytorch-autograd` 中改用 `\mathbf{1}`。
8. **速查卡公式与 `$` 防护**：6 张卡共 51 个 `$$` 块与大量行内 `$…$`；守卫逐个扫描控制字符（Tab 也会被拒绝）并用导出的 `findCurrencyDollarIssues` 检查未转义货币 `$` 与误配对，全部通过。构建后每张卡为独立 `?raw` chunk（18.7–25.9 KB），`vendor-katex` / `vendor-hljs` 只在打开详情页时加载。
9. **`cheatsheets.css` / `weak-points.css` / `course-meta.css` / `playground.css` 均为浅色页面样式**（不定义 `--db-*`）；`tracks.css` 的暗色变体只在 `.dark-dashboard` 作用域内使用 `--db-*`，`e2e-phase2` 的 `--db-*` 泄漏检查保持通过。
10. **首页首屏 chunk 数**：`pnpm budget` 仍按 `index.html` 入口 + `modulepreload` 口径（251,337 B）；`e2e-phase4` 额外累加首屏实际加载的全部 script（10 个 / 284,367 B），两者都远低于 1,000,000 B；首页仍不含 `vendor-echarts / codemirror / katex / hljs / sqljs`。
11. **「查看答案」修复语义**：答对后按钮禁用（无需再看），未作答可看，答错后仍可看且 `.answer-peek` 与反馈并存；「↺ 再试一次」重置反馈、答案区与作答状态（`AnswerArea` 通过 `attemptKey` 重挂载）。
12. **内容数据修复不改题目语义**：两批修复（`97f659c`、`991b8b8`）只做字段形态统一（`blanks` 二维化、`text` / boolean / `point/score` / `starterCode` / `expectedOutput` / `tips` 字段、缺失元信息），课程数 / 章节数 / 节数 / 题数保持不变（74 / 404 / 1,298 / 5,814，题型分布不变）。
13. **`sync-content.mjs` 只写回元数据白名单**：本阶段未运行全量 `sync`；元数据补丁仅由 `apply-course-meta.mjs` 写 3 个顶层键，`updatedAt` 与章节正文不变。子阶段 ② 写入 TS `hints` 后必须执行 `node scripts/sync-content.mjs --id <course>` 再跑 `pnpm run audit`。
14. **`e2e-phase4` B 阶段中「按需课程」断言**：最初要求点击强化练后只加载 `python` 一门课的 JSON，实测失败是因为队列设计本身会跨课程补题（见第 6 条）；修正为断言 `builtin/courses/python.json` 被加载、`.ex-runner` 唯一、首题题干与选项为 `py-1-e1`（并打印实际按需课程清单）。

## 六、未做事项（子阶段 ② / ③）与遗留

- **子阶段 ②**：`ml-classical-algorithms` 8 章 / 26 节 / 107 题重写（六段式讲义、每节 3,000–6,000 字、每题显式 3 级 `hints` + 完整 `explanation`、每章 12–15 题且动手题 ≥ 3、每章 1 个 Lab；`.venv-pytorch` 无 xgboost / lightgbm / umap-learn / shap：第 6 章用纯 NumPy + `HistGradientBoostingClassifier` 对照，Lab 7 仅 `sklearn.manifold.TSNE`，8.3 用 `permutation_importance` + 纯 NumPy 精确 Shapley，禁止 `import umap` / `import shap` / `import xgboost` / `import lightgbm`）；写作节奏为每批 1 章共 8 批；随后是 `ml-deep-learning`、`ml-transformer-llm`、`stats-foundations`、`causal-inference`、`sql`、`viz` 等。子阶段 ② 开始前需在 `phase4-guards.mjs`（或独立审计脚本）加入 `ml-classical-algorithms` 专属校验：每节字数 ≥ 3,000、每题显式 3 级 `hints`、每章题数 ≥ 12 且 code/sql ≥ 3、禁止上述 import。
- **子阶段 ③**：4 门新地基课（Git、Linux/Shell、计算机网络与 API、Docker 与 AI 部署）先出 Syllabus 再实施。
- **遗留（非阻塞）**：`/api/catalog` 已达 1.04 MB，若后续继续在目录投影中加字段需关注体积；速查卡未接入搜索（第 5 类文档）为 v1 范围外；1280px 宽度下顶栏右侧按钮（演练场 + 搜索 + 状态）存在换行为两行的既有观感问题（B5 引入额外按钮后更明显），未在本阶段处理。

## 七、子阶段 ② 写作批次记录（`ml-classical-algorithms`）

- 写作纪律：每次只写 1 章（共 8 批）；每批完成后 `node scripts/sync-content.mjs --id ml-classical-algorithms` → `pnpm typecheck` → `pnpm build` → `pnpm run audit` → 代码题浏览器实跑 → 回归 → 细粒度提交，并更新本节。
- 进度表：

| 批次 | 章节 | 节数 | 题数（单选 / 判断 / 多选 / 填空 / 简答 / 编程） | 动手题 | 讲义字数（原始字符） | 状态 |
|---|---|---:|---|---:|---|---|
| 1 | 第 1 章 线性模型与正则化（`ml-algo-c1`） | 3 | 13（3 / 1 / 1 / 2 / 1 / 5） | 5 | 5,987 / 5,995 / 5,951 | ✅ 2026-12-26 |
| 2–8 | 第 2–8 章 | — | — | — | — | 待写（`ML_CLASSICAL_REWRITTEN_CHAPTERS` 逐批追加） |

### 第 1 章 线性模型与正则化

提交：`feat(content): rewrite ml-classical-algorithms chapter 1 linear models and regularization`（本批次提交）

**源文件与组装**

- 新增 `src/content/chapters/ml-classical/ch1.ts`：`mlClassicalCh1`（`id: 'ml-algo-c1'`，`title: '线性模型与正则化'`），3 节六段式讲义 + 4 个可运行 demo + 13 道题（每题显式 3 级 `hints`、完整 `explanation`、`relatedLessonId` 均在本章 3 节内、1–3 个有效 `tags`）。
- 新增 `src/content/chapters/ml-classical/legacy.ts`：旧版第 2–5 章（`ml-algo-c2..c5`，12 节 / 30 题）以 TS 快照原样保留（含 4 处历史蛇形键 `related_lesson_id`，用 `as unknown as Omit<Chapter, 'courseId' | 'order'>[]` 断言保持内容字节不变），待后续批次逐章替换，第 5 章替换后删除。
- 新增 `src/content/chapters/ml-classical/index.ts`：课程元信息 + `chapters: [mlClassicalCh1, ...mlClassicalLegacyChapters]`（自动补 `courseId` / `order`）；`src/content/index.ts` 用 `mlClassicalAlgorithmsCourse` 替换原 JSON 直导，防止旧 JSON 反向覆盖 TS 源。

**讲义（3 节，六段式，每节 3,000–6,000 字）**

| 节 | 标题 | 原始字数 | `$$` 公式块 | demo |
|---|---|---:|---:|---|
| `ml-algo-l1-1` | 线性回归的概率视角与数值求解 | 5,987 | 14 | 正规方程 vs QR vs SVD：病态 Hilbert 矩阵与多项式回归设计矩阵 |
| `ml-algo-l1-2` | 偏差-方差分解与正则化：Ridge、Lasso 与稀疏性几何 | 5,995 | 9 | ① 手写 Ridge（SVD 谱滤波）与 Lasso（坐标下降）对照 sklearn；② **Lab 1**：手写 Ridge / Lasso 对照 sklearn 与 Hilbert 病态矩阵精度实验（全部断言通过，输出「Lab 1 全部断言通过」） |
| `ml-algo-l1-3` | 广义线性模型：逻辑回归、Softmax 回归与数值稳定 | 5,951 | 10 | 从零实现稳定 Sigmoid / BCE、梯度下降与 Newton-IRLS 对照 sklearn |

- 每节 2 条 tips（易错点 + 面试 / 性能提示）；页面实测 KaTeX 渲染 312 个公式节点、0 个 `.katex-error`。
- 覆盖计划要点：高斯噪声 MLE → 最小二乘；正规方程投影与条件数 $\kappa(X^\top X)=\kappa(X)^2$；偏差-方差分解；Ridge 闭式解与谱滤波；Lasso 次梯度 / 软阈值与稀疏几何、Elastic Net；logistic 凸性、Hessian 与 IRLS；log-sum-exp 稳定实现；Softmax 交叉熵。

**习题（13 道：难度 2 ×3 / 3 ×8 / 4 ×2；5 道纯 NumPy 编程题走 Pyodide，`allowedModules: ['numpy']`）**

| 梯度 | 题号 | 题型 | 考点 |
|---|---|---|---|
| 概念 | ex1 / ex2 / ex3 | 单选 / 判断 / 多选 | 多重共线性与正规方程；L1 稀疏几何；逻辑回归凸性、极大似然、可分数据 |
| 推导 | ex4 / ex5 / ex8 / ex9 | 填空 / 简答 / 单选 / 填空 | Ridge 与 Elastic Net 目标；OLS→Ridge 矩阵微积分推导（rubric 4×25）；SVD 谱滤波系数 $d_j/(d_j^2+\alpha)$；log-sum-exp 梯度与 Hessian 权重 $p(1-p)$ |
| 实现 | ex6 / ex10 / ex11 / ex12 | 编程（numpy） | Ridge 闭式解；Lasso 坐标下降（软阈值）；数值稳定 Sigmoid 与 BCE-with-logits；SVD 岭回归（不显式构造 $X^\top X$） |
| 排错 | ex7 / ex13 | 单选 / 编程 | 朴素 BCE 在 $z=\pm 1000$ 溢出（`nan` / `inf`）→ `logaddexp` 稳定写法；标准化后岭回归系数还原错误（漏还原 $\beta=w/s$ 与截距） |

**同步与守卫**

- `node scripts/sync-content.mjs --id ml-classical-algorithms`：`content-data/courses/ml-classical-algorithms.json` 更新为 5 章（第 1 章新 3 节 / 13 题 + 旧 c2–c5 12 节 / 30 题）/ 15 节 / 43 题；`createdAt` 保留、`updatedAt` 刷新。
- `scripts/sync-content.mjs`：把 `role` / `equivalentTo` / `universityRef` 三个元数据键移到 `updatedAt` 之后写入，与 `scripts/apply-course-meta.mjs` 的定点补丁键序一致（修复 sync 后 `apply-course-meta --check` 因键序漂移报不一致的问题）。
- `scripts/phase4-guards.mjs`：新增「子阶段 ②：`ml-classical-algorithms` 重写质量守卫」6 项（总数 86 → **92**）：`ML_CLASSICAL_REWRITTEN_CHAPTERS = ['ml-algo-c1']` 清单（逐批追加）；每节正文 ≥ 3,000 字（> 6,000 仅软告警）、六段式标题齐全、每题含 explanation / relatedLessonId / difficulty、code 题含 allowedModules；每题显式 3 级 hints（3 个非空字符串，≤ 2000 字）；每章 ≥ 12 题且 ≥ 3 道 code/sql 动手题；每节至少 1 个 demo；全课程禁止 `import umap / shap / xgboost / lightgbm`。

**验证结果（2026-12-26）**

- `pnpm typecheck` ✓；`pnpm build` ✓（built in 8.78s）；`pnpm budget` ✓ 首屏 JS 251,337 B < 1,000,000；`node scripts/apply-course-meta.mjs --check` ✓（74 份一致）。
- `pnpm run audit` ✓：74 门课 / 404 章 / 1,298 节 / **5,820 题**（+6）；B5 双源一致、B7 控制字符与 `$`、B9、B10、B11、B12、B13（13 道题含显式 hints）、B14 全部通过；Phase 1 31/31、Phase 2 64/64、Phase 3 90/90、Phase 4 92/92。
- 代码题实跑：`.venv-pytorch` 逐 demo / 逐题（答案 + 测试）全部通过；`node scripts/verify-course-browser.mjs ml-classical-algorithms http://127.0.0.1:5175` → **9/9 通过**（第 1 章 5 道 + 旧 c2–c5 4 道，Pyodide 真实判分）。
- 页面实测（dev 5175）：`/course/ml-classical-algorithms/chapter/ml-algo-c1` 渲染 3 节、312 个 KaTeX 节点、0 个 `.katex-error`；`/practice/ml-classical-algorithms/ml-algo-c1` 练习导航 13 题、`.ex-runner` 与 `.hint-ladder` 正常、无 `pageerror`。
- 回归：`pnpm test:phase4` 38/38、`pnpm test:phase3` 50/50、`pnpm test:phase2` 112/112、`e2e-nav-group` 28/28、`e2e-knowledge` 15/15、`e2e-migrate` 10/10、`e2e-pyodide-worker` 46/46、`test-user-api` 26/26；后端回归（临时 `USER_DATA_DIR=.tmp-user-c1 PORT=3001 node server/index.mjs`，跑完已停止进程并删除临时目录）：`test-api` 11/11、`security-guards` 28/28、`e2e-platform` 17/17。
- 说明：`e2e-platform` 截图写入已 gitignore 的 `qa/`；`test-api` 的备份写入 `content-data/backups/`（不入库）。

**下一批（第 2 章 概率生成模型与实例学习）**：写 `ch2.ts`（`ml-algo-c2`，3 节 / 12 题），从 `legacy.ts` 移除旧 c2，`ML_CLASSICAL_REWRITTEN_CHAPTERS` 追加 `'ml-algo-c2'`。
