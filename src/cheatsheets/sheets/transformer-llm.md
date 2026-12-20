# Transformer 与 LLM 训练/推理速查

> 一张卡覆盖缩放点积注意力与 $O(n^2 d)$ 复杂度、MHA / MQA / GQA 参数量与 KV Cache 显存公式、正弦编码与 RoPE、LayerNorm / RMSNorm / GELU / SwiGLU、交叉熵与困惑度、Scaling Laws、SFT / RLHF-PPO / DPO / GRPO 目标式、解码策略、量化与 PagedAttention / vLLM，以及参数量与 FLOPs 估算表。

## 缩放点积注意力

给定查询 $Q \in \mathbb{R}^{n \times d_k}$、键 $K \in \mathbb{R}^{m \times d_k}$、值 $V \in \mathbb{R}^{m \times d_v}$（自注意力时 $n = m$）：

$$\mathrm{Attention}(Q, K, V) = \mathrm{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}} + M\right) V$$

- **为什么要除以 $\sqrt{d_k}$**：若 $q, k$ 各分量独立、均值 0、方差 1，则内积 $q \cdot k = \sum_{i=1}^{d_k} q_i k_i$ 的方差为 $d_k$、标准差为 $\sqrt{d_k}$。不缩放时 $d_k = 64$ 会让 logits 量级达到 $\pm 8$ 甚至更大，softmax 进入饱和区、梯度几乎为 0；除以 $\sqrt{d_k}$ 把方差拉回 1。注意除的是**每个头的维度 $d_k = d / h$**，不是模型维度 $d$。
- **因果掩码（causal mask）**：解码器只允许位置 $i$ 看到 $j \le i$，把 $j > i$ 的位置在 softmax 前往 logits 上加 $-\infty$（实现里常写 `masked_fill(mask, float('-inf'))`；fp16 下全屏蔽行可能出 NaN，可用 `-1e9` 或 `torch.finfo(dtype).min`）。padding 掩码则屏蔽无效的 key 位置，形状通常是 `(batch, 1, 1, n)` 与 `(batch, 1, n, n)` 广播组合。
- **复杂度**：$QK^\top$ 是 $n \times d_k$ 与 $d_k \times n$ 的 GEMM，$2n^2 d_k$；乘 $V$ 是 $2n^2 d_v$；softmax 与掩码是 $O(n^2)$。因此**时间 $O(n^2 d)$、单头注意力分数矩阵的显存 $O(n^2)$**，这是长上下文昂贵与 FlashAttention / 稀疏注意力出现的根本原因。

```python
import math
import torch
import torch.nn.functional as F

def scaled_dot_product_attention(q, k, v, causal: bool = True):
    d_k = q.size(-1)
    scores = q @ k.transpose(-2, -1) / math.sqrt(d_k)       # (..., n, n)
    if causal:
        n = q.size(-2)
        mask = torch.triu(torch.ones(n, n, dtype=torch.bool), diagonal=1)
        scores = scores.masked_fill(mask, float('-inf'))
    attn = F.softmax(scores, dim=-1)
    return attn @ v, attn

torch.manual_seed(0)
q = torch.randn(2, 4, 8, 16)   # (batch, heads, seq, d_k)
k, v = torch.randn_like(q), torch.randn_like(q)
out, attn = scaled_dot_product_attention(q, k, v)
ref = F.scaled_dot_product_attention(q, k, v, is_causal=True)   # PyTorch 内置融合实现
print(out.shape, attn.shape, torch.allclose(out, ref, atol=1e-6))
```

## MHA / MQA / GQA 与 KV Cache 显存公式

**多头注意力（MHA）**：把 $d$ 维拆成 $h$ 个头，每头 $d_h = d / h$，各头独立做注意力后拼接再过输出投影。投影矩阵有四个：$W_Q, W_K, W_V, W_O$，在不含偏置的标准实现中各约 $d \times d$ 个参数：

$$\text{Params}_{\text{MHA}} = 4 d^2, \qquad \text{Params}_{\text{per head}} = 4 d\, d_h \text{（四矩阵合计）}$$

**MQA / GQA** 通过让多个查询头**共享**键值头来压缩 KV Cache：MQA 所有头共享 1 组 K/V（$n_{kv} = 1$），GQA 把 $h$ 个查询头分成 $g$ 组、每组共享一组 K/V（$n_{kv} = g$，如 Llama 2 70B：64 个查询头、8 个 KV 头）。参数量变为 $W_Q, W_O$ 仍为 $d \times d$，而 $W_K, W_V$ 各自只有 $d \times (n_{kv} d_h)$：

$$\text{Params}_{\text{attn}} = \underbrace{2d^2}_{W_Q,\, W_O} + \underbrace{2\, d \cdot n_{kv} d_h}_{W_K,\, W_V} = d^2\left(2 + \frac{2 n_{kv}}{h}\right)$$

**KV Cache 显存**：自回归解码每生成一个 token 都要用到此前所有 token 的 K、V，因此每层缓存长度为上下文窗口 $s$ 的 K 与 V。每 token 每层的 KV 元素数为 $2 \times n_{kv} \times d_h$，全部层的显存为：

$$\text{KVCache} = 2 \cdot L \cdot n_{kv} \cdot d_h \cdot s \cdot b \cdot \text{bytes}$$

其中 $L$ 为层数、$s$ 为序列长度（含已生成部分）、$b$ 为并发 batch 大小、$\text{bytes}$ 为每个元素的字节数（fp16 / bf16 为 2，fp8 / int8 为 1）。

以 Llama-2 7B（$L = 32$，$d = 4096$，$h = 32$，$d_h = 128$，MHA 即 $n_{kv} = 32$，fp16）为例：每 token 每层 $2 \times 32 \times 128 \times 2 = 16384$ 字节 = 16 KB，32 层合计 512 KB/token；$s = 4096$ 的单条序列需要约 2 GB，batch 8 就约 16 GB，远超 7B 权重本身（14 GB）。若改为 GQA 的 $n_{kv} = 8$，KV Cache 立刻降到 1/4。这就是 MQA / GQA 在现代 LLM 中几乎成为默认配置的原因。

## 位置编码：正弦编码与 RoPE

**正弦位置编码（原版 Transformer）** 把位置信息直接加在输入嵌入上：

$$PE_{(pos,\, 2i)} = \sin\!\left(\frac{pos}{10000^{2i/d}}\right), \qquad PE_{(pos,\, 2i+1)} = \cos\!\left(\frac{pos}{10000^{2i/d}}\right)$$

低维对应高频、高维对应低频，使相对位移 $k$ 可以表示为线性变换，便于外推到没见过的长度（但效果有限）。

**RoPE（旋转位置编码）** 不再「加」而是「乘」：把 $d$ 维向量按两两一组 $(x_{2i}, x_{2i+1})$ 视为二维平面上的复数 / 向量，按位置 $m$ 与频率 $\theta_i = 10000^{-2i/d}$ 旋转角度 $m\theta_i$：

$$R(m\theta_i) = \begin{pmatrix} \cos m\theta_i & -\sin m\theta_i \\ \sin m\theta_i & \cos m\theta_i \end{pmatrix}, \qquad q'_m = R(m\theta)\, q_m, \quad k'_n = R(n\theta)\, k_n$$

内积满足相对位置性质：$\langle R(m\theta) q_m,\ R(n\theta) k_n \rangle = \langle R((m - n)\theta) q_m,\ k_n \rangle$，即注意力打分只依赖相对位移 $m - n$。实现要点：**只对 Q 和 K 应用旋转，V 不旋转**；`cos` / `sin` 表按训练最大长度预计算并缓存；HF Llama 使用「前后两半配对」的 `rotate_half` 约定（$x_1, \dots, x_{d/2}$ 与后半段配对），而 GPT-NeoX 等使用相邻两维配对，**两种约定必须与预训练权重一致**，不能混用。扩展上下文时常见做法：把基频 `rope_theta` 从 10000 调大到 500000（Llama 3）、位置插值（PI / NTK-aware scaling）、YaRN；`ALiBi` 则是另一条路线，直接在注意力 logits 上按距离加线性偏置。

```python
import torch

def build_rope_cache(seq_len: int, d: int, base: float = 10000.0, dtype=torch.float32):
    inv_freq = 1.0 / (base ** (torch.arange(0, d, 2, dtype=torch.float32) / d))   # (d/2,)
    pos = torch.arange(seq_len, dtype=torch.float32)
    freqs = torch.outer(pos, inv_freq)                    # (seq_len, d/2)
    return freqs.cos().to(dtype), freqs.sin().to(dtype)

def apply_rope(x: torch.Tensor, cos: torch.Tensor, sin: torch.Tensor) -> torch.Tensor:
    # x: (batch, heads, seq, d)，rotate_half 约定：前后两半配对
    half = x.size(-1) // 2
    rot = torch.cat([-x[..., half:], x[..., :half]], dim=-1)
    c, s = cos[None, None, : x.size(-2), :], sin[None, None, : x.size(-2), :]
    cos_full, sin_full = torch.cat([c, c], dim=-1), torch.cat([s, s], dim=-1)
    return x * cos_full + rot * sin_full

cos, sin = build_rope_cache(16, 32)
q = torch.randn(1, 4, 16, 32)
k = torch.randn(1, 4, 16, 32)
q_rot, k_rot = apply_rope(q, cos, sin), apply_rope(k, cos, sin)
score = (q_rot[:, :, 5] * k_rot[:, :, 2]).sum(-1)          # 位置 5 对位置 2 的打分
print('RoPE 后仍是实数打分:', torch.isfinite(score).all().item())
```

## LayerNorm / RMSNorm、GELU / SwiGLU

**LayerNorm** 对每个 token 的特征维做标准化再仿射变换（与 batch 无关，天然适合变长序列）：

$$\mathrm{LN}(x) = \gamma \odot \frac{x - \mu}{\sqrt{\sigma^2 + \epsilon}} + \beta, \qquad \mu = \frac{1}{d}\sum_{j=1}^{d} x_j, \quad \sigma^2 = \frac{1}{d}\sum_{j=1}^{d}(x_j - \mu)^2$$

**RMSNorm** 去掉减均值，只除以均方根，少一次归约、少两个偏置，效果与 LayerNorm 相当且更快（Llama、T5 等采用）：

$$\mathrm{RMSNorm}(x) = \frac{x}{\sqrt{\frac{1}{d}\sum_{j=1}^{d} x_j^2 + \epsilon}} \odot \gamma$$

放置位置分 **Post-Norm**（原版：子层输出加残差后再归一化，深层难训需 warmup）与 **Pre-Norm**（$x + \mathrm{SubLayer}(\mathrm{Norm}(x))$，梯度直通残差路径，训练更稳，现代 LLM 标准），部分模型在最后一层前再加一次 final norm。

**激活函数**：ReLU 简单但负半轴死亡；GELU 平滑可导：$\mathrm{GELU}(x) = x\,\Phi(x)$，常用 tanh 近似 $0.5x(1 + \tanh(\sqrt{2/\pi}(x + 0.044715x^3)))$；SiLU / Swish 为 $x\,\sigma(x)$。**SwiGLU** 是带门控的前馈结构：对输入做两路线性投影，一路过 Swish 作为门，与另一路逐元素相乘后再降维：

$$\mathrm{SwiGLU}(x) = \Big(\mathrm{Swish}(xW_g) \odot (x W_u)\Big) W_d$$

$W_g, W_u \in \mathbb{R}^{d \times d_{ff}}$，$W_d \in \mathbb{R}^{d_{ff} \times d}$，共 $3 d\, d_{ff}$ 参数。为了与标准两层 FFN（$4d^2 + 4d^2 = 8d^2$）参数相当，取 $d_{ff} \approx \frac{8}{3} d$（常按 256 的倍数取整）。标准 FFN 的中间宽度是 $4d$。

## 预训练：交叉熵、困惑度与 Scaling Laws

**语言模型目标**：自回归分解 $p(x_{1:T}) = \prod_{t=1}^{T} p(x_t \mid x_{<t})$，最小化逐 token 交叉熵（实现中把 logits 右移一位、labels 左移一位，padding 位置用 `ignore_index=-100` 屏蔽）：

$$L = -\frac{1}{T}\sum_{t=1}^{T} \log p_\theta(x_t \mid x_{<t}), \qquad \mathrm{PPL} = \exp(L)$$

困惑度可理解为「模型每一步平均在多少个等概率候选里犹豫」：$L = 2.303$（即 $\ln 10$）对应 $\mathrm{PPL} = 10$，$L = 5.0$ 对应约 148。BPB（bits per byte）是另一种与词表大小无关的指标。**z-loss**（对 $\log \sum e^{z}$ 的平方加惩罚）与 fp32 计算 softmax / 归一化是防止大规模训练 logit 漂移发散的常规做法。

**训练配置**：AdamW，$\beta_1 = 0.9$、$\beta_2 = 0.95$、$\epsilon = 10^{-8}$、weight decay $0.1$；全局梯度范数裁剪 1.0；学习率先**线性 warmup**（总步数的 0.1%–2%）再**余弦衰减**到峰值学习率的 10% 或 0；典型峰值学习率：小模型 $6 \times 10^{-4}$、1B 级 $3 \times 10^{-4}$、大模型 $1.2 \times 10^{-4} \sim 1.5 \times 10^{-4}$；全局 batch 按 token 计从 0.5M 逐步增加到 2M–4M。

**Scaling Laws**：损失随参数量 $N$、数据量 $D$、算力 $C$ 呈幂律下降。Chinchilla（Hoffmann et al., 2022）在给定训练算力预算 $C \approx 6ND$ 下联合优化 $N$ 与 $D$，得到 $N_{opt} \propto C^{0.5}$、$D_{opt} \propto C^{0.5}$，即**计算最优时训练 token 数约为参数量的 20 倍**：

$$N_{opt} \propto C^{0.5}, \qquad D_{opt} \propto C^{0.5}, \qquad \frac{D_{opt}}{N_{opt}} \approx 20$$

这是「训练」算力最优；实际部署还要考虑推理成本，小模型多训 token（overtraining，如 Llama 3 用 15T token 训 8B 模型，约 1800 token/参数）在推理时更划算。

## 后训练：SFT / RLHF-PPO / DPO / GRPO

- **SFT（监督微调）**：在「指令 → 回答」数据上继续做下一 token 交叉熵，**只在回答 token 上计算损失**（prompt 部分 label 置为 `-100`）；常配 packing（多条短样本拼进同一条序列）与 chat template 的 BOS / EOS 约定。
- **RLHF（人类反馈强化学习）三阶段**：① SFT；② 用成对偏好数据 $(y_w \succ y_l)$ 训练奖励模型 $r_\phi$，损失为 Bradley–Terry 负对数似然 $\mathcal{L}_{\mathrm{RM}} = -\log \sigma\!\left(r_\phi(x, y_w) - r_\phi(x, y_l)\right)$；③ 用 PPO 优化策略，并在奖励里减去对参考模型 $\pi_{\mathrm{ref}}$ 的 KL 惩罚，防止策略跑偏「刷分」：

$$\max_\theta\ \mathbb{E}_{x \sim \mathcal{D},\, y \sim \pi_\theta(\cdot \mid x)}\Big[\, r_\phi(x, y) - \beta\, \mathrm{KL}\!\left(\pi_\theta(\cdot \mid x) \,\|\, \pi_{\mathrm{ref}}(\cdot \mid x)\right) \Big]$$

PPO 的截断代理目标为 $\mathbb{E}\big[\min(\rho_t \hat A_t,\ \mathrm{clip}(\rho_t, 1-\epsilon, 1+\epsilon)\hat A_t)\big]$，其中 $\rho_t = \pi_\theta / \pi_{\mathrm{old}}$。标准 PPO 实现在显存里同时要放 Actor、Critic（价值网络）、Reward、Reference 四个模型，工程复杂、对超参敏感。
- **DPO（Direct Preference Optimization）**：利用 KL 正则化奖励最大化的闭式最优解，把奖励函数用策略之比重参数化，绕开奖励模型与强化学习，直接在偏好对上做分类式损失：

$$\mathcal{L}_{\mathrm{DPO}}(\theta) = -\mathbb{E}_{(x,\, y_w,\, y_l)}\left[\log \sigma\!\left(\beta\left(\log\frac{\pi_\theta(y_w \mid x)}{\pi_{\mathrm{ref}}(y_w \mid x)} - \log\frac{\pi_\theta(y_l \mid x)}{\pi_{\mathrm{ref}}(y_l \mid x)}\right)\right)\right]$$

$\beta$ 控制偏离参考模型的力度（常用 0.1）；DPO 需要离线的偏好对数据，训练等价于隐式奖励模型，但缺少在线探索。
- **GRPO（Group Relative Policy Optimization）**：DeepSeek 系列用于推理模型的后训练方法，**去掉 Critic**：对每个问题采样一组 $G$ 个回答，用组内奖励的标准化作为优势 $\hat A_i = (r_i - \mathrm{mean}(\mathbf{r})) / (\mathrm{std}(\mathbf{r}) + \epsilon)$，再套 PPO 式截断目标与 KL 项（KL 直接估计而不训练价值网络）。在数学、代码等有可验证奖励（RLVR，rule-based verifiable reward）的任务上效果显著。

$$\hat A_i = \frac{r_i - \mathrm{mean}(r_1, \dots, r_G)}{\mathrm{std}(r_1, \dots, r_G) + \epsilon}, \qquad \mathcal{J}_{\mathrm{GRPO}} = \mathbb{E}\left[\frac{1}{G}\sum_{i=1}^{G} \min\!\big(\rho_i \hat A_i,\ \mathrm{clip}(\rho_i, 1-\epsilon, 1+\epsilon)\hat A_i\big) - \beta\, \mathrm{KL}\!\left(\pi_\theta \,\|\, \pi_{\mathrm{ref}}\right)\right]$$

## 解码策略与推理加速：量化、PagedAttention / vLLM

**解码策略**：logits 经温度缩放后得到分布 $p_i = \mathrm{softmax}(z_i / T)$：$T < 1$ 更尖锐更确定、$T > 1$ 更平坦更多样、$T \to 0$ 退化为贪心。**Top-k** 只保留概率最高的 $k$ 个 token 重新归一化；**Top-p（nucleus）** 取累计概率达到 $p$ 的最小集合（如 0.9），候选数随分布形状自适应，通常比 top-k 更自然；`repetition_penalty` 对已出现 token 的 logits 除以惩罚系数；`min-p` 以最大概率的相对阈值裁剪。开放式生成一般用 `temperature ≈ 0.7 + top_p ≈ 0.9`，事实问答 / 代码用低温或贪心；束搜索（beam search）适合翻译等有确定目标的序列任务，不适合开放对话（容易「安全但平庸」）。注意 `do_sample=False` 时 temperature / top-p 不生效。

```python
import torch

def sample_next_token(logits: torch.Tensor, temperature: float = 0.8, top_k: int = 50, top_p: float = 0.9, generator=None):
    logits = logits / max(temperature, 1e-6)
    if top_k > 0:
        kth = torch.topk(logits, top_k).values[..., -1, None]
        logits = logits.masked_fill(logits < kth, float('-inf'))
    probs = torch.softmax(logits, dim=-1)
    if top_p < 1.0:
        sorted_probs, sorted_idx = torch.sort(probs, descending=True)
        cumulative = torch.cumsum(sorted_probs, dim=-1)
        remove = cumulative - sorted_probs > top_p          # 保留使累计概率首次超过 top_p 的最小集合
        sorted_probs = sorted_probs.masked_fill(remove, 0.0)
        probs = torch.zeros_like(probs).scatter(-1, sorted_idx, sorted_probs / sorted_probs.sum())
    return torch.multinomial(probs, num_samples=1, generator=generator)

torch.manual_seed(0)
vocab = torch.tensor([0.1, 2.0, 0.5, 3.0, 0.2, 1.0])
print(sample_next_token(vocab.repeat(8, 1), generator=torch.Generator().manual_seed(1)).flatten().tolist())
```

**量化**：权重仅量化把线性层权重压到 INT8 / INT4，激活仍按浮点或分组缩放。INT8 基本无损；INT4 需要分组缩放（group-wise scale，每组 128 个权重共享缩放与零点）并处理离群通道。GPTQ 用近似二阶信息（Hessian）逐列量化并补偿误差；AWQ 依据激活幅度识别并保护约 1% 的「显著权重通道」再做缩放。KV Cache 也可量化到 FP8 / INT8 以成倍扩大并发。量化不要碰 LayerNorm 的权重、softmax 与残差累加路径，它们必须保持高精度。

**PagedAttention / vLLM**：朴素实现的 KV Cache 为每条请求预分配一整段连续显存，按最大长度预留，平均浪费 60%–80%。PagedAttention 借鉴操作系统虚拟内存分页：把 KV Cache 切成固定大小的块（如 16 个 token 一块），用块表把逻辑上连续的 KV 映射到不连续的物理块，按需分配，内部碎片低于 4%，并支持前缀共享（同一 system prompt 的块只存一份，写时复制）。配合 **continuous batching**（以迭代 / token 为粒度调度，完成的请求立刻换入新请求），vLLM 的吞吐比静态 batch 高数倍到二十余倍。相关参数：`gpu_memory_utilization`（留给 KV Cache 的显存比例）、`max_model_len`、`max_num_seqs`、张量并行 `tensor_parallel_size`。

**推理的两阶段与瓶颈**：prefill 阶段并行处理整个 prompt，计算量为 $O(n^2 d)$ 级别的 GEMM，是**算力受限**；decode 阶段每步生成 1 个 token，要把全部权重和 KV Cache 从显存读一遍，是**显存带宽受限**。因此 decode 阶段的加速手段是：量化（读更少字节）、GQA（读更小 KV Cache）、投机解码（小模型草拟 $\gamma$ 个 token、大模型一次前向并行验证，接受率越高越快）、FlashDecoding（沿 KV 维度切分并行）。首 token 延迟（TTFT）主要由 prefill 决定，每 token 延迟（TPOT / ITL）主要由 decode 与显存带宽决定。

## 参数量与 FLOPs 估算表

单个 Transformer 解码器层的参数量（含偏置时忽略低阶项）：注意力 $\approx 4d^2$（MHA；GQA 为 $d^2(2 + 2 n_{kv} / h)$），FFN 为 $8d^2$（标准 $4d$ 宽度或 SwiGLU 的 $\frac{8}{3}d$ 宽度都约 $8d^2$），LayerNorm 为 $2 \times 2d$ 可忽略。于是总参数量近似为：

$$N \approx 12\, L\, d^2 + V d \quad (\text{MHA}), \qquad N_{\text{tied}} \approx 12\, L\, d^2 \quad (\text{输入输出嵌入共享})$$

第二项是词表嵌入 $V \times d$（若是 SwiGLU 且把 FFN 宽度取整，第一项略有出入；Llama 类模型因 GQA 与 SwiGLU 互有抵消，仍可按 $12 L d^2$ 粗估）。

| 模型 | 层数 $L$ | 隐藏维 $d$ | 公式估算 $12Ld^2$ | 头部结构 | 实测参数量 |
| --- | --- | --- | --- | --- | --- |
| GPT-2 small | 12 | 768 | 85M | MHA（12 头，$d_h = 64$） | 124M（含 $Vd \approx 39$M） |
| GPT-2 XL | 48 | 1600 | 1.47B | MHA（25 头） | 1.56B |
| Llama-2 7B | 32 | 4096 | 6.44B | MHA（32 头，$d_h = 128$），SwiGLU | 6.74B |
| Llama-2 70B | 80 | 8192 | 64.4B | GQA（64 查询头 / 8 KV 头） | 69B |
| GPT-3 | 96 | 12288 | 174B | MHA（96 头） | 175B |

**FLOPs 估算**：每个参数做一次前向乘加约 2 FLOPs。前向每个 token 约 $2N$，反向约 $4N$，因此

$$\text{训练总 FLOPs} \approx 6\, N\, D, \qquad \text{前向 FLOPs / token} \approx 2N, \qquad \text{解码一步 FLOPs / token} \approx 2N$$

$D$ 为训练 token 总数。注意 $N$ 取非嵌入参数（或把嵌入计算在内，差别在 $Vd$ 量级）；权重复用时，训练时间估算 $T \approx 6ND / (\text{MFU} \times \text{峰值算力})$。训练显存可按 16 字节/参数（bf16 权重 2 + 梯度 2 + fp32 主权重 4 + Adam 一阶 / 二阶矩各 4）粗估，再叠加激活与 KV / 注意力缓冲。

| 操作 | 公式 | 7B 模型（$L=32, d=4096$）单层前向量级 |
| --- | --- | --- |
| Q/K/V/O 投影 | $8 n d^2$ | $n = 2048$ 时约 0.27 GFLOPs |
| 注意力打分 + 加权和 | $4 n^2 d$ | 约 0.07 GFLOPs |
| SwiGLU FFN（3 个矩阵） | $6 n d\, d_{ff} \approx 16 n d^2$ | 约 0.55 GFLOPs |
| 全部 32 层前向 / token | $\approx 2N$ | 约 13.5 GFLOPs / token |
| 训练 / token（前向 + 反向） | $\approx 6N$ | 约 40 GFLOPs / token |

## 常见坑

1. **缩放因子用错维度**：除的是每头维度 $d_k = d / h$（如 64 或 128），不是 $d_{\text{model}}$；漏除或除错会让训练初期 softmax 饱和、梯度消失或数值不稳。
2. **掩码广播与数值**：因果掩码形状应为 `(n, n)` 或 `(1, 1, n, n)`，与 `(B, H, n, n)` 的分数广播；fp16 下把整行都屏蔽为 `-inf` 会让 softmax 产生 `NaN`（全屏蔽行），用 `torch.finfo(dtype).min` 并在需要时 `nan_to_num`；padding 位置的键必须屏蔽，且训练与推理的 mask 构造要一致。
3. **多头 reshape 顺序错乱**：`(B, N, H, D)` 要先 `transpose(1, 2)` 成 `(B, H, N, D)` 再做注意力；合并回 `(B, N, H*D)` 之前必须 `.contiguous()`；Q、K、V 的拆头方式要一致。
4. **RoPE 约定不匹配**：`rotate_half`（前后两半配对）与相邻两两配对（interleaved）结果不同，必须与权重训练时的实现一致；RoPE 只作用于 Q、K，不要作用在 V 上；生成每一步的位置索引要用绝对位置（缓存长度），不是 0。
5. **KV Cache 与 batch / 位置**：增量解码时把新的 K、V 在序列维 `cat` 到缓存里，位置索引取缓存已有长度；batch 内不同长度的请求要注意 padding 位置与 `attention_mask`；`model.eval()` + `torch.no_grad()` 别漏，否则带 Dropout 且继续建图。
6. **交叉熵的对齐与屏蔽**：logits 与 labels 要错位一位（`logits[..., :-1, :]` 对 `labels[..., 1:]`），padding 与 prompt 部分用 `ignore_index=-100`；不要先手动 softmax 再传 `CrossEntropyLoss`。
7. **tokenizer 细节**：`pad_token` 未设置（GPT-2 常用 `eos_token` 充当 pad）导致 padding 报错；chat 模板重复添加 BOS；`truncation=True` 把答案或 EOS 截掉；padding 方向与 `position_ids` 不一致。
8. **把「20 token/参数」当成推理最优**：Chinchilla 的 20:1 是给定训练算力下的计算最优；推理部署更倾向「小模型多训 token」以降低单次请求成本，两者目标不同。
9. **量化对象错误**：只量化线性层权重；LayerNorm / RMSNorm 的 $\gamma$、softmax、残差累加与 logits 保持高精度；INT4 必须配分组缩放，否则离群通道会毁掉精度。
10. **以为 MHA 的 KV Cache 只与隐藏维有关**：KV Cache 依赖 $n_{kv} \times d_h$、层数、上下文长度、并发 batch 与精度，与「头数」直接相关；MQA / GQA 头数减少的是 $n_{kv}$，不是查询头 $h$。
11. **训练发散排查顺序**：先查 lr 与 warmup、梯度范数（clip 前后）、loss scale / bf16 溢出、数据里的脏样本与长度分布、softmax 是否在 fp32 下计算、位置编码缓存是否越界。
12. **DPO / RLHF 的参考模型漏掉**：DPO 损失里 $\pi_{\mathrm{ref}}$ 是冻结的 SFT 模型且要 `eval()`、`no_grad`；把 $\pi_{\mathrm{ref}}$ 当成可训练参数或忘记 KL 项会让模型退化。

## 自检清单

- □ 能写出缩放点积注意力公式，解释 $\sqrt{d_k}$ 的来源并估算其时间 / 空间复杂度
- □ 能手算 MHA 与 GQA 的注意力参数量（$4d^2$ 对比 $d^2(2 + 2n_{kv}/h)$）
- □ 能默写 KV Cache 显存公式，并算出 Llama-2 7B 在 4096 上下文、fp16 下的单序列 KV 占用（约 2 GB）
- □ 能解释 RoPE 的相对位置性质、两种配对约定，以及外推上下文长度的常见手段
- □ 能对比 LayerNorm 与 RMSNorm、GELU 与 SwiGLU，并说明 $d_{ff} \approx \frac{8}{3}d$ 的由来
- □ 能写出交叉熵、困惑度、训练 FLOPs $\approx 6ND$ 与 Chinchilla 的 20 token / 参数结论
- □ 能默写 SFT、RLHF-PPO、DPO、GRPO 的目标式并说出各自是否需要奖励模型 / Critic
- □ 能解释 temperature / top-k / top-p 的作用与 PagedAttention、continuous batching 的收益
- □ 能用 $12Ld^2$ 估算 Llama-2 7B / GPT-3 175B 的参数量，并用 $2N$ / $6N$ 估算 FLOPs
- □ 能逐条复现「常见坑」中至少 8 条的现象与修复

## 延伸阅读

- Vaswani et al. (2017), *Attention Is All You Need*（NeurIPS，Transformer 原论文）
- Shazeer (2019), *Fast Transformer Decoding: One Write-Head is All You Need*（MQA）；Ainslie et al. (2023), *GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints*
- Su et al. (2021/2024), *RoFormer: Enhanced Transformer with Rotary Position Embedding*；Zhang & Sennrich (2019), *Root Mean Square Layer Normalization*；Shazeer (2020), *GLU Variants Improve Transformer*
- Kaplan et al. (2020), *Scaling Laws for Neural Language Models*；Hoffmann et al. (2022), *Training Compute-Optimal Large Language Models*（Chinchilla）
- Ouyang et al. (2022), *Training Language Models to Follow Instructions with Human Feedback*（InstructGPT / RLHF）；Rafailov et al. (2023), *Direct Preference Optimization: Your Language Model is Secretly a Reward Model*；Shao et al. (2024), *DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models*（GRPO）
- Holtzman et al. (2020), *The Curious Case of Neural Text Degeneration*（top-p / nucleus sampling）
- Kwon et al. (2023), *Efficient Memory Management for Large Language Model Serving with PagedAttention*（vLLM / SOSP）
- Frantar et al. (2022), *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*；Lin et al. (2023), *AWQ: Activation-aware Weight Quantization*
- Dao et al. (2022), *FlashAttention*；Leviathan et al. (2023), *Fast Inference from Transformers via Speculative Decoding*
- Stanford CS336 *Language Modeling from Scratch* 讲义；Andrej Karpathy, *Let's build GPT: from scratch*
