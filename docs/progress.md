# knowledge-order 重构与课程升级进度

> 本文件是跨对话唯一进度记录。新对话先读本文件，优先于旧版未跟踪的 `CLAUDE.md`（旧 `CLAUDE.md` 中“默认启用本地 Express 混合执行”已由本次拍板决策 1 取代）。

## 核心目标与全局原则

- 最终目标：初学者**不需要任何外部课程或资料**，只在本站学习就能入门，并通过练习和项目达到熟练掌握。
- 学习者默认会使用电脑，不设“电脑基础”课；每门课自身按零基础讲解，环境配置写在该课内部。
- 补充要求：保证课程完整性，该合并的合并或隐藏，达到**分门别类、层层递进**，并确保**知识点足够全面且详细**。
- 优先级：**正确 > 完整 > 易懂 > 课程数量**。
- 工作规则：在新分支 `refactor/curriculum-upgrade` 上按阶段推进，每阶段结束后停下汇报并等待用户回复“继续”。不删除课程文件，未达标的设为 `draft` 隐藏；不靠删题、放宽断言或跳过检查通过验证；不编造事实、链接、引用和运行结果。

## 已拍板的 5 项架构决策（2026-12-26）

1. **安全与本地 Python 开关**：`/api/python/*` 与 `/api/model/*` **全部默认关闭**，仅当显式设置 `ENABLE_LOCAL_PYTHON=1` 时启用；完全移除 `cors` 依赖与中间件，改用严格本机 `Host` + `Origin` 校验；前端在后端关闭或纯静态部署时提供清晰引导。
2. **严格发布门槛**：阶段 2 给全部课程新增 `status: 'published' | 'draft'`，未达新标准的 74 门旧课先统一设为 `draft` 隐藏（不删除文件）；首页展示 5 大路线蓝图与上线状态，并提供作者预览入口（后台或 `?drafts=1`）；阶段 3–4 每验收达标一门课再切为 `published`。
3. **JSON 唯一内容源**：核对 74 门课数量与内容一致后，将全部运行与校验脚本切为直接读 `content-data/courses/*.json`，阶段 2 删除 `src/content/` 与 `scripts/sync-content.mjs`（历史保留在 Git 中）。
4. **Python 样板课主干**：以 `python`（`/course/python`）作为「公共基础：Python」唯一主干课程 ID，吸收 `python-foundations-data` 与 `python` 的优质内容并按最低覆盖项补齐；`python-foundations-data`、`ml-python-data`、`quant-python` 设为 `draft` 隐藏，全站下游先修统一指向 `python`。
5. **阶段 2 基础设施边界**：阶段 2 同步落地全站术语表（JSON + 页面/释义）、章节小项目与结课项目字段及 80% 章节达标判定、可复用单步执行播放器组件。

## 阶段 0：盘点基线快照（已完成，2026-12-26）

- 基线分支/提交：`main` @ `37bd173` → 新建分支 `refactor/curriculum-upgrade`
- 内容规模（实测 `content-data/courses/*.json`）：**74 门课 · 12 个学科 · 404 章 · 1,298 节 · 5,820 题**
  - 题型：单选 1,481 · 判断 1,011 · 编程 989 · 多选 816 · 填空 803 · 简答 560 · SQL 160
- 阶段 0 复核发现：
  - `server/index.mjs` 仍引入并挂载 `cors()`，且 `/api/python/run` 与 `/api/model/*` 默认开启
  - 课程路由已校验 `COURSE_ID_RE` + 路径前缀，缺路径穿越负向自动化测试
  - 选项 `label` 数量：0（已统一为 `text`，但服务端 `validateCourse` 缺严格拦截）
  - 判断题字符串答案：0（1,011 题全为 `boolean`，但服务端缺严格拦截）
  - 单选答案分布严重偏斜：A 613（41.4%）+ B 762（51.5%）= **92.8%**；C 91（6.1%）、D 15（1.0%）；260 题用小写 `a/b/c/d`
  - 编程题缺 `answer`：**80 题**（`python` 50、`pandas` 22、`methodology` 7、`excel` 1）
  - `content-data/backups` 仍被 Git 索引跟踪 **472 个文件**

## 阶段 1：修复现有问题与自动化检查（已完成，2026-12-26）

- [x] 新建分支 `refactor/curriculum-upgrade`
- [x] 创建 `docs/progress.md`
- [x] 从 Git 跟踪中移除 `content-data/backups`（移除 472 个跟踪文件，保留本地磁盘备份，`git ls-files content-data/backups` 为空）
- [x] 移除 `cors` 依赖（`package.json` / `pnpm-lock.yaml`）与中间件，强化本机 `Host` / `Origin` 校验，默认关闭 `/api/python/*` 与 `/api/model/*`（仅设 `ENABLE_LOCAL_PYTHON=1` 时开启）
- [x] 强化服务端 `validateCourse`（禁止 `label`、必填 `text`、判断严格 `boolean`、编程题必填 `answer`）并确认所有读写删接口校验课程 id
- [x] 补齐缺失的 80 道编程题参考答案（`python` 50、`pandas` 22、`methodology` 7、`excel` 1）并实际运行验证：**80/80 参考答案通过，0/80 错误/空答案通过**
  - **透明记录：修正了 3 道原题测试脚本中的客观算术/笔误 Bug**（并非放宽断言，而是改为严格正确的数学值）：
    1. `py-1-x18`（`python.json`）：`len("ORD-20240315-0087")` 实际为 `17`，原 `tests` / `expectedOutput` 误写 `18` → 已修正为 `17`
    2. `py-2-x19`（`python.json`）：非退货 4 组降序为 广州/数码 `420.0`、上海/服装 `350.0`、北京/数码 `320.0`、北京/服装 `88.0`，原 `tests` 误断言 `summary[1]["amount"] == 408.5` → 已修正为 4 组精确字典断言
    3. `pandas-5-e15`（`pandas.json`）：`2*299 + 1*499 + 3*299` 实际为 `1994.0`，原 `tests` 误写 `1596.0`（漏加 `499`）→ 已修正为 `1994.0` 并同步修正 `expectedOutput` 与解析文案
- [x] 单选题统一大写选项值（同时规范 118 道多选小写选项值），确定性均衡打乱 1,481 道单选题（重排 1,415 题）：
  - 分布从 `{ A: 613, B: 762, C: 91, D: 15 }`（A/B 占 92.8%）→ **`{ A: 375 (25.3%), B: 374 (25.3%), C: 366 (24.7%), D: 366 (24.7%) }`**，全站无偏斜课程
  - 逐条审阅全部 154+36 条字母命中记录，仅对确认引用选项字母的 101 处（100 处解析 + `excel-1-e1` 题干表格）做安全占位符重映射，保护 `#N/A`、`C 语言`、`A 股`、`A -> C <- B`、`A/B 测试` 等专业符号
- [x] 将 `scripts/content-audit.mjs` 与 `scripts/phase1-content-checks.mjs` 切为直接读取 JSON，新增 `scripts/stage1-guards.mjs` 并纳入 `pnpm run audit`

### 阶段 1 验证命令与结果

- `pnpm run typecheck` → 通过（`EXIT=0`）
- `pnpm run audit` → 通过（`EXIT=0`）：
  - 内容校验通过（id 唯一、必填字段齐全）；题目体检通过（解析齐全、答案合法）
  - Stage 1 守卫：**23 通过，0 失败**
  - Phase 1 守卫：**31 通过，0 失败**
  - Phase 2 守卫：**64 通过，0 失败**
  - Phase 3 守卫：**90 通过，0 失败**
  - Phase 4 守卫：**92 通过，0 失败**
- `.venv-pytorch/Scripts/python.exe scratch/apply_80.py` → **`REF_PASS=80/80, REF_FAIL=0, BAD_PASS=0`**
- `pnpm run test:api`（临时启动本地服务）→ **11/11 通过**（`EXIT=0`）
- `pnpm run build` → 通过（`EXIT=0`，`vite build` 8.41s，850 modules transformed）

## 阶段 2：架构升级与课程体系（已完成，2026-12-26）

- [x] **JSON 唯一内容源迁移完成**（前后核对 100% 一致：**74 门课 · 404 章 · 1,298 节 · 5,820 题**）：
  - 将非课程共享模块 `difficulty.ts`、`series.ts`、`projects/guppylm.ts` 迁入 `src/data/` 并更新全部 6 处引用
  - 新增共享加载器 `scripts/lib/load-courses.mjs`，迁移全部 7 个脚本（`audit-depth`、`check-web-crawling`、`difficulty-report`、`verify-course-browser`、`verify-judging`、`verify-viz-browser`、`verify-web-crawling-code`）及守卫脚本
  - 删除 `src/content/`（204 个 TS 文件）、`scripts/sync-content.mjs`、`scripts/fix-a2-mem.mjs` 与 `package.json` 的 `sync` 脚本
- [x] **课程元数据与 `draft`/`published` 机制**：
  - 扩展 `src/types.ts`：`track`（5 路线）、`level`（入门/进阶/专题）、`outcomes`（学完能做什么）、`status`（`published`/`draft`）、`miniProject`、`capstoneProject`、`GlossaryTerm`
  - 新增 `src/data/curriculumMeta.ts`，更新 `scripts/apply-course-meta.mjs` 并补丁全部 74 份 JSON；按决策 2 将尚未按新标准升级的 74 门旧课先统一设为 `status: 'draft'` 默认隐藏（零删除）
  - 新增 `src/utils/draftMode.ts`（支持 `?drafts=1`/`?drafts=0` 与页面切换按钮），接入侧栏、搜索、首页、课程页与章节页
- [x] **首页 5 大路线蓝图**：新增 `src/data/curriculumTracks.ts` 与 `src/styles/curriculum-blueprint.css`，首页展示「公共基础 / 数据分析 / AI 应用开发 / 大模型原理 / 选修」5 大路线与作者草稿预览开关
- [x] **重复课程合并方案**：输出 `docs/merge-plan.md`（覆盖全部 74 门课与 7 组重叠簇，待用户确认后再合并内容）
- [x] **Mermaid 本地打包**：安装 `mermaid@^13.0.0`，新增懒加载 `src/components/MermaidDiagram.{tsx,css}`（`strict` 安全模式、浅/深色自适应、支持 `caption`/`alt`、出错降级 `<pre>`），接入 `Markdown.tsx`
- [x] **阶段 2 基础设施（决策 5）**：
  - 全站术语表：`content-data/glossary.json`（20 条基础术语）+ `GET /api/glossary` + `/builtin/glossary.json` + `/glossary` 懒加载页面 + 行内 `<Term id="...">` 释义气泡
  - 章节小项目 / 结课项目与 80% 达标判定：`src/components/ProjectCard.{tsx,css}`（清单自检 + Pyodide 自动判分）+ `studyState.ts` 的 `recordProjectResult` 与 `chapterMasteryStatus`（正确率 ≥ 80% 且小项目通过）+ `server/userStore.mjs` 支持 `projects`
  - 单步执行播放器：`src/components/StepPlayer.{tsx,css}`，接入 `Markdown.tsx` 的 ```` ```step-trace ```` 代码块
- [x] **阶段 2 专项守卫**：新增 `scripts/stage2-guards.mjs` 并纳入 `pnpm run audit`

### 阶段 2 验证命令与结果

- `pnpm run typecheck` → 通过（`EXIT=0`）
- `node scripts/apply-course-meta.mjs --check` → 通过（74/74 一致，`EXIT=0`）
- `pnpm run audit` → 通过（`EXIT=0`）：
  - 内容校验通过（id 唯一、必填字段齐全）；题目体检通过（解析齐全、答案合法）
  - Stage 1 守卫：**23 通过，0 失败**
  - Stage 2 守卫：**13 通过，0 失败**
  - Phase 1 守卫：**31 通过，0 失败**
  - Phase 2 守卫：**64 通过，0 失败**
  - Phase 3 守卫：**90 通过，0 失败**
  - Phase 4 守卫：**92 通过，0 失败**
- `pnpm run build` → 通过（`EXIT=0`，2237 modules transformed，耗时 15.39s）
- `pnpm run budget` → 通过（`EXIT=0`，**首屏 JS 253,313 字节 / 247.4 KiB < 1,000,000 字节**，`mermaid` 未进入首屏）
- `pnpm run test:api` → **11/11 通过**；`pnpm run test:user-api` → **26/26 通过**
- 纯静态部署检查（`vite preview --port 4179`，无后端）：`/`、`/builtin/catalog.json`（74 门）、`/builtin/courses/python.json`、`/builtin/glossary.json`（20 条）、`/pyodide/pyodide.js`、`/sqljs/sql-wasm.wasm` 全部 **HTTP 200**

## 阶段 3：Python 样板课 `/course/python`（已完成，2026-12-26）

- [x] **知识地图与权威来源落盘**：新建 `docs/python-knowledge-map.md`，对照 **Python 3.13 官方文档（PSF v2 / 0BSD）**、**Harvard CS50P（CC BY-NC-SA 4.0）** 与 **MIT 6.100L Fall 2022（CC BY-NC-SA 4.0）** 登记 11 章 34 节、11 个章节小项目与 1 个结课项目。
- [x] **懒加载图解与校验基建**：
  - 新增 `src/components/diagrams/PythonDiagrams.{tsx,css}`（12 张深浅色自适应响应式 SVG 图解，按需懒加载，`dist/assets/PythonDiagrams-*.js` 为 35.12 kB / gzip 8.01 kB，未进入首屏）并接入 `src/components/Markdown.tsx`（`<PythonSvg name="..." />`）
  - 新增 `scripts/verify-python-course.mjs`（校验结构、题型、选项 `text`、布尔 `judge`、3 条 `hints`、单选均衡、`<Term>`、`<PythonSvg>`、`mermaid` 的 `caption`+`alt`、`step-trace`、货币 `$`、真实 Python demos 与 `_da_judge` 判题防误过）
- [x] **全站术语表扩充**：`content-data/glossary.json` 由 20 条扩充至 **80 条**，覆盖 Ch1–Ch11 全部首次出现核心术语。
- [x] **全课正文、练习与项目编写（11 章 · 34 节 · 237 题 · 11 小项目 + 1 结课项目，每批 ≤ 3 节）**：
  - 题型分布：`single 66 · judge 34 · fill 34 · code 67 · multiple 25 · open 11`
  - 单选分布：`{ A: 15 (22.7%), B: 18 (27.3%), C: 17 (25.8%), D: 16 (24.2%) }`
  - 图解覆盖：19 张 Mermaid（0 错）、12 张 `<PythonSvg>`（0 缺）、5 个交互式 `StepPlayer` 单步演示、23 处 KaTeX 公式
  - 全课 34 节均严格执行 10 环节结构、≥2 个可运行 demos、真实 Python 输出/报错与零基础递进；自第 7 章起全部 `code` 题均要求编写 `def` 函数并附多组边界测试
  - 同步更新 `src/data/curriculumMeta.ts`（`python.status = 'published'`）、`src/data/courseMeta.ts`（移除 `python.equivalentTo`，更新 `universityRef` 为 MIT 6.100L / CS50P / Python 3.13 文档）与 `content-data/courses/python-engineering-practices.json`（先修改为 `["python"]`），并执行 `node scripts/apply-course-meta.mjs`
  - 全站当前规模（`content-audit.mjs`）：**74 门课程 · 409 章 · 1,298 个知识点 · 5,862 道习题**
- [x] **独立挑错审校发现与修改记录**：
  1. `py-l-6-4` 合并了第 2/3 节 → 已拆分为独立标准的 `## 2. 为什么需要它` 与 `## 3. 通俗解释与准确定义`，全课 34/34 节严格对齐 1–10 标题。
  2. `py-proj-10` 参考实现使用了 `__post_init__` → 已在 `py-l-10-3` 补充 `4.2 用 __post_init__ 做字段校验` 小节。
  3. 真实浏览器 QA 抓出 `py-l-2-3`、`py-l-4-2`、`py-l-6-4` 三处 Mermaid 菱形节点花括号 `{"..."}` 在 Python f-string 生成时被转义吞掉 → 已全部修复并在真实 Chromium 中复测 19/19 通过（0 错误）。
  4. `py-11-e18` 与 `py-proj-11` 初次在测试中复用同一 `unittest.TestSuite` 触发 `NoneType object is not callable` → 已改为每次运行前通过 `loadTestsFromTestCase` 重新构建 suite。
  5. `py-1-e20`、`py-2-e21`、`py-11-e20` 初次缺少完整 3 条 `hints` → 已补齐。
  6. `py-proj-6` 验收标准文案 `stock == 6` 与实际 `10 - 2 = 8` 不符 → 已修正为 `stock == 8`、`B == 3`。
  7. 外部链接白名单扫描：全部 35 条延伸阅读外链均位于 `docs.python.org`、`peps.python.org`、`cs50.harvard.edu`、`ocw.mit.edu`、`www.python.org` 5 个已核对域名内。
  8. 版本口径核对：站内浏览器 Pyodide 实测 **Python `3.13.2`**，本地验证环境 `.venv-pytorch` 为 Python `3.11.15`；`py-l-3-3`（PEP 701）与 `py-l-8-3`（`venv`/`pip` 本地终端）已显式标注版本与运行环境。

### 阶段 3 验证命令与结果

- `node scripts/verify-python-course.mjs` → **`EXIT=0`**：11 章 · 34 节 · 237 题 · 12 项目；Demos `68/68` 通过；判题参考答案 `79/79` 通过，`starterCode`/空代码误过 `0` 题
- `node scripts/apply-course-meta.mjs --check` → **`EXIT=0`**（74/74 一致）
- `pnpm run typecheck` → **`EXIT=0`**
- `pnpm run audit` → **`EXIT=0`**：内容校验通过、题目体检通过；Stage 1: `23/0`、Stage 2: `13/0`、Phase 1: `31/0`、Phase 2: `64/0`、Phase 3: `90/0`、Phase 4: `92/0`
- `pnpm run build` → **`EXIT=0`**（13.54s，2239 modules transformed；`PythonDiagrams` 独立异步 chunk）
- `pnpm run budget` → **`EXIT=0`**（首屏 JS **`253,313` 字节 / `247.4 KiB < 1,000,000` 字节**）
- `test:api`（11/11 通过，`EXIT=0`）与 `test:user-api`（26/26 通过，`EXIT=0`）
- **Playwright 无头 Chrome + Pyodide `3.13.2` 全量验收**：
  - 首页未开 `?drafts=1` 默认显示已发布的「Python 零基础到工程实践」；`/glossary` 渲染 `80` 张术语卡；`/course/python` 渲染结课项目卡
  - 全部 11 章渲染汇总：`mermaid: 19 (err=0)`、`pySvg: 12 (miss=0)`、`stepPlayer: 5`、`katex: 23`、`projectCard: 11`
  - 桌面深色模式抽检 6 章（ch1/2/6/7/10/11）：`0` Mermaid 错误
  - 手机竖屏 `390×844` 全部 11 章横向溢出检查：**`0/11` 溢出**
  - **Pyodide `3.13.2` 真实浏览器判题**：**`79/79` 全部通过**（67 道编程题 + 11 个小项目 + 1 个结课项目）
  - 注：纯静态 `vite preview` 下控制台仅出现预期内未启动 Express 时的 `/api/catalog`、`/api/user/state`、`/api/glossary` 代理 500（前端正常回退 `/builtin/*.json`），以及首页 `favicon.ico` 404，零 JS/React/渲染错误

## 阶段 4：Excel 课程 `/course/excel`（已完成，2026-12-26）

- [x] **知识地图与权威来源落盘**：新建 `docs/excel-knowledge-map.md`（经用户回复“继续”确认），对照 **Microsoft Excel 官方函数文档（Microsoft 使用条款）**、**Microsoft Learn Power Query / DAX（文档 CC BY 4.0 / 代码 MIT）** 与 **OpenStax《Workplace Software and Skills》Ch9–Ch11（CC BY-NC-SA 4.0）** 登记 8 章 24 节、8 个章节小项目与 1 个结课项目。
- [x] **懒加载图解与校验基建**：
  - 新增 `src/components/diagrams/ExcelDiagrams.{tsx,css}`（10 张深浅色自适应响应式 SVG 图解，按需懒加载，`dist/assets/ExcelDiagrams-BnuM1BVT.js` 为 30.29 kB / gzip 8.17 kB，未进入首屏）并接入 `src/components/Markdown.tsx`（`<ExcelSvg name="..." />`）
  - 新增 `scripts/verify-excel-course.mjs`（校验 10 段标准标题、图解/术语、Mermaid `caption`+`alt` 与丢花括号检测、`step-trace`、裸 `$` 单元格引用、选项 `text`、布尔 `judge`、3 条 `hints`、单选均衡、真实 Python demos 与 `_da_judge` 判题防误过）
- [x] **全站术语表扩充**：`content-data/glossary.json` 由 80 条扩充至 **101 条**（新增 21 条 Excel 核心术语，`firstSeenCourse: "excel"`，全部 21 条已在正文以 `<Term>` 引用）。
- [x] **全课正文、练习与项目编写（8 章 · 24 节 · 162 题 · 8 小项目 + 1 结课项目，每批 ≤ 3 节）**：
  - 题型分布：`single 78 · judge 24 · fill 20 · multiple 8 · code 24 · open 8`
  - 单选分布：`{ A: 20 (25.6%), B: 21 (26.9%), C: 22 (28.2%), D: 15 (19.2%) }`（各章单选均 ≤ 45%）
  - 图解覆盖：10 张 `<ExcelSvg>`（10/10 渲染无缺失）、11 张 Mermaid（0 错）、3 个交互式 `StepPlayer` 单步演示、1 处 `<ExcelRefDemo />`、8 张 `ProjectCard` + 结课项目卡
  - 双轨验证：基线 **Microsoft 365 / Excel 2021+**，每节明确标注 Excel 2019 / WPS / Mac 兼容或替代写法，并附至少 1 个原生公式/操作步骤 demo 与 2 个浏览器实跑 Python 核对 demo
  - 同步更新 `src/data/curriculumMeta.ts`（`excel.status = 'published'`，3 条学习产出）与 `src/data/courseMeta.ts`（**保留 `excel.role = 'quick'`** 以保持全站 `core 26 / track 36 / quick 12` 守卫不变量，更新 `universityRef` 为 Microsoft / OpenStax），执行 `node scripts/apply-course-meta.mjs`
  - 全站当前规模（`content-audit.mjs`）：**74 门课程 · 412 章 · 1,301 个知识点 · 5,888 道习题**
- [x] **独立审校与自检发现/修改记录**：
  1. `excel-4` 初始单选题 `B` 占比 5/10（50%）→ 对调 `excel-4-e14`、`excel-4-e15` 选项与答案/提示/解析后降至 3/10（30%）。
  2. `excel-8` 初始单选题 `D` 为 0/10 → 对调 `excel-8-e6`、`excel-8-e12` 至 `D` 后分布均衡为 `{ A: 2, B: 3, C: 3, D: 2 }`。
  3. `excel-6-e18`、`excel-8-e18` 缺少第 3 条 `hints` → 已补齐全部 3 条分层提示。
  4. `excel-l-2-3` 正文残留转义字面 `\u00a0` → 已改为清晰中文说明 `` `北[不间断空格]京` ``。
  5. `pnpm run audit` 抓出 `excel-l-1-3.tips[0]/[2]` 存在未用反引号包裹的 `$` 单元格引用 → 已全部用反引号包裹（`` `$A$1` ``、`` `$A2` ``、`` `B$1` ``、`` `$E$1` ``）。
  6. `pnpm run audit` 抓出全部 8 道开放题（`excel-1-e20`..`excel-8-e20`）的 `rubric` 为字符串数组 → 已全部转换为标准 `{ point, score: 1 }` 对象格式（共 25 项）。
  7. 外部链接白名单审计：全部 6 条外链均严格位于 `support.microsoft.com`、`learn.microsoft.com`、`openstax.org` 三个已核对域名内。

### 阶段 4 Excel 验证命令与结果

- `node scripts/verify-excel-course.mjs` → **`EXIT=0`**：8 章 · 24 节 · 162 题 · 9 项目；Python Demos `48/48` 通过；判题参考答案 `33/33` 通过，`starterCode`/空代码误过 `0` 题
- `node scripts/verify-python-course.mjs` → **`EXIT=0`**：11 章 · 34 节 · 237 题 · 12 项目；Demos `68/68`；判题 `79/79`，误过 `0` 题
- `node scripts/apply-course-meta.mjs --check` → **`EXIT=0`**（74/74 一致）
- `pnpm run typecheck` → **`EXIT=0`**
- `pnpm run audit` → **`EXIT=0`**：内容校验通过、题目体检通过；Stage 1: `23/0`、Stage 2: `13/0`、Phase 1: `31/0`、Phase 2: `64/0`、Phase 3: `90/0`、Phase 4: `92/0`
- `pnpm run build` → **`EXIT=0`**（12.88s，`ExcelDiagrams-BnuM1BVT.js` 30.29 kB / gzip 8.17 kB 独立异步 chunk）
- `pnpm run budget` → **`EXIT=0`**（首屏 JS **`253,313` 字节 / `247.4 KiB < 1,000,000` 字节**）
- `pnpm run test:api` → **`11/11` 通过**（`EXIT=0`）；`pnpm run test:user-api` → **`26/26` 通过**（`EXIT=0`）
- **Playwright 无头 Chrome + Pyodide `3.13.2` 全量验收**：
  - 首页未开 `?drafts=1` 默认同时显示已发布的 `python` 与 `excel`；`/glossary` 渲染 **`101`** 张术语卡；`/course/excel` 渲染结课项目卡
  - 全部 8 章（`/course/excel/chapter/excel-1`..`excel-8`）渲染汇总：`mermaid: 11 (err=0)`、`xlSvg: 10 (miss=0)`、`step: 3`、`proj: 8`
  - 桌面深色模式抽检 4 章（`excel-1`/`4`/`6`/`8`）：`0` 错误
  - 手机竖屏 `390×844` 全部 8 章横向溢出检查：**`0/8` 溢出**（全部 `sw=390 iw=390`）
  - **Pyodide `3.13.2` 真实浏览器判题**：**`33/33` 全部通过**，`starterCode`/空代码误过 **`0` 题**
  - 注：静态 `vite preview` 验收脚本仅按预期忽略无后端时的 `/api/catalog`、`/api/user/state`、`/api/glossary` 代理 500 及 `favicon.ico` 404；另 `ExcelRefDemo` 在 `excel-1` 无报错渲染，但 QA 启发式选择器名未匹配其实际 DOM 类名（未单独断言）。

## 阶段 4：SQL 课程 `/course/sql`（已完成，2026-12-27）

- [x] **知识地图与权威来源落盘**：新建 `docs/sql-knowledge-map.md`（经用户回复“继续”确认），对照 **SQLite 官方文档（Public Domain / CC0）**、**PostgreSQL 官方文档（PostgreSQL License）** 与 **CMU 15-445/645 Intro to Database Systems（保留版权，仅对照大纲与外链）** 登记 7 章 23 节、7 个可自动判分的 SQL 章节小项目与 1 个 SQL 结课项目。
- [x] **懒加载图解、平台 SQL 项目判题与校验基建**：
  - 新增 `src/components/diagrams/SqlDiagrams.{tsx,css}`（12 张深浅色自适应响应式 SVG 图解，按需懒加载，`dist/assets/SqlDiagrams-CuLJQwuQ.js` 为 31.94 kB / gzip 8.27 kB，未进入首屏）并接入 `src/components/Markdown.tsx`（`<SqlSvg name="..." />`）
  - 扩展 `src/types.ts`（`ProjectSpec` 新增可选 `dataset?: 'retail' | 'biz'` 与 `ordered?: boolean`）及 `src/components/ProjectCard.tsx`（接入 `lang === 'sql'` 动态 `import('../engine/judge')` 的 `judgeSql` 实时自动判分）
  - 新增 `scripts/verify-sql-course.mjs`（提取真实 `RETAIL_INIT_SQL` 并用 `sql.js` **SQLite `3.54.0`** 校验 10 段标准模板、图解/术语、Mermaid `caption`+`alt` 与丢花括号、`step-trace`、裸 `$`、`open` 题 `rubric` 格式、3 条 `hints`、单选均衡、全部 SQL demos 与参考 SQL/starter 防误过）
- [x] **全站术语表扩充**：`content-data/glossary.json` 由 101 条扩充至 **125 条**（新增 24 条 SQL 核心术语，24/24 均已在正文通过 `<Term>` 引用）。
- [x] **全课正文、练习与项目编写（7 章 · 23 节 · 167 题 · 7 小项目 + 1 结课项目，每批 ≤ 3 节）**：
  - 题型分布：`single 52 · judge 23 · fill 17 · sql 57 · multiple 10 · open 8`
  - 单选分布：`{ A: 13 (25.0%), B: 15 (28.8%), C: 13 (25.0%), D: 11 (21.2%) }`（各章单选均 ≤ 45%）
  - 图解与方言覆盖：12 张 `<SqlSvg>`（12/12 渲染无缺失）、10 张 Mermaid（0 错）、3 个交互式 `StepPlayer` 单步演示、1 处 `<SqlJoinDemo />`（`sql-l-4-1`）、7 张 SQL `ProjectCard` + 结课项目卡；SQLite 说明覆盖 23/23 节，PostgreSQL 与 MySQL 差异说明各覆盖 17/23 节
  - 同步更新 `src/data/curriculumMeta.ts`（`sql.status = 'published'`，3 条学习产出）与 `src/data/courseMeta.ts`（保留 `sql.role = 'core'`，更新 `universityRef` 为 `CMU / SQLite / PostgreSQL` 并补齐 `url`），执行 `node scripts/apply-course-meta.mjs`
  - 全站当前规模（`content-audit.mjs`）：**74 门课程 · 413 章 · 1,301 个知识点 · 5,817 道习题**（单选 1,565 · 判断 1,006 · 多选 784 · 填空 798 · 编程 1,028 · 简答 563 · SQL 73）
- [x] **独立审校与自检发现/修改记录**：
  1. `sql-2` 初始单选题 `B` 占比 4/7（57.1%）→ 对调 `sql-2-e1`、`sql-2-e14` 至 `A` 后均衡为 `{ A: 2, B: 2, C: 2, D: 1 }`。
  2. `sql-4-e26` 初始 `starterSql` 误通过参考结果校验 → 改为未完成模板后复测 0 误过。
  3. `sql-5` 初始单选题 `B` 占比 4/8（50.0%）→ 对调 `sql-5-e2`、`sql-5-e15` 至 `D` 后均衡为 `{ A: 2, B: 2, C: 2, D: 2 }`。
  4. `sql-6-e19`（事务 `ROLLBACK` 练习）因初始模板省略扣款回滚导致返回原余额误过参考结果 → 强化题干为同题对比 `ROLLBACK`（1 号账户保持 `500.0`）与 `COMMIT`（2 号账户 `+200` 变为 `300.0`）后复测通过且 0 误过。
  5. 独立审计发现新增术语 `distinct-limit` 尚未在正文通过 `<Term>` 引用 → 已在 `sql-l-2-2` 补齐 `<Term id="distinct-limit">DISTINCT 去重与分页</Term>`，达成 **24/24** 全引用。
  6. `ProjectCard.tsx` SQL 判分临时对象初稿缺少 `difficulty` 字段且误写字符串 → 修正为 `difficulty: 2`（`Difficulty` 数值枚举），`pnpm run typecheck` 通过。
  7. 外部链接白名单审计：全部 3 条外链严格位于 `www.sqlite.org`、`www.postgresql.org`、`15445.courses.cs.cmu.edu` 域名内，零占位符、零 NBSP、零转义反引号残余。

### 阶段 4 SQL 验证命令与结果

- `node scripts/verify-sql-course.mjs` → **`EXIT=0`**：7 章 · 23 节 · 167 题 · 8 项目；SQL Demos `46/46` 通过；参考 SQL `65/65` 通过，`starterSql` 误过 `0` 题
- `node scripts/verify-excel-course.mjs` → **`EXIT=0`**：8 章 · 24 节 · 162 题 · 9 项目；Python Demos `48/48`；判题 `33/33`，误过 `0` 题
- `node scripts/verify-python-course.mjs` → **`EXIT=0`**：11 章 · 34 节 · 237 题 · 12 项目；Demos `68/68`；判题 `79/79`，误过 `0` 题
- `node scripts/apply-course-meta.mjs --check` → **`EXIT=0`**（74/74 一致）
- `pnpm run typecheck` → **`EXIT=0`**
- `pnpm run audit` → **`EXIT=0`**：内容校验通过、题目体检通过；Stage 1: `23/0`、Stage 2: `13/0`、Phase 1: `31/0`、Phase 2: `64/0`、Phase 3: `90/0`、Phase 4: `92/0`
- `pnpm run build` → **`EXIT=0`**（17.79s，`SqlDiagrams-CuLJQwuQ.js` 31.94 kB / gzip 8.27 kB 独立异步 chunk）
- `pnpm run budget` → **`EXIT=0`**（首屏 JS **`253,368` 字节 / `247.4 KiB < 1,000,000` 字节**）
- `pnpm run test:api` → **`11/11` 通过**（`EXIT=0`）；`pnpm run test:user-api` → **`26/26` 通过**（`EXIT=0`）
- **Playwright 无头 Chrome + `sql.js`（SQLite `3.54.0`）全量验收**：
  - 首页未开 `?drafts=1` 默认同时显示已发布的 `python`、`excel`、`sql`；`/glossary` 渲染 **`125`** 张术语卡（页面显示 `125 条`）；`/course/sql` 渲染结课项目卡与 7 章链接
  - 全部 7 章（`/course/sql/chapter/sql-1`..`sql-7`）渲染汇总：`sqlSvg=12 (miss=0)`、`mermaid=10 (err=0)`、3 个 `StepPlayer`、7 张 `ProjectCard`
  - 桌面深色模式抽检 4 章（`sql-1`/`4`/`5`/`7`）：`0` Mermaid 错误
  - 手机竖屏 `390×844` 全部 7 章横向溢出检查：**`0/7` 溢出**（全部 `scrollWidth=390, innerWidth=390`）
  - **浏览器内 `sql.js` 真实 `judgeSql` 判题**：**`65/65` 全部通过**（57 道 SQL 习题 + 7 个 SQL 小项目 + 1 个 SQL 结课项目），`starter` 误过 **`0` 题**
  - 注：纯静态 `vite preview` 下控制台仅出现无 Express 后端时预期的 `/api/*` 代理 `500` 与 `/favicon.ico` `404`，零 `pageerror` 与零 JS/React/SQL 渲染错误；另 `SqlJoinDemo` 在 `sql-l-4-1` 正文中无报错渲染，但 QA 启发式选择器未匹配其实际 DOM 类名（未单独断言）

## 阶段 4：Pandas 课程 `/course/pandas`（已完成，2026-12-27）

- [x] **知识地图与权威来源落盘**：新建 `docs/pandas-knowledge-map.md`（经用户回复“继续”确认），对照 **pandas 官方用户指南（BSD 3-Clause）**、**UC Berkeley Data 100（BSD-2/3-Clause 或 MIT；教材 CC BY-NC-ND 4.0）** 与 **Wes McKinney《Python for Data Analysis》第 3 版在线开放版（O'Reilly 版权，免费在线阅读）** 登记 8 章 25 节、8 个可自动判分的 Python/Pandas 章节小项目与 1 个结课项目（吸收 `python-foundations-data` Ch10–Ch12 与 `ml-python-data` Ch1–Ch2 核心内容）。
- [x] **懒加载图解与校验基建**：
  - 新增 `src/components/diagrams/PandasDiagrams.{tsx,css}`（12 张深浅色自适应响应式 SVG 图解，按需懒加载，`dist/assets/PandasDiagrams-D8O_yNq7.js` 为 38.68 kB / gzip 8.93 kB，未进入首屏）并接入 `src/components/Markdown.tsx`（`<PandasSvg name="..." />`）
  - 新增 `scripts/verify-pandas-course.mjs`（校验 10 段标准模板、图解/术语、Mermaid `caption`+`alt` 与丢花括号、`step-trace`、裸 `$`、`open` 题 `rubric` `{ point, score }`、3 条 `hints`、单选均衡、全部 Python demos 与 `_da_judge` 判题防误过）
  - 同步更新 `scripts/e2e-diagrams.mjs` 中旧章节 ID `pandas-2-2` → `pandas-2`
- [x] **全站术语表扩充**：`content-data/glossary.json` 由 125 条扩充至 **151 条**（新增 26 条 Pandas/NumPy 核心术语，26/26 均已在正文通过 `<Term>` 引用）。
- [x] **全课正文、练习与项目编写（8 章 · 25 节 · 177 题 · 8 小项目 + 1 结课项目，每批 ≤ 3 节）**：
  - 题型分布：`single 64 · judge 25 · fill 23 · code 47 · multiple 10 · open 8`
  - 单选分布：`{ A: 14 (21.9%), B: 20 (31.3%), C: 18 (28.1%), D: 12 (18.8%) }`（各章单选均 ≤ 42.9%）
  - 图解与交互覆盖：12 张 `<PandasSvg>`（12/12 渲染无缺失）、9 张 Mermaid（0 错）、3 个交互式 `StepPlayer` 单步演示、完整保留既有 5 个交互组件（`<PandasIndexDemo />`、`<MissingValueDemo />`、`<PivotDiagram />`、`<ResampleDemo />`、`<RollingWindowDemo />`）
  - 同步更新 `src/data/curriculumMeta.ts`（`pandas.status = 'published'`，3 条学习产出）与 `src/data/courseMeta.ts`（保留 `pandas.role = 'core'`，更新 `universityRef` 并补齐 `url`），执行 `node scripts/apply-course-meta.mjs`
  - 全站当前规模（`content-audit.mjs`）：**74 门课程 · 416 章 · 1,311 个知识点 · 5,872 道习题**（单选 1,601 · 判断 1,009 · 多选 779 · 填空 803 · 编程 1,043 · 简答 564 · SQL 73）
- [x] **独立审校与 QA 发现/修改记录**：
  1. `build_ch03.py`（3 题）、`build_ch05.py`（6 题）、`build_ch06.py`（15 题）、`build_ch07.py`（15 题）、`build_ch08_part2.py`（12 题）初稿存在 2 条 `hints` → 全部补齐为 3 条分层提示。
  2. `pandas-8` 初始单选题 `B` 占比 5/9（55.6%）→ 将 `pandas-8-e7`、`pandas-8-e14` 对调至 `D`，均衡为 `{ A: 2, B: 3, C: 1, D: 3 }`。
  3. 手机竖屏 `390×844` QA 检出 `pandas-2`（`sw=400`）与 `pandas-8`（`sw=425`）横向溢出 → 定位为长不可换行 demo 标题撑宽 `LessonView` 的按钮行，精简为 `set_index 与 copy 重排索引` 与 `类型瘦身与内存占用实测` 后复测 **`0/8` 溢出**。
  4. **浏览器 Pyodide `pandas 2.3.3` 真机 QA 重大发现**：`pandas-l-8-3#d1` 因 Pyodide `0.29.5` 未内置 `sqlite3` 抛出 `ModuleNotFoundError: No module named 'sqlite3'` → 改为浏览器即跑 `io.StringIO` 模拟 SQL 导出结果并在正文保留本地 `sqlite3` + `pd.read_sql_query` 标准两行写法，复测 **`50/50`** demos 全部通过。
  5. 外链与卫生扫描：全部 23 条外链严格位于 `pandas.pydata.org`、`ds100.org`、`wesmckinney.com` 三个已核对域名内；零占位内容、零 NBSP、零转义反引号残余；2 处正则命中 `占位` 确认为正常领域术语（“占位标签”、“缺失占位符 `NaT`”）。

### 阶段 4 Pandas 验证命令与结果

- `node scripts/verify-pandas-course.mjs`（本地 `pandas 3.0.6 / numpy 2.4.6`）→ **`EXIT=0`**：8 章 · 25 节 · 177 题 · 9 项目；Python Demos `50/50` 通过；判题参考答案 `56/56` 通过，`starterCode`/空代码误过 `0` 题
- `node scripts/verify-sql-course.mjs` → **`EXIT=0`**：SQL Demos `46/46`；参考 SQL `65/65`，误过 `0` 题
- `node scripts/verify-excel-course.mjs` → **`EXIT=0`**：Python Demos `48/48`；参考答案 `33/33`，误过 `0` 题
- `node scripts/verify-python-course.mjs` → **`EXIT=0`**：Demos `68/68`；参考答案 `79/79`，误过 `0` 题
- `node scripts/apply-course-meta.mjs --check` → **`EXIT=0`**（74/74 一致）
- `pnpm run typecheck` → **`EXIT=0`**
- `pnpm run audit` → **`EXIT=0`**：Stage 1 `23/0`、Stage 2 `13/0`、Phase 1 `31/0`、Phase 2 `64/0`、Phase 3 `90/0`、Phase 4 `92/0`
- `pnpm run build` → **`EXIT=0`**（13.31s，`PandasDiagrams-D8O_yNq7.js` 38.68 kB / gzip 8.93 kB 独立异步 chunk）
- `pnpm run budget` → **`EXIT=0`**（首屏 JS **`253,368` 字节 / `247.4 KiB < 1,000,000` 字节**）
- 临时启动 Express 实测 `test-api.mjs` **`11/11`**、`test-user-api.mjs` **`26/26`**（`EXIT=0`）
- **Playwright 生产版 `vite preview` + 真实 Pyodide（`Python 3.13.2 + pandas 2.3.3 + numpy 2.2.5`）全量验收（`EXIT=0`）**：
  - 首页未开 `?drafts=1` 显示 `python`、`excel`、`sql`、`pandas`；`/glossary` 渲染 **`151`** 张术语卡（`151 条`）；`/course/pandas` 渲染结课项目卡与 8 章链接
  - 全部 8 章汇总：`pandasSvg=12 (miss=0)`、`mermaid=9 (err=0)`、`.diagram-missing=0`
  - 深色模式抽检 4 章（`pandas-1`/`2`/`5`/`8`）：`0` 错误
  - 手机竖屏 `390×844` 全部 8 章横向溢出检查：**`0/8` 溢出**（全部 `sw=390, iw=390`）
  - **浏览器内 Pyodide `pandas 2.3.3` 双端实跑**：**Demos `50/50` 通过**，**判题 `56/56` 通过**（47 `code` + 8 小项目 + 1 结课项目），`starterLeak=0`、`emptyLeak=0`
  - 另注：纯静态 `vite preview` 下控制台仅预期内无后端时 `/api/*` `500` 与 `/favicon.ico` `404`；开发模式 `vite dev` 下无头 Chrome 复现 `domcontentloaded` 挂起与冷启动误超时，改用生产版 `vite preview`（classic Worker）实测稳定在数秒内完成初始化与全部 106 项 Python/Pandas 校验。

## 阶段 4：数据可视化与图表叙事课程 `/course/viz`（已完成，2026-12-31）

- [x] **知识地图与权威来源落盘**：新建 `docs/viz-knowledge-map.md`（经用户回复“继续”确认），对照 **Matplotlib 官方文档与教程（PSF-compatible / Apache-2.0 兼容许可）**、**Claus O. Wilke《Fundamentals of Data Visualization》（CC BY-NC-ND 4.0）** 与 **Seaborn 官方文档与统计图形教程（BSD 3-Clause）** 登记 6 章 19 节、6 个可自动判分的 Matplotlib 章节小项目与 1 个 4 面板仪表盘结课项目。
- [x] **懒加载图解、校验基建与浏览器 Matplotlib 后端修复**：
  - 新增 `src/components/diagrams/VizDiagrams.{tsx,css}`（12 张深浅色自适应响应式 SVG 图解，按需懒加载，`dist/assets/VizDiagrams-Btrgqfcu.js` 为 28.56 kB / gzip 8.35 kB，未进入首屏）并接入 `src/components/Markdown.tsx`（`<VizSvg name="..." />`）
  - 新增 `scripts/verify-viz-course.mjs`（校验 10 段标准模板、图解/术语、Mermaid `caption`+`alt` 与丢花括号、`step-trace`、裸 `$`、`open` 题 `rubric` `{ point, score }`、3 条 `hints`、单选均衡、真实 Matplotlib Demos 与 `_da_judge` 干净命名空间判题防误过）
  - **修复平台级 Pyodide Web Worker Bug**（`src/engine/pyodideHelper.ts`）：在 `PANDAS_SETUP_CODE` 显式切换 `matplotlib.use("Agg")`（原默认 `WebAgg` 在 Worker 内无 `js.document` 导致全部 `plt.subplots()` 报 `ImportError`），并在 `_da_judge` 结束 `finally` 块清理 `plt.close("all")` 防图窗泄漏
- [x] **全站术语表扩充**：`content-data/glossary.json` 由 151 条扩充至 **171 条**（新增 20 条可视化核心术语，`firstSeenCourse: "viz"`，20/20 均已在正文通过 `<Term>` 引用）。
- [x] **全课正文、练习与项目编写（6 章 · 19 节 · 134 题 · 6 小项目 + 1 结课项目，每批 ≤ 3 节）**：
  - 题型分布：`single 54 · judge 19 · code 31 · fill 18 · multiple 6 · open 6`
  - 单选分布：`{ A: 12 (22.2%), B: 16 (29.6%), C: 16 (29.6%), D: 10 (18.5%) }`（各章单选均 ≤ 40.0%）
  - 图解与交互覆盖：12 张 `<VizSvg>`（12/12 渲染无缺失）、17 处 Mermaid 渲染无错（`err=0`）、保留全部 3 个既有交互演示（`<ChartTypeDemo />`、`<FatTailDemo />`、`<CorrelationDemo />`）及 `step-trace` 单步演示
  - 同步更新 `src/data/curriculumMeta.ts`（`viz.status = 'published'`，3 条学习产出）与 `src/data/courseMeta.ts`（保留 `viz.role = 'core'`，为 `universityRef` 补充 `url`），执行 `node scripts/apply-course-meta.mjs`（仅更新 `viz.json`，73 份未变化）
  - 全站当前规模（`content-audit.mjs`）：**74 门课程 · 429 章 · 1,378 个知识点 · 6,307 道习题**（注：工作区含其他未提交的 `quant-*` 扩展改动，本次提交未触碰）
- [x] **独立审校与 QA 发现/修改记录**：
  1. 补齐 `viz-1`～`viz-6` 初始草稿中的 2 条 `hints` 习题（共调整为严格 3 条分层提示）并均衡 `viz-2` 单选分布。
  2. `build_ch06_part1.py` 中 `PercentFormatter(1.0, 1)(0.036, 0)` 在未绑定轴对象时抛 `AttributeError` → 改为调用已绑定 `ax2.yaxis.get_major_formatter().format_pct(0.036, 1.0)`。
  3. `viz-6-e23` 在 NumPy 2.x 下 `bar_ax.get_xlim()[0] == 0.0` 返回 `np.bool_` 导致 `is False` 断言失败 → 已外包 `bool(...)`。
  4. **浏览器 Pyodide `matplotlib 3.8.4` 真机 QA 重大发现**：① Worker 内 `WebAgg` 后端无 `js.document` 导致全部 38/38 demos 报 `ImportError` → 在 `src/engine/pyodideHelper.ts` 切换为 `Agg` 后端并在判题后关闭图窗；② `viz-5-e11`、`viz-6-e11`、`viz-6-e23` 的 `tests` 缺少显式 `import matplotlib.pyplot as plt`（已补齐），同步移除 `scripts/verify-viz-course.mjs` 预注入命名空间以严格对齐生产 `_da_judge`。
  5. 外链与卫生扫描：全部 17 条外链严格位于 `matplotlib.org`、`clauswilke.com`、`seaborn.pydata.org` 三个已核对域名内；零占位内容、零 NBSP、零转义反引号残余、零 `boxplot(labels=/tick_labels=)` 跨版本不兼容调用。

### 阶段 4 Viz 验证命令与结果

- `node scripts/verify-viz-course.mjs`（本地干净命名空间 `matplotlib 3.11.2 / pandas 3.0.6`）→ **`EXIT=0`**：6 章 · 19 节 · 134 题 · 7 项目；Python Demos `38/38` 通过；判题参考答案 `38/38` 通过，`starterCode`/空代码误过 `0` 题
- 跨课程回归：`verify-pandas-course.mjs`（`50/50`、`56/56`）、`verify-sql-course.mjs`（`46/46`、`65/65`）、`verify-excel-course.mjs`（`48/48`、`33/33`）、`verify-python-course.mjs`（`68/68`、`79/79`）全部 **`EXIT=0`**，误过 `0` 题
- `node scripts/apply-course-meta.mjs --check` → **`EXIT=0`**（74/74 一致）
- `pnpm run typecheck` → **`EXIT=0`**
- `pnpm run audit` → **`EXIT=0`**：Stage 1 `23/0`、Stage 2 `13/0`、Phase 1 `31/0`、Phase 2 `64/0`、Phase 3 `90/0`、Phase 4 `92/0`
- `pnpm run build` → **`EXIT=0`**（14.73s，`VizDiagrams-Btrgqfcu.js` 28.56 kB / gzip 8.35 kB 独立异步 chunk）
- `pnpm run budget` → **`EXIT=0`**（首屏 JS **`253,727` 字节 / `247.8 KiB < 1,000,000` 字节**）
- 临时启动 Express（`node server/index.mjs`）实测 `node scripts/test-api.mjs` **`11/11`**、`node scripts/test-user-api.mjs` **`26/26`**（`EXIT=0`）
- **Playwright 生产版 `vite preview` + 真实 Pyodide（`Python 3.13.2 + matplotlib 3.8.4 + pandas 2.3.3 + numpy 2.2.5`）全量验收（`EXIT=0`）**：
  - 首页未开 `?drafts=1` 显示 `python`、`excel`、`sql`、`pandas`、`viz`；`/glossary` 渲染 **`171`** 张术语卡；`/course/viz` 渲染结课项目卡与 6 章链接（`links=13`）
  - 全部 6 章汇总：`vizSvg=12 (miss=0)`、`mermaid=17 (err=0)`、`.diagram-missing=0`
  - 深色模式抽检 4 章（`viz-1`/`3`/`5`/`6`）：`0` 错误
  - 手机竖屏 `390×844` 全部 6 章横向溢出检查：**`0/6` 溢出**
  - **浏览器内 Pyodide `matplotlib 3.8.4` 实跑**：**Demos `38/38` 通过（实时捕获 `37` 张 PNG 图片）**，**判题 `38/38` 通过**（31 `code` + 6 小项目 + 1 结课项目），`starterLeak=0`、`emptyLeak=0`，`0` `pageerror`，`0` 意外 `console.error`

## 待办阶段

- **阶段 4**：按 `数据分析 (stats-foundations → methodology) → AI 应用开发 → 大模型原理 → 选修` 逐门推进，每次只做一门（已完成：`python`、`excel`、`sql`、`pandas`、`viz`；下一门：`stats-foundations`）

## 待核实项

- 权威课程/文档链接与许可已完成 `python`（3 项）、`excel`（3 项）、`sql`（3 项）、`pandas`（3 项）与 `viz`（3 项）核对（其余课程在各自立项前核对）
- 历史未跟踪文件 `.claude/`、`docs/AUDIT_REPORT.md`、`CLAUDE.md`、`content-data/user/`（未改动，留待用户确认是否清理或归档）
- `excel` 在 `courseMeta.ts` 中为满足 `phase4-guards.mjs` 守卫不变量（`core 26 / track 36 / quick 12`）暂保留 `role: 'quick'`，后续如要调整守卫不变量把 `excel` 升为 `core` 需用户决定
- 纯静态部署模式下 `/favicon.ico` 404 属既有小瑕疵，可于后续按需补充站标图标
