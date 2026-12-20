/**
 * 速查卡列表页（Phase 4 B6，路由 /cheatsheets）。
 *
 * 只依赖 src/cheatsheets/meta.ts（纯数据，无 ?raw / Markdown 导入），
 * 因此本页不会把 katex、hljs 或任何速查卡正文打进自己的 chunk。
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  CHEAT_CATEGORY_META,
  CHEAT_CATEGORY_ORDER,
  CHEAT_SHEETS,
  type CheatCategory,
} from '../cheatsheets/meta';
import './cheatsheets.css';

type CategoryFilter = 'all' | CheatCategory;

export function CheatSheetsPage() {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHEAT_SHEETS.filter((sheet) => {
      if (category !== 'all' && sheet.category !== category) return false;
      if (!q) return true;
      const haystack = [sheet.title, sheet.subtitle, ...sheet.tags, ...sheet.sections].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }, [category, query]);

  return (
    <div className="cheat-page">
      <header className="cheat-head">
        <h1 className="cheat-title">📇 深度速查卡</h1>
        <p className="cheat-desc muted">
          把高频考点、公式推导、复杂度对照与常见坑浓缩成一页。支持数学公式渲染、一键打印，正文按需懒加载。
        </p>
      </header>

      <div className="cheat-toolbar">
        <div className="cheat-filters" role="tablist" aria-label="速查卡分类">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`cheat-filter-tab ${category === 'all' ? 'active' : ''}`}
            data-cheat-filter="all"
            onClick={() => setCategory('all')}
          >
            全部
            <span className="cheat-filter-count">{CHEAT_SHEETS.length}</span>
          </button>
          {CHEAT_CATEGORY_ORDER.map((cat) => {
            const count = CHEAT_SHEETS.filter((s) => s.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`cheat-filter-tab ${category === cat ? 'active' : ''}`}
                data-cheat-filter={cat}
                onClick={() => setCategory(cat)}
              >
                {CHEAT_CATEGORY_META[cat].icon} {CHEAT_CATEGORY_META[cat].label}
                <span className="cheat-filter-count">{count}</span>
              </button>
            );
          })}
        </div>
        <input
          type="search"
          className="cheat-search"
          placeholder="搜索标题、标签或章节…"
          aria-label="搜索速查卡"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="cheat-empty">
          <div className="cheat-empty-icon" aria-hidden="true">
            🔍
          </div>
          <div className="cheat-empty-title">没有匹配的速查卡</div>
          <p className="muted">换个关键词，或切回「全部」分类看看。</p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
          >
            清除筛选
          </button>
        </div>
      ) : (
        <div className="cheat-grid">
          {filtered.map((sheet) => {
            const cat = CHEAT_CATEGORY_META[sheet.category];
            return (
              <Link
                key={sheet.slug}
                to={`/cheatsheets/${sheet.slug}`}
                className="cheat-card"
                data-cheat-slug={sheet.slug}
                data-category={sheet.category}
                style={{ '--cheat-accent': sheet.color } as CSSProperties}
              >
                <div className="cheat-card-top">
                  <span className="cheat-card-icon" aria-hidden="true">
                    {sheet.icon}
                  </span>
                  <span className="cheat-card-cat">
                    {cat.icon} {cat.label}
                  </span>
                  <span className="cheat-card-time">约 {sheet.estimatedMinutes} 分钟</span>
                </div>
                <div className="cheat-card-title">{sheet.title}</div>
                <p className="cheat-card-sub">{sheet.subtitle}</p>
                <div className="cheat-card-tags">
                  {sheet.tags.map((t) => (
                    <span key={t} className="cheat-tag">
                      {t}
                    </span>
                  ))}
                </div>
                <ul className="cheat-card-sections">
                  {sheet.sections.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                <span className="cheat-card-cta">打开速查卡 →</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
