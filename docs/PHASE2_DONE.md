# Phase 2 完成报告（前端布局重构与沉浸式体验）

- 完成日期：2026-12-20
- 范围：`docs/AUDIT_REPORT.md` 的「二、前端布局、视觉系统与交互体验短板」与 Phase 2 清单
- 明确未做：Phase 3（懒加载/拆包、持久化架构、Pyodide Worker、复习与每日统计算法 Bug 含 `daily.solved`）、Phase 4（内容扩写/去重、标题层级 `###` 嵌套 `##` 重排、Hint 阶梯、演练场、薄弱点专练）
- 数据兼容：未修改 `knowledge-order:state:v2` 结构；侧栏折叠、阅读位置、提醒已提示、章节视图模式均使用独立 localStorage key
- 相关提交：
  - `ec700de` fix(theme): define --bg-soft, scope dashboard tokens, and fix dark diagram overrides
  - `97b198a` feat(nav): add mobile drawer, collapsible sidebar, and exact route matching
  - `ffb4d82` chore(deps): remove unused antd and restore base reset
  - `aaa62be` feat(ui): rebuild home domain filter, dashboard layout, and course charts
  - `0a20ec8` feat(learning-map): cover all 12 domains with responsive layout
  - `afead90` feat(search): add global Ctrl+K search palette
  - `0155e72` feat(reading): add lesson deep links, reading position, and markdown enhancements
  - `79985e8` feat(a11y): add keyboard navigation and real in-page reminders
  - `2c7111b` test(ui): add Phase 2 guards and end-to-end regression suite
  - `docs: add Phase 2 completion report`（本文件）

## 一、修复清单

### 批次 ① 主题、布局与导航

#### 主题 token、`--bg-soft` 与深色模式图示（`ec700de`）

- **`--bg-soft` 补齐**：`src/styles/global.css` 定义 `--bg-soft: #eef2f8`，全站原有 411 处引用（`diagrams.css` 393、`web-crawling-diagrams.css` 16、`PaperDiagrams.tsx` 内联 2）不再退化为透明。
- **系统深色模式图示不可读**：删除 `diagrams.css` 与 `web-crawling-diagrams.css` 中孤立的 `@media (prefers-color-scheme: dark)` 覆写。应用整体保持浅色阅读主题，暗色仅用于深色侧栏与 `/`、`/dashboard` 暗色大屏；系统开启深色模式时 `.diagram-block` 仍为浅色底（`linear-gradient(rgb(251,253,255), rgb(247,249,253))`）、深色文字（`rgb(31,39,51)`）。
- **首页与大屏 CSS 冲突**：`home-dashboard.css` 的 `--db-*` token 从 `:root` 收敛到 `.dark-dashboard` / `.dash-root` 作用域；`.dash-kpi-icon/unit/value/active` 等规则限定在 `.dark-dashboard` 内，不再覆盖 `dashboard.css` 的 `.dash-kpi-*`（实测 `/dashboard` 的 KPI 值 21px、图标非 32px 网格；首页 30px、图标 32px 网格）；修复 `.dark-dashboard` 在 681–820px 区间的负 margin 溢出。
- **旧 Logo**：`DashboardPage.tsx` 的 `DA` 改为 `ZX`。

#### 移动端抽屉、桌面端折叠侧栏与精确路由（`97b198a`）

- **移动端抽屉**（`<= 820px`）：删除 `global.css` 中 `.sidebar { display: none }`；顶栏新增汉堡按钮（`.topbar-menu-btn-mobile`），`.sidebar.open` 滑入 + `.sidebar-backdrop` 遮罩；路由变化、点遮罩、按 `Esc` 自动关闭；打开时锁定背景滚动、焦点移入侧栏，关闭后焦点还原到汉堡按钮；按钮带 `aria-label` / `aria-expanded` / `aria-controls`。
- **桌面端折叠**（`> 820px`）：顶栏新增 `.topbar-menu-btn-desktop`，折叠状态持久化到 `localStorage['ko:sidebar-collapsed']`（`1`/`0`），`.app-shell.sidebar-collapsed` 下侧栏宽度过渡到 0，内容区自适应。
- **品牌标题可点击回首页**：顶栏标题改为 `<Link to="/">`，侧栏品牌保持链接。
- **精确路由匹配**：新增 `src/utils/navMatch.ts`：`matchCourseRoute(pathname, courseId)` 按 `/` 分段精确比较，修复 `python` vs `python-foundations-data`、`cs146s-w1` vs `cs146s-w10` 前缀碰撞；`isLearningMapActive(pathname, domainId)` 与 `isNavTargetActive(pathname, to, exact?)` 修复 `/learning-map` 误匹配所有 `/learning-map/:domain`（`NavLink` 加 `end`）。
- **侧栏自动展开**：`DomainNavGroup.tsx` 在 `anyActive` 变为 true 时自动展开对应分组，用户手动折叠后不反复强制展开。
- **12 学科学习地图入口**：由 `domain.id` 统一生成 `/learning-map/:domain` 入口。
- **深色侧栏样式**：`llm-nav.css` 改用侧栏深色 token，修复 hover 闪白与子项对比度；补齐 `.nav-badge-due`、`.nav-sub-item .progress-mini` 对齐。
- **脚本**：`scripts/e2e-nav-group.mjs` 更新断言（精确匹配 + 学习地图链接），28/28 通过。

#### 移除未使用的 `antd`（`ffb4d82`）

- 新增 `src/styles/reset.css`（303 行），等价迁移 `antd/dist/reset.css` 中实际生效的基础 reset；`src/main.tsx` 改为 `import './styles/reset.css'`。
- `package.json` 移除 `antd`，`pnpm-lock.yaml` 移除对应条目（-896 行）；`vite.config.ts` 删除 `vendor-antd` 分包分支。
- `pnpm run audit` 与 `phase2-guards` 静态断言确认 `package.json` / `vite.config.ts` / `src` 中无 `antd` 残留。

### 批次 ② 首页、大屏、统计与学习地图

#### 「已掌握」单一 helper 与口径统一（`aaa62be`）

- `src/store/studyState.ts`：
  - 新增 `isMasteredRecord(m)` = `consecutiveCorrect >= 2`（唯一「已掌握」口径）；
  - `isMastered(exerciseId)` 改为复用 `isMasteredRecord`；
  - 新增 `countMastered(mastery)` 聚合已掌握题数；
  - `isSolved` / `chapterProgress` 保留 `lastCorrect` 语义，文案与注释明确为「已答对 / 完成进度」（用于进度条、学习地图解锁、侧栏计数）。
- 首页 KPI、侧栏「题已掌握」、大屏 KPI 与课程图、统计页 KPI 与课程图统一使用 helper；统计页副标题改为「已掌握按连续答对 ≥2 次统计；已答对按最近一次答对 / 总题数统计」。
- 大屏删除死变量 `mastered` / `bookmarks`；`riskCount` 只统计 `everWrong && !lastCorrect`（与首页一致）。

#### 首页 12 学科筛选与真实沙箱状态（`aaa62be`）

- 删除硬编码 9 个 Tab，改为由 `useContent().domains` 按 `order` 生成「全部学科 + 12 学科」共 **13** 个 Tab（图标/标题/课程数），补齐 `paper`、`ai-auto`、`crawling`。
- 过滤改为精确 `cDomain === activeDomain`（`course.domainId ?? 'data'`），移除 `!course.seriesId` 特判；实测每个学科 Tab 的课程数与徽标一致（`ai` 为 10 门）。
- 新增 `src/hooks/usePyodideStage.ts`（基于 `onPyodideStage`），`PyodideStatus.tsx` 与首页沙箱 chip 共用，显示真实阶段（未加载/加载中/就绪/加载失败），替换写死的「WebAssembly 沙箱已就绪」。

#### 大屏布局与性能（`aaa62be`）

- 时钟拆分为独立子组件，主页面不再每秒重算 6 个 ECharts option；图表 option 使用 `useMemo` 与 `React.memo`。
- `dailyGoal` 读取 `state.plan.dailyGoal || 20`，今日进度读取 `state.daily[today]?.solved ?? 0`（与 `PlanPage` 同源；`daily.solved` 计错题的算法 Bug 留 Phase 3）。
- 9 张 KPI 卡改为不落单响应式网格：桌面 3×3，移动端 2-2-2-2-1（末行满宽）。
- Logo `ZX`。

#### 74 门课柱状图改造（`aaa62be`）

- 新增共享组件 `src/components/CourseProgressChart.tsx` / `.css`，`DashboardPage` 与 `StatsPage` 复用：
  - **聚合视图**：按 12 学科聚合为 12 根柱（总题量、已答对、已掌握，数值统一走 helper）；
  - **下钻视图**：点击学科柱或下方学科 chip 进入该学科课程明细，动态高度 `max(220, n * 34)`、可滚动、课程名完整显示（超长截断 + tooltip），提供「← 返回全部学科」；
  - 容器 `aria-label` + 文本摘要，监听 resize。
- `StatsPage.tsx` 移除原 74 课平铺图，`lastNDays(140)` 的 `useMemo` 依赖收窄，`typeStats` 改为单次遍历。
- `DashboardPage.tsx` 移除与 74 课图重复的平铺柱状图；`CourseRoadmap` 保留为课程依赖路线图（不再重复 74 门课平铺）。

#### 学习地图 12 学科与响应式布局（`0a20ec8`）

- `LearningMapPage.tsx` 重构为数据驱动：
  - 顶部 12 学科切换器（按 `domains.order`），`/learning-map` 默认 `ai`，非法 `:domain` 回退 `ai` 并提示；
  - 站点生成：`mineSeriesByDomain(domainId)` 有系列时按系列生成并匹配 `course.seriesId`，未匹配到系列的课程追加为站点；无系列定义的 `data`、`coding`、`crawling` 直接以课程为站点；
  - 保留原 6 个学科的 `MAP_META` 文案（数量/badge 按实际站点数动态生成），其余 6 个学科由 `domain.title/description/icon/color` 生成；
  - 废弃固定高度 560px 与绝对百分比坐标，改为响应式时间线（桌面左右交错、移动端单列），无 `overflow: hidden` 裁切；
  - 订阅 `useStudyState()` 实时刷新进度；解锁条件保持「前置课完成进度 ≥ 60%」，前置课存在即可参与判断（不要求 `seriesId`）；锁定原因显示前置课程中文标题与当前进度，不输出原始 ID；
  - `quant` 入口改为第一站 `quant-xquant`。
- 实测 12 个 `/learning-map/:domain` 均可访问、有站点、无溢出、无原始 ID；`quant` 第一站为「量化入门」；非法学科回退 `ai`；375px 下无横向溢出。

### 批次 ③ 全站搜索、深链与阅读体验

#### 全站 `Ctrl+K` 搜索（`afead90`）

- 新增 `src/search/searchIndex.ts`：纯前端内存索引，覆盖课程 / 章节 / 知识点（标题、正文摘要、tags）/ 习题（question、tags、relatedLessonId）；token 小写归一化 + 多 token AND + 评分（标题精确 > 前缀 > 子串 > 正文）+ 每组数量限制；导出 `buildSearchIndex`、`searchIndex`、`searchCourses`、`getSearchIndex`、`resultHref`、`tokenize`、`stripMarkdown`、`TYPE_LABEL`。
- 新增 `src/components/SearchPalette.tsx` / `search-palette.css`，挂载于 `AppLayout`：
  - 全局 `Ctrl/Cmd+K` 开关、顶栏「搜索」按钮（含 `Ctrl K` 提示）；`Esc` 关闭；
  - 打开时自动聚焦输入框、锁定背景滚动、关闭时还原焦点；
  - 空查询展示快捷入口（继续上次学习 / 从 Python 基础开始、学习地图、今日复习、错题本与收藏、学习统计、学习计划）；
  - 结果按类型分组带标签，命中文本用 React `<mark className="search-mark">` 高亮（不拼 HTML）；
  - `↑/↓` 选择、`Enter` 打开、`Esc` 关闭、`Tab` 焦点循环；`role="dialog"` + `aria-modal`、输入框 `role="combobox"` + `aria-activedescendant`、列表 `role="listbox"`、结果 `role="option"`；
  - 跳转：课程 → `/course/:courseId`；章节/知识点 → `/course/:courseId/chapter/:chapterId?lesson=:lessonId`；习题 → `/practice/:courseId/:chapterId?exercise=:exerciseId`。
- `PracticePage.tsx` 支持 `?exercise=` 定位（挂载 bug 在 `79985e8` 修复）。

#### 小节深链、阅读位置与 Markdown 增强（`0155e72`）

- `src/pages/ChapterPage.tsx` 重写：
  - `useSearchParams` 读取 `?lesson=`：合法则选中并滚动到该小节，非法回退第一节并修正 URL；目录点击、上一节/下一节、ScrollSpy 均通过 `replace` 同步 URL；
  - ScrollSpy 基于 `getBoundingClientRect()` 相对顶栏偏移，rAF 节流；显式点击/深链滚动期间锁定（6s 安全上限 + 滚动空闲 180ms 解除），避免长平滑滚动中途跳变；
  - 阅读进度条 `.reading-progress`（`role="progressbar"` + `aria-valuenow` + `aria-valuetext`，顶部时隐藏）；
  - 回到顶部按钮 `.back-to-top`（滚动 > 400px 出现，`aria-label`）；
  - 快捷键 `Alt+←` / `Alt+→` 上一节/下一节、`Alt+↑` 回顶部（单节与连续模式均可用；在 input/textarea/select/contentEditable/CodeMirror 内不触发），目录区显示 `.toc-shortcuts` 提示；
  - 小节激活即调用 `markLessonRead` 标记已读（保持 `state.lessons` 结构不变）；
  - 单节模式切换小节后回到顶部；章节页脚上一章/下一章链接滚动到顶部；
  - 阅读位置节流保存（350ms，卸载前 flush）。
- 新增 `src/utils/readingPosition.ts`：独立 key `knowledge-order:reading-position:v1`，按课程保存 `{ chapterId, lessonId, scrollRatio, updatedAt }`，比例裁剪 0~1，损坏数据/非法条目自动过滤；提供 `loadReadingPositions`、`getReadingPosition`、`saveReadingPosition`、`latestReadingPosition`、`clearReadingPosition`。
- 带 `?lesson=` 打开且命中间一章/同一小节记录时，渲染后恢复滚动比例（实测 0.51 → 0.51）。
- 续学与回链补齐 `?lesson=` / `?exercise=`：`HomePage.tsx`、`DashboardPage.tsx`（优先阅读位置，其次最近已读小节）、`ExerciseRunner.tsx`（相关知识点）、`NotePanel.tsx`（笔记跳转）、`KnowledgePage.tsx`（来源链接）、`SearchPalette.tsx`（继续上次学习）。
- 新增 `src/components/CodeBlock.tsx` / `CodeBlock.css`：
  - `highlight.js`（11.13.0，新依赖）仅注册实际用到的语言：python、sql、bash、json、yaml、ini、markdown、javascript、typescript、xml、css；`toml` 映射到 `ini`，`csv`/未知语言/`text` 按转义纯文本展示；
  - 保留 `<pre data-lang={lang}><code>` 结构；显示语言标签（`languageLabel`）；复制按钮调用 `navigator.clipboard.writeText`，失败时 `textarea + execCommand` 兜底，成功后显示「✓ 已复制」约 1.5s；
  - 高亮输出对 `<script>`、`<img>` 等输入转义，不产生可执行标签。
- `Markdown.tsx`：代码块改用 `CodeBlock`；宽表格外包 `.table-scroll`（`tabIndex={0}`、`role="region"`、`aria-label="表格，可横向滚动"`）；**未改动 `parseBlocks`/`parseInline` 合约**，Phase 1 守卫 31/31 继续通过。
- `src/styles/pages.css` / `global.css`：补充进度条、回到顶部、快捷键提示、移动端表格与 375px 适配样式。
- `scripts/e2e-knowledge.mjs`：课程回链断言放宽为接受带 `?lesson=` 的链接。

#### 键盘无障碍与页面内学习提醒（`79985e8`）

- 新增 `src/utils/a11y.ts`：`clickableProps(onClick, opts?)` 返回 `role="button"`、`tabIndex={0}`、`aria-label`、`aria-pressed`、`onClick` 与 `onKeyDown`（Enter/Space 触发并阻止冒泡）。
- 图示与后台可点击 `div/span` 改为 `{...clickableProps(...)}` 共 26 处：`AiAutoDiagrams.tsx`(1)、`AlgoDiagrams.tsx`(1)、`DataAnalysisDiagrams.tsx`(4)、`DeepLearningDiagrams.tsx`(2)、`LlmDiagrams.tsx`(1)、`PaperDiagrams.tsx`(12)、`QuantDiagrams.tsx`(3)、`AdminPage.tsx`(2)。
- `ExerciseRunner.tsx` 选项改为 `<button type="button">`：`.choice-list` 为 `role="radiogroup"`（多选为 `group`），选项 `role="radio"/"checkbox"` + `aria-checked`；原生 Enter/Space 作答；`.choice` 补充 `width/font/color/text-align` 重置与 `:focus-visible` 轮廓。
- `NotePanel.tsx`：`.note-head` 改为 `<button type="button" aria-expanded aria-controls>`，内容区带对应 `id`；Space/Enter 可展开/收起。
- 新增 `src/components/StudyReminder.tsx` 并挂载于 `AppLayout`：
  - 导出 `parseReminderMinutes(time)`（`HH:MM` 解析为分钟，非法返回 `null`）与 `reminderShownKey(date)`（`ko:reminder-shown:YYYY-MM-DD`）；
  - `plan.reminderEnabled` 且当前本地时间 ≥ `reminderTime` 且当日未关闭时显示页面内横幅（`role="status"`、`aria-live="polite"`），显示今日目标/已完成/剩余题数、今日待复习数，提供「去复习」`/spaced-review`、「学习计划」`/plan` 与关闭按钮（`aria-label="关闭今日提醒"`）；
  - 立即检查 + 每 60s 检查一次；关闭写入当日 key，当日刷新不再提示。
- `PlanPage.tsx`：提醒设置下补充说明「到点后会在页面顶部显示可关闭的提醒横幅（无需浏览器通知权限）；当天关闭后不再提示。」
- `PracticePage.tsx` 修复 `?exercise=` 深链挂载 Bug：重置 effect 依赖加入 `chapter?.id`（异步章节加载后重新定位游标）；筛选重置改为 `prevFiltersRef` 比较，仅在筛选/难度档位真正变化时重置游标（StrictMode 安全）。

### 批次 ④ 防回归、最终验证与文档（`2c7111b`）

- 新增 `scripts/phase2-guards.mjs`（esbuild 打包后断言，**64 项**）：
  - 已掌握口径：`isMasteredRecord` / `countMastered` / `isSolved` / `isMastered` / `chapterProgress` / `recordAttempt`；
  - `navMatch`：`python` vs `python-foundations-data`、`cs146s-w1` vs `cs146s-w10`、`/learning-map` vs `/learning-map/:domain`；
  - 搜索索引：四类文档、空查询、token 归一化、多 token AND、排序、每组数量限制、`resultHref`、缓存复用；
  - 代码高亮：`<script>` / `<img>` 转义、未知语言与 csv 降级、python 高亮、toml→ini、语言标签；
  - 阅读位置：独立 key、按课程读写、比例裁剪、最近位置、清除、损坏 JSON 回退、非法条目过滤；
  - 提醒时间解析与按日期 key；
  - 静态断言：`--bg-soft` 已定义、图示 CSS 无 `prefers-color-scheme`、`antd` 已移除、`highlight.js` 存在、`main.tsx` 使用 `reset.css`、`Markdown.tsx` 使用 `CodeBlock` 且无裸 `<pre data-lang>`、`.table-scroll` region、`ChapterPage` 标记、`AppLayout` 挂载搜索与提醒。
- 新增 `scripts/e2e-phase2.mjs`（playwright-core + 本机 Chrome，**112 项**），合并覆盖批次 ①~③ 的全部浏览器场景：导航精确高亮、侧栏折叠持久化、`--bg-soft`、系统深色模式图示、Home/Dashboard CSS 作用域、移动端抽屉（开合/Esc/遮罩/滚动锁）、首页 13 Tab 精确过滤、沙箱真实阶段、大屏 9 卡 3×3 / Logo ZX / 目标口径 / 图表下钻、统计页 12 学科与副标题、12 学习地图与 375px 无溢出、Ctrl+K 搜索（快捷入口/高亮/方向键/习题深链/Esc 焦点还原）、小节深链与 TOC 同步、代码块高亮/复制、进度条/回到顶部/ScrollSpy/Alt 快捷键、阅读位置保存恢复、单节模式、首页续学 `?lesson=`、宽表格 `.table-scroll`、键盘作答/笔记折叠/图示行/后台列表、学习提醒显示/关闭/持久化/禁用、计划页说明、无 JS 运行时错误。
- `package.json`：`audit` 追加 `&& node scripts/phase2-guards.mjs`；新增 `"test:phase2": "node scripts/e2e-phase2.mjs"`。
- 清理临时脚本：`scripts/e2e-phase2-layout.mjs`、`scripts/e2e-phase2-batch2.mjs` 已删除（内容已合并进 `scripts/e2e-phase2.mjs`）。

## 二、最终验证命令与输出

以下命令在最终提交状态重新执行并通过：

```text
$ pnpm typecheck
$ tsc -b --noEmit
（通过，无输出）

$ pnpm build
✓ built in 9.17s
（仅有既有的 chunk > 4000 kB 体积提示，非错误）

$ pnpm run audit
...
✓ 内容校验通过（id 唯一、必填字段齐全）
✓ 题目体检通过（解析齐全、答案合法）
Phase 1 防回归检查：B5/B7/B9/B11/B10/B6 全部通过
Phase 1 守卫：31 通过，0 失败
Phase 2 守卫：64 通过，0 失败

$ pnpm test:api          # 需先运行 node server/index.mjs（127.0.0.1:3001）
结果：11/11 通过

$ node scripts/security-guards.mjs   # 需先运行 node server/index.mjs
安全守卫：28 通过，0 失败

$ node scripts/e2e-nav-group.mjs     # 需 dev server（5175）
结果：28/28 通过

$ node scripts/e2e-knowledge.mjs http://127.0.0.1:5175
结果：15/15 通过

$ node scripts/e2e-phase2.mjs        # 需 dev server（5175）
Phase 2 端到端回归：112/112 通过
```

批次验证汇总：

| 批次 / 测试 | 结果 |
| --- | --- |
| 批次 ① `scripts/e2e-phase2-layout.mjs`（临时脚本，已合并） | 31/31 |
| 批次 ① `scripts/e2e-nav-group.mjs` | 28/28 |
| 批次 ② `scripts/e2e-phase2-batch2.mjs`（临时脚本，已合并） | 23/23 |
| 批次 ③ 阅读/深链/代码块临时 e2e | 31/31 |
| 批次 ③ 无障碍/提醒临时 e2e | 25/25 |
| 批次 ③ `scripts/e2e-knowledge.mjs` | 15/15 |
| Phase 1 守卫 `scripts/phase1-guards.mjs` | 31/31 |
| Phase 2 守卫 `scripts/phase2-guards.mjs` | 64/64 |
| 综合端到端 `scripts/e2e-phase2.mjs` | 112/112 |
| `pnpm test:api` | 11/11 |
| `scripts/security-guards.mjs` | 28/28 |

> 说明：临时验证脚本已清理，正式防回归能力固化在 `scripts/phase2-guards.mjs`（已接入 `pnpm run audit`）与 `scripts/e2e-phase2.mjs`（`pnpm test:phase2`）中。`test:api` 与 `security-guards` 依赖本地 Express（`node server/index.mjs`，端口 3001）；浏览器 e2e 依赖 Vite dev server（`http://127.0.0.1:5175`，可通过参数覆盖）；dev 模式下 `/api` 不可用时页面自动使用内置回退内容。

## 三、与原报告的出入与设计说明

1. **`--bg-soft` 引用数量**：报告写「200+ 处」，实测原有 **411 处**（`diagrams.css` 393、`web-crawling-diagrams.css` 16、`PaperDiagrams.tsx` 内联 2）；Phase 2 新增样式继续使用该 token，当前全仓共 423 处引用。定义值 `#eef2f8`。
2. **「已掌握」口径定义**：唯一 helper `isMasteredRecord(m) = m.consecutiveCorrect >= 2`，`isMastered(exerciseId)` 复用，`countMastered(mastery)` 聚合；`isSolved` / `chapterProgress` 仍按 `lastCorrect` 计算，但 UI 文案统一标为「已答对 / 完成进度」，用于进度条、学习地图解锁与侧栏计数，两者不混用。
3. **学习地图改为通用数据驱动**：不再维护 6 套硬编码坐标；保留原 6 个学科的手写 `MAP_META` 文案，其余 6 个学科由 `domain` 元数据生成。`stats-foundations` 的 `seriesId: "data-foundations"` 不在 `series.ts` 系列表中，按「未匹配系列的课程」追加为独立站点；未修改 `series.ts` 与任何课程 JSON。
4. **明暗主题策略**：应用整体保持浅色阅读主题，删除孤立的系统 `prefers-color-scheme: dark` 图示覆写；暗色仅作用于深色侧栏与 `/`、`/dashboard`，使用 `.dark-dashboard` / `.dash-root` 作用域 token。
5. **`highlight.js` 新依赖**：Phase 2 唯一新增运行时依赖（11.13.0），仅注册实际用到的 11 种语言；`CodeBlock` 保留 `<pre data-lang={lang}><code>` 结构与 `data-lang` 属性，兼容 Phase 1 守卫与既有选择器。其余语言（`csv`、未知语言、`text`）按 HTML 转义后的纯文本展示。
6. **`CourseRoadmap` 保留**：大屏的课程依赖路线图保留为路线图概览，不再平铺 74 门课柱状图；74 门课明细统一由共享 `CourseProgressChart` 的「学科聚合 + 下钻」承载。
7. **`daily.solved` 统计 Bug 未修**：`studyState.ts` 中 `daily.solved` 计错题的算法 Bug 属 Phase 3；本阶段只保证 Dashboard、PlanPage、StudyReminder 读取同一 `state.daily[today]?.solved` 与 `state.plan.dailyGoal`。
8. **标题层级倒置未改**：正文 `###` 嵌套 `##` 的内容源问题属 Phase 4 内容改写，本阶段未调整 `parseBlocks` 的标题层级。
9. **独立 localStorage key**：`ko:sidebar-collapsed`、`knowledge-order:reading-position:v1`、`ko:reminder-shown:YYYY-MM-DD`、`chapter_view_mode`；`knowledge-order:state:v2` 结构未变。
10. **SVG `<g onClick>` 图示**：本阶段仅将 `div`/`span` 可点击行与后台列表/手风琴头改为 `clickableProps`，SVG 内 `<g onClick>` 未纳入转换。
11. **`PracticePage` `?exercise=` 深链**：除支持定位外，额外修复了异步章节加载与筛选重置在挂载时覆盖游标的问题（`chapter?.id` 加入重置依赖 + `prevFiltersRef` 比较，兼容 React 18 StrictMode 双调用）。
12. **`scripts/e2e-knowledge.mjs` 断言调整**：课程回链现带 `?lesson=`，断言由严格等于章级路径放宽为 `startsWith('/course/python/chapter/python-1')`。
13. **验证脚本清理**：实施期间的一次性脚本与日志已清理；`docs/AUDIT_REPORT.md` 保持原始报告未改动。

## 四、未做事项（Phase 3~4）

- **Phase 3**：首屏 19 MB 单包拆分与路由/图示/课程懒加载、`GET /api/catalog` 轻目录、启动请求合并；学习状态/笔记/知识库持久化升级与配额告警、`resetProgress` 误删笔记；Pyodide 迁入 Web Worker 与真超时/`PyProxy` 泄漏；艾宾浩斯复习与 `daily.solved`、`streakDays` 等 4 处算法/统计 Bug。
- **Phase 4**：重复课程主线/速通/专题梳理，内容扩写与盲区补齐，长文拆小节与标题层级重排，渐进提示（Hint Ladder）、薄弱知识点诊断与专项练、自由演练场、每课速查卡。
