# Phase 3 完成报告（性能、存储与核心算法底座）

- 完成日期：2026-12-20
- 范围：`docs/AUDIT_REPORT.md` 的「四.6 / 五 / 六 Phase 3」与用户提出的 4 项范围：
  1. 后端 `GET /api/catalog` 轻目录 + 路由/图示/课程按需懒加载 + `Map` 索引（首屏 JS < 1 MB、启动内容请求 76 → 1）；
  2. 学习进度与笔记持久化升级（本地 Express 同步 + localStorage 镜像兜底，无损迁移），修复 `resetProgress` 误删笔记与草稿键膨胀；
  3. Pyodide 迁入 Web Worker（真超时熔断、PyProxy 安全边界）+ `judgePython` AST 边界 + `allowedModules` 校验；
  4. 艾宾浩斯复习与每日打卡 4 处统计 Bug 修复。
- 明确未做：Phase 4（内容扩写 / 课程去重与主线-速通-专题标注 / 标题层级重排 / Hint 阶梯 / 演练场 / 薄弱点专练）。未修改课程正文与 `content-data/courses/*.json`，未运行 `pnpm sync`，未修改 `src/content/`（`llm-a1` 保持 16 章 / 44 节 / 313 题），未修改 `server/pythonRunner.mjs` 子进程环境变量白名单。
- 数据兼容：`knowledge-order:state:v2` 既有结构不变，`version` 仍为 2，仅新增可选字段（`ExerciseMastery.lastReviewAt?`、`DailyStat.solvedIds?`、`AppState.updatedAt?`、`AppState.tombstones?`）；新增独立 key `knowledge-order:state:v2:sync`（同步元数据）与 `knowledge-order:drafts:v1`（草稿聚合）；旧草稿键一次性无损迁移后清理；旧 `data-academy:state:v2` → 新键迁移逻辑保持不变。
- 相关提交：
  - `b19ac41` feat(server): add catalog and search endpoints with builtin fallback assets
  - `947fa45` feat(content): serve catalog to the app with Map indexes and on-demand course loading
  - `2daa47a` perf(build): lazy-load routes, diagrams, and split vendor chunks
  - `4ab26f5` feat(server): add split user state persistence API (progress/notes)
  - `f753f14` feat(store): sync study state with local backend and migrate localStorage losslessly
  - `465f496` fix(store): keep notes on resetProgress and aggregate drafts with LRU cap
  - `e697f0b` feat(engine): run Pyodide in a Web Worker with timeout termination and PyProxy-safe boundary
  - `52f3ecc` fix(engine): precise AST test extraction and allowedModules enforcement
  - `b38626c` fix(review): reschedule only due exercises, calendar-day forecast, deduped daily solved, effective streak
  - `test(phase3): add Phase 3 guards and end-to-end regression suite`（本批次提交，见批次 ⑤）
  - `docs: add Phase 3 completion report`（本文件）

## 一、修复清单

### 批次 ① 轻目录、按需加载与 Map 索引

#### 服务端 `/api/catalog`、`/api/search` 与 builtin 兜底资产（`b19ac41`）

- 新增 `server/catalog.mjs`：`buildCatalog({ coursesDir, domainsFile })` 从 `content-data/courses/*.json` + `content-data/domains.json` 生成轻目录 `{ version: 1, generatedAt, domains, courses: CatalogCourse[] }`；`CatalogCourse` 仅含课程元数据、`stats { lessons, exercises, byType }` 与 `chapters[{ id, order, title, goal, lessons: [{ id, title }], exercises: [{ id, type, difficulty }] }]`，**不含**小节正文、题干、解析、选项与测试脚本；导出 `COURSE_ID_RE` 供路径校验。
- 新增 `server/search.mjs`：`buildSearchDocs(courses, domains)` 生成与客户端 `SearchDoc` 同构的文档（course / chapter / lesson / exercise），`searchDocs(docs, query, perTypeLimit = 8)` 打分与排序规则与 `src/search/searchIndex.ts` 一致（标题精确 > 前缀 > 子串 > 正文、多 token AND、类型加权、每组数量限制、`makeSnippet` 摘要）。
- `server/index.mjs` 新增路由：
  - `GET /api/catalog`：`Cache-Control: no-store`，内存缓存（写课程 / 删除 / `/api/import` / `PUT /api/domains` 后失效）；
  - `GET /api/search?q=&limit=`：`q` 超过 200 字符返回 400；`limit` 夹在 1~20（默认 8）；空查询返回空数组；与目录缓存同步失效。
- 新增 `scripts/vite-plugin-builtin-content.mjs`（`vite.config.ts` 挂载）：
  - dev / preview 中间件提供 `/builtin/catalog.json`、`/builtin/search-index.json`、`/builtin/courses/<id>.json`（`COURSE_ID_RE` 校验 + 目录逃逸校验；支持 gzip；按 content-data mtime 缓存失效；搜索索引只在真正请求时构建，dev 启动后后台预热；课程 JSON 按 mtime+size 缓存）；
  - `generateBundle` 输出 `dist/builtin/{catalog.json, search-index.json, courses/*.json}`（纯静态 JSON 资产，不计入 JS 预算）；数据源与后端 API 完全同源。
- 服务端与离线兜底共用同一套 `buildCatalog` / `buildSearchDocs`，在线与离线看到的内容、搜索排序一致。

#### 目录驱动的 `contentStore` 与按需课程加载（`947fa45`）

- 重写 `src/store/contentStore.ts`：
  - 状态 `{ status: 'loading' | 'ready' | 'fallback' | 'error', domains, courses: CatalogCourse[], source: 'api' | 'builtin', loadedRevision, error? }`；
  - `loadContent()`：先 `GET /api/catalog`（格式校验失败同样回退），失败回退 `/builtin/catalog.json`；**in-flight 去重**（React 18 StrictMode 只发 1 次请求）；目录按 `domains.order` 排序课程；
  - Map 索引：`courseMap`、`chapterMap`、`lessonMap`、`exerciseMap`，目录到达 / 刷新时重建；
  - 完整课程：`loadCourse(courseId)`（`source === 'api'` 先 `GET /api/courses/:id`，失败回退 `/builtin/courses/:id.json`；缓存 + 并发去重）、`useCourse(courseId)`、`ensureCoursesLoaded(ids)`、`getLoadedCourse / getLoadedExercise / getLoadedLesson`；
  - `reloadContent()`：只重拉轻目录并清空完整课程缓存（后台保存后由 76 请求降为 1 请求）；
  - 同步查询改为 Map：`findCourseSync / findChapterSync / findLessonSync / findExerciseSync / courseStatsSync / siteStats`（`siteStats` 基于目录缓存）。
- 应用代码不再静态导入 `src/content`（`src/content/index.ts` 与 `src/content/courses.ts` 原样保留给 Node 审计 / 同步脚本使用）。
- 页面适配：
  - 目录即可渲染：`HomePage`、`AppLayout`、`DashboardPage`、`StatsPage`、`PlanPage`、`CoursePage`、`LearningMapPage`、`KnowledgePage`、`AdminPage`（后台继续走 `/api/courses` 全量接口）；
  - 需完整课程并按需加载：`ChapterPage`、`PracticePage`、`SpacedReviewPage`、`ReviewPage`（`useCourse` + `PageLoading` 骨架，目录加载中不误判 NotFound）；
  - 抽出 `src/components/exerciseMeta.ts`（`TYPE_META` 纯数据），`ExerciseRunner` 保留再导出兼容；`src/content/difficulty.ts` 类型放宽为结构类型，目录对象直接可用；
  - `ChapterPage` / `CoursePage` / `PracticePage` / `ReviewPage` / `SpacedReviewPage` / `AdminPage` / `SearchPalette` 等页面导入切换到 `contentStore`。
- 搜索：
  - 新增 `src/search/searchClient.ts`：`searchRemote(query, opts)` 先请求 `GET /api/search?q=&limit=`（支持 `AbortSignal`）；失败（无后端）时懒加载一次 `${BASE_URL}builtin/search-index.json` 并复用既有 `searchIndex()`；导出 `prefetchOfflineSearchIndex`、`isBuiltinSearchLoaded`；
  - `SearchPalette.tsx`：只在 `open && query.trim()` 时搜索，120ms 防抖 + `AbortController` 取消旧请求；高亮与空查询快捷入口不变；`src/search/searchIndex.ts` 导出与行为保持不变（`phase2-guards` 继续通过）。

#### 路由 / 图示懒加载与分包（`2daa47a`）

- `src/App.tsx`：14 个页面全部 `React.lazy` + `<Suspense fallback={<PageLoading />}>`；`AppLayout` 留在主包作为首屏外壳。
- `AppLayout.tsx`：`PyodideStatus` 改为 `React.lazy`；`main.tsx` 移除全局 `katex/dist/katex.min.css`（`Markdown.tsx` 已导入，随 Markdown chunk 的 CSS 按需加载）。
- 图示懒加载：
  - `scripts/gen-diagram-groups.mjs` + `scripts/diagram-groups.manifest.json` 生成 `src/components/diagrams/diagramGroups.generated.ts`：270 个外部 kind → `React.lazy(() => import('./XXX').then(m => ({ default: m.ExportName })))`；
  - `DiagramRenderer.tsx` 只保留核心内置 kind（arch / tensor / heatmap / slider 等，来自 `registeredDiagrams.ts`），外部 kind 查 `DIAGRAM_GROUPS` + `<Suspense>` 懒渲染；`DiagramKind` 联合类型 274 个 kind 全覆盖（核心内置 + 270 个懒加载映射 + WebCrawling kind）；
  - `pro/proRegistry.ts`：`PRO_COMPONENTS` 改为名单 + 懒组件；`Markdown.tsx` 的 pro demo、`AttentionWorkbench`、`CrossEntropyLab` 改为 `React.lazy` + 骨架降级；
  - `Markdown.tsx` 保留 `katex` 静态导入与 `CodeBlock`（highlight.js 归 `vendor-hljs` chunk），Phase 1 / Phase 2 守卫要求的源码字面量（`trust: false`、`sanitizeHref(`、`table-scroll`、`role="region"` 等）全部保留。
- `vite.config.ts` `manualChunks` 重写：仅强制合并 `vendor-react`（react / react-dom / scheduler / react-router / react-router-dom / @remix-run）；`vendor-echarts`（含 zrender）、`vendor-codemirror`、`vendor-sqljs`、`vendor-katex`、`vendor-hljs` 各归各；**其余 node_modules 返回 `undefined`**，跟随引用方自然分块，不再有被主入口静态引用的万能 `vendor`；`chunkSizeWarningLimit` 降为 1500。构建后 `dist/index.html` 只 `modulepreload` `vendor-react`。
- 实测首屏 JS（`pnpm budget`）：入口 `index-B5p9NkRK.js` 82,265 + `vendor-react-DGXGCW5q.js` 166,385 = **248,650 字节**（< 1,000,000 字节预算）。

### 批次 ② 持久化升级与草稿治理

#### 后端拆分进度 / 笔记 API（`4ab26f5`）

- 新增 `server/userStore.mjs`：`createUserStore({ dir })`，`USER_DATA_DIR` 环境变量可覆盖目录（默认 `content-data/user/`），分两个文件：
  - `progress.json`：`{ version: 1, revision, updatedAt, data: { mastery, daily, lessons, plan, streakDays, longestStreak, lastActiveDate?, favoriteCourse?, updatedAt?, tombstones? } }`
  - `notes.json`：`{ version: 1, revision, updatedAt, data: { notes, knowledge, tombstones? } }`
  - 校验函数 `validateProgressData` / `validateNotesData`；`atomicWrite`（临时文件 + rename）写入。
- `server/index.mjs` 新增路由：
  - `GET /api/user/state` → `{ progress: Stored | null, notes: Stored | null }`；
  - `PUT /api/user/progress`、`PUT /api/user/notes`：body `{ baseRevision, data }`；`baseRevision` 必须是非负整数且等于当前 revision（文件不存在时为 0），否则 **409** `{ error: 'revision_conflict', progress | notes: Stored }`；数据校验失败返回 400；成功 `{ revision, updatedAt }`。两个分片互不影响。
- 新增 `scripts/test-user-api.mjs`（在独立端口 3199 自起服务 + 临时 `USER_DATA_DIR=.tmp-user-test`，**26 项**）：GET 空、PUT 首次、revision 递增、409 冲突、400 校验、原子写、notes 与 progress 互不影响、无残留临时文件、重启后可读。

#### 客户端同步状态机与无损迁移（`f753f14`）

- 新增 `src/store/stateMerge.ts`（纯函数）：
  - `splitProgress / splitNotes` 拆分分片；`stableStringify / fnv1a / hashProgress / hashNotes` 指纹；
  - `mergeProgress(local, remote)`：`mastery` 按 `lastAttemptAt` 取新（相同取本地）、`lessons` 按 `readAt`、`daily` 按日期取 `attempts` 更大者（`solvedIds` 取并集、`solved` 取较大值）、`plan / streakDays / longestStreak / lastActiveDate` 取 `updatedAt` 更新一侧；`tombstones.resetAt` 之后来自旧侧的 mastery / lessons / daily 记录视为已删除；
  - `mergeNotes(local, remote)`：`notes / knowledge` 按 `updatedAt` 取新；删除墓碑 `tombstones.notes[id] / tombstones.knowledge[id]` 大于记录时间则删除。
- 新增 `src/store/persistence.ts`：
  - 同步元数据 `SYNC_META_KEY = 'knowledge-order:state:v2:sync'`：`{ progress: { revision, hash }, notes: { revision, hash }, lastSyncAt }`；
  - `commit()` 仍同步写 localStorage（真相源 + 离线兜底）并标 dirty → 800ms 防抖 `flush()`：并行 `PUT progress`、`PUT notes`（携带 `baseRevision`）；200 更新 meta；**409** 取回服务端当前分片 → `merge(local, server)` → 写回内存与 localStorage（镜像）→ 以服务端 revision 为 base 重试一次；
  - 网络失败保留 dirty：`online` 事件、下次 commit、30s 定时器重试；无后端时完全静默；
  - `initPersistence()`（`main.tsx` Bootstrap 调用，空闲时执行）：`GET /api/user/state` 失败 → 离线模式；服务端两分片均空且本地有内容 → 首次上传（baseRevision 0，无损迁移、不删 localStorage）；服务端有数据 → 本地自上次同步未改动（hash 等于 meta）时采用更新 revision 的服务端，否则 `merge(local, server)` 后以服务端 revision 上传合并结果；
  - 跨标签页：监听 `storage` 事件（`e.key === STORAGE_KEY`）同步内存态并 `emit()`。
- `src/store/studyState.ts`、`src/types.ts` 配套改动：
  - `AppState.updatedAt?`、`AppState.tombstones?`、`ExerciseMastery.lastReviewAt?`、`DailyStat.solvedIds?`（全部可选，`version` 保持 2）；`normalizeState` 兼容旧数据；
  - `deleteNote` / `deleteKnowledgeEntry` 写墓碑，新建 / 更新清除对应墓碑；`commit()` 标记 `updatedAt` 并通知同步层；
  - `persist()` 捕获 `QuotaExceededError` → 先 `pruneDrafts()` 重试一次 → 仍失败触发 `storage-warning` 事件；
  - 导出 `applyExternalState / setStateChangeHook / normalizeState / STATE_KEY` 供同步层使用。
- `src/components/AppLayout.tsx`：订阅 `useStorageWarning()`，存储配额告警横幅（`role="alert"`，可关闭）；`src/styles/global.css` 配套样式。

#### `resetProgress` 保留笔记 + 草稿聚合 LRU（`465f496`）

- `studyState.resetProgress()`：`commit({ ...emptyState(), plan, knowledge, notes, tombstones: { ...(state.tombstones ?? {}), resetAt: Date.now() } })`，只清 `mastery / daily / lessons / streak`，**笔记与知识库保留**；`resetAt` 墓碑使同步合并时早于该时间的进度记录视为已删除（避免冲突合并把远端旧进度“复活”）；同步层把清空后的 progress 推送到服务端，`notes.json` 不动。
- 新增 `src/store/draftStore.ts`：
  - 单一聚合键 `knowledge-order:drafts:v1`：`{ version: 1, entries: { [key]: { v, t, raw? } } }`；`MAX_ENTRIES = 300`、`MAX_BYTES = 1_500_000`；超限按 `t` 升序（LRU）淘汰最旧；demo 原始字符串以 `{ v: string, raw: true }` 无损保存；
  - 旧键迁移 `migrateLegacyDrafts()`：识别 `knowledge-order:code:*` / `sql:*` / `open:*`（JSON 解析）与 `knowledge-order:demo:*`（尝试 JSON.parse，失败按原始字符串）；先迁移 demo 再迁移练习草稿（超预算时优先保留练习草稿），迁移成功后删除旧键；
  - 配额失败：先淘汰一半最旧条目重试，仍失败只保留当前条目并 `raiseStorageWarning()`；
  - 导出 `getDraft / setDraft / getDraftRaw / setDraftRaw / removeDraft / getDraftKeys / pruneDrafts(ratio) / initDraftStore / resetDraftCache`。
- 新增 `src/store/storageWarning.ts`：`getStorageWarning / subscribeStorageWarning / clearStorageWarning / raiseStorageWarning / useStorageWarning`。
- `studyState.ts` 的 `useLocalDraft` 改走 draftStore（签名不变）；`src/hooks/useDemoRunner.ts` 改用 `getDraftRaw / setDraftRaw`（key 命名保持 `knowledge-order:demo:<lang>:<hash(code)>`）；`main.tsx` 启动时调用 `initDraftStore()`（`requestIdleCallback`，超时 2s 兜底）。

### 批次 ③ Pyodide Web Worker 与判分加固

#### Worker 化、真超时熔断与 PyProxy 安全边界（`e697f0b`）

- 新增 `src/engine/pyodideHelper.ts`：迁出 `HELPER_CODE`、`PANDAS_SETUP_CODE` 与判分 / 导入校验 Python 代码（`_da_judge`、`_da_check_imports`、`_da_import_guard` 等）。
- 新增 `src/engine/pyodideWorker.ts`（Worker 入口）：`importScripts` 依次尝试本地 `${BASE_URL}pyodide/` 与 CDN 加载 `pyodide.js` + `loadPyodide({ indexURL })`；消息协议 `init / run / judge / reset / raw`，阶段文案沿用 `'正在加载 Python 运行时…'`、`'正在加载 numpy / pandas / matplotlib…'`、`'就绪'`、`'加载失败'`；命名空间仍存 `builtins._DA_NAMESPACES`。
- 新增 `src/engine/pyodideWorkerClient.ts`（主线程侧）：
  - 通过 Vite `import PyodideWorker from './pyodideWorker?worker'` 创建单例 Worker（构建产物为 classic worker，`importScripts` 可用；dev 模块 Worker 下 `importScripts` 不可用时 Worker 内退化为动态 `import`）；主线程串行队列（promise 链）；
  - **超时熔断**：`run` 默认 15s、`judge` 默认 30s、`init` 180s、`reset` 10s；到期 `worker.terminate()` 真正中断死循环，所有挂起任务以 `PyodideTaskError(timedOut = true)` 拒绝（文案「执行超时（超过 N 秒），已终止 Python 运行环境，下次运行将重新初始化」），阶段回到「未加载」，队列中后续任务在新 Worker 上自动重新 `init`；Worker `onerror / onmessageerror` 同样拒绝挂起任务并标记「加载失败」；
  - 结果统一由 Python `json.dumps` 字符串 → Worker `JSON.parse` → `postMessage` 纯对象，避免 PyProxy 跨线程泄漏；`raw` 兼容路径若返回值是 PyProxy，`finally` 中 `destroy()`。
- `src/engine/pyodideRunner.ts` 重写为客户端薄封装：保留全部导出（`onPyodideStage / getPyodideStage / isPyodideReady / preloadPython / runPython / judgePython / resetNamespace / normalizePyResult`），新增兼容对象 `getPyodide()`（`runPythonAsync(code)` 供 `verify-viz-browser` 等校验脚本使用）；模块顶层不触碰 `window / document / Worker`，保持 Node 可导入。
- `scripts/phase1-guards.mjs` 增加最小 esbuild 插件把 `*?worker` 导入替换为 stub 类（Phase 1 守卫 31/31 保持不变）。
- `src/engine/hybridRunner.ts`：`runPythonSmart` 将 `timeoutMs` 与 `allowedModules` 透传到 Pyodide 分支。

#### `judgePython` AST 精确判分与 `allowedModules` 校验（`52f3ecc`）

- `_da_judge(user_code, tests, setup_code, allowed_modules)`：
  - 按顶层语句顺序遍历测试脚本：**准备语句**（`import / from ... import / 赋值 / def / class / del / global / nonlocal / pass / 字符串 docstring / 顶层 print(...)`）只执行、不计分；
  - **测试用例**：顶层 `assert`；顶层裸表达式（`eval` 结果为 `False` 或抛异常 → 失败）；顶层复合语句 `for / while / if / with / try / match` 若其子树（不进入嵌套 `def / class / lambda`）含至少一个 `assert` 则整条作为一条用例执行，其中任一 `AssertionError` 或其他异常记为失败；
  - `details` 每条 `{ label: '测试 N', passed, actual? }`；`passed = details.length > 0 && all(passed)`；无任何用例 → `passed = false` 且 `error = '测试脚本中没有可执行的断言'`；
  - 修复用户代码自身赋值 `out`（starterCode 以 `out = ...` 结尾）被末尾表达式回显覆盖为 `None` 的问题。
- `allowedModules` 语义：`undefined` 不限制；`[]` 禁止任何导入；非空列表按 `name === a || name.startsWith(a + '.')` 或 `from <父包> import ...`（`a.startsWith(name + '.')`）允许。
  - 新增 `src/engine/modulePolicy.ts`：`isModuleAllowed(name, allowed)`、`formatAllowedModulesError(allowed, violations)`（中文文案，如「本题仅允许导入模块：math、random；检测到不允许的导入：os」「本题不允许导入任何模块」）、`wrapPythonWithModulePolicy(code, allowed)`（供后端执行路径拼接的 Python 钩子前置代码）；
  - Pyodide 路径：静态 AST 预检（`Import / ImportFrom`、`__import__(常量)`、`importlib.import_module(...)`）+ 运行时临时替换 `builtins.__import__` 钩子（仅约束用户命名空间发起的导入，白名单模块内部及惰性依赖放行；拦截 `eval` 自定义 globals 绕过）；setup 与测试脚本不受限；
  - 后端路径：`judge.ts` 与 `hybridRunner.ts` 用 `wrapPythonWithModulePolicy` 在脚本头部拼入同一套预检与钩子（不改 `POST /api/python/run` 契约）；`ExerciseRunner` 的 `run()` 把 `exercise.allowedModules` 传给 `runPythonSmart`；`judgeCode` 对 `allowedModules: []` 且用户代码有 import 的题返回 `correct: false` 且 `details[0].actual` 含中文提示；
  - 超时错误在 `judgeCode` 中给出单独文案「代码执行超时，已终止 Python 运行环境」。
- 新增 `scripts/e2e-pyodide-worker.mjs`（真实浏览器 + 本地 Pyodide，**46 项**）：Worker 正常执行、命名空间复用、`while True: pass` 在 `timeoutMs = 1500` 下约 1.5s 返回超时且后续正常执行（熔断后自动重启）、顶层 `print` 不计分、循环 / `if` / `with` 内 `assert` 正确计数与失败、裸比较表达式为 False 判失败、空测试判失败、`allowedModules` 拒绝 `os` / 允许 `math` / `[]` 拒绝一切导入、「返回 Python 结果值」兼容层。

### 批次 ④ 复习与打卡算法修复（`b38626c`）

- `src/store/studyState.ts` `recordAttempt`：
  - 未到期提交（`nextReviewAt > now`）**不重排**：`reviewStage / nextReviewAt / reviewCount` 保持不变，不写 `lastReviewAt`，`daily.reviews` 不增；
  - 到期提交（`nextReviewAt <= now`）才 `scheduleNext(...)` 推进 / 回退阶段，并写 `ExerciseMastery.lastReviewAt = now`；首次作答沿用 `scheduleFirst(...)`；
  - `daily.solved`：仅在 `correct && !solvedIds.includes(id)` 时 +1 并写入 `solvedIds`；答错不计；当天先错后对首次答对 +1；同日重复答对不重复计；旧记录无 `solvedIds` 时保留原 `solved` 作为基线。
- `src/store/reviewScheduler.ts`：
  - `todayReviewStats(mastery, now = Date.now())`：`reviewedToday` 改为统计 `lastReviewAt` 落在今天的记录（旧数据无 `lastReviewAt` 记为 0）；`due` 口径不变；
  - `upcomingLoad(mastery, days = 7, now = Date.now())`：按本地日历日分桶（`setHours(0,0,0,0)` + `setDate(getDate() + i)`，避免 `+ i * DAY_MS` 跨夏令时 / 跨午夜错位）；`i === 0` 统计 `t < dayEnd`（含逾期与今天到期），其余 `[dayStart, dayEnd)`；标签 `今天 / 明天 / M/D`。
- `effectiveStreak(s, now = new Date())`（`studyState.ts` 新增导出）：`lastActiveDate` 为今天或昨天返回 `streakDays`，否则返回 0；**不改写存储值**（`touchStreak` 下次答题时仍按原规则重置为 1）；`longestStreak` 不变。
- UI 全部改用 `effectiveStreak(state)`：`AppLayout.tsx`（侧栏概览与顶栏徽标）、`HomePage.tsx`、`DashboardPage.tsx`、`PlanPage.tsx`、`StatsPage.tsx`。
- `src/types.ts`：`ExerciseMastery.lastReviewAt?: number` 新增可选字段。

### 批次 ⑤ 守卫、e2e 与体积预算（本批次）

- 新增 `scripts/phase3-guards.mjs`（**90 项**，接入 `pnpm run audit`）：
  - esbuild 打包纯逻辑并在 Node 中执行（`studyState` / `reviewScheduler` / `stateMerge` / `draftStore` / `storageWarning` / `modulePolicy`，mock `localStorage` 支持配额模拟）；
  - 复习调度：首次答对入队、未到期重复提交不变、到期答对 / 答错阶段与 `reviewCount` 变化、`lastReviewAt` 仅到期写入、`reviews` 只计到期复习、`isDue`；
  - `daily.solved`：答错不计、先错后对计 1、重复不重复计、另一题 +1、旧记录基线保留；
  - `effectiveStreak`：今天 / 昨天 / 前天 / 缺 `lastActiveDate` / 跨年，且不改写存储值；
  - `upcomingLoad`：固定 22:00 下 `[2, 1, 1, 1, 0]`、标签 `今天 | 明天 | 12/22 | 12/23 | 12/24`、跨月 `11/30 → 12/2`；`todayReviewStats` 只认 `lastReviewAt`；
  - `stateMerge`：`stableStringify / fnv1a / hashProgress`、mastery / lessons / daily / plan / streak 合并、`resetAt` 墓碑、`mergeNotes` updatedAt / 墓碑 / 重建 / 裁剪；
  - `draftStore`：聚合读写、demo 原始字符串、只写聚合键、`removeDraft`、旧键迁移 4 条无损且幂等、LRU 305 → 300、配额降级（淘汰一半）与持续失败触发 `storageWarning`、`pruneDrafts(0.5)`；
  - `modulePolicy`：`isModuleAllowed` 边界（`math.sqrt` ⊂ `['math']`、`[]`、前缀、父包）、错误文案、`wrapPythonWithModulePolicy`；
  - `resetProgress` 运行时：笔记保留、mastery 清空；
  - 静态断言：`App.tsx` 14 个 `lazy(` + `Suspense` 且无静态页面导入；`vite.config.ts` 无 catch-all `return 'vendor'`、含 `vendor-react`；应用代码不导入 `src/content`；`contentStore` Map / `loadCourse` / `useCourse` / in-flight 去重；`Markdown.tsx` 无 pro 静态导入、懒加载 `AttentionWorkbench / CrossEntropyLab`；`DiagramRenderer` 走 `diagramGroups.generated + Suspense + DIAGRAM_GROUPS[kind]`；`diagramGroups.generated.ts` 自动生成头、kinds = 274 / groups = 270 / 无遗漏与陈旧 / 270 条全部 `React.lazy`；`proRegistry`；`studyState` `effectiveStreak / lastReviewAt / solvedIds`；5 个 UI 文件不再读 `state.streakDays` 且使用 `effectiveStreak(`；`reviewScheduler` 使用 `setHours(0,0,0,0)` 与 `m.lastReviewAt` 且无 `now + i * DAY_MS`；`draftStore` 与 `useDemoRunner` 走 `setDraftRaw`；`pyodideRunner` 去掉注释后无 `window/document` 且导出 `getPyodide`；`pyodideWorkerClient` 使用 `?worker` + `terminate` 熔断；`pyodideWorker` 加载 `pyodide.js` 并执行 `HELPER_CODE / PANDAS_SETUP_CODE`；`judge / hybridRunner / ExerciseRunner` 接入 `allowedModules`；`main.tsx` 调用；`persistence` 的 `SYNC_META_KEY / doInitialSync / 409 / pushWithMerge`；服务端文件与路由；`package.json`；`searchClient`。
- 新增 `scripts/bundle-budget.mjs`（`pnpm budget`）：解析 `dist/index.html` 的入口脚本与 `modulepreload` JS，统计原始字节并断言 `< 1,000,000`；输出体积表。当前结果 `vendor-react 166,385 + index 82,265 = 248,650 字节 ✓`。
- 新增 `scripts/e2e-phase3.mjs`（`pnpm test:phase3`，playwright-core + 本机 Chrome，**50 项**）：
  - **A. 生产构建预览**（自起 `vite preview` 于 4181）：首屏 JS 传输总量 273,516 字节 / 8 个脚本（< 1 MB）；首屏只有入口 + vendor-react + 少量首屏依赖，无 echarts / codemirror / katex / hljs / sqljs；首屏内容请求只有目录 1 次（`/builtin/catalog.json`）；不请求任何课程 JSON；首页 74 张课程卡片与侧栏「课程 74 门」来自目录；进入章节按需加载 `python.json` 恰好 1 次 + `Markdown` chunk + `vendor-katex`，正文渲染成功；`/dashboard` 按需加载 `vendor-echarts`；
  - **B. 离线 dev**（无后端，Vite 5175）：首页 `/api/catalog` 1 次、`/api/courses*` 0 次、`/api/user/state` ≤ 1 次、`/builtin/catalog.json` 1 次、无课程 JSON、无 echarts / codemirror / katex / sql.js；章节页只取 1 个课程 JSON、侧栏 74 门仍完整（11 个学科分组）；搜索 Ctrl+K「Pandas」走 `/api/search` 失败 → 懒加载 `builtin/search-index.json` 返回 28 条并高亮；草稿迁移（4 个旧键 → 聚合键，值含 demo 原始字符串无损，旧键清理）；草稿 LRU（500 个旧键 → 保留 300 条且键值一一对应，旧键清理）；复习 / 打卡 UI（`page.clock` 固定 2026-12-20 22:00）：今日待复习 2 / 已复习 1 / 队列 5、负荷 `2,2,1,0,0,0,0` 标签 `今天|明天|12/22|12/23`、侧栏 / 顶栏 / 首页 / 统计页显示连续 0 天而存储 `streakDays` 仍为 9、历史最高 12 保留；通过应用同一 `studyState` 模块实例提交：未到期不变不写 `lastReviewAt`，到期答对阶段升到 2、`reviewCount = 3`、写入 `lastReviewAt`，页面实时更新为待复习 1 / 已复习 2；
  - **C. 在线持久化**（脚本自起 Express 3001 + 临时 `USER_DATA_DIR=.tmp-user-phase3`）：首次连接自动上传本地 progress 与 notes（revision 1）、不删 localStorage；清空 localStorage 刷新后从服务端恢复（dailyGoal 33、笔记）；改计划 44 → 自动同步 revision 2 → 刷新保留；`/stats`「清空记录」→ 本地进度清空、笔记保留，服务端 progress revision 递增且 mastery 为空、notes 仍保留；模拟另一端写入 revision+1 后本地 `updatePlan(47)` → 409 合并远端 mastery + 本地新计划并以服务端 revision 重试成功；旧键 `data-academy:state:v2` 迁移到新键并清理、自动上传（dailyGoal 42 / streakDays 7 / mastery）；页面无未捕获异常。
- `package.json`：`audit` 追加 `node scripts/phase3-guards.mjs`；新增 `"test:phase3": "node scripts/e2e-phase3.mjs"`、`"test:user-api": "node scripts/test-user-api.mjs"`、`"budget": "node scripts/bundle-budget.mjs"`。

## 二、构建产物体积前后对比

### 首屏 JS（`dist/index.html` 入口 + `modulepreload`）

| 指标 | Phase 2 末（基线） | Phase 3 末 | 变化 |
| --- | ---: | ---: | ---: |
| 入口 `index-*.js` | 20,157,034（19.22 MiB） | 82,265 | -99.6% |
| `vendor-react-*.js`（modulepreload） | —（原 `vendor-*.js` 738,023） | 166,385 | — |
| 原 `vendor-*.js`（react + router + katex + hljs） | 738,023 | 已拆分 | — |
| `vendor-echarts-*.js`（原预载，现懒加载） | 917,628 | 1,145,857 | 移出首屏 |
| `vendor-codemirror-*.js`（原预载，现懒加载） | 481,590 | 488,559 | 移出首屏 |
| `vendor-sqljs-*.js`（原预载，现懒加载） | 46,957 | 40,437 | 移出首屏 |
| `vendor-katex-*.js`（新独立 chunk，懒加载） | （含于 vendor） | 261,602 | 移出首屏 |
| `vendor-hljs-*.js`（新独立 chunk，懒加载） | （含于 vendor） | 75,085 | 移出首屏 |
| **首屏 JS 合计（原始字节）** | **22,341,232（21.3 MiB）** | **248,650（242.8 KiB）** | **-98.9%** |
| 首屏 CSS | 408,108（index 377,854 + vendor 30,254） | 83,983（`index-CBr0eg1J.css`；`Markdown` CSS 166,635、`vendor-katex` CSS 30,254 等懒加载） | -79.4% |
| `dist/assets/*.js` 全部 chunk（66 个） | 22,341,232（5 个文件） | 3,748,409（66 个文件） | 课程内容移出 JS 到静态 JSON |

> 注：`vendor-echarts` 变大是因为原 catch-all `vendor` 中的 zrender / tslib 等依赖现归入其自身 chunk；`vendor-sqljs` 略小是打包边界变化。以上均不在首屏。

### 首屏实际传输（`vite preview` 构建产物，e2e 实测）

| 脚本（按需或入口） | 字节 |
| --- | ---: |
| `assets/index-B5p9NkRK.js` | 82,265 |
| `assets/vendor-react-DGXGCW5q.js` | 166,385 |
| `assets/HomePage-BQ-bnM7h.js` | 19,139 |
| `assets/pyodideWorkerClient-D0u0HKYs.js` | 2,520 |
| `assets/pyodideRunner-BhBejqKk.js` | 1,600 |
| `assets/PyodideStatus-BeWTk9Yt.js` | 722 |
| `assets/usePyodideStage-DX7nhwAg.js` | 491 |
| `assets/exerciseMeta-TiD6LtfL.js` | 394 |
| **合计（8 个脚本）** | **273,516** |

`pnpm budget` 只统计 `index.html` 直接引用（入口 + modulepreload）的 2 个文件：**248,650 < 1,000,000 ✓**。

### 主要懒加载 chunk（按需，不在首屏）

| 文件 | 字节 | 加载时机 |
| --- | ---: | --- |
| `vendor-echarts-*.js` | 1,145,857 | 首页大屏 / 统计页图表 |
| `vendor-codemirror-*.js` | 488,559 | 练习页代码编辑器 |
| `vendor-katex-*.js` + `vendor-katex-*.css` | 261,602 + 30,254 | 章节 Markdown（公式） |
| `PaperDiagrams-*.js` | 226,537 | 对应图示 kind 首次渲染 |
| `DeepLearningDiagrams-*.js` | 137,845 | 同上 |
| `Markdown-*.js` + `Markdown-*.css` | 97,124 + 166,635 | 章节正文 / 题目解析 |
| `vendor-hljs-*.js` | 75,085 | 代码块高亮 |
| `GuppyProjectPage-*.js` | 73,824 | Guppy 项目页 |
| `QuantDemos-*.js` | 70,402 | 量化 pro demo |
| `judge-*.js` | 41,573 | 练习判分 |
| `vendor-sqljs-*.js` | 40,437 | SQL 练习 |
| `DashboardPage-*.js` / `ChapterPage-*.js` / `ExerciseRunner-*.js` / `AdminPage-*.js` / `StatsPage-*.js` | 25,563 / 16,401 / 15,044 / 16,975 / 7,379 | 对应路由 |
| `pyodideWorker-*.js` | 20,855 | Pyodide 首次运行 |

### 静态内容资产（`dist/builtin/`，非 JS，不计入首屏预算）

| 资产 | 字节 | 说明 |
| --- | ---: | --- |
| `builtin/catalog.json` | 636,210 | 轻目录（74 门课 / 404 章 / 1,298 节 / 5,814 题元数据） |
| `builtin/search-index.json` | 19,049,002 | 离线搜索全文索引（仅离线首次搜索懒加载；dev / preview 走 gzip，约 5 MB） |
| `builtin/courses/*.json`（74 个） | 21,421,396 | 与 `content-data/courses/` 同源，按需加载 |
| 合计 | 41,106,608 | 使 `dist` 总体积增至 77,599,614 字节（含既有 `dist/pyodide/` 29,517,059） |

## 三、请求数对比

| 场景 | Phase 2 末 | Phase 3 末 |
| --- | --- | --- |
| 启动内容请求（有后端） | **76** 个：`/api/domains` + `/api/courses` + 74 × `/api/courses/:id`（无 in-flight 去重，dev StrictMode 实发 152 个） | **1** 个：`/api/catalog`（636 KB） |
| 启动内容请求（无后端 / 离线） | 同上 76 个全部失败（页面显示错误） | `/api/catalog` 失败 1 次 → `/builtin/catalog.json` 1 次；`/api/user/state` 探测 ≤ 1 次（失败后静默离线）；首页无课程 JSON |
| 进入课程章节 | 0（内容已在首屏 JS 中） | +1 个课程 JSON（`/api/courses/:id` 或 `/builtin/courses/:id.json`）+ 该章用到的 Markdown / 图示 chunk |
| 后台保存课程后刷新目录 | 76 个（`reloadContent` 重拉全部） | 1 个（只重拉 `/api/catalog`） |
| 搜索 | 全量内存索引（随主包内置，0 请求） | 在线 `/api/search?q=` 每次 1 个；离线首次搜索懒加载 1 次 `/builtin/search-index.json` |
| 进度 / 笔记保存 | 仅 localStorage，无请求 | 变更后 800ms 防抖 → 最多 2 个 PUT（`/api/user/progress`、`/api/user/notes`）；409 时合并后重试 1 次 |

## 四、最终验证命令与输出

以下命令在最终提交状态重新执行并通过：

```text
$ pnpm typecheck
$ tsc -b --noEmit
（通过，无输出）

$ pnpm build
✓ built in 8.24s
（无 chunk 体积告警；最大 chunk vendor-echarts 1,145.86 kB < chunkSizeWarningLimit 1500）

$ pnpm run audit
✓ 内容校验通过（id 唯一、必填字段齐全）
✓ 题目体检通过（解析齐全、答案合法）
✓ B5 双数据源一致：74 门课程 / 74 份 JSON / 404 章，章节 courseId 全部匹配
Phase 1 守卫：31 通过，0 失败
Phase 2 守卫：64 通过，0 失败
Phase 3 守卫：90 通过，0 失败

$ pnpm budget
首屏 JS（index.html 入口 + modulepreload）：
  assets/vendor-react-DGXGCW5q.js                          166385 字节  (162.5 KiB)
  assets/index-B5p9NkRK.js                                  82265 字节  (80.3 KiB)
  合计                                                     248650 字节  (242.8 KiB)
预算上限：1000000 字节
✓ 首屏 JS 在预算内：248650 < 1000000

$ pnpm test:user-api
结果：26/26 通过

$ pnpm test:api          # 需先运行 node server/index.mjs（127.0.0.1:3001）
结果：11/11 通过

$ node scripts/security-guards.mjs   # 需先运行 node server/index.mjs
安全守卫：28 通过，0 失败

$ node scripts/e2e-nav-group.mjs     # 需 dev server（5175）
结果：28/28 通过

$ node scripts/e2e-knowledge.mjs http://127.0.0.1:5175
结果：15/15 通过

$ node scripts/e2e-phase2.mjs        # 需 dev server（5175，无后端）
Phase 2 端到端回归：112/112 通过

$ node scripts/e2e-migrate.mjs       # 需 dev server（5175）
结果：10/10 通过

$ node scripts/e2e-pyodide-worker.mjs  # 需 dev server（5175）
Pyodide Worker 端到端：46/46 通过

$ node scripts/e2e-platform.mjs      # 需 dev server（5175）+ 后端（3001）
结果：17/17 通过

$ pnpm test:phase3                   # 脚本自起 vite preview(4181) 与临时后端(3001, USER_DATA_DIR=.tmp-user-phase3)
Phase 3 端到端：50/50 通过
```

批次验证汇总：

| 批次 / 测试 | 结果 |
| --- | --- |
| 批次 ① `phase1-guards` / `phase2-guards` / `test:api` / `security-guards` | 31/31、64/64、11/11、28/28 |
| 批次 ① `e2e-nav-group` / `e2e-knowledge` / `e2e-phase2` | 28/28、15/15、112/112 |
| 批次 ② `scripts/test-user-api.mjs` | 26/26 |
| 批次 ② `e2e-migrate` / `e2e-phase2` / `e2e-platform` / `e2e-knowledge` | 10/10、112/112、17/17、15/15 |
| 批次 ③ `scripts/e2e-pyodide-worker.mjs` | 46/46 |
| 批次 ④ `phase2-guards` / `e2e-migrate` / `e2e-phase2` / `e2e-platform` | 64/64、10/10、112/112、17/17 |
| 批次 ⑤ `phase3-guards` / `bundle-budget` / `e2e-phase3` | 90/90、248,650 < 1,000,000、50/50 |
| 回归 `e2e-nav-group` / `e2e-knowledge` / `e2e-migrate` / `e2e-pyodide-worker` / `e2e-platform` | 28/28、15/15、10/10、46/46、17/17 |

> 说明：`test:api`、`security-guards`、`e2e-platform` 依赖本地 Express（`node server/index.mjs`，端口 3001）；带持久化测试的回归使用临时 `USER_DATA_DIR=.tmp-user-*` 隔离，结束后清理，未污染 `content-data/user/`。浏览器 e2e 依赖 Vite dev server（`http://127.0.0.1:5175`，`e2e-phase3` 可用参数覆盖 base）；`e2e-phase3` 自起 `vite preview`（4181）与临时后端（3001）。

## 五、与原报告的出入与设计说明

1. **轻目录体积**：计划预估 ~506 KB，实测 `catalog.json` 为 **636,210 字节**（JSON 含全部章节 / 小节标题与题号元数据），仍远小于 21 MB 全量内容；`builtin/search-index.json` 为 **19,049,002 字节**（不是计划预估的 ~6 MB），因此离线全文搜索首次需下载约 19 MB（dev / preview gzip 后约 5 MB），已通过「仅离线首次搜索懒加载 + dev 后台预热」规避首屏影响。
2. **`dist` 总体积增大**：`dist/builtin/` 静态资产 41.1 MB（catalog + search-index + 74 份课程 JSON，与 content-data 同源）使 `dist` 总计约 77.6 MB；这些是非 JS 的按需静态资产，不影响首屏 JS 预算与首屏请求数。`verify-*` / `content-audit` 等 Node 脚本仍打包 `src/content/index.ts`，未受影响。
3. **`daily.solved` 兼容语义**：旧记录无 `solvedIds` 时，原 `solved` 数值保留为基线，新答对首次计入时在其上 +1；`e2e-phase2` 注入的 `solved: 7` 原样显示（目标提示仍为 43）。
4. **`lastReviewAt` 与「今日已复习」**：只有到期复习（`nextReviewAt <= now`）才写 `lastReviewAt` 并计入 `daily.reviews` / `todayReviewStats.reviewedToday`；旧数据无 `lastReviewAt` 时已复习数记为 0（不再用 `lastAttemptAt + reviewCount > 0` 推断）。
5. **`effectiveStreak` 不改写存储值**：仅在读取层衰减（今天 / 昨天有记录 → `streakDays`，否则 0），`e2e-migrate` 断言的存储 `streakDays === 7` 保持不变；老数据缺 `lastActiveDate` 时 UI 显示 0 天、`longestStreak` 仍展示。
6. **`allowedModules` 语义**：`undefined` 不限；`[]` 禁止一切导入（当前数据中有 78 道代码题声明 `allowedModules`，其中 52 道为 `[]`）；非空按模块 / 前缀 / 父包规则允许。静态 AST 预检 + 运行时 `__import__` 钩子双层执行；后端路径不改 `POST /api/python/run` 契约，而是用 `wrapPythonWithModulePolicy` 在脚本头部拼入同一套钩子。
7. **内容侧发现（未修改内容）**：`cs146s-w1` 的 `cs146s-w1-l3-e6` 声明 `allowedModules: ["json"]`，但参考答案使用 `import json, re`，开启校验后会因 `re` 不在白名单被判违规；按「不改课程正文与 `content-data/courses/*.json`」约束，留待 Phase 4 内容修正（改为 `["json", "re"]` 或调整参考答案）。
8. **`judgePython` 额外修复**：用户代码自身赋值 `out`（starterCode 以 `out = ...` 结尾）时，不再被末尾表达式回显覆盖为 `None`；顶层 `print(...)` 只作为准备语句、不计为通过用例；裸表达式为 `False` 判失败；无任何用例判失败并提示「测试脚本中没有可执行的断言」。
9. **Worker 构建与 dev 兼容**：Vite `?worker` 默认产出 classic worker（`importScripts` 可用）；dev 模块 Worker 下 `importScripts` 不可用时 Worker 内退化为动态 `import`。`phase1-guards.mjs` 增加 `?worker` stub 插件，保持 31/31。
10. **同步层「本地真相源」**：`commit()` 始终先写 localStorage；服务端仅在 409 合并后写回本地镜像；首次连接服务端为空时自动上传本地状态但不删 localStorage；无后端时完全静默（`/api/user/state` 探测 1 次失败后缓存离线状态）。跨标签页通过 `storage` 事件同步。
11. **草稿迁移顺序**：先迁移 `knowledge-order:demo:*` 再迁移练习草稿（`code / sql / open`），超预算时按 LRU 优先淘汰最旧的 demo；迁移成功后删除旧键。快速连续写入（500 个旧键）时 Chrome `localStorage` 遍历顺序并非插入顺序，测试只断言保留条数与键值一一对应，不断言具体幸存键。
12. **修复 e2e 中的 Vite HMR 模块实例问题**：dev 环境下文件热更新后模块 URL 带 `?t=` 查询串，`page.clock.install` 下 `performance.getEntriesByType('resource')` 为空，因此 `e2e-phase3` 改为在 Node 侧监听请求 URL 并复用应用同一模块实例（`recordAttempt` / `updatePlan` 能驱动 UI 与同步层实时更新）。
13. **复习 / 打卡预测标签**：`upcomingLoad` 标签为 `今天 / 明天 / M/D`，`i === 0` 包含逾期（与旧语义一致）；跨月日期（如 11/30 的「今天|明天|12/2」）按本地日历日计算。
14. **图示生成脚本**：`scripts/gen-diagram-groups.mjs` 与 `scripts/diagram-groups.manifest.json` 为生成 `diagramGroups.generated.ts` 的来源；`phase3-guards` 校验 `DiagramKind` 274 个 kind 全覆盖（核心内置 + 270 懒加载映射 + WebCrawling kind）、无陈旧条目。

## 六、未做事项（Phase 4）与遗留

- **Phase 4（按 CLAUDE.md / 计划不在本阶段）**：74 门课的「主线 / 专题 / 速通」元数据与等价跳过关系、Python 与 AI 学习路径；主攻方向（`python-track`、`ml`、`ai` 含 `llm-a1`、`ai-automation`、`papers`、`ai-se`）内容扩写；正文标题层级重排、Hint 阶梯、薄弱点专练、自由演练场、每课速查卡。
- **离线全文搜索**：首次离线搜索需下载 `builtin/search-index.json`（19.0 MB，gzip ~5 MB）；后续可考虑按课程分片或缩减索引字段。
- **`dist/builtin/` 是构建时快照**：修改 `content-data/courses/*.json` 后需重新 `pnpm build` 才会更新离线兜底资产（dev 模式按 mtime 实时重建）。
- **内容元数据待修**：`cs146s-w1-l3-e6` 的 `allowedModules` 与参考答案不一致（见第五节第 7 条），留待 Phase 4 内容批次处理。
- **`content-data/user/`**：为运行时用户数据目录（`USER_DATA_DIR` 可覆盖），默认位于 `content-data/user/`；本次验证全部使用临时目录并已清理，未在仓库中生成用户数据文件。
