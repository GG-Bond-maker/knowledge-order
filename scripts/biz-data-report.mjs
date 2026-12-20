/**
 * 生成《电商增长分析实战》数据集的体检报告，用于校准课程中的数字。
 * 用法：node scripts/biz-data-report.mjs
 */
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = join(root, '.tmp-biz');
mkdirSync(tmp, { recursive: true });
const outFile = join(tmp, 'biz.mjs');

await build({
  entryPoints: [join(root, 'src/engine/bizData.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
  logLevel: 'error',
});

const { buildBizData } = await import(pathToFileURL(outFile).href);
const { users, orders, traffic, campaigns } = buildBizData();

const money = (n) => '¥' + Math.round(n).toLocaleString('en-US');
const pct = (n) => (n * 100).toFixed(2) + '%';

console.log('\n=== 规模 ===');
console.log({ users: users.length, orders: orders.length, traffic: traffic.length, campaigns: campaigns.length });
console.log('date range', orders[0].order_date, '~', orders[orders.length - 1].order_date);

const done = orders.filter((o) => o.status === '已完成');
const gmv = done.reduce((s, o) => s + o.amount, 0);
console.log('completed orders', done.length, 'GMV', money(gmv), 'AOV', money(gmv / done.length));
console.log('status mix', Object.fromEntries(['已完成', '已取消', '已退款', '待支付'].map((s) => [s, orders.filter((o) => o.status === s).length])));

const byMonth = new Map();
for (const o of done) {
  const m = o.order_date.slice(0, 7);
  const cur = byMonth.get(m) ?? { n: 0, gmv: 0 };
  cur.n += 1;
  cur.gmv += o.amount;
  byMonth.set(m, cur);
}
console.log('\n=== 月度 GMV / 订单 ===');
const months = [...byMonth.keys()].sort();
for (let i = 0; i < months.length; i += 1) {
  const m = months[i];
  const v = byMonth.get(m);
  const prev = i ? byMonth.get(months[i - 1]).gmv : null;
  const mom = prev ? ((v.gmv - prev) / prev) * 100 : null;
  console.log(m, 'GMV', money(v.gmv), 'orders', v.n, 'MoM', mom === null ? '-' : (mom >= 0 ? '+' : '') + mom.toFixed(1) + '%');
}

console.log('\n=== 渠道（2024 全年，已完成）===');
for (const ch of ['自然流量', '信息流投放', '私域', '搜索']) {
  const rows = done.filter((o) => o.order_date >= '2024-01-01' && o.channel === ch);
  const g = rows.reduce((s, o) => s + o.amount, 0);
  console.log(ch, 'orders', rows.length, 'GMV', money(g), 'AOV', rows.length ? money(g / rows.length) : '-');
}

console.log('\n=== 2024 分渠道月度支付转化率（paid_orders / uv）===');
for (const ch of ['自然流量', '信息流投放', '私域', '搜索']) {
  const line = [];
  for (let m = 1; m <= 12; m += 1) {
    const mm = `2024-${String(m).padStart(2, '0')}`;
    const rows = traffic.filter((t) => t.channel === ch && t.date.startsWith(mm));
    const uv = rows.reduce((s, t) => s + t.uv, 0);
    const paid = rows.reduce((s, t) => s + t.paid_orders, 0);
    line.push(`${mm.slice(5)}:${(paid / uv * 100).toFixed(2)}%`);
  }
  console.log(ch.padEnd(6), line.join(' '));
}

console.log('\n=== 2024 年 7 vs 8 月（信息流投放）===');
for (const mm of ['2024-07', '2024-08', '2024-09']) {
  const rows = traffic.filter((t) => t.channel === '信息流投放' && t.date.startsWith(mm));
  const uv = rows.reduce((s, t) => s + t.uv, 0);
  const paid = rows.reduce((s, t) => s + t.paid_orders, 0);
  const g = rows.reduce((s, t) => s + t.gmv, 0);
  console.log(mm, 'uv', uv.toLocaleString(), 'paid', paid, 'CVR', pct(paid / uv), 'GMV', money(g));
}

console.log('\n=== 漏斗（2024，各渠道累计）===');
for (const ch of ['自然流量', '信息流投放', '私域', '搜索']) {
  const rows = traffic.filter((t) => t.channel === ch && t.date >= '2024-01-01');
  const sum = (k) => rows.reduce((s, t) => s + t[k], 0);
  console.log(ch.padEnd(6), {
    uv: sum('uv').toLocaleString(),
    visits: sum('visits').toLocaleString(),
    detail: sum('detail_views').toLocaleString(),
    cart: sum('add_carts').toLocaleString(),
    checkout: sum('checkouts').toLocaleString(),
    paid: sum('paid_orders').toLocaleString(),
    cvr: pct(sum('paid_orders') / sum('uv')),
    cartRate: pct(sum('add_carts') / sum('visits')),
    payRate: pct(sum('paid_orders') / sum('checkouts')),
  });
}

console.log('\n=== 新老客（2024）===');
const firstOrder = new Map();
for (const o of orders) {
  if (!firstOrder.has(o.user_id)) firstOrder.set(o.user_id, o.order_date);
}
let newN = 0, newG = 0, oldN = 0, oldG = 0;
for (const o of done.filter((x) => x.order_date >= '2024-01-01')) {
  if (firstOrder.get(o.user_id) === o.order_date) { newN += 1; newG += o.amount; } else { oldN += 1; oldG += o.amount; }
}
console.log({ newN, newAov: (newG / newN).toFixed(1), oldN, oldAov: (oldG / oldN).toFixed(1), newGmvShare: pct(newG / (newG + oldG)) });

console.log('\n=== 品类（2024，GMV 占比）===');
const cat = new Map();
for (const o of done.filter((x) => x.order_date >= '2024-01-01')) cat.set(o.category, (cat.get(o.category) ?? 0) + o.amount);
for (const [k, v] of [...cat.entries()].sort((a, b) => b[1] - a[1])) console.log(k, money(v), pct(v / [...cat.values()].reduce((a, b) => a + b, 0)));

console.log('\n=== 城市（2024 GMV）===');
const city = new Map();
const userCity = new Map(users.map((u) => [u.user_id, u.city]));
for (const o of done.filter((x) => x.order_date >= '2024-01-01')) {
  const c = userCity.get(o.user_id);
  city.set(c, (city.get(c) ?? 0) + o.amount);
}
for (const [k, v] of [...city.entries()].sort((a, b) => b[1] - a[1])) console.log(k, money(v));

console.log('\n=== 首单用户 & 复购 ===');
console.log('users with >=1 order', firstOrder.size, 'repeat rate', pct([...firstOrder.values()].length ? [...new Set(orders.map((o) => o.user_id))].filter((id) => orders.filter((o) => o.user_id === id).length > 1).length / firstOrder.size : 0));

console.log('\n=== 2024 月度 cohort D30（注册后 30 天内下第二单）===');
for (let m = 1; m <= 9; m += 1) {
  const mm = `2024-${String(m).padStart(2, '0')}`;
  const cohort = users.filter((u) => u.signup_date.startsWith(mm));
  let retained = 0;
  for (const u of cohort) {
    const first = orders.find((o) => o.user_id === u.user_id);
    if (!first) continue;
    const firstMs = Date.parse(first.order_date);
    const hasSecond = orders.some((o) => o.user_id === u.user_id && o.order_id !== first.order_id && Date.parse(o.order_date) - firstMs <= 30 * 86400000);
    if (hasSecond) retained += 1;
  }
  console.log(mm, 'cohort', cohort.length, 'D30 repeat', cohort.length ? pct(retained / cohort.length) : '-');
}

console.log('\n=== 杭州 DID（2024，按月人均已完成订单）===');
for (let m = 1; m <= 12; m += 1) {
  const mm = `2024-${String(m).padStart(2, '0')}`;
  const hzUsers = users.filter((u) => u.city === '杭州').length;
  const otherUsers = users.filter((u) => u.city !== '杭州').length;
  const hz = done.filter((o) => o.order_date.startsWith(mm) && userCity.get(o.user_id) === '杭州').length;
  const other = done.filter((o) => o.order_date.startsWith(mm) && userCity.get(o.user_id) !== '杭州').length;
  console.log(mm, '杭州/千人', ((hz / hzUsers) * 1000).toFixed(1), '其他/千人', ((other / otherUsers) * 1000).toFixed(1));
}

console.log('\n=== RFM 分层（2024-12-31 快照，已完成订单）===');
const snap = Date.parse('2024-12-31');
const rfm = new Map();
for (const o of done) {
  const cur = rfm.get(o.user_id) ?? { r: 0, f: 0, m: 0 };
  const days = Math.round((snap - Date.parse(o.order_date)) / 86400000);
  if (days <= 90) cur.r += 1;
  cur.f += 1;
  cur.m += o.amount;
  rfm.set(o.user_id, cur);
}
const seg = (x) => `${x.r >= 1 ? 'R高' : 'R低'}/${x.f >= 2 ? 'F高' : 'F低'}/${x.m >= 500 ? 'M高' : 'M低'}`;
const segCount = new Map();
for (const v of rfm.values()) segCount.set(seg(v), (segCount.get(seg(v)) ?? 0) + 1);
console.log(Object.fromEntries([...segCount.entries()].sort((a, b) => b[1] - a[1])));
console.log('paying users', rfm.size);

rmSync(tmp, { recursive: true, force: true });
