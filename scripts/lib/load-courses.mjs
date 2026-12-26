/**
 * JSON 唯一内容源加载器（供所有 Node 校验/报告/验证脚本共用）。
 * 替代已移除的 src/content/index.ts esbuild 打包入口。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadDomains(root = DEFAULT_ROOT) {
  const file = join(root, 'content-data', 'domains.json');
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function loadAllCourses(root = DEFAULT_ROOT) {
  const dir = join(root, 'content-data', 'courses');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
}

export function loadCourseById(id, root = DEFAULT_ROOT) {
  const file = join(root, 'content-data', 'courses', `${id}.json`);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}
