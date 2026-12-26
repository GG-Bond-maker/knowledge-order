import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useGlossary } from '../store/glossaryStore';
import { findCourseSync } from '../store/contentStore';
import './glossary.css';

export function GlossaryPage() {
  const { status, terms } = useGlossary();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  useEffect(() => {
    if (status !== 'ready' || !location.hash) return;
    const id = decodeURIComponent(location.hash.slice(1));
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [status, location.hash]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of terms) set.add(t.category);
    return ['all', ...Array.from(set)];
  }, [terms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return terms.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        (t.en ?? '').toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.explanation.toLowerCase().includes(q)
      );
    });
  }, [terms, query, category]);

  return (
    <div className="glossary-page">
      <header className="glossary-head">
        <h1>全站术语表</h1>
        <p className="muted">
          每个核心术语首次出现在课程中时都会给出解释，并持续汇总于此，方便随时回查。当前已收录{' '}
          <strong>{terms.length}</strong> 条基础术语。
        </p>
        <div className="glossary-controls">
          <input
            type="search"
            className="glossary-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索中文术语、英文名或解释…"
            aria-label="搜索术语"
          />
          <div className="glossary-cats" role="tablist" aria-label="术语分类筛选">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`glossary-cat ${category === cat ? 'is-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat === 'all' ? '全部' : cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      {status === 'loading' && <div className="muted">正在加载术语表…</div>}
      {status === 'error' && <div className="muted">术语表加载失败，请稍后刷新重试。</div>}

      <div className="glossary-grid">
        {filtered.map((t) => {
          const course = t.firstSeenCourse ? findCourseSync(t.firstSeenCourse) : undefined;
          const highlighted = location.hash === `#${t.id}` || location.hash === `#${encodeURIComponent(t.id)}`;
          return (
            <article key={t.id} id={t.id} className={`glossary-card ${highlighted ? 'is-highlighted' : ''}`}>
              <div className="glossary-card-head">
                <h2>
                  {t.term}
                  {t.en && <span className="glossary-en">{t.en}</span>}
                </h2>
                <span className="badge">{t.category}</span>
              </div>
              <p className="glossary-summary">{t.summary}</p>
              <p className="glossary-expl">{t.explanation}</p>
              {t.example && (
                <pre className="glossary-example">
                  <code>{t.example}</code>
                </pre>
              )}
              {course && (
                <div className="glossary-meta muted">首次出现课程：{course.title}</div>
              )}
            </article>
          );
        })}
      </div>

      {status === 'ready' && filtered.length === 0 && (
        <div className="muted" style={{ marginTop: 24 }}>
          没有找到匹配的术语，试试换个关键词。
        </div>
      )}
    </div>
  );
}
