# 数据分析课程升级实施计划

依据：`docs/superpowers/specs/2026-11-22-data-analysis-upgrade-design.md`

状态（2026-11-22）：Batch 1–4 全部完成。

## Batch 1 — 视觉系统 ✅

1. 图示组件落在 `src/components/diagrams/pro/`：
   - `BusinessDemos.tsx`：BizWorkflow / Funnel / CohortRetention / RfmMatrix / AttributionWaterfall
   - `SqlExcelDemos.tsx`（及同目录其他文件）：GroupByPipeline / WindowFrame / BTreeIndex / ExcelRefTracker
   - `StatsDemos.tsx` / `CausalDemos.tsx`：SamplingClt / MisleadingChart / Simpson / DagBackdoor / Did
2. 样式：`pro.css`（统一视觉语言）+ `capstone.css`（实战课专属）。
3. `Markdown.tsx` 支持 `{ type:'pro', tag }` 自闭合标签映射。
4. 接入课程：Pandas、SQL、Excel、可视化、方法论、统计、因果、电商实战。
5. 验证：`pnpm run typecheck`、`pnpm run audit`、浏览器逐章检查。

## Batch 2 — 统计/因果/Python 补齐 ✅

- ✅ 统计：SamplingClt、置信区间与 p 值相关图示。
- ✅ 因果：DagBackdoor、Did、Simpson。
- ✅ Python：`src/components/diagrams/pro/PythonDemos.tsx` 六个专属交互——
  PyMemoryDemo（名字/对象/引用计数步进）、PyNestedCopyDemo（别名/浅拷贝/深拷贝）、
  PyScopeGeneratorDemo（闭包 cell + 生成器暂停）、PyFileEncodingDemo（编码往返 + with 生命周期）、
  PyExceptionFlowDemo（四段执行顺序与裸 except）、PyLazyDemo（推导式 vs 生成器内存）。

## Batch 3 — 实战课 ✅

- `src/content/chapters/biz-analysis/`：6 章 / 18 节 / 90 题。
- `src/engine/bizData.ts`：确定性数据（6,000 用户、10,707 订单、流量/投放/活动表），Python 与 SQL 共用同一份数据。
- 专属交互：AB 实验计算器、LTV/CAC、数据体检、时间口径对照。
- `courses.ts` / `index.ts` 注册课程；`Demo` 与 `CodeExercise` 支持 `setupDataset: 'biz'`。

## Batch 4 — 收口 ✅

- 已同步 `biz-analysis`、`pandas`、`sql`、`excel`、`viz`、`methodology` 到 `content-data/`。
- 浏览器验证：第 1–6 章图示渲染、Python Demo 运行、编程题判分、SQL 题（biz 数据集）运行与判分。
- README 内容统计已更新为 74 门 / 404 章 / 1298 知识点 / 5814 题。
