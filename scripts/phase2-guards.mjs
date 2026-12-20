/**
 * Phase 2 回归守卫（纯逻辑 + 静态断言）
 *
 * 用法：node scripts/phase2-guards.mjs
 *
 * 覆盖：
 *   - 「已掌握」唯一口径：isMasteredRecord / countMastered（连续答对 ≥2）；isSolved 仍按 lastCorrect
 *   - 路由精确匹配：python vs python-foundations-data、cs146s-w1 vs cs146s-w10、/learning-map vs /learning-map/:domain
 *   - 全站搜索：索引构建、多 token AND、排序、空查询、跳转地址、缓存
 *   - 代码高亮：highlight.js 输出转义、未知语言降级、语言标签映射
 *   - 阅读位置：按课程读写、比例裁剪、最近位置、损坏数据回退
 *   - 静态断言：--bg-soft 已定义、图示 CSS 无系统深色覆写、antd 已移除、Markdown 使用 CodeBlock / table-scroll
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, '.tmp-phase2-guards');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, 'guards.mjs');

await build({
  stdin: {
    contents: `
export {
  isMasteredRecord,
  countMastered,
  isSolved,
  isMastered,
  chapterProgress,
  recordAttempt,
} from './src/store/studyState.ts';
export { matchCourseRoute, isLearningMapActive, isNavTargetActive } from './src/utils/navMatch.ts';
export {
  buildSearchIndex,
  searchIndex,
  searchCourses,
  getSearchIndex,
  resultHref,
  tokenize,
  stripMarkdown,
  TYPE_LABEL,
} from './src/search/searchIndex.ts';
export { highlightCode, languageLabel } from './src/components/CodeBlock.tsx';
export {
  READING_POSITION_KEY,
  loadReadingPositions,
  getReadingPosition,
  saveReadingPosition,
  latestReadingPosition,
  clearReadingPosition,
} from './src/utils/readingPosition.ts';
export { parseReminderMinutes, reminderShownKey } from './src/components/StudyReminder.tsx';
`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
  logLevel: 'error',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  define: {
    'import.meta.env': JSON.stringify({ BASE_URL: '/', VITE_API_BASE: '/api' }),
  },
  external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom'],
});

const mod = await import(pathToFileURL(outFile).href);
const {
  isMasteredRecord,
  countMastered,
  isSolved,
  isMastered,
  chapterProgress,
  recordAttempt,
  matchCourseRoute,
  isLearningMapActive,
  isNavTargetActive,
  buildSearchIndex,
  searchIndex,
  searchCourses,
  getSearchIndex,
  resultHref,
  tokenize,
  TYPE_LABEL,
  highlightCode,
  languageLabel,
  READING_POSITION_KEY,
  loadReadingPositions,
  getReadingPosition,
  saveReadingPosition,
  latestReadingPosition,
  clearReadingPosition,
  parseReminderMinutes,
  reminderShownKey,
} = mod;

let pass = 0;
let fail = 0;
const check = (name, cond, detail = '') => {
  if (cond) {
    pass += 1;
    console.log(`✓ ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    fail += 1;
    console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
};
const read = (rel) => readFileSync(join(root, rel), 'utf8');

try {
  /* ─────────── 1. 已掌握口径 ─────────── */
  check('isMasteredRecord：空记录不掌握', isMasteredRecord(undefined) === false && isMasteredRecord(null) === false);
  check(
    'isMasteredRecord：连续答对 <2 不算掌握',
    isMasteredRecord({ consecutiveCorrect: 0 }) === false && isMasteredRecord({ consecutiveCorrect: 1 }) === false,
  );
  check(
    'isMasteredRecord：连续答对 ≥2 才算掌握',
    isMasteredRecord({ consecutiveCorrect: 2 }) === true && isMasteredRecord({ consecutiveCorrect: 5 }) === true,
  );
  check(
    'countMastered：仅统计连续答对 ≥2 的记录',
    countMastered({
      a: { consecutiveCorrect: 0 },
      b: { consecutiveCorrect: 1 },
      c: { consecutiveCorrect: 2 },
      d: { consecutiveCorrect: 4 },
    }) === 2,
  );

  const fakeExercise = {
    id: 'guard-ex-1',
    type: 'single',
    difficulty: 1,
    question: 'guard',
    options: [{ value: 'A', text: 'A' }],
    answer: 'A',
  };
  const attempt = (correct) =>
    recordAttempt({
      exercise: fakeExercise,
      courseId: 'guard-course',
      chapterId: 'guard-ch',
      correct,
      score: correct ? 1 : 0,
      durationMs: 1000,
      answer: 'A',
    });
  const fakeChapter = { exercises: [{ id: 'guard-ex-1' }, { id: 'guard-ex-2' }] };

  attempt(true);
  check(
    'isSolved：答对 1 次即为已答对，但不等于已掌握',
    isSolved('guard-ex-1') === true && isMastered('guard-ex-1') === false,
  );
  const p1 = chapterProgress(fakeChapter);
  check('chapterProgress：按已答对 / 总题数计算', p1.done === 1 && p1.total === 2 && p1.ratio === 0.5, JSON.stringify(p1));
  attempt(true);
  check('isMastered：连续答对 2 次后为已掌握', isMastered('guard-ex-1') === true);
  attempt(false);
  check(
    'isSolved/isMastered：答错后连续答对清零',
    isSolved('guard-ex-1') === false && isMastered('guard-ex-1') === false,
  );

  /* ─────────── 2. 路由精确匹配 ─────────── */
  check('matchCourseRoute：python 课程页命中', matchCourseRoute('/course/python/chapter/python-1', 'python') === true);
  check(
    'matchCourseRoute：python 不误匹配 python-foundations-data',
    matchCourseRoute('/course/python-foundations-data', 'python') === false &&
      matchCourseRoute('/course/python-foundations-data/chapter/x', 'python') === false,
  );
  check(
    'matchCourseRoute：python-foundations-data 自身命中',
    matchCourseRoute('/course/python-foundations-data/chapter/x', 'python-foundations-data') === true,
  );
  check(
    'matchCourseRoute：cs146s-w1 不误匹配 cs146s-w10',
    matchCourseRoute('/practice/cs146s-w10/ch', 'cs146s-w1') === false &&
      matchCourseRoute('/practice/cs146s-w1/ch', 'cs146s-w1') === true,
  );
  check('matchCourseRoute：非课程路由不命中', matchCourseRoute('/knowledge', 'python') === false);

  check(
    'isLearningMapActive：/learning-map 仅默认高亮 ai',
    isLearningMapActive('/learning-map', 'ai') === true && isLearningMapActive('/learning-map', 'quant') === false,
  );
  check(
    'isLearningMapActive：/learning-map/:domain 精确高亮',
    isLearningMapActive('/learning-map/quant', 'quant') === true &&
      isLearningMapActive('/learning-map/quant', 'ai') === false &&
      isLearningMapActive('/learning-map/quant/extra', 'quant') === false,
  );
  check(
    'isNavTargetActive：/learning-map 不误匹配子路径',
    isNavTargetActive('/learning-map/quant', '/learning-map') === false &&
      isNavTargetActive('/learning-map', '/learning-map') === true,
  );
  check(
    'isNavTargetActive：非精确前缀不误匹配',
    isNavTargetActive('/course/python-foundations-data', '/course/python', false) === false &&
      isNavTargetActive('/course/python/chapter/1', '/course/python', false) === true &&
      isNavTargetActive('/course/python/chapter/1', '/course/python') === false,
  );

  /* ─────────── 3. 全站搜索 ─────────── */
  const fakeCourses = [
    {
      id: 'py',
      title: 'Python 基础',
      subtitle: '零基础入门',
      description: '学习 Python 与 Pandas 数据处理',
      targetAudience: '初学者',
      domainId: 'data',
      seriesId: 'py-track',
      chapters: [
        {
          id: 'py-1',
          title: '变量与类型',
          goal: '理解变量与引用',
          lessons: [
            {
              id: 'py-l-1',
              title: '变量赋值',
              content: '变量是标签，Pandas 数据框也是引用。',
              tips: [{ text: '注意引用语义' }],
            },
          ],
          exercises: [
            {
              id: 'py-e1',
              type: 'single',
              question: 'Pandas 中如何读取 CSV？',
              options: [
                { value: 'A', text: 'read_csv' },
                { value: 'B', text: 'read_excel' },
              ],
              answer: 'A',
              explanation: '使用 read_csv 读取 CSV 文件',
              tags: ['pandas'],
            },
          ],
        },
      ],
    },
  ];
  const fakeDomains = [{ id: 'data', title: '数据分析' }];
  const index = buildSearchIndex(fakeCourses, fakeDomains);
  check('buildSearchIndex：生成课程/章节/知识点/习题四类文档', index.length === 4, String(index.length));
  check('searchIndex：空查询返回空数组', searchIndex(index, '').length === 0 && searchIndex(index, '   ').length === 0);
  check('tokenize：小写归一化并去重', JSON.stringify(tokenize('Pandas  pandas   CSV')) === JSON.stringify(['pandas', 'csv']));

  const pandasResults = searchIndex(index, 'Pandas');
  check('searchIndex：Pandas 命中', pandasResults.length >= 3, String(pandasResults.length));
  check(
    'searchIndex：标题命中习题排在课程正文命中之前',
    pandasResults[0]?.type === 'exercise' && pandasResults[0]?.exerciseId === 'py-e1',
    `${pandasResults[0]?.type} ${pandasResults[0]?.score}`,
  );
  check(
    'searchIndex：多 token AND 生效',
    searchIndex(index, 'pandas 读取').some((r) => r.exerciseId === 'py-e1') &&
      searchIndex(index, 'pandas 不存在的词xyz').length === 0,
  );
  check(
    'searchIndex：正文/选项命中（read_csv）',
    searchIndex(index, 'read_csv').some((r) => r.type === 'exercise'),
  );
  const limited = searchIndex(index, 'pandas', 1);
  const typeCounts = limited.reduce((acc, r) => ((acc[r.type] = (acc[r.type] ?? 0) + 1), acc), {});
  check('searchIndex：perTypeLimit 限制每组数量', Object.values(typeCounts).every((n) => n <= 1), JSON.stringify(typeCounts));

  check('resultHref：课程', resultHref({ type: 'course', courseId: 'py' }) === '/course/py');
  check(
    'resultHref：章节',
    resultHref({ type: 'chapter', courseId: 'py', chapterId: 'py-1' }) === '/course/py/chapter/py-1',
  );
  check(
    'resultHref：知识点带 ?lesson=',
    resultHref({ type: 'lesson', courseId: 'py', chapterId: 'py-1', lessonId: 'py-l-1' }) ===
      '/course/py/chapter/py-1?lesson=py-l-1',
  );
  check(
    'resultHref：习题带 ?exercise=',
    resultHref({ type: 'exercise', courseId: 'py', chapterId: 'py-1', exerciseId: 'py-e1' }) ===
      '/practice/py/py-1?exercise=py-e1',
  );
  check('TYPE_LABEL：四类标签齐全', ['course', 'chapter', 'lesson', 'exercise'].every((k) => Boolean(TYPE_LABEL[k])));
  check(
    'getSearchIndex：相同引用复用缓存，新引用重建',
    getSearchIndex(fakeCourses, fakeDomains) === getSearchIndex(fakeCourses, fakeDomains) &&
      getSearchIndex(fakeCourses, fakeDomains) !== getSearchIndex([...fakeCourses], fakeDomains),
  );
  check('searchCourses：一步查询可用', searchCourses(fakeCourses, '变量', fakeDomains).length > 0);

  /* ─────────── 4. 代码高亮安全 ─────────── */
  const rawHtml = '<script>alert(1)</script>';
  const plain = highlightCode(rawHtml, 'text');
  check('highlightCode：text 类型转义 <script>', plain.html.includes('&lt;script&gt;') && !plain.html.includes('<script>'), plain.html);
  const unknown = highlightCode('<img src=x onerror=alert(1)>', 'unknownlang');
  check('highlightCode：未知语言按纯文本转义', unknown.html.includes('&lt;img') && !unknown.html.includes('<img'), unknown.html);
  const py = highlightCode('def foo():\n    return "<b>"', 'python');
  check(
    'highlightCode：Python 高亮并转义字符串内标签',
    py.hljsLang === 'python' && py.html.includes('hljs-keyword') && py.html.includes('&lt;b&gt;') && !py.html.includes('<b>'),
    py.hljsLang ?? '无',
  );
  const pyDanger = highlightCode('x = "<script>alert(1)</script>"', 'python');
  check('highlightCode：高亮结果不包含可执行 <script>', !pyDanger.html.includes('<script>'));
  const toml = highlightCode('a = 1', 'toml');
  check('highlightCode：toml 别名映射到 ini', toml.hljsLang === 'ini');
  const csv = highlightCode('a,b\n1,2', 'csv');
  check('highlightCode：csv 降级为转义纯文本', !csv.hljsLang && csv.html.includes('a,b'));
  check(
    'languageLabel：语言显示名映射',
    languageLabel('py') === 'Python' &&
      languageLabel('tsx') === 'TSX' &&
      languageLabel('sql') === 'SQL' &&
      languageLabel(undefined) === 'Text' &&
      languageLabel('whatever') === 'whatever',
  );

  /* ─────────── 5. 阅读位置 ─────────── */
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
  try {
    check('readingPosition：独立存储 key', READING_POSITION_KEY === 'knowledge-order:reading-position:v1');
    const saved = saveReadingPosition('py', { chapterId: 'py-1', lessonId: 'py-l-2', scrollRatio: 0.4 });
    check('saveReadingPosition：写入并返回记录', Boolean(saved && saved.chapterId === 'py-1' && saved.lessonId === 'py-l-2'), JSON.stringify(saved));
    check(
      'getReadingPosition：按课程读取',
      getReadingPosition('py')?.lessonId === 'py-l-2' && getReadingPosition('algo') === undefined,
    );
    const clamped = saveReadingPosition('py', { chapterId: 'py-1', lessonId: 'py-l-2', scrollRatio: 1.5 });
    check('saveReadingPosition：比例裁剪到 0~1', clamped?.scrollRatio === 1);
    const t0 = Date.now();
    while (Date.now() === t0) {
      /* 等待 1ms，确保 updatedAt 不同 */
    }
    saveReadingPosition('algo', { chapterId: 'algo-1', lessonId: 'algo-l-1', scrollRatio: 0.2 });
    const latest = latestReadingPosition();
    check('latestReadingPosition：返回最近更新的课程', latest?.courseId === 'algo' && latest?.position.chapterId === 'algo-1', JSON.stringify(latest));
    const both = loadReadingPositions();
    check('loadReadingPositions：按课程分别保存', both.py?.lessonId === 'py-l-2' && both.algo?.lessonId === 'algo-l-1');
    clearReadingPosition('algo');
    check('clearReadingPosition：只清除指定课程', getReadingPosition('algo') === undefined && getReadingPosition('py') !== undefined);
    store.set(READING_POSITION_KEY, '{bad json');
    check('loadReadingPositions：损坏 JSON 回退为空', Object.keys(loadReadingPositions()).length === 0);
    store.set(READING_POSITION_KEY, JSON.stringify({ py: { chapterId: 'c', lessonId: 'l', scrollRatio: 0.5 }, bad: { chapterId: 1 } }));
    check('loadReadingPositions：过滤非法条目', getReadingPosition('py')?.scrollRatio === 0.5 && getReadingPosition('bad') === undefined);
  } finally {
    delete globalThis.window;
  }

  /* ─────────── 6. 提醒时间解析 ─────────── */
  check(
    'parseReminderMinutes：合法/非法时间',
    parseReminderMinutes('09:30') === 570 &&
      parseReminderMinutes('00:00') === 0 &&
      parseReminderMinutes('23:59') === 1439 &&
      parseReminderMinutes('') === null &&
      parseReminderMinutes('24:00') === null &&
      parseReminderMinutes('9:5') === null &&
      parseReminderMinutes(undefined) === null,
  );
  check('reminderShownKey：按日期生成独立 key', reminderShownKey('2026-12-20') === 'ko:reminder-shown:2026-12-20');

  /* ─────────── 7. 静态断言 ─────────── */
  const globalCss = read('src/styles/global.css');
  check('global.css：--bg-soft 已定义', /--bg-soft:\s*#[0-9a-fA-F]{3,8}/.test(globalCss));
  const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const cssFile of ['src/components/diagrams/diagrams.css', 'src/components/diagrams/web-crawling-diagrams.css']) {
    const css = stripComments(read(cssFile));
    check(`${cssFile}：无系统深色覆写`, !css.includes('prefers-color-scheme'));
  }
  const pkg = JSON.parse(read('package.json'));
  const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  check('package.json：已移除 antd', !('antd' in allDeps));
  check('package.json：包含 highlight.js', Boolean(allDeps['highlight.js']));
  const viteCfg = read('vite.config.ts');
  check('vite.config.ts：无 antd 分包', !viteCfg.includes('antd'));
  const mainTsx = read('src/main.tsx');
  check('main.tsx：使用本地 reset.css 而非 antd', mainTsx.includes("import './styles/reset.css'") && !mainTsx.includes('antd'));
  check('reset.css：文件存在', existsSync(join(root, 'src/styles/reset.css')));

  const md = read('src/components/Markdown.tsx');
  check('Markdown.tsx：代码块使用 CodeBlock', md.includes("import { CodeBlock } from './CodeBlock'") && md.includes('<CodeBlock'));
  check('Markdown.tsx：不再有裸 <pre data-lang>', !/<pre\s+data-lang/.test(md));
  check(
    'Markdown.tsx：宽表格包装为可滚动 region',
    md.includes('table-scroll') && md.includes('role="region"') && md.includes('表格，可横向滚动'),
  );
  check('CodeBlock.tsx：保留 <pre data-lang> 结构', /<pre\s+data-lang=\{lang\}/.test(read('src/components/CodeBlock.tsx')));
  const chapterPage = read('src/pages/ChapterPage.tsx');
  check(
    'ChapterPage：小节深链/进度条/回顶/快捷键/阅读位置',
    ['useSearchParams', 'lessonParam', 'reading-progress', 'back-to-top', 'ArrowRight', 'saveReadingPosition'].every((k) =>
      chapterPage.includes(k),
    ),
  );
  const appLayout = read('src/components/AppLayout.tsx');
  check(
    'AppLayout：挂载搜索面板与学习提醒',
    appLayout.includes('<SearchPalette') && appLayout.includes('<StudyReminder') && appLayout.includes('SearchPalette'),
  );

  console.log(`\nPhase 2 守卫：${pass} 通过，${fail} 失败`);
  process.exitCode = fail === 0 ? 0 : 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
