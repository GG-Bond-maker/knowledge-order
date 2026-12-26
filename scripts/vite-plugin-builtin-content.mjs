/**
 * Vite 插件：为「无后端」场景提供内置内容兜底资产（与 /api 同源，均为 content-data JSON）
 *
 *  - dev / preview：按请求提供（支持 gzip）
 *      /builtin/catalog.json
 *      /builtin/search-index.json
 *      /builtin/courses/<courseId>.json
 *  - build：把上述文件写入 dist/builtin/（纯静态 JSON，不计入首屏 JS 预算）
 *
 * 数据源与 server/index.mjs 完全一致（server/catalog.mjs + server/search.mjs），
 * 因此前端在「有后端」与「无后端」两种模式下看到的内容与搜索排序一致。
 *
 * 性能说明：
 *  - 目录（~600KB）与搜索索引（~19MB，gzip 后 ~5MB）分开缓存：只有真正请求搜索索引时
 *    才构建它，避免拖慢首屏目录请求；
 *  - 首次请求时按 content-data 的 mtime 缓存失效。
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildCatalog, COURSE_ID_RE } from '../server/catalog.mjs';
import { buildSearchDocs } from '../server/search.mjs';

/**
 * @param {{ root?: string }} [options]
 */
export function builtinContentPlugin(options = {}) {
  const root = options.root ?? process.cwd();
  const coursesDir = join(root, 'content-data', 'courses');
  const domainsFile = join(root, 'content-data', 'domains.json');
  const glossaryFile = join(root, 'content-data', 'glossary.json');

  /** @type {{ stamp: string | null, catalogJson: string, catalogGz: Buffer | null, searchJson: string | null, searchGz: Buffer | null }} */
  let cache = { stamp: null, catalogJson: '', catalogGz: null, searchJson: null, searchGz: null };
  /** @type {Map<string, { key: string, raw: Buffer, gz: Buffer }>} */
  const courseCache = new Map();

  function listFiles() {
    if (!existsSync(coursesDir)) return [];
    return readdirSync(coursesDir).filter((f) => f.endsWith('.json'));
  }

  function currentStamp() {
    try {
      let max = existsSync(domainsFile) ? statSync(domainsFile).mtimeMs : 0;
      const files = listFiles();
      for (const f of files) max = Math.max(max, statSync(join(coursesDir, f)).mtimeMs);
      return `${files.length}:${max}`;
    } catch {
      return String(Date.now());
    }
  }

  function refreshCatalog() {
    const stamp = currentStamp();
    if (cache.stamp === stamp) return cache;
    const catalog = buildCatalog({ coursesDir, domainsFile });
    cache = {
      stamp,
      catalogJson: JSON.stringify(catalog),
      catalogGz: null,
      searchJson: null,
      searchGz: null,
    };
    courseCache.clear();
    return cache;
  }

  function refreshSearch() {
    const c = refreshCatalog();
    if (c.searchJson != null) return c;
    /** @type {any[]} */
    const courses = [];
    for (const f of listFiles()) {
      try {
        courses.push(JSON.parse(readFileSync(join(coursesDir, f), 'utf8')));
      } catch (e) {
        console.error(`[builtin-content] 课程文件解析失败：${f}`, e instanceof Error ? e.message : e);
      }
    }
    let domains = [];
    try {
      domains = JSON.parse(c.catalogJson).domains ?? [];
    } catch {
      domains = [];
    }
    const docs = buildSearchDocs(courses, domains);
    c.searchJson = JSON.stringify({ version: 1, docs });
    c.searchGz = null;
    return c;
  }

  /** 后台预热搜索索引与 gzip（首次搜索不付冷启动成本；失败静默，请求时仍会重建） */
  function warmSearchInBackground() {
    const timer = setTimeout(() => {
      try {
        const c = refreshSearch();
        if (!c.searchGz) c.searchGz = gzipSync(c.searchJson);
      } catch (e) {
        console.error('[builtin-content] 预热搜索索引失败', e instanceof Error ? e.message : e);
      }
    }, 50);
    timer.unref?.();
  }

  /** @param {string} id */
  function readCourse(id) {
    if (!COURSE_ID_RE.test(id)) return null;
    const file = resolve(coursesDir, `${id}.json`);
    if (!file.startsWith(coursesDir + sep) || !existsSync(file)) return null;
    try {
      const st = statSync(file);
      const key = `${st.mtimeMs}:${st.size}`;
      const cached = courseCache.get(id);
      if (cached && cached.key === key) return cached;
      const raw = readFileSync(file);
      const entry = { key, raw, gz: gzipSync(raw) };
      courseCache.set(id, entry);
      return entry;
    } catch {
      return null;
    }
  }

  /**
   * @param {any} req
   * @param {any} res
   * @param {() => void} next
   */
  function middleware(req, res, next) {
    const url = (req.url ?? '').split('?')[0];
    if (!url.startsWith('/builtin/')) return next();
    const acceptsGzip = String(req.headers?.['accept-encoding'] ?? '').includes('gzip');
    /**
     * @param {string | Buffer} raw
     * @param {Buffer | null} gz
     */
    const sendJson = (raw, gz) => {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Vary', 'Accept-Encoding');
      if (acceptsGzip) {
        res.setHeader('Content-Encoding', 'gzip');
        res.end(gz ?? gzipSync(raw));
      } else {
        res.end(raw);
      }
    };
    if (url === '/builtin/glossary.json') {
      const raw = existsSync(glossaryFile)
        ? readFileSync(glossaryFile, 'utf8')
        : JSON.stringify({ version: 1, updatedAt: null, terms: [] });
      return sendJson(raw, null);
    }
    if (url === '/builtin/catalog.json') {
      const c = refreshCatalog();
      if (acceptsGzip && !c.catalogGz) c.catalogGz = gzipSync(c.catalogJson);
      return sendJson(c.catalogJson, c.catalogGz);
    }
    if (url === '/builtin/search-index.json') {
      const c = refreshSearch();
      if (acceptsGzip && !c.searchGz) c.searchGz = gzipSync(c.searchJson);
      return sendJson(c.searchJson, c.searchGz);
    }
    const m = /^\/builtin\/courses\/([^/]+)\.json$/.exec(url);
    if (m) {
      let id = m[1];
      try {
        id = decodeURIComponent(id);
      } catch {
        /* keep raw */
      }
      const entry = readCourse(id);
      if (!entry) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: '课程不存在' }));
        return undefined;
      }
      return sendJson(entry.raw, entry.gz);
    }
    return next();
  }

  return {
    name: 'knowledge-order:builtin-content',
    /** @param {any} server */
    configureServer(server) {
      server.middlewares.use(middleware);
      warmSearchInBackground();
    },
    /** @param {any} server */
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
      warmSearchInBackground();
    },
    /** @param {any} _outputOptions */
    generateBundle(_outputOptions) {
      const c = refreshSearch();
      const ctx = /** @type {any} */ (this);
      ctx.emitFile({ type: 'asset', fileName: 'builtin/catalog.json', source: c.catalogJson });
      ctx.emitFile({ type: 'asset', fileName: 'builtin/search-index.json', source: c.searchJson });
      ctx.emitFile({
        type: 'asset',
        fileName: 'builtin/glossary.json',
        source: existsSync(glossaryFile)
          ? readFileSync(glossaryFile, 'utf8')
          : JSON.stringify({ version: 1, updatedAt: null, terms: [] }),
      });
      for (const f of listFiles()) {
        ctx.emitFile({
          type: 'asset',
          fileName: `builtin/courses/${f}`,
          source: readFileSync(join(coursesDir, f), 'utf8'),
        });
      }
    },
  };
}
