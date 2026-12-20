# PyTorch 与自动微分速查

> 一张卡覆盖张量 stride 与 view / reshape / contiguous、计算图与 autograd、常用层梯度公式、SGD / Momentum / Adam / AdamW 更新式、梯度裁剪 / 混合精度 / 检查点 / 显存估算、标准训练循环模板，以及 Attention 复杂度与 GEMM FLOPs 对照表。含 `import torch` 的代码请在本机后端（`.venv-pytorch`）运行。

## 张量内存：stride、view / reshape / contiguous

PyTorch 张量和 NumPy 一样由**底层一维存储 + 形状 + 步长**描述：`t.stride()` 给出沿每个维度走一步跨过的**元素个数**（不是字节数），`t.storage_offset()` 是起始偏移，`t.is_contiguous()` 判断是否按行优先连续排列。

```python
import torch

t = torch.arange(12).reshape(3, 4)
print(t.shape, t.stride(), t.is_contiguous())     # (3, 4) (4, 1) True
tt = t.t()                                        # 转置：不复制数据，只交换 strides
print(tt.shape, tt.stride(), tt.is_contiguous())  # (4, 3) (1, 4) False
try:
    tt.view(12)                                   # view 要求内存布局连续
except RuntimeError as e:
    print('view 失败:', str(e).splitlines()[0])
print(tt.reshape(12)[:4].tolist(), tt.contiguous().view(12).shape)
e = torch.arange(4).unsqueeze(0).expand(3, 4)     # 广播视图：stride 为 0
print(e.shape, e.stride())
```

- **`view`** 只在原张量内存布局与目标形状兼容时返回视图，否则抛 `RuntimeError: view size is not compatible...`；**`reshape`** 能视图就视图、不能就复制，是更安全的选择；**`contiguous()`** 在非连续时复制出一份行优先连续张量，连续时直接返回自身。
- **原地操作（in-place）风险**：`t.transpose(0, 1).add_(1)` 会改到底层存储；若该张量被 autograd 保存用于反向传播，版本计数改变会报 `one of the variables needed for gradient computation has been modified by an inplace operation`。对**叶子张量**（用户创建的 `requires_grad=True` 张量）做原地修改会直接报 `a leaf Variable that requires grad is being used in an in-place operation`。需要更新时用 `with torch.no_grad(): w -= lr * w.grad` 或交给优化器。
- `expand` / `broadcast_to` 返回 stride 为 0 的视图，沿被广播维写入会出错（多个逻辑位置映射到同一个存储地址），需要修改时先 `.clone()`。

## 计算图与 autograd

**前向传播时动态构图**：每个由带梯度张量计算出的结果都带一个 `grad_fn`，指向创建它的运算节点；反向传播从标量损失出发沿 `grad_fn` 链用链式法则求梯度，并把结果**累加**到叶子张量的 `.grad` 上（所以梯度默认是加而不是覆盖）。

| API / 属性 | 作用 | 要点 |
| --- | --- | --- |
| `requires_grad=True` | 标记需要求导的张量 | 只有浮点 / 复数张量可以；整型不行 |
| `t.grad_fn` | 创建该张量的反向函数 | 叶子张量（用户创建）为 `None` |
| `t.is_leaf` | 是否为叶子张量 | 中间结果不是叶子，反向默认不保留其 `.grad` |
| `loss.backward()` | 反向传播，把梯度累加到 `.grad` | 只能对标量调用（非标量需传 `gradient` 参数） |
| `t.retain_grad()` | 保留中间节点的梯度 | 调试梯度时用 |
| `torch.autograd.grad(loss, [w])` | 直接返回梯度、不写入 `.grad` | 不会累加；适合二阶导与梯度惩罚 |
| `retain_graph=True` | 反向时不释放计算图缓存 | 需要对同一张图 `backward()` 两次时用 |
| `t.detach()` | 共享存储但脱离计算图 | `t.detach().numpy()` 转 NumPy 的标准写法 |
| `with torch.no_grad():` | 上下文内不记录计算图 | 评估、推理、手写参数更新 |
| `torch.inference_mode()` | 更激进的推理模式 | 更快、更省内存，产出张量不能再参与求导 |

```python
import torch

torch.manual_seed(0)
x = torch.randn(64, 3)
y = 2.0 * x[:, 0] - 3.0 * x[:, 1] + 0.5 * x[:, 2] + 1.0
w = torch.zeros(3, requires_grad=True)
b = torch.zeros(1, requires_grad=True)
opt = torch.optim.SGD([w, b], lr=0.1)
for step in range(200):
    pred = x @ w + b
    loss = ((pred - y) ** 2).mean()
    opt.zero_grad(set_to_none=True)
    loss.backward()
    opt.step()
print('w =', w.detach().round(decimals=2).tolist(), ' b =', round(float(b), 2))

# 解析梯度与 autograd 对照：L = sum((x @ w + b - y)^2) / n
w2 = torch.tensor([1.0, 1.0, 1.0], requires_grad=True)
loss2 = ((x @ w2 + 1.0 - y) ** 2).mean()
(g_w,) = torch.autograd.grad(loss2, w2)
manual = 2 * x.t() @ (x @ w2.detach() + 1.0 - y) / len(x)
print('autograd 与解析梯度一致:', torch.allclose(g_w, manual))
```

**梯度累积**：不调用 `zero_grad()` 连续 `backward()` 两次，`.grad` 是两次梯度之和，等价于把 batch 拼接后求梯度 —— 显存不够时用「微批次累积 $k$ 步再 `step()` 一次」模拟大 batch。**梯度检查**：手写模块用 `torch.autograd.gradcheck` 对照数值差商，或直接比较解析式。

## 常用层梯度公式

**线性层** $Y = XW^\top + b$（$X \in \mathbb{R}^{n \times d_{in}}$，$W \in \mathbb{R}^{d_{out} \times d_{in}}$，$Y \in \mathbb{R}^{n \times d_{out}}$），设上游梯度 $G = \partial L / \partial Y$：

$$\frac{\partial L}{\partial W} = G^\top X, \qquad \frac{\partial L}{\partial b} = \sum_{i=1}^{n} G_i, \qquad \frac{\partial L}{\partial X} = G W$$

**Softmax + 交叉熵**：设 logits 为 $z$，$p = \mathrm{softmax}(z)$，真实类别为 $y$（one-hot 记 $q$），则

$$L = -\log p_y = -z_y + \log \sum_{j=1}^{K} e^{z_j}, \qquad \frac{\partial L}{\partial z} = p - q$$

这个 −1 到 1 之间的简洁梯度是 softmax 与负对数似然「配对」的根本原因。实现上必须用 log-sum-exp 技巧（减去最大 logit）避免 $e^{z_j}$ 溢出：`z = z - z.max(dim=-1, keepdim=True).values`。PyTorch 中**直接把 logits 传给 `nn.CrossEntropyLoss()` / `F.cross_entropy`**（内部含 `log_softmax`），不要再先做 softmax。

**LayerNorm**：对每个 token 的特征维求均值方差 $\mu = \frac{1}{d}\sum_j x_j$、$\sigma^2 = \frac{1}{d}\sum_j (x_j - \mu)^2$，再 $\hat x = (x - \mu)/\sqrt{\sigma^2 + \epsilon}$，$y = \gamma \odot \hat x + \beta$。设 $g = \partial L / \partial \hat x$，则对输入的梯度为

$$\frac{\partial L}{\partial x} = \frac{1}{\sqrt{\sigma^2 + \epsilon}}\left(g - \bar g - \hat x \odot \overline{g \odot \hat x}\right)$$

其中 $\bar g$ 与 $\overline{g \odot \hat x}$ 是在特征维上的均值；$\partial L / \partial \gamma = \sum_i g_i \odot \hat x_i$，$\partial L / \partial \beta = \sum_i g_i$。LayerNorm 的均值与方差本身也依赖 $x$，所以梯度里多出后面两项修正项。

**逐元素激活**：$\sigma'(x) = \sigma(x)(1 - \sigma(x))$；$\tanh'(x) = 1 - \tanh^2 x$；$\mathrm{ReLU}'(x) = \mathbf{1}[x > 0]$；Sigmoid / tanh 饱和区导数趋近 0，是深层网络梯度消失的来源；GELU 的常用近似为

$$\mathrm{GELU}(x) \approx 0.5\,x\left(1 + \tanh\!\left(\sqrt{2/\pi}\,(x + 0.044715\,x^3)\right)\right)$$

**均方误差**：$L = \frac{1}{n}\sum_i (\hat y_i - y_i)^2$ 时 $\partial L / \partial \hat y = \frac{2}{n}(\hat y - y)$。带权交叉熵 `weight=` 按类别加权，等价于把每类样本的损失乘以权重。

## 优化器更新式：SGD、Momentum、Adam、AdamW

记第 $t$ 步梯度为 $g_t = \nabla_\theta L_t(\theta_{t-1})$，学习率为 $\eta$。

**SGD**：$\theta_t = \theta_{t-1} - \eta g_t$。

**SGD + Momentum（PyTorch 默认形式）**：$v_t = \mu v_{t-1} + g_t$，$\theta_t = \theta_{t-1} - \eta v_t$；`nesterov=True` 时用 $g_t + \mu v_t$ 作为更新方向。$\mu$ 常用 0.9，等效把步长放大 $1/(1-\mu) = 10$ 倍，注意与学习率联动。

**Adam**：一阶矩与二阶矩的指数滑动平均加偏差校正：

$$m_t = \beta_1 m_{t-1} + (1-\beta_1) g_t, \qquad v_t = \beta_2 v_{t-1} + (1-\beta_2) g_t^2$$

$$\hat m_t = \frac{m_t}{1-\beta_1^t}, \qquad \hat v_t = \frac{v_t}{1-\beta_2^t}, \qquad \theta_t = \theta_{t-1} - \eta\,\frac{\hat m_t}{\sqrt{\hat v_t} + \epsilon}$$

默认 $\beta_1 = 0.9$、$\beta_2 = 0.999$、$\epsilon = 10^{-8}$；LLM 预训练常用 $\beta_2 = 0.95$。偏差校正保证前几步 $m_t / v_t$ 不会被初始化的 0 拉小。

**AdamW（解耦权重衰减）**：把 L2 正则从梯度里拿出来，直接按比例收缩参数：

$$\theta_t = \theta_{t-1} - \eta\left(\frac{\hat m_t}{\sqrt{\hat v_t} + \epsilon} + \lambda \theta_{t-1}\right)$$

在自适应学习率优化器里，「往梯度加 $\lambda \theta$」会被 $1/\sqrt{\hat v_t}$ 归一化而失效或失真，AdamW 解耦后正则强度才与学习率、梯度尺度无关，是 Transformer 训练的事实标准（`lr=1e-3 ~ 3e-4`、`weight_decay=0.01 ~ 0.1`）。

**学习率调度**：`StepLR(step_size, gamma)` 分段衰减；`CosineAnnealingLR(T_max, eta_min)` 余弦退火；`OneCycleLR(max_lr, total_steps)` 先升后降；Transformer 用线性 warmup（总步数的 1%–5%）再接余弦衰减。调度器每一步都要 `sched.step()`，PyTorch 1.1+ 在 `optimizer.step()` 之后调用。

```python
import torch

torch.manual_seed(1)
model = torch.nn.Linear(8, 1)
opt = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.05, betas=(0.9, 0.99))
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=50, eta_min=1e-5)
x = torch.randn(256, 8)
y = x @ torch.randn(8, 1) + 0.3 * torch.randn(1)
for step in range(50):
    loss = torch.nn.functional.mse_loss(model(x), y)
    opt.zero_grad(set_to_none=True)
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    opt.step()
    sched.step()
print('final loss =', round(loss.item(), 4), ' lr =', f"{sched.get_last_lr()[0]:.2e}")
```

## 梯度裁剪、混合精度、检查点与显存估算

**梯度裁剪**：在 `loss.backward()` 之后、`optimizer.step()` 之前调用 `torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)`（按全局 L2 范数等比缩放），或 `clip_grad_value_` 按元素截断。RNN 与 Transformer 训练几乎必配。

**自动混合精度（AMP）**：`with torch.autocast(device_type='cuda', dtype=torch.bfloat16):` 让矩阵乘与卷积用 16 位、LayerNorm / softmax / 累加保持 32 位。`float16` 动态范围小，溢出时需要 `GradScaler` 做损失缩放；`bfloat16` 指数位与 fp32 相同，通常不需要 GradScaler。CPU 上也可用 `torch.autocast('cpu', dtype=torch.bfloat16)`。

**梯度检查点（activation checkpointing）**：`torch.utils.checkpoint.checkpoint(block, x, use_reentrant=False)` 在前向时不保存中间激活，反向时重新计算一遍前向。对 $L$ 层网络，若每 $\sqrt{L}$ 层设一个检查点，激活显存从 $O(L)$ 降到 $O(\sqrt{L})$，代价是额外约 33% 的计算量。

**训练显存估算（混合精度 AdamW，按参数量 $P$）**：

| 项目 | 精度 | 字节 / 参数 |
| --- | --- | --- |
| 模型权重 | bf16 / fp16 | 2 |
| 梯度 | bf16 / fp16 | 2 |
| 主权重（master weights） | fp32 | 4 |
| Adam 一阶矩 $m$ | fp32 | 4 |
| Adam 二阶矩 $v$ | fp32 | 4 |
| **合计（不含激活）** | | **≈ 16 字节 / 参数** |

即 7B 模型仅权重、梯度与优化器状态就约占 $7 \times 10^9 \times 16 \approx 112$ GB（纯 fp32 的 Adam 为 16 字节以上，含原生权重约 18 字节/参数），再加上与 batch × 序列长度 × 隐藏维 × 层数成正比的激活显存。推理只需权重（fp16 为 2 字节/参数，7B ≈ 14 GB）加上 KV Cache。用 `torch.cuda.memory_allocated()` 与 `torch.cuda.max_memory_allocated()` 实测，`torch.cuda.empty_cache()` 只归还缓存分配器持有的空闲块，不释放仍在引用的张量。

$$\text{训练显存} \approx 16 P + \text{激活}(\text{batch},\ \text{seq},\ d,\ L) + \text{临时缓冲}$$

## 标准训练循环模板

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, TensorDataset

def make_loader(n: int = 512, batch_size: int = 64, seed: int = 0):
    g = torch.Generator().manual_seed(seed)
    x = torch.randn(n, 16, generator=g)
    w = torch.randn(16, 4, generator=g)
    y = (x @ w).argmax(dim=1)                       # 4 分类，带噪声的线性规则
    return DataLoader(TensorDataset(x, y), batch_size=batch_size, shuffle=True)

def train(model: nn.Module, loader: DataLoader, epochs: int = 5, lr: float = 3e-3, device: str = 'cpu'):
    model.to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    total_steps = epochs * len(loader)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=total_steps)
    loss_fn = nn.CrossEntropyLoss()
    history = []
    for epoch in range(epochs):
        model.train()                               # 打开 Dropout / BatchNorm 训练行为
        running, seen = 0.0, 0
        for xb, yb in loader:
            xb, yb = xb.to(device, non_blocking=True), yb.to(device, non_blocking=True)
            opt.zero_grad(set_to_none=True)         # 清空上一步梯度
            logits = model(xb)
            loss = loss_fn(logits, yb)              # 传入 logits，不要先 softmax
            loss.backward()                         # 反向传播，梯度累加到 .grad
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()                              # 更新参数
            sched.step()                            # 更新学习率（在 optimizer.step 之后）
            running += loss.item() * yb.size(0)
            seen += yb.size(0)
        model.eval()                                # 切到评估模式
        correct = 0
        with torch.inference_mode():                # 评估不建计算图
            for xb, yb in loader:
                correct += (model(xb).argmax(dim=1) == yb).sum().item()
        history.append((epoch + 1, running / seen, correct / len(loader.dataset)))
        print(f'epoch {epoch + 1}: loss={running / seen:.4f} acc={correct / len(loader.dataset):.3f}')
    return history

net = nn.Sequential(nn.Linear(16, 64), nn.GELU(), nn.LayerNorm(64), nn.Linear(64, 4))
train(net, make_loader())
```

真实项目中再补三件事：`DataLoader(..., num_workers=4, pin_memory=True, persistent_workers=True)` 提速数据加载（Windows 上把入口放在 `if __name__ == '__main__':` 保护下）；验证集指标用 `model.eval()` + `torch.inference_mode()` 且不调用 `backward()`；保存检查点时同时存 `model.state_dict()`、`opt.state_dict()`、`sched.state_dict()` 与 epoch。

## Attention 复杂度与 GEMM FLOPs 表

一次矩阵乘 $C_{m \times n} = A_{m \times k} B_{k \times n}$ 的浮点运算次数（一次乘加计 2 FLOPs）：

$$\mathrm{FLOPs}(A_{m \times k} B_{k \times n}) = 2\, m\, k\, n$$

单头缩放点积注意力：$Q \in \mathbb{R}^{n \times d_k}$、$K, V \in \mathbb{R}^{n \times d_v}$。$QK^\top$ 为 $2n^2 d_k$，softmax 约 $O(n^2)$，与 $V$ 相乘为 $2n^2 d_v$；前向合计约 $4n^2 d$（多头各头之和与 $d = h d_k$ 一致）。

| 操作 | 前向 FLOPs（单层，序列长度 $n$，隐藏维 $d$） | 显存要点 |
| --- | --- | --- |
| $Q, K, V, O$ 线性投影 | $4 \times 2 n d^2 = 8 n d^2$ | $O(nd)$ |
| Attention 打分 + 加权和 | $4 n^2 d$ | 注意力矩阵 $n^2 \times h$（必要时物化到 HBM） |
| FFN（两层 $d \to 4d \to d$） | $2 \times 2 n d \cdot 4d = 16 n d^2$ | $O(nd)$ 激活 |
| 单层合计（前向） | $\approx 24 n d^2 + 4 n^2 d$ | — |

Attention 与 FFN 的 FLOPs 之比为 $4 n^2 d : 16 n d^2 = n : (4d)$：短上下文时 FFN 占主导，当 $n$ 与 $d$ 同量级时注意力才成为主要开销。注意力矩阵本身的内存是 $O(n^2)$：例如 batch 1、16 头、$n = 4096$、fp32 时约 $16 \times 4096^2 \times 4 \approx 1$ GB；**FlashAttention** 通过分块在线 softmax，不在 HBM 中物化 $n \times n$ 矩阵，显存降到 $O(n)$，计算精确等价且显著更快。

完整模型的训练 FLOPs 估算：前向每个 token 约 $2N$ FLOPs（$N$ 为参数量），反向约 $4N$，**训练总 FLOPs ≈ $6 N D$**（$D$ 为训练 token 数）。$N = 7 \times 10^9$、$D = 2 \times 10^{12}$ 时约 $8.4 \times 10^{22}$ FLOPs，这正是 Scaling Laws 与算力预算估算的出发点。推理时解码一步每个 token 约 $2N$ FLOPs，但受显存带宽限制（需要把全部权重和 KV Cache 从显存读一遍）。

## 常见坑

1. **忘记 `zero_grad()`**：PyTorch 的梯度是累加的，不清空会让新梯度叠加旧梯度，表现为 loss 震荡或发散；推荐 `opt.zero_grad(set_to_none=True)`，省内存且能暴露「某些参数没有梯度」的问题。
2. **忘记切换 `model.train()` / `model.eval()`**：评估时 Dropout 仍在随机丢弃、BatchNorm 仍用 batch 统计量，验证指标会明显抖动；训练循环每个 epoch 都要显式切回。
3. **重复 softmax**：`nn.CrossEntropyLoss` 内部是 `log_softmax + nll_loss`，传入 softmax 之后的概率会让梯度被压缩、收敛变慢甚至停滞；传入原始 logits。
4. **`view` 在 `transpose` / `permute` 之后报错**：内存不连续，改用 `reshape` 或先 `.contiguous()`；多头注意力的 `(B, N, H, D) -> transpose(1, 2) -> (B, H, N, D)` 最后合并回 `(B, N, H*D)` 前也要 `contiguous()`。
5. **把需要梯度的张量转成 NumPy 或 `float()`**：`t.numpy()` 对 `requires_grad=True` 的张量直接报错，应写 `t.detach().cpu().numpy()`；记录日志用 `loss.item()`，别把 `.item()` 结果再喂回计算图。
6. **设备不匹配**：模型 `.to(device)` 后忘记把输入 / 标签也 `.to(device)`；加载检查点时 `torch.load(path, map_location=device)`；`pin_memory=True` 只对 GPU 训练有意义。
7. **对叶子张量原地修改**：`w += 1` 或 `w.data -= lr * w.grad` 之外的原地写法会触发 autograd 报错；手写更新永远放在 `with torch.no_grad():` 里。
8. **`backward()` 两次没加 `retain_graph=True`**：默认反向结束即释放中间缓存，第二次报 `Trying to backward through the graph a second time`；确实要多次反传（如梯度惩罚、GAN 的交替更新）时保留图或改用 `torch.autograd.grad`。
9. **裁剪位置放错**：`clip_grad_norm_` 必须在 `backward()` 之后、`step()` 之前；放在 `step()` 之后等于没裁。
10. **Adam 的 `weight_decay` 当成 AdamW**：`torch.optim.Adam(weight_decay=...)` 是 L2 惩罚（耦合进梯度），只有 `torch.optim.AdamW` 才是解耦权重衰减；两者正则效果与最优强度都不同。
11. **梯度累积时忘记除以累积步数**：累积 $k$ 步后梯度是 $k$ 倍，学习率要相应缩小或在 `backward()` 前除以 $k$。
12. **`DataLoader` 多进程在 Windows 上报错**：`num_workers > 0` 需要 `if __name__ == '__main__':` 保护入口，并且 `Dataset` 必须可 pickle；`persistent_workers=True` 避免每个 epoch 重建进程。
13. **显存泄漏**：在验证循环里忘记 `with torch.inference_mode():` 或把带梯度的 loss 存进列表（如 `losses.append(loss)` 而不是 `loss.item()`），计算图越积越大直到 OOM。

## 自检清单

- □ 能手算 `(3, 4)` 张量转置、`unsqueeze`、`expand` 后的 `stride()`，并解释 `view` 为什么失败、`reshape` 为什么成功
- □ 能解释 autograd 为什么默认「累加」梯度，以及梯度累积模拟大 batch 的写法
- □ 能推导线性层、softmax + 交叉熵、LayerNorm 的梯度公式
- □ 能默写 Momentum、Adam（含偏差校正）与 AdamW 的更新式并说出 Adam 与 AdamW 的区别
- □ 能估算 7B 模型混合精度 AdamW 训练的显存（不含激活约 112 GB），并说出检查点与 AMP 各自省的是什么
- □ 能手写一份包含 `zero_grad` / `backward` / 裁剪 / `step` / `scheduler` / `eval` / `inference_mode` 的训练循环
- □ 能用 `2mkn` 估算 GEMM FLOPs，并算出单层注意力与 FFN 的 FLOPs 以及 $6ND$ 训练估算
- □ 能逐条复现「常见坑」中至少 8 条的问题与修复

## 延伸阅读

- PyTorch 官方文档：*Autograd mechanics*、*Broadcasting semantics*、*CUDA semantics（Memory management）*、*Automatic Mixed Precision*、*torch.utils.checkpoint*
- Ian Goodfellow, Yoshua Bengio, Aaron Courville, *Deep Learning*（2016）：第 6 章（前馈网络）、第 8 章（深度模型优化）
- Kingma & Ba (2015), *Adam: A Method for Stochastic Optimization*（ICLR）
- Loshchilov & Hutter (2019), *Decoupled Weight Decay Regularization*（ICLR，AdamW）
- Micikevicius et al. (2018), *Mixed Precision Training*；Dao et al. (2022), *FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness*
- Paszke et al. (2019), *PyTorch: An Imperative Style, High-Performance Deep Learning Library*（NeurIPS）
- Andrej Karpathy, *micrograd* 与 *Let's build GPT: from scratch*（手写反向传播与训练循环的最佳入门材料）
