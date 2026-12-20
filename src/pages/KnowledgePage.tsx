import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Markdown } from '../components/Markdown';
import { backlinksFor, filterKnowledgeEntries, knowledgeStats, normalizeTags } from '../knowledge/model';
import { findCourseSync, useContent, type CatalogCourse } from '../store/contentStore';
import {
  createKnowledgeEntry,
  deleteKnowledgeEntry,
  importNotesToKnowledge,
  updateKnowledgeEntry,
  useStudyState,
} from '../store/studyState';
import type { KnowledgeEntry, KnowledgeSource } from '../types';
import './knowledge.css';

interface KnowledgeDraft {
  title: string;
  content: string;
  tagsText: string;
  links: string[];
  source?: KnowledgeSource;
}

function emptyDraft(): KnowledgeDraft {
  return { title: '', content: '', tagsText: '', links: [] };
}

function draftFromEntry(entry: KnowledgeEntry): KnowledgeDraft {
  return {
    title: entry.title,
    content: entry.content,
    tagsText: entry.tags.join(', '),
    links: entry.links,
    source: entry.source,
  };
}

function sourceHref(source: KnowledgeSource): string {
  const target = source.targetId ? encodeURIComponent(source.targetId) : '';
  return source.kind === 'exercise'
    ? `/practice/${source.courseId}/${source.chapterId}${target ? `?exercise=${target}` : ''}`
    : `/course/${source.courseId}/chapter/${source.chapterId}${target ? `?lesson=${target}` : ''}`;
}

function sourceLabel(source: KnowledgeSource, courses?: CatalogCourse[]): string {
  const course = courses?.find((item) => item.id === source.courseId) ?? findCourseSync(source.courseId);
  const chapter = course?.chapters.find((item) => item.id === source.chapterId);
  return `${course?.title ?? source.courseId} / ${chapter?.title ?? source.chapterId}`;
}

function excerpt(text: string, max = 110): string {
  const clean = text
    .replace(/[#*_>`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '还没有正文';
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function shortDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}

function fullDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function KnowledgePage() {
  const state = useStudyState();
  const { courses } = useContent();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<KnowledgeDraft | null>(null);
  const [notice, setNotice] = useState('');

  const entries = useMemo(
    () => Object.values(state.knowledge).sort((a, b) => b.updatedAt - a.updatedAt),
    [state.knowledge],
  );
  const filteredEntries = useMemo(
    () => filterKnowledgeEntries(entries, deferredQuery, activeTag ?? undefined),
    [entries, deferredQuery, activeTag],
  );
  const stats = useMemo(() => knowledgeStats(entries), [entries]);
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const tag of entry.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'));
  }, [entries]);
  const importableNotes = useMemo(() => {
    const imported = new Set(
      Object.values(state.knowledge)
        .map((entry) => entry.originNoteId)
        .filter((id): id is string => Boolean(id)),
    );
    return Object.values(state.notes).filter((note) => !imported.has(note.id)).length;
  }, [state.knowledge, state.notes]);

  const selected = selectedId ? state.knowledge[selectedId] : undefined;
  const backlinks = useMemo(() => (selected ? backlinksFor(entries, selected.id) : []), [entries, selected]);
  const outgoing = useMemo(() => {
    if (!selected) return [];
    return selected.links.map((id) => state.knowledge[id]).filter((entry): entry is KnowledgeEntry => Boolean(entry));
  }, [selected, state.knowledge]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (activeTag && !tags.some(([tag]) => tag === activeTag)) setActiveTag(null);
  }, [activeTag, tags]);

  useEffect(() => {
    if (editing) return;
    if (selectedId && filteredEntries.some((entry) => entry.id === selectedId)) return;
    setSelectedId(filteredEntries[0]?.id ?? null);
  }, [editing, filteredEntries, selectedId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const draftHasChanges = () => {
    if (!draft) return false;
    if (!selected) {
      return Boolean(draft.title.trim() || draft.content.trim() || draft.tagsText.trim() || draft.links.length);
    }
    return (
      draft.title !== selected.title ||
      draft.content !== selected.content ||
      normalizeTags(draft.tagsText).join('\u0000') !== selected.tags.join('\u0000') ||
      draft.links.join('\u0000') !== selected.links.join('\u0000')
    );
  };

  const selectEntry = (id: string) => {
    if (editing && draftHasChanges()) {
      if (!window.confirm('当前编辑尚未保存，确定切换条目吗？')) return;
    }
    setEditing(false);
    setDraft(null);
    setSelectedId(id);
  };

  const startNew = () => {
    if (editing && draftHasChanges()) {
      if (!window.confirm('当前编辑尚未保存，确定新建条目吗？')) return;
    }
    setQuery('');
    setActiveTag(null);
    setSelectedId(null);
    setEditing(true);
    setDraft(emptyDraft());
  };

  const startEdit = () => {
    if (!selected) return;
    setEditing(true);
    setDraft(draftFromEntry(selected));
  };

  const saveDraft = () => {
    if (!draft) return;
    const payload = {
      title: draft.title,
      content: draft.content,
      tags: normalizeTags(draft.tagsText),
      links: draft.links,
    };
    if (selected) {
      updateKnowledgeEntry(selected.id, payload);
      setNotice('已保存');
    } else {
      const id = createKnowledgeEntry({ ...payload, source: draft.source });
      setSelectedId(id);
      setNotice('已创建条目');
    }
    setEditing(false);
    setDraft(null);
  };

  const deleteSelected = () => {
    if (!selected) return;
    if (!window.confirm(`确定删除「${selected.title}」吗？`)) return;
    deleteKnowledgeEntry(selected.id);
    setSelectedId(null);
    setEditing(false);
    setDraft(null);
    setNotice('已删除条目');
  };

  const importNotes = () => {
    const count = importNotesToKnowledge();
    setNotice(count > 0 ? `已导入 ${count} 条学习笔记` : '没有新的学习笔记可导入');
  };

  const clearFilters = () => {
    setQuery('');
    setActiveTag(null);
  };

  const hasFilters = Boolean(query.trim() || activeTag);

  return (
    <div className="knowledge-page">
      <header className="knowledge-page-head">
        <div>
          <h1 className="practice-title">📚 知识库</h1>
          <p className="section-desc">把课程笔记、概念和代码片段收进一个可搜索、可关联的地方。</p>
          <div className="knowledge-stats" aria-label="知识库统计">
            <span>
              <b>{stats.total}</b> 条目
            </span>
            <span>
              <b>{stats.linked}</b> 条有课程来源
            </span>
            <span>
              <b>{stats.tags}</b> 个标签
            </span>
          </div>
        </div>
        <div className="knowledge-head-actions">
          <button className="btn" onClick={importNotes} disabled={importableNotes === 0}>
            从学习笔记导入{importableNotes > 0 ? ` (${importableNotes})` : ''}
          </button>
          <button className="btn btn-primary" onClick={startNew}>
            ＋ 新建条目
          </button>
        </div>
      </header>

      {notice && (
        <div className="knowledge-notice" role="status" aria-live="polite">
          {notice}
        </div>
      )}

      {entries.length === 0 && !editing ? (
        <section className="panel knowledge-empty">
          <div className="knowledge-empty-mark" aria-hidden="true">
            ✦
          </div>
          <h2>把学过的内容收回来</h2>
          <p>新建一条知识条目，或把已有的学习笔记一键导入。之后可以按标签、关键词和关联条目找回它们。</p>
          <div className="knowledge-empty-actions">
            <button className="btn btn-primary" onClick={startNew}>
              ＋ 新建条目
            </button>
            <button className="btn" onClick={importNotes} disabled={importableNotes === 0}>
              导入学习笔记{importableNotes > 0 ? ` (${importableNotes})` : ''}
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="knowledge-toolbar">
            <div className="knowledge-search">
              <span className="knowledge-search-icon" aria-hidden="true">
                ⌕
              </span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索标题、正文、标签（按 / 聚焦）"
                aria-label="搜索知识条目"
              />
              {query && (
                <button
                  type="button"
                  className="knowledge-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="清除搜索"
                >
                  ×
                </button>
              )}
            </div>
            <div className="knowledge-tag-filter" aria-label="按标签筛选">
              <button
                type="button"
                className={`knowledge-filter-tag ${activeTag === null ? 'active' : ''}`}
                onClick={() => setActiveTag(null)}
              >
                全部
              </button>
              {tags.map(([tag, count]) => (
                <button
                  type="button"
                  key={tag}
                  className={`knowledge-filter-tag ${activeTag === tag ? 'active' : ''}`}
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                >
                  {tag}
                  <span>{count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="knowledge-workspace">
            <aside className="panel knowledge-list-panel" aria-label="知识条目列表">
              <div className="knowledge-list-head">
                <div>
                  <b>条目</b>
                  <span className="knowledge-list-count">{filteredEntries.length}</span>
                </div>
                <span className="muted">最近更新</span>
              </div>
              <div className="knowledge-list">
                {filteredEntries.length > 0 ? (
                  filteredEntries.map((entry) => (
                    <button
                      type="button"
                      key={entry.id}
                      className={`knowledge-list-item ${selectedId === entry.id ? 'active' : ''}`}
                      onClick={() => selectEntry(entry.id)}
                    >
                      <div className="knowledge-list-title-row">
                        <span className="knowledge-list-title">{entry.title}</span>
                        {entry.source && <span className="knowledge-origin-badge">课程</span>}
                      </div>
                      <div className="knowledge-list-snippet">{excerpt(entry.content)}</div>
                      <div className="knowledge-list-meta">
                        <span>{shortDate(entry.updatedAt)}</span>
                        {entry.tags.slice(0, 2).map((tag) => (
                          <span className="knowledge-tag" key={tag}>
                            {tag}
                          </span>
                        ))}
                        {entry.tags.length > 2 && <span>+{entry.tags.length - 2}</span>}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="knowledge-list-empty">
                    {entries.length > 0 ? (
                      <>
                        <b>没有匹配的条目</b>
                        <span>试试更短的关键词，或清除当前筛选。</span>
                        {hasFilters && (
                          <button type="button" className="btn btn-sm" onClick={clearFilters}>
                            清除筛选
                          </button>
                        )}
                      </>
                    ) : (
                      <span>保存后会出现在这里。</span>
                    )}
                  </div>
                )}
              </div>
            </aside>

            <section className="panel knowledge-detail-panel" aria-label="知识条目详情">
              {editing && draft ? (
                <KnowledgeEditor
                  draft={draft}
                  entry={selected}
                  entries={entries}
                  courses={courses}
                  onChange={setDraft}
                  onSave={saveDraft}
                  onCancel={() => {
                    setEditing(false);
                    setDraft(null);
                  }}
                  onDelete={selected ? deleteSelected : undefined}
                />
              ) : selected ? (
                <KnowledgeDetail
                  entry={selected}
                  outgoing={outgoing}
                  backlinks={backlinks}
                  courses={courses}
                  onEdit={startEdit}
                  onDelete={deleteSelected}
                  onSelect={selectEntry}
                  onTagClick={(tag) => setActiveTag(tag)}
                />
              ) : (
                <div className="knowledge-detail-empty">
                  <b>{hasFilters ? '当前筛选没有可显示的条目' : '从左侧选择一个条目'}</b>
                  <span>{hasFilters ? '清除筛选后再试。' : '或者点击右上角新建一条。'}</span>
                  {hasFilters && (
                    <button type="button" className="btn btn-sm" onClick={clearFilters}>
                      清除筛选
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function KnowledgeEditor({
  draft,
  entry,
  entries,
  courses,
  onChange,
  onSave,
  onCancel,
  onDelete,
}: {
  draft: KnowledgeDraft;
  entry?: KnowledgeEntry;
  entries: KnowledgeEntry[];
  courses: CatalogCourse[];
  onChange: (draft: KnowledgeDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const availableEntries = entries.filter((item) => item.id !== entry?.id);
  const tags = normalizeTags(draft.tagsText);
  const canSave = Boolean(draft.title.trim() || draft.content.trim());

  const toggleLink = (id: string) => {
    onChange({
      ...draft,
      links: draft.links.includes(id) ? draft.links.filter((link) => link !== id) : [...draft.links, id],
    });
  };

  return (
    <div className="knowledge-editor">
      <div className="knowledge-editor-head">
        <span className="knowledge-editor-kicker">{entry ? '编辑条目' : '新建条目'}</span>
        <div className="knowledge-editor-tabs" role="tablist" aria-label="编辑或预览">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'edit'}
            className={mode === 'edit' ? 'active' : ''}
            onClick={() => setMode('edit')}
          >
            编辑
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            className={mode === 'preview' ? 'active' : ''}
            onClick={() => setMode('preview')}
          >
            预览
          </button>
        </div>
      </div>

      <input
        className="knowledge-title-input"
        value={draft.title}
        onChange={(event) => onChange({ ...draft, title: event.target.value })}
        placeholder="给这条知识起个名字"
        aria-label="知识条目标题"
        autoFocus={!entry}
      />

      {draft.source && (
        <div className="knowledge-source-banner">
          <span>来源</span>
          <Link to={sourceHref(draft.source)}>
            {sourceLabel(draft.source, courses)} · {draft.source.title}
          </Link>
          <span className="muted">内容来自学习笔记；导入后是独立副本，后续在知识库中编辑。</span>
        </div>
      )}

      <div className="knowledge-editor-surface">
        {mode === 'edit' ? (
          <textarea
            className="knowledge-editor-textarea"
            value={draft.content}
            onChange={(event) => onChange({ ...draft, content: event.target.value })}
            placeholder="用 Markdown 写下你的理解、例子、代码或待验证的问题…"
            aria-label="知识条目正文"
          />
        ) : (
          <div className="knowledge-editor-preview">
            {draft.content.trim() ? (
              <Markdown text={draft.content} />
            ) : (
              <p className="muted">还没有正文，切回编辑开始写。</p>
            )}
          </div>
        )}
      </div>

      <div className="knowledge-field">
        <label htmlFor="knowledge-tags">标签</label>
        <input
          id="knowledge-tags"
          className="knowledge-input"
          value={draft.tagsText}
          onChange={(event) => onChange({ ...draft, tagsText: event.target.value })}
          placeholder="用逗号分隔，例如：Transformer, 推理优化"
        />
        {tags.length > 0 && (
          <div className="knowledge-tag-preview">
            {tags.map((tag) => (
              <span className="knowledge-tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="knowledge-field">
        <div className="knowledge-field-head">
          <span className="knowledge-field-label">关联条目</span>
          <span className="muted">建立双向链接，详情页会自动显示反向引用。</span>
        </div>
        {availableEntries.length > 0 ? (
          <div className="knowledge-check-list">
            {availableEntries.map((item) => (
              <label className="knowledge-check" key={item.id}>
                <input type="checkbox" checked={draft.links.includes(item.id)} onChange={() => toggleLink(item.id)} />
                <span>{item.title}</span>
              </label>
            ))}
          </div>
        ) : (
          <div className="knowledge-field-empty">还没有其它条目可以关联。</div>
        )}
      </div>

      <div className="knowledge-editor-actions">
        <button type="button" className="btn btn-primary" onClick={onSave} disabled={!canSave}>
          保存条目
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          取消
        </button>
        {onDelete && (
          <button type="button" className="btn knowledge-danger" onClick={onDelete}>
            删除
          </button>
        )}
        <span className="muted">标题为空时会保存为「未命名条目」。</span>
      </div>
    </div>
  );
}

function KnowledgeDetail({
  entry,
  outgoing,
  backlinks,
  courses,
  onEdit,
  onDelete,
  onSelect,
  onTagClick,
}: {
  entry: KnowledgeEntry;
  outgoing: KnowledgeEntry[];
  backlinks: KnowledgeEntry[];
  courses: CatalogCourse[];
  onEdit: () => void;
  onDelete: () => void;
  onSelect: (id: string) => void;
  onTagClick: (tag: string) => void;
}) {
  return (
    <article className="knowledge-detail">
      <header className="knowledge-detail-head">
        <div>
          <div className="knowledge-detail-kicker">{entry.source ? '学习笔记' : '独立条目'}</div>
          <h2>{entry.title}</h2>
          <div className="knowledge-detail-meta">
            <span>更新于 {fullDate(entry.updatedAt)}</span>
            {entry.tags.map((tag) => (
              <button
                type="button"
                className="knowledge-tag knowledge-tag-button"
                key={tag}
                onClick={() => onTagClick(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
        <div className="knowledge-detail-actions">
          <button type="button" className="btn btn-sm" onClick={onEdit}>
            编辑
          </button>
          <button type="button" className="btn btn-sm knowledge-danger" onClick={onDelete}>
            删除
          </button>
        </div>
      </header>

      {entry.source && (
        <div className="knowledge-source-banner">
          <span>来源</span>
          <Link to={sourceHref(entry.source)}>
            {sourceLabel(entry.source, courses)} · {entry.source.title}
          </Link>
          <span className="muted">{entry.source.kind === 'exercise' ? '回到原练习' : '回到原课程'}</span>
        </div>
      )}

      <div className="knowledge-detail-content">
        {entry.content.trim() ? (
          <Markdown text={entry.content} />
        ) : (
          <p className="muted">这条还没有正文，点击「编辑」继续写。</p>
        )}
      </div>

      <div className="knowledge-relations">
        <KnowledgeRelationList title="关联到" entries={outgoing} empty="还没有主动关联其它条目。" onSelect={onSelect} />
        <KnowledgeRelationList title="被引用" entries={backlinks} empty="还没有其它条目引用它。" onSelect={onSelect} />
      </div>
    </article>
  );
}

function KnowledgeRelationList({
  title,
  entries,
  empty,
  onSelect,
}: {
  title: string;
  entries: KnowledgeEntry[];
  empty: string;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="knowledge-relation" aria-label={title}>
      <h3>{title}</h3>
      {entries.length > 0 ? (
        <div className="knowledge-relation-list">
          {entries.map((entry) => (
            <button type="button" className="knowledge-relation-item" key={entry.id} onClick={() => onSelect(entry.id)}>
              <span>{entry.title}</span>
              <span aria-hidden="true">→</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="muted">{empty}</p>
      )}
    </section>
  );
}
