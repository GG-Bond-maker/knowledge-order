# Knowledge Order 改造全局约束

## 项目目标与学习重心
- 当前使用者的核心主攻方向为 **Python 与 AI（机器学习、深度学习、大模型、Agent/应用工程）**。
- 所有改造优先保障 `python-track`、`ml`、`ai`（含 `llm-a1`）、`ai-automation`、`papers`、`ai-se` 相关课程的阅读、公式、交互图示与代码运行体验。
- 非主攻学科（量化、财报、数据工程等）在 Phase 1~3 需一并修复代码 Bug 与数据损坏，但在 Phase 4 暂不投入内容扩写。

## 已拍板的架构决策
1. **Python 执行方案**：启用并加固本地 Express 混合执行（`hybridRunner`）。常规代码走浏览器 Pyodide，依赖 `torch`/`sklearn`/`scipy`/`transformers`/`pydantic`/`joblib` 等重型库时自动路由到本机 `.venv-pytorch`。必须先完成 S1（CORS 白名单 + 环境变量隔离）再暴露调用。
2. **进度持久化方案**：Phase 3 将学习状态、笔记与知识库通过 Express API 自动持久化到本地 `content-data/`，同时保留 `localStorage` 作为无后端时的离线兜底，并支持从现有 `localStorage` 无损迁移。
3. **课程去重策略**：保留全部 74 门课不删课，通过元数据标注「主线 / 专题 / 速通」以及等价跳过关系，为 Python 与 AI 建立清晰的学习路径。

## 开发与验证铁律
- 体检报告位于 `docs/AUDIT_REPORT.md`，每完成一个 Phase 将实际改动与验证结果写入 `docs/PHASE{N}_DONE.md`。
- 修改前先核实源码，禁止盲信报告行号；禁止以旧 JSON 覆盖 `src/content/` 新内容（尤其注意 `llm-a1` 的 16 章 / 44 节 / 313 题）。
- 每次子批次修改后必须运行 `tsc --noEmit`、`pnpm build` 与 `pnpm run audit`，通过后再做细粒度 git commit。