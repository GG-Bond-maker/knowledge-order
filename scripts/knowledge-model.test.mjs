import test from 'node:test';
import assert from 'node:assert/strict';
import {
  backlinksFor,
  entryFromNote,
  filterKnowledgeEntries,
  knowledgeStats,
  normalizeTags,
} from '../src/knowledge/model.ts';

const note = {
  id: 'note_1',
  targetType: 'lesson',
  targetId: 'lesson-attention',
  courseId: 'llm-a1',
  chapterId: 'llm-a1-c1',
  targetTitle: '自注意力',
  content: 'QK 点积决定注意力权重。',
  createdAt: 100,
  updatedAt: 200,
};

const entries = [
  {
    id: 'kb_1',
    title: 'Attention 速记',
    content: 'Self-attention 的核心是 query 与 key 的相似度。',
    tags: ['Transformer', '注意力'],
    links: [],
    createdAt: 100,
    updatedAt: 300,
  },
  {
    id: 'kb_2',
    title: 'KV Cache',
    content: '推理时缓存历史 key/value，避免重复计算。',
    tags: ['推理优化'],
    links: ['kb_1'],
    createdAt: 200,
    updatedAt: 200,
  },
  {
    id: 'kb_3',
    title: 'RoPE',
    content: '通过旋转位置编码注入相对位置信息。',
    tags: ['Transformer'],
    links: [],
    createdAt: 300,
    updatedAt: 100,
  },
];

test('normalizeTags trims, splits Chinese commas, and removes duplicates', () => {
  assert.deepEqual(normalizeTags(' Transformer，注意力, Transformer,  '), ['Transformer', '注意力']);
});

test('entryFromNote preserves the learning source and note content', () => {
  const entry = entryFromNote(note, 500);
  assert.equal(entry.id, 'kb_note_note_1');
  assert.equal(entry.title, '自注意力');
  assert.equal(entry.content, 'QK 点积决定注意力权重。');
  assert.deepEqual(entry.source, {
    kind: 'lesson',
    courseId: 'llm-a1',
    chapterId: 'llm-a1-c1',
    targetId: 'lesson-attention',
    title: '自注意力',
  });
  assert.equal(entry.originNoteId, 'note_1');
  assert.equal(entry.createdAt, 100);
  assert.equal(entry.updatedAt, 500);
});

test('filterKnowledgeEntries matches title, content, and tags case-insensitively', () => {
  assert.deepEqual(
    filterKnowledgeEntries(entries, 'transformer').map((entry) => entry.id),
    ['kb_1', 'kb_3'],
  );
  assert.deepEqual(
    filterKnowledgeEntries(entries, 'query').map((entry) => entry.id),
    ['kb_1'],
  );
  assert.deepEqual(
    filterKnowledgeEntries(entries, '推理优化').map((entry) => entry.id),
    ['kb_2'],
  );
});

test('filterKnowledgeEntries supports multi-term queries and tag filters', () => {
  assert.deepEqual(
    filterKnowledgeEntries(entries, 'key value').map((entry) => entry.id),
    ['kb_2'],
  );
  assert.deepEqual(
    filterKnowledgeEntries(entries, '', 'Transformer').map((entry) => entry.id),
    ['kb_1', 'kb_3'],
  );
});

test('backlinksFor finds incoming links without including the entry itself', () => {
  assert.deepEqual(
    backlinksFor(entries, 'kb_1').map((entry) => entry.id),
    ['kb_2'],
  );
  assert.deepEqual(backlinksFor(entries, 'kb_2'), []);
});

test('knowledgeStats counts entries, course-linked entries, and unique tags', () => {
  const linked = { ...entries[0], source: note };
  assert.deepEqual(knowledgeStats([linked, entries[1], entries[2]]), {
    total: 3,
    linked: 1,
    tags: 3,
  });
});
