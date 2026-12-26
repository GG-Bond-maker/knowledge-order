/**
 * 知序学院 · 本地内容服务
 *
 * 职责：
 *  1. 提供课程内容的读写 API（后台录入用），数据以 JSON 文件持久化到 content-data/ 目录；
 *  2. 提供静态前端产物（生产模式下 dist/）；
 *  3. 开发模式下与 Vite 并存，由 Vite 代理 /api 请求到本服务。
 *
 * 为什么用文件而不是数据库：
 *  - 零依赖、可直接用 Git 管理内容版本；
 *  - 用户可手动编辑 JSON、批量导入导出；
 *  - 个人学习站规模（几百~几千题）文件完全够用。
 *
 * 启动：node server/index.mjs [--port 3001]
 */

import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  copyFileSync,
  statSync,
  rmSync,
} from 'node:fs';
import { resolveInterpreter, probeInterpreter, runPython, getRunnerStatus } from './pythonRunner.mjs';
import {
  getModelStatus,
  loadModel,
  modelInfo,
  generate as modelGenerate,
  scoreText as modelScoreText,
  preloadModel,
} from './modelService.mjs';
import { buildCatalog } from './catalog.mjs';
import { buildSearchDocs, searchDocs } from './search.mjs';
import { createUserStore, validateProgressData, validateNotesData } from './userStore.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DATA_DIR = join(ROOT, 'content-data');
const COURSES_DIR = join(DATA_DIR, 'courses');
const BACKUP_DIR = join(DATA_DIR, 'backups');
const DIST_DIR = join(ROOT, 'dist');
/** 用户学习状态目录（默认 content-data/user，可用 USER_DATA_DIR 覆盖，测试隔离用） */
const USER_DATA_DIR = process.env.USER_DATA_DIR ? resolve(ROOT, process.env.USER_DATA_DIR) : join(DATA_DIR, 'user');
const userStore = createUserStore({ dir: USER_DATA_DIR });

const PORT = Number(process.env.PORT || process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] || 3001);
/** 本地 Python / 模型执行默认关闭；仅显式设置 ENABLE_LOCAL_PYTHON=1 时启用 */
const LOCAL_PYTHON_ENABLED = process.env.ENABLE_LOCAL_PYTHON === '1';

/* ─────────────────── 安全策略 ─────────────────── */

/** 仅允许本机来源；可通过 ALLOWED_ORIGINS（逗号分隔）追加可信来源 */
const ENV_ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const LOCAL_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  return ENV_ALLOWED_ORIGINS.includes(origin) || LOCAL_ORIGIN_RE.test(origin);
}

function isAllowedHost(hostHeader) {
  if (!hostHeader) return true;
  const trimmed = String(hostHeader).trim();
  const hostname = trimmed.startsWith('[')
    ? trimmed.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').toLowerCase()
    : trimmed.replace(/:\d+$/, '').toLowerCase();
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1';
}

/** 课程 id 只允许安全字符，同时杜绝路径穿越（..%2F 等） */
const COURSE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,99}$/i;

function assertValidCourseId(id) {
  if (typeof id !== 'string' || !COURSE_ID_RE.test(id)) {
    const err = new Error('无效的课程 id（仅允许字母、数字、下划线和连字符）');
    err.status = 400;
    throw err;
  }
  return id;
}

function courseFilePath(id) {
  assertValidCourseId(id);
  const file = resolve(COURSES_DIR, `${id}.json`);
  if (!file.startsWith(COURSES_DIR + sep)) {
    const err = new Error('非法课程路径');
    err.status = 400;
    throw err;
  }
  return file;
}

/* ─────────────────── 存储工具 ─────────────────── */

function ensureDirs() {
  for (const d of [DATA_DIR, COURSES_DIR, BACKUP_DIR]) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true });
  }
  const indexPath = join(DATA_DIR, 'domains.json');
  if (!existsSync(indexPath)) {
    writeFileSync(
      indexPath,
      JSON.stringify(
        [
          { id: 'data', title: '数据分析', description: 'Python、Pandas、SQL、Excel、可视化与方法论', icon: '📊', color: '#2f6bff', order: 1 },
          { id: 'coding', title: '编程开发', description: '算法与数据结构、工程实践', icon: '💻', color: '#7c5cff', order: 2 },
          { id: 'ai', title: '人工智能', description: 'LLM、Transformer 与 AI Agent', icon: '🤖', color: '#0891b2', order: 3 },
        ],
        null,
        2,
      ),
      'utf8',
    );
  }
}

/** 原子写：先写唯一临时文件再改名，避免写入中断/并发写导致文件损坏 */
function atomicWrite(filePath, content) {
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    writeFileSync(tmp, content, 'utf8');
    renameSync(tmp, filePath);
  } catch (e) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      /* ignore */
    }
    throw e;
  }
}

function listCourseFiles() {
  if (!existsSync(COURSES_DIR)) return [];
  return readdirSync(COURSES_DIR).filter((f) => f.endsWith('.json'));
}

function readCourse(id) {
  const file = courseFilePath(id);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

function writeCourse(course) {
  if (!course?.id) throw new Error('课程缺少 id');
  assertValidCourseId(course.id);
  course.updatedAt = Date.now();
  if (!course.createdAt) course.createdAt = course.updatedAt;
  atomicWrite(courseFilePath(course.id), JSON.stringify(course, null, 2));
  invalidateContentCaches();
  return course;
}

function deleteCourse(id) {
  const file = courseFilePath(id);
  if (!existsSync(file)) return false;
  // 删除前重命名到 backups/（只保留一份备份）
  mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  renameSync(file, join(BACKUP_DIR, `${id}-deleted-${stamp}.json`));
  invalidateContentCaches();
  return true;
}

/* ─────────────────── 轻目录 / 搜索索引缓存 ─────────────────── */

let catalogCache = null;
let searchDocsCache = null;

/** 课程 / 学科写入后失效（下一次请求重建） */
function invalidateContentCaches() {
  catalogCache = null;
  searchDocsCache = null;
}

function getCatalog() {
  if (!catalogCache) {
    catalogCache = buildCatalog({ coursesDir: COURSES_DIR, domainsFile: join(DATA_DIR, 'domains.json') });
  }
  return catalogCache;
}

function getSearchDocs() {
  if (!searchDocsCache) {
    const courses = [];
    for (const f of listCourseFiles()) {
      try {
        courses.push(JSON.parse(readFileSync(join(COURSES_DIR, f), 'utf8')));
      } catch (e) {
        console.error(`搜索索引：课程文件解析失败：${f}`, e instanceof Error ? e.message : e);
      }
    }
    searchDocsCache = buildSearchDocs(courses, getCatalog().domains);
  }
  return searchDocsCache;
}

/* ─────────────────── 内容校验 ─────────────────── */

const EXERCISE_TYPES = ['single', 'multiple', 'judge', 'fill', 'code', 'sql', 'open'];

function validateCourse(course) {
  const errors = [];
  if (!course || typeof course !== 'object') return ['课程数据格式不正确'];
  if (!course.id) errors.push('缺少 id');
  else if (!COURSE_ID_RE.test(course.id)) errors.push('课程 id 只能包含字母、数字、下划线和连字符');
  if (!course.title) errors.push('缺少 title');
  if (!course.icon) errors.push('缺少 icon');
  if (!course.color) errors.push('缺少 color');
  if (!Array.isArray(course.chapters)) {
    errors.push('chapters 必须是数组');
    return errors;
  }
  const seen = new Set();
  course.chapters.forEach((ch, ci) => {
    if (!ch.id) errors.push(`第 ${ci + 1} 章缺少 id`);
    if (seen.has(ch.id)) errors.push(`章节 id 重复：${ch.id}`);
    seen.add(ch.id);
    if (!Array.isArray(ch.lessons) || !ch.lessons.length) errors.push(`章节 ${ch.id} 缺少知识点`);
    if (!Array.isArray(ch.exercises)) errors.push(`章节 ${ch.id} 的 exercises 必须是数组`);
    (ch.exercises ?? []).forEach((ex) => {
      if (!ex.id) errors.push(`章节 ${ch.id} 中有习题缺少 id`);
      if (seen.has(ex.id)) errors.push(`id 重复：${ex.id}`);
      seen.add(ex.id);
      if (!EXERCISE_TYPES.includes(ex.type)) errors.push(`习题 ${ex.id} 的类型无效：${ex.type}`);
      if ((ex.type === 'single' || ex.type === 'multiple') && !(ex.options?.length >= 2)) {
        errors.push(`习题 ${ex.id} 至少需要 2 个选项`);
      }
      if (ex.type === 'single' || ex.type === 'multiple') {
        (ex.options ?? []).forEach((opt, oi) => {
          if (!opt || typeof opt !== 'object') {
            errors.push(`习题 ${ex.id} 第 ${oi + 1} 个选项格式无效`);
            return;
          }
          if ('label' in opt) {
            errors.push(`习题 ${ex.id} 选项禁止使用 label 字段，请统一使用 text`);
          }
          if (typeof opt.value !== 'string' || !opt.value.trim()) {
            errors.push(`习题 ${ex.id} 第 ${oi + 1} 个选项缺少有效 value`);
          }
          if (typeof opt.text !== 'string' || !opt.text.trim()) {
            errors.push(`习题 ${ex.id} 第 ${oi + 1} 个选项缺少有效 text`);
          }
        });
      }
      if (ex.type === 'judge' && typeof ex.answer !== 'boolean') {
        errors.push(`判断题 ${ex.id} 的 answer 必须是布尔值`);
      }
      if (ex.type === 'fill' && !(ex.blanks?.length >= 1)) errors.push(`习题 ${ex.id} 缺少填空答案`);
      if (ex.type === 'code' && !ex.tests) errors.push(`习题 ${ex.id} 缺少测试用例`);
      if (ex.type === 'code' && (typeof ex.answer !== 'string' || !ex.answer.trim())) {
        errors.push(`编程题 ${ex.id} 缺少参考答案 answer`);
      }
      if (ex.type === 'sql' && !ex.referenceSql) errors.push(`习题 ${ex.id} 缺少参考 SQL`);
    });
  });
  return errors;
}

/* ─────────────────── 应用 ─────────────────── */

ensureDirs();
const app = express();

// 纵深防御：不使用开放 cors()，严格校验本机 Host 与 Origin
app.use((req, res, next) => {
  const hostHeader = req.headers.host;
  if (hostHeader && !isAllowedHost(hostHeader)) {
    return res.status(403).json({ error: '仅允许本机访问内容服务' });
  }
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: '拒绝未授权的跨域来源' });
  }
  if (origin) {
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  return next();
});
app.use(express.json({ limit: '20mb' }));

// 所有课程路由统一先校验 id，阻止路径穿越
app.param('id', (req, res, next, id) => {
  if (typeof id !== 'string' || !COURSE_ID_RE.test(id)) {
    return res.status(400).json({ error: '无效的课程 id' });
  }
  return next();
});

/** 健康检查 */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString(), dataDir: DATA_DIR });
});

/* ── Python 执行（本地重型依赖：torch / gym / scipy 等） ── */

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** 执行环境状态（含解释器与已安装包） */
app.get('/api/python/status', async (_req, res) => {
  if (!LOCAL_PYTHON_ENABLED) {
    return res.json({
      ok: false,
      enabled: false,
      interpreter: null,
      error: '本地 Python 执行接口默认关闭。如需运行本地重型依赖，请设置环境变量 ENABLE_LOCAL_PYTHON=1 后重启本地服务。',
      runner: getRunnerStatus(),
    });
  }
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  if (!interpreter) {
    return res.json({
      ok: false,
      enabled: true,
      interpreter: null,
      error: '未找到 Python 解释器。请运行 pnpm run dev:all 并确认 .venv-pytorch 已安装 requirements-pytorch.txt',
      runner: getRunnerStatus(),
    });
  }
  const info = await probeInterpreter(interpreter);
  return res.json({ ...info, enabled: true, interpreter, runner: getRunnerStatus() });
});

/** 执行 Python 代码（默认关闭，需 ENABLE_LOCAL_PYTHON=1） */
app.post('/api/python/run', async (req, res) => {
  if (!LOCAL_PYTHON_ENABLED) {
    return res.status(403).json({
      ok: false,
      enabled: false,
      error: '本地 Python 执行接口默认关闭（出于安全考虑）。如需启用，请设置环境变量 ENABLE_LOCAL_PYTHON=1 后重启本地服务。',
    });
  }
  const { code, setupCode, timeoutMs } = req.body ?? {};
  if (typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ ok: false, error: '缺少 code 字段' });
  }
  if (code.length > 200_000) {
    return res.status(413).json({ ok: false, error: '代码过长（上限 200KB）' });
  }
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  const result = await runPython(interpreter, code, {
    setupCode: typeof setupCode === 'string' ? setupCode : undefined,
    timeoutMs: Number.isFinite(timeoutMs) ? timeoutMs : undefined,
  });
  return res.json(result);
});

/* ── 常驻模型服务（Qwen3 等大模型：默认关闭，需 ENABLE_LOCAL_PYTHON=1） ── */

function requireLocalPythonEnabled(_req, res, next) {
  if (!LOCAL_PYTHON_ENABLED) {
    return res.status(403).json({
      ok: false,
      enabled: false,
      error: '本地模型执行接口默认关闭（出于安全考虑）。如需启用，请设置环境变量 ENABLE_LOCAL_PYTHON=1 后重启本地服务。',
    });
  }
  return next();
}

/** 模型服务状态 */
app.get('/api/model/status', (_req, res) => {
  if (!LOCAL_PYTHON_ENABLED) {
    return res.json({
      ok: false,
      enabled: false,
      interpreter: null,
      error: '本地模型执行接口默认关闭。如需启用，请设置环境变量 ENABLE_LOCAL_PYTHON=1 后重启本地服务。',
    });
  }
  return res.json({ ok: true, enabled: true, ...getModelStatus(), interpreter: resolveInterpreter(PROJECT_ROOT) });
});

/** 显式加载模型（首次约 10-20 秒） */
app.post('/api/model/load', requireLocalPythonEnabled, async (_req, res) => {
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  if (!interpreter) return res.status(503).json({ ok: false, error: '未找到 Python 解释器' });
  try {
    const info = await loadModel(interpreter, PROJECT_ROOT);
    return res.json({ ok: true, ...info });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

/** 模型信息（参数量、层数等） */
app.get('/api/model/info', requireLocalPythonEnabled, async (_req, res) => {
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  if (!interpreter) return res.status(503).json({ ok: false, error: '未找到 Python 解释器' });
  try {
    const info = await modelInfo(interpreter, PROJECT_ROOT);
    return res.json({ ok: true, ...info });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

/** 生成文本 */
app.post('/api/model/generate', requireLocalPythonEnabled, async (req, res) => {
  const { prompt, maxNewTokens, doSample, temperature, topP, numReturnSequences, seed, timeoutMs } = req.body ?? {};
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ ok: false, error: '缺少 prompt 字段' });
  }
  if (prompt.length > 100_000) {
    return res.status(413).json({ ok: false, error: 'prompt 过长（上限 100KB）' });
  }
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  if (!interpreter) return res.status(503).json({ ok: false, error: '未找到 Python 解释器' });
  try {
    const r = await modelGenerate(interpreter, PROJECT_ROOT, {
      prompt,
      maxNewTokens,
      doSample,
      temperature,
      topP,
      numReturnSequences,
      seed,
      timeoutMs,
    });
    return res.json({ ok: true, ...r });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

/** 给文本打分（平均 logprob） */
app.post('/api/model/score', requireLocalPythonEnabled, async (req, res) => {
  const { prompt, answer, timeoutMs } = req.body ?? {};
  if (typeof prompt !== 'string' || typeof answer !== 'string') {
    return res.status(400).json({ ok: false, error: '需要 prompt 与 answer 字段' });
  }
  const interpreter = resolveInterpreter(PROJECT_ROOT);
  if (!interpreter) return res.status(503).json({ ok: false, error: '未找到 Python 解释器' });
  try {
    const r = await modelScoreText(interpreter, PROJECT_ROOT, { prompt, answer, timeoutMs });
    return res.json({ ok: true, ...r });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

/* ── 学科 ── */
app.get('/api/domains', (_req, res) => {
  const file = join(DATA_DIR, 'domains.json');
  res.json(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
});

app.put('/api/domains', (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: '需要数组' });
  atomicWrite(join(DATA_DIR, 'domains.json'), JSON.stringify(req.body, null, 2));
  invalidateContentCaches();
  return res.json({ ok: true });
});

/* ── 全站术语表 ── */
app.get('/api/glossary', (_req, res) => {
  const file = join(DATA_DIR, 'glossary.json');
  res.setHeader('Cache-Control', 'no-store');
  if (!existsSync(file)) return res.json({ version: 1, updatedAt: null, terms: [] });
  try {
    return res.json(JSON.parse(readFileSync(file, 'utf8')));
  } catch (e) {
    return res.status(500).json({ error: `术语表解析失败：${e instanceof Error ? e.message : String(e)}` });
  }
});

/* ── 轻目录：首屏一次请求拿到全部学科 / 课程 / 章节 / 小节 / 习题元数据 ── */
app.get('/api/catalog', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getCatalog());
});

/* ── 全站搜索：服务端内存索引（与离线 builtin/search-index.json 同构） ── */
app.get('/api/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  if (q.length > 200) return res.status(400).json({ error: '查询过长（上限 200 字符）' });
  const limitRaw = Number.parseInt(String(req.query.limit ?? ''), 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 20) : 8;
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ query: q, results: q.trim() ? searchDocs(getSearchDocs(), q, limit) : [] });
});

/* ── 用户学习状态（本地持久化，拆分 progress / notes 两个文件） ── */
app.get('/api/user/state', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(userStore.getState());
});

app.put('/api/user/progress', (req, res) => {
  const { baseRevision, data } = req.body ?? {};
  if (!Number.isInteger(baseRevision) || baseRevision < 0) {
    return res.status(400).json({ error: 'baseRevision 必须是非负整数' });
  }
  const errors = validateProgressData(data);
  if (errors.length) return res.status(400).json({ error: '校验失败', details: errors });
  const r = userStore.putProgress(baseRevision, data);
  if (r.conflict) return res.status(409).json({ error: 'revision_conflict', progress: r.current });
  return res.json({ revision: r.revision, updatedAt: r.updatedAt });
});

app.put('/api/user/notes', (req, res) => {
  const { baseRevision, data } = req.body ?? {};
  if (!Number.isInteger(baseRevision) || baseRevision < 0) {
    return res.status(400).json({ error: 'baseRevision 必须是非负整数' });
  }
  const errors = validateNotesData(data);
  if (errors.length) return res.status(400).json({ error: '校验失败', details: errors });
  const r = userStore.putNotes(baseRevision, data);
  if (r.conflict) return res.status(409).json({ error: 'revision_conflict', notes: r.current });
  return res.json({ revision: r.revision, updatedAt: r.updatedAt });
});

/* ── 课程列表（轻量：不含章节明细） ── */
app.get('/api/courses', (_req, res) => {
  const list = listCourseFiles().map((f) => {
    try {
      const c = JSON.parse(readFileSync(join(COURSES_DIR, f), 'utf8'));
      return {
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        icon: c.icon,
        color: c.color,
        domainId: c.domainId,
        seriesId: c.seriesId,
        prerequisites: c.prerequisites ?? [],
        targetAudience: c.targetAudience,
        estimatedHours: c.estimatedHours,
        track: c.track,
        level: c.level,
        outcomes: c.outcomes,
        status: c.status,
        chapterCount: c.chapters?.length ?? 0,
        lessonCount: (c.chapters ?? []).reduce((s, ch) => s + (ch.lessons?.length ?? 0), 0),
        exerciseCount: (c.chapters ?? []).reduce((s, ch) => s + (ch.exercises?.length ?? 0), 0),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    } catch (e) {
      console.error(`课程文件解析失败：${f}`, e.message);
      return { id: f.replace('.json', ''), title: `（损坏：${f}）`, broken: true };
    }
  });
  return res.json(list);
});

/* ── 单个课程 ── */
app.get('/api/courses/:id', (req, res) => {
  const course = readCourse(req.params.id);
  if (!course) return res.status(404).json({ error: '课程不存在' });
  return res.json(course);
});

app.put('/api/courses/:id', (req, res) => {
  const course = { ...req.body, id: req.params.id };
  const errors = validateCourse(course);
  if (errors.length) return res.status(400).json({ error: '校验失败', details: errors });
  try {
    writeCourse(course);
    return res.json({ ok: true, course });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

app.post('/api/courses', (req, res) => {
  const course = req.body;
  const errors = validateCourse(course);
  if (errors.length) return res.status(400).json({ error: '校验失败', details: errors });
  if (readCourse(course.id)) return res.status(409).json({ error: `课程 id 已存在：${course.id}` });
  try {
    writeCourse(course);
    return res.status(201).json({ ok: true, course });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
});

app.delete('/api/courses/:id', (req, res) => {
  const ok = deleteCourse(req.params.id);
  if (!ok) return res.status(404).json({ error: '课程不存在' });
  return res.json({ ok: true });
});

/* ── 只更新某一章（避免覆盖整门课程，减少并发冲突） ── */
app.put('/api/courses/:id/chapters/:chapterId', (req, res) => {
  const course = readCourse(req.params.id);
  if (!course) return res.status(404).json({ error: '课程不存在' });
  const idx = (course.chapters ?? []).findIndex((c) => c.id === req.params.chapterId);
  if (idx < 0) return res.status(404).json({ error: '章节不存在' });
  course.chapters[idx] = { ...req.body, id: req.params.chapterId };
  const errors = validateCourse(course);
  if (errors.length) return res.status(400).json({ error: '校验失败', details: errors });
  writeCourse(course);
  return res.json({ ok: true, chapter: course.chapters[idx] });
});

/* ── 导入 / 导出 ── */
app.get('/api/export', (_req, res) => {
  const domains = JSON.parse(readFileSync(join(DATA_DIR, 'domains.json'), 'utf8'));
  const courses = listCourseFiles().map((f) => JSON.parse(readFileSync(join(COURSES_DIR, f), 'utf8')));
  res.setHeader('Content-Disposition', `attachment; filename="content-backup-${Date.now()}.json"`);
  res.json({ version: 1, exportedAt: new Date().toISOString(), domains, courses });
});

app.post('/api/import', (req, res) => {
  const { domains, courses } = req.body ?? {};
  if (!Array.isArray(courses)) return res.status(400).json({ error: 'courses 必须是数组' });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  // 先整体备份
  mkdirSync(BACKUP_DIR, { recursive: true });
  for (const f of listCourseFiles()) {
    copyFileSync(join(COURSES_DIR, f), join(BACKUP_DIR, `pre-import-${stamp}-${f}`));
  }
  if (Array.isArray(domains)) {
    atomicWrite(join(DATA_DIR, 'domains.json'), JSON.stringify(domains, null, 2));
  }
  const failed = [];
  for (const c of courses) {
    const errors = validateCourse(c);
    if (errors.length) {
      failed.push({ id: c.id, errors });
      continue;
    }
    try {
      writeCourse(c);
    } catch (e) {
      failed.push({ id: c.id, errors: [e instanceof Error ? e.message : String(e)] });
    }
  }
  invalidateContentCaches();
  return res.json({ ok: true, imported: courses.length - failed.length, failed });
});

/* ── 备份列表 ── */
app.get('/api/backups', (_req, res) => {
  if (!existsSync(BACKUP_DIR)) return res.json([]);
  const files = readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      try {
        return { name: f, size: statSync(join(BACKUP_DIR, f)).size };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.name.localeCompare(a.name));
  return res.json(files);
});

/* ── 生产模式：托管前端静态文件 ── */
if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[server] 内容服务已启动: http://127.0.0.1:${PORT}`);
  console.log(`[server] 数据目录: ${DATA_DIR}`);
  console.log(`[server] 本地 Python/模型执行接口: ${LOCAL_PYTHON_ENABLED ? '已启用（ENABLE_LOCAL_PYTHON=1）' : '默认关闭（设 ENABLE_LOCAL_PYTHON=1 开启）'}`);
  if (existsSync(DIST_DIR)) console.log('[server] 已托管前端产物 dist/');
});
