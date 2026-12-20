import type { KnowledgeEntry, KnowledgeSource, Note } from '../types';

export function normalizeTags(input: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of input.split(/[,，\n]/)) {
    const tag = raw.trim();
    if (!tag || seen.has(tag.toLocaleLowerCase('zh-CN'))) continue;
    seen.add(tag.toLocaleLowerCase('zh-CN'));
    tags.push(tag);
  }
  return tags;
}

export function entryFromNote(note: Note, now = Date.now()): KnowledgeEntry {
  const source: KnowledgeSource = {
    kind: note.targetType,
    courseId: note.courseId,
    chapterId: note.chapterId,
    targetId: note.targetId,
    title: note.targetTitle,
  };
  return {
    id: `kb_note_${note.id}`,
    title: note.targetTitle || '未命名条目',
    content: note.content,
    tags: [],
    links: [],
    source,
    originNoteId: note.id,
    createdAt: note.createdAt,
    updatedAt: now,
  };
}

export function filterKnowledgeEntries(entries: KnowledgeEntry[], query: string, tag?: string): KnowledgeEntry[] {
  const terms = query.trim().toLocaleLowerCase('zh-CN').split(/\s+/).filter(Boolean);
  return entries
    .filter((entry) => {
      if (tag && !entry.tags.includes(tag)) return false;
      if (!terms.length) return true;
      const haystack = [
        entry.title,
        entry.content,
        ...entry.tags,
        entry.source?.title ?? '',
        entry.source?.targetId ?? '',
        entry.source?.courseId ?? '',
        entry.source?.chapterId ?? '',
      ]
        .join(' ')
        .toLocaleLowerCase('zh-CN');
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function backlinksFor(entries: KnowledgeEntry[], entryId: string): KnowledgeEntry[] {
  return entries
    .filter((entry) => entry.id !== entryId && entry.links.includes(entryId))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function knowledgeStats(entries: KnowledgeEntry[]): {
  total: number;
  linked: number;
  tags: number;
} {
  return {
    total: entries.length,
    linked: entries.filter((entry) => Boolean(entry.source)).length,
    tags: new Set(entries.flatMap((entry) => entry.tags)).size,
  };
}
