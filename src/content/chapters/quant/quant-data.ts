import type { Chapter } from '../../../types';

export const quantDataChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  /* ══════════════════════════════════════════════════════════════════
     第 1 章：行情数据源、API 接入与存储清洗
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-data-c1',
    title: '行情数据源、API 接入与存储清洗',
    goal: '全面掌握从 Tick/L2 逐笔到分钟/日 K 线的数据层级，掌握 REST 与 WebSocket 接口接入原理，建立工业级数据清洗与持久化存储流水线。',
    lessons: [
      {
        id: 'quant-data-c1-l1',
        title: '金融数据层级与时间粒度：从 Tick 到 K 线',
        content: `
### 学习目标

学完本节，你应该能够：
1. 画出 Tick/L2/Bar/基本面四层数据金字塔并标注各层规模与用途；
2. 说明 Tick→OHLCV 聚合规则与时间 Bar 的局限（de Prado）；
3. 按研究粒度选择数据层级并估算存储量级。

### 前置知识

- 知道股票行情的基本字段；
- 无硬前置。

### 问题背景

量化系统 80% 的工程量在数据：Tick 全市场单日 5000 万条、REST 有频次限制、停牌与乌龙指随时污染样本。数据层不干净，上游所有因子与回测都是沙上建塔。

### 直觉理解

行情数据像自来水厂：Tick 是原水（浑浊、量大），L2 盘口是沉淀池，K 线是出厂的自来水，基本面是矿泉水（一年送一次）。清洗是过滤工序：MAD 滤掉乌龙指的石子，交易日历滤掉休市日的管道锈水，停牌日贴上『停水通知』而不是用昨天的水假装今天有水。

### 核心概念与原理详解

## 金融行情的金字塔结构

在量化交易领域，数据按生成时延与聚合粒度自底向上分为四个核心层级（参考 Larry Harris《Market Microstructure for Practitioners》）：

1. **逐笔数据（Tick / Transaction Data）**：
   * 交易所撮合成交的原子记录，包含精准到毫秒或微秒的时间戳、成交价格、成交股数、买卖方向（主动买盘/主动卖盘）、成交序号。
   * 特点：数据量极大（A股全市场单日 Tick 超过 5000 万条），信噪比低，多用于高频做市、订单流失衡分析与微观冲击成本建模。
2. **深度盘口（Level-2 / Order Book Snapshot）**：
   * 交易所定期切片广播的五档或十档买卖委托队列，包含各档位委托价格、挂单量及委买委卖总额。
   * 广播频率通常为 200ms 至 3000ms 一次（A股 Level-2 通常为 3 秒一次快照）。
3. **聚合 Bar（Minute / Daily Bar，K线）**：
   * 将一段时间内的所有 Tick 聚合为五个核心统计量：开盘价（Open）、最高价（High）、最低价（Low）、收盘价（Close）、成交量（Volume）与成交额（Amount），即 OHLCV。
4. **低频基本面与宏观数据**：
   * 财报（季报、年报）、分红派息公告、行业宏观指标等，更新频率为季度或月度。

\`\`\`
          ┌───────────────────────────┐
          │  基本面 / 宏观指标 (季/年)   │
          ├───────────────────────────┤
          │  日 / 分钟 K 线 (Bar 级)   │
          ├───────────────────────────┤
          │  Level-2 盘口快照 (秒级)   │
          ├───────────────────────────┤
          │  逐笔 Tick / 委托流 (微秒) │
          └───────────────────────────┘
\`\`\`

### 时间切片 Bar 的局限与替代方案
Marcos López de Prado 在《Advances in Financial Machine Learning》（Chapter 2）中指出：
传统基于固定时间间隔（如 1 分钟、5 分钟、日线）采样的 Bar 存在严重统计缺陷——市场活跃时单个 Bar 包含海量信息，休市清淡时单个 Bar 信息极其稀疏，导致价格回报序列显著非正态。
量化机构常采用以下替代切片方式：
* **成交量 Bar（Volume Bar）**：每累积成交固定数量（如每 10,000 股）生成一根 Bar。
* **成交额 Bar（Dollar Bar）**：每累积成交固定金额（如每 1000 万元）生成一根 Bar，能更好适应股价长期变动。
* **信息驱动 Bar（Tick Imbalance Bar）**：根据买卖主动意愿失衡程度动态生成 Bar。

<ResampleDemo />



<DataLakeLayersDemo />

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, time
ticks = [(930001, 10.00, 300), (930002, 10.02, 500), (930003, 9.98, 200),
         (930004, 10.05, 800), (930005, 10.01, 400)]
# ---- 1. Tick -> 1 分钟 OHLCV Bar ----
ps = [t[1] for t in ticks]; vs = [t[2] for t in ticks]
print(f"1min Bar: O={ps[0]} H={max(ps)} L={min(ps)} C={ps[-1]} V={sum(vs)}")
# ---- 2. REST vs WebSocket ----
t0 = time.perf_counter()
for _ in range(20): time.sleep(0.0005)          # 模拟 0.5ms RTT
print(f"REST 轮询单次 ~{1000*(time.perf_counter()-t0)/20:.2f} ms（真实 20-200ms 且有限流），WS 推送 <5ms")
# ---- 3. MAD 过滤乌龙指 ----
px = np.array([10.0, 10.02, 10.01, 105.0, 10.03, 10.01])
med = np.median(px); mad = np.median(np.abs(px - med))
ok = np.abs(px - med) <= 5*1.4826*mad
print("MAD 过滤后:", px[ok], "| 剔除:", px[~ok])
# ---- 4. 停牌 ffill + 成交守卫 ----
close = {"周一": 10.0, "周二": 10.2, "周三": None, "周四": None, "周五": 10.5}
last = None
for d, v in close.items():
    if v is None:
        print(f"{d}: 停牌 ffill={last:.2f}，is_suspended=True 拦截一切信号")
    else:
        last = v
\`\`\`

预期输出（实测）：Tick→1min Bar：O=10.0 H=10.05 L=9.98 C=10.01 V=2200；REST 轮询模拟 ~1ms（真实 20-200ms 且有限流），WS 推送 <5ms；MAD 过滤剔除乌龙指 105.0 保留其余 5 笔；停牌日 ffill=10.20 且 is_suspended=True 拦截一切信号（周三/周四）。

**常见错误**：用 pandas 默认整数索引存储行情，丢失周末/停牌的时间语义；停牌日直接 dropna 造成序列断裂，或 ffill 后忘记加 is_suspended 守卫导致回测虚拟成交；异常值用均值±3σ 过滤，被均值极值污染漏掉乌龙指。

### 常见误区

1. **『数据越细越好』**——Tick 信噪比极低且存储成本高，按研究粒度选层级；\n2. **『REST 轮询可以替代推送』**——高频场景轮询 RTT 20-200ms 且触发限流，实时盘口必须 WebSocket；\n3. **『CSV 够用』**——千万级 Tick 用 CSV 解析慢数十倍，Parquet 列存是研究标配。

### 知识关联

- **向前**：c2 的复权流水线是本章清洗的最后一道工序；
- **向后**：quant-python 的时间序列操作建立在本章存储格式之上；
- **平行**：mining-prep 的缺失值/异常值方法论与本章同源。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 金字塔 | Tick → L2 盘口 → Bar（OHLCV）→ 基本面（季/年）|
| 通道 | REST 批量低频 / WebSocket 推送实时（心跳+指数退避）|
| 清洗 | MAD 滤乌龙指、SeqNum 重排、交易日历过滤 |
| 停牌 | ffill + is_suspended 守卫，严禁虚拟成交 |
| 存储 | Parquet 列存（研究）/ ClickHouse（Tick 级）|

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 2 章与 Parquet/pandas 官方文档相应章节）
`,
        tips: [
          {
            kind: 'note',
            text: '对于中低频多因子策略或日间趋势策略，推荐使用清洗后的日/小时 K 线；只有做日内回转（T+0）、高频统计套利或算法拆单时，才需要采购逐笔 L2 数据。',
          },
        ],
        demos: [
          {
            title: '从逐笔成交流合成 1 分钟 OHLCV Bar',
            lang: 'python',
            code: `import pandas as pd
import numpy as np

# 模拟 10 条连续逐笔成交数据
data = {
    'timestamp': pd.date_range('2024-01-02 09:30:00', periods=10, freq='5s'),
    'price': [10.0, 10.2, 10.1, 10.5, 10.4, 10.3, 10.6, 10.2, 10.4, 10.5],
    'volume': [100, 200, 150, 300, 100, 250, 400, 100, 200, 500]
}
df = pd.DataFrame(data).set_index('timestamp')

# 聚合为 1 分钟 Bar
ohlcv = df.resample('1min').agg({
    'price': ['first', 'max', 'min', 'last'],
    'volume': 'sum'
})
ohlcv.columns = ['open', 'high', 'low', 'close', 'volume']
print(ohlcv)`,
          },
        ],
      },
      {
        id: 'quant-data-c1-l2',
        title: '金融 API 接入范式：REST 与 WebSocket',
        content: `
### 学习目标

学完本节，你应该能够：
1. 对比 REST 轮询与 WebSocket 推送的通信模型、延迟与适用场景；
2. 实现心跳维持与指数退避重连；
3. 根据数据时效需求选择接入范式并说明频次限制的应对。

### 前置知识

- 「金融数据层级与时间粒度」（l1）的数据消费场景。

### 问题背景

量化系统 80% 的工程量在数据：Tick 全市场单日 5000 万条、REST 有频次限制、停牌与乌龙指随时污染样本。数据层不干净，上游所有因子与回测都是沙上建塔。

### 直觉理解

行情数据像自来水厂：Tick 是原水（浑浊、量大），L2 盘口是沉淀池，K 线是出厂的自来水，基本面是矿泉水（一年送一次）。清洗是过滤工序：MAD 滤掉乌龙指的石子，交易日历滤掉休市日的管道锈水，停牌日贴上『停水通知』而不是用昨天的水假装今天有水。

### 核心概念与原理详解

## REST Polling vs WebSocket Streaming

量化系统获取行情与交易通道主要依赖两种网络通信协议：

### 1. RESTful API（基于 HTTP/HTTPS）
* **通信模型**：客户端发起请求（Request），服务端返回响应（Response），短连接无状态。
* **适用场景**：历史行情批量下载、日终数据结算、账户资产查询、低频选股。
* **瓶颈**：每次请求都需建立 TCP 握手与 TLS 认证，握手延迟（Round Trip Time, RTT）通常在 20ms-200ms 以上；频繁轮询（Polling）会极大浪费带宽并触发服务商的频次限制（Rate Limit，如 429 Too Many Requests）。

### 2. WebSocket 双向长连接
* **通信模型**：通过 HTTP 协议发起握手并升级（Upgrade: websocket），在单条持久 TCP 连接上进行全双工实时数据帧传输。
* **适用场景**：实盘实时盘口监听、逐笔行情推送、秒级/毫秒级订单状态推送。
* **核心机制**：
  * **心跳维持（Ping-Pong / Heartbeat）**：客户端与网关每隔 10~30 秒发送 Ping 帧，若连续超时未收到 Pong 则判定断线，立即触发重连机制。
  * **重连退避（Exponential Backoff）**：断线后采用指数退避重连（如 1s, 2s, 4s, 8s），防止服务器雪崩。

\`\`\`
   REST (请求-响应):
   Client ── Request (HTTP GET) ──> Broker Server
   Client <── Response (JSON) ───── Broker Server  (延迟 50-200ms)

   WebSocket (全双工流式推送):
   Client ── 握手升级 (Upgrade) ──> Broker Server
   Client <── 逐笔行情流 (Push) ─── Broker Server  (延迟 < 5ms)
   Client ── Ping / Pong 心跳 ──── Broker Server
\`\`\`

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, time
ticks = [(930001, 10.00, 300), (930002, 10.02, 500), (930003, 9.98, 200),
         (930004, 10.05, 800), (930005, 10.01, 400)]
# ---- 1. Tick -> 1 分钟 OHLCV Bar ----
ps = [t[1] for t in ticks]; vs = [t[2] for t in ticks]
print(f"1min Bar: O={ps[0]} H={max(ps)} L={min(ps)} C={ps[-1]} V={sum(vs)}")
# ---- 2. REST vs WebSocket ----
t0 = time.perf_counter()
for _ in range(20): time.sleep(0.0005)          # 模拟 0.5ms RTT
print(f"REST 轮询单次 ~{1000*(time.perf_counter()-t0)/20:.2f} ms（真实 20-200ms 且有限流），WS 推送 <5ms")
# ---- 3. MAD 过滤乌龙指 ----
px = np.array([10.0, 10.02, 10.01, 105.0, 10.03, 10.01])
med = np.median(px); mad = np.median(np.abs(px - med))
ok = np.abs(px - med) <= 5*1.4826*mad
print("MAD 过滤后:", px[ok], "| 剔除:", px[~ok])
# ---- 4. 停牌 ffill + 成交守卫 ----
close = {"周一": 10.0, "周二": 10.2, "周三": None, "周四": None, "周五": 10.5}
last = None
for d, v in close.items():
    if v is None:
        print(f"{d}: 停牌 ffill={last:.2f}，is_suspended=True 拦截一切信号")
    else:
        last = v
\`\`\`

预期输出（实测）：Tick→1min Bar：O=10.0 H=10.05 L=9.98 C=10.01 V=2200；REST 轮询模拟 ~1ms（真实 20-200ms 且有限流），WS 推送 <5ms；MAD 过滤剔除乌龙指 105.0 保留其余 5 笔；停牌日 ffill=10.20 且 is_suspended=True 拦截一切信号（周三/周四）。

**常见错误**：用 pandas 默认整数索引存储行情，丢失周末/停牌的时间语义；停牌日直接 dropna 造成序列断裂，或 ffill 后忘记加 is_suspended 守卫导致回测虚拟成交；异常值用均值±3σ 过滤，被均值极值污染漏掉乌龙指。

### 常见误区

1. **『数据越细越好』**——Tick 信噪比极低且存储成本高，按研究粒度选层级；\n2. **『REST 轮询可以替代推送』**——高频场景轮询 RTT 20-200ms 且触发限流，实时盘口必须 WebSocket；\n3. **『CSV 够用』**——千万级 Tick 用 CSV 解析慢数十倍，Parquet 列存是研究标配。

### 知识关联

- **向前**：c2 的复权流水线是本章清洗的最后一道工序；
- **向后**：quant-python 的时间序列操作建立在本章存储格式之上；
- **平行**：mining-prep 的缺失值/异常值方法论与本章同源。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 金字塔 | Tick → L2 盘口 → Bar（OHLCV）→ 基本面（季/年）|
| 通道 | REST 批量低频 / WebSocket 推送实时（心跳+指数退避）|
| 清洗 | MAD 滤乌龙指、SeqNum 重排、交易日历过滤 |
| 停牌 | ffill + is_suspended 守卫，严禁虚拟成交 |
| 存储 | Parquet 列存（研究）/ ClickHouse（Tick 级）|

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 2 章与 Parquet/pandas 官方文档相应章节）
`,
        tips: [
          {
            kind: 'pitfall',
            text: '使用券商或商业数据源 API 时必须内置令牌桶（Token Bucket）或漏桶（Leaky Bucket）限流器，避免因突发并发请求导致 IP 被封禁。',
          },
        ],
      },
      {
        id: 'quant-data-c1-l3',
        title: '数据清洗：脏数据过滤、停牌处理与存储格式',
        content: `
### 学习目标

学完本节，你应该能够：
1. 用滚动 MAD 过滤乌龙指并解释 1.4826 系数的来历；
2. 处理停牌：ffill + is_suspended 成交守卫；
3. 按数据规模选择 CSV/Parquet/ClickHouse 存储方案。

### 前置知识

- 「金融 API 接入范式」（l2）；
- pandas 基础（详见 quant-python）。

### 问题背景

量化系统 80% 的工程量在数据：Tick 全市场单日 5000 万条、REST 有频次限制、停牌与乌龙指随时污染样本。数据层不干净，上游所有因子与回测都是沙上建塔。

### 直觉理解

行情数据像自来水厂：Tick 是原水（浑浊、量大），L2 盘口是沉淀池，K 线是出厂的自来水，基本面是矿泉水（一年送一次）。清洗是过滤工序：MAD 滤掉乌龙指的石子，交易日历滤掉休市日的管道锈水，停牌日贴上『停水通知』而不是用昨天的水假装今天有水。

### 核心概念与原理详解

## 金融数据清洗与持久化标准

### 1. 脏数据与异常值过滤
* **乌龙指与刺客价格（Spike / Fat-finger）**：由于交易所偶发网络乱序或对敲乌龙指，可能出现偏离正常价格 10% 以上的单笔成交。常用基于滚动中位数绝对偏差（MAD）或滚动布林带通道过滤异常极值。
* **时间戳乱序（Out-of-Order Packets）**：网络传输导致后产生的订单先到达，必须根据交易所物理序号（SeqNum）进行重排序。
* **非交易时间脏数据**：集合竞价前、午间休市或收盘后推送的测试行情包，必须通过交易日历过滤器直接剔除。

### 2. 停牌股票处理策略
A股经常出现因重大资产重组、财务暴雷而长期停牌（数天至数月）。
* **前向填充（Forward Fill / ffill）**：将上一交易日收盘价填充至停牌日。
* **警惕**：如果策略在此期间发出买卖信号，回测引擎必须强制检查当前是否处于停牌状态（\`is_suspended == True\`），严禁在停牌期间虚拟成交！

### 3. 金融时序存储架构对比
* **CSV 纯文本**：体积大、解析慢、无类型系统，仅适合调试查看。
* **Parquet / Feather（列式存储）**：利用 Snappy 压缩算法，对时间戳和浮点数压缩率高，查询单列（如 Close）性能比 CSV 快数十倍，是中低频量化研究首选。
* **ClickHouse / DolphinDB**：高性能分布式时序数据库，专为千亿级 Tick 和 L2 深度盘口设计，支持毫秒级分布式聚合计算。

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np, time
ticks = [(930001, 10.00, 300), (930002, 10.02, 500), (930003, 9.98, 200),
         (930004, 10.05, 800), (930005, 10.01, 400)]
# ---- 1. Tick -> 1 分钟 OHLCV Bar ----
ps = [t[1] for t in ticks]; vs = [t[2] for t in ticks]
print(f"1min Bar: O={ps[0]} H={max(ps)} L={min(ps)} C={ps[-1]} V={sum(vs)}")
# ---- 2. REST vs WebSocket ----
t0 = time.perf_counter()
for _ in range(20): time.sleep(0.0005)          # 模拟 0.5ms RTT
print(f"REST 轮询单次 ~{1000*(time.perf_counter()-t0)/20:.2f} ms（真实 20-200ms 且有限流），WS 推送 <5ms")
# ---- 3. MAD 过滤乌龙指 ----
px = np.array([10.0, 10.02, 10.01, 105.0, 10.03, 10.01])
med = np.median(px); mad = np.median(np.abs(px - med))
ok = np.abs(px - med) <= 5*1.4826*mad
print("MAD 过滤后:", px[ok], "| 剔除:", px[~ok])
# ---- 4. 停牌 ffill + 成交守卫 ----
close = {"周一": 10.0, "周二": 10.2, "周三": None, "周四": None, "周五": 10.5}
last = None
for d, v in close.items():
    if v is None:
        print(f"{d}: 停牌 ffill={last:.2f}，is_suspended=True 拦截一切信号")
    else:
        last = v
\`\`\`

预期输出（实测）：Tick→1min Bar：O=10.0 H=10.05 L=9.98 C=10.01 V=2200；REST 轮询模拟 ~1ms（真实 20-200ms 且有限流），WS 推送 <5ms；MAD 过滤剔除乌龙指 105.0 保留其余 5 笔；停牌日 ffill=10.20 且 is_suspended=True 拦截一切信号（周三/周四）。

**常见错误**：用 pandas 默认整数索引存储行情，丢失周末/停牌的时间语义；停牌日直接 dropna 造成序列断裂，或 ffill 后忘记加 is_suspended 守卫导致回测虚拟成交；异常值用均值±3σ 过滤，被均值极值污染漏掉乌龙指。

### 常见误区

1. **『数据越细越好』**——Tick 信噪比极低且存储成本高，按研究粒度选层级；\n2. **『REST 轮询可以替代推送』**——高频场景轮询 RTT 20-200ms 且触发限流，实时盘口必须 WebSocket；\n3. **『CSV 够用』**——千万级 Tick 用 CSV 解析慢数十倍，Parquet 列存是研究标配。

### 知识关联

- **向前**：c2 的复权流水线是本章清洗的最后一道工序；
- **向后**：quant-python 的时间序列操作建立在本章存储格式之上；
- **平行**：mining-prep 的缺失值/异常值方法论与本章同源。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 金字塔 | Tick → L2 盘口 → Bar（OHLCV）→ 基本面（季/年）|
| 通道 | REST 批量低频 / WebSocket 推送实时（心跳+指数退避）|
| 清洗 | MAD 滤乌龙指、SeqNum 重排、交易日历过滤 |
| 停牌 | ffill + is_suspended 守卫，严禁虚拟成交 |
| 存储 | Parquet 列存（研究）/ ClickHouse（Tick 级）|

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 2 章与 Parquet/pandas 官方文档相应章节）
`,
        tips: [
          {
            kind: 'interview',
            text: '量化面试高频题：为什么金融时序数据推荐使用列式存储（Columnar Storage，如 Parquet）而不是行式数据库（如 MySQL）？答：量化研究绝大多数场景只查询特定几列（如 5000 只股票的 Close 和 Volume），列式存储可仅加载目标列数据，大幅减少磁盘 I/O 并天然支持向量化 SIMD 指令加速。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-data-c1-e1',
        relatedLessonId: 'quant-data-c1-l1',
        type: 'single',
        difficulty: 1,
        question: '在金融行情数据体系中，由开盘价（Open）、最高价（High）、最低价（Low）、收盘价（Close）及成交量（Volume）组成的统计聚合单位通常被称为：',
        options: [
          { value: 'A', text: '逐笔成交（Tick）' },
          { value: 'B', text: 'K线 / 柱线（OHLCV Bar）' },
          { value: 'C', text: '十档盘口切片（Level-2 Snapshot）' },
          { value: 'D', text: '订单簿深度（Order Book Depth）' },
        ],
        answer: 'B',
        explanation: 'OHLCV（Open, High, Low, Close, Volume）是标准 K 线或 Bar 数据的五个核心构成要素。',
        tags: ['行情数据', '基础概念'],
      },
      {
        id: 'quant-data-c1-e2',
        relatedLessonId: 'quant-data-c1-l2',
        type: 'single',
        difficulty: 1,
        question: '对于实盘高频量化交易系统，获取实时逐笔订单流和盘口变动的最佳网络通信协议是：',
        options: [
          { value: 'A', text: '定期轮询的 RESTful HTTP/1.1 API' },
          { value: 'B', text: '基于持久连接的全双工 WebSocket 流式协议' },
          { value: 'C', text: 'FTP 批量文件定时下载' },
          { value: 'D', text: 'SMTP 邮件订阅' },
        ],
        answer: 'B',
        explanation: 'WebSocket 具备全双工低时延特性，一次握手后服务端可以主动向客户端微秒级推送逐笔行情，最适合实时高频交易。',
        tags: ['WebSocket', '网络协议'],
      },
      {
        id: 'quant-data-c1-e3',
        relatedLessonId: 'quant-data-c1-l1',
        type: 'multiple',
        difficulty: 2,
        question: '相比于传统的固定时间切片 Bar（如 1 分钟 K 线），Marcos López de Prado 建议采用成交额 Bar（Dollar Bar）或成交量 Bar，其核心统计优势包括：',
        options: [
          { value: 'A', text: '更能反映真实市场信息流到达的速率' },
          { value: 'B', text: '能够更好地适应股价长期上涨带来的名义成交金额变化' },
          { value: 'C', text: '收益率序列更接近于独立同分布的正态分布' },
          { value: 'D', text: '完全消除了市场滑点与手续费' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '成交额 Bar 和成交量 Bar 以交易活动为采样锚点，恢复了信息流密度，使收益率更接近正态分布，但它不可能消除交易本身的滑点与手续费。',
        tags: ['Dollar Bar', '数据微观结构'],
      },
      {
        id: 'quant-data-c1-e4',
        relatedLessonId: 'quant-data-c1-l2',
        type: 'judge',
        difficulty: 2,
        question: '在向商业行情服务商发起数据请求时，内置限流算法（如令牌桶 Token Bucket）可以有效防止并发过大导致 HTTP 429 报错及 IP 被封禁。',
        answer: true,
        explanation: '正确。令牌桶以恒定速率生成令牌，请求必须获取令牌后才发送，能平滑突发流量并严格遵守 API 频次限制。',
        tags: ['API接入', '限流算法'],
      },
      {
        id: 'quant-data-c1-e5',
        relatedLessonId: 'quant-data-c1-l2',
        type: 'fill',
        difficulty: 2,
        question: '在 WebSocket 长连接通信中，客户端与服务器通常每隔数十秒互相发送 ___ 帧与 ___ 帧，以确认网络连接仍然健康，避免发生半开死连接。',
        blanks: [['Ping', 'ping'], ['Pong', 'pong']],
        explanation: 'WebSocket 标准协议使用 Ping 帧发起心跳探测，对端响应 Pong 帧维持存活。',
        tags: ['WebSocket', '心跳机制'],
      },
      {
        id: 'quant-data-c1-e6',
        relatedLessonId: 'quant-data-c1-l3',
        type: 'code',
        difficulty: 2,
        question: '编写函数 clean_tick_prices(prices, lower_bound, upper_bound)，接收价格列表 prices，剔除所有小于 lower_bound 或大于 upper_bound 的异常极值点，并返回清洗后的列表。',
        starterCode: `def clean_tick_prices(prices, lower_bound, upper_bound):
    pass
`,
        expectedOutput: '清洗后的价格列表',
        tests: `assert clean_tick_prices([10.0, 10.2, 99.9, 10.1, 0.1, 10.3], 9.0, 11.0) == [10.0, 10.2, 10.1, 10.3]
assert clean_tick_prices([5.0, 6.0], 5.0, 6.0) == [5.0, 6.0]`,
        answer: `def clean_tick_prices(prices, lower_bound, upper_bound):
    return [p for p in prices if lower_bound <= p <= upper_bound]

clean_tick_prices([10.0, 10.2, 99.9, 10.1, 0.1, 10.3], 9.0, 11.0)`,
        explanation: '通过列表推导式，保留在价格合理区间 [lower_bound, upper_bound] 内的有效 Tick。',
        tags: ['数据清洗', '代码实现'],
      },
      {
        id: 'quant-data-c1-e7',
        relatedLessonId: 'quant-data-c1-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_vwap_from_ticks(prices, volumes)，计算这一批 Tick 的成交量加权平均价（VWAP）。\n\n公式：VWAP = sum(price_i * volume_i) / sum(volume_i)。若总成交量为 0，返回 0.0。',
        starterCode: `def calculate_vwap_from_ticks(prices, volumes):
    pass
`,
        expectedOutput: 'VWAP 浮点数',
        tests: `assert abs(calculate_vwap_from_ticks([10.0, 12.0], [100, 100]) - 11.0) < 1e-4
assert abs(calculate_vwap_from_ticks([10.0, 20.0], [300, 100]) - 12.5) < 1e-4
assert calculate_vwap_from_ticks([10.0], [0]) == 0.0`,
        answer: `def calculate_vwap_from_ticks(prices, volumes):
    total_vol = sum(volumes)
    if total_vol == 0:
        return 0.0
    total_turnover = sum(p * v for p, v in zip(prices, volumes))
    return total_turnover / total_vol

calculate_vwap_from_ticks([10.0, 12.0], [100, 100])`,
        explanation: '加权平均价格等于总成交额除以总成交量。注意对分母为 0 进行边界防御。',
        tags: ['VWAP', '数据聚合'],
      },
      {
        id: 'quant-data-c1-e8',
        relatedLessonId: 'quant-data-c1-l3',
        type: 'multiple',
        difficulty: 3,
        question: '在构建量化历史行情存储引擎时，列式存储格式（如 Apache Parquet）相比于传统行式 CSV 文件的核心优势有：',
        options: [
          { value: 'A', text: '针对同类型列具备更高的压缩比，大幅节省磁盘空间' },
          { value: 'B', text: '查询特定指标列（如仅读取 close 和 volume）时跳过其余列，大幅减少磁盘 I/O' },
          { value: 'C', text: '自带领区元数据与强类型校验，避免浮点数精度解析乱码' },
          { value: 'D', text: '可以用普通的记事本软件（Notepad）直接阅读修改' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'Parquet 是二进制压缩格式，无法用普通记事本直接查看，但具备极高压缩比、强类型系统及列剪裁（Column Pruning）I/O 优势。',
        tags: ['Parquet', '存储架构'],
      },
      {
        id: 'quant-data-c1-e9',
        relatedLessonId: 'quant-data-c1-l3',
        type: 'judge',
        difficulty: 3,
        question: '在回测系统中，如果某只股票在某日停牌，对缺失价格使用 forward fill（ffill，沿用昨收）填充是常见的做法，但如果回测逻辑未校验停牌标志而直接在当天执行了买入操作，就引入了无法在实盘中履行的虚假成交错误。',
        answer: true,
        explanation: '正确。停牌期间交易所不撮合撮合成交，若策略基于填充后的虚构价格虚拟买入或卖出，会导致回测极度失真。',
        tags: ['停牌处理', '回测陷阱'],
      },
      {
        id: 'quant-data-c1-e10',
        relatedLessonId: 'quant-data-c1-l2',
        type: 'open',
        difficulty: 4,
        question: '【系统设计题】量化机构需要设计一套能稳定接收 A 股全市场 5000+ 只股票实时逐笔 Tick 的接入与落盘系统。请阐述：\n1. 如何设计 WebSocket 客户端的断线检测、心跳维持与断点续传机制？\n2. 面对早盘开盘时刻涌入的海量消息突发（Spike），如何利用内存缓冲队列防止网络 IO 线程阻塞与内存溢出？',
        referenceAnswer: `1. WebSocket 健壮性设计：
(1) 心跳检测：客户端启动后台独立线程，每 15 秒向网关发送 Ping 帧。若连续 2 次（30 秒）未收到 Pong 回应，判定为半开死连接，主动调用 close() 关闭套接字；
(2) 指数退避重连：检测到连接断开后，采用 Exponential Backoff（1s, 2s, 4s, 8s 直至最大 30s）并叠加微小随机抖动（Jitter）避免向服务器发起群冲风暴；
(3) 序号校验与断点补齐：每条 Tick 带有交易所递增的 Sequence Number。重连成功后比对最新收到 Seq 与本地存储 Seq，若存在空洞则通过 REST API 异步拉取漏掉的 Tick 区间补齐。

2. 高并发削峰与防 OOM 设计：
(1) 线程解耦（Producer-Consumer 模式）：网络 IO 线程只负责接收二进制字节流并解析为最小化结构体，立即推入无锁环形队列（Lock-Free RingBuffer，如 Disruptor 或 C++ Boost.Lockfree）；
(2) 多级缓冲与批量落盘：工作消费者线程以固定时间窗口（如 500ms）或固定批量（如 10,000 条）从队列批量捞取，写入压缩内存缓冲并异步刷新写入 Parquet/时序库；
(3) 背压控制（Backpressure）：若队列容量占用超过 80%，触发报警并优先保全关键资产或执行降采样，防止内存无底线增长导致 OOM 崩溃。`,
        rubric: [
          { point: '阐明心跳检测机制、指数退避重连与消息序列号补洞逻辑', score: 50 },
          { point: '提出生产消费解耦、环形缓冲区（RingBuffer）与批量落盘削峰机制', score: 50 },
        ],
        keywords: ['心跳', '指数退避', 'Sequence Number', '生产者消费者', '环形缓冲区', '背压控制'],
        explanation: '考察高可用高吞吐行情接收系统的核心架构能力，包含心跳监控、序列补漏和高并发缓冲区管理。',
        tags: ['系统架构', '高频行情', '架构设计'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 2 章：除权除息机制与前/后复权精算算法
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-data-c2',
    title: '除权除息机制与前/后复权精算算法',
    goal: '掌握送股、转增、分红派息的除权除息基准价公式，推导前复权与后复权因子，消除历史价格由于分红送配造成的虚假断崖跳空。',
    lessons: [
      {
        id: 'quant-data-c2-l1',
        title: '除权除息基准价与复权因子推导',
        content: `
## 学习目标

学完本节，你应该能够：
1. 解释除权除息为什么必须调整价格（分红/送股造成的"假暴跌"）；
2. 推导复权因子的两个公式（送股型、分红型）并手算 10 送 3 + 每股派 0.5 元的复权因子；
3. 区分前复权与后复权的用途边界（看图 vs 回测）。

## 前置知识

- 对数收益率（《金融数学》c1-l1）；
- 股票基本面概念（《股票市场》c1）。

## 问题背景：财报季的"价格断层"

某股昨收 10 元，今日 10 送 3 并派息 0.5 元，开盘价 7.5 元——跌幅 25%？**不是**：你手里的 1 股变成了 1.3 股 + 0.5 元现金，财富一分没少。交易所用"除权除息基准价"修正报价基准，但**历史 K 线图上会留下一道悬崖**——直接用原始价算收益率、画均线、跑回测全部失真。复权（adjustment）就是把这道悬崖填平。

## 直觉理解：换钞票不改变购买力

旧版 10 元换新版 13 元（面值调整），你的购买力不变。除权就是市场给股票"换钞"：报价体系变了，财富没变。复权因子是新旧报价体系之间的**汇率**——把历史价格全部乘以累计"汇率"，价格序列才可比。

## 核心概念：除权基准价与复权因子

**除权除息基准价**（交易所公布口径）：

$$P_{除权} = \\frac{P_{昨收} - \\text{每股派息}}{1 + \\text{每股送转比例}}$$

**复权因子**（当日）= 除权基准价对应的价值补偿。对 10 送 3 派 0.5、昨收 10 元：

- 基准价 $= (10 - 0.5)/1.3 = 7.3077$ 元；
- **前复权因子**（向前调整历史价）：当日因子 $= 7.3077/(10 - 0.5/1.3 \\cdot 0 + \\cdots)$——工程上直接用价值守恒：昨天的 1 股 @10 元 = 今天的 1.3 股 @7.3077 + 0.5 元现金，即 $10 = 1.3 \\times 7.3077 + 0.5$ ✓；
- 累乘序列：每个除权日生成一个因子，历史某日的**累计复权因子** = 其后所有因子的连乘（前复权）或之前所有因子连乘（后复权）。

## 完整案例：手算累计复权

某股历史除权两次：2020 年因子 0.9（分红），2024 年因子 0.8（送转）。今天是 2026 年：

- **前复权**（以最新价为基准）：2019 年价格 × 0.9 × 0.8 = ×0.72——越早的价格压得越低，**最新价 = 真实价**（看图用）；
- **后复权**（以上市价为基准）：2026 年价格 × (1/0.72)——**历史价不动，最新价抬高**（回测用：保证任意两点收益率真实且基准不随时间漂移）。

关键差异：**前复权每次新除权都会改写全部历史**——增量更新系统（每天追加新数据）若缓存了前复权价，新除权日必须全量重算；后复权的历史序列不变，只追加新因子。这就是回测系统默认后复权的工程理由。

## 代码实践

\`\`\`python
import numpy as np

# 某股 10 送 3（无派息）：昨收 10 元，除权基准价 = 10/1.3 = 7.6923
base = 10 / 1.3
close = np.array([10.0, 10.1, 9.95, 7.65, 7.72, 7.80])   # 第3天除权, 除权后正常波动
back = close.copy()
back[3:] /= base / 10.0                                   # 后复权: 除权日后价格放大 1.3 倍

print("原始 :", close)
print("后复权:", np.round(back, 3))
r_raw = close[3] / close[2] - 1
r_adj = back[3] / back[2] - 1
print(f"除权日收益: 原始 {r_raw:.2%}（假暴跌）, 复权后 {r_adj:.2%}（真实）")
print(f"价值守恒校验: 1.3 * {base:.4f} = {1.3 * base:.4f}")
\`\`\`

预期输出（实测）：除权日原始收益 −23.1%（10 送 3 的假暴跌），复权后 −0.05%（还原为真实的小幅波动）；价值守恒 1.3 × 7.6923 = 10.0000 精确成立。**常见错误**：把除权基准价当"跌停价"；前复权价缓存不重算（历史漂移 bug，见 c2-l3）；回测用前复权（每次更新历史全变，复现性差）。

## 常见误区

1. **"价格跌了 25% 肯定是利空"**——先查除权公告；数据端用基准价比对自动识别。
2. **分红型除权忘记把现金计入因子**——只除送转不计派息，收益率系统性偏差（长周期高息股尤甚）。
3. **前/后复权混用**——同一个回测里混两种口径，收益率在不同段不可比。
4. **复权解决停牌/涨跌停问题**——复权只处理公司行为；停牌缺口是另一类问题（c3-l1）。

## 知识关联

- **向前**：对数收益率的可加性在复权后的价格序列上才成立；
- **向后**：下一节的累乘因子流水线；本课 c3 的 PIT 要求"因子用当时公布的除权信息"；
- **平行**：《股票市场》的分红机制；《策略回测》的价格输入必须复权。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 基准价 | $(P_{昨收} - \\text{派息})/(1 + \\text{送转比例})$ |
| 价值守恒 | 昨 1 股 × 昨收 = 今 (1+送转) 股 × 基准价 + 派息 |
| 前复权 | 改写历史、最新价真实——看图 |
| 后复权 | 历史不变、追加因子——回测默认 |

## 参考资料

> **来源类型：官方文档**
> - 上海/深圳证券交易所《交易规则》除权除息价格计算条款（官方口径）。
>
> **来源类型：权威教材**
> - Chan, E. P., *Quantitative Trading*（Wiley, 2nd ed., 2020）——数据清洗与复权的从业者细节。
>
> **来源类型：原创**
> - 换钞比喻与手算流水线为本课程改编。
`,
        tips: [
          {
            kind: 'interview',
            text: '量化回测必须用后复权（或前复权）价格计算收益率，但注意：计算订单委托数量时必须使用当时的真实不复权价格（除以当前可用现金），不能用后复权几千元的价格去算手数！',
          },
        ],
        demos: [
          {
            title: '除息与前复权价格计算演示',
            lang: 'python',
            code: `p_close = 100.0  # 股权登记日收盘价
dividend = 2.0   # 每股分红 2 元
split_ratio = 1.0 # 10 送 10 (每股送 1 股)

# 除权除息参考价
ex_price = (p_close - dividend) / (1 + split_ratio)
adj_factor = ex_price / p_close

print(f"除权除息基准价: {ex_price:.2f} 元")
print(f"复权折算系数:   {adj_factor:.4f}")
print(f"历史 100 元价格前复权后调整为: {p_close * adj_factor:.2f} 元")`,
          },
        ],
      },
      {
        id: 'quant-data-c2-l2',
        title: '前复权与后复权累乘因子计算流水线',
        content: `
### 学习目标

学完本节，你应该能够：
1. 推导拆分调整因子 f_t = P_ex/P_close 与后/前复权因子连乘公式；
2. 在含除权事件的价格序列上验证：未复权收益失真、后复权连续；
3. 说明『存 raw+因子』的机构级实践与前复权最新日因子=1 的约定。

### 前置知识

- c1 的清洗流水线；
- 连乘/连除与对数基础。

### 问题背景

一次 10 送 10 就能让原始价格序列凭空『腰斩』，未复权的收益率、均线、回撤全部失真。复权因子是让历史价格可比的唯一正确方式——这是行情库的地基工程。

### 直觉理解

除权像把一张 100 元钞票换成两张 50 元：总财富没变，但『一张』的价格腰斩了。后复权是把历史价格按当时的汇率『换算回今天的钞票面额』（价格连续上涨，适合算长期收益）；前复权是把今天的价当作标尺往回折算（最新价=原始价，画图好看）。

### 核心概念与原理详解

## 累积复权因子的数学实现

在机构级量化系统中，行情库通常不直接存储多套前/后复权价格，而是存储一套**原始未复权行情（Raw Close）**与一套**复权因子序列（Adjustment Factors）**。

### 1. 拆分调整因子（Split Factor）与连乘算法
设第 $t$ 次除权事件的调整系数为：
$$f_t = \\frac{P_{ex, t}}{P_{close, t}}$$

* **后复权因子 $A_{hfq, t}$**：
  $$A_{hfq, t} = \\prod_{\\tau \\le t} \\frac{1}{f_\\tau}$$
  后复权价格：$P_{hfq, t} = P_{raw, t} \\cdot A_{hfq, t}$。
* **前复权因子 $A_{qfq, t}$**：
  以最新交易日 $T$ 的后复权因子为基准做归一化：
  $$A_{qfq, t} = \\frac{A_{hfq, t}}{A_{hfq, T}}$$
  前复权价格：$P_{qfq, t} = P_{raw, t} \\cdot A_{qfq, t}$。
  最新交易日 $T$ 的前复权因子恰好为 $1.0$，历史前复权价格均小于等于原始价。

<CompoundInterestDemo />

### 完整案例（含手算）

以下代码完整演算本章主题的核心流程：

### 代码实践

\`\`\`python
import numpy as np
raw = np.array([22.0, 22.5, 11.3, 11.5, 11.8])   # t=2 除权（1 拆 2）
f = np.ones(len(raw))
f[2] = raw[2] / raw[1]                            # 拆分因子 11.3/22.5
A_hfq = np.cumprod(1/f)
A_qfq = A_hfq / A_hfq[-1]
print("后复权因子:", np.round(A_hfq, 4), "| 前复权因子:", np.round(A_qfq, 4))
print("raw 收益率:", np.round(np.diff(raw)/raw[:-1], 4), "（除权日假暴跌）")
hfq = raw * A_hfq
print("hfq 收益率:", np.round(np.diff(hfq)/hfq[:-1], 4), "（连续真实）")
print("qfq 序列:", np.round(raw*A_qfq, 2), "最新日 = 原始价", raw[-1])
\`\`\`

预期输出（实测）：1 拆 2 除权：后复权因子 [1,1,1.991,1.991,1.991]、前复权因子 [0.502,0.502,1,1,1]；raw 收益率除权日 -49.8% 假暴跌；hfq 收益率 [0.023,0,0.018,0.026] 连续真实；qfq 序列最新日 = 原始价 11.8。

**常见错误**：除权日直接删除或插值，制造 -50% 的假暴跌收益；前复权因子在最新日不为 1，与券商软件对不上；把分红当拆股处理（分红应加回而非比例缩放）。

### 常见误区

1. **『复权只是画图美观』**——它决定收益率计算的正确性，未复权数据的动量/回撤全是错的；\n2. **『前复权永远适用』**——前复权价格会随每次新除权整体变化，历史因子需重算；生产库通常存 raw+因子；\n3. **『复权因子只有拆股』**——分红送股配股都进因子，f_t = P_ex/P_close 涵盖全部除权事件。

### 知识关联

- **向前**：本章因子流水线的输出喂给 quant-python 的指标计算；
- **向后**：quant-backtest 的净值计算必须基于后复权收益；
- **平行**：quant-market 的对数收益率在本章复权序列上才有意义。

### 本节总结

| 结论 | 内容 |
| --- | --- |
| 存储 | 只存 raw 行情 + 复权因子序列 |
| 拆分因子 | f_t = P_ex,t / P_close,t |
| 后复权 | A_hfq,t = Π 1/f_τ（τ≤t），价格连续 |
| 前复权 | A_qfq,t = A_hfq,t / A_hfq,T，最新日因子=1 |
| 检验 | 复权后除权日收益率应连续无跳变 |

### 参考资料

> **来源类型：参考资料**
> - 本课程整理（可参见 Marcos López de Prado《Advances in Financial Machine Learning》第 2 章与 Parquet/pandas 官方文档相应章节）
`,
        tips: [
          {
            kind: 'note',
            text: '存储复权因子比存储复权价格能够节约 60% 以上的数据库存储空间，并且当发生新的分红时，只需追加一条因子记录，无需全量更新数千只股票的历史 K 线表。',
          },
        ],
      },
      {
        id: 'quant-data-c2-l3',
        title: '实盘与回测中的复权工程避坑指南',
        content: `
## 学习目标

学完本节，你应该能够：
1. 说出回测与实盘各用什么复权口径及理由（后复权 / 实时前复权+因子存档）；
2. 识别三类复权工程事故（缓存不重算、分红漏计、跨市场口径混用）并给出修复方案；
3. 设计一个"因子存档 + 增量重算"的最小数据管道。

## 前置知识

- 复权因子与前/后复权的定义（前两节）；
- 数据管道的基本概念（读取→清洗→存储）。

## 问题背景：复权是回测事故的高发区

复权错误不会报错——它安静地污染每一条收益率。三类典型事故：① **缓存事故**：系统缓存了前复权历史价，新除权日只追加新数据，导致新旧价格体系拼接出一道假断层（或抹掉真断层）；② **分红漏计**：只处理送转不处理派息，长期回测的收益率系统性偏低（高息股每年差 2–5%）；③ **口径混用**：A股用"每股派息"口径、港股用"供股/合股"口径、美股用 split 因子口径，跨市场回测直接错位。

## 直觉理解：地图重绘与 GPS

前复权像"每次行政区划调整后重绘所有历史地图"——你必须重印全部图层（全量重算）；后复权像"GPS 记录原始轨迹 + 一张换算表"——轨迹不变，换算表追加新条目。增量系统天然适合后者；实时看盘需要"最新价=真实价"，天然需要前者（但只算一次、当下生效）。

## 核心概念：事故对照表与修复

| 事故 | 症状 | 修复 |
| --- | --- | --- |
| 缓存不重算 | 新除权日后历史收益率跳变 | 前复权缓存标记"因子版本号"，新除权触发全量重算 |
| 分红漏计 | 高息股长周期收益偏低 | 因子公式必须含派息项；用价值守恒式校验 |
| 口径混用 | 跨市场价格断层异常 | 统一抽象为"公司行为事件流"，本地化适配层转换 |
| 涨跌停/停牌混淆 | 把停牌缺口当除权 | 事件表只登记公告类公司行为；价格缺口另行分类 |

**最小正确管道**：存**原始价 + 公司行为事件表**（日期、类型、参数、公告日）——复权价永远是事件表的**派生视图**（按需前/后复权），永不落库为主数据。这一条设计原则消灭 90% 的事故。

## 完整案例：一次缓存事故的复盘

回测系统 2024-06-01 缓存了 A 股前复权价。2024-07-15 某持仓股 10 派 5（因子 0.995）。7 月 16 日起：新数据按新体系，缓存按旧体系——**同一只股票 7 月 15 日前后的收益率计算跨了两个价格体系**，该股当日"虚假"涨 0.5% 被策略当成信号触发交易。修复三步：
1. 事件表登记 (2024-07-15, cash_div, 0.5)；
2. 缓存版本号 +1，全量重算该股前复权历史；
3. 回测框架断言：任何日期的复权价都能由（原始价 × 事件表）重建——**可重建性是数据安全的底线检验**。

## 代码实践

\`\`\`python
import numpy as np

# 事故构造：t=3 发生分红除权（前复权因子 0.95）
hist_old = np.array([10.0, 10.2, 10.1])          # 缓存中"除权前"的前复权历史
hist_new = hist_old * 0.95                        # 正确：新除权后全量重算的历史
today = 10.3                                       # 今日新数据（最新价=真实价）

correct = np.concatenate([hist_new, [today]])
stale = np.concatenate([hist_old, [today]])       # 事故：缓存未重算直接拼新数据

print("正确序列 :", np.round(correct, 3), " 第2->3天收益", f"{correct[3]/correct[2]-1:.2%}")
print("事故序列 :", np.round(stale, 3),   " 第2->3天收益", f"{stale[3]/stale[2]-1:.2%}")
print("被吞掉的收益:", f"{(stale[3]/stale[2]-1) - (correct[3]/correct[2]-1):.2%}")
\`\`\`

预期输出（实测）：正确序列第 2→3 天收益 +7.35%，事故序列只有 +1.98%——**整整 5.37 个百分点的真实收益被静默吞掉**（恰等于被忽略的分红因子 0.95 的补偿量）。曲线看起来完全连续、没有任何跳变——这正是缓存事故的可怕之处：它不制造断层，它制造**看不见的偏差**。**常见错误**：以"序列连续无跳变"判断数据健康；事件表不存公告日（PIT 违规，见 c3-l2）；重算范围只到"当前持仓"（全历史都要重算）。

## 常见误区

1. **"数据库里有复权价列就够了"**——主数据必须是原始价+事件表，复权列只是视图；
2. **除权当天手工补数据**——必须事件驱动、可重建、可审计；
3. **以为第三方数据商已处理好**——不同商的前复权基准（最新日 vs 上市日）不同，混用两家数据即口径事故；
4. **忽视可重建性测试**——CI 里加"随机抽 100 只股票 × 随机日期，复权价必须能由事件表重建"的断言。

## 知识关联

- **向前**：前两节的因子与口径是本节的全部输入；
- **向后**：c3-l2 PIT 数据库把"事件表+公告日"推广为全量数据架构；
- **平行**：《策略回测》的前视纪律在数据层的对应物就是"可重建性"。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 回测口径 | 后复权（历史稳定、可复现） |
| 实盘口径 | 实时前复权（最新价真实）+ 事件表存档 |
| 设计铁律 | 原始价 + 事件表为主数据；复权是派生视图；可重建性入 CI |
| 三大事故 | 缓存不重算 / 分红漏计 / 口径混用 |

## 参考资料

> **来源类型：权威教材**
> - Chan, E. P., *Quantitative Trading*（Wiley, 2nd ed., 2020），Chapter 3——历史数据陷阱与回测数据的从业者清单。
>
> **来源类型：参考资料**
> - tushare/akshare 等国内数据接口的复权文档（口径差异实例）。
>
> **来源类型：原创**
> - 事故复盘案例与拼接实验为本课程原创。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '在计算多只股票横向估值对比（如市盈率 PE、市净率 PB）时，每股净资产和每股收益必须与股价采用相同的除权基准，否则会导致跨期指标失真。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-data-c2-e1',
        relatedLessonId: 'quant-data-c2-l1',
        type: 'single',
        difficulty: 1,
        question: '某股票在股权登记日收盘价为 40 元。公司公布的分配方案为：每 10 股派发红利 10 元（即每股分红 1 元），同时每 10 股送 10 股（即每股送 1 股）。不考虑配股，次日除权除息基准价为：',
        options: [
          { value: 'A', text: '19.50 元' },
          { value: 'B', text: '20.00 元' },
          { value: 'C', text: '39.00 元' },
          { value: 'D', text: '18.50 元' },
        ],
        answer: 'A',
        explanation: 'P_ex = (P_close - D) / (1 + S) = (40 - 1) / (1 + 1) = 39 / 2 = 19.50 元。',
        tags: ['除权除息计算', '数据处理'],
      },
      {
        id: 'quant-data-c2-e2',
        relatedLessonId: 'quant-data-c2-l2',
        type: 'single',
        difficulty: 1,
        question: '在前复权（QFQ）与后复权（HFQ）的对比中，下列哪项说法是准确的？',
        options: [
          { value: 'A', text: '前复权以当前最新价格为基准，发生新除权事件时历史前复权序列保持不变' },
          { value: 'B', text: '后复权以发行初始价为基准向后递推，发生新除权事件时历史已发生的后复权价格数值永久固定' },
          { value: 'C', text: '前复权价格永远大于原始价格' },
          { value: 'D', text: '后复权计算出的股票各期收益率与前复权完全不一致' },
        ],
        answer: 'B',
        explanation: '后复权以历史起点为锚向后累乘，过去的后复权历史序列永久不变，因此最适合历史策略回测；而前复权在每次新分红时都需要将过去历史序列全量重算。',
        tags: ['前复权 vs 后复权', '概念理解'],
      },
      {
        id: 'quant-data-c2-e3',
        relatedLessonId: 'quant-data-c2-l1',
        type: 'multiple',
        difficulty: 2,
        question: '在交易所公布的标准除权除息参考价公式中，会直接降低除权基准价的因素包括：',
        options: [
          { value: 'A', text: '每股现金分红额（Cash Dividend）增加' },
          { value: 'B', text: '送红股比例（Bonus Shares）增加' },
          { value: 'C', text: '资本公积金转增股本比例（Capital Reserve Split）增加' },
          { value: 'D', text: '大股东在二级市场溢价增持' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '现金分红从分子中扣减，送红股和转增股本在分母增加股本基数，三者均会降低除权除息基准价。大股东二级市场买卖不影响除权公式。',
        tags: ['除权除息', '计算原理'],
      },
      {
        id: 'quant-data-c2-e4',
        relatedLessonId: 'quant-data-c2-l2',
        type: 'judge',
        difficulty: 2,
        question: '在长期量化策略回测中，如果上市公司未来发生了一次新的送股分红，后复权历史价格数据不会被修改，而前复权的历史序列需要全量重新计算。',
        answer: true,
        explanation: '正确。后复权以发行初始价为基准向后累乘，历史数值永久固定；前复权以当前最新价为基准向前倒推，只要有新除权事件发生，历史前复权价格序列就会被整体重算。',
        tags: ['前复权 vs 后复权', '量化工程'],
      },
      {
        id: 'quant-data-c2-e5',
        relatedLessonId: 'quant-data-c2-l1',
        type: 'fill',
        difficulty: 2,
        question: '在除权除息英文术语中，除息日通常被称为 ___ Date，在此日之前持有股票的投资者享有分红权利的截止日被称为 Record Date（股权登记日）。',
        blanks: [['Ex-dividend', 'ex-dividend', 'Ex-date', 'ex-date', '除息']],
        explanation: 'Ex-dividend Date（简称 Ex-Date）为除息日，在此日及之后买入股票不再享有当次分红。',
        tags: ['金融术语', '除权除息'],
      },
      {
        id: 'quant-data-c2-e6',
        relatedLessonId: 'quant-data-c2-l1',
        type: 'code',
        difficulty: 2,
        question: '编写函数 calculate_ex_price(p_close, cash_div_per_share, bonus_ratio,配股比例=0.0, 配股价=0.0)，计算包含配股在内的完整除权除息基准价。\n\n公式：(p_close - cash_div_per_share +配股价 * 配股比例) / (1 + bonus_ratio + 配股比例)。',
        starterCode: `def calculate_ex_price(p_close, cash_div_per_share, bonus_ratio, rights_ratio=0.0, rights_price=0.0):
    pass
`,
        expectedOutput: '除权参考价浮点数',
        tests: `assert abs(calculate_ex_price(40.0, 1.0, 1.0) - 19.50) < 1e-4
assert abs(calculate_ex_price(20.0, 0.0, 0.0, 0.2, 10.0) - 18.3333) < 1e-3`,
        answer: `def calculate_ex_price(p_close, cash_div_per_share, bonus_ratio, rights_ratio=0.0, rights_price=0.0):
    numerator = p_close - cash_div_per_share + rights_price * rights_ratio
    denominator = 1.0 + bonus_ratio + rights_ratio
    return numerator / denominator

calculate_ex_price(40.0, 1.0, 1.0)`,
        explanation: '严格按照交易所除权基准价公式计算，分子扣减现金红利并加上配股新增资金，分母加上送股与配股带来的股本扩张倍数。',
        tags: ['除权公式', '代码实现'],
      },
      {
        id: 'quant-data-c2-e7',
        relatedLessonId: 'quant-data-c2-l2',
        type: 'code',
        difficulty: 3,
        question: '编写函数 compute_hfq_prices(raw_prices, split_ratios)，给定连续3天的未复权原始收盘价列表与各天的拆股送股比例列表（无送股为0.0），计算后复权价格列表。\n\n后复权因子初始为 1.0。若当天送股比例为 s，则从该天起因子累乘 (1 + s)。',
        starterCode: `def compute_hfq_prices(raw_prices, split_ratios):
    pass
`,
        expectedOutput: '后复权价格浮点数列表',
        tests: `assert [round(x, 2) for x in compute_hfq_prices([10.0, 6.0, 7.0], [0.0, 1.0, 0.0])] == [10.0, 12.0, 14.0]
assert [round(x, 2) for x in compute_hfq_prices([20.0, 22.0], [0.0, 0.0])] == [20.0, 22.0]`,
        answer: `def compute_hfq_prices(raw_prices, split_ratios):
    factor = 1.0
    hfq = []
    for p, s in zip(raw_prices, split_ratios):
        factor *= (1.0 + s)
        hfq.append(p * factor)
    return hfq

compute_hfq_prices([10.0, 6.0, 7.0], [0.0, 1.0, 0.0])`,
        explanation: '后复权因子通过累乘股本扩张系数 (1 + s) 计算，后复权价格等于原始价格乘以累积因子。',
        tags: ['后复权算法', '算法实现'],
      },
      {
        id: 'quant-data-c2-e8',
        relatedLessonId: 'quant-data-c2-l1',
        type: 'single',
        difficulty: 2,
        question: '某上市公司以 10 送 5 股进行除权，但大股东和部分散户弃配导致实际配股完成率不足。交易所除权基准价的计算依据是：',
        options: [
          { value: 'A', text: '以预案公布的最大预计配股数计算' },
          { value: 'B', text: '以实际完成认购缴款的有效配股股份数量计算' },
          { value: 'C', text: '直接忽略配股，按纯送股计算' },
          { value: 'D', text: '按大股东认购金额折合计算' },
        ],
        answer: 'B',
        explanation: '交易所除权价计算严格以股权登记日最终确认的实际新增配售股份数量与实际筹集资金为准。',
        tags: ['配股机制', '交易规则'],
      },
      {
        id: 'quant-data-c2-e9',
        relatedLessonId: 'quant-data-c2-l3',
        type: 'judge',
        difficulty: 3,
        question: '在回测引擎中，计算持仓资产价值可以使用后复权价格，但在模拟生成限价单并撮合成交时，委托价格与资金冻结必须换算为当时的真实未复权价格。',
        answer: true,
        explanation: '正确。实盘账户资金是以未复权真实价格扣划的，如果撮合逻辑直接使用数千元的后复权价格扣减账户现金，会导致买入股数严重缩水，回测完全失真。',
        tags: ['回测工程', '复权陷阱'],
      },
      {
        id: 'quant-data-c2-e10',
        relatedLessonId: 'quant-data-c2-l3',
        type: 'open',
        difficulty: 4,
        question: '【实盘案例分析题】\n某量化团队运行一套基于技术突破的高频量化策略。某天上午开盘，标的股票进行了 10 转 10 除权，但由于数据提供商的盘后推送接口延迟，策略实盘数据库未能在 09:15 前刷新当天的复权因子。\n请分析：\n1. 策略系统的开盘均线和破位判定指标会发生什么异常响应？\n2. 这种异常会导致策略发出怎样的错误交易指令？如何设计自动化前置校验规则防范此类事故？',
        referenceAnswer: `1. 策略指标异常响应分析：
如果复权因子未更新，系统读取到的当日开盘价为除权后的 50 元，而历史数据依然是未下调的 100 元区间。
策略计算出的技术指标（如 5 日均线、布林带下轨、收盘价差）会瞬间检测到一个高达 -50% 的断崖式暴跌跳空缺口。

2. 导致的错误指令与风控防范：
(1) 错误交易后果：
  - 若为趋势跟踪/多头止损策略：会误判为发生灾难性破位暴跌，立即触发极端风控平仓，将手中大量优质持仓以开盘跌停价恐慌抛售；
  - 若为均值回归/做空策略：可能误判为严重超卖而错误发出巨额加仓抄底指令，或者对冲端失衡。
(2) 自动化前置防御设计：
  - 盘前交易日历与除权日核对：系统在 09:00 前自动校验当天是否有标的处于 Ex-Date，强制检查对应复权因子更新时间戳是否晚于当日 08:30；
  - 极端价格跳空熔断：若个股集合竞价相对于昨日收盘价出现超过 ±10%（或涨跌停限制）的跳空，且数据库中未标记除权除息事件，直接触发「异常数据锁定」，暂停该标的自动下单并人工声光告警。`,
        rubric: [
          { point: '清晰分析复权因子未更新导致的技术指标误判断崖暴跌', score: 50 },
          { point: '指出错误平仓或错误抄底后果，并提出开盘前除权校验与异常跳空熔断前置风控', score: 50 },
        ],
        keywords: ['均线失真', '恐慌止损', '除权校验', '跳空熔断', '前置风控'],
        explanation: '剖析量化实盘中因数据源复权因子同步延迟导致的典型交易事故与系统防御体系。',
        tags: ['量化风控', '实盘案例', '数据工程'],
      },
    ],
  },

  /* ══════════════════════════════════════════════════════════════════
     第 3 章：交易日历对齐与四大致命数据偏差
     ══════════════════════════════════════════════════════════════════ */
  {
    id: 'quant-data-c3',
    title: '交易日历对齐与四大致命数据偏差',
    goal: '规避量化研究中最隐蔽的四大陷阱：幸存者偏差、前视偏差、时间戳偏差与样本选择偏差，建立机构级干净的金融回测数据集。',
    lessons: [
      {
        id: 'quant-data-c3-l1',
        title: '跨市场交易日历对齐与停牌处理',
        content: `
## 学习目标

学完本节，你应该能够：
1. 处理跨市场交易日历差异（A股 T+1 节假日、美股假日、港股半日市）的对齐三策略；
2. 对停牌股票给出三种回测处理（剔除/前值填充/流动性惩罚）及各自偏差方向；
3. 手算一个"中美对齐"的周频序列示例。

## 前置知识

- 时间序列的频率与重采样（《Pandas》课程）；
- 停牌机制（《股票市场》）。

## 问题背景：全球数据拼不进同一张表

A股春节休市 7 天、美股照常；美股感恩节休市、A股照常；港股圣诞半日。多因子模型要把中/美/港股票的日频数据对进同一张宽表，必须先回答"哪天算一行、缺失怎么填"。停牌是日历问题的兄弟：某股停牌 3 个月，收益序列出现长缺口——回测若当它"每天收益 0"，会系统性低估组合波动并制造虚假的低回撤。

## 直觉理解：会议时间表

三个办公室各有假日，要开联席周会：以"都上班的周一"为准（交集）；或以主办公室日历为准，其他办公室缺席填"维持原判"（前值）。对齐策略没有完美解，只有"与你的策略频率匹配"的解。

## 核心概念：对齐三策略与停牌三处理

**日历对齐**：

| 策略 | 做法 | 偏差方向 | 适用 |
| --- | --- | --- | --- |
| 交集对齐 | 只保留全部市场共同交易日 | 样本量损失 | 日频全球套利 |
| 主市场对齐 | 以主市场日历为准，其余前值填充 | 填充市场"假平静" | 以 A 股为主的多头 |
| UTC 时间戳对齐 | 全部转 UTC，按 bar 对齐 | 高频才有意义 | 跨市场日内 |

**停牌处理**：

| 方法 | 做法 | 偏差 |
| --- | --- | --- |
| 剔除 | 停牌期移出股票池 | 幸存者式偏差的反面：危机股消失 |
| 前值填充 | 价格不动、收益记 0 | 低估波动与相关性（复牌跳空被隐藏） |
| 流动性惩罚 | 停牌期用惩罚性收益（如全市场均值×负系数） | 保守但可调 | 风控导向回测 |

## 完整案例：中美周频对齐手算

某周 A 股交易日 [一,二,三,四,五]，美股因感恩节周四五休市 → 美股仅 [一,二,三]。

- **交集对齐**：共同交易日 3 天；周收益 = 各自 3 天累计（错失美股周一晚开盘信息）；
- **主市场（A 股）对齐**：5 天表中，美股四五行填前值——美股周收益仍是 3 天的真实累计，但**日频波动被稀释**（两天假 0%）。

设该周 A 股涨 1.2%（5 天）、美股涨 0.8%（3 天，其中前 3 天 +0.8%，后两天无数据）：交集口径下两者收益 1.2%/0.8% 不变；主市场口径下美股日波动从真实的 0.9%/天 被稀释到 $\\sqrt{3/5} \\times 0.9\\% \\approx 0.70\\%$/天——**相关性与波动矩阵全部被压低**，这是跨市场优化出现"虚假低风险组合"的经典来源。

## 代码实践

\\\`\\\`\\\`python
import numpy as np
import pandas as pd

cn = pd.Series([0.4, 0.5, 0.3, -0.2, 0.2], index=pd.date_range("2024-11-25", periods=5), name="CN")
us = pd.Series([0.5, 0.2, 0.1], index=pd.date_range("2024-11-25", periods=3), name="US")  # 感恩节休市

df = pd.concat([cn, us], axis=1)
print("主市场对齐(前值填充):\\\\n", df.ffill().round(3))
print("\\\\n交集对齐:\\\\n", df.dropna().round(3))
print("\\\\n波动对比: 填充后US日波动",
      round(df.ffill()["US"].std(), 4), "vs 真实", round(us.std(), 4))
\\\`\\\`\\\`

预期输出（实测）：前值填充把美股日波动从 0.208 压到 0.173——**约 20% 的波动被'休市'抹掉**；交集对齐保留真实值但只剩 3 行。**常见错误**：直接 \`dropna\`（交集）用于波动计算却与全样本均值混算；停牌股用 ffill 后忘了在选股时剔除"无真实成交"的日期；周频重采样用 mean 而非 sum（收益要累加）。

## 常见误区

1. **"对齐就是 dropna"**——三种策略的偏差方向不同，按策略频率选择并写明；
2. **停牌 ffill 无代价**——复牌跳空的信息被隐藏，低估尾部风险；
3. **日历对齐一次做完**——节假日表每年更新（新增假日/调休变化），管道要挂日历数据源；
4. **忽视港股半日市/窝轮时间**——分钟级数据跨市场对齐的隐藏坑。

## 知识关联

- **向前**：Pandas 重采样是本节的工具箱；
- **向后**：本课 c3-l3 四大偏差的"对齐偏差"分支；停牌处理与《策略回测》的流动性假设联动；
- **平行**：《股票市场》的交易机制解释了停牌与涨跌停的制度来源。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 对齐三策 | 交集（损失样本）/ 主市场+前值（压低波动）/ UTC（高频） |
| 停牌三处理 | 剔除（幸存者反向偏差）/ 前值（低估波动）/ 惩罚（保守） |
| 实测 | 前值填充把美股日波动压低约 20% |
| 铁律 | 策略频率决定对齐口径，并全文写明 |

## 参考资料

> **来源类型：官方文档**
> - 沪深交易所、港交所、NYSE/Nasdaq 官方交易日历（节假日权威来源）。
>
> **来源类型：参考资料**
> - pandas 文档 \`resample\` / \`reindex\` / \`ffill\`——重采样与对齐的工程实现。
>
> **来源类型：原创**
> - 联席周会比喻与中美周频手算为本课程原创。
`,
        tips: [
          {
            kind: 'note',
            text: '在回测跨市场对冲策略（如 A+H 股折溢价套利）时，遇到单边休市日，只能对非休市边进行风控监控，不得假定休市边能按昨日收盘价实时平仓。',
          },
        ],
      },
      {
        id: 'quant-data-c3-l2',
        title: '点时间（Point-in-Time, PIT）数据库架构',
        content: `
## 学习目标

学完本节，你应该能够：
1. 定义点时间数据（Point-in-Time, PIT）：每条记录带"数据值 + 数据所属期 + 可用时间"三要素；
2. 用财报披露滞后（年报次年 4 月才出）复现一次"用未来财报"的回测事故并修复；
3. 说出 PIT 数据库的三层架构（事件流 / 版本表 / 快照视图）与自建替代方案。

## 前置知识

- 前视偏差（《策略回测》c1-l1）；
- 财报披露规则（《财务报表分析》）。

## 问题背景：最贵的一句话——"这数据我当年就有吗"

回测 2019 年 6 月用"2019 年中报的 ROE"选股，年化超额 15%。但**中报 8 月底才披露**——6 月的你根本拿不到。事后看完美的基本面因子，实盘一上就消失——因为回测用了"事后修正值 + 未来时间戳"。PIT（Point-in-Time）数据库是基本面量化的入场券：**每条数据都记录"什么时候开始可用"**。

## 直觉理解：报纸的出版日期

今天的数据库存的是"最新的历史"（报纸的合订修订版），而当年的交易者读的是"当天的报纸"。PIT 数据库相当于**给每份报纸都保留初版**：你回测到 2019 年 6 月，系统只让你看到 6 月已出版的报纸——包括当时的数据、当时的错误（后来才修正），一个字都不能提前。

## 核心概念：三要素与三层架构

**PIT 记录三要素**：

| 字段 | 含义 | 例 |
| --- | --- | --- |
| 数据值 | 内容（含当时的错误！） | ROE = 12.3% |
| 所属期 | 描述哪个时段 | 2019Q2 |
| 可用时间（knowledge date） | **何时进入公开领域** | 2019-08-28 披露 |

**三层架构**：

1. **事件流层**：原始披露事件（公告日 + 初版数值）——不可变的"报纸初版"；
2. **版本表层**：同一指标的多次修订按时间链存储（初报 → 更正 → 审计调整）；
3. **快照视图层**：\`as_of(date)\` 查询——返回"该日期时点的最新已知版本"（回测引擎唯一入口）。

## 完整案例：复现一次未来财报事故

\\\`\\\`\\\`python
import pandas as pd

# 某股 2019Q2 ROE：初报 2019-08-28 披露 11.2%，2020-04 更正为 14.1%
records = pd.DataFrame({
    "ticker": ["600000"] * 2,
    "period": ["2019Q2"] * 2,
    "roe": [11.2, 14.1],
    "available_from": ["2019-08-28", "2020-04-30"],
})

def pit_snapshot(records, as_of):
    # 每只股票每个所属期：取可用时间 <= as_of 的最新版本
    vis = records[records.available_from <= as_of]
    return vis.sort_values("available_from").groupby(["ticker", "period"]).last()

print("回测日 2019-06-15（中报未披露）:")
print(pit_snapshot(records, "2019-06-15") if len(records[records.available_from <= "2019-06-15"]) else "  -> 无数据，正确！")
print("\\\\n回测日 2019-09-15（初报已出）:")
print(pit_snapshot(records, "2019-09-15"))
print("\\\\n回测日 2020-06-01（更正后）:")
print(pit_snapshot(records, "2020-06-01"))
\\\`\\\`\\\`

预期输出：6 月查无数据（正确拦截）；9 月返回 11.2%（初报，而非更正后的 14.1%）；次年 6 月才返回 14.1%。**若回测框架直接查"最终版"数据库，6 月就能拿到 14.1%——超额收益里一大块正是这 3 个月的未来信息**。**常见错误**：只用 \`available_from <= as_of\` 却取"最终版本"（时间对了版本错了）；披露日用报告期末（Q2 结束日）而非公告日；忽略盘中披露 vs 收盘后披露的时点差。

## 自建替代方案（无商业 PIT 库时）

1. **每日落库快照**：每天收盘后把"今天能拿到的全量指标"存一列——存储贵但绝对忠实；
2. **事件 + 公告日表**：从公告接口抓（公告日期、指标、数值），按上例重建——便宜但要补历史；
3. **混合**：核心因子（财报/分析师预期）自建事件表，其余用快照。

## 常见误区

1. **"数据库有时间戳就是 PIT"**——必须是"可用时间"（披露日），不是"录入时间"（可能晚）或"报告期"（必然早）；
2. **修正值无害论**——更正公告本身是可交易信息（业绩上修→超额收益），PIT 保留的是"当时的认知轨迹"；
3. **分析师数据不做 PIT**——一致预期在公告日前后剧变，泄漏更严重；
4. **指数成分不做 PIT**——今天的中证 500 名单回测五年前 = 幸存者偏差（c3-l3）。

## 知识关联

- **向前**：《策略回测》c1-l1 的 shift 纪律管"价格时序"，本节管"基本面时序"——两条防线合璧才无前视；
- **向后**：c3-l3 四大偏差的治理；《机器学习与量化》的 Purged CV 以 PIT 为前提；
- **平行**：《财务报表分析》的披露规则是 \`available_from\` 的制度依据。

## 本节总结

| 结论 | 内容 |
| --- | --- |
| 三要素 | 值 + 所属期 + **可用时间** |
| 查询 | \`as_of(date)\`：该时点"已知的最新版本" |
| 架构 | 事件流（初版不可变）/ 版本链 / 快照视图 |
| 实操 | 无商业库时用每日快照或公告事件表自建 |

## 参考资料

> **来源类型：学术来源**
> - López de Prado, M., *Advances in Financial Machine Learning*（Wiley, 2018）——PIT 数据与泄漏治理的系统论述。
>
> **来源类型：参考资料**
> - LSEG/Refinitiv、Compustat Point-in-Time 等商业 PIT 数据库文档（架构参考）。
>
> **来源类型：原创**
> - 报纸初版比喻与事故复现代码为本课程原创。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '如果不使用专业 PIT 基本面数据库，回测包含财务因子的多因子策略时，超额收益往往会被虚假高估 5% 到 15% 以上。',
          },
        ],
      },
      {
        id: 'quant-data-c3-l3',
        title: '四大致命数据偏差与清洗治理',
        content: `
## 学习目标

学完本节，你应该能够：
1. 一句话说清四大偏差（前视、幸存者、选择、数据窥探）各自的"作弊方式"；
2. 用数字复现幸存者偏差的量级（含退市股 vs 只用现存股的收益差）；
3. 建立数据治理清单（入库校验、复权可重建、PIT、全历史成分、尝试记账）。

## 前置知识

- 前视偏差与 PIT（本课 c3-l2、《策略回测》c1-l1）；
- 数据窥探（同前节 c3-l2 数据窥探）；
- 复权（本课 c2）。

## 问题背景：把四条毒蛇关进一个清单

量化回测的收益来自两部分：真实信号 + 各类偏差的"作弊红利"。四大偏差各有分工：**前视**偷看未来、**幸存者**只留赢家、**选择**挑顺眼的样本、**窥探**反复试错挑运气。它们叠加后的回测可以漂亮得毫无破绽——治理的唯一办法是制度化清单，逐条对照。

## 核心概念：四大偏差对照表

| 偏差 | 作弊方式 | 典型症状 | 治理 |
| --- | --- | --- | --- |
| 前视 | 用了当时不存在/未披露的信息 | 基本面因子超额奇高 | PIT 三要素 + shift 纪律 |
| 幸存者 | 股票池只含"活到今天"的标的 | 长期收益虚高、回撤偏小 | 全历史成分（含退市/ST） |
| 选择 | 挑时段/挑市场/挑指标讲好故事 | 换个样本就失效 | 预注册 + 全样本报告 |
| 数据窥探 | 大量尝试后只报最好的 | 显著性虚高 | 尝试记账 + 多重检验校正 |

## 完整案例：幸存者偏差的量级复现

\\\`\\\`\\\`python
import numpy as np
rng = np.random.default_rng(42)

n_stocks, n_years = 500, 20
# 每股年收益 N(6%, 25%)；每年约 2% 的股票"退市"且退市年收益 -60%
rets = rng.normal(0.06, 0.25, (n_years, n_stocks))
delist = rng.random((n_years, n_stocks)) < 0.02
rets[delist] -= 0.60

# 视角1：全历史（含退市股）——真实世界
full = rets.mean(axis=1)
# 视角2：只用"2026 年还活着"的股票回看 20 年——数据库常见形态
alive = ~delist.any(axis=0)
survivor = rets[:, alive].mean(axis=1)

print(f"含退市: 年化 {np.expm1(full.mean()):.2%}, 最差年 {full.min():.1%}")
print(f"幸存者: 年化 {np.expm1(survivor.mean()):.2%}, 最差年 {survivor.min():.1%}")
print(f"活跃股票数: {alive.sum()}/{n_stocks}")
\\\`\\\`\\\`

预期输出（seed=42 实测）：含退市组合年化约 4.6%（最差年 +0.9%）、幸存者组合约 6.1%（最差年 +3.0%），活跃股票仅 328/500——**每年约 1.5 个百分点的"幽灵收益"**，20 年复利差距超过 30%；且最差年份被明显美化。现实中 A 股每年数十只退市 + 大量 ST 股，只买"今天的沪深 300 成分"回测 2015 年（成分 2019 年才调整进来）是同款错误。**常见错误**：以为"指数成分历史"免费可用（要专门购买/自建）；退市股数据缺价格就用 0 或 ffill（直接低估/扭曲）；把 ST 剔除当"数据清洗"（它是选择偏差）。

## 治理清单（入库到回测五关）

1. **入库关**：原始价 + 事件表（复权可重建）；日历对齐口径写明；
2. **PIT 关**：基本面/预期/成分全部带 \`available_from\`；回测只走 \`as_of\` 视图；
3. **股票池关**：全历史成分（含退市、ST、更名）；入选规则与当时一致；
4. **统计关**：尝试总账（每次参数/样本/日期变更计数）；多重检验校正（Bonferroni/FDR）；
5. **复核关**：换窗口、换市场、加成本三重敏感性——收益大幅衰减即预警。

## 常见误区

1. **"偏差嘛，回测时小心就行"**——偏差在**数据入库那一刻**就已埋下，回测层修不了；
2. **四大偏差当独立事件**——它们常联手（幸存者池 + 窥探调参 = 双重虚高）；
3. **以为退市股不重要**——小市值/反转类策略对退市股极度敏感（它们恰在输家组合里）；
4. **清单一次通过终身有效**——数据源变更、市场制度变化都要重跑清单。

## 知识关联

- **向前**：本课 c2 复权（前视的价格面）、c3-l2 PIT（前视的基本面面）在此汇总；
- **向后**：《策略回测》c3 的 DSR 把"窥探记账"升级为统计检验；《机器学习与量化》的泄漏总账是同一清单的 ML 版；
- **平行**：《金融数学》c2-l1 的多重检验理论支撑第四条治理。

## 本节总结

| 偏差 | 一句话 |
| --- | --- |
| 前视 | 用了当时拿不到的信息 |
| 幸存者 | 只统计活下来的赢家（实测每年 1–2% 幽灵收益） |
| 选择 | 挑了顺眼的样本与时段 |
| 窥探 | 试了 100 次只报最好那次 |

治理心法：**偏差在入库时埋下、在清单处拦截、在复核处现形。**

## 参考资料

> **来源类型：学术来源**
> - Brown, S. J., Goetzmann, W. N., & Ross, S. A. (1995). "Survival." *Journal of Finance*, 50(3), 853–873——幸存者偏差对业绩评估影响的经典论文。
> - Harvey, C. R., Liu, Y., & Zhu, H. (2016). *RFS*, 29(1)（已核验）——数据窥探与多重检验。
>
> **来源类型：原创**
> - 退市模拟复现与五关治理清单为本课程原创。
`,
        tips: [
          {
            kind: 'pitfall',
            text: '排查未来函数的最有效方法：在回测引擎中加入时钟断言（Clock Assertion），任何数据访问若其有效时间戳大于当前模拟时钟（data_time > current_time），立即抛出 Fatal Error 阻断回测。',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'quant-data-c3-e1',
        relatedLessonId: 'quant-data-c3-l3',
        type: 'single',
        difficulty: 1,
        question: '量化研究员如果用「今日最新的沪深300成分股名单」直接回测过去 10 年的多因子选股策略，将直接引入下列哪种致命数据偏差？',
        options: [
          { value: 'A', text: '幸存者偏差（Survivorship Bias）' },
          { value: 'B', text: '异方差性（Heteroskedasticity）' },
          { value: 'C', text: '序列自相关（Autocorrelation）' },
          { value: 'D', text: '过拟合多重共线性' },
        ],
        answer: 'A',
        explanation: '用当前成分股回溯历史，会遗漏过去曾被纳入但后来因经营恶化跌出指数或退市的股票，构成了典型的幸存者偏差。',
        tags: ['幸存者偏差', '数据陷阱'],
      },
      {
        id: 'quant-data-c3-e2',
        relatedLessonId: 'quant-data-c3-l3',
        type: 'single',
        difficulty: 1,
        question: '在量化策略回测中，如果在 9:30 开盘选股时直接使用了当天 15:00 收盘价作为因子输入，这种错误被称为：',
        options: [
          { value: 'A', text: '前视偏差 / 未来函数（Lookahead Bias）' },
          { value: 'B', text: '幸存者偏差（Survivorship Bias）' },
          { value: 'C', text: '样本选择偏差（Selection Bias）' },
          { value: 'D', text: '容量限制偏差（Capacity Bias）' },
        ],
        answer: 'A',
        explanation: '在决策时刻提前使用了尚未发生的未来数据，属于典型的前视偏差（未来函数）。',
        tags: ['前视偏差', '回测陷阱'],
      },
      {
        id: 'quant-data-c3-e3',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'multiple',
        difficulty: 2,
        question: '点时间（Point-in-Time, PIT）基本面数据库为了杜绝历史时空穿越，通常需要记录哪些关键时间字段？',
        options: [
          { value: 'A', text: '财报所属报告期（Fiscal Period End Date，如 2023-12-31）' },
          { value: 'B', text: '财报初次对外公告披露日（First Announcement Date）' },
          { value: 'C', text: '后续会计差错更正生效时间戳（Restatement Effective Date）' },
          { value: 'D', text: '回测程序员当天的本地系统时间' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: 'PIT 数据库必须严格区分报告期、初次公告披露时间以及更正生效时间，回测程序员的本地电脑时间与历史金融事件毫无关联。',
        tags: ['PIT数据库', '数据工程'],
      },
      {
        id: 'quant-data-c3-e4',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'judge',
        difficulty: 2,
        question: '在机器学习量化特征工程中，如果先对全量样本（包含回测期间）整体调用 StandardScaler.fit() 计算均值和方差，再切分训练集和测试集，就已经向历史泄露了未来的全局统计分布信息。',
        answer: true,
        explanation: '正确。全局归一化使用了测试集的未来极值和方差，构成了隐蔽的数据泄露，必须仅在训练集拟合（fit），测试集仅做转换（transform）。',
        tags: ['数据泄露', '特征工程'],
      },
      {
        id: 'quant-data-c3-e5',
        relatedLessonId: 'quant-data-c3-l1',
        type: 'fill',
        difficulty: 2,
        question: '在时间序列回测中，对缺失行情使用向后填充（bfill，即使用未来价格填充过去）会直接导致 ___ 偏差；而使用向前填充（ffill）在遇到停牌股票时，必须同时将该标的设为不可 ___ 状态。',
        blanks: [['前视', '未来函数', '前瞻'], ['交易', '买卖']],
        explanation: 'bfill 向后填充导致未来函数/前视偏差；ffill 遇到停牌股票时必须设为不可交易（不可买卖），防止发生虚假成交。',
        tags: ['数据清洗', '交易日历'],
      },
      {
        id: 'quant-data-c3-e6',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'code',
        difficulty: 2,
        question: '编写函数 check_lookahead_leak(decision_date, data_available_date)，判断某个决策是否发生未来数据泄露。若数据可获得的日期（data_available_date）晚于决策日期（decision_date），返回 True（代表发生泄露），否则返回 False。日期格式为 "YYYY-MM-DD" 字符串。',
        starterCode: `def check_lookahead_leak(decision_date, data_available_date):
    pass
`,
        expectedOutput: '布尔值',
        tests: `assert check_lookahead_leak("2024-01-01", "2024-04-20") == True
assert check_lookahead_leak("2024-05-01", "2024-04-20") == False
assert check_lookahead_leak("2024-04-20", "2024-04-20") == False`,
        answer: `def check_lookahead_leak(decision_date, data_available_date):
    return data_available_date > decision_date

check_lookahead_leak("2024-01-01", "2024-04-20")`,
        explanation: '当数据对外公布生效的日期晚于做出调仓决策的日期时，说明在做决策时数据尚未存在，发生了前瞻数据泄露。',
        tags: ['未来函数检测', '代码实现'],
      },
      {
        id: 'quant-data-c3-e7',
        relatedLessonId: 'quant-data-c3-l1',
        type: 'code',
        difficulty: 3,
        question: '编写函数 align_trading_calendar(full_calendar, raw_data_dict)，接收全量标准交易日列表（如 [1, 2, 3, 4]）及字典形式的个股交易记录 {day: price}（如 {1: 10.0, 3: 11.0}）。对缺失的交易日进行前向填充（ffill）。若第一天即缺失，则置为 None。返回对齐后所有交易日的价格列表。',
        starterCode: `def align_trading_calendar(full_calendar, raw_data_dict):
    pass
`,
        expectedOutput: '对齐填充后的价格列表',
        tests: `assert align_trading_calendar([1, 2, 3, 4], {1: 10.0, 3: 11.0}) == [10.0, 10.0, 11.0, 11.0]
assert align_trading_calendar([1, 2, 3], {2: 5.0}) == [None, 5.0, 5.0]`,
        answer: `def align_trading_calendar(full_calendar, raw_data_dict):
    result = []
    last_val = None
    for day in full_calendar:
        if day in raw_data_dict:
            last_val = raw_data_dict[day]
        result.append(last_val)
    return result

align_trading_calendar([1, 2, 3, 4], {1: 10.0, 3: 11.0})`,
        explanation: '遍历统一标准日历，若当日无成交记录则沿用上一有效日价格（前向填充），保证时序长度对齐。',
        tags: ['日历对齐', '前向填充'],
      },
      {
        id: 'quant-data-c3-e8',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'multiple',
        difficulty: 3,
        question: '下列关于构建干净无偏量化回测数据库的工程实践，正确的有：',
        options: [
          { value: 'A', text: '历史股票池应包含已退市摘牌的股票代码及它们退市前的历史行情' },
          { value: 'B', text: '对于指数成分股选股策略，应查询历史各调仓日当时生效的静态指数成分股清单' },
          { value: 'C', text: '财报数据入库时间戳必须打标为公告披露日，而非会计期末日' },
          { value: 'D', text: '为了消除噪声，可以把未来 5 年内发生过连续亏损的股票从历史回测中预先剔除' },
        ],
        answer: ['A', 'B', 'C'],
        explanation: '选项 D 预先剔除未来会亏损的股票是赤裸裸的幸存者偏差和未来函数行为。ABC 均为标准量化数据工程规范。',
        tags: ['数据规范', '避坑指南'],
      },
      {
        id: 'quant-data-c3-e9',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'judge',
        difficulty: 2,
        question: '为了节约云数据库存储空间，在做 2015-2023 年的历史回测时，可以直接将乐视网、康得新等已退市股票从历史行情表中物理删除，这不会影响回测的科学性。',
        answer: false,
        explanation: '错误。物理删除退市股票将彻底引入幸存者偏差，使得策略无法经历历史上真实的退市爆雷风险，虚假美化策略夏普比率。',
        tags: ['退市股', '幸存者偏差'],
      },
      {
        id: 'quant-data-c3-e10',
        relatedLessonId: 'quant-data-c3-l2',
        type: 'open',
        difficulty: 4,
        question: '【深度论述与方案设计】\n在量化财务多因子选股研究中，为什么必须严格区分「财报报告期（Report Period）」与「财报实际披露公告日（Announcement Date）」？请设计一套工业级 PIT（Point-in-Time）因子流水线，彻底杜绝财报更正与迟滞披露引起的前瞻偏差。',
        referenceAnswer: `1. 核心原因与灾难后果：
(1) 披露时滞：上市公司年度财报期末为 12 月 31 日，但依法审计与编制耗时 1~4 个月，实际披露多集中在次年 3~4 月底。若策略在 1 月 1 日即使用该年报净利润选股，相当于提前预知未来数月后的财务状况，产生致命前视偏差（未来函数），导致实盘大幅亏损；
(2) 会计差错重述：公司可能在 2 年后公告更正历史财务数据。如果直接读取更正后的现存表，会向更早的历史注入未来更正信息。

2. 工业级 PIT 因子流水线设计：
(1) 数据库双时戳架构：每条财务因子记录包含三个核心时间字段：\`report_date\`（如 2023-12-31）、\`ann_date\`（披露日如 2024-04-25 08:00）、\`end_date\`（被新更正替代失效的时间，初始为 9999-12-31）；
(2) 时钟对齐与可见性过滤：在模拟历史时间戳 $T$ 执行选股时，SQL 过滤条件严格限制为：\`ann_date <= T AND T < end_date\`，仅允许访问在 $T$ 时刻已公开且当时有效的最新版本财报；
(3) 交易日对齐与生效缓冲：若财报于交易日收盘后或午间披露，因子生效日顺延至次一交易日开盘（T+1），防止在收盘前偷跑未公开信息。`,
        rubric: [
          { point: '清晰阐明财报披露滞后性与会计更正导致的时空穿越机理', score: 50 },
          { point: '提出双时间戳架构、有效性区间过滤条件及生效缓冲规则', score: 50 },
        ],
        keywords: ['报告期', '披露日', '前瞻偏差', '双时间戳', 'Point-in-Time', '生效缓冲'],
        explanation: '深入剖析基本面量化投资中最容易致命的未来函数问题，并给出工业级 PIT 数据流水线标准解决方案。',
        tags: ['PIT数据库', '前瞻偏差', '因子流水线'],
      },
    ],
  },
];
