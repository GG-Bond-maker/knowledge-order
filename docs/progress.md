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

## 待办阶段

- **阶段 3**：Python 样板课 `/course/python`（先提交双权威来源知识地图经用户确认 → 分批编写每批 ≤ 3 节 → 零基础走查 → 独立审校 → 项目与验收）
- **阶段 4**：按 `数据分析 → AI 应用开发 → 大模型原理 → 选修` 逐门推进，每次只做一门

## 待核实项

- 权威课程/文档链接与许可（将在阶段 3 编写 Python 知识地图前逐一核对并登记）
- 历史未跟踪文件 `.claude/`、`docs/AUDIT_REPORT.md`、`CLAUDE.md`（未改动，留待用户确认是否清理或归档）
