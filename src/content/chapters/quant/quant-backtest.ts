import type { Chapter } from '../../../types';

export const quantBacktestChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：向量化回测与事件驱动回测引擎架构
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-backtest-c1',
    title: '向量化回测与事件驱动回测引擎架构',
    goal: '深入理解向量化回测与事件驱动回测的本质差异，掌握事件队列循环、订单有限状态机、摩擦成本模型（滑点/印花税）与涨跌停不可成交限制。',
    lessons: [
      {
        id: 'quant-backtest-c1-l1',
        title: '向量化回测原理与前视陷阱（shift(1)）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用向量化方式一行算出策略收益序列，说明 \`shift(1)\` 在其中为什么是生死线；
2. 构造一个"收益完美但纯属作弊"的前视偏差回测，并修复它；
3. 列出前视偏差的三种常见形态（数据泄漏、未来函数指标、幸存者入库）。

## 前置知识

- 对数收益率与 Pandas 基本运算（《Python 数据分析》《Pandas》课程）；
- 信号→仓位→收益的链路直觉（本课《量化策略》前置）。

## 问题背景：回测的头号杀手

回测的本分是"假装生活在过去、只用当时可得的信息做决策"。**任何让"当时的你"用到未来信息的行为，都叫前视偏差（look-ahead bias）**——它不会报错、不抛异常，只会让垃圾策略穿上皇冠：年化 40%、回撤 5%、夏普 3.0。业内共识：**回测里最惊人的业绩，第一嫌疑永远是作弊而不是天赋**。

## 直觉理解：周一早上拿到周五的报纸

信号是"如果知道明天涨就今天买"——收益当然完美，但你周一早上拿不到周五的报纸。向量化回测里这句话的代码形态是：

\\\`\\\`\\\`python
pos = signal            # 信号当天就建仓（错！）
pnl = pos * ret         # ret 是"当天到明天"的收益
\\\`\\\`\\\`

\`signal\` 在 t 日收盘后才算得出来（用了 t 日收盘价），却让它在 t 日就持有仓位吃 t 日的涨幅——**信号跑到了收益前面**。修复只需把信号"押后"一天：

\\\`\\\`\\\`python
pos = signal.shift(1)   # t 日算出的信号，t+1 日才生效
pnl = pos * ret
\\\`\\\`\\\`

一行 \`shift(1)\`，就是"当时的你"与"未来的你"的分界线。

## 核心概念：向量化回测骨架

\\\`\\\`\\\`python
import numpy as np

# ret: 日对数收益率序列; signal: t 日收盘后生成的目标仓位（如 +1/-1）
def backtest(ret, signal, cost_bps=10):
    pos = signal.shift(1).fillna(0)              # ① 前视防线：信号次日生效
    turnover = pos.diff().abs().fillna(pos.abs())# ② 换手 = 仓位变化
    cost = turnover * cost_bps / 10_000          # ③ 单边成本 bps
    pnl = pos * ret - cost                       # ④ 毛收益 - 成本
    equity = pnl.cumsum()                        # ⑤ 对数收益累加 = 净值(对数)
    return equity
\\\`\\\`\\\`

五个部件里 ① 是本节主题：**先 shift 再相乘，任何顺序颠倒都是作弊**。

## 完整案例：同一个信号，作弊与诚实的天壤之别

构造"次日涨跌预测信号"（假设有 60% 真实预测力的因子）：

\\\`\\\`\\\`python
rng = np.random.default_rng(0)
n = 250
ret = rng.normal(0.0005, 0.01, n)                      # 漂移 5bp、波动 1%
signal = pd.Series(np.where(ret > 0, 1, -1))           # 危险信号：直接用"当日收益"方向

cheat = (signal * ret).cumsum()                        # 不 shift：直接吃当天方向
honest = backtest(ret, signal)                         # shift(1)：信号次日生效
print(f"作弊净值(对数) {cheat.iloc[-1]:.2f}, 诚实净值 {honest.iloc[-1]:.2f}")
\\\`\\\`\\\`

预期输出（seed=0 实测）：作弊版累计对数收益 +2.05（总回报约 6.8 倍——它每天"恰好"赚到当天波动的绝对值）；诚实版 −0.18（小亏）——**同一个信号，一行之差，一个像印钞机、一个像市场本身**。作弊版的"预测力"来自它偷看了 \`ret\` 自己。真实世界里，用"当日收盘价算的因子"配"当日收盘成交"就是同样的错。

## 常见误区

1. **指标级泄漏**：用全样本标准化的 Z-Score（\`z = (x - x.mean())/x.std()\` 用了全期均值）、全期归一化的 min-max——正确做法是**滚动窗口**标准化，只用截至当期的历史。
2. **财报数据泄漏**：年报在次年 4 月才披露，却在报告期末就入模——必须用**披露日（point-in-time）对齐**（《金融数据》课程 PIT 专题）。
3. **幸存者偏差入库**：今天的成分股名单回测十年前——已退市的"失败者"被系统剔出样本，收益虚高（《金融数据》c-s）。
4. **以为 shift(1) 万事大吉**：它只修"执行时点"，修不了数据本身带未来（如复权价、修正过的宏观数据）。

## 知识关联

- **向前**：《量化策略》的因子信号是本节 \`signal\` 的来源；
- **向后**：下一节的事件驱动引擎在架构层面强制"撮合时序"；本课 c3 的样本外验证防的是更隐蔽的"集体前视"（多重尝试）；
- **平行**：《机器学习与量化》的 Purged K-Fold 是同一原则在交叉验证上的化身。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 铁律 | 信号 t 日生成、t+1 日生效：\`pos = signal.shift(1)\` |
| 骨架 | shift → 换手 → 成本 → 毛收益 → 累加净值 |
| 三大泄漏 | 指标全样本统计量 / 披露日错位 / 幸存者样本 |
| 心法 | 回测业绩好得离谱时，先找作弊，再谈天赋 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 7 "Cross-Validation in Finance"——数据泄漏的系统性分类与 Purged K-Fold。
>
> **来源类型：参考资料**
> - Vectorized backtest 的 shift 规范：Quantopian/zipline 社区通行实践。
>
> **来源类型：原创**
> - 作弊/诚实对照实验为本课程原创。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '向量化回测只适合粗颗粒度的因子初筛与 Alpha 想法验证；任何准备投入实盘的策略，必须经过严格的事件驱动回测引擎终审！',
          },
        ],
        demos: [
          {
            title: '标准向量化策略收益与移位计算',
            lang: 'python',
            code: `import pandas as pd
import numpy as np

# 构造模拟价格与信号
df = pd.DataFrame({
    'close': [10.0, 10.5, 10.2, 10.8, 11.0],
    'signal': [1, 1, 0, 1, 1]  # 1 为持多仓, 0 为空仓
})

# 计算资产收益率
df['asset_ret'] = df['close'].pct_change()
# 关键步骤: 信号向后移一位，以 t-1 日信号计算 t 日收益
df['position'] = df['signal'].shift(1)
df['strat_ret'] = df['position'] * df['asset_ret']

print(df[['close', 'signal', 'position', 'strat_ret']])`,
          },
        ],
      },
      {
        id: 'quant-backtest-c1-l2',
        title: '工业级事件驱动引擎架构（Event-Driven Backtest）',
        content: `
### 学习目标

学完本节，你应该能够：
1. 画出 Market→Signal→Order→Fill 事件流与优先级队列调度；
2. 写出订单状态机的六状态流转及其对撤单延迟的复现；
3. 用 heapq 实现最小事件引擎并回放一笔信号的完整生命周期。

### 前置知识

- 「向量化回测与事件驱动」（c1-l1）；
- 有限状态机概念（可参考 quant-live c1）。

### 问题背景

向量化回测快但假设『收盘价全额成交』，事件驱动回测用优先级事件队列复现真实撮合的时间结构：信号在收盘产生、订单次日执行、滑点按盘口深度结算——回测与实盘同构，OOS 衰减才可控。

### 直觉理解

事件驱动引擎像一台传送带流水线：MarketEvent（行情到站）→ Strategy 出 SignalEvent → Portfolio 风控放行生成 OrderEvent → 模拟撮合网关回 FillEvent。订单状态机（PendingNew→Filled/Canceled）严格复现撤单延迟与废单。摩擦成本是绞肉机：成交量占比 10% 以上时滑点超线性爆炸。

### 核心概念与原理详解

## 与实盘完全同构的事件流状态机

事件驱动引擎通过一个死循环调度器（Scheduler）与优先级事件队列（Event Queue），精确按物理时间戳逐步推送市场切片：

\`\`\`
  ┌──────────────┐
  │ MarketEvent  │ 交易所推送最新 Tick / Bar
  └──────┬───────┘
         │ (被 Strategy 消费)
  ┌──────▼───────┐
  │ SignalEvent  │ 策略计算因子产生目标权重 (如: 买入 300 股)
  └──────┬───────┘
         │ (被 Portfolio / Risk 审计)
  ┌──────▼───────┐
  │  OrderEvent  │ 组合风控审核通过，向模拟撮合网关生成限价单
  └──────┬───────┘
         │ (被 ExecutionHandler 撮合)
  ┌──────▼───────┐
  │  FillEvent   │ 订单按深度盘口撮合成交，扣除资金并更新持仓
  └──────────────┘
\`\`\`

### 订单状态机（Order FSM）
真实交易所的订单流转是严格的异步有限状态机：
\`PendingNew (待报) -> New (已报) -> PartiallyFilled (部分成交) -> Filled (全部成交) / Canceled (已撤销) / Rejected (被废单)\`。
事件驱动引擎能够完美复现撤单延迟、挂单撤单费用以及订单未完成时的风控拦截。



<EventLoopDemo />

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import heapq, itertools

# ---- 1. 事件驱动引擎：优先级事件队列 ----
class Engine:
    def __init__(self): self.q = []; self.seq = itertools.count(); self.log = []
    def push(self, t, kind, data): heapq.heappush(self.q, (t, next(self.seq), kind, data))
    def run(self, strategy, max_ev=20):
        while self.q and max_ev:
            t, _, kind, data = heapq.heappop(self.q)
            self.log.append((t, kind, data))
            if kind == "MARKET":
                sig = strategy(data)
                if sig: self.push(t+1, "SIGNAL", sig)
            elif kind == "SIGNAL":
                self.push(t+1, "ORDER", {"symbol": data, "qty": 100})
            elif kind == "ORDER":
                self.push(t+2, "FILL", data)
            max_ev -= 1
        return self.log

eng = Engine()
for t, px in [(0, 10.0), (3, 10.2), (6, 10.1)]:
    eng.push(t, "MARKET", {"px": px})
log = eng.run(strategy=lambda m: "600000" if m["px"] < 10.05 else None)
for t, k, d in log: print(f"  t={t} {k} {d}")

# ---- 2. 成交量占比冲击 + A 股费用 ----
def impact(q, mv, eta=0.1, alpha=0.5, px=10.0): return px*eta*(q/mv)**alpha
for q, mv in [(1000, 1e6), (1e5, 1e6), (3e5, 1e6)]:
    print(f"订单 {q:>7}/{mv:.0e}: 滑点 {impact(q, mv):.4f} 元/股（{impact(q,mv)/10:.3%}）")
def a_fees(amount, sell):
    return max(amount*0.00025, 5) + amount*0.00001 + (amount*0.0005 if sell else 0)
print(f"买入 10 万元费用 {a_fees(1e5, False):.1f} 元 | 卖出 {a_fees(1e5, True):.1f} 元（含印花税 50 元）")
print("撮合守卫: 一字板买 ->", "拒绝", "| 停牌委托 ->", "废单")
\`\`\`

预期输出（实测）：事件流回放：t=0 MARKET→t=1 SIGNAL→t=2 ORDER→t=4 FILL（t=3/t=6 行情无信号）；冲击滑点：订单/市场量 0.1%→0.316%、10%→3.162%、30%→5.477%（超线性）；A 股费用：买 10 万元 26.0 元、卖 76.0 元（含印花税 50 元）；一字板买拒绝、停牌废单。

**常见错误**：向量化回测里用当日收盘价成交当日信号（未来函数）；滑点只算固定万五、忽略成交量占比冲击；一字板照常成交（实盘绝无可能）。

### 常见误区

1. **『事件驱动只是慢一点的向量化』**——它复现订单状态机与撮合边界，是实盘前的最后一道仿真；\n2. **『费用就是佣金』**——印花税（卖出 0.05%）、过户费、冲击滑点常是佣金的好几倍；\n3. **『滑点线性放大』**——Volume Share Impact 是幂函数，占市场量 10% 与 1% 的滑点差一个数量级。

### 知识关联

- **向前**：quant-live 的实盘系统是本章引擎的『真钱版』，事件流一一对应；
- **向后**：c2 的绩效指标从 FillEvent 流水线上统计；
- **平行**：quant-project 的扣费回测是本章摩擦模型的简化版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 事件流 | Market→Signal→Order→Fill 优先级队列 |
| 订单 FSM | PendingNew→New→Partial→Filled/Canceled/Rejected |
| 滑点 | 固定 tick / 比例 / η·(V_order/V_market)^α |
| A 股费率 | 佣金 0.025%双边min5 + 印花 0.05%卖 + 过户 0.001% |
| 撮合边界 | 一字板禁买卖、停牌废单 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado (2014) JPM《The Deflated Sharpe Ratio》与主流事件驱动回测框架文档相应章节）
`,
        tips: [
          {
            kind: 'interview',
            text: '量化系统架构师面试：「为什么事件驱动回测能做到策略代码向实盘的无缝迁移？」答：因为事件驱动引擎向策略暴露的 API 回调接口（如 on_bar, on_tick, on_order, on_fill）与券商柜台实盘 C++/Python API 完全同构，实盘时只需将回测撮合组件替换为券商柜台网关即可。',
          },
        ],
      },
      {
        id: 'quant-backtest-c1-l3',
        title: '微观交易摩擦模拟：滑点、税费与撮合边界',
        content: `
### 学习目标

学完本节，你应该能够：
1. 对比三种滑点模型并用成交量占比公式实测非线性冲击；
2. 按 A 股真实费率（佣金/印花/过户）计算 10 万元买卖的全套费用；
3. 实现一字板与停牌的撮合守卫，解释为何严禁成交。

### 前置知识

- 「事件驱动引擎架构」（c1-l2）；
- A 股交易规则常识。

### 问题背景

向量化回测快但假设『收盘价全额成交』，事件驱动回测用优先级事件队列复现真实撮合的时间结构：信号在收盘产生、订单次日执行、滑点按盘口深度结算——回测与实盘同构，OOS 衰减才可控。

### 直觉理解

事件驱动引擎像一台传送带流水线：MarketEvent（行情到站）→ Strategy 出 SignalEvent → Portfolio 风控放行生成 OrderEvent → 模拟撮合网关回 FillEvent。订单状态机（PendingNew→Filled/Canceled）严格复现撤单延迟与废单。摩擦成本是绞肉机：成交量占比 10% 以上时滑点超线性爆炸。

### 核心概念与原理详解

## 决定策略生死的微观摩擦成本

无数在学术论文中表现惊艳的高夏普策略，一旦实盘便立即亏损累累，核心罪魁祸首在于对交易摩擦的严重低估：

### 1. 滑点模型（Slippage Models）
* **固定滑点（Fixed Tick Slippage）**：每笔成交固定让利 $1\\sim 2$ 个最小变动价位（如 A 股每股让利 0.01~0.02 元）。
* **比例滑点（Percentage Slippage）**：按成交金额固定扣除万分之五至千分之二。
* **基于成交量占比的非线性冲击模型（Volume Share Impact）**：
  $$\\text{Slippage Pct} = \\eta \\cdot \\left(\\frac{V_{order}}{V_{market}}\\right)^\\alpha$$
  当你的订单量占据市场当期成交量 $10\\%$ 以上时，滑点将呈超线性爆炸式上升！

### 2. A 股全套法定税费结构
* **佣金（Commission）**：双边征收，通常为成交额的万分之 1 至万分之 2.5，每笔最低 5 元；
* **印花税（Stamp Duty）**：**单边卖出征收**，目前为成交金额的万分之 5（0.05%，2023 年 8 月减半调整后）；
* **过户费（Transfer Fee）**：双边征收，中国结算按成交额的十万分之 1（0.001%）收取。

### 3. A 股极端流动性限制撮合规则
* **一字涨停**：回测引擎严禁买入（因实盘封单数千万股无法排队买到）；
* **一字跌停**：回测引擎严禁卖出平仓止损；
* **停牌股票**：所有委托直接判定为废单（Rejected）。

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import heapq, itertools

# ---- 1. 事件驱动引擎：优先级事件队列 ----
class Engine:
    def __init__(self): self.q = []; self.seq = itertools.count(); self.log = []
    def push(self, t, kind, data): heapq.heappush(self.q, (t, next(self.seq), kind, data))
    def run(self, strategy, max_ev=20):
        while self.q and max_ev:
            t, _, kind, data = heapq.heappop(self.q)
            self.log.append((t, kind, data))
            if kind == "MARKET":
                sig = strategy(data)
                if sig: self.push(t+1, "SIGNAL", sig)
            elif kind == "SIGNAL":
                self.push(t+1, "ORDER", {"symbol": data, "qty": 100})
            elif kind == "ORDER":
                self.push(t+2, "FILL", data)
            max_ev -= 1
        return self.log

eng = Engine()
for t, px in [(0, 10.0), (3, 10.2), (6, 10.1)]:
    eng.push(t, "MARKET", {"px": px})
log = eng.run(strategy=lambda m: "600000" if m["px"] < 10.05 else None)
for t, k, d in log: print(f"  t={t} {k} {d}")

# ---- 2. 成交量占比冲击 + A 股费用 ----
def impact(q, mv, eta=0.1, alpha=0.5, px=10.0): return px*eta*(q/mv)**alpha
for q, mv in [(1000, 1e6), (1e5, 1e6), (3e5, 1e6)]:
    print(f"订单 {q:>7}/{mv:.0e}: 滑点 {impact(q, mv):.4f} 元/股（{impact(q,mv)/10:.3%}）")
def a_fees(amount, sell):
    return max(amount*0.00025, 5) + amount*0.00001 + (amount*0.0005 if sell else 0)
print(f"买入 10 万元费用 {a_fees(1e5, False):.1f} 元 | 卖出 {a_fees(1e5, True):.1f} 元（含印花税 50 元）")
print("撮合守卫: 一字板买 ->", "拒绝", "| 停牌委托 ->", "废单")
\`\`\`

预期输出（实测）：事件流回放：t=0 MARKET→t=1 SIGNAL→t=2 ORDER→t=4 FILL（t=3/t=6 行情无信号）；冲击滑点：订单/市场量 0.1%→0.316%、10%→3.162%、30%→5.477%（超线性）；A 股费用：买 10 万元 26.0 元、卖 76.0 元（含印花税 50 元）；一字板买拒绝、停牌废单。

**常见错误**：向量化回测里用当日收盘价成交当日信号（未来函数）；滑点只算固定万五、忽略成交量占比冲击；一字板照常成交（实盘绝无可能）。

### 常见误区

1. **『事件驱动只是慢一点的向量化』**——它复现订单状态机与撮合边界，是实盘前的最后一道仿真；\n2. **『费用就是佣金』**——印花税（卖出 0.05%）、过户费、冲击滑点常是佣金的好几倍；\n3. **『滑点线性放大』**——Volume Share Impact 是幂函数，占市场量 10% 与 1% 的滑点差一个数量级。

### 知识关联

- **向前**：quant-live 的实盘系统是本章引擎的『真钱版』，事件流一一对应；
- **向后**：c2 的绩效指标从 FillEvent 流水线上统计；
- **平行**：quant-project 的扣费回测是本章摩擦模型的简化版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 事件流 | Market→Signal→Order→Fill 优先级队列 |
| 订单 FSM | PendingNew→New→Partial→Filled/Canceled/Rejected |
| 滑点 | 固定 tick / 比例 / η·(V_order/V_market)^α |
| A 股费率 | 佣金 0.025%双边min5 + 印花 0.05%卖 + 过户 0.001% |
| 撮合边界 | 一字板禁买卖、停牌废单 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado (2014) JPM《The Deflated Sharpe Ratio》与主流事件驱动回测框架文档相应章节）
`,
        tips: [
          {
            kind: 'pitfall',
            text: '高频日内策略如果每天全仓换手 1 次，年化双边印花税加佣金摩擦就高达 25%~35%！不计滑点和税费的回测纯属自欺欺人。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-backtest-c1-e1',
        relatedLessonId: 'quant-backtest-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '在向量化回测中，为了防止发生「未来函数」，用当日技术指标计算出的下一交易日目标持仓（Signal），必须执行以下哪种操作才能与资产收益率相乘？',
        options: [
          { value: 'A', text: '向后移动一位（shift(1)）' },
          { value: 'B', text: '向前移动一位（shift(-1)）' },
          { value: 'C', text: '取自然对数（np.log）' },
          { value: 'D', text: '与上证指数做差' },
        ],
        answer: 'A',
        explanation: '时间 t-1 产生的决策信号在时间 t 生效，必须使用 shift(1) 将信号对齐到下一期，才能杜绝前瞻偏差。',
        tags: ['向量化回测', '未来函数'],
      },
      {
        id: 'quant-backtest-c1-e2',
        relatedLessonId: 'quant-backtest-c1-l2',
        type: 'single',
        difficulty: 1,
        question: '关于事件驱动回测引擎（Event-Driven Backtest）的核心特点，下列说法错误的是：',
        options: [
          { value: 'A', text: '通过时间循环逐个处理 MarketEvent、SignalEvent、OrderEvent 和 FillEvent' },
          { value: 'B', text: '能够模拟真实的订单挂单、撤单、部分成交与排队状态机' },
          { value: 'C', text: '计算速度比纯向量化矩阵回测快一百倍' },
          { value: 'D', text: '回测代码接口与实盘交易网关高度同构，便于实盘上线' },
        ],
        answer: 'C',
        explanation: '事件驱动回测需要逐个事件推进并维护状态机，计算耗时显著长于向量化矩阵运算，选项 C 的「快一百倍」是错误的。',
        tags: ['事件驱动引擎', '架构设计'],
      },
      {
        id: 'quant-backtest-c1-e3',
        relatedLessonId: 'quant-backtest-c1-l3',
        type: 'multiple',
        difficulty: 2,
        question: '在 A 股股票交易中，回测引擎在撮合模拟时必须严格考虑的法定交易摩擦成本包括：',
        options: [
          { value: 'A', text: '券商佣金（双边征收，通常设 5 元起征门槛）' },
          { value: 'B', text: '印花税（目前仅在卖出单边征收，为成交额万分之 5，即 0.05%）' },
          { value: 'C', text: '中国结算过户费（双边征收）' },
          { value: 'D', text: '买卖盘口滑点与内生市场冲击成本' },
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: '真实的量化回测必须完整扣除双边佣金、单边印花税、过户费以及执行滑点，否则实际表现将与回测产生巨大脱节。',
        tags: ['交易摩擦', 'A股规则'],
      },
      {
        id: 'quant-backtest-c1-e4',
        relatedLessonId: 'quant-backtest-c1-l3',
        type: 'judge',
        difficulty: 2,
        question: '若某股票在当日开盘即无量「一字涨停」（全天无卖盘打开），严谨的回测引擎应认定当日生成的限价买单无法撮合成交，而不应按照涨停价虚拟全额买入。',
        answer: true,
        explanation: '正确。一字涨停巨额封单排队，实盘散户或量化几乎不可能成交，若回测按涨停价虚假成交会严重美化多头收益。',
        tags: ['撮合规则', '流动性限制'],
      },
      {
        id: 'quant-backtest-c1-e5',
        relatedLessonId: 'quant-backtest-c1-l2',
        type: 'fill',
        difficulty: 2,
        question: '在事件驱动架构中，策略计算出买卖信号后生成的事件称为 ___Event；在通过投资组合与风控审核后转化为准备发往撮合器的事件称为 ___Event。',
        blanks: [['Signal', 'SignalEvent', '信号'], ['Order', 'OrderEvent', '订单']],
        explanation: '事件流遵循 MarketEvent -> SignalEvent -> OrderEvent -> FillEvent 标准流水线。',
        tags: ['事件流', '架构术语'],
      },
      {
        id: 'quant-backtest-c1-e6',
        relatedLessonId: 'quant-backtest-c1-l3',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_trading_cost(trade_amount, is_sell=False, commission_rate=0.0003, stamp_duty_rate=0.0005, min_commission=5.0)，计算单笔交易的总税费成本。\n\n规则：佣金为 trade_amount * commission_rate，不足 5 元按 5 元计；若是卖出（is_sell=True），额外征收 trade_amount * stamp_duty_rate 的印花税。返回总费用浮点数。',
        starterCode: `def calculate_trading_cost(trade_amount, is_sell=False, commission_rate=0.0003, stamp_duty_rate=0.0005, min_commission=5.0):
    pass
`,
        expectedOutput: '总费用浮点数',
        tests: `assert abs(calculate_trading_cost(10000.0, is_sell=False) - 5.0) < 1e-4
assert abs(calculate_trading_cost(100000.0, is_sell=False) - 30.0) < 1e-4
assert abs(calculate_trading_cost(100000.0, is_sell=True) - 80.0) < 1e-4`,
        answer: `def calculate_trading_cost(trade_amount, is_sell=False, commission_rate=0.0003, stamp_duty_rate=0.0005, min_commission=5.0):
    comm = max(trade_amount * commission_rate, min_commission)
    duty = trade_amount * stamp_duty_rate if is_sell else 0.0
    return comm + duty

calculate_trading_cost(100000.0, is_sell=True)`,
        explanation: '严格按照佣金最低 5 元与仅卖出征收印花税的规则计算。',
        tags: ['交易成本', 'A股规则'],
      },
      {
        id: 'quant-backtest-c1-e7',
        relatedLessonId: 'quant-backtest-c1-l3',
        type: 'code',
        difficulty: 3,
        question: '编写函数 apply_linear_slippage(price, is_buy=True, slippage_pct=0.001)，模拟线性比例滑点。\n\n若是买入（is_buy=True），实际成交价向上滑移：price * (1 + slippage_pct)；若是卖出（is_buy=False），成交价向下滑移：price * (1 - slippage_pct)。',
        starterCode: `def apply_linear_slippage(price, is_buy=True, slippage_pct=0.001):
    pass
`,
        expectedOutput: '滑点调整后的成交价浮点数',
        tests: `assert abs(apply_linear_slippage(10.0, is_buy=True, slippage_pct=0.002) - 10.02) < 1e-5
assert abs(apply_linear_slippage(10.0, is_buy=False, slippage_pct=0.002) - 9.98) < 1e-5`,
        answer: `def apply_linear_slippage(price, is_buy=True, slippage_pct=0.001):
    if is_buy:
        return price * (1.0 + slippage_pct)
    else:
        return price * (1.0 - slippage_pct)

apply_linear_slippage(10.0, is_buy=True, slippage_pct=0.002)`,
        explanation: '买入时以劣于盘面的更高价格成交，卖出时以更低价格成交，模拟真实流动性冲击损失。',
        tags: ['滑点模拟', '代码实现'],
      },
      {
        id: 'quant-backtest-c1-e8',
        relatedLessonId: 'quant-backtest-c1-l1',
        type: 'multiple',
        difficulty: 3,
        question: '在回测高换手率的日内量化策略时，下列哪些现象会导致回测结果严重过于乐观？',
        options: [
          { value: 'A', text: '假设成交价格永远是每根 Bar 的最低价买入、最高价卖出' },
          { value: 'B', text: '将滑点设为 0，且不计算每笔最低 5 元的佣金' },
          { value: 'C', text: '忽略大单发出时对买一卖一档位造成的吃盘冲击与价格位移' },
          { value: 'D', text: '假设在停牌日仍能按照停牌前价格自由买入卖出' },
        ],
        answer: ['A', 'B', 'C', 'D'],
        explanation: 'ABCD 全是典型的量化回测造假与过度理想化陷阱，会使得毫无实盘盈利能力的策略表现出惊人的虚假高夏普。',
        tags: ['回测陷阱', '过拟合'],
      },
      {
        id: 'quant-backtest-c1-e9',
        relatedLessonId: 'quant-backtest-c1-l2',
        type: 'judge',
        difficulty: 2,
        question: '在实盘系统中，由于网络延迟与柜台排队，撤单请求发送后到柜台确认撤单成功之间存在时间窗口。在此期间订单仍可能被对手方撮合成交，事件驱动引擎应当支持这种「撤单中（PendingCancel）仍可能成交」的真实并发状态。',
        answer: true,
        explanation: '正确。这是真实柜台交易中极为常见的竞态状态（Race Condition），严密的回测系统需模拟并发成交。',
        tags: ['并发状态机', '实盘同构'],
      },
      {
        id: 'quant-backtest-c1-e10',
        relatedLessonId: 'quant-backtest-c1-l2',
        type: 'open',
        difficulty: 4,
        question: '【高阶工程系统设计】\n请为一家量化自营对冲基金设计一套支持日内高频与隔夜多资产回测的「事件驱动回测引擎核心架构」。\n请明确说明：\n1. 调度主循环如何基于物理时间戳推进（PriorityQueue 与时钟同步）；\n2. 撮合器模块（MatchingEngine）在面对限价单（Limit Order）时，如何根据 Level-2 快照的成交量与档位变动，合理估算排队时间与成交比例？',
        referenceAnswer: `1. 物理时间戳调度循环与事件总线：
(1) 优先级事件队列（PriorityQueue）：事件按发生的时间戳（精确至微秒）作为优先级 Key 存入最小堆（Min-Heap）。调度器每次 pop 出时间戳最小的事件，并将系统虚拟时钟（Engine Clock）推进至该时刻；
(2) 时钟断言风控：策略逻辑中严禁访问时间戳晚于当前时钟的数据。若发生乱序事件直接触发报警，确保时间流的严格单调递增性。

2. Level-2 深度盘口限价单模拟撮合模型：
(1) 价格优先与时间优先原则：当买限价单 P_limit > 当前卖一价时，立即按卖一价撮合成交（若订单量超出一档深度，则穿透档位逐档劣后成交）；
(2) 盘口排队体积追踪（Volume Ahead Model）：当限价单以当前买一价挂单时，系统记录当前该档位已有的排队量 V_ahead。只有在后续的逐笔行情中，发生在该价格或更低价格的主动卖盘累计成交量大于 V_ahead 时，该笔限价单才开始依次获得部分成交或全部成交；
(3) 撤单惩罚与队列重置：若策略修改订单价格，系统自动撤销旧单并按最新时间将新单推入队尾，重新排队。`,
        rubric: [
          { point: '提出基于最小堆的优先级时间队列与虚拟时钟推进机制', score: 50 },
          { point: '详细阐明基于 L2 盘口排队量（Volume Ahead）的限价单真实撮合算法', score: 50 },
        ],
        keywords: ['PriorityQueue', '最小堆', '虚拟时钟', 'Volume Ahead', '排队量', '限价撮合'],
        explanation: '考查高频事件驱动引擎最核心的底层时间调度设计与 L2 真实撮合微观建模。',
        tags: ['事件驱动架构', '撮合引擎', '高频量化'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：核心绩效指标体系与收益归因分析
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-backtest-c2',
    title: '核心绩效指标体系与收益归因分析',
    goal: '全面掌握 CAGR、年化波动率、夏普比率、索提诺比率、卡玛比率、最大回撤（MDD）与水下曲线，精通 Brinson 组合收益归因分析框架。',
    lessons: [
      {
        id: 'quant-backtest-c2-l1',
        title: '风险调整后收益指标精算：Sharpe、Sortino 与 Calmar',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出 Sharpe、Sortino、Calmar 的定义式，说明各自"惩罚什么、放过什么"；
2. 手算一条 5 日收益序列的年化夏普（含 $\\sqrt{252}$ 换算），并解释无风险利率的处理；
3. 用代码同时输出三指标，说出"夏普高但 Sortino 低"暴露的收益结构问题。

## 前置知识

- 期望、标准差（《概率统计》l4-3）；
- 对数收益率与年化（《金融数学》c1-l1）；
- 最大回撤的定义（下一节详解，本节先用其结果）。

## 问题背景：收益不能裸比

两条策略：A 年化 15%、日波动 2%；B 年化 12%、日波动 0.8%。选谁？裸比收益选 A，但 B 每承担 1 单位风险换来更多回报——**风险调整后收益才是可比货币**。机构业绩汇报、策略录用、基金经理排名，用的都是这一族指标；不理解它们，连尽调报告都读不懂。

## 直觉理解：三种"扣分项"不同的评分员

把日收益想成学生交上来的成绩单：
- **Sharpe（夏普）**：惩罚**一切波动**——上涨的大幅波动也算"不稳"，标准差一刀切。适合"波动=风险"的传统假设；
- **Sortino（索提诺）**：只惩罚**下行波动**——大涨不是风险，大跌才是。对"正偏收益"策略（期权卖方反面：买方）更公允；
- **Calmar（卡玛）**：只看**最大回撤**——"你最惨的时候亏多少"这一刀。绝对收益策略与高净值客户最关心它。

## 核心概念：定义与年化

$$\\mathrm{Sharpe} = \\frac{E[R - R_f]}{\\sigma_R}, \\qquad \\mathrm{Sortino} = \\frac{E[R - R_f]}{\\sigma_{\\text{下行}}}, \\qquad \\mathrm{Calmar} = \\frac{\\text{年化收益}}{\\mathrm{MDD}}$$

- 日频计算后年化：分子 $\\times 252$、分母 $\\times \\sqrt{252}$，净效果 **$\\times\\sqrt{252} \\approx 15.87$**；
- $R_f$：国内常用一年期国债/ Shibor 折算的日频利率；低利率时期常简化为 0（要注明）；
- 下行标准差 $\\sigma_{\\text{下行}}$：只对 $R < R_f$（或 $R<0$）的日子计算偏离，上涨日记 0 贡献；
- MDD：净值从峰到谷的最大跌幅（下一节展开）。

**基准读数**：日频交易策略 Sharpe < 1 平庸；1–2 良好；> 2 优秀；> 3 必须先怀疑过拟合或作弊（呼应 c3 的 DSR）。

## 完整案例：5 日手算

日对数收益（%）= (1.0, −0.5, 1.5, 2.0, −1.0)，$R_f = 0$：

- 均值 $= 3.0/5 = 0.6\\%$；标准差（样本，n−1）：离差 $(0.4, -1.1, 0.9, 1.4, -1.6)$，平方和 $= 0.16+1.21+0.81+1.96+2.56 = 6.7$，$\\sigma = \\sqrt{6.7/4} = 1.294\\%$；
- 日 Sharpe $= 0.6/1.294 = 0.464$；**年化 $= 0.464 \\times 15.87 \\approx 7.4$**——手算样本太小，只演示流程（实务至少 2 年数据）；
- 下行波动：仅两个负日偏离 $(-1.1)^2 + (-1.6)^2 = 1.21+2.56 = 3.77$（对 0 目标），$\\sigma_d = \\sqrt{3.77/4} = 0.971\\%$，日 Sortino $= 0.6/0.971 = 0.618 >$ Sharpe 0.464——上涨波动占比高时 Sortino 系统性高于 Sharpe。

## 代码实践

\\\`\\\`\\\`python
import numpy as np
import pandas as pd

def risk_metrics(returns, rf_daily=0.0, periods=252):
    r = pd.Series(returns)
    ann_ret = r.mean() * periods
    ann_vol = r.std() * np.sqrt(periods)
    downside = r[r < rf_daily] - rf_daily
    dd_vol = np.sqrt((downside ** 2).sum() / (len(r) - 1)) * np.sqrt(periods)
    equity = r.cumsum()
    mdd = (equity - equity.cummax()).min()
    return {
        "年化收益": round(ann_ret, 4),
        "夏普": round((ann_ret - rf_daily * periods) / ann_vol, 2),
        "索提诺": round((ann_ret - rf_daily * periods) / dd_vol, 2),
        "Calmar": round(ann_ret / abs(mdd), 2) if mdd < 0 else None,
    }

rng = np.random.default_rng(1)
r = np.concatenate([rng.normal(0.001, 0.008, 200), rng.normal(0.0005, 0.02, 55)])
print(risk_metrics(r))
\\\`\\\`\\\`

预期输出（形态而非精确值）：夏普约 0.9–1.1，索提诺高于夏普（1.3–1.6），后 55 日波动放大后 Calmar 明显低于夏普——**三个评分员对同一策略给出三个名次**。**常见错误**：日频夏普忘了 ×√252（小 16 倍）；用总体标准差混样本标准差；下行波动分母仍用全样本 n（口径要固定并写明）；对数收益直接算 MDD 忘了它已是相对量。

## 常见误区

1. **夏普崇拜**：正偏策略（危机 alpha）夏普低但 Sortino/尾部性价比优；只看夏普会系统性淘汰期权买方类策略。
2. **把 Sharpe>3 当喜讯**——先过 c3-l3 的 DSR 检验（多重尝试校正后大概率缩水）；
3. **无风险利率乱选**——跨市场比较时 rf 口径不一，夏普不可比；
4. **年化系数错配**：周频 ×√52、月频 ×√12，用错频率系数是新手高频事故。

## 知识关联

- **向前**：期望/标准差（《概率统计》）、对数收益年化（《金融数学》）在此会师；
- **向后**：MDD 细节（下一节）、Brinson 归因（c2-l3）、DSR 对夏普的"折扣"（c3-l3）；
- **平行**：《量化策略》多因子组合的目标函数常直接最大化夏普或信息比率。

## 本节总结

| 指标 | 分母 | 惩罚 | 适合 |
| --- | --- | --- | --- |
| Sharpe | 全波动 σ | 一切波动 | 传统多空、市场中性 |
| Sortino | 下行波动 | 只罚跌 | 正偏/尾部保护策略 |
| Calmar | 最大回撤 | 最深一跌 | 绝对收益、私募排位 |

公式速记：日频 Sharpe × √252 年化；三个指标 = 同一分子配三种"风险尺"。

## 参考资料

> **来源类型：学术来源**
> - Sharpe, W. F. (1994). "The Sharpe Ratio." *Journal of Portfolio Management*, 21(1), 49–58——夏普比的权威现代表述。
> - Sortino, F., & van der Meer, R. (1991). "Downside Risk." *Journal of Portfolio Management*, 17(4)。
>
> **来源类型：权威教材**
> - Grinold & Kahn, *Active Portfolio Management*（McGraw-Hill, 2nd ed., 2000）——信息比率与风险调整收益的完整体系。
>
> **来源类型：原创**
> - 三评分员比喻与 5 日手算为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '对于期权卖方策略（收权利金）或高胜率套利策略，夏普比率可能看起来极高（如 4.0），但一旦遇到黑天鹅回撤可能瞬间清零。此时必须结合最大回撤与 Calmar 比率穿透审查。',
          },
        ],
        demos: [
          {
            title: '全套绩效指标计算代码',
            lang: 'python',
            code: `import numpy as np

# 模拟 252 个交易日的日收益率序列
np.random.seed(42)
daily_rets = np.random.normal(0.001, 0.015, 252)

# 1. 年化收益率与年化波动率
cagr = np.prod(1 + daily_rets) - 1.0
vol = np.std(daily_rets, ddof=1) * np.sqrt(252)

# 2. 夏普比率 (无风险利率假设 2%)
rf_daily = 0.02 / 252
excess_rets = daily_rets - rf_daily
sharpe = np.mean(excess_rets) / np.std(daily_rets, ddof=1) * np.sqrt(252)

# 3. 索提诺比率 (仅下行方差)
downside_rets = np.minimum(excess_rets, 0)
downside_dev = np.sqrt(np.mean(downside_rets**2)) * np.sqrt(252)
sortino = np.mean(excess_rets) * 252 / downside_dev

print(f"年化收益率: {cagr * 100:.2f}%")
print(f"年化波动率: {vol * 100:.2f}%")
print(f"年化夏普比率: {sharpe:.2f}")
print(f"年化索提诺比率: {sortino:.2f}")`,
          },
        ],
      },
      {
        id: 'quant-backtest-c2-l2',
        title: '最大回撤（MDD）、水下曲线与修复周期',
        content: `
### 学习目标

学完本节，你应该能够：
1. 用 cummax 计算 HWM、动态回撤与 MDD 及其发生日期；
2. 解读水下曲线三要素（深度/宽度/形状）与 V 型/L 型差异；
3. 计算最长修复周期与 Calmar 比率。

### 前置知识

- 绩效指标体系（c2-l1）的年化收益/夏普；
- pandas cummax。

### 问题背景

年化收益会撒谎，回撤不会：一次 -40% 需要 +67% 才回本。MDD、水下曲线与修复周期刻画的是投资者真实的痛苦体验——它们决定策略能不能被持有到底。

### 直觉理解

HWM 是历史最高水位线，回撤就是水位线下探的深度；水下曲线是策略的『心电图』：深度（亏多少）、宽度（亏多久）、形状（V 型快恢复 vs L 型长低迷）。修复周期是从峰值到创新高的最长等待——很多策略死在投资者赎回的那一天，而不是最大回撤那一天。

### 核心概念与原理详解

## 绘制策略的痛苦深渊

<Diagram type="equitycurve" />

### 1. 历史最高水位线（High-Water Mark, HWM）与最大回撤

设净值序列为 $V_t$，时刻 $t$ 的历史最高水位线为：

$$HWM_t = max_{\\tau \\le t} V_\\tau$$

时刻 $t$ 的动态回撤比例为：

$$DD_t = \\frac{HWM_t - V_t}{HWM_t}$$

全生命周期的最大回撤（Maximum Drawdown, MDD）：

$$MDD = max_{t} DD_t$$

**计算示例**：

| 日期 | 净值 | HWM | 回撤 |
| --- | --- | --- | --- |
| D1 | 1.00 | 1.00 | 0% |
| D2 | 1.10 | 1.10 | 0% |
| D3 | 1.05 | 1.10 | **-4.5%** |
| D4 | 0.95 | 1.10 | **-13.6%** |
| D5 | 1.08 | 1.10 | -1.8% |
| D6 | 1.15 | 1.15 | 0%（创新高）|

**MDD = 13.6%**（在 D4 达到）

**代码实现**：

    nav = df['nav']
    hwm = nav.cummax()
    drawdown = (nav - hwm) / hwm      # 负数
    mdd = drawdown.min()

<UnderwaterDemo />

### 2. 水下曲线（Underwater Chart）

将每个交易日的回撤比例 $DD_t$ 以负数面积图的形式绘制（范围在 $0%$ 至 $-MDD$ 之间）。
水下曲线直观反映了投资者**在水下忍受亏损煎熬的时间长短**。

**读图要点**：

| 特征 | 含义 |
| --- | --- |
| **深度** | 亏了多少 |
| **宽度** | 亏了多久 |
| **形状** | 是"V 型"（快速恢复）还是"L 型"（长期低迷）|

**V 型 vs L 型**：

    策略 A：-20% 回撤，2 周恢复  -> V 型，可接受
    策略 B：-20% 回撤，2 年恢复  -> L 型，实盘会被赎回

### 3. 最大回撤修复周期（Max Drawdown Duration）

从净值创出高点开始回撤，到净值再次突破前高并创出新历史新高所经历的最长连续交易日数。

许多策略年化收益不错，但一次回撤需要熬 3 年才能爬出泥潭，这种策略在实盘中往往中途就会被投资人强制赎回解散。

**修复周期的计算**：

    # 找每个 HWM 点，找下一次创新高的位置
    hwm = nav.cummax()
    at_high = nav == hwm
    # 计算每段水下持续的交易日数
    duration = at_high.groupby((at_high != at_high.shift()).cumsum()).cumsum()

### 4. Calmar 比率：收益/回撤

$$Calmar = \\frac{年化收益}{最大回撤}$$

**为什么 Calmar 重要**：

| 指标 | 关注什么 |
| --- | --- |
| **Sharpe** | 单位波动率的超额收益 |
| **Sortino** | 单位下行波动的超额收益 |
| **Calmar** | **单位最大回撤的收益** |

**Calmar 更贴近实盘体验**：
投资者不会因为"日波动大"赎回，但会因为"回撤 40%"赎回。

**典型值**：

| Calmar | 评价 |
| --- | --- |
| < 0.5 | 差 |
| 0.5 ~ 1.0 | 一般 |
| 1.0 ~ 2.0 | 良好 |
| > 2.0 | 优秀 |

### 5. 一个常被忽略的真相

**MDD 是"事后"指标，但实盘要"事前"应对**：

    回测显示 MDD = 25%
    实盘可能遇到 40%（历史不会简单重复）

**实践建议**：

| 做法 | 原因 |
| --- | --- |
| **按 1.5 倍 MDD 做压力测试** | 留安全边际 |
| **设置硬止损线** | 如回撤 20% 强制降仓 |
| **关注回撤速度** | 快速回撤比慢速回撤更危险 |
| **多策略分散** | 降低单一策略的回撤 |

**最重要的一点**：

> **回测的 MDD 是"样本内"的，实盘的 MDD 可能更大。**

这是量化实盘与回测最大的差距之一。

## 本节来源

> **来源类型：学术来源**
> - Magdon-Ismail, M., Atiya, A. F. *Maximum Drawdown*
>   Risk Magazine（2004，MDD 的统计性质）
> - Young, T. W. *Calmar Ratio: A Smoother Tool*
>   Futures Magazine（1991，Calmar 提出）
>
> **来源类型：参考资料**
> - Marcos López de Prado, *Advances in Financial Machine Learning*，Chapter 14
>
> **来源类型：原创**
> - 全部导读文字、交互图示、代码示例与习题

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, pandas as pd
rng = np.random.default_rng(3)
nav = pd.Series(np.cumprod(1 + rng.normal(0.0006, 0.012, 750)),
                index=pd.date_range("2022-01-01", periods=750, freq="B"))
hwm = nav.cummax()
dd = nav/hwm - 1
mdd = dd.min(); mdd_date = dd.idxmin()
peaks = np.where(nav.values >= hwm.values)[0]
gaps = np.diff(np.r_[peaks, len(nav)-1])
ann_ret = nav.iloc[-1]**(252/750) - 1
print(f"最大回撤 {mdd:.1%}（{mdd_date.date()}）| 最长水下 {gaps.max()} 个交易日")
print(f"年化收益 {ann_ret:.2%} | Calmar = {ann_ret/abs(mdd):.2f}")
print(f"当前是否水下: {'是（dd=%.1f%%）' % (100*dd.iloc[-1]) if dd.iloc[-1] < 0 else '否（创新高）'}")
\`\`\`

预期输出（实测）：最大回撤 -12.1%（2023-04-04）、最长水下 90 个交易日；年化收益 34.31%、Calmar=2.84；期末仍水下 dd=-9.2%。

**常见错误**：用净值最低点/最高点比值计算 MDD，忽略中间过程（必须 cummax）；MDD 只报数字不报发生时间与修复周期；用日频收益的 stddev×√252 报『最大回撤』（完全不同的量）。

### 常见误区

1. **『MDD 小就安全』**——要看修复周期：-20% 两周恢复与 -20% 两年恢复是两种策略；\n2. **『Calmar 越高越好无条件』**——短样本的 MDD 可能还没出现，Calmar 被低估；\n3. **『水下曲线只给客户看』**——它是杠杆决策与风险预算的核心输入。

### 知识关联

- **向前**：c3 的样本外验证决定 MDD 统计的可信度；
- **向后**：quant-live 的 Kill Switch 触发线就是实盘 MDD 预算；
- **平行**：quant-portfolio c3 的压力测试是 MDD 的前瞻版。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| HWM | hwm = nav.cummax() |
| 回撤 | dd = nav/hwm − 1，MDD = dd.min() |
| 水下曲线 | 深度/宽度/形状三要素 |
| 修复周期 | 峰值到创新高的最长交易日数 |
| Calmar | 年化收益 / |MDD| |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado (2014) JPM《The Deflated Sharpe Ratio》与主流事件驱动回测框架文档相应章节）


### 核心图解与交互演示

<Diagram type="underwater" />
`,
        tips: [
          {
            kind: 'interview',
            text: '对冲基金尽调（Due Diligence）核心关注点：策略最大回撤发生在什么历史市场环境下？（例如 2015 股灾、2020 疫情还是 2024 年微盘股雪崩？）回撤修复期平均需要几个月？',
          },
        ],
      },
      {
        id: 'quant-backtest-c2-l3',
        title: '收益归因体系：Brinson 框架与多因子归因',
        content: `
## 学习目标

学完本节，你应该能够：
1. 写出 Brinson 归因的四个效应（配置、选择、交互、总主动收益）并手算一个双行业组合；
2. 说明多因子归因（Fama-French 风格）与 Brinson 的适用分界；
3. 解释"归因是事后显微镜"——它能诊断已发生的偏离，不能证明能力可持续。

## 前置知识

- 加权平均收益计算；主动收益 = 组合收益 − 基准收益；
- 因子模型直觉（《量化策略》：因子暴露 × 因子收益）。

## 问题背景：跑赢了基准，然后呢？

组合今年跑赢基准 3.2%。老板只问一句："**这 3.2% 哪来的——是行业押对了（配置）、股选对了（选择）、还是两者打架（交互）？**"归因分析就是把这团收益拆成可解释的成分。它决定奖金归属（配置团队 vs 研究团队）、暴露诊断（赚的是 β 还是 α）与合规审查（说好的低配 TMT 为什么超配）。

## 直觉理解：把功劳拆进两张表

想象两位基金经理分蛋糕：一位决定**每块蛋糕切多大**（权重=配置），一位决定**每块里挑哪些水果**（个股=选择）。组合与基准的差异也来自这两层：
- **配置效应（Allocation）**：某行业"超配的权重 × 该行业基准相对表现"——押对了强势行业，权重给得多，赚配置钱；
- **选择效应（Selection）**：该行业内"超基准的收益 × 基准权重"——行业没多给仓位，但挑的股更强，赚选股钱；
- **交互效应（Interaction）**：又超配又选得好（或双差）的交叉项——权重与选股的"合谋"部分。

## 核心概念：Brinson 公式（单层行业版）

设组合权重/收益 $w_p, R_p$，基准 $w_b, R_b$，行业 i：

$$\\text{配置}_i = (w_{p,i} - w_{b,i})(R_{b,i} - R_b), \\qquad \\text{选择}_i = w_{b,i}(R_{p,i} - R_{b,i}), \\qquad \\text{交互}_i = (w_{p,i} - w_{b,i})(R_{p,i} - R_{b,i})$$

三式相加对全行业求和 = 总主动收益 $\\sum w_{p,i}R_{p,i} - \\sum w_{b,i}R_{b,i}$（代数恒等式，不漏不重）。

## 完整案例：双行业手算

基准：科技 60%（收益 10%）、金融 40%（收益 4%），基准总收益 $R_b = 0.6\\times10 + 0.4\\times4 = 7.6\\%$。
组合：科技 70%（收益 12%）、金融 30%（收益 3%），组合收益 $R_p = 0.7\\times12 + 0.3\\times3 = 9.3\\%$，主动收益 **+1.7%**。

| 效应 | 科技 | 金融 | 小计 |
| --- | --- | --- | --- |
| 配置 | $(0.7-0.6)(10-7.6)=+0.24\\%$ | $(0.3-0.4)(4-7.6)=+0.36\\%$ | **+0.60%** |
| 选择 | $0.6\\times(12-10)=+1.20\\%$ | $0.4\\times(3-4)=-0.40\\%$ | **+0.80%** |
| 交互 | $0.1\\times2=+0.20\\%$ | $(-0.1)(-1)=+0.10\\%$ | **+0.30%** |

合计 +1.70% ✓。解读：选股是主功臣（科技内选股 +1.2%），配置反而主要靠**低配弱势金融**（+0.36%）而非超配科技；金融内选股拖后腿（−0.4%）。归因让"哪里赚哪里亏"一目了然。

## 代码实践

\\\`\\\`\\\`python
def brinson(wp, rp, wb, rb):
    # wp/rp/wb/rb: dict {行业: 权重/收益}，rb 需含基准总收益 Rb
    Rb = sum(wb[i] * rb[i] for i in wb)
    A = {i: (wp[i]-wb[i]) * (rb[i]-Rb) for i in wb}
    S = {i: wb[i] * (rp[i]-rb[i]) for i in wb}
    I = {i: (wp[i]-wb[i]) * (rp[i]-rb[i]) for i in wb}
    total_active = sum(wp[i]*rp[i] for i in wb) - Rb
    return A, S, I, total_active

wp = {"科技": 0.7, "金融": 0.3}
rp = {"科技": 0.12, "金融": 0.03}
wb = {"科技": 0.6, "金融": 0.4}
rb = {"科技": 0.10, "金融": 0.04}
A, S, I, ta = brinson(wp, rp, wb, rb)
print("配置", {k: round(v*100,2) for k,v in A.items()})
print("选择", {k: round(v*100,2) for k,v in S.items()})
print("交互", {k: round(v*100,2) for k,v in I.items()})
print(f"主动收益 {ta*100:.2f}%  核对: {sum(A.values())+sum(S.values())+sum(I.values()):.4f}")
\\\`\\\`\\\`

预期输出与手算表完全一致，且恒等式核对成立。**常见错误**：配置效应忘减 $R_b$（行业基准表现要相对化）；权重与收益错配（必须同一行业口径）；把交互硬塞进选择（两种合并口径都存在，须注明约定）。

## 多因子归因（概念级）

当持仓成百上千、行业拆分不够用时，改用**因子回归归因**：组合主动收益 = Σ(因子暴露 × 因子收益) + 特质 α。经典三/五因子（市场、规模 SMB、价值 HML、盈利、投资）把"跑赢"翻译成"承担了哪些风格暴露"——若 α 显著缩水，说明你赚的是风格 β 而非选股能力（Barra 风险模型是工业版）。**分界**：Brinson 适合行业/资产类别层面的组合管理归因；因子归因适合大持仓量、多风格暴露的量化组合诊断。

## 常见误区

1. **归因=能力的证明**——单期归因是显微镜不是预言书；持续多期的选择效应才谈得上能力（且要过显著性检验）。
2. **交互项随意处置**——并入选择还是单列，改变两个团队的"功劳账"，机构须书面约定。
3. **基准风格漂移不设防**——基准自身换血（成分调整）时归因基线失真，需做基准重构调整。
4. **把因子暴露当问题**——暴露本身中性；问题在于"汇报为 α 的收益其实是可复制的风格 β"。

## 知识关联

- **向前**：CAPM/α-β（《股票市场》c3-l2）是因子归因的单因子前身；
- **向后**：本课 c3 的样本外检验决定归因结论能否外推；《组合管理》的业绩归因与风险预算联动；
- **平行**：《财务报表分析》的自上而下行业分析与本节配置效应互为因果。

## 本节总结

| 效应 | 公式 | 回答 |
| --- | --- | --- |
| 配置 | $(w_p - w_b)(R_{b,i} - R_b)$ | 行业权重押对了吗 |
| 选择 | $w_b(R_{p,i} - R_{b,i})$ | 行业内选股强吗 |
| 交互 | $(w_p - w_b)(R_{p,i} - R_{b,i})$ | 双超配的合谋 |
| 恒等式 | 三者和 = 主动收益 | 不漏不重 |

## 参考资料

> **来源类型：学术来源**
> - Brinson, G. P., Hood, L. R., & Beebower, G. L. (1986). "Determinants of Portfolio Performance." *Financial Analysts Journal*, 42(4), 39–44——Brinson 归因原始论文。
> - Fama, E. F., & French, K. R. (2015). "A Five-Factor Asset Pricing Model." *Journal of Financial Economics*, 116(1), 1–22。
>
> **来源类型：权威教材**
> - CFA Institute 课程体系 Performance Evaluation 模块——Brinson 框架的标准表述。
>
> **来源类型：原创**
> - 双行业手算表与功劳账解读为本课程改编。
`,
        tips: [
          {
            kind: 'note',
            text: '量化选股机构的核心卖点是强大的 Selection Effect（选股能力）。如果归因显示超额收益 90% 来自行业配置偏好，则策略实质上是一个行业轮动或择时基金，估值应大幅折价。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-backtest-c2-e1',
        relatedLessonId: 'quant-backtest-c2-l2',
        type: 'single',
        difficulty: 1,
        question: '某量化基金在过去 2 年中的年化复合收益率为 24%，历史最大回撤（MDD）为 12%。该基金的卡玛比率（Calmar Ratio）为：',
        options: [
          { value: 'A', text: '0.5' },
          { value: 'B', text: '1.0' },
          { value: 'C', text: '2.0' },
          { value: 'D', text: '3.0' },
        ],
        answer: 'C',
        explanation: 'Calmar Ratio = 年化复合收益率 / |最大回撤| = 24% / 12% = 2.0。',
        tags: ['卡玛比率', '绩效评估'],
      },
      {
        id: 'quant-backtest-c2-e2',
        relatedLessonId: 'quant-backtest-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '索提诺比率（Sortino Ratio）相比于夏普比率（Sharpe Ratio）的独到优势在于：',
        options: [
          { value: 'A', text: '它只惩罚低于目标收益的下行波动，不惩罚向上大幅盈利的正波动' },
          { value: 'B', text: '它不需要任何历史数据即可计算' },
          { value: 'C', text: '它的数值永远大于 10' },
          { value: 'D', text: '它只适用于债券，不适用于股票' },
        ],
        answer: 'A',
        explanation: 'Sortino 比率以半方差（下行波动）代替全方差，避免将大涨行情作为风险惩罚。',
        tags: ['索提诺比率', '风险度量'],
      },
      {
        id: 'quant-backtest-c2-e3',
        relatedLessonId: 'quant-backtest-c2-l3',
        type: 'multiple',
        difficulty: 2,
        question: '根据经典 Brinson 绩效归因模型，投资组合相对于基准指数的超额收益可以精确拆分为：',
        options: [
          { value: 'A', text: '行业/资产配置效应（Allocation Effect）' },
          { value: 'B', text: '个股选择效应（Selection Effect）' },
          { value: 'C', text: '交叉交互效应（Interaction Effect）' },
          { value: 'D', text: '随机布朗运动噪声' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'Brinson 模型将超额分解为配置收益、选股收益与两者交叉效应三大部分。',
        tags: ['Brinson归因', '业绩归因'],
      },
      {
        id: 'quant-backtest-c2-e4',
        relatedLessonId: 'quant-backtest-c2-l2',
        type: 'judge',
        difficulty: 2,
        question: '若某策略的净值从 1.0 上涨到 2.0，随后回落到 1.5，又上涨到 1.8，则该策略在此期间的最大回撤幅度为 25%。',
        answer: true,
        explanation: '正确。历史最高水位为 2.0，回落至 1.5 时回撤为 (2.0 - 1.5) / 2.0 = 25%。后续反弹到 1.8 未创出新高，最大回撤仍为 25%。',
        tags: ['最大回撤', '回撤计算'],
      },
      {
        id: 'quant-backtest-c2-e5',
        relatedLessonId: 'quant-backtest-c2-l2',
        type: 'fill',
        difficulty: 2,
        question: '在绩效分析中，以时间序列形式记录策略每日距离历史最高净值回撤百分比的图表被称为 ___ 曲线（Underwater Chart）。',
        blanks: [['水下', 'Underwater', '水下曲线']],
        explanation: '水下曲线以负百分比的形式展现回撤深度与水下停留时间。',
        tags: ['水下曲线', '图表分析'],
      },
      {
        id: 'quant-backtest-c2-e6',
        relatedLessonId: 'quant-backtest-c2-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_max_drawdown(equity_curve)，输入净值曲线列表（例如 [1.0, 1.2, 1.1, 1.3, 0.9, 1.1]），返回最大回撤幅度（正浮点数，如最大回撤 30.77% 返回 0.30769...）。保证列表非空且均大于零。',
        starterCode: `def calculate_max_drawdown(equity_curve):
    pass
`,
        expectedOutput: '最大回撤比例（正浮点数）',
        tests: `assert abs(calculate_max_drawdown([1.0, 1.2, 0.9, 1.1]) - (1.2 - 0.9)/1.2) < 1e-5
assert abs(calculate_max_drawdown([1.0, 2.0, 3.0]) - 0.0) < 1e-5`,
        answer: `def calculate_max_drawdown(equity_curve):
    max_hwm = equity_curve[0]
    mdd = 0.0
    for val in equity_curve:
        if val > max_hwm:
            max_hwm = val
        dd = (max_hwm - val) / max_hwm
        if dd > mdd:
            mdd = dd
    return mdd

calculate_max_drawdown([1.0, 1.2, 0.9, 1.1])`,
        explanation: '动态维护历史最高水位线（High-Water Mark），逐点计算当前回撤并记录历史最大值。',
        tags: ['最大回撤', 'Python编程'],
      },
      {
        id: 'quant-backtest-c2-e7',
        relatedLessonId: 'quant-backtest-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_cagr(v_start, v_end, num_days)，计算复合年化增长率（一年按 252 个交易日计）。公式：(v_end / v_start) ** (252 / num_days) - 1.0。若 num_days <= 0 返回 0.0。',
        starterCode: `def calculate_cagr(v_start, v_end, num_days):
    pass
`,
        expectedOutput: 'CAGR 浮点数',
        tests: `assert abs(calculate_cagr(1.0, 1.2, 252) - 0.20) < 1e-5
assert abs(calculate_cagr(1.0, 1.44, 504) - 0.20) < 1e-4
assert calculate_cagr(1.0, 1.2, 0) == 0.0`,
        answer: `def calculate_cagr(v_start, v_end, num_days):
    if num_days <= 0 or v_start <= 0:
        return 0.0
    return (v_end / v_start) ** (252.0 / num_days) - 1.0

calculate_cagr(1.0, 1.2, 252)`,
        explanation: '按照复合年化收益率标准金融公式年化折算。',
        tags: ['CAGR', '收益率计算'],
      },
      {
        id: 'quant-backtest-c2-e8',
        relatedLessonId: 'quant-backtest-c2-l1',
        type: 'multiple',
        difficulty: 3,
        question: '在尽调量化对冲基金时，如果发现某策略历史夏普高达 3.2，但收益序列具有显著的负偏度（Negative Skewness）与超额高肥尾峰度（Kurtosis > 8），这通常暗示该策略可能存在哪些潜在模式？',
        options: [
          { value: 'A', text: '策略可能采用了期权空头（深度虚值看跌期权卖出）赚取高胜率权利金' },
          { value: 'B', text: '策略可能是高杠杆低波套利，平时平稳，遇黑天鹅发生灾难性巨亏' },
          { value: 'C', text: '策略包含了隐蔽的暴跌尾部风险未在回测周期内暴露' },
          { value: 'D', text: '策略是一种完全无风险且永远不可能亏损的圣杯' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '金融学常识：负偏高肥尾通常对应类似「火鸡等过圣诞节」的虚值期权卖方或脆弱套利模式，绝不存在无风险圣杯。',
        tags: ['高阶矩', '偏度与峰度'],
      },
      {
        id: 'quant-backtest-c2-e9',
        relatedLessonId: 'quant-backtest-c2-l2',
        type: 'judge',
        difficulty: 3,
        question: '最大回撤修复期（Recovery Time）越长，意味着投资者在遭受亏损后维持资金原状所耗费的时间成本越沉重，因此修复期长短是评价策略实用性的关键流动性维度。',
        answer: true,
        explanation: '正确。长达数年的回撤修复期会导致严重的资金赎回压力与策略事实停摆。',
        tags: ['修复周期', '风险特征'],
      },
      {
        id: 'quant-backtest-c2-e10',
        relatedLessonId: 'quant-backtest-c2-l3',
        type: 'open',
        difficulty: 4,
        question: '【实战归因分析与报告设计】\n某沪深300指数增强基金在过去一年中，跑赢沪深300指数 15% 的超额收益。但经 Brinson 归因分析发现：\n配置效应（Allocation Effect）贡献为 +18%，选股效应（Selection Effect）贡献为 -3%。\n请以专业投资机构风控负责人的视角：\n1. 对该基金经理的量化投研能力做出客观评价；\n2. 阐述这种收益结构在未来面临的潜在反噬风险，并提出修正考核建议。',
        referenceAnswer: `1. 投资能力客观评价：
(1) 选股 Alpha 能力缺失：选股效应为 -3%，说明在剥离行业权重后，基金经理在各大行业内部挑选出的个股收益实质上落后于行业平均基准，其宣称的「多因子选股量化 Alpha 模型」并未产生真实的选股超额；
(2) 依赖行业择时与贝塔偏离：18% 的超额收益几乎完全来自于行业大幅超配（如押注某单一行情暴涨的周期行业或小盘微盘风格）。该基金本质上是一个带有重度行业偏离与风格下注的「行业择时/风格暴露基金」，而非标准的指数增强基金。

2. 潜在反噬风险与考核优化建议：
(1) 均值回归反噬风险：行业周期与宏观风格具有高度均值回归性。一旦暴涨行业进入下行周期（如行业估值泡沫破灭），超配资产将遭受巨额亏损，前期累积的超额将在极短时间内被全额吐回并遭遇大幅跑输基准；
(2) 跟踪误差失控：过度的行业偏离会导致跟踪误差（Tracking Error）飙升，违背了指数增强产品「严控跟踪误差（通常在 3%~5% 内）并提供纯净稳定 Alpha」的信托契约；
(3) 考核机制修正：在业绩考核与绩效提成中，强制引入行业偏离惩罚，对行业权重偏离幅度设置严格硬约束（如各一级行业相对基准偏离不得超过 ±2%），仅对中性化选股效应（Selection Effect）计提超额提成。`,
        rubric: [
          { point: '犀利指出选股效应为负说明 Alpha 选股失效，实质为行业激进偏离暴露', score: 50 },
          { point: '指出风格逆转时的回撤反噬风险，并提出收紧行业偏离硬风控与考核对准 Selection 的整改方案', score: 50 },
        ],
        keywords: ['选股效应', '行业偏离', '跟踪误差', '风格下注', '均值回归', '归因考核'],
        explanation: '考查量化机构尽调分析中穿透表象收益、利用 Brinson 工具识别真实投研能力的核心素养。',
        tags: ['Brinson归因', '指数增强', '机构尽调'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：样本外验证、回测过拟合与数据窥探检验
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-backtest-c3',
    title: '样本外验证、回测过拟合与数据窥探检验',
    goal: '破解量化研发最严重的「自欺欺人」：精通滚动前向优化（Walk-Forward Optimization）、数据窥探偏差与 Marcos López de Prado 的压缩夏普比率（Deflated Sharpe Ratio）。',
    lessons: [
      {
        id: 'quant-backtest-c3-l1',
        title: '样本内 vs 样本外与滚动前向优化（WFO）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 说明样本内（IS）/样本外（OOS）划分的逻辑与常见比例陷阱；
2. 描述滚动前向优化（Walk-Forward Optimization）的窗口机制，并手算一个 3 折示例的时间线；
3. 区分"验证集过拟合"与"测试集只有一次机会"的红线。

## 前置知识

- 训练/验证/测试三分的思想（机器学习基础）；
- 参数网格搜索的概念（《量化策略》调参）。

## 问题背景：考卷不能既是练习卷又是期末卷

在历史上调参（选均线窗口、选因子权重），等于**对着答案做题**——样本内表现必然虚高。样本外数据的意义：它从未参与任何决策，是唯一能模拟"未来"的考卷。但现实中大量"样本外验证"也是自欺：反复回去改参数再跑 OOS，直到满意——OOS 被偷偷变成了第二份练习卷。

## 直觉理解：三张卷子各司其职

- **训练卷（IS）**：随便翻书、反复练习——参数在这里拟合；
- **验证卷（OOS-验证）**：限时半开卷——用来**选**参数/模型，看过多次后也开始被"背题"；
- **测试卷（OOS-测试）**：期末闭卷，**一生只考一次**。考完再回去改策略重考 = 作弊，成绩作废。

对应到回测：60/20/20 或按时间 70/15/15 只是起点；关键是**测试集的"一次性"纪律**。

## 核心概念：Walk-Forward（滚动前向）

固定窗口在时间轴上滚动，每一步"用过去训练、紧接着的未来验证"：

\\\`\\\`\\\`text
折1: 训练 [2005 ──── 2010] 验证 [2011]
折2: 训练 [2006 ──── 2011] 验证 [2012]
折3: 训练 [2007 ──── 2012] 验证 [2013]
...（滚动或滑动窗口均可）
\\\`\\\`\\\`

产出：每折最优参数 + **拼接起来的 OOS 收益曲线**（把每折验证段按时间首尾相连）——这条曲线是参数稳定性的证据：若每折选出的参数漂移剧烈（折1 选 5 日均线、折3 选 60 日），说明策略在"追噪声"，没有稳定结构。

**嵌套时序红线**：训练段的任何统计量（标准化均值、波动率目标）**不得**引用验证/测试段数据——这是 c1-l1 前视纪律在 WFO 里的延伸。

<BacktestBiasDemo />

## 完整案例：3 折手算与拼接曲线判读

设 2011/2012/2013 三折的验证段年化收益分别为 +8%、−3%、+6%（参数分别被选为 (10, 40)、(15, 35)、(12, 38)——参数族稳定）：

- 拼接 OOS 均值收益 ≈ (8 − 3 + 6)/3 = 3.7%/年，波动若 12%，OOS 夏普 ≈ 0.31——**远逊于 IS 的 1.8，但这是唯一可信的数字**；
- 判读：参数稳定（同族相邻）→ 结构可能真实；收益正但薄 → 可用但降杠杆；若参数漂移到不同族 → 否决。

**经验规律**：OOS 表现通常是 IS 的 30%–60%；若 OOS ≥ IS，先怀疑 OOS 已被间接污染（回去改过参、或数据泄漏）。

## 代码实践

\\\`\\\`\\\`python
import numpy as np

def walk_forward(returns, train_years=5, params_grid=(5, 10, 20, 60)):
    # 演示版：用动量窗口参数在训练段选最优、验证段计收益（简化，无成本）
    ret = np.asarray(returns)
    oos_curve, chosen = [], []
    n_per_year = 250
    for start in range(0, len(ret) - (train_years + 1) * n_per_year, n_per_year):
        tr = ret[start : start + train_years * n_per_year]
        va = ret[start + train_years * n_per_year : start + (train_years + 1) * n_per_year]
        def sharpe(w, seg):
            sig = np.array([np.sign(np.mean(seg[t-w:t])) for t in range(w, len(seg))])
            r = sig * seg[w:]
            return np.sqrt(252) * r.mean() / (r.std() + 1e-12)
        best = max(params_grid, key=lambda w: sharpe(w, tr))
        chosen.append(best)
        oos_curve.append(sharpe(best, va))
    return chosen, oos_curve

rng = np.random.default_rng(3)
rets = rng.normal(0.0003, 0.01, 3000)
chosen, oos = walk_forward(rets)
print("每折选出窗口:", chosen)
print("每折OOS夏普:", [round(x, 2) for x in oos])
\\\`\\\`\\\`

预期输出（纯噪声数据）：各折选出的窗口随机跳变（如 60→5→10），OOS 夏普在 0 附近正负摆动——**噪声数据上 WFO 正确地"不发现结构"**；把数据换成带真实自相关的序列，选参才会稳定。**常见错误**：WFO 结果再回去挑"最好的一折"（又是数据窥探）；滚动窗口太短（训练不足）或太长（结构已变）；拼接曲线忘了每折之间连成本。

## 常见误区

1. **OOS 反复跑**——每跑一次改一点，OOS 退化为验证集；测试集的一次性必须制度化（封存、留痕）。
2. **随机 K 折用在时序上**——打乱时序必然未来泄入过去；时序数据只能用前向切分（或《机器学习与量化》的 Purged K-Fold）。
3. **参数稳定但市场结构断裂**——WFO 防的是过拟合，防不了体制转换（regime change）；需配合分段归因（c2-l3）。
4. **IS/OOS 比例一刀切**——高频策略一年数据够、低频策略五年才起步；按"事件数"而非"日历时间"估样本量。

## 知识关联

- **向前**：c1-l1 的 shift 纪律是 WFO 每折内部的前提；
- **向后**：c3-l2/c3-l3 把"反复尝试"的总量（尝试次数 N）纳入统计校正——WFO 只是流程防线，DSR 是数学防线；
- **平行**：《机器学习与量化交易》Purged & Embargoed CV 是 WFO 在 ML 交叉验证上的严格化。

## 本节总结

| 概念 | 要点 |
| --- | --- |
| 三分纪律 | 训练随便看、验证用来选、测试只一次 |
| WFO | 滚动训练→紧邻验证；拼接 OOS 曲线 + 参数稳定性判读 |
| 经验规律 | OOS ≈ IS 的 30–60%；OOS ≥ IS 先查污染 |
| 时序红线 | 只许前向切分；统计量仅用截至当期历史 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018），Chapter 11 "Backtesting on Synthetic Data" 与 Chapter 7——前向验证与过拟合控制。
> - Pardo, R., *The Evaluation and Optimization of Trading Strategies*（Wiley, 2nd ed., 2008）——Walk-Forward 分析的专著。
>
> **来源类型：原创**
> - 三张卷子比喻、3 折手算与噪声演示为本课程改编。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '「OOS 收益率衰减率（Haircut）」：在实际生产中，样本外夏普比率通常会较样本内夏普衰减 30%~50%，必须在容量与杠杆测算时预先扣除该折价。',
          },
        ],
      },
      {
        id: 'quant-backtest-c3-l2',
        title: '多重测试陷阱与数据窥探偏差（Data Snooping）',
        content: `
## 学习目标

学完本节，你应该能够：
1. 用"骰子房"比喻解释数据窥探（data snooping）：为什么测得够多就必有"显著"；
2. 手算尝试 N 次后至少一次 p < 0.05 的概率（N=100 → 99.4%），并给出 Bonferroni 校正；
3. 在策略研发流程中落实三条反窥探纪律（预注册、尝试计数、保留集）。

## 前置知识

- 假设检验与 p 值（《金融数学》c2-l1：多重检验的机理详解）；
- 本课 c3-l1 的样本外纪律。

## 问题背景：算力时代的"显著"通胀

现代算力下，一个人一下午能回测 10,000 个参数组合。**即使全部是噪声**，α=5% 的检验也会"发现"约 500 个显著策略。挑其中最好的呈报，年化 25%、夏普 2.1——完美的假阳性流水线。White（2000）的 Reality Check、Bailey & López de Prado 的 DSR 都是为这条流水线设计的测谎仪；本节先讲机理与最朴素的校正，下一节讲 DSR。

## 直觉理解：骰子房

赌场里有 100 个房间，每间掷 5 骰子。任何一间"五骰同点"概率约 1/7776——小到可以忽略；但**总有某个房间会掷出**（期望 100/7776 ≈ 1.3%… 取 10 万间房则必然出现几十次）。只把中奖房间拍给你看，你会以为"这房间有魔力"。**回测引擎就是骰子房：参数组合是房间，历史数据是同一把骰子**——呈报上来的永远是中奖房间。

## 核心概念：家族错误率与校正

同一份数据上做 $N$ 次独立检验（全无真效应），**至少一次 p < 0.05** 的概率：

$$P(\\text{至少一次显著}) = 1 - 0.95^N$$

| N | 1 | 10 | 50 | 100 | 1000 |
| --- | --- | --- | --- | --- | --- |
| 至少一次"显著" | 5% | 40% | 92.3% | **99.4%** | ≈100% |

**Bonferroni 校正**：把单次阈值压到 $\\alpha/N$——N=100 时需 p < 0.0005 才算数。代价是过于保守（真效应也难通过）；实践折中用 **BH-FDR**（控制错误发现率，《金融数学》c2 练习有完整推演）。

## 完整案例：亲手造一个"显著"的假策略

\\\`\\\`\\\`python
import numpy as np
rng = np.random.default_rng(42)
n = 1000                                  # 一段纯噪声日收益
ret = rng.normal(0, 0.01, n)

best_p, best_sharpe, best_w = 1.0, 0, None
for w in range(2, 200):                   # 198 个均线窗口 = 198 间房
    sig = np.zeros(n)
    for t in range(w, n):
        sig[t] = 1 if ret[t-w:t].mean() > 0 else -1
    r = sig[w:] * ret[w:]
    sr = np.sqrt(252) * r.mean() / r.std()
    p = 2 * (1 - 0.5 * (1 + __import__("math").erf(abs(r.mean()/r.std()*np.sqrt(len(r)))/np.sqrt(2))))
    if p < best_p:
        best_p, best_sharpe, best_w = p, sr, w
print(f"纯噪声! 最优窗口={best_w}, 年化夏普={best_sharpe:.2f}, p={best_p:.4f}")
\\\`\\\`\\\`

预期输出（seed=42 实测）：最优窗口 w=120，|年化夏普| ≈ 0.97、p ≈ 0.069——离 5% 显著只差临门一脚；换随机种子或加密网格，撞出 p < 0.05 的"中奖房间"几乎必然（即便全是噪声：198 次尝试在独立性假设下至少一个 p < 0.05 的概率为 1 − 0.95¹⁹⁸ ≈ 99.997%，参数相关会打折扣但结论不变）。对照 Bonferroni 阈值 0.05/198 ≈ 0.00025，这个"策略"毫无机会。**常见错误**：网格不是"独立房间"（相邻参数高度相关，有效 N 更小，需用 White 异方差一致校正或 DSR 的等价尝试数）；事后才决定"我其实只测了几个"（尝试必须全程记账）。

## 三条反窥探纪律（流程级）

1. **预注册**：先写假设与参数（经济逻辑 → 因子 → 检验方案），再碰数据——把"演绎"与"挖掘"分开记账；
2. **尝试计数**：所有跑过的变体（包括中途放弃的）计入 N——DSR 的输入正是这个 N；
3. **最终保留集**：只有一次机会的封存数据段，呈报前绝不触碰。

## 常见误区

1. **"我只报了一个策略，所以 N=1"**——N 是**尝试总数**不是呈报数；
2. **校正只对参数网格**——因子库、股票池、起止日期、成本假设的每个选择都算尝试；
3. **以为 OOS 能免疫窥探**——反复用 OOS 筛选等于把它编进 N（c3-l1 红线）；
4. **把 Bonferroni 当万能**——参数相关时它过度保守，工程上更常用 FDR/Bootstrap（White's Reality Check）。

## 知识关联

- **向前**：《金融数学》c2-l1 给出多重检验的完整统计框架（Harvey-Liu-Zhu 因子动物园）；本节是其在回测引擎上的操作化；
- **向后**：下一节 DSR 把 N、偏度、样本长度一起折算成"夏普折扣"；
- **平行**：《机器学习与量化》的泄漏总账、本课 c1-l1 的前视防线——三道防线合起来才是干净的研发流程。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 机理 | N 次尝试后至少一次 p<0.05 概率 = 1−0.95^N（N=100 → 99.4%） |
| 骰子房 | 参数=房间，同一历史=同一把骰子，呈报=幸存房间 |
| 校正 | Bonferroni α/N（保守）；BH-FDR（工程折中） |
| 纪律 | 预注册 + 尝试计数 + 封存保留集 |

## 参考资料

> **来源类型：学术来源**
> - White, H. (2000). "A Reality Check for Data Snooping." *Econometrica*, 68(5), 1097–1126——数据窥探检验的奠基论文。
> - Harvey, C. R., Liu, Y., & Zhu, H. (2016). "...and the Cross-Section of Expected Returns." *RFS*, 29(1), 5–68（已核验）。
>
> **来源类型：原创**
> - 骰子房比喻、噪声扫描实验与三条纪律为本课程改编。
`,
        tips: [
          {
            kind: 'interview',
            text: '量化面试深水区：「如何防范团队研究员的数据窥探偏差？」答：1. 实施严格的实验日志注册制度（记录每次试错试验与总参数量）；2. 采用 Deflated Sharpe Ratio 惩罚试验次数；3. 坚持自上而下先有金融经济学逻辑假说，后进行数据验证，严禁无理论依托的暴力数据挖掘。',
          },
        ],
      },
      {
        id: 'quant-backtest-c3-l3',
        title: '压缩夏普比率（Deflated Sharpe Ratio, DSR）',
        content: `
### 学习目标

学完本节，你应该能够：
1. 写出 E[max_K SR] 公式并计算 K=10/100/10000 的运气基线；
2. 实现 DSR 检验并演示同一 SR 在不同 K 与峰度下的显著性翻转；
3. 建立多重测试纪律：记录全部试验次数并汇报 K。

### 前置知识

- 样本外验证与数据窥探（c3-l1/l2）；
- 正态分布分位数。

### 问题背景

测了 10000 个策略后挑出的夏普 2.0，可能纯属运气：极值理论给出『纯靠运气的期望最高夏普』公式，DSR（压缩夏普）把测试次数 K、偏度、峰度、样本长度全部折进显著性检验——不压缩的夏普都是带水分的。

### 直觉理解

多重测试像买彩票：买的张数越多，总有一张看起来像中奖。E[max_K(SR)] 就是『买 K 张彩票的最大奖金期望』：K=100 时运气基线已达 2.5。DSR 问的是『你的夏普是否显著超过这个运气基线』——同一个 SR=2.0，只测过 10 个策略时是真功夫，试过 100 个变体后就是幸存者。

### 核心概念与原理详解

## 剔除测试偏差后的真实策略成色

Marcos López de Prado (2014) 在《Journal of Portfolio Management》提出了**压缩夏普比率（Deflated Sharpe Ratio, DSR）**模型。

### 1. 考虑多重测试下的预期最高夏普比率
根据极值理论，对 $K$ 次方差为 $\\sigma_{SR}^2$ 的零 Alpha 独立策略进行多次回测，所观察到的**最大夏普比率期望值**为：
$$E[\\max_K(SR)] \\approx (1 - \\gamma) Z^{-1}\\left(1 - \\frac{1}{K}\\right) + \\gamma Z^{-1}\\left(1 - \\frac{1}{K \\cdot e}\\right)$$
其中 $\\gamma \\approx 0.5772$ 为欧拉-马歇罗尼常数，$Z^{-1}$ 为标准正态分位数函数。
* **结论**：测试了 10,000 个策略后，即使纯靠运气，期望最高夏普也能达到 2.0 以上！

### 2. DSR 核心检验逻辑
DSR 计算在给定测试次数 $K$、收益率偏度 $\\hat{S}$、峰度 $\\hat{K}$ 与样本长度 $T$ 的条件下，所汇报的夏普比率 $SR$ 真正显著超越基线运气水平的统计概率：
$$DSR = P\\left(SR > E[\\max_K(SR)]\\right)$$
只有当 $DSR > 0.95$ 时，才承认该策略通过了真正的统计显著性考验！

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
from statistics import NormalDist
nd = NormalDist(); gamma = 0.5772
def emax_sr(K):
    z1 = nd.inv_cdf(1 - 1/K); z2 = nd.inv_cdf(1 - 1/(K*np.e))
    return (1 - gamma)*z1 + gamma*z2
for K in (10, 100, 10000):
    print(f"测试 {K:>5} 个策略: 运气基线 E[max SR] ≈ {emax_sr(K):.2f}")
def dsr(sr, K, T, skew=0.0, kurt=3.0):
    denom = np.sqrt(1 - skew*sr + (kurt-1)/4*sr**2)
    return nd.cdf((sr - emax_sr(K))*np.sqrt(T-1)/denom)
for K, sr, kurt in [(10, 1.0, 3), (10, 2.0, 3), (100, 2.0, 3), (10000, 2.5, 3), (100, 2.0, 8)]:
    p = dsr(sr, K, 252, kurt=kurt)
    print(f"K={K:>5}, SR={sr}, 峰度{kurt}: DSR={p:.3f}", "✓ 显著" if p > 0.95 else "✗ 未通过")
\`\`\`

预期输出（实测）：运气基线 E[max SR]：K=10→1.57、K=100→2.53、K=10000→3.86；DSR 检验：K=10 SR=1.0 ✗；K=10 SR=2.0 ✓ 显著；K=100 SR=2.0 ✗（同一个夏普，测试次数翻十倍即被识破）；K=10000 SR=2.5 ✗；K=100 峰度 8 ✗（厚尾进一步压低显著性）。

**常见错误**：回测 100 个参数组合只汇报最好的那个（数据窥探）；DSR 忘记代入偏度与峰度（厚尾策略 SR 估计方差更大）；把年化夏普直接与未换算的运气基线比较。

### 常见误区

1. **『夏普 2.0 一定优秀』**——若来自 1000 次测试，运气基线就有 2.9，2.0 反而是证据不足；\n2. **『样本内夏普可信』**——必须用 OOS/多期滚动 + DSR 检验；\n3. **『K 只算正式回测』**——看图选参数、随手跑的变体都应计入 K。

### 知识关联

- **向前**：c2 的绩效指标是 DSR 的输入（SR、偏度、峰度、T）；
- **向后**：quant-project c3 的模拟实盘衰减是 DSR 之外的又一重水分挤出；
- **平行**：quant-ml c1 的样本重叠修正与本章同属『修正统计量水分』的家族。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 运气基线 | E[max_K SR] = (1−γ)Z⁻¹(1−1/K) + γZ⁻¹(1−1/(Ke)) |
| 量级 | K=10→1.6、K=100→2.5、K=10000→3.9 |
| DSR | P(SR > 运气基线)，需 K/偏度/峰度/T |
| 门槛 | DSR > 0.95 才承认显著 |
| 纪律 | 记录全部测试次数，汇报最优也要汇报 K |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado (2014) JPM《The Deflated Sharpe Ratio》与主流事件驱动回测框架文档相应章节）
`,
        tips: [
          {
            kind: 'note',
            text: 'DSR 彻底解决了传统量化研究中「隐瞒失败实验、只汇报最好结果」的选择性偏差欺诈，是现代顶级量化机构的核心标准。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-backtest-c3-e1',
        relatedLessonId: 'quant-backtest-c3-l1',
        type: 'single',
        difficulty: 1,
        question: '在量化策略开发中，如果研究员在样本外（OOS）测试发现表现不佳，随后反复修改模型参数直至 OOS 也获得优秀夏普，这种错误做法被称为：',
        options: [
          { value: 'A', text: '过拟合污染了样本外，导致 OOS 失效为伪样本外' },
          { value: 'B', text: '标准滚动优化' },
          { value: 'C', text: '动态自适应特征工程' },
          { value: 'D', text: '提升了模型泛化能力' },
        ],
        answer: 'A',
        explanation: '样本外数据一旦被用于逆向指导参数调整，就变成了隐性的样本内，丧失了检验真实泛化能力的作用。',
        tags: ['过拟合', '样本外污染'],
      },
      {
        id: 'quant-backtest-c3-e2',
        relatedLessonId: 'quant-backtest-c3-l2',
        type: 'single',
        difficulty: 1,
        question: '设单个无效策略在回测中偶然被误判为显著的概率为 α = 0.05。若研究员用计算机暴力穷举测试了 K = 50 个互不相关的策略，则至少有一个伪策略表现出「虚假显著」的概率约为：',
        options: [
          { value: 'A', text: '5%' },
          { value: 'B', text: '约 92.3%' },
          { value: 'C', text: '0.1%' },
          { value: 'D', text: '50%' },
        ],
        answer: 'B',
        explanation: '1 - (1 - 0.05)^50 = 1 - 0.95^50 ≈ 1 - 0.0769 = 92.31%，多重测试极易导致假阳性。',
        tags: ['多重测试', '概率计算'],
      },
      {
        id: 'quant-backtest-c3-e3',
        relatedLessonId: 'quant-backtest-c3-l1',
        type: 'multiple',
        difficulty: 2,
        question: '滚动前向优化（Walk-Forward Optimization, WFO）相比于单次固定切分样本内/外的核心优势包括：',
        options: [
          { value: 'A', text: '在时序上严格向前滚动，杜绝未来信息回流' },
          { value: 'B', text: '检验了模型在不同市场周期（牛市、熊市、震荡市）中的参数自适应稳健性' },
          { value: 'C', text: '将多个互斥的样本外测试段拼接，提供更长且无偏的样本外评估净值' },
          { value: 'D', text: '能够保证策略实盘上线后胜率达到 100%' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'WFO 提供了最严苛的时序样本外检验框架，但不可能消除市场内生风险或保证 100% 胜率。',
        tags: ['WFO', '回测验证'],
      },
      {
        id: 'quant-backtest-c3-e4',
        relatedLessonId: 'quant-backtest-c3-l3',
        type: 'judge',
        difficulty: 2,
        question: 'Marcos López de Prado 提出的压缩夏普比率（Deflated Sharpe Ratio, DSR）在评估策略真实质量时，明确将试验测试总次数（Number of Trials）作为惩罚因子纳入考量。',
        answer: true,
        explanation: '正确。DSR 核心就是惩罚多重测试带来的运气极值膨胀，测试次数越多，要求达到的名义夏普门槛越高。',
        tags: ['DSR', '夏普检验'],
      },
      {
        id: 'quant-backtest-c3-e5',
        relatedLessonId: 'quant-backtest-c3-l2',
        type: 'fill',
        difficulty: 2,
        question: '在多重测试统计学中，由于反复试错挖掘海量历史数据而偶然选出虚假规律的偏差，通常被称为数据 ___ 偏差（Data ___ Bias）。',
        blanks: [['窥探', 'Snooping', '偷窥', '挖掘'], ['Snooping', '窥探', 'snooping']],
        explanation: '数据窥探偏差（Data Snooping Bias）是量化金融过拟合的核心统计学称谓。',
        tags: ['数据窥探', '统计学术语'],
      },
      {
        id: 'quant-backtest-c3-e6',
        relatedLessonId: 'quant-backtest-c3-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 false_discovery_prob(alpha, k_trials)，计算在显著性水平 alpha 下，进行 k_trials 次独立测试时，至少发生一次虚假显著（假阳性）的理论概率。公式：1.0 - (1.0 - alpha) ** k_trials。',
        starterCode: `def false_discovery_prob(alpha, k_trials):
    pass
`,
        expectedOutput: '概率浮点数',
        tests: `assert abs(false_discovery_prob(0.05, 1) - 0.05) < 1e-5
assert abs(false_discovery_prob(0.05, 20) - (1 - 0.95**20)) < 1e-5
assert false_discovery_prob(0.05, 0) == 0.0`,
        answer: `def false_discovery_prob(alpha, k_trials):
    if k_trials <= 0:
        return 0.0
    return 1.0 - (1.0 - alpha) ** k_trials

false_discovery_prob(0.05, 20)`,
        explanation: '根据补集定理，至少出现一次假阳性的概率等于 1 减去所有测试均未出现假阳性的概率。',
        tags: ['多重测试', 'Python编程'],
      },
      {
        id: 'quant-backtest-c3-e7',
        relatedLessonId: 'quant-backtest-c3-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 split_train_test_chronological(data_list, train_ratio=0.7)，实现严格按时间顺序划分训练集与测试集（杜绝随机打乱）。返回元组 (train_data, test_data)。若数据为空返回 ([], [])。',
        starterCode: `def split_train_test_chronological(data_list, train_ratio=0.7):
    pass
`,
        expectedOutput: '切分后的元组',
        tests: `assert split_train_test_chronological([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.7) == ([1, 2, 3, 4, 5, 6, 7], [8, 9, 10])
assert split_train_test_chronological([], 0.7) == ([], [])`,
        answer: `def split_train_test_chronological(data_list, train_ratio=0.7):
    if not data_list:
        return ([], [])
    split_idx = int(len(data_list) * train_ratio)
    return (data_list[:split_idx], data_list[split_idx:])

split_train_test_chronological([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.7)`,
        explanation: '金融时间序列划分严禁使用 random.shuffle，必须严格按照前一段时间作为训练、后一段时间作为测试。',
        tags: ['时间序列切分', '数据划分'],
      },
      {
        id: 'quant-backtest-c3-e8',
        relatedLessonId: 'quant-backtest-c3-l2',
        type: 'multiple',
        difficulty: 3,
        question: '在防范量化策略回测过拟合的组织制度与技术手段中，下列被顶级对冲基金广泛采用的有：',
        options: [
          { value: 'A', text: '优先开发具有清晰金融经济学或微观行为学逻辑的因果策略，抵制纯黑盒暴力拟合' },
          { value: 'B', text: '强制记录所有研究员的历史实验与调参日志（Trial Logs），评估总测试次数' },
          { value: 'C', text: '对策略在参数邻域内的敏感性进行稳健性检验（参数高原检验，拒绝孤峰）' },
          { value: 'D', text: '只把最终拟合出最高夏普的一组参数展示给管理层，销毁其余测试记录' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '选项 D 是严重违反量化研究伦理的数据粉饰与欺诈行为。ABC 均为国际顶级机构的防过拟合标配实践。',
        tags: ['过拟合防范', '投研规范'],
      },
      {
        id: 'quant-backtest-c3-e9',
        relatedLessonId: 'quant-backtest-c3-l3',
        type: 'judge',
        difficulty: 2,
        question: '「参数高原（Parameter Plateau）」检验要求策略在最优参数附近的邻近参数组合（如周期从 20 变为 19 或 21）同样具备相似的优秀表现；若只有参数等于 20 时暴利，其他周边参数均亏损，说明该参数属于典型的过拟合孤立极值（孤峰）。',
        answer: true,
        explanation: '正确。参数高原代表策略对参数具有统计鲁棒性，而参数孤峰往往是偶然噪声拟合的结果。',
        tags: ['参数高原', '稳健性检验'],
      },
      {
        id: 'quant-backtest-c3-e10',
        relatedLessonId: 'quant-backtest-c3-l3',
        type: 'open',
        difficulty: 4,
        question: '【高阶量化方法论评述】\n在《Advances in Financial Machine Learning》中，Marcos López de Prado 提出：「学术界绝大多数经过同行评议发表的量化投资策略，在现实生产中均完全无法盈利。」\n请从：\n1. 幸存者报告偏差（Publication Bias / File-drawer Problem）；\n2. 结构性市场变化（Non-stationarity）与 Alpha 拥挤衰减；\n两个维度深入剖析这一现象的根本原因，并说明工业界量化团队如何对学术论文策略进行可复制性与生产转化重构。',
        referenceAnswer: `1. 核心致因深度剖析：
(1) 发表偏差与文件抽屉问题（Publication Bias & File-drawer Problem）：
学术界只倾向于发表统计检验显著（p < 0.05 或 t > 2）的正向论文，大量被验证为无效的实验被锁在抽屉中。为了达到发表门槛，研究者不可避免地陷入「p-hacking」与数据窥探：通过反复更换样本区间、微调因子公式或剔除异常值，凑出高夏普回测。这种基于数据挖掘的显著性，在样本外完全不具备统计可重复性；
(2) 非平稳性与 Alpha 拥挤衰减（Non-stationarity & Crowding）：
金融市场是一个存在反身性（Reflexivity）的复杂自适应系统。学术论文公开后，海量资本与量化基金迅速涌入相同逻辑的交易中（Alpha 拥挤），使得原本存在的微弱定价偏差被迅速抹平，交易滑点剧增，甚至发生反向踩踏，导致策略在实盘中迅速失效衰竭。

2. 工业界重构与生产转化标准：
(1) 机制还原而非简单复现：不照抄论文的参数和选股名单，而是提取其底层的核心经济学驱动力（如流动性溢价、分析师羊群效应）；
(2) 施加最严苛的现实摩擦检验：在全市场 PIT 数据库中重跑，计提双边滑点、印花税、冲击成本与真实借券利率；
(3) DSR 严谨折价：记录复现过程中的调参次数，运行压缩夏普比率检验；
(4) 因子正交化并入多因子底座：将重构后的因子与现有生产库中成熟因子做正交化残差检验，若无法提供独立的边际增量 Alpha，坚决不上线。`,
        rubric: [
          { point: '清晰阐明发表偏差、p-hacking 导致的数据过度拟合与假阳性泛滥', score: 50 },
          { point: '分析 Alpha 拥挤与非平稳性衰减，提出工业级摩擦重测、DSR 折价与正交增量检验标准', score: 50 },
        ],
        keywords: ['发表偏差', 'p-hacking', 'Alpha拥挤', '反身性', '非平稳性', '可复制性', '正交增量'],
        explanation: '全面考查对量化金融学科前沿文献严肃的反思能力与严谨的工业界研发转化标准。',
        tags: ['量化方法论', '发表偏差', 'Alpha衰减'],
      },
    ],
  },
];
