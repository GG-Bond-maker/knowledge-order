/**
 * 阶段 1 专项自动检查脚本
 *
 * 用法：node scripts/stage1-guards.mjs
 *
 * 覆盖：
 *   1. 服务端安全：无 cors 依赖与调用；Host / Origin 严格校验；默认关闭 /api/python/* 与 /api/model/*；路径穿越 400
 *   2. 服务端校验：禁止选项 label 字段；判断题 answer 必须为 boolean；编程题必填 answer
 *   3. 全站 JSON 数据：零 label、text 非空、选项 value 大写、判断严格 boolean、单选答案均衡（A/B/C/D 各 18%~32%）、编程题 answer 齐全
 *   4. Git 仓库状态：content-data/backups 不在 Git 索引跟踪中
 */

import http from 'node:http';
import { spawn, execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
let fail = 0;

function check(name, cond, detail = '') {
  if (cond) {
    pass += 1;
    console.log(`✓ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    fail += 1;
    console.log(`✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function rawRequest({ port, method = 'GET', path = '/', headers = {}, body }) {
  return new Promise((resolvePromise, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          ...(payload !== undefined ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk.toString('utf8');
        });
        res.on('end', () => {
          let data = raw;
          try {
            data = JSON.parse(raw);
          } catch {
            /* keep raw */
          }
          resolvePromise({ status: res.statusCode, headers: res.headers, data });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

async function waitForServer(port, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await rawRequest({ port, path: '/api/health' });
      if (r.status === 200) return true;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

/* ───────────── 1. 静态安全检查 ───────────── */

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
check(
  'package.json：已移除 cors 依赖',
  !pkg.dependencies?.cors && !pkg.devDependencies?.cors,
);

const serverSrc = readFileSync(join(root, 'server', 'index.mjs'), 'utf8');
const serverCodeOnly = serverSrc
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/.*$/gm, '');
check(
  'server/index.mjs：不引入或调用 cors()',
  !/from\s+['"]cors['"]/.test(serverCodeOnly) && !/\bcors\s*\(/.test(serverCodeOnly),
);
check(
  'server/index.mjs：本地 Python 接口受 ENABLE_LOCAL_PYTHON=1 门控',
  serverSrc.includes("process.env.ENABLE_LOCAL_PYTHON === '1'"),
);

/* ───────────── 2. 动态 HTTP 安全与校验测试 ───────────── */

const testPort = 3199;
const childEnv = { ...process.env };
delete childEnv.ENABLE_LOCAL_PYTHON;

const serverProc = spawn('node', [join(root, 'server', 'index.mjs'), `--port=${testPort}`], {
  cwd: root,
  env: childEnv,
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  const ready = await waitForServer(testPort);
  check('临时内容服务启动成功', ready, `port=${testPort}`);
  if (ready) {
    const badHost = await rawRequest({
      port: testPort,
      path: '/api/health',
      headers: { Host: `evil.example:${testPort}` },
    });
    check('安全：伪造 Host 返回 403', badHost.status === 403, `HTTP ${badHost.status}`);

    const badOrigin = await rawRequest({
      port: testPort,
      path: '/api/courses',
      headers: { Origin: 'https://evil.example' },
    });
    check('安全：伪造 Origin 返回 403', badOrigin.status === 403, `HTTP ${badOrigin.status}`);

    const pyStatus = await rawRequest({ port: testPort, path: '/api/python/status' });
    check(
      '安全：默认 GET /api/python/status 返回 enabled=false',
      pyStatus.status === 200 && pyStatus.data?.ok === false && pyStatus.data?.enabled === false,
      JSON.stringify(pyStatus.data),
    );

    const pyRun = await rawRequest({
      port: testPort,
      method: 'POST',
      path: '/api/python/run',
      body: { code: 'print(1)' },
    });
    check('安全：默认 POST /api/python/run 返回 403', pyRun.status === 403, `HTTP ${pyRun.status}`);

    const modelGen = await rawRequest({
      port: testPort,
      method: 'POST',
      path: '/api/model/generate',
      body: { prompt: 'hi' },
    });
    check('安全：默认 POST /api/model/generate 返回 403', modelGen.status === 403, `HTTP ${modelGen.status}`);

    const travGet = await rawRequest({ port: testPort, path: '/api/courses/..%2Fdomains' });
    check('路径穿越：GET /api/courses/..%2Fdomains 返回 400', travGet.status === 400, `HTTP ${travGet.status}`);

    const travPut = await rawRequest({
      port: testPort,
      method: 'PUT',
      path: '/api/courses/..%2Fevil',
      body: { id: '../evil' },
    });
    check('路径穿越：PUT /api/courses/..%2Fevil 返回 400', travPut.status === 400, `HTTP ${travPut.status}`);

    const travDel = await rawRequest({
      port: testPort,
      method: 'DELETE',
      path: '/api/courses/..%2Fdomains',
    });
    check('路径穿越：DELETE /api/courses/..%2Fdomains 返回 400', travDel.status === 400, `HTTP ${travDel.status}`);

    const travPost = await rawRequest({
      port: testPort,
      method: 'POST',
      path: '/api/courses',
      body: { id: '../evil', title: 'x', icon: 'x', color: '#000', chapters: [] },
    });
    check('路径穿越：POST /api/courses 非法 id 返回 400', travPost.status === 400, `HTTP ${travPost.status}`);

    const badOpt = await rawRequest({
      port: testPort,
      method: 'PUT',
      path: '/api/courses/test_invalid_opt',
      body: {
        id: 'test_invalid_opt',
        title: 't',
        icon: '🧪',
        color: '#000',
        chapters: [
          {
            id: 'c1',
            lessons: [{ id: 'l1', title: 'l', content: 'c' }],
            exercises: [
              {
                id: 'e1',
                type: 'single',
                options: [
                  { value: 'A', label: 'bad' },
                  { value: 'B', text: 'ok' },
                ],
                answer: 'A',
              },
            ],
          },
        ],
      },
    });
    check('校验：选项含 label 字段返回 400', badOpt.status === 400, `HTTP ${badOpt.status}`);

    const badJudge = await rawRequest({
      port: testPort,
      method: 'PUT',
      path: '/api/courses/test_invalid_judge',
      body: {
        id: 'test_invalid_judge',
        title: 't',
        icon: '🧪',
        color: '#000',
        chapters: [
          {
            id: 'c1',
            lessons: [{ id: 'l1', title: 'l', content: 'c' }],
            exercises: [{ id: 'e1', type: 'judge', answer: 'true' }],
          },
        ],
      },
    });
    check('校验：判断题字符串答案返回 400', badJudge.status === 400, `HTTP ${badJudge.status}`);
  }
} finally {
  serverProc.kill();
}

/* ───────────── 3. 全站 JSON 数据不变量 ───────────── */

const coursesDir = join(root, 'content-data', 'courses');
const files = readdirSync(coursesDir).filter((f) => f.endsWith('.json')).sort();

let labelCount = 0;
let badTextCount = 0;
let lowerOptValCount = 0;
let badJudgeCount = 0;
let missingCodeAnsCount = 0;
let badSingleAnsCount = 0;
let singleTotal = 0;
const singleDist = { A: 0, B: 0, C: 0, D: 0 };

for (const f of files) {
  const c = JSON.parse(readFileSync(join(coursesDir, f), 'utf8'));
  for (const ch of c.chapters ?? []) {
    for (const ex of ch.exercises ?? []) {
      if (ex.type === 'single' || ex.type === 'multiple') {
        for (const opt of ex.options ?? []) {
          if (opt && 'label' in opt) labelCount += 1;
          if (!opt || typeof opt.text !== 'string' || !opt.text.trim()) badTextCount += 1;
          if (!opt || typeof opt.value !== 'string' || !/^[A-Z]+$/.test(opt.value)) lowerOptValCount += 1;
        }
      }
      if (ex.type === 'single') {
        singleTotal += 1;
        const ok = (ex.options ?? []).some((o) => o.value === ex.answer);
        if (!ok) badSingleAnsCount += 1;
        if (ex.answer in singleDist) singleDist[ex.answer] += 1;
      }
      if (ex.type === 'judge' && typeof ex.answer !== 'boolean') badJudgeCount += 1;
      if (ex.type === 'code' && (typeof ex.answer !== 'string' || !ex.answer.trim())) missingCodeAnsCount += 1;
    }
  }
}

check('数据：全部选项禁止 label 字段', labelCount === 0, `label=${labelCount}`);
check('数据：全部选项具备非空 text', badTextCount === 0, `badText=${badTextCount}`);
check('数据：全部选项 value 为大写字母', lowerOptValCount === 0, `nonUpper=${lowerOptValCount}`);
check('数据：全部判断题 answer 为布尔值', badJudgeCount === 0, `nonBool=${badJudgeCount}`);
check('数据：全部编程题具备非空参考答案 answer', missingCodeAnsCount === 0, `missing=${missingCodeAnsCount}`);
check('数据：全部单选题 answer 命中选项 value', badSingleAnsCount === 0, `badAns=${badSingleAnsCount}`);

const pcts = Object.fromEntries(
  Object.entries(singleDist).map(([k, v]) => [k, `${((v / Math.max(1, singleTotal)) * 100).toFixed(1)}%`]),
);
const balanced = Object.values(singleDist).every((v) => {
  const p = v / Math.max(1, singleTotal);
  return p >= 0.18 && p <= 0.32;
});
check('数据：单选题 A/B/C/D 分布均衡（各 18%~32%）', balanced, JSON.stringify({ singleDist, pcts }));

/* ───────────── 4. Git 未跟踪 backups ───────────── */

const trackedBackups = execSync('git ls-files content-data/backups', { cwd: root, encoding: 'utf8' }).trim();
check('Git：content-data/backups 已移除索引跟踪', trackedBackups === '', trackedBackups ? '仍有残留跟踪文件' : '0 tracked');

console.log(`\nStage 1 守卫：${pass} 通过，${fail} 失败`);
process.exitCode = fail === 0 ? 0 : 1;
