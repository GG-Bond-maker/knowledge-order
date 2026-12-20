/**
 * 《电商增长分析实战》配套数据集（确定性生成，浏览器内零网络依赖）。
 *
 * 业务背景：家居生活品牌「拾光优选」2023-01-01 ~ 2024-12-31 的经营数据。
 * 四张表：
 *   users        用户表（注册渠道、城市、设备、会员等级）
 *   orders       订单事实表（状态、渠道、品类、金额、成本、优惠、活动）
 *   traffic      流量漏斗日表（分渠道 UV → 访问 → 详情 → 加购 → 结算 → 支付）
 *   campaigns    活动表（周期、预算、目标人群）
 *
 * 数据里刻意埋了真实业务会遇到的几个故事：
 *   1. 2024-08 信息流投放落地页故障，支付转化率腰斩，GMV 环比转负；
 *   2. 2024-03 之后注册的用户，新手引导改版后留存提升；
 *   3. 2024-07-01 杭州试点「极速退款」，复购率相对其他城市抬升（DID 素材）；
 *   4. 大促日流量与订单脉冲、取消/退款/待支付等脏数据。
 *
 * 同一份数据同时供 Python 与 SQL 使用：JS 生成 → CSV / INSERT 两种序列化，
 * 保证学员在 pandas 与 SQL 里看到的是同一批行。
 */

/* ─────────────────────────── 类型 ─────────────────────────── */

export interface BizUserRow {
  user_id: number;
  signup_date: string;
  channel: string;
  city: string;
  device: string;
  member_level: string | null;
  is_paid_member: number;
}

export interface BizOrderRow {
  order_id: number;
  user_id: number;
  order_date: string;
  order_time: string;
  status: string;
  channel: string | null;
  device: string;
  category: string;
  items_count: number;
  amount: number;
  discount_amount: number;
  cost: number;
  coupon_code: string | null;
  campaign_id: string | null;
}

export interface BizTrafficRow {
  date: string;
  channel: string;
  uv: number;
  visits: number;
  detail_views: number;
  add_carts: number;
  checkouts: number;
  paid_orders: number;
  gmv: number;
}

export interface BizSpendRow {
  month: string;
  channel: string;
  spend: number;
}

export interface BizCampaignRow {
  campaign_id: string;
  name: string;
  type: string;
  start_date: string;
  end_date: string;
  budget: number;
  channel: string;
  target_segment: string;
}

export interface BizData {
  users: BizUserRow[];
  orders: BizOrderRow[];
  traffic: BizTrafficRow[];
  spend: BizSpendRow[];
  campaigns: BizCampaignRow[];
}

/* ─────────────────────────── 基础工具 ─────────────────────────── */

const DAY_MS = 86_400_000;
const START_MS = Date.UTC(2023, 0, 1);
const N_DAYS = 731; // 2023-01-01 ~ 2024-12-31

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

function pick<T>(rng: Rng, items: readonly (readonly [T, number])[]): T {
  let r = rng();
  for (const [value, weight] of items) {
    r -= weight;
    if (r <= 0) return value;
  }
  return items[items.length - 1][0];
}

const DATES: string[] = [];
const MONTHS: string[] = [];
const WEEKDAYS: number[] = [];
for (let i = 0; i < N_DAYS; i += 1) {
  const d = new Date(START_MS + i * DAY_MS);
  const iso = d.toISOString().slice(0, 10);
  DATES.push(iso);
  MONTHS.push(iso.slice(0, 7));
  WEEKDAYS.push(d.getUTCDay());
}

function dayIndex(iso: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - START_MS) / DAY_MS);
}

const CHANNELS = [
  ['自然流量', 0.38],
  ['信息流投放', 0.32],
  ['私域', 0.18],
  ['搜索', 0.12],
] as const;

const CITIES = [
  ['杭州', 0.18],
  ['上海', 0.15],
  ['北京', 0.14],
  ['深圳', 0.12],
  ['广州', 0.1],
  ['成都', 0.08],
  ['武汉', 0.07],
  ['西安', 0.06],
  ['南京', 0.05],
  ['其他', 0.05],
] as const;

const DEVICES = [
  ['iOS', 0.45],
  ['Android', 0.4],
  ['Web', 0.15],
] as const;

const MEMBER_LEVELS = [
  ['普通', 0.6],
  ['银卡', 0.27],
  ['金卡', 0.11],
  ['黑卡', 0.02],
] as const;

const CATEGORIES = [
  ['家居', 0.3],
  ['数码', 0.22],
  ['服饰', 0.2],
  ['食品', 0.18],
  ['美妆', 0.1],
] as const;

const CATEGORY_PRICE: Record<string, number> = { 家居: 159, 数码: 429, 服饰: 219, 食品: 99, 美妆: 189 };
const CATEGORY_COST: Record<string, number> = { 家居: 0.52, 数码: 0.68, 服饰: 0.45, 食品: 0.58, 美妆: 0.4 };

/** 大促 / 节假日对「下单概率」的乘数 */
function seasonFactor(day: number): number {
  const iso = DATES[day];
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  let f = 1;
  const wd = WEEKDAYS[day];
  if (wd === 5 || wd === 6 || wd === 0) f *= 1.12;
  if (m === 1 && d <= 7) f *= 1.08;
  if (m === 2 && d >= 5 && d <= 17) f *= 0.55; // 春节
  if (m === 5 && d <= 5) f *= 1.35;
  if (m === 6 && d >= 14 && d <= 20) f *= 2.3; // 618
  if (m === 9 && d >= 5 && d <= 10) f *= 1.85; // 99
  if (m === 11 && d >= 1 && d <= 11) f *= 2.6; // 双11
  if (m === 12 && d >= 9 && d <= 12) f *= 1.7; // 双12
  if (d === 10 || d === 20) f *= 1.15; // 发薪日
  return f;
}

/** 大促 / 节假日对「流量」的乘数（与下单乘数不同步，制造转化率波动） */
function trafficFactor(day: number): number {
  const iso = DATES[day];
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  let f = 1;
  const wd = WEEKDAYS[day];
  if (wd === 5 || wd === 6 || wd === 0) f *= 1.08;
  if (m === 2 && d >= 5 && d <= 17) f *= 0.7;
  if (m === 6 && d >= 12 && d <= 20) f *= 1.5;
  if (m === 9 && d >= 3 && d <= 10) f *= 1.4;
  if (m === 11 && d >= 1 && d <= 11) f *= 1.65;
  if (m === 12 && d >= 8 && d <= 12) f *= 1.35;
  return f;
}

const CAMPAIGNS: BizCampaignRow[] = [
  { campaign_id: 'C2023S11', name: '2023 双11', type: '大促', start_date: '2023-11-01', end_date: '2023-11-11', budget: 60000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C2023S12', name: '2023 双12', type: '大促', start_date: '2023-12-09', end_date: '2023-12-12', budget: 20000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C2024NY', name: '2024 年货节', type: '节日', start_date: '2024-01-15', end_date: '2024-01-28', budget: 18000, channel: '自然流量', target_segment: '家庭用户' },
  { campaign_id: 'C202438', name: '2024 三八节', type: '节日', start_date: '2024-03-05', end_date: '2024-03-08', budget: 15000, channel: '私域', target_segment: '女性用户' },
  { campaign_id: 'C202451', name: '2024 五一焕新', type: '节日', start_date: '2024-05-01', end_date: '2024-05-05', budget: 25000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C2024618', name: '2024 618 年中大促', type: '大促', start_date: '2024-06-14', end_date: '2024-06-20', budget: 80000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C2024818', name: '2024 818 七夕礼遇', type: '节日', start_date: '2024-08-16', end_date: '2024-08-20', budget: 22000, channel: '信息流投放', target_segment: '年轻情侣' },
  { campaign_id: 'C202499', name: '2024 99 划算节', type: '大促', start_date: '2024-09-05', end_date: '2024-09-10', budget: 50000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C20241001', name: '2024 国庆出游季', type: '节日', start_date: '2024-10-01', end_date: '2024-10-07', budget: 20000, channel: '自然流量', target_segment: '出行人群' },
  { campaign_id: 'C2024S11', name: '2024 双11', type: '大促', start_date: '2024-11-01', end_date: '2024-11-11', budget: 120000, channel: '信息流投放', target_segment: '全量用户' },
  { campaign_id: 'C2024S12', name: '2024 双12', type: '大促', start_date: '2024-12-09', end_date: '2024-12-12', budget: 35000, channel: '信息流投放', target_segment: '全量用户' },
];

function campaignOf(day: number): string | null {
  const iso = DATES[day];
  for (const c of CAMPAIGNS) {
    if (iso >= c.start_date && iso <= c.end_date) return c.campaign_id;
  }
  return null;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/* ─────────────────────────── 生成器 ─────────────────────────── */

let cache: BizData | null = null;

export function buildBizData(): BizData {
  if (cache) return cache;

  const userRng = mulberry32(20240618);
  const orderRng = mulberry32(20240701);
  const amountRng = mulberry32(20241111);
  const statusRng = mulberry32(20240808);
  const trafficRng = mulberry32(20240909);

  /* 1. 用户 */
  const users: BizUserRow[] = [];
  interface SimUser extends BizUserRow {
    activity: number;
    signupDay: number;
    cohortLift: number;
  }
  const simUsers: SimUser[] = [];
  const N_USERS = 6000;

  for (let i = 0; i < N_USERS; i += 1) {
    const signupDay = Math.floor(Math.pow(userRng(), 0.7) * N_DAYS);
    const channel = pick(userRng, CHANNELS);
    const city = pick(userRng, CITIES);
    const device = pick(userRng, DEVICES);
    const member = userRng() < 0.03 ? null : pick(userRng, MEMBER_LEVELS);
    const user: BizUserRow = {
      user_id: 10001 + i,
      signup_date: DATES[signupDay],
      channel,
      city,
      device,
      member_level: member,
      is_paid_member: userRng() < 0.12 ? 1 : 0,
    };
    users.push(user);
    simUsers.push({
      ...user,
      activity: 0.6 + userRng() * 0.9,
      signupDay,
      cohortLift: user.signup_date >= '2024-03-01' ? 1.18 : 1,
    });
  }

  /* 2. 订单：按用户模拟「首单 + 复购风险」 */
  interface DraftOrder {
    user: SimUser;
    day: number;
    channel: string;
    device: string;
    category: string;
    items: number;
    amount: number;
    discount: number;
    cost: number;
    coupon: string | null;
    status: string;
    campaign: string | null;
    time: string;
  }
  const drafts: DraftOrder[] = [];

  const firstProb: Record<string, number> = { 自然流量: 0.72, 信息流投放: 0.86, 私域: 0.62, 搜索: 0.7 };
  const firstDelay: Record<string, [number, number]> = {
    自然流量: [1, 21],
    信息流投放: [0, 3],
    私域: [1, 7],
    搜索: [1, 14],
  };
  const h0: Record<string, number> = { 自然流量: 0.0058, 信息流投放: 0.0072, 私域: 0.0085, 搜索: 0.0062 };
  const tau: Record<string, number> = { 自然流量: 220, 信息流投放: 95, 私域: 250, 搜索: 180 };
  const DID_START = dayIndex('2024-07-01');
  const PAID_BROKEN_START = dayIndex('2024-08-01');
  const PAID_FIXED = dayIndex('2024-08-25');

  const buildDraft = (u: SimUser, day: number): DraftOrder => {
    const campaign = campaignOf(day);
    const channel = orderRng() < 0.78 ? u.channel : pick(orderRng, CHANNELS);
    const device = orderRng() < 0.7 ? u.device : pick(orderRng, DEVICES);
    const category = pick(amountRng, CATEGORIES);
    const items = pick(amountRng, [
      [1, 0.55],
      [2, 0.3],
      [3, 0.12],
      [4, 0.03],
    ] as const);
    const gross = CATEGORY_PRICE[category] * items * (0.85 + amountRng() * 0.35);
    const couponRoll = amountRng();
    const couponValue = couponRoll < 0.03 ? 50 : couponRoll < 0.11 ? 20 : couponRoll < 0.26 ? 10 : 0;
    const discount = round1(Math.min(gross * 0.35, couponValue));
    const amount = round1(gross - discount);
    const cost = round1(amount * CATEGORY_COST[category] * (0.95 + amountRng() * 0.1));
    const status = pick(statusRng, [
      ['已完成', 0.9],
      ['已取消', 0.04],
      ['已退款', 0.03],
      ['待支付', 0.03],
    ] as const);
    const hourRoll = orderRng();
    const hour = hourRoll < 0.06 ? 9 : hourRoll < 0.16 ? 10 : hourRoll < 0.3 ? 11 : hourRoll < 0.42 ? 12 : hourRoll < 0.52 ? 14 : hourRoll < 0.64 ? 15 : hourRoll < 0.76 ? 16 : hourRoll < 0.86 ? 20 : hourRoll < 0.95 ? 21 : 22;
    const minute = Math.floor(orderRng() * 60);
    return {
      user: u,
      day,
      channel,
      device,
      category,
      items,
      amount,
      discount,
      cost,
      coupon: discount > 0 ? `C${discount}` : null,
      status,
      campaign,
      time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    };
  };

  for (const u of simUsers) {
    if (orderRng() > firstProb[u.channel]) continue;
    const [lo, hi] = firstDelay[u.channel];
    let firstDay = u.signupDay + lo + Math.floor(orderRng() * (hi - lo + 1));
    if (firstDay >= N_DAYS) continue;
    if (u.channel === '信息流投放' && firstDay >= PAID_BROKEN_START && firstDay < PAID_FIXED && orderRng() < 0.55) {
      continue;
    }
    let day = firstDay;
    drafts.push(buildDraft(u, day));

    for (let step = 0; step < 24; step += 1) {
      let nextDay = -1;
      for (let d = day + 1; d < N_DAYS; d += 1) {
        const gap = d - day;
        let hazard = h0[u.channel] * Math.exp(-gap / tau[u.channel]) * seasonFactor(d) * u.activity * u.cohortLift;
        if (u.city === '杭州' && d >= DID_START) hazard *= 1.35;
        if (u.channel === '信息流投放' && d >= PAID_BROKEN_START && d < PAID_FIXED) hazard *= 0.45;
        if (orderRng() < hazard) {
          nextDay = d;
          break;
        }
      }
      if (nextDay < 0) break;
      day = nextDay;
      drafts.push(buildDraft(u, day));
    }
  }

  drafts.sort((a, b) => a.day - b.day || a.user.user_id - b.user.user_id);

  const orders: BizOrderRow[] = drafts.map((d, i) => ({
    order_id: 200001 + i,
    user_id: d.user.user_id,
    order_date: DATES[d.day],
    order_time: d.time,
    status: d.status,
    channel: d.channel,
    device: d.device,
    category: d.category,
    items_count: d.items,
    amount: d.amount,
    discount_amount: d.discount,
    cost: d.cost,
    coupon_code: d.coupon,
    campaign_id: d.campaign,
  }));

  /* 3. 流量漏斗日表 */
  const completed = new Map<string, { n: number; gmv: number }>();
  for (const o of orders) {
    if (o.status !== '已完成') continue;
    const key = `${o.order_date}|${o.channel}`;
    const cur = completed.get(key) ?? { n: 0, gmv: 0 };
    cur.n += 1;
    cur.gmv += o.amount;
    completed.set(key, cur);
  }

  const baseUv: Record<string, number> = { 自然流量: 1700, 信息流投放: 950, 私域: 620, 搜索: 730 };
  const traffic: BizTrafficRow[] = [];

  for (let day = 0; day < N_DAYS; day += 1) {
    const date = DATES[day];
    const trend = 0.86 + (day / (N_DAYS - 1)) * 0.28;
    for (const [channel] of CHANNELS) {
      const uv0 = Math.round(baseUv[channel] * trend * trafficFactor(day) * (0.86 + trafficRng() * 0.28));
      const hit = completed.get(`${date}|${channel}`);
      const paid = hit?.n ?? 0;
      const gmv = round1(hit?.gmv ?? 0);

      const visitRate = channel === '私域' ? 0.09 : channel === '信息流投放' ? 0.07 : channel === '搜索' ? 0.035 : 0.05;
      const visits0 = Math.round(uv0 * visitRate);
      const detail0 = Math.round(visits0 * 0.62);
      const cart0 = Math.round(detail0 * 0.3);
      const checkout0 = Math.round(cart0 * 0.72);

      // 从真实支付单反推下限，保证漏斗单调（大促日流量会同步抬升）
      const checkouts = Math.max(checkout0, Math.ceil(paid / 0.95));
      const addCarts = Math.max(cart0, Math.ceil(checkouts / 0.86));
      const details = Math.max(detail0, Math.ceil(addCarts / 0.46));
      const visits = Math.max(visits0, Math.ceil(details / 0.78));
      const uv = Math.max(uv0, Math.ceil(visits / 0.12));

      traffic.push({
        date,
        channel,
        uv,
        visits,
        detail_views: details,
        add_carts: addCarts,
        checkouts,
        paid_orders: paid,
        gmv,
      });
    }
  }

  /* 4. 分渠道月度市场费用（CAC 计算用） */
  const spendRng = mulberry32(20240101);
  const spend: BizSpendRow[] = [];
  const baseSpend: Record<string, number> = { 自然流量: 5000, 信息流投放: 15000, 私域: 3000, 搜索: 6000 };
  const monthList = [...new Set(MONTHS)];
  monthList.forEach((month, mi) => {
    const monthNo = Number(month.slice(5, 7));
    for (const [channel] of CHANNELS) {
      const promo = channel === '信息流投放' && [5, 8, 10, 11].includes(monthNo) ? 1.3 : 1;
      spend.push({
        month,
        channel,
        spend: round1(baseSpend[channel] * (1 + mi * 0.008) * promo * (0.92 + spendRng() * 0.16)),
      });
    }
  });

  // 上游埋点偶发丢失：约 1.2% 的订单渠道为空（不影响订单金额，但会让分渠道合计小于大盘）
  orders.forEach((o, i) => {
    if (i % 83 === 17) o.channel = null;
  });

  cache = { users, orders, traffic, spend, campaigns: CAMPAIGNS };
  return cache;
}

/* ─────────────────────────── 序列化 ─────────────────────────── */

function csvCell(v: string | number | null): string {
  if (v === null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv<T extends object>(rows: T[], columns: (keyof T)[]): string {
  const head = columns.join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(r[c] as string | number | null)).join(',')).join('\n');
  return `${head}\n${body}`;
}

let pySetupCache: string | null = null;

/** Python 预置代码：执行后得到 users / orders / traffic / campaigns 四个 DataFrame */
export function getBizPythonSetup(): string {
  if (pySetupCache) return pySetupCache;
  const data = buildBizData();
  const usersCsv = toCsv(data.users, ['user_id', 'signup_date', 'channel', 'city', 'device', 'member_level', 'is_paid_member']);
  const ordersCsv = toCsv(data.orders, [
    'order_id', 'user_id', 'order_date', 'order_time', 'status', 'channel', 'device',
    'category', 'items_count', 'amount', 'discount_amount', 'cost', 'coupon_code', 'campaign_id',
  ]);
  const trafficCsv = toCsv(data.traffic, ['date', 'channel', 'uv', 'visits', 'detail_views', 'add_carts', 'checkouts', 'paid_orders', 'gmv']);
  const campaignsCsv = toCsv(data.campaigns, ['campaign_id', 'name', 'type', 'start_date', 'end_date', 'budget', 'channel', 'target_segment']);
  const spendCsv = toCsv(data.spend, ['month', 'channel', 'spend']);

  pySetupCache = String.raw`import io as _io
import pandas as pd
import numpy as np

_BIZ_USERS = """${usersCsv}"""
_BIZ_ORDERS = """${ordersCsv}"""
_BIZ_TRAFFIC = """${trafficCsv}"""
_BIZ_CAMPAIGNS = """${campaignsCsv}"""
_BIZ_SPEND = """${spendCsv}"""

users = pd.read_csv(_io.StringIO(_BIZ_USERS), parse_dates=['signup_date'])
orders = pd.read_csv(_io.StringIO(_BIZ_ORDERS), parse_dates=['order_date'])
orders['order_ts'] = pd.to_datetime(orders['order_date'].dt.strftime('%Y-%m-%d') + ' ' + orders['order_time'])
traffic = pd.read_csv(_io.StringIO(_BIZ_TRAFFIC), parse_dates=['date'])
campaigns = pd.read_csv(_io.StringIO(_BIZ_CAMPAIGNS), parse_dates=['start_date', 'end_date'])
spend = pd.read_csv(_io.StringIO(_BIZ_SPEND))
orders['is_completed'] = orders['status'].eq('已完成')
__biz_ready__ = True
`;
  return pySetupCache;
}

let sqlCache: string | null = null;

function sqlValue(v: string | number | null): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${v.replace(/'/g, "''")}'`;
}

function insertBlocks<T extends object>(table: string, columns: (keyof T)[], rows: T[], perBlock = 120): string {
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += perBlock) {
    const chunk = rows.slice(i, i + perBlock);
    const values = chunk
      .map((r) => `(${columns.map((c) => sqlValue(r[c] as string | number | null)).join(',')})`)
      .join(',\n  ');
    out.push(`INSERT INTO ${table} (${columns.join(', ')}) VALUES\n  ${values};`);
  }
  return out.join('\n');
}

/** SQLite 初始化脚本（与 Python 侧同一批数据） */
export function buildBizInitSql(): string {
  if (sqlCache) return sqlCache;
  const data = buildBizData();
  const schema = `
CREATE TABLE users (
  user_id INTEGER PRIMARY KEY,
  signup_date TEXT NOT NULL,
  channel TEXT NOT NULL,
  city TEXT NOT NULL,
  device TEXT NOT NULL,
  member_level TEXT,
  is_paid_member INTEGER NOT NULL
);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  order_date TEXT NOT NULL,
  order_time TEXT NOT NULL,
  status TEXT NOT NULL,
  channel TEXT,
  device TEXT NOT NULL,
  category TEXT NOT NULL,
  items_count INTEGER NOT NULL,
  amount REAL NOT NULL,
  discount_amount REAL NOT NULL,
  cost REAL NOT NULL,
  coupon_code TEXT,
  campaign_id TEXT
);

CREATE TABLE traffic (
  date TEXT NOT NULL,
  channel TEXT NOT NULL,
  uv INTEGER NOT NULL,
  visits INTEGER NOT NULL,
  detail_views INTEGER NOT NULL,
  add_carts INTEGER NOT NULL,
  checkouts INTEGER NOT NULL,
  paid_orders INTEGER NOT NULL,
  gmv REAL NOT NULL,
  PRIMARY KEY (date, channel)
);

CREATE TABLE spend (
  month TEXT NOT NULL,
  channel TEXT NOT NULL,
  spend REAL NOT NULL,
  PRIMARY KEY (month, channel)
);

CREATE TABLE campaigns (
  campaign_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  budget REAL NOT NULL,
  channel TEXT NOT NULL,
  target_segment TEXT NOT NULL
);
`;

  const blocks = [
    insertBlocks('users', ['user_id', 'signup_date', 'channel', 'city', 'device', 'member_level', 'is_paid_member'], data.users),
    insertBlocks(
      'orders',
      ['order_id', 'user_id', 'order_date', 'order_time', 'status', 'channel', 'device', 'category', 'items_count', 'amount', 'discount_amount', 'cost', 'coupon_code', 'campaign_id'],
      data.orders,
      90,
    ),
    insertBlocks('traffic', ['date', 'channel', 'uv', 'visits', 'detail_views', 'add_carts', 'checkouts', 'paid_orders', 'gmv'], data.traffic),
    insertBlocks('spend', ['month', 'channel', 'spend'], data.spend),
    insertBlocks('campaigns', ['campaign_id', 'name', 'type', 'start_date', 'end_date', 'budget', 'channel', 'target_segment'], data.campaigns),
  ];

  sqlCache = `${schema}\n${blocks.join('\n\n')}\n`;
  return sqlCache;
}

/** 供 SQL 练习面板展示的数据字典 */
export const BIZ_DATASET = {
  id: 'biz',
  title: '拾光优选 · 电商经营数据（2023–2024）',
  get initSql(): string {
    return buildBizInitSql();
  },
  tables: [
    {
      name: 'users',
      description: '用户表，6,000 位注册用户。member_level 存在 NULL；is_paid_member 为付费会员标记。',
      columns: [
        { name: 'user_id', type: 'INTEGER PK', note: '用户编号' },
        { name: 'signup_date', type: 'TEXT(YYYY-MM-DD)', note: '注册日期' },
        { name: 'channel', type: 'TEXT', note: '注册渠道：自然流量/信息流投放/私域/搜索' },
        { name: 'city', type: 'TEXT', note: '城市' },
        { name: 'device', type: 'TEXT', note: '设备：iOS/Android/Web' },
        { name: 'member_level', type: 'TEXT', note: '会员等级，可能为 NULL' },
        { name: 'is_paid_member', type: 'INTEGER', note: '是否付费会员：1/0' },
      ],
    },
    {
      name: 'orders',
      description: '订单事实表，约 1.2 万笔。status 含已完成/已取消/已退款/待支付；amount 为实付金额。',
      columns: [
        { name: 'order_id', type: 'INTEGER PK', note: '订单号' },
        { name: 'user_id', type: 'INTEGER FK', note: '用户编号' },
        { name: 'order_date', type: 'TEXT(YYYY-MM-DD)', note: '下单日期' },
        { name: 'order_time', type: 'TEXT(HH:MM)', note: '下单时间' },
        { name: 'status', type: 'TEXT', note: '订单状态' },
        { name: 'channel', type: 'TEXT', note: '下单渠道' },
        { name: 'device', type: 'TEXT', note: '设备' },
        { name: 'category', type: 'TEXT', note: '主品类' },
        { name: 'items_count', type: 'INTEGER', note: '商品件数' },
        { name: 'amount', type: 'REAL', note: '实付金额' },
        { name: 'discount_amount', type: 'REAL', note: '优惠金额' },
        { name: 'cost', type: 'REAL', note: '履约成本' },
        { name: 'coupon_code', type: 'TEXT', note: '优惠券编码，可为 NULL' },
        { name: 'campaign_id', type: 'TEXT', note: '活动编号，可为 NULL' },
      ],
    },
    {
      name: 'traffic',
      description: '分渠道分日流量漏斗，2,924 行。支付单数与 orders 表已完成订单严格对齐。',
      columns: [
        { name: 'date', type: 'TEXT(YYYY-MM-DD)', note: '日期' },
        { name: 'channel', type: 'TEXT', note: '渠道' },
        { name: 'uv', type: 'INTEGER', note: '独立访客' },
        { name: 'visits', type: 'INTEGER', note: '访问次数' },
        { name: 'detail_views', type: 'INTEGER', note: '详情页浏览' },
        { name: 'add_carts', type: 'INTEGER', note: '加购人数' },
        { name: 'checkouts', type: 'INTEGER', note: '进入结算人数' },
        { name: 'paid_orders', type: 'INTEGER', note: '支付订单数（= 已完成订单）' },
        { name: 'gmv', type: 'REAL', note: '当日 GMV' },
      ],
    },
    {
      name: 'spend',
      description: '分渠道月度市场费用，96 行。用「当月费用 / 当月该渠道新客数」即可算 CAC。',
      columns: [
        { name: 'month', type: 'TEXT(YYYY-MM)', note: '月份' },
        { name: 'channel', type: 'TEXT', note: '渠道' },
        { name: 'spend', type: 'REAL', note: '市场费用（元）' },
      ],
    },
    {
      name: 'campaigns',
      description: '活动表，11 场大促/节日活动，含预算与目标人群。',
      columns: [
        { name: 'campaign_id', type: 'TEXT PK', note: '活动编号' },
        { name: 'name', type: 'TEXT', note: '活动名称' },
        { name: 'type', type: 'TEXT', note: '类型：大促/节日' },
        { name: 'start_date', type: 'TEXT', note: '开始日期' },
        { name: 'end_date', type: 'TEXT', note: '结束日期' },
        { name: 'budget', type: 'REAL', note: '预算（元）' },
        { name: 'channel', type: 'TEXT', note: '主投渠道' },
        { name: 'target_segment', type: 'TEXT', note: '目标人群' },
      ],
    },
  ],
};
