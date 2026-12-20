# Phase 1 完成报告（P0 止血与安全修复）

- 完成日期：2026-12-20
- 范围：`docs/AUDIT_REPORT.md` 的 Phase 1 与「一、致命 Bug、内容损坏与安全隐患（B1~B12、S1）」
- 明确未做：Phase 2~4 的 UI 重构、性能架构改造、内容扩写；学习进度持久化仍保持现有 localStorage 结构（Phase 3 再迁移到 Express + 本地文件）。
- 相关提交：
  - `4c13eee` fix(security): restrict CORS, validate course ids, and harden local runner
  - `313554a` fix(content): repair corrupted LaTeX, demo metadata, and prerequisites
  - `a66b031` fix(content): reconcile built-in and JSON course sources
  - `d7866f2` fix(ui): repair retry, feedback freeze, sidebar visibility, and judging edge cases
  - `22b340c` feat(engine): route heavy Python demos and exercises to local backend
  - `dd28795` fix(content): escape remaining Excel cell-reference dollars
  - `26a7445` test(audit): add Phase 1 content and judging regression guards

## 一、修复清单

### S1 后端安全、路径穿越、子进程环境与 Markdown XSS（`4c13eee`）

- **CORS 白名单**：`server/index.mjs` 用 `cors({ origin })` 替代无限制 `cors()`；允许无 Origin（同源/curl）及本机 `localhost`/`127.0.0.1`（dev 5173、preview 4173、3001，可用 `ALLOWED_ORIGINS` 覆盖）；外站 Origin 与预检返回 403。
- **Host 头校验**：仅允许 `localhost`/`127.0.0.1`，作为 DNS rebinding 的纵深防御。
- **课程 id 校验与路径穿越封堵**：新增 `assertValidCourseId`（`^[a-z0-9][a-z0-9_-]{0,99}$`），覆盖 `readCourse`/`writeCourse`/`deleteCourse` 及所有 `:id` 路由，非法 id 返回 400；路径拼接使用 `resolve` 并断言位于 `COURSES_DIR` 内。
- **子进程环境变量最小化**：`server/pythonRunner.mjs` 新增 `buildChildEnv()` 白名单（保留 Windows 运行必需变量与渲染/HF/torch 缓存变量），不再 `...process.env`；`server/modelService.mjs` 复用同一白名单。
- **备份与写入优化**：`GET /api/backups` 仅返回 `name`/`size` 元信息（`statSync().size`，不再整文件读入）；`deleteCourse` 只重命名生成一份 `-deleted-<stamp>.json`；`atomicWrite` 使用唯一临时文件名并在失败时清理。
- **Markdown 安全**：新增 `src/utils/markdownSafety.ts`（`escapeHtml` / `sanitizeHref`）；`Markdown.tsx` 的 KaTeX 设置 `trust: false`，异常兜底改为 HTML 转义；链接仅放行 `http:`/`https:`/`mailto:`/`#`/相对路径，拒绝 `javascript:`/`data:`/`vbscript:`，安全链接带 `rel="noopener noreferrer"`。
- **验证**：`node scripts/security-guards.mjs` **28/28 通过**；`pnpm test:api` **11/11 通过**。

### B7 LaTeX 转义损坏与货币/单元格 `$`（`313554a`、`dd28795`）

- 批量修复脚本：`scripts/maintenance/phase1-content-fix.mjs`（默认 dry-run，支持 `--apply` 与 `--only=ts,json,b9,prereq,currency,b5`，打印修改前后 diff 抽样）。
- **TS 源码 LaTeX 修复 90 处**：
  - `llm-a1-c13.ts`(1)、`llm-a1-c15.ts`(3)、`quant-xquant/c1.ts`(1)、`c3.ts`(15)、`c5.ts`(46)、`c10.ts`(4)、`paper-theory2.ts`(3)、`quant/quant-math.ts`(7) 单反斜杠改为双反斜杠；
  - `llm-b4b.ts` 9 处字面退格字符 `\x08+oxed` 还原为 `\\boxed`；
  - `quant/quant-backtest.ts` 1 行字面 Tab 损坏公式还原为 `\tau` / `\le`。
- **JSON 唯一源课程控制字符修复 235 个**：`airflow-data-engineering` 7、`ml-deep-learning` 176、`ml-engineering` 40、`ml-math` 7、`python-llm-applications` 5。
- **货币/Excel 单元格 `$`**：首轮脚本转义 16 组 / 23 处（excel.ts、ai-auto-m5.ts、llm-a1.ts、llm-b3.ts、llm-b3-extra.ts、cs146s/w1.ts）；随后新增的 `$` 检测器又发现 Excel 3 组 / 5 处（`excel.ts` 条件格式常见错误 3 处、`excel-extra.ts` 混合引用与引用四形态各 1 处），在 `dd28795` 中补修并重刷 `excel.json`。最终共 **19 组 / 28 处**。
- `Markdown.tsx` 的 `parseInline` 增加 `\$` 字面量支持，使转义后的 `\$` 稳定渲染为 `$` 而不触发 KaTeX。
- **验证**：`pnpm run audit` 中 B7 控制字符检查 0 问题、货币/单元格 `$` 检查 0 问题；`phase1-guards` 校验 `\$` 与合法公式渲染。

### B8 4 空格 / Tab 缩进代码块（`313554a`）

- 在 `src/components/Markdown.tsx` 的 `parseBlocks` 中增加 CommonMark 风格缩进代码块识别（顶层 `4` 空格或 `\t` 开头，先于标题/列表/段落处理），去除一层缩进并保留内部空行；列表续行（`- 项\n  续行`）不被误判。
- 选择在渲染器层修复，不修改 TS 模板字符串源，统一覆盖 TS 与 JSON 内容。
- 实测扫描涉及 **134 个知识点 / 38 个章节文件**（见「与原报告的出入」）。

### B9 错位 demo.lang / demo.code（`313554a`）

- 修复 26 个错位 demo：`financial-statements` 18、`dbt-analytics-engineering` 5、`causal-inference` 3；由 `{ lang: 中文说明, code: 标题 }` 还原为 `{ title: 原标题, lang: 'text', code: 原说明 }`。
- `LessonView.tsx` / `LessonView.css` 对 `lang === 'text'` 渲染静态文本块，不再显示可编辑 CodeEditor 与「▶ 运行」按钮。
- 全站 955 个 demo 的 `lang`/`code`/`title` 已由 `pnpm run audit` 校验通过。

### B11 前置课程 ID（`313554a`）

- `content-data/courses/ml-math.json`：`prerequisites` 改为 `[]`。
- `content-data/courses/ml-python-data.json`：`prerequisites` 改为 `["python"]`。
- 全站 74 门课程 `prerequisites` 均为已存在课程 id（audit 校验通过）。

### B5 TS 与 JSON 双数据源对齐（`a66b031`）

- `scripts/sync-content.mjs` 生成章节时写入 `courseId: c.id` 与 `order: i + 1`，保留 `createdAt` 等元数据。
- 方向核实与回写：
  - `llm-a1` 以 TS 为准：JSON 由 12 章 / 34 节 / 188 题同步为 **16 章 / 44 节 / 313 题**，新增章节无丢失；
  - `viz`、`deep-learning`、`llm-b1` 的 JSON 侧是已修复换行版本，先将 13 个字段回写 TS 源（`viz` 3 处 `referenceAnswer`、`deep-learning` 8 处 `question`、`llm-b1` 1 题 `starterCode`/`answer` 共 2 字段），再统一同步；
  - 全量重刷 74 份 `content-data/courses/*.json`，404 章 `courseId` 全部匹配、`order` 连续；JSON 唯一源的基础课程 diff 仅 `courseId`/`updatedAt`。
- `pnpm run audit` 的 B5 检查：74 门课程 / 74 份 JSON / 404 章，章节 `courseId` 全部匹配，0 漂移。

### B1/B2/B3/B6/B10/B12 与 Hooks 顺序（`d7866f2`）

- **B1 侧边栏静默丢课**：`DomainNavGroup.tsx` 不再 `continue` 丢弃无 `seriesId` 的课程，将其归入末尾「其他课程」分组；`financial-statements`、`ml-transformer-llm`、`ml-llm-applications` 均可见；`scripts/e2e-nav-group.mjs` 增加回归断言。
- **B2「再试一次」失效**：`ExerciseRunner.tsx` 重试时同时 `setResult(null)`、`setShowAnswer(false)` 并递增 `attemptKey`，作答区解除锁定并重挂载；清理无效 `useEffect` 逻辑。
- **B3 答完冻结展示解析**：
  - `SpacedReviewPage.tsx` 提交后固定当前题展示反馈/解析，点「下一题」再切题，最后一题可完成本轮；
  - `PracticePage.tsx` 反馈期间冻结当前可见列表，显式切题后再按最新 `mastery` 刷新；补充「← 返回本章知识点」链接并在 `courseId/chapterId` 变化时重置状态；
  - `ReviewPage.tsx` 保持当前题快照渲染反馈，点上一题/下一题时再按最新错题列表切换。
- **B6 零行 SQL 判分**：`sqlRunner.ts` 的 `probeColumns` 用 `db.prepare(sql).getColumnNames()`（`finally` 中 `stmt.free()`）在 `db.exec()` 返回空数组时补齐列名；`judgeSql` 可正常比对 0 行结果；`ExerciseRunner.tsx` 的 `SqlAnswer` 在 0 行时保留列头。`sql-4-x8` 参考查询本身合法返回 0 行，补标 `allowEmpty: true`（`sql.json` 同步更新）。
- **B10 填空 `//` 漏洞**：`judge.ts` 抽出 `parseRegexBlank(candidate)`，仅当形如 `/pattern/flags`、pattern 非空、flags 合法且可编译时按正则处理，`//` 等回退字面量比较；`judgeFill` 与 `ExerciseRunner.tsx` 的 `answerText()` 复用该函数，错误答案 `expected` 可显示 `//`。
- **B12 后台 JSON 编辑器回弹**：`AdminPage.tsx` 为 JSON tab 增加独立 `jsonText` 状态；输入时保留原始文本并尝试解析，合法才同步 `draft`，非法仅提示错误不回滚；保存前校验 JSON 有效性。
- **Hooks 顺序**：`ExerciseRunner.tsx` 的 `SqlAnswer` 将早退判断移出条件 Hook 调用路径（外层检查 + 内层组件）。
- **验证**：`.tmp-check-b3.mjs` **17/17**、`.tmp-e2e-b3.mjs` **26/26**、`node scripts/e2e-nav-group.mjs` **27/27**。

### B4 重型 Python 库混合执行（`22b340c`）

- 路由：`src/engine/hybridRunner.ts` 扩展 `BACKEND_ONLY_PACKAGES`（新增 `sklearn`、`scipy`、`pydantic`、`joblib`、`requests`、`airflow` 等）；`stripPythonStringsAndComments` 在判断前剥离字符串与注释，避免把示例文本里的 `from airflow import DAG` 误判为真实依赖。
- 演示：`src/hooks/useDemoRunner.ts` 改用 `runPythonSmart` / `toRunResult`，`biz` 数据集通过 `setupCode` 传入；Pyodide 仍负责 numpy/pandas/matplotlib。
- 判分与运行：`judge.ts` 的 `judgeCode` 按 `chooseRunner(`${starterCode}\n${setupCode}\n${code}\n${tests}`)` 分流，后端路径执行 setup + 用户代码 + tests（60s 超时）并返回错误明细；`ExerciseRunner.tsx` 的 CodeAnswer 改用 `runPythonSmart`，统一展示 stdout/table/value/error/images。
- 后端不可用提示：`BACKEND_UNAVAILABLE_HINT` 明确提示运行 `pnpm run dev:all` 并确认 `.venv-pytorch` 依赖。
- 依赖：`requirements-pytorch.txt` 增加 `scikit-learn>=1.3.0`、`joblib>=1.3.0`、`pydantic>=2.0.0`、`requests>=2.31.0`，并在本地 `.venv-pytorch` 安装（验证版本：sklearn 1.9.1、joblib 1.6.0、pydantic 2.14.4、requests 2.34.2；已有 torch 2.14.1+cpu、scipy 1.17.1、transformers 5.20.2、sympy 1.14.0）。`server/pythonRunner.mjs` 与 `/api/python/status` 的探测包和缺失解释器提示同步扩展。
- **验证**：`.tmp-check-b4.mjs` **35/35**（路由/剥离/后端执行/判分/错误提示），离线检查 **2/2**，`.tmp-e2e-b4.mjs` 浏览器端到端 **10/10**（Pyodide 不走后端、sklearn 走后端、编程题运行与判分）。

### 批次 ⑤ 防回归规则写入 `pnpm run audit`（`26a7445`）

- 新增 `scripts/phase1-content-checks.mjs`，由 `scripts/content-audit.mjs` 调用：
  - **B5**：全量比对 TS `COURSES` 与 `content-data/courses/*.json`（课程字段、章节数/`courseId`/`order`、知识点与习题逐字段深度一致）；
  - **B7**：递归扫描所有字符串禁止 C0 控制字符与 DEL；prose 扫描未转义货币/Excel 单元格 `$`（跳过围栏/缩进代码块与行内代码，白名单合法 LaTeX 数学）；
  - **B9**：demo `lang ∈ python/sql/text`、`code` 非空、`title` 非空且非多行/超长错位说明；
  - **B11**：`prerequisites` 必须为字符串且是已存在课程 id；
  - **B10**：`/pattern/flags` 候选必须是合法正则（`//` 作为字面量放行）；
  - **B6**：用 sql.js 预生成 retail/biz 数据集，逐题执行 160 道 SQL 参考查询，校验结果集列名存在且非 `allowEmpty` 题结果非空。
- 新增 `scripts/phase1-guards.mjs`：断言 `parseRegexBlank`/`judgeFill`（`//` 字面量、空串判错、合法正则）、0 行 SQL 列名与 `judgeSql`、Markdown 缩进代码块/列表续行/`\$`/KaTeX/链接安全、`chooseRunner`/字符串剥离/后端离线提示/`toRunResult` 字段映射。
- `package.json` 的 `audit` 改为 `node scripts/content-audit.mjs && node scripts/phase1-guards.mjs`。

## 二、最终验证命令与输出

以下命令在最终提交状态重新执行并通过：

```text
$ pnpm typecheck
$ tsc -b --noEmit
（通过，无输出）

$ pnpm run audit
...
✓ 内容校验通过（id 唯一、必填字段齐全）
✓ 题目体检通过（解析齐全、答案合法）

Phase 1 防回归检查
────────────────────────────────────────────────────────────────────────────────
✓ B5 双数据源一致：74 门课程 / 74 份 JSON / 404 章，章节 courseId 全部匹配
✓ B7 控制字符检查通过（课程内容中无 C0 控制字符）
✓ B7 货币/单元格 $ 检查通过（prose 中无未转义误配对）
✓ B9 demo 字段检查通过（955 个 demo）
✓ B11 prerequisites 检查通过（74 门课程前置均为有效课程 id）
✓ B10 填空正则检查通过（19 个合法 /pattern/flags，1 个 // 字面量）
✓ B6 SQL 参考查询检查通过（160/160 可执行，其中 7 道 allowEmpty 空结果）
...
Phase 1 守卫：31 通过，0 失败

$ pnpm build
✓ built in 11.00s
（仅有既有的 chunk > 4000 kB 体积提示，非错误）

$ pnpm test:api
结果：11/11 通过

$ node scripts/security-guards.mjs
安全守卫：28 通过，0 失败

$ node scripts/e2e-nav-group.mjs
结果：27/27 通过
```

批次验证汇总：

| 批次 / 测试 | 结果 |
| --- | --- |
| S1 `scripts/security-guards.mjs` | 28/28 |
| S1 `pnpm test:api` | 11/11 |
| B3/B6/B10/B12 `.tmp-check-b3.mjs` | 17/17 |
| B3/B12 浏览器 `.tmp-e2e-b3.mjs` | 26/26 |
| B1 侧边栏 `scripts/e2e-nav-group.mjs` | 27/27 |
| B4 `.tmp-check-b4.mjs` | 35/35 |
| B4 后端离线提示检查 | 2/2 |
| B4 浏览器 `.tmp-e2e-b4.mjs` | 10/10 |
| Phase 1 内容/判分守卫 `pnpm run audit` | 全部通过（守卫 31/31） |

> 说明：`.tmp-*.mjs` 为本次实施期间的一次性验证脚本，验证完成后已清理，不纳入仓库；正式防回归能力已固化在 `scripts/security-guards.mjs`、`scripts/content-audit.mjs`、`scripts/phase1-content-checks.mjs`、`scripts/phase1-guards.mjs` 中。

## 三、与原报告的出入与核实发现

1. **B7 LaTeX 数量口径（报告 250 处）**：实际修复 TS 源码 90 处 + JSON 控制字符 235 个，共 **325 处** LaTeX/控制字符问题；另有货币/Excel 单元格 `$` 首轮 16 组 / 23 处，补修 Excel 3 组 / 5 处，最终 **19 组 / 28 处**（报告写 16 处）。原因包括统计口径（是否按重复出现次数计）以及原报告未覆盖的 Excel 条件格式/扩展包重复文本。
2. **B8 缩进代码块范围（报告 103 篇）**：按实际内容扫描为 **134 个知识点 / 38 个章节文件**。修复位于 Markdown 渲染器，因此不受统计口径影响，所有 4 空格/Tab 缩进代码块均生效；列表续行保持原样。
3. **B5 同步方向**：`llm-a1` 确认 TS 为新版（16 章 / 44 节 / 313 题），JSON 旧版为 12 章 / 34 节 / 188 题；而 `viz`、`deep-learning`、`llm-b1` 是 JSON 侧已修复换行，故先把 13 个字段回写 TS 再统一同步，未用旧 JSON 覆盖新内容。同步后全站 74 门课程 / 404 章 / 1298 知识点 / 5814 题，JSON 章节 `courseId` 404/404 匹配。
4. **B6 零行 SQL**：全站 160 道 SQL 题中 7 道参考查询返回 0 行；其中 6 道已标记 `allowEmpty: true`，仅 `sql-4-x8` 缺失（必败），已补标并同步 `sql.json`。`sqlRunner.ts` 同时修复 0 行列名丢失，保证任意合法 0 行查询可正常判分/展示。
5. **B10 斜杠候选**：全站以 `/` 开头的填空候选共 20 个，其中 19 个为合法 `/pattern/flags`，仅 `llm-a1-c1-e18` 的 `//` 是字面量；`parseRegexBlank` 修复后 `//` 不再被当成空正则。
6. **B4 路由补充**：`judgeCode` 的路由探测必须包含 `starterCode`（部分代码题重依赖 import 在 `starterCode`，用户错误代码可能省略 import）；已纳入并增加回归断言。`airflow` 演示中 import 位于说明文本/字符串时不会误路由，保持 Pyodide 静态说明路径。
7. **B9 实测数量**：错位 demo 确为 26 个（18 + 5 + 3）；全站共 955 个 demo 通过字段校验。
8. **验证脚本清理**：实施期间用于 dry-run、差异比对、浏览器 e2e 的 `.tmp-*` 脚本与日志已清理；`docs/AUDIT_REPORT.md` 保持原始报告未改动。

## 四、未做事项（Phase 2~4）

- Phase 2：前端 UI/交互体验重构（页面布局、导航视觉、响应式等）。
- Phase 3：学习进度/笔记/知识库持久化架构升级（Express + 本地 `content-data/` 同步，localStorage 兼容兜底）与性能优化（内容按需加载、后台请求合并等）。
- Phase 4：内容扩写、课程补充与其它非 P0 项。
- 未改动现有 localStorage 存储格式，确保 Phase 1 与现有用户数据兼容。
