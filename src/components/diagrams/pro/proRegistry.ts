/**
 * 数据分析实战图示（pro demo）懒加载登记表。
 *
 * 每个 demo 组（BusinessDemos / QuantDemos 等）单独成 chunk，Markdown 解析到
 * <FunnelDemo /> 这类标签时先查静态名单 PRO_TAGS，渲染时再 React.lazy 加载对应组件。
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export const PRO_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = {
  BizWorkflowDemo: lazy(() => import('./BusinessDemos').then((m) => ({ default: m.BizWorkflowDemo }))),
  FunnelDemo: lazy(() => import('./BusinessDemos').then((m) => ({ default: m.FunnelDemo }))),
  CohortRetentionDemo: lazy(() => import('./BusinessDemos').then((m) => ({ default: m.CohortRetentionDemo }))),
  RfmMatrixDemo: lazy(() => import('./BusinessDemos').then((m) => ({ default: m.RfmMatrixDemo }))),
  AttributionWaterfallDemo: lazy(() => import('./BusinessDemos').then((m) => ({ default: m.AttributionWaterfallDemo }))),
  GroupByPipelineDemo: lazy(() => import('./EngineeringDemos').then((m) => ({ default: m.GroupByPipelineDemo }))),
  WindowFrameDemo: lazy(() => import('./EngineeringDemos').then((m) => ({ default: m.WindowFrameDemo }))),
  BTreeIndexDemo: lazy(() => import('./EngineeringDemos').then((m) => ({ default: m.BTreeIndexDemo }))),
  ExcelRefTrackerDemo: lazy(() => import('./EngineeringDemos').then((m) => ({ default: m.ExcelRefTrackerDemo }))),
  MisleadingChartDemo: lazy(() => import('./StatsDemos').then((m) => ({ default: m.MisleadingChartDemo }))),
  SamplingCltDemo: lazy(() => import('./StatsDemos').then((m) => ({ default: m.SamplingCltDemo }))),
  SimpsonDemo: lazy(() => import('./StatsDemos').then((m) => ({ default: m.SimpsonDemo }))),
  DagBackdoorDemo: lazy(() => import('./CausalDemos').then((m) => ({ default: m.DagBackdoorDemo }))),
  DidDemo: lazy(() => import('./CausalDemos').then((m) => ({ default: m.DidDemo }))),
  AbTestSimulatorDemo: lazy(() => import('./CapstoneDemos').then((m) => ({ default: m.AbTestSimulatorDemo }))),
  LtvCacDemo: lazy(() => import('./CapstoneDemos').then((m) => ({ default: m.LtvCacDemo }))),
  DataQualityDemo: lazy(() => import('./CapstoneDemos').then((m) => ({ default: m.DataQualityDemo }))),
  MetricWindowDemo: lazy(() => import('./CapstoneDemos').then((m) => ({ default: m.MetricWindowDemo }))),
  PyMemoryDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyMemoryDemo }))),
  PyNestedCopyDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyNestedCopyDemo }))),
  PyScopeGeneratorDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyScopeGeneratorDemo }))),
  PyFileEncodingDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyFileEncodingDemo }))),
  PyExceptionFlowDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyExceptionFlowDemo }))),
  PyLazyDemo: lazy(() => import('./PythonDemos').then((m) => ({ default: m.PyLazyDemo }))),
  FactorPipelineDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.FactorPipelineDemo }))),
  PitTimelineDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.PitTimelineDemo }))),
  FactorDecayDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.FactorDecayDemo }))),
  DataLakeLayersDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.DataLakeLayersDemo }))),
  EventLoopDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.EventLoopDemo }))),
  BacktestBiasDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.BacktestBiasDemo }))),
  PortfolioFrontierDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.PortfolioFrontierDemo }))),
  RiskBudgetDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.RiskBudgetDemo }))),
  TripleBarrierDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.TripleBarrierDemo }))),
  PurgedCVTimelineDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.PurgedCVTimelineDemo }))),
  ExecutionAlgoDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.ExecutionAlgoDemo }))),
  OrderStateMachineDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.OrderStateMachineDemo }))),
  ThreeStatementDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.ThreeStatementDemo }))),
  DupontDemo: lazy(() => import('./QuantDemos').then((m) => ({ default: m.DupontDemo }))),
};

/** 全部 pro demo 标签名（同步判断用，避免解析阶段加载组件模块） */
export const PRO_TAGS: ReadonlySet<string> = new Set(Object.keys(PRO_COMPONENTS));
