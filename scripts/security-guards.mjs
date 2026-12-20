/**
 * 安全回归守卫（批次 ① / S1）
 *
 * 用法：
 *   1. 先启动本地服务：node server/index.mjs（默认 127.0.0.1:3001）
 *   2. 运行：node scripts/security-guards.mjs [--base=http://127.0.0.1:3001]
 *
 * 覆盖：
 *   - CORS / Origin 白名单与外站拒绝
 *   - Host 头纵深防御
 *   - 课程 id 路径穿越封堵（GET/POST/DELETE）
 *   - 子进程环境变量最小化（buildChildEnv 不透传密钥）
 *   - Markdown 安全工具（HTML 转义 / javascript:/data: 链接拒绝）
 *   - 备份列表只返回大小元信息
 */

import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const baseArg = process.argv.find((a) => a.startsWith('--base='));
const BASE = (baseArg?.split('=')[1] || process.env.SECURITY_TEST_BASE || 'http://127.0.0.1:3001').replace(/\/$/, '');
const parsedBase = new URL(BASE);

let pass = 0;
let fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) {
    pass += 1;
    console.log(`✓ ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    fail += 1;
    console.log(`✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
};

/** 原始 HTTP 请求（允许自定义 Host 头） */
function rawRequest(path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const req = http.request(
      {
        hostname: parsedBase.hostname,
        port: parsedBase.port || 80,
        path,
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolvePromise({ status: res.statusCode, headers: res.headers, body: data }));
      },
    );
    req.on('error', rejectPromise);
    if (body) req.write(body);
    req.end();
  });
}

async function main() {
  // 0. 服务可达
  try {
    const res = await fetch(`${BASE}/api/health`);
    check('健康检查可达', res.ok);
  } catch (e) {
    console.error(`无法连接 ${BASE}，请先启动服务：node server/index.mjs`);
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(2);
  }

  // 1. CORS / Origin
  {
    const res = await fetch(`${BASE}/api/health`, { headers: { Origin: 'http://evil.example' } });
    check('外站 Origin 被拒绝（403）', res.status === 403, `status=${res.status}`);
  }
  {
    const origin = 'http://localhost:5173';
    const res = await fetch(`${BASE}/api/health`, { headers: { Origin: origin } });
    const acao = res.headers.get('access-control-allow-origin');
    check('本机 dev Origin 放行且返回精确 ACAO', res.ok && acao === origin, `status=${res.status} acao=${acao}`);
  }
  {
    const origin = 'http://127.0.0.1:4173';
    const res = await fetch(`${BASE}/api/health`, { headers: { Origin: origin } });
    const acao = res.headers.get('access-control-allow-origin');
    check('本机 preview Origin 放行', res.ok && acao === origin, `status=${res.status} acao=${acao}`);
  }
  {
    const res = await fetch(`${BASE}/api/health`);
    check('无 Origin 请求（同源/curl）可用', res.ok, `status=${res.status}`);
  }
  {
    // OPTIONS 预检：外站来源应被拒绝
    const res = await rawRequest('/api/health', {
      method: 'OPTIONS',
      headers: {
        Host: parsedBase.host,
        Origin: 'http://evil.example',
        'Access-Control-Request-Method': 'GET',
      },
    });
    check('外站 Origin 预检被拒绝', res.status === 403, `status=${res.status}`);
  }

  // 2. Host 头校验
  {
    const res = await rawRequest('/api/health', { headers: { Host: 'evil.example' } });
    check('非本机 Host 被拒绝（403）', res.status === 403, `status=${res.status}`);
  }
  {
    const res = await rawRequest('/api/health', { headers: { Host: `localhost:${parsedBase.port || 80}` } });
    check('本机 Host（localhost）放行', res.status === 200, `status=${res.status}`);
  }

  // 3. 课程 id 路径穿越
  const badIds = ['..%2F..%2Fpackage', '%2e%2e%2fpackage', '..%5Cpackage', 'a%2Fb', '..%2Fdomains'];
  for (const bad of badIds) {
    const res = await fetch(`${BASE}/api/courses/${bad}`);
    check(`GET /api/courses/${bad} 被拒绝（400/404）`, res.status === 400 || res.status === 404, `status=${res.status}`);
  }
  {
    const res = await fetch(`${BASE}/api/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: '../escape', title: 'x', icon: 'x', color: '#000', chapters: [] }),
    });
    check('POST /api/courses 非法 id 被拒绝（400）', res.status === 400, `status=${res.status}`);
  }
  {
    const res = await fetch(`${BASE}/api/courses/${encodeURIComponent('../escape')}`, { method: 'DELETE' });
    check('DELETE /api/courses 非法 id 被拒绝（400）', res.status === 400, `status=${res.status}`);
  }

  // 4. 备份列表：仅元信息（name + size）
  {
    const res = await fetch(`${BASE}/api/backups`);
    const data = await res.json();
    const shapeOk = Array.isArray(data) && data.every((b) => typeof b.name === 'string' && typeof b.size === 'number' && b.size >= 0);
    check('GET /api/backups 返回 name/size 元信息', res.ok && shapeOk, `items=${Array.isArray(data) ? data.length : 'n/a'}`);
  }

  // 5. 子进程环境变量最小化
  {
    process.env.KO_TEST_SECRET_TOKEN = 'should-not-leak';
    const { buildChildEnv } = await import('../server/pythonRunner.mjs');
    const env = buildChildEnv({ PYTHONIOENCODING: 'utf-8' });
    check('buildChildEnv 不透传敏感环境变量', !('KO_TEST_SECRET_TOKEN' in env) && Object.keys(env).every((k) => k !== 'KO_TEST_SECRET_TOKEN'));
    check('buildChildEnv 保留 PATH 与 PYTHONUTF8', env.PATH !== undefined && env.PYTHONUTF8 === '1');
    check('buildChildEnv 支持显式 extra', env.PYTHONIOENCODING === 'utf-8');
    delete process.env.KO_TEST_SECRET_TOKEN;
  }
  {
    const src = (await import('node:fs')).readFileSync(resolve(ROOT, 'server/pythonRunner.mjs'), 'utf8');
    const modelSrc = (await import('node:fs')).readFileSync(resolve(ROOT, 'server/modelService.mjs'), 'utf8');
    check('pythonRunner 子进程不再透传 ...process.env', !/spawn\([\s\S]*?env:\s*\{?\s*\.\.\.process\.env/.test(src));
    check('modelService 使用 buildChildEnv', /buildChildEnv\(/.test(modelSrc) && !/env:\s*\{[\s\S]{0,80}\.\.\.process\.env/.test(modelSrc));
  }

  // 6. Markdown 安全工具（通过 strip-types 子进程导入 TS 源码）
  {
    const helperUrl = pathToFileURL(resolve(ROOT, 'src/utils/markdownSafety.ts')).href;
    const code = `
      import { escapeHtml, sanitizeHref } from ${JSON.stringify(helperUrl)};
      const out = {
        escaped: escapeHtml('<img src=x onerror="alert(1)">'),
        ok: [sanitizeHref('https://example.com'), sanitizeHref('http://a.b'), sanitizeHref('mailto:a@b.c'), sanitizeHref('#x'), sanitizeHref('/a/b'), sanitizeHref('./a')],
        bad: [sanitizeHref('javascript:alert(1)'), sanitizeHref(' JaVaScRiPt:alert(1)'), sanitizeHref('java\\tscript:alert(1)'), sanitizeHref('data:text/html,<script>'), sanitizeHref('vbscript:msgbox'), sanitizeHref('\\u0000javascript:alert(1)')],
      };
      console.log(JSON.stringify(out));
    `;
    const r = spawnSync(process.execPath, ['--experimental-strip-types', '--input-type=module', '-e', code], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    let out = null;
    try {
      out = JSON.parse((r.stdout || '').trim().split('\n').pop());
    } catch {
      /* ignore */
    }
    check('markdownSafety.ts 可导入', Boolean(out), r.status === 0 ? '' : (r.stderr || '').slice(0, 200));
    if (out) {
      check('escapeHtml 转义 HTML 元字符', out.escaped === '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;' && !out.escaped.includes('<'));
      check('sanitizeHref 放行安全链接', out.ok.every((x) => typeof x === 'string'));
      check('sanitizeHref 拒绝 javascript:/data:/vbscript:', out.bad.every((x) => x === null));
    }
  }

  // 7. Markdown.tsx 已接入安全工具
  {
    const md = (await import('node:fs')).readFileSync(resolve(ROOT, 'src/components/Markdown.tsx'), 'utf8');
    check('Markdown.tsx 使用 escapeHtml 作为 KaTeX 兜底', /catch\s*\{[\s\S]{0,200}return escapeHtml\(math\)/.test(md));
    check('Markdown.tsx KaTeX trust: false', /trust:\s*false/.test(md));
    check('Markdown.tsx 链接使用 sanitizeHref', /sanitizeHref\(/.test(md) && /rel="noopener noreferrer"/.test(md));
  }

  console.log(`\n安全守卫：${pass} 通过，${fail} 失败`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
