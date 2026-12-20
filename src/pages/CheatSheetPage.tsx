/**
 * 速查卡详情页（Phase 4 B6，路由 /cheatsheets/:slug）。
 *
 * 正文由 loaders.ts 的显式动态导入按需加载（`?raw` Markdown 独立成 chunk），
 * 再交给 Markdown 渲染（katex / hljs 随本页懒加载 chunk 进入，绝不进首屏）。
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Markdown } from '../components/Markdown';
import { PageLoading } from '../components/PageLoading';
import { CHEAT_CATEGORY_META, findCheatSheet } from '../cheatsheets/meta';
import { loadCheatSheetBody } from '../cheatsheets/loaders';
import './cheatsheets.css';

type LoadStatus = 'loading' | 'ready' | 'error';

export function CheatSheetPage() {
  const { slug } = useParams<{ slug: string }>();
  const meta = slug ? findCheatSheet(slug) : undefined;
  const [body, setBody] = useState('');
  const [status, setStatus] = useState<LoadStatus>('loading');

  useEffect(() => {
    if (!slug || !meta) return;
    let cancelled = false;
    setStatus('loading');
    setBody('');
    window.scrollTo(0, 0);
    loadCheatSheetBody(slug)
      .then((text) => {
        if (cancelled) return;
        if (text === null) {
          setStatus('error');
          return;
        }
        setBody(text);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, meta]);

  if (!meta) {
    return (
      <div className="cheat-missing">
        <div className="cheat-missing-icon" aria-hidden="true">
          📇
        </div>
        <h2 className="cheat-missing-title">未找到该速查卡</h2>
        <p className="muted">链接可能已失效，或这张速查卡尚未收录。</p>
        <Link to="/cheatsheets" className="btn btn-primary">
          ← 返回速查卡列表
        </Link>
      </div>
    );
  }

  const cat = CHEAT_CATEGORY_META[meta.category];

  return (
    <div className="cheat-page cheat-detail" style={{ '--cheat-accent': meta.color } as CSSProperties}>
      <div className="cheat-detail-bar">
        <Link to="/cheatsheets" className="cheat-back">
          ← 全部速查卡
        </Link>
        <button type="button" className="btn btn-sm btn-ghost cheat-print-btn" onClick={() => window.print()}>
          🖨️ 打印
        </button>
      </div>

      <header className="cheat-detail-head">
        <span className="cheat-detail-icon" aria-hidden="true">
          {meta.icon}
        </span>
        <div className="cheat-detail-titles">
          <h1 className="cheat-detail-title">{meta.title}</h1>
          <p className="cheat-detail-sub">{meta.subtitle}</p>
          <div className="cheat-detail-meta">
            <span className="cheat-detail-cat">
              {cat.icon} {cat.label}
            </span>
            <span className="cheat-detail-time">⏱ 约 {meta.estimatedMinutes} 分钟</span>
            {meta.tags.map((t) => (
              <span key={t} className="cheat-tag">
                {t}
              </span>
            ))}
          </div>
        </div>
      </header>

      {status === 'loading' && <PageLoading label="正在加载速查卡…" />}
      {status === 'error' && (
        <div className="cheat-empty">
          <div className="cheat-empty-title">速查卡加载失败</div>
          <p className="muted">请刷新页面重试，或返回列表选择其它速查卡。</p>
          <Link to="/cheatsheets" className="btn btn-ghost">
            ← 返回速查卡列表
          </Link>
        </div>
      )}
      {status === 'ready' && (
        <article className="cheat-body panel">
          <Markdown text={body} />
        </article>
      )}
    </div>
  );
}
