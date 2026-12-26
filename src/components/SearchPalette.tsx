/**
 * 全站搜索面板（Ctrl/Cmd+K）。
 *
 * - 仅在打开且输入非空时搜索：在线走 GET /api/search，离线回退懒加载的
 *   builtin/search-index.json（见 src/search/searchClient.ts）；
 * - 120ms 防抖 + AbortController 取消过期请求；
 * - 输入框为 combobox，结果列表为 listbox，支持 ↑/↓/Enter/Esc；
 * - 打开时锁定背景滚动，关闭后还原焦点；
 * - 空查询展示快捷入口；命中文本用 React 节点高亮（不拼 HTML）。
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContent } from '../store/contentStore';
import { useStudyState } from '../store/studyState';
import { filterVisibleCourses, useShowDrafts } from '../utils/draftMode';
import { resultHref, tokenize, TYPE_LABEL, type SearchResult } from '../search/searchIndex';
import { prefetchOfflineSearchIndex, searchRemote } from '../search/searchClient';
import { latestReadingPosition } from '../utils/readingPosition';
import './search-palette.css';

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface QuickLink {
  icon: string;
  label: string;
  sub: string;
  href: string;
}

const TYPE_CLASS: Record<string, string> = {
  course: 'is-course',
  chapter: 'is-chapter',
  lesson: 'is-lesson',
  exercise: 'is-exercise',
};

const EMPTY_RESULTS: SearchResult[] = [];

function Highlight({ text, tokens }: { text: string; tokens: string[] }) {
  const parts = useMemo(() => {
    const escaped = tokens
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .filter(Boolean);
    if (!escaped.length || !text) return null;
    const re = new RegExp(`(${escaped.join('|')})`, 'gi');
    return text.split(re);
  }, [text, tokens]);

  if (!parts) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="search-mark">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export function SearchPalette({ open, onClose }: SearchPaletteProps) {
  const navigate = useNavigate();
  const state = useStudyState();
  const content = useContent();
  const showDrafts = useShowDrafts();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [rawResults, setRawResults] = useState<SearchResult[]>([]);
  /** 当前 rawResults 对应的查询词（与 query.trim() 不一致时视为加载中） */
  const [resultQuery, setResultQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  const trimmedQuery = query.trim();
  const tokens = useMemo(() => tokenize(query), [query]);
  const visibleIds = useMemo(
    () => new Set(filterVisibleCourses(content.courses, showDrafts).map((c) => c.id)),
    [content.courses, showDrafts],
  );
  const results = useMemo(
    () =>
      resultQuery === trimmedQuery
        ? rawResults.filter((r) => !r.courseId || visibleIds.has(r.courseId))
        : EMPTY_RESULTS,
    [resultQuery, trimmedQuery, rawResults, visibleIds],
  );
  const searching = tokens.length > 0 && resultQuery !== trimmedQuery;

  // 打开时：离线模式预热全文索引（在线模式服务端检索无需预热）
  useEffect(() => {
    if (!open) return;
    if (content.source !== 'api') prefetchOfflineSearchIndex();
  }, [open, content.source]);

  // 仅在打开且有查询词时搜索：120ms 防抖 + 取消过期请求
  useEffect(() => {
    if (!open || !trimmedQuery) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchRemote(trimmedQuery, { limit: 8, signal: controller.signal })
        .then((list) => {
          if (controller.signal.aborted) return;
          setRawResults(list);
          setResultQuery(trimmedQuery);
        })
        .catch((e: unknown) => {
          if (controller.signal.aborted) return;
          if (e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError') return;
          setRawResults([]);
          setResultQuery(trimmedQuery);
        });
    }, 120);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmedQuery]);

  const quickLinks = useMemo<QuickLink[]>(() => {
    const stored = latestReadingPosition();
    const latestRead = Object.values(state.lessons)
      .filter((l) => l.read)
      .sort((a, b) => (b.readAt ?? 0) - (a.readAt ?? 0))[0];
    const resumeHref = stored
      ? `/course/${stored.courseId}/chapter/${stored.position.chapterId}?lesson=${encodeURIComponent(stored.position.lessonId)}`
      : latestRead
        ? `/course/${latestRead.courseId}/chapter/${latestRead.chapterId}?lesson=${encodeURIComponent(latestRead.lessonId)}`
        : '/course/python-foundations-data';
    const hasResume = Boolean(stored || latestRead);
    return [
      {
        icon: '▶️',
        label: hasResume ? '继续上次学习' : '从 Python 基础开始',
        sub: hasResume ? '回到上次阅读的小节' : '推荐起点',
        href: resumeHref,
      },
      { icon: '🗺️', label: '学习地图', sub: '12 个学科路线', href: '/learning-map' },
      { icon: '⏰', label: '今日复习', sub: '艾宾浩斯到期题目', href: '/spaced-review' },
      { icon: '🔁', label: '错题本与收藏', sub: '重做错题', href: '/review' },
      { icon: '📊', label: '学习统计', sub: '热力图与掌握度', href: '/stats' },
      { icon: '📅', label: '学习计划', sub: '每日目标与提醒', href: '/plan' },
    ];
  }, [state.lessons]);

  const optionCount = tokens.length ? results.length : quickLinks.length;

  // 打开：记录焦点、清空输入、锁定滚动、聚焦输入框；关闭：还原
  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setActive(0);
    setRawResults(EMPTY_RESULTS);
    setResultQuery('');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      restoreRef.current?.focus?.();
    };
  }, [open]);

  // 查询变化时回到第一条
  useEffect(() => {
    setActive(0);
  }, [query]);

  // 当前项滚动到可见区域
  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(`search-option-${active}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, open, results]);

  if (!open) return null;

  const close = () => onClose();
  const go = (href: string) => {
    onClose();
    navigate(href);
  };

  const onSelectActive = () => {
    if (tokens.length) {
      const r = results[active];
      if (r) go(resultHref(r));
    } else {
      const q = quickLinks[active];
      if (q) go(q.href);
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (optionCount > 0) setActive((i) => (i + 1) % optionCount);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (optionCount > 0) setActive((i) => (i - 1 + optionCount) % optionCount);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      onSelectActive();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  const onDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]') ?? [],
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (e.shiftKey) {
        if (current === first || !dialogRef.current?.contains(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  let lastType: string | null = null;
  let optionIndex = -1;

  return (
    <div className="search-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialogRef}
        className="search-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="全站搜索"
        onKeyDown={onDialogKeyDown}
      >
        <div className="search-input-row">
          <span className="search-input-icon" aria-hidden="true">
            🔍
          </span>
          <input
            ref={inputRef}
            className="search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="搜索课程、章节、知识点或习题…"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-listbox"
            aria-autocomplete="list"
            aria-activedescendant={optionCount > 0 ? `search-option-${active}` : undefined}
            aria-label="搜索关键词"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="search-close" onClick={close} aria-label="关闭搜索">
            Esc
          </button>
        </div>

        <div className="search-body" role="listbox" id="search-listbox" aria-label="搜索结果">
          {!tokens.length && (
            <>
              <div className="search-group-label" role="presentation">
                快捷入口
              </div>
              {quickLinks.map((q, i) => {
                optionIndex += 1;
                const idx = optionIndex;
                return (
                  <button
                    key={q.href + q.label}
                    id={`search-option-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={active === idx}
                    tabIndex={-1}
                    className={`search-option ${active === idx ? 'active' : ''}`}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(q.href)}
                  >
                    <span className="search-option-icon" aria-hidden="true">
                      {q.icon}
                    </span>
                    <span className="search-option-main">
                      <span className="search-option-title">{q.label}</span>
                      <span className="search-option-sub">{q.sub}</span>
                    </span>
                    <span className="search-option-enter" aria-hidden="true">
                      ↵
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {searching && (
            <div className="search-empty search-loading" role="status">
              <div className="search-empty-icon" aria-hidden="true">
                🔍
              </div>
              <div>正在搜索「{trimmedQuery}」…</div>
            </div>
          )}

          {tokens.length > 0 && !searching && results.length === 0 && (
            <div className="search-empty">
              <div className="search-empty-icon" aria-hidden="true">
                🔍
              </div>
              <div>没有找到与「{query.trim()}」匹配的内容</div>
              <div className="search-empty-hint">试试更短的关键词，或搜索课程名 / 章节名 / 习题题干</div>
            </div>
          )}

          {tokens.length > 0 &&
            results.map((r) => {
              optionIndex += 1;
              const idx = optionIndex;
              const showGroup = r.type !== lastType;
              lastType = r.type;
              return (
                <div key={r.id} className="search-result-wrap" role="presentation">
                  {showGroup && (
                    <div className="search-group-label" role="presentation">
                      {TYPE_LABEL[r.type]}
                    </div>
                  )}
                  <button
                    id={`search-option-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={active === idx}
                    tabIndex={-1}
                    className={`search-option ${active === idx ? 'active' : ''}`}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => go(resultHref(r))}
                  >
                    <span className={`search-type-badge ${TYPE_CLASS[r.type] ?? ''}`}>{TYPE_LABEL[r.type]}</span>
                    <span className="search-option-main">
                      <span className="search-option-title">
                        <Highlight text={r.title} tokens={tokens} />
                      </span>
                      <span className="search-option-sub">{r.subtitle}</span>
                      {r.snippet && r.type !== 'course' && (
                        <span className="search-option-snippet">
                          <Highlight text={r.snippet} tokens={tokens} />
                        </span>
                      )}
                    </span>
                    <span className="search-option-enter" aria-hidden="true">
                      ↵
                    </span>
                  </button>
                </div>
              );
            })}
        </div>

        <div className="search-footer">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> 选择
          </span>
          <span>
            <kbd>Enter</kbd> 打开
          </span>
          <span>
            <kbd>Esc</kbd> 关闭
          </span>
          <span className="search-footer-tip">支持课程 / 章节 / 知识点 / 习题</span>
        </div>
      </div>
    </div>
  );
}
