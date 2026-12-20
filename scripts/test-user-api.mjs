/**
 * 用户学习状态持久化 API 测试（自起独立服务 + 临时 USER_DATA_DIR，不触碰 content-data/user）
 *
 * 用法：node scripts/test-user-api.mjs
 * 覆盖：GET 空状态 → PUT 首次写入 → revision 递增 → 409 冲突（返回当前存储）→ 400 校验 →
 *       progress / notes 互不影响 → 原子写（无残留 .tmp）→ 落盘文件结构。
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}/api`;
const TMP_DIR_NAME = '.tmp-user-test';
const TMP_DIR = join(root, TMP_DIR_NAME);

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

async function j(url, init) {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

function makeProgress(extra = {}) {
  return {
    mastery: {
      'py-1-e1': {
        exerciseId: 'py-1-e1',
        courseId: 'python',
        chapterId: 'python-1',
        attemptCount: 2,
        correctCount: 2,
        consecutiveCorrect: 2,
        lastCorrect: true,
        lastAttemptAt: 1700000000000,
        everWrong: false,
        bookmarked: false,
      },
    },
    daily: { '2026-01-01': { date: '2026-01-01', attempts: 2, correct: 2, solved: 1, minutes: 3 } },
    lessons: {},
    plan: { dailyGoal: 20, activeWeekdays: [1, 2, 3, 4, 5, 6, 0], reminderEnabled: false, startDate: '2026-01-01' },
    streakDays: 3,
    longestStreak: 5,
    updatedAt: 1700000000000,
    ...extra,
  };
}

function makeNotes(extra = {}) {
  return {
    notes: {
      note_1: {
        id: 'note_1',
        targetType: 'lesson',
        targetId: 'py-1-l1',
        courseId: 'python',
        chapterId: 'python-1',
        targetTitle: '变量',
        content: '笔记内容',
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
      },
    },
    knowledge: {},
    ...extra,
  };
}

// 清理上次残留
rmSync(TMP_DIR, { recursive: true, force: true });

const child = spawn(process.execPath, ['server/index.mjs'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT), USER_DATA_DIR: TMP_DIR_NAME },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => (serverLog += String(d)));
child.stderr.on('data', (d) => (serverLog += String(d)));

async function waitForServer() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return true;
    } catch {
      /* not ready */
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

try {
  const ready = await waitForServer();
  if (!ready) {
    console.error('服务未能启动：\n' + serverLog);
    process.exitCode = 1;
  } else {
    // 1. 初始为空
    let r = await j(`${BASE}/user/state`);
    check('GET /api/user/state 初始为空', r.status === 200 && r.data.progress === null && r.data.notes === null);

    // 2. 首次写入 progress（baseRevision 0）
    const progress1 = makeProgress();
    r = await j(`${BASE}/user/progress`, { method: 'PUT', body: JSON.stringify({ baseRevision: 0, data: progress1 }) });
    check('PUT progress 首次写入成功', r.status === 200 && r.data.revision === 1 && typeof r.data.updatedAt === 'number', `revision=${r.data.revision}`);

    // 3. 读取回显
    r = await j(`${BASE}/user/state`);
    check(
      'GET state 返回已存 progress 且 notes 仍为空',
      r.status === 200 &&
        r.data.progress?.revision === 1 &&
        r.data.progress?.data?.streakDays === 3 &&
        r.data.progress?.data?.mastery?.['py-1-e1']?.correctCount === 2 &&
        r.data.notes === null,
    );
    check('存储结构包含 version / revision / updatedAt / data', r.data.progress?.version === 1 && r.data.progress?.updatedAt > 0);

    // 4. 旧 baseRevision → 409 并返回当前存储
    r = await j(`${BASE}/user/progress`, {
      method: 'PUT',
      body: JSON.stringify({ baseRevision: 0, data: makeProgress({ streakDays: 99 }) }),
    });
    check(
      'PUT progress 旧 baseRevision 返回 409 + 当前存储',
      r.status === 409 && r.data.error === 'revision_conflict' && r.data.progress?.revision === 1 && r.data.progress?.data?.streakDays === 3,
    );

    // 5. revision 递增
    r = await j(`${BASE}/user/progress`, {
      method: 'PUT',
      body: JSON.stringify({ baseRevision: 1, data: makeProgress({ streakDays: 4 }) }),
    });
    check('PUT progress baseRevision=1 → revision 2', r.status === 200 && r.data.revision === 2);

    // 6. 并发冲突：用 baseRevision 1 再写
    r = await j(`${BASE}/user/progress`, {
      method: 'PUT',
      body: JSON.stringify({ baseRevision: 1, data: makeProgress({ streakDays: 5 }) }),
    });
    check('并发冲突返回 409 且内容为 revision 2 的数据', r.status === 409 && r.data.progress?.revision === 2 && r.data.progress?.data?.streakDays === 4);

    // 7. 400 校验
    const badBodies = [
      ['data 非对象', { baseRevision: 2, data: 'oops' }],
      ['mastery 为数组', { baseRevision: 2, data: makeProgress({ mastery: [] }) }],
      ['缺少 streakDays', { baseRevision: 2, data: (() => { const p = makeProgress(); delete p.streakDays; return p; })() }],
      ['plan 非对象', { baseRevision: 2, data: makeProgress({ plan: null }) }],
      ['baseRevision 为负', { baseRevision: -1, data: makeProgress() }],
      ['baseRevision 非整数', { baseRevision: '2', data: makeProgress() }],
      ['缺少 baseRevision', { data: makeProgress() }],
    ];
    for (const [name, body] of badBodies) {
      r = await j(`${BASE}/user/progress`, { method: 'PUT', body: JSON.stringify(body) });
      check(`PUT progress 400：${name}`, r.status === 400, `HTTP ${r.status}`);
    }
    r = await j(`${BASE}/user/state`);
    check('400 请求未改动已存数据', r.data.progress?.revision === 2 && r.data.progress?.data?.streakDays === 4);

    // 8. notes 独立存储
    r = await j(`${BASE}/user/notes`, { method: 'PUT', body: JSON.stringify({ baseRevision: 0, data: makeNotes() }) });
    check('PUT notes 首次写入成功（revision 1）', r.status === 200 && r.data.revision === 1);
    r = await j(`${BASE}/user/state`);
    check(
      'notes 写入不影响 progress',
      r.data.notes?.revision === 1 && r.data.notes?.data?.notes?.note_1?.content === '笔记内容' && r.data.progress?.revision === 2,
    );

    // 9. notes 409
    r = await j(`${BASE}/user/notes`, { method: 'PUT', body: JSON.stringify({ baseRevision: 0, data: makeNotes({ notes: {} }) }) });
    check('PUT notes 旧 baseRevision 返回 409 + 当前 notes', r.status === 409 && r.data.notes?.revision === 1 && Boolean(r.data.notes?.data?.notes?.note_1));

    // 10. notes 400
    for (const [name, body] of [
      ['notes 为数组', { baseRevision: 1, data: makeNotes({ notes: [] }) }],
      ['knowledge 缺失', { baseRevision: 1, data: { notes: {} } }],
      ['tombstones 非对象', { baseRevision: 1, data: makeNotes({ tombstones: 'x' }) }],
    ]) {
      r = await j(`${BASE}/user/notes`, { method: 'PUT', body: JSON.stringify(body) });
      check(`PUT notes 400：${name}`, r.status === 400, `HTTP ${r.status}`);
    }

    // 11. 原子写：落盘文件结构 + 无残留临时文件
    const progressFile = join(TMP_DIR, 'progress.json');
    const notesFile = join(TMP_DIR, 'notes.json');
    check('progress.json / notes.json 已落盘', existsSync(progressFile) && existsSync(notesFile));
    const diskProgress = JSON.parse(readFileSync(progressFile, 'utf8'));
    check('落盘 progress.json 结构正确', diskProgress.version === 1 && diskProgress.revision === 2 && diskProgress.data.streakDays === 4);
    const leftovers = readdirSync(TMP_DIR).filter((f) => f.endsWith('.tmp'));
    check('无残留 .tmp 临时文件', leftovers.length === 0, leftovers.join(', '));
    check('临时目录仅含两个状态文件', readdirSync(TMP_DIR).sort().join(',') === 'notes.json,progress.json', readdirSync(TMP_DIR).join(', '));

    // 12. 重启服务后数据仍在（持久化生效）
    child.kill();
    await new Promise((res) => child.once('exit', res));
    const child2 = spawn(process.execPath, ['server/index.mjs'], {
      cwd: root,
      env: { ...process.env, PORT: String(PORT), USER_DATA_DIR: TMP_DIR_NAME },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child2.stderr.on('data', (d) => (serverLog += String(d)));
    try {
      if (await waitForServer()) {
        r = await j(`${BASE}/user/state`);
        check('重启后仍可读到 progress 与 notes', r.data.progress?.revision === 2 && r.data.notes?.revision === 1);
      } else {
        check('重启后仍可读到 progress 与 notes', false, '服务重启失败');
      }
    } finally {
      child2.kill();
      await new Promise((res) => child2.once('exit', res));
    }
  }
} finally {
  try {
    child.kill();
  } catch {
    /* ignore */
  }
  rmSync(TMP_DIR, { recursive: true, force: true });
}

console.log(`\n结果：${pass}/${pass + fail} 通过`);
process.exitCode = fail === 0 ? 0 : 1;
