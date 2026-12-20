/**
 * 《Python 数据分析基础》专属交互图示
 *
 * 六个组件对应初学者最常踩的六类坑：
 *   1. 变量是标签不是盒子（赋值不复制）
 *   2. 嵌套列表的别名与浅/深拷贝
 *   3. 闭包捕获变量、生成器保存暂停状态
 *   4. 编码不一致导致乱码 / with 的异常安全关闭
 *   5. try / except / else / finally 的真实执行顺序
 *   6. 列表推导式 vs 生成器表达式的内存差异
 */

import { useMemo, useState } from 'react';
import './pro.css';
import './python.css';

/* ═══════════════════════════════════════════════════════════
   1. 变量、赋值与内存模型
   ═══════════════════════════════════════════════════════════ */

type MemObject = { id: string; addr: string; value: number[] };
type MemStep = {
  code: string;
  vars: Record<string, string>;
  objects: MemObject[];
  note: string;
};

const MEM_STEPS: MemStep[] = [
  {
    code: 'a = [1, 2, 3]',
    vars: { a: 'obj_1' },
    objects: [{ id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3] }],
    note: '先造列表对象 obj_1，再把名字标签 a 贴上去。变量本身不存数据。',
  },
  {
    code: 'b = a',
    vars: { a: 'obj_1', b: 'obj_1' },
    objects: [{ id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3] }],
    note: '没有复制！只是给同一个对象再贴一张标签 b。引用计数 1 → 2。',
  },
  {
    code: 'b.append(4)',
    vars: { a: 'obj_1', b: 'obj_1' },
    objects: [{ id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3, 4] }],
    note: 'append 原地修改 obj_1。a 和 b 看的是同一个对象，所以 a 也「变了」。',
  },
  {
    code: 'c = a',
    vars: { a: 'obj_1', b: 'obj_1', c: 'obj_1' },
    objects: [{ id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3, 4] }],
    note: '三张标签指向同一个对象，引用计数 3。',
  },
  {
    code: 'del b',
    vars: { a: 'obj_1', c: 'obj_1' },
    objects: [{ id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3, 4] }],
    note: 'del 只撕掉标签 b，对象还在（引用计数 2）。引用计数归零才会回收。',
  },
  {
    code: 'c = a.copy()\nc.append(5)',
    vars: { a: 'obj_1', c: 'obj_2' },
    objects: [
      { id: 'obj_1', addr: '0x7f2a', value: [1, 2, 3, 4] },
      { id: 'obj_2', addr: '0x8b10', value: [1, 2, 3, 4, 5] },
    ],
    note: 'copy() 造出 obj_2；改 c 只动 obj_2，a 完全不受影响。',
  },
];

export function PyMemoryDemo() {
  const [step, setStep] = useState(0);
  const cur = MEM_STEPS[step];
  const objectOf = (name: string) => cur.objects.find((o) => o.id === cur.vars[name]);
  const refCount = (id: string) => Object.values(cur.vars).filter((v) => v === id).length;

  const a = objectOf('a');
  const c = objectOf('c');
  const eq = a && c ? JSON.stringify(a.value) === JSON.stringify(c.value) : null;
  const same = a && c ? a.id === c.id : null;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 内存模型</span>
        <span className="pro-title">名字标签与对象：一次 append 为什么改了两个变量？</span>
      </div>

      <pre className="pro-code"><code>{cur.code}</code></pre>

      <div className="py-mem">
        <div className="py-names">
          {['a', 'b', 'c'].map((n) => (
            <div key={n} className={`py-name ${cur.vars[n] ? 'on' : ''}`}>
              <b>{n}</b>
              <span>{cur.vars[n] ? `→ ${cur.vars[n]}` : '未定义'}</span>
            </div>
          ))}
        </div>
        <div className="py-objs">
          {cur.objects.map((o) => (
            <div key={o.id} className="py-obj">
              <div className="py-obj-head"><b>{o.id}</b><span>id {o.addr}</span></div>
              <code>[{o.value.join(', ')}]</code>
              <div className="py-refs">引用计数 {refCount(o.id)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="py-controls">
        <button type="button" className="pro-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>← 上一步</button>
        <div className="py-dots">
          {MEM_STEPS.map((_, i) => (
            <button key={i} type="button" className={i === step ? 'on' : ''} onClick={() => setStep(i)}>{i + 1}</button>
          ))}
        </div>
        <button type="button" className="pro-btn" disabled={step === MEM_STEPS.length - 1} onClick={() => setStep((s) => Math.min(MEM_STEPS.length - 1, s + 1))}>下一步 →</button>
      </div>

      <div className="pro-kpis">
        <div className="pro-kpi"><span>a == c（比值）</span><b>{eq === null ? '—' : String(eq)}</b></div>
        <div className="pro-kpi"><span>a is c（比身份）</span><b>{same === null ? '—' : String(same)}</b></div>
        <div className="pro-kpi"><span>当前对象数</span><b>{cur.objects.length}</b></div>
      </div>

      <div className="pro-verdict">{cur.note}</div>

      <div className="pro-note">
        <b>一句话模型</b>：赋值 = 贴标签，不是复制盒子。要真正复制列表，写 <code>a.copy()</code> 或 <code>list(a)</code>；
        判断值是否相等用 <code>==</code>，<code>is</code> 只用于 <code>is None</code> 这类身份判断。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   2. 嵌套列表：别名、浅拷贝与深拷贝
   ═══════════════════════════════════════════════════════════ */

type CopyMode = 'alias' | 'shallow' | 'deep';
type CopyAction = 'inner' | 'outer' | 'rebind';

const COPY_MODES: { key: CopyMode; label: string; sub: string }[] = [
  { key: 'alias', label: 'b = a', sub: '别名：外层是同一个对象' },
  { key: 'shallow', label: 'b = a.copy()', sub: '浅拷贝：外层新的，内层共享' },
  { key: 'deep', label: 'b = copy.deepcopy(a)', sub: '深拷贝：里外都是新的' },
];

const COPY_ACTIONS: { key: CopyAction; label: string; code: string }[] = [
  { key: 'inner', label: '改内层', code: 'b[0].append(9)' },
  { key: 'outer', label: '加一行', code: 'b.append([5, 6])' },
  { key: 'rebind', label: '换首行', code: 'b[0] = [7]' },
];

function buildCopyGrid(mode: CopyMode, action: CopyAction) {
  const a = [[1, 2], [3, 4]];
  const b = mode === 'alias' ? a : mode === 'shallow' ? a.slice() : a.map((row) => [...row]);
  if (action === 'inner') b[0].push(9);
  if (action === 'outer') b.push([5, 6]);
  if (action === 'rebind') b[0] = [7];
  return { a, b };
}

export function PyNestedCopyDemo() {
  const [mode, setMode] = useState<CopyMode>('shallow');
  const [action, setAction] = useState<CopyAction>('inner');
  const { a, b } = buildCopyGrid(mode, action);
  const outerShared = a === b;
  const innerShared = a[0] === b[0];
  const aChanged = JSON.stringify(a) !== JSON.stringify([[1, 2], [3, 4]]);

  const grid = (label: string, rows: number[][], sharedOuter: boolean, sharedInner: boolean) => (
    <div className={`py-grid ${sharedOuter ? 'shared-outer' : ''}`}>
      <div className="py-grid-head"><b>{label}</b>{sharedOuter && <span>与另一个变量是同一个外层对象</span>}</div>
      {rows.map((row, i) => (
        <div key={i} className={`py-row ${i === 0 && sharedInner ? 'shared-inner' : ''}`}>
          <span className="py-row-idx">[{i}]</span>
          <span className="py-cell-box">[{row.join(', ')}]</span>
          {i === 0 && sharedInner && <em>内层同一个列表</em>}
        </div>
      ))}
    </div>
  );

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 拷贝语义</span>
        <span className="pro-title">[[0]*3]*3 的坑：为什么改一行，三行全变？</span>
      </div>

      <div className="pro-tabs">
        {COPY_MODES.map((m) => (
          <button key={m.key} type="button" className={`pro-tab ${mode === m.key ? 'active' : ''}`} onClick={() => setMode(m.key)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="py-sub">{COPY_MODES.find((m) => m.key === mode)?.sub}</div>

      <div className="py-copy-grid">
        {grid('a（原变量）', a, outerShared, innerShared)}
        {grid('b（副本变量）', b, outerShared, innerShared)}
      </div>

      <div className="py-action-row">
        <span>对 b 做一步操作：</span>
        {COPY_ACTIONS.map((act) => (
          <button key={act.key} type="button" className={`pro-switch ${action === act.key ? 'on' : ''}`} onClick={() => setAction(act.key)}>
            {act.code}
          </button>
        ))}
      </div>

      <div className={`pro-verdict ${aChanged ? 'bad' : 'good'}`}>
        {aChanged ? (
          <>
            <b>a 被改了</b>：<code>{COPY_ACTIONS.find((x) => x.key === action)?.code}</code> 顺着共享的
            {innerShared && !outerShared ? '内层列表' : '外层对象'}改了数据。分析脚本里直接改副本却污染原始 DataFrame，就是这一类。
          </>
        ) : (
          <>
            <b>a 没变</b>：当前拷贝方式把受影响的那一层隔开了。{mode === 'shallow' && action !== 'inner'
              ? '但注意：浅拷贝只隔离了外层，改内层元素仍然会波及 a。'
              : '需要彻底隔离时用 copy.deepcopy()。'}
          </>
        )}
      </div>

      <div className="pro-note">
        <b>重复口诀</b>：浅拷贝——<b>外层新、内层旧</b>；深拷贝——<b>里外全新建</b>。
        <code>[[0]*3]*3</code> 连浅拷贝都不是，它只是把同一个内层列表的引用复制了三份。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   3. 闭包与生成器
   ═══════════════════════════════════════════════════════════ */

const GEN_VALUES = [0, 10, 20];

export function PyScopeGeneratorDemo() {
  const [tab, setTab] = useState<'closure' | 'generator'>('closure');

  const [calls, setCalls] = useState<number[]>([]);
  const [gstep, setGstep] = useState(0);
  const count = calls.length;

  const resetClosure = () => setCalls([]);

  const callClosure = () => setCalls((list) => [...list, list.length + 1]);

  const gDone = gstep >= GEN_VALUES.length + 1;
  const gCurrent = gstep === 0 ? null : gstep <= GEN_VALUES.length ? GEN_VALUES[gstep - 1] : null;
  const gYielded = GEN_VALUES.slice(0, Math.min(gstep, GEN_VALUES.length));

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 作用域</span>
        <span className="pro-title">闭包记住的是变量，生成器记住的是停在哪一行</span>
      </div>

      <div className="pro-tabs">
        <button type="button" className={`pro-tab ${tab === 'closure' ? 'active' : ''}`} onClick={() => setTab('closure')}>闭包</button>
        <button type="button" className={`pro-tab ${tab === 'generator' ? 'active' : ''}`} onClick={() => setTab('generator')}>生成器 yield</button>
      </div>

      {tab === 'closure' ? (
        <>
          <pre className="pro-code"><code>{`def make_counter():
    count = 0            # 外层函数的局部变量
    def inc():
        nonlocal count   # 声明：要改外层绑定
        count += 1
        return count
    return inc

c = make_counter()`}</code></pre>

          <div className="py-closure">
            <div className="py-frame">
              <div className="py-frame-head">make_counter 的栈帧（函数已返回，仍被闭包引用）</div>
              <div className="py-cell-box">
                <span>cell: count</span>
                <b>{count}</b>
              </div>
            </div>
            <div className="py-arrow">↑ 被 inc 的 __closure__ 捕获</div>
            <div className="py-frame active">
              <div className="py-frame-head">inc 的栈帧（每次调用新建）</div>
              <div className="py-cell">nonlocal count → {count}</div>
            </div>
          </div>

          <div className="py-controls">
            <button type="button" className="pro-btn" onClick={callClosure}>调用 c()</button>
            <button type="button" className="pro-btn" onClick={resetClosure}>重置</button>
            <span className="py-inline">c.__closure__[0].cell_contents = {count}</span>
          </div>

          <div className="py-log">
            {calls.length ? calls.map((n, i) => <div key={i}>c() → {n}</div>) : <div className="dim">点「调用 c()」看闭包如何记住状态</div>}
          </div>

          <div className="pro-verdict">
            <b>闭包捕获的是变量绑定，不是值。</b>所以循环里创建的多个 lambda 会共享同一个循环变量，
            最后全部拿到末值；需要固化就写默认参数 <code>lambda v, i=i: ...</code>。
          </div>
        </>
      ) : (
        <>
          <pre className="pro-code"><code>{`def gen():
    for i in range(3):
        yield i * 10

g = gen()          # 此时函数体一行都没执行`}</code></pre>

          <div className="py-gen">
            <div className={`py-frame ${gDone ? '' : 'active'}`}>
              <div className="py-frame-head">g 的栈帧（暂停时局部变量完整保留）</div>
              <div className="py-cell">i = {gstep === 0 ? '未开始' : Math.min(gstep - 1, 2)}</div>
              <div className="py-cell">
                {gDone ? '已结束：StopIteration' : gCurrent === null ? '暂停在函数开头' : `暂停在 yield，交出 ${gCurrent}`}
              </div>
            </div>
            <div className="py-gen-out">
              <span>已产出</span>
              <b>{gYielded.length ? gYielded.join(', ') : '（无）'}</b>
            </div>
          </div>

          <div className="py-controls">
            <button type="button" className="pro-btn" disabled={gDone} onClick={() => setGstep((s) => s + 1)}>next(g)</button>
            <button type="button" className="pro-btn" onClick={() => setGstep(0)}>重置</button>
            <span className="py-inline">{gDone ? 'g 已耗尽：再次 next 抛 StopIteration' : '每按一次，函数从上次暂停处继续'}</span>
          </div>

          <div className="py-log">
            {gstep === 0 && <div className="dim">调用 gen() 只创建生成器对象，不执行函数体</div>}
            {GEN_VALUES.slice(0, Math.min(gstep, GEN_VALUES.length)).map((v, i) => <div key={i}>next(g) → {v}</div>)}
            {gDone && <div className="err">next(g) → StopIteration</div>}
          </div>

          <div className="pro-verdict">
            <b>生成器只能消费一次。</b>它不保存全部结果，只保存「执行到哪、局部变量是什么」。
            10GB 日志逐行统计不爆内存，靠的就是这一点；但要二次遍历必须重建生成器。
          </div>
        </>
      )}
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   4. 文件编码与 with 生命周期
   ═══════════════════════════════════════════════════════════ */

const ENCODINGS = [
  { key: 'utf8', label: 'UTF-8' },
  { key: 'gbk', label: 'GBK' },
] as const;
type Encoding = (typeof ENCODINGS)[number]['key'];

const TEXT_BYTES: Record<Encoding, number[]> = {
  utf8: [0xe4, 0xb8, 0xad, 0xe6, 0x96, 0x87],
  gbk: [0xd6, 0xd0, 0xce, 0xc4],
};

const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

export function PyFileEncodingDemo() {
  const [writeEnc, setWriteEnc] = useState<Encoding>('utf8');
  const [readEnc, setReadEnc] = useState<Encoding>('utf8');
  const [throwErr, setThrowErr] = useState(false);
  const [wstep, setWstep] = useState(0);

  const bytes = TEXT_BYTES[writeEnc];
  const decoded = useMemo(() => {
    if (writeEnc === readEnc) return { ok: true as const, text: '中文' };
    if (writeEnc === 'utf8') return { ok: true as const, text: '涓枃', mojibake: true };
    return {
      ok: false as const,
      error: "UnicodeDecodeError: 'utf-8' codec can't decode bytes in position 0-1: invalid continuation byte",
    };
  }, [writeEnc, readEnc]);

  const wSteps = [
    { mark: 'open', text: 'open("out.txt", "w", encoding="utf-8")', log: '文件句柄：已打开（内容被清空）' },
    { mark: 'write', text: 'f.write("中文")', log: '文件句柄：已打开，写入 2 个字符' },
    throwErr
      ? { mark: 'error', text: 'raise RuntimeError("磁盘写满")', log: '文件句柄：仍然打开（危险！）' }
      : { mark: 'body', text: '代码块正常结束', log: '文件句柄：仍然打开' },
    {
      mark: 'exit',
      text: 'with 自动调用 __exit__ → f.close()',
      log: throwErr ? '文件句柄：已关闭；异常继续向上抛' : '文件句柄：已关闭；数据已刷盘',
    },
  ];
  const curW = wSteps[Math.min(wstep, wSteps.length - 1)];
  const closed = wstep >= wSteps.length - 1;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 文件与编码</span>
        <span className="pro-title">同样的字节，换一本字典就是乱码；with 是自动关门器</span>
      </div>

      <div className="py-file-block">
        <h4>① 编码：写进去的字节，读的时候必须用同一本字典</h4>
        <div className="py-switch-groups">
          <div className="py-switch-row">
            <span>写入编码</span>
            {ENCODINGS.map((e) => (
              <button key={e.key} type="button" className={`pro-switch ${writeEnc === e.key ? 'on' : ''}`} onClick={() => setWriteEnc(e.key)}>{e.label}</button>
            ))}
          </div>
          <div className="py-switch-row">
            <span>读取编码</span>
            {ENCODINGS.map((e) => (
              <button key={e.key} type="button" className={`pro-switch ${readEnc === e.key ? 'on' : ''}`} onClick={() => setReadEnc(e.key)}>{e.label}</button>
            ))}
          </div>
        </div>

        <div className="py-bytes">
          <span className="py-bytes-label">磁盘上的 {bytes.length} 个字节</span>
          <div className="py-bytes-row">
            {bytes.map((b, i) => <code key={i} className={b >= 0x80 ? 'hi' : ''}>{hex(b)}</code>)}
          </div>
        </div>

        <div className={`py-decode ${decoded.ok ? (decoded.mojibake ? 'warn' : 'ok') : 'err'}`}>
          {decoded.ok ? (
            <>
              <b>{decoded.mojibake ? '能解码，但是乱码：' : '解码成功：'}</b>
              <span className="py-decode-text">{decoded.text}</span>
              {decoded.mojibake && <em>GBK 把 UTF-8 的字节按两两一组硬解，字形对不上——这就是「锟斤拷」类乱码的来源。</em>}
            </>
          ) : (
            <>
              <b>解码失败：</b>
              <code>{decoded.error}</code>
            </>
          )}
        </div>

        <div className="pro-note">
          <b>结论</b>：中文文本优先统一 UTF-8；读 CSV 给 Excel 用时写 <code>utf-8-sig</code>（带 BOM），
          读文件显式写 <code>encoding="utf-8"</code>。用 <code>errors="ignore"</code> 能跑通，但意味着静默丢数据。
        </div>
      </div>

      <div className="py-file-block">
        <h4>② with：哪怕代码块里炸了，门也一定关上</h4>
        <div className="py-switch-row">
          <span>模拟</span>
          <button type="button" className={`pro-switch ${throwErr ? 'on' : ''}`} onClick={() => { setThrowErr((v) => !v); setWstep(0); }}>
            {throwErr ? '写入时抛异常' : '正常写入'}
          </button>
          <span className={`py-handle ${closed ? 'closed' : 'open'}`}>{closed ? '句柄已关闭' : '句柄打开中'}</span>
        </div>

        <div className="py-wflow">
          {wSteps.map((s, i) => (
            <div key={s.mark} className={`py-wstep ${i === wstep ? 'active' : ''} ${i < wstep ? 'done' : ''} ${s.mark === 'error' ? 'bad' : ''}`}>
              <span>{i + 1}</span>
              <div><b>{s.text}</b><em>{s.log}</em></div>
            </div>
          ))}
        </div>

        <div className="py-controls">
          <button type="button" className="pro-btn" disabled={wstep === 0} onClick={() => setWstep((s) => Math.max(0, s - 1))}>← 上一步</button>
          <button type="button" className="pro-btn" disabled={wstep === wSteps.length - 1} onClick={() => setWstep((s) => Math.min(wSteps.length - 1, s + 1))}>下一步 →</button>
          <span className="py-inline">{curW.text}</span>
        </div>

        <div className={`pro-verdict ${throwErr ? 'warn' : 'good'}`}>
          <b>{throwErr ? '异常路径' : '正常路径'}</b>：
          {throwErr
            ? '代码块抛异常 → __exit__ 仍会执行 → 文件关闭 → 异常继续向上传播。没有 with 的写法会跳过 close，Windows 上文件被锁就是这么来的。'
            : '代码块结束 → __exit__ 关闭文件 → 数据刷盘。所以 with 不是语法糖，而是异常安全的资源管理协议。'}
        </div>
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   5. try / except / else / finally 执行顺序
   ═══════════════════════════════════════════════════════════ */

type ExcMark = 'try' | 'except' | 'else' | 'finally' | 'crash' | 'done';
type ExcStep = { mark: ExcMark; stack: string[]; line: string; log: string[] };

const EXC_CASES: { key: string; label: string; code: string; steps: ExcStep[] }[] = [
  {
    key: 'ok',
    label: '正常路径',
    code: `try:
    data = load()        # 成功
except ValueError as e:
    data = {}
else:
    print("写入缓存")
finally:
    print("释放连接")`,
    steps: [
      { mark: 'try', stack: ['main', 'load', 'parse'], line: 'load → parse 全部成功返回', log: [] },
      { mark: 'else', stack: ['main'], line: 'try 没有异常，进入 else', log: ['写入缓存'] },
      { mark: 'finally', stack: ['main'], line: 'finally 无条件执行', log: ['写入缓存', '释放连接'] },
      { mark: 'done', stack: ['main'], line: '函数正常返回', log: ['写入缓存', '释放连接'] },
    ],
  },
  {
    key: 'caught',
    label: 'ValueError 被捕获',
    code: `try:
    data = load()        # 抛 ValueError
except ValueError as e:
    data = {}
else:
    print("写入缓存")     # 跳过
finally:
    print("释放连接")`,
    steps: [
      { mark: 'try', stack: ['main', 'load', 'parse'], line: 'parse 抛出 ValueError("缺 id 字段")', log: [] },
      { mark: 'except', stack: ['main'], line: '异常沿栈上抛，在 main 被 except ValueError 接住', log: ['修复分支：data = {}'] },
      { mark: 'finally', stack: ['main'], line: 'else 被跳过；finally 仍执行', log: ['修复分支：data = {}', '释放连接'] },
      { mark: 'done', stack: ['main'], line: '程序继续执行后续代码', log: ['修复分支：data = {}', '释放连接'] },
    ],
  },
  {
    key: 'uncaught',
    label: '没写 except',
    code: `try:
    data = load()        # 抛 ValueError
finally:
    print("释放连接")

print("这行不会执行")`,
    steps: [
      { mark: 'try', stack: ['main', 'load', 'parse'], line: 'parse 抛出 ValueError', log: [] },
      { mark: 'finally', stack: ['main', 'load'], line: '没有匹配的 except，先执行 finally', log: ['释放连接'] },
      { mark: 'crash', stack: [], line: '异常继续上抛到顶层 → 打印 traceback → 进程退出', log: ['释放连接', 'Traceback (most recent call last): ...', 'ValueError: 缺 id 字段'] },
    ],
  },
  {
    key: 'bare',
    label: '裸 except 吞掉 Ctrl+C',
    code: `while True:
    try:
        work()
    except:              # 连 KeyboardInterrupt 也吞
        pass`,
    steps: [
      { mark: 'try', stack: ['main', 'work'], line: '用户按下 Ctrl+C → 抛 KeyboardInterrupt', log: [] },
      { mark: 'except', stack: ['main'], line: '裸 except 连 KeyboardInterrupt 一起捕获', log: ['（异常被静默丢弃）'] },
      { mark: 'done', stack: ['main', 'work'], line: '循环继续，用户无法终止进程', log: ['（异常被静默丢弃）', '再次进入 work() ...'] },
    ],
  },
];

export function PyExceptionFlowDemo() {
  const [caseKey, setCaseKey] = useState('caught');
  const [step, setStep] = useState(0);
  const cur = EXC_CASES.find((c) => c.key === caseKey) ?? EXC_CASES[0];
  const curStep = cur.steps[Math.min(step, cur.steps.length - 1)];
  const pick = (key: string) => {
    setCaseKey(key);
    setStep(0);
  };

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 异常控制流</span>
        <span className="pro-title">try / except / else / finally：到底谁先执行？</span>
      </div>

      <div className="pro-tabs">
        {EXC_CASES.map((c) => (
          <button key={c.key} type="button" className={`pro-tab ${caseKey === c.key ? 'active' : ''}`} onClick={() => pick(c.key)}>{c.label}</button>
        ))}
      </div>

      <div className="py-exc">
        <pre className="pro-code"><code>{cur.code}</code></pre>

        <div className="py-exc-right">
          <div className="py-blocks">
            {(['try', 'except', 'else', 'finally'] as ExcMark[]).map((b) => (
              <div key={b} className={`py-block ${curStep.mark === b ? 'active' : ''}`}>
                {b}
                {curStep.mark === b && <span>执行中</span>}
              </div>
            ))}
          </div>

          <div className="py-stack">
            <span className="py-stack-label">调用栈</span>
            {curStep.stack.length ? curStep.stack.map((f, i) => <code key={f + i}>{f}()</code>) : <em>（已退栈）</em>}
          </div>
        </div>
      </div>

      <div className="py-controls">
        <button type="button" className="pro-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>← 上一步</button>
        <div className="py-dots">
          {cur.steps.map((_, i) => <button key={i} type="button" className={i === step ? 'on' : ''} onClick={() => setStep(i)}>{i + 1}</button>)}
        </div>
        <button type="button" className="pro-btn" disabled={step === cur.steps.length - 1} onClick={() => setStep((s) => Math.min(cur.steps.length - 1, s + 1))}>下一步 →</button>
      </div>

      <div className="py-terminal">
        <div className="py-terminal-head">{curStep.mark === 'crash' ? '终端（异常退出）' : '终端输出'}</div>
        {curStep.log.length ? curStep.log.map((l, i) => <div key={i} className={l.startsWith('Traceback') || l.startsWith('ValueError') ? 'err' : ''}>{l}</div>) : <div className="dim">（暂无输出）</div>}
      </div>

      <div className={`pro-verdict ${curStep.mark === 'crash' || caseKey === 'bare' ? 'warn' : 'good'}`}>{curStep.line}</div>

      <div className="pro-note">
        <b>四段职责</b>：try 放危险、except 接得住、else 放成功、finally 管清理。
        永远不要写裸 <code>except:</code>；接不住的异常让它在栈上继续走，并记得 <code>raise ... from e</code> 保留病因。
      </div>
    </figure>
  );
}

/* ═══════════════════════════════════════════════════════════
   6. 列表推导式 vs 生成器表达式
   ═══════════════════════════════════════════════════════════ */

const LAZY_DATA = [1, 2, 3, 4, 5, 6, 7, 8];
const LAZY_RESULTS = LAZY_DATA.filter((x) => x % 2 === 1).map((x) => x * x);

export function PyLazyDemo() {
  const [mode, setMode] = useState<'list' | 'gen'>('gen');
  const [pos, setPos] = useState(0);
  const done = pos >= LAZY_RESULTS.length;
  const shown = mode === 'list' ? LAZY_RESULTS : LAZY_RESULTS.slice(0, pos);
  const produced = mode === 'list' ? LAZY_RESULTS.length : pos;

  return (
    <figure className="pro-diagram">
      <div className="pro-head">
        <span className="pro-badge">交互 · 惰性求值</span>
        <span className="pro-title">方括号与圆括号：同样的结果，内存差一个数量级</span>
      </div>

      <div className="pro-tabs">
        <button type="button" className={`pro-tab ${mode === 'list' ? 'active' : ''}`} onClick={() => { setMode('list'); setPos(0); }}>[x*x for x in data]</button>
        <button type="button" className={`pro-tab ${mode === 'gen' ? 'active' : ''}`} onClick={() => { setMode('gen'); setPos(0); }}>(x*x for x in data)</button>
      </div>

      <div className="py-lazy">
        <div className="py-lazy-data">
          <span>data</span>
          {LAZY_DATA.map((x, i) => {
            const consumed = mode === 'gen' ? i <= (pos - 1) * 2 : true;
            const current = mode === 'gen' && !done && i === pos * 2 - 1;
            return <code key={x} className={`${consumed ? 'dim' : ''} ${current ? 'active' : ''}`}>{x}</code>;
          })}
        </div>

        <div className="py-lazy-arrow">过滤偶数 → 求平方 → 产出</div>

        <div className="py-lazy-out">
          <span>结果</span>
          {shown.length ? shown.map((v) => <code key={v}>{v}</code>) : <em>还没有消费，一个元素都没算</em>}
          {done && mode === 'gen' && <em className="ok">生成器已耗尽</em>}
        </div>
      </div>

      <div className="py-controls">
        {mode === 'gen' ? (
          <>
            <button type="button" className="pro-btn" disabled={done} onClick={() => setPos((p) => p + 1)}>next(g)</button>
            <button type="button" className="pro-btn" onClick={() => setPos(LAZY_RESULTS.length)}>sum(g) 一次消费</button>
            <button type="button" className="pro-btn" onClick={() => setPos(0)}>重置</button>
          </>
        ) : (
          <span className="py-inline">列表推导立即算完并全部存进内存，无法「算到一半」。</span>
        )}
      </div>

      <div className="py-membar">
        <div className="py-membar-track">
          <i style={{ width: mode === 'list' ? '100%' : '12%' }} />
        </div>
        <span>
          {mode === 'list' ? (
            <>当前驻留元素：<b>{LAZY_RESULTS.length}</b> / {LAZY_RESULTS.length}</>
          ) : (
            <>当前驻留元素：<b>1</b>（已产出 {produced}/{LAZY_RESULTS.length}，生成器只保留状态）</>
          )}
        </span>
      </div>

      <div className="pro-verdict good">
        <b>{mode === 'list' ? '立即求值' : '惰性求值'}</b>：
        {mode === 'list'
          ? '方括号先建完整列表再交给下游，元素越多内存越高。适合需要反复遍历、索引、len 的场景。'
          : '圆括号返回生成器，每 next 一次才处理一个元素。sum / any / all / max 直接消费时，内存与数据量无关；但它只能遍历一次。'}
      </div>

      <div className="pro-note">
        <b>数据管道写法</b>：<code>sum(x * x for x in rows if x &gt; 0)</code> 不需要中间列表，
        几百 MB 的日志也能边读边算。反过来，如果下游要多次遍历，就老实用列表，不要为了「省内存」把生成器用两遍。
      </div>
    </figure>
  );
}
