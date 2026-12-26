/**
 * 正文行内术语释义组件：`<Term id="variable">变量</Term>`
 * 点击或键盘回车展开简明释义气泡，并链接至全站术语表。
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { findTerm, useGlossary } from '../store/glossaryStore';
import './TermBadge.css';

export function TermBadge({ id, label }: { id: string; label?: string }) {
  useGlossary();
  const [open, setOpen] = useState(false);
  const entry = findTerm(id);
  const display = label || entry?.term || id;

  return (
    <span className="term-badge-wrap">
      <button
        type="button"
        className="term-badge"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={entry ? entry.summary : `查看术语：${display}`}
      >
        {display}
      </button>
      {open && (
        <span className="term-popover" role="tooltip">
          <strong className="term-pop-title">
            {entry?.term ?? display}
            {entry?.en ? <span className="term-pop-en"> ({entry.en})</span> : null}
          </strong>
          <span className="term-pop-body">
            {entry ? entry.summary : '该术语暂未收录到全站术语表。'}
          </span>
          <Link to={`/glossary#${encodeURIComponent(id)}`} className="term-pop-link" onClick={() => setOpen(false)}>
            查看完整解释 →
          </Link>
        </span>
      )}
    </span>
  );
}
