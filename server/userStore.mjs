/**
 * 用户学习状态持久化（拆分存储）
 *
 * 与课程内容（content-data/courses/*.json）分离，保存在 content-data/user/：
 *  - progress.json：进度类数据（mastery / daily / lessons / plan / streakDays ...）
 *  - notes.json   ：笔记与知识库（notes / knowledge / tombstones）
 *
 * 每个文件结构：{ version: 1, revision, updatedAt, data }
 * 写入采用 revision CAS（乐观并发）：客户端携带 baseRevision，与服务端当前 revision
 * 不一致时返回冲突与当前已存储内容，由客户端合并后重试。
 *
 * 目录可通过 USER_DATA_DIR 环境变量覆盖（测试隔离用）。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const USER_STATE_VERSION = 1;

const isPlainObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/** 校验进度数据（返回错误列表，空数组表示通过） */
export function validateProgressData(data) {
  if (!isPlainObject(data)) return ['data 必须是对象'];
  const errors = [];
  for (const key of ['mastery', 'daily', 'lessons', 'plan']) {
    if (!isPlainObject(data[key])) errors.push(`${key} 必须是对象`);
  }
  if (!isFiniteNumber(data.streakDays)) errors.push('streakDays 必须是数字');
  if (data.longestStreak !== undefined && !isFiniteNumber(data.longestStreak)) {
    errors.push('longestStreak 必须是数字');
  }
  if (data.updatedAt !== undefined && !isFiniteNumber(data.updatedAt)) errors.push('updatedAt 必须是数字');
  if (data.lastActiveDate !== undefined && typeof data.lastActiveDate !== 'string') {
    errors.push('lastActiveDate 必须是字符串');
  }
  if (data.favoriteCourse !== undefined && typeof data.favoriteCourse !== 'string') {
    errors.push('favoriteCourse 必须是字符串');
  }
  if (data.tombstones !== undefined && !isPlainObject(data.tombstones)) errors.push('tombstones 必须是对象');
  if (data.projects !== undefined && !isPlainObject(data.projects)) errors.push('projects 必须是对象');
  return errors;
}

/** 校验笔记 / 知识库数据（返回错误列表，空数组表示通过） */
export function validateNotesData(data) {
  if (!isPlainObject(data)) return ['data 必须是对象'];
  const errors = [];
  for (const key of ['notes', 'knowledge']) {
    if (!isPlainObject(data[key])) errors.push(`${key} 必须是对象`);
  }
  if (data.tombstones !== undefined && !isPlainObject(data.tombstones)) errors.push('tombstones 必须是对象');
  if (data.projects !== undefined && !isPlainObject(data.projects)) errors.push('projects 必须是对象');
  return errors;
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

/**
 * 创建用户状态存储。
 * @param {{ dir: string }} options 存储目录（content-data/user 或 USER_DATA_DIR）
 */
export function createUserStore({ dir }) {
  const files = { progress: join(dir, 'progress.json'), notes: join(dir, 'notes.json') };

  function readStored(kind) {
    const file = files[kind];
    if (!existsSync(file)) return null;
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'));
      if (
        !isPlainObject(parsed) ||
        !Number.isInteger(parsed.revision) ||
        parsed.revision < 0 ||
        !isPlainObject(parsed.data)
      ) {
        console.error(`[userStore] ${kind} 文件结构不正确，已忽略：${file}`);
        return null;
      }
      return parsed;
    } catch (e) {
      console.error(`[userStore] ${kind} 文件解析失败，已忽略：${file}`, e instanceof Error ? e.message : e);
      return null;
    }
  }

  function put(kind, baseRevision, data) {
    const current = readStored(kind);
    const currentRevision = current?.revision ?? 0;
    if (baseRevision !== currentRevision) {
      return { conflict: true, current };
    }
    const next = { version: USER_STATE_VERSION, revision: currentRevision + 1, updatedAt: Date.now(), data };
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    atomicWrite(files[kind], JSON.stringify(next, null, 2));
    return { conflict: false, revision: next.revision, updatedAt: next.updatedAt };
  }

  return {
    dir,
    files,
    /** 读取当前已存储的进度与笔记（不存在则为 null） */
    getState() {
      return { progress: readStored('progress'), notes: readStored('notes') };
    },
    /** 写入进度数据；baseRevision 与服务端当前 revision 不一致时返回冲突 */
    putProgress(baseRevision, data) {
      return put('progress', baseRevision, data);
    },
    /** 写入笔记 / 知识库数据；baseRevision 与服务端当前 revision 不一致时返回冲突 */
    putNotes(baseRevision, data) {
      return put('notes', baseRevision, data);
    },
  };
}
