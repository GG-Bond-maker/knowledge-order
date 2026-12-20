# Python 进阶：对象模型、并发与性能

> 一张卡覆盖 CPython 数据模型、魔术方法协议、迭代器与 asyncio、GIL 并发选型、引用计数与分代 GC、性能剖析与 typing 进阶。面试与工程排障都高频出现，建议对照「常见坑」逐条自查。

## 数据模型与魔术方法协议

Python 中一切皆对象：每个对象在 CPython 里至少由 **引用计数（ob_refcnt）+ 类型指针（ob_type）+ 值** 三部分组成。`type(obj)` 决定对象「能做什么」，而 `id(obj)` 是对象在本次进程生命周期内的内存地址标识。

**特殊方法的隐式查找走类型，不走实例字典。** 也就是说 `obj.__len__()` 可能被实例属性遮蔽，但 `len(obj)` 永远在 `type(obj)` 上查找 `__len__`。同理，`__add__`、`__iter__`、`__eq__` 等协议方法都由解释器在类型上直接解析。

| 协议 | 魔术方法 | 触发方式 |
| --- | --- | --- |
| 构造 / 销毁 | `__new__`、`__init__`、`__del__` | `Cls(...)`、引用计数归零 |
| 表示 | `__repr__`、`__str__`、`__format__` | `repr()`、`str()`、f-string |
| 比较 | `__eq__`、`__lt__`、`__hash__` | `==`、`<`、`hash()` |
| 容器 | `__len__`、`__getitem__`、`__setitem__`、`__contains__` | `len()`、`obj[k]`、`k in obj` |
| 迭代 | `__iter__`、`__next__`、`__reversed__` | `for`、`next()`、`reversed()` |
| 上下文 | `__enter__`、`__exit__` | `with` 语句 |
| 可调用 / 属性 | `__call__`、`__getattr__`、`__setattr__`、`__getattribute__` | `obj()`、`obj.x` |

**`__eq__` 与 `__hash__` 的契约**：若 `a == b`，则必须有 `hash(a) == hash(b)`（反向不要求）。类一旦定义了 `__eq__` 而没有定义 `__hash__`，Python 会把 `__hash__` 置为 `None`，实例立刻不可哈希、不能进 `set` 或做 `dict` 键。可哈希对象还应满足不可变性：把可变对象放进 `set` 后修改它，会破坏哈希表不变量。

**`__slots__`** 用固定偏移的槽位代替实例 `__dict__`，每个实例可省下几十到上百字节，同时阻止动态添加属性。在 64 位 CPython 上，一个 $k$ 个槽位的实例大致只需要对象头加 $k$ 个指针，而带 `__dict__` 的同类实例还要额外维护字典：

$$M_{\text{slot}} \approx 16 + 8k\ \text{字节}, \qquad M_{\text{dict}} \gtrsim 16 + 64 + 8k\ \text{字节}$$

但它只作用于「当前类」：子类若没有声明 `__slots__`，实例又会重新拥有 `__dict__`。另外 `__slots__` 默认不提供弱引用，需要显式把 `'__weakref__'` 写进槽位列表。

```python
import sys

class Point:
    __slots__ = ('x', 'y')
    def __init__(self, x: float, y: float) -> None:
        self.x = x
        self.y = y
    def __repr__(self) -> str:
        return f'Point({self.x!r}, {self.y!r})'
    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Point):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)
    def __hash__(self) -> int:
        return hash((self.x, self.y))

p = Point(1.0, 2.0)
print(repr(p), p == Point(1.0, 2.0), len({p, Point(1.0, 2.0)}))
```

`@dataclass` 是上述样板代码的语法糖：`eq=True` 时自动生成 `__eq__`；`frozen=True` 才会生成 `__hash__`；`slots=True`（3.10+）生成 `__slots__`；`order=True` 生成比较方法。比较方法建议只实现 `__lt__` 并加 `@functools.total_ordering`，让标准库补齐其余运算符。

**MRO（方法解析顺序）** 采用 C3 线性化，可用 `Cls.__mro__` 查看。多重继承下 `super()` 沿 MRO 找「下一个」类而不是「父类」，所以协作式继承中每个类都应调用 `super()`。描述符协议（`__get__` / `__set__` / `__delete__`）是 `property`、`classmethod`、`staticmethod` 与 `functools.cached_property` 的底层机制：`@property` 把方法变成数据描述符，`__set_name__`（3.6+）让属性知道自己被绑定到哪个类。

```python
class Registry:
    items: dict[str, type] = {}
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__(**kwargs)
        Registry.items[cls.__name__] = cls
```

`__init_subclass__` 适合做轻量插件注册；`@functools.singledispatch` 则提供基于第一个参数类型的单分派泛型函数。

## 迭代器、生成器与 asyncio

**可迭代对象（iterable）** 只需实现 `__iter__` 并返回一个迭代器；**迭代器（iterator）** 必须同时实现 `__iter__`（返回自身）与 `__next__`（耗尽时抛 `StopIteration`）。这一区分解释了「列表可以反复遍历，而生成器只能遍历一次」。

**生成器函数** 用 `yield` 把函数变成惰性迭代器。它支持双向通信：`gen.send(value)` 把值送回 `yield` 表达式的位置，`gen.throw(exc)` 在挂起点抛异常，`gen.close()` 触发 `GeneratorExit`。函数内的 `return value` 不会把值返回给调用方，而是存进 `StopIteration.value`。

**`yield from`（PEP 380）** 把子生成器的迭代、发送、抛异常与返回值全部委托出去，常用于递归展平与协程委托：

```python
def inner():
    total = 0
    while True:
        x = yield
        total += x
        if x == 0:
            return total

def outer():
    result = yield from inner()   # 调用方 send() 的值直接进入 inner
    print('inner returned:', result)
    yield result

g = outer()
next(g)                      # 启动
g.send(3); g.send(4)         # 被 inner 接收
g.send(0)                    # inner 返回 7，outer 打印并 yield 7
```

迭代工具库 `itertools` 值得记住：`islice(gen, n)` 切片不物化、`chain` 串联、`product` 笛卡尔积、`groupby` 分组（**必须先按同一键排序**）、`accumulate` 前缀累计、`pairwise`（3.10+）相邻配对、`batched`（3.12+）分批。生成器表达式 `sum(x * x for x in data)` 与列表推导的区别是内存 $O(1)$ 对 $O(n)$。

**asyncio** 是单线程事件循环上的协作式并发。`async def` 定义协程函数，调用后返回协程对象，必须被 `await` 或交给事件循环调度（`asyncio.run(main())`）。`await` 是协作让出点：只有遇到真正可等待的异步 IO 时才会切换任务；协程里一旦执行阻塞调用（`time.sleep`、`requests.get`、CPU 密集计算），整个事件循环都会被卡住。

```python
import asyncio

async def fetch(i: int, sem: asyncio.Semaphore) -> int:
    async with sem:                       # 限制并发度
        await asyncio.sleep(0.05 * (i % 3))
        return i * i

async def main() -> None:
    sem = asyncio.Semaphore(4)
    tasks = [asyncio.create_task(fetch(i, sem)) for i in range(20)]
    try:
        async with asyncio.timeout(2.0):  # 3.11+
            results = await asyncio.gather(*tasks)
    except TimeoutError:
        results = []
    print(len(results), sum(results))

asyncio.run(main())
```

要点：`asyncio.gather` 并发等待并可收集异常；3.11+ 推荐 `asyncio.TaskGroup` 做结构化并发；需要调用阻塞函数时用 `await asyncio.to_thread(func, *args)` 或 `loop.run_in_executor`；CPU 密集任务应交给 `ProcessPoolExecutor`。

## GIL 与并发选型

**CPython 的全局解释器锁（GIL）** 保证同一时刻只有一个线程在执行 Python 字节码。它在两类时刻释放：线程进行阻塞式系统调用（IO、`time.sleep`、锁等待）时；以及 C 扩展在长计算中主动释放（如 NumPy 的底层 BLAS 调用）。因此 **CPU 密集的纯 Python 代码用多线程不会变快**，而 IO 密集型任务用线程仍然有效。Python 3.12 仍是经典 GIL；3.13 起提供实验性的 free-threaded 构建（PEP 703），但默认发行版依旧带 GIL。

| 场景 | 首选方案 | 理由 |
| --- | --- | --- |
| 网络 / 文件 / 数据库 IO，高并发连接 | `asyncio` + 异步库 | 单线程、协程切换开销极小，可承载上万连接 |
| 阻塞型 IO、既有同步库、少量并发 | `threading` / `ThreadPoolExecutor` | 线程在阻塞时释放 GIL，改动成本低 |
| CPU 密集纯 Python（压缩、解析、加密） | `multiprocessing` / `ProcessPoolExecutor` | 多进程绕过 GIL，但进程创建与 IPC 有成本 |
| CPU 密集数值计算 | NumPy / SciPy / Numba / C 扩展 | 底层 C 代码释放 GIL，向量化优于多进程 |
| 调用外部命令行工具 | `subprocess` | 独立进程，天然并行 |

```python
from concurrent.futures import ProcessPoolExecutor, as_completed

def count_primes(limit: int) -> int:
    sieve = bytearray(b'\x01') * (limit + 1)
    sieve[:2] = b'\x00\x00'
    for p in range(2, int(limit ** 0.5) + 1):
        if sieve[p]:
            sieve[p * p::p] = bytearray(len(sieve[p * p::p]))
    return sum(sieve)

if __name__ == '__main__':          # Windows / macOS 的 spawn 模式必需
    with ProcessPoolExecutor() as pool:
        futs = [pool.submit(count_primes, n) for n in (100_000, 200_000, 300_000)]
        print([f.result() for f in as_completed(futs)])
```

可以用 Amdahl 定律量化「一部分代码绕过了 GIL」时的理论加速上限：设可并行比例为 $p$，$n$ 个线程（或进程）的理想加速比为

$$S(n) = \frac{1}{(1-p) + \dfrac{p}{n}}$$

当纯 Python 字节码占主导时 $p \to 0$，$S(n) \to 1$，这正是「多线程对 CPU 密集代码无效」的定量表达；而 NumPy 等释放 GIL 的 C 代码使 $p$ 接近 1，加速比才随核数线性增长。

跨线程共享可变状态优先用 `queue.Queue` 传递消息，而不是裸变量加锁；`multiprocessing` 队列要求传递对象可被 `pickle` 序列化，闭包、lambda 与打开的文件句柄都不行。

## 内存管理：引用计数与分代 GC

CPython 以**引用计数**为主回收手段：每次赋值、传参、放入容器都会使 `ob_refcnt` 加一，变量离开作用域、重新绑定或被容器移除则减一，归零时立即释放对象。`sys.getrefcount(obj)` 会临时多算一次函数参数本身，所以结果通常比预期大 1。

引用计数无法处理**引用环**（`a.next = b; b.next = a`），这部分交给循环垃圾回收器。CPython 把容器对象分为三代，每代追踪的对象数量超过阈值就触发该代回收（第 $g$ 代回收后，比它年轻的代一并回收）：

$$T_0 = 700, \qquad T_1 = 10\ \text{次第 0 代回收}, \qquad T_2 = 10\ \text{次第 1 代回收}$$

新对象在第 0 代，第 0 代回收次数达到阈值则触发第 1 代，以此类推。可用 `gc.collect()` 手动触发、`gc.disable()` 关闭自动回收、`gc.get_objects()` 统计对象数；对象实现 `__del__` 时在 Python 3.4+ 也能被循环收集器处理（PEP 442）。

**弱引用（`weakref`）** 不增加引用计数，对象被回收后引用自动失效，适合做缓存与观察者注册表：`weakref.ref(obj)`、`weakref.WeakValueDictionary`、`weakref.WeakSet`、`weakref.finalize`。普通类实例默认支持弱引用；定义了 `__slots__` 的类需要把 `'__weakref__'` 加入槽位。

```python
import weakref, tracemalloc

class Node:
    __slots__ = ('name', '__weakref__')
    def __init__(self, name: str) -> None:
        self.name = name

cache: weakref.WeakValueDictionary[str, Node] = weakref.WeakValueDictionary()
n = Node('a')
cache[n.name] = n
print('before del:', 'a' in cache)
del n
print('after del:', 'a' in cache)     # 引用计数归零，缓存条目自动消失

tracemalloc.start()
data = [dict(i=i) for i in range(10_000)]
current, peak = tracemalloc.get_traced_memory()
print(f'current={current / 1024:.1f} KB, peak={peak / 1024:.1f} KB')
tracemalloc.stop()
```

## 性能剖析与 O(n²) 陷阱

**先测量，再优化。** 三个基本工具：`timeit` 做微基准（对短代码片段重复计时，避开首次预热与解释器启动）；`cProfile` 做函数级剖析（按 `tottime` 看自身耗时、按 `cumtime` 看累计耗时）；`tracemalloc` 或 `memory_profiler` 看内存分配。系统级火焰图可用 `py-spy`。注意 `cProfile` 自身有开销，只用来找热点，不要拿它的绝对耗时做基准。

```python
import cProfile, pstats, io

def slow(n: int) -> list[int]:
    out: list[int] = []
    for i in range(n):
        if i not in out:          # 列表成员判断 O(n) → 整体 O(n²)
            out.append(i)
    return out

def fast(n: int) -> list[int]:
    return list(dict.fromkeys(range(n)))   # 哈希去重 O(n)

pr = cProfile.Profile()
pr.enable()
slow(4000)
pr.disable()
buf = io.StringIO()
pstats.Stats(pr, stream=buf).sort_stats('tottime').print_stats(5)
print(buf.getvalue().splitlines()[0], '| fast:', len(fast(4000)))
```

典型的 $O(n^2)$ 可以写成「内层次数与外层规模成正比」的求和，例如在 `slow(n)` 中对长度 $0,1,\dots,n-1$ 的列表逐一做成员判断：

$$T(n) = \sum_{i=0}^{n-1} i = \frac{n(n-1)}{2} = \Theta(n^2)$$

当 $n = 4000$ 时约 800 万次比较在 Python 层执行，而哈希集合把每次判断降为期望 $O(1)$，整体变为 $\Theta(n)$。开放寻址哈希表在装载因子 $\alpha$ 下的成功查找期望探测次数近似为：

$$E[\text{probes}] \approx \frac{1}{2}\left(1 + \frac{1}{1-\alpha}\right)$$

所以 `dict` / `set` 的 $O(1)$ 是以「保持 $\alpha$ 较低并自动扩容」为代价换来的；当所有键的哈希都碰撞到同一桶时退化为 $O(n)$。

最常见的 $O(n^2)$ 来源：

- 在循环里用 `x in some_list` 做成员判断 —— 换成 `set` 或 `dict`，平均 $O(1)$。
- 用 `list.insert(0, x)` 或 `list.pop(0)` 头插删除 —— 每次搬移 $O(n)$，改用 `collections.deque`（两端 $O(1)$）。
- 循环内字符串拼接 `s += chunk` —— 用 `''.join(parts)`；CPython 对局部变量有原地扩容优化，但不保证跨实现与跨版本成立。
- 双重循环找重复 / 交集 —— 用哈希集合或排序双指针；排序后去重是 $O(n \log n)$。
- 在循环里重复调用同一昂贵计算 —— 用 `functools.cache` / `lru_cache(maxsize=None)` 记忆化，或把不变量提到循环外。
- 误用 `range(len(seq))` 索引访问而非直接迭代 —— 可读性差且略慢。

基于比较的排序下界来自决策树叶子数 $n!$，Stirling 展开给出：

$$\lceil \log_2(n!) \rceil \approx n \log_2 n - 1.44\, n$$

Timsort 在随机数据上达到该量级，在已有序或由少数有序段拼成的数据上接近 $\Theta(n)$，且保证稳定。

本地变量访问比全局变量快（`LOAD_FAST` 对比 `LOAD_GLOBAL` 字典查找）；把热循环里的模块属性绑定到局部变量是常见的微优化。但所有微优化都要服从 `timeit` 实测，不要凭直觉。

| 操作 | 平均复杂度 | 备注 |
| --- | --- | --- |
| `list.append` / `list.pop()` | $O(1)$ 均摊 | 尾部操作，遇扩容时一次性搬移 |
| `list.insert(0, x)` / `list.pop(0)` | $O(n)$ | 用 `deque` 替代 |
| `x in list` | $O(n)$ | 线性扫描 |
| `x in dict` / `x in set` | $O(1)$ 平均 | 最坏 $O(n)$，受哈希冲突影响 |
| `dict[k]` / `set.add` | $O(1)$ 平均 | 依赖 `__hash__` 与 `__eq__` |
| `heapq.heappush` / `heappop` | $O(\log n)$ | 小顶堆 |
| `sorted(seq)` | $O(n \log n)$ | Timsort 稳定，对近乎有序数据接近 $O(n)$ |
| `str.join(parts)` | $O(\text{总长度})$ | 优于循环 `+=` |

## typing 进阶：泛型、Protocol、TypedDict

Python 类型注解在运行时默认不校验，但它是静态检查（mypy / pyright）、IDE 补全与 API 契约的基础。

- **泛型**：`TypeVar('T')`、`class Box(Generic[T])`；3.12+ 可用 `def first[T](xs: list[T]) -> T:` 语法。`ParamSpec` 描述「参数列表原样转发」的装饰器类型；`Concatenate` 给参数列表前置固定参数；`TypeVarTuple` 支持变长元组泛型。
- **Protocol（结构化子类型）**：只描述「必须具备哪些方法」，任何满足形状的类都自动兼容，无需显式继承 —— 这正是鸭子类型的静态化表达。
- **TypedDict**：给字典规定键与值类型，适合配置字典与 JSON 载荷；`total=False` 让键全部可选，3.11+ 还有 `Required` / `NotRequired` 逐键控制。
- **其他常用**：`Literal['a', 'b']` 限定字面量；`Final` 禁止重绑定；`Annotated[int, '毫秒']` 附加元数据；`@overload` 为同一函数声明多组签名；`Self`（3.11+）标注返回实例自身；`ClassVar` 标注类变量。
- **协变 / 逆变**：只读容器应 `covariant=True`，只写容器应 `contravariant=True`；`list[T]` 在类型系统中是不变的，`Sequence[T]` 是协变的。
- `from __future__ import annotations` 让注解延迟求值（字符串化），避免前向引用报错并减少导入开销；只在类型检查时需要的导入放进 `if TYPE_CHECKING:` 块。

```python
from typing import Protocol, TypedDict, runtime_checkable

class Repository(Protocol):
    def get(self, key: str) -> dict | None: ...
    def put(self, key: str, value: dict) -> None: ...

@runtime_checkable
class Closable(Protocol):
    def close(self) -> None: ...

class Config(TypedDict, total=False):
    host: str
    port: int

def load(cfg: Config) -> str:
    return f"{cfg.get('host', '127.0.0.1')}:{cfg.get('port', 8000)}"

print(load({'port': 9000}))
```

`@runtime_checkable` 只支持 `isinstance` 检查方法是否存在，不检查签名；Protocol 的运行时检查性能有限，热路径避免使用。

## 常见坑

1. **定义 `__eq__` 却忘了 `__hash__`**：`__hash__` 被隐式置为 `None`，对象不可哈希；反过来，把可变对象作为 `dict` 键或放进 `set` 后再修改，会永久破坏查找。
2. **可变默认参数**：`def f(a=[])` 的默认列表在多次调用间共享。应写成 `def f(a=None): a = [] if a is None else a`。
3. **闭包晚绑定**：循环里创建的 `lambda: i` 共享同一个变量 `i`，调用时全部取到最后值。用 `lambda i=i: i` 或 `functools.partial` 固定当前值。
4. **用 `is` 比较值**：`is` 比较身份而非相等。小整数缓存（−5 到 256）与字符串驻留会让 `is` 偶然成立，掩盖 bug；只有与 `None` / `True` / `False` 比较时才推荐 `is`。
5. **裸 `except:` 吞掉 `KeyboardInterrupt` 与 `SystemExit`**（它们继承自 `BaseException` 而非 `Exception`）。精确捕获异常类型，必要时用 `except Exception` 并记录日志。
6. **在生成器 `finally` 里 `yield`**：`close()` 触发 `GeneratorExit`，再 `yield` 会抛 `RuntimeError`；生成器 `return` 的值只能通过 `StopIteration.value` 或 `yield from` 取到。
7. **遍历字典时修改字典**：`for k in d: del d[k]` 抛 `RuntimeError: dictionary changed size during iteration`。遍历 `list(d)` 副本或先收集待删键。
8. **在协程中调用阻塞函数**：`time.sleep`、同步 HTTP、同步文件读写会卡住整个事件循环，高并发下延迟雪崩。用 `asyncio.to_thread` 或异步库。
9. **以为多线程能加速 CPU 密集计算**：GIL 决定纯 Python 字节码只能串行，应换多进程、C 扩展或向量化。
10. **`__slots__` 子类没声明槽位**：子类实例重新获得 `__dict__`，内存优化失效；多继承时若多个基类都有非空槽位，布局冲突会直接报错。

## 自检清单

- □ 能说出 `len(obj)` 为什么绕过实例字典、在类型上查找 `__len__`
- □ 能写出同时实现 `__eq__` 与 `__hash__` 的不可变值对象，并解释 `__hash__ = None` 的后果
- □ 能区分可迭代对象与迭代器，能解释 `yield from` 的双向委托语义
- □ 能解释 GIL 何时释放，并给出 threading / multiprocessing / asyncio 的选型依据
- □ 能说明引用计数如何处理不了循环引用，以及分代 GC 的阈值含义
- □ 能用 `timeit` 与 `cProfile` 定位热点，并识别至少 5 种 $O(n^2)$ 写法
- □ 能写出 `Protocol` 与 `TypedDict`，并解释协变 / 逆变的方向
- □ 能逐条解释「常见坑」中 10 条各自的最小复现

## 延伸阅读

- Python 官方文档：*Data Model*、*The Python Standard Library — `asyncio` / `weakref` / `gc` / `itertools`*、*typing — Support for type hints*
- PEP 380（`yield from`）、PEP 484（类型提示）、PEP 544（Protocol）、PEP 589（TypedDict）、PEP 703（Free-threaded CPython）
- David Beazley, *Understanding the Python GIL*（PyCon 2010 演讲与讲稿）
- Luciano Ramalho, *Fluent Python*（2nd ed., 2022）：第 1–2 章（数据模型）、第 6 章（对象引用与可变性）、第 12 章（序列与协议）、第 17 章（迭代器与生成器）、第 21 章（异步编程）
- Brett Slatkin, *Effective Python*（2nd ed.）：第 1 章（Pythonic 思维）、第 7 章（协作与并发）、第 8 章（健壮性与性能）
