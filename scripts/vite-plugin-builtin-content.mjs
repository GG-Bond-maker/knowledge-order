/**
 * Vite 插件：为「无后端」场景提供内置内容兜底资产（与 /api 同源，均为 content-data JSON）
 *
 *  - dev / preview：按请求提供
 *      /builtin/catalog.json
 *      /builtin/search-index.json
 *      /builtin/courses/<courseId>.json
 *  - build：把上述文件写入 dist/builtin/（纯静态 JSON，不计入首屏 JS 预算）
 *
 * 数据源与 server/index.mjs 完全一致（server/catalog.mjs + server/search.mjs），
 * 因此前端在「有后端」与「无后端」两种模式下看到的内容与搜索排序一致。
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { buildCatalog, COURSE_ID_RE } from '../server/catalog.mjs';
import { buildSearchDocs } from '../server/search.mjs';

/**
 * @param {{ root?: string }} [options]
 */
export function builtinContentPlugin(options = {}) {
  const root = options.root ?? process.cwd();
  const coursesDir = join(root, 'content-data', 'courses');
  const domainsFile = join(root, 'content-data', 'domains.json');

  /** @type {{ stamp: string | null, catalogJson: string, searchJson: string }} */
  let cache = { stamp: null, catalogJson: '', searchJson: '' };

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

  function refresh() {
    const stamp = currentStamp();
    if (cache.stamp === stamp) return cache;
    const catalog = buildCatalog({ coursesDir, domainsFile });
    /** @type {any[]} */
    const courses = [];
    for (const f of listFiles()) {
      try {
        courses.push(JSON.parse(readFileSync(join(coursesDir, f), 'utf8')));
      } catch (e) {
        console.error(`[builtin-content] 课程文件解析失败：${f}`, e instanceof Error ? e.message : e);
      }
    }
    const docs = buildSearchDocs(courses, catalog.domains);
    cache = {
      stamp,
      catalogJson: JSON.stringify(catalog),
      searchJson: JSON.stringify({ version: 1, docs }),
    };
    return cache;
  }

  /** @param {string} id */
  function readCourseJson(id) {
    if (!COURSE_ID_RE.test(id)) return null;
    const file = resolve(coursesDir, `${id}.json`);
    if (!file.startsWith(coursesDir + sep) || !existsSync(file)) return null;
    try {
      return readFileSync(file, 'utf8');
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
    const sendJson = (/** @type {string} */ body) => {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(body);
    };
    if (url === '/builtin/catalog.json') return sendJson(refresh().catalogJson);
    if (url === '/builtin/search-index.json') return sendJson(refresh().searchJson);
    const m = /^\/builtin\/courses\/([^/]+)\.json$/.exec(url);
    if (m) {
      let id = m[1];
      try {
        id = decodeURIComponent(id);
      } catch {
        /* keep raw */
      }
      const body = readCourseJson(id);
      if (body == null) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: '课程不存在' }));
        return undefined;
      }
      return sendJson(body);
    }
    return next();
  }

  return {
    name: 'knowledge-order:builtin-content',
    /** @param {any} server */
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    /** @param {any} server */
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
    /** @param {any} _outputOptions */
    generateBundle(_outputOptions) {
      const state = refresh();
      // @ts-expect-error -- Rollup 插件上下文在 generateBundle 中可用
      this.emitFile({ type: 'asset', fileName: 'builtin/catalog.json', source: state.catalogJson });
      // @ts-expect-error -- 同上
      this.emitFile({ type: 'asset', fileName: 'builtin/search-index.json', source: state.searchJson });
      for (const f of listFiles()) {
        // @ts-expect-error -- 同上
        this.emitFile({
          type: 'asset',
          fileName: `builtin/courses/${f}`,
          source: readFileSync(join(coursesDir, f), 'utf8'),
        });
      }
    },
  };
}
