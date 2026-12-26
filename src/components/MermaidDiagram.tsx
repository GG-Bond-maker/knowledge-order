/**
 * 本地打包的 Mermaid 图解渲染器（按需懒加载 mermaid，不进入首屏包）。
 * 支持通过首行注释声明图注与替代文本：
 *   %% caption: 图解说明文字
 *   %% alt: 替代文本（无障碍描述）
 */
import { useEffect, useId, useMemo, useState } from 'react';
import './MermaidDiagram.css';

interface MermaidDiagramProps {
  code: string;
}

function parseMeta(code: string): { body: string; caption?: string; alt?: string } {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let caption: string | undefined;
  let alt: string | undefined;
  const rest: string[] = [];
  for (const line of lines) {
    const cap = line.match(/^\s*%%\s*caption\s*:\s*(.+)$/i);
    if (cap && caption === undefined) {
      caption = cap[1].trim();
      continue;
    }
    const a = line.match(/^\s*%%\s*alt\s*:\s*(.+)$/i);
    if (a && alt === undefined) {
      alt = a[1].trim();
      continue;
    }
    rest.push(line);
  }
  return { body: rest.join('\n').trim(), caption, alt };
}

function useIsDarkMode(): boolean {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return dark;
}

export function MermaidDiagram({ code }: MermaidDiagramProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const dark = useIsDarkMode();
  const { body, caption, alt } = useMemo(() => parseMeta(code), [code]);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!body) {
      setError('Mermaid 图解内容为空');
      setSvg(null);
      return;
    }
    (async () => {
      try {
        const mod = await import('mermaid');
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: dark ? 'dark' : 'default',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
        });
        const renderId = `ko-mermaid-${reactId}-${dark ? 'd' : 'l'}`;
        const { svg: rendered } = await mermaid.render(renderId, body);
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
          setSvg(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [body, dark, reactId]);

  const ariaLabel = alt || caption || 'Mermaid 图解';

  return (
    <figure className="mermaid-figure">
      <div className="mermaid-viewport" role="img" aria-label={ariaLabel}>
        {error ? (
          <div className="mermaid-error">
            <div className="mermaid-error-title">Mermaid 图解渲染失败：{error}</div>
            <pre className="mermaid-fallback">{body}</pre>
          </div>
        ) : svg ? (
          <div className="mermaid-svg" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className="mermaid-loading">正在渲染图解…</div>
        )}
      </div>
      {caption && <figcaption className="mermaid-caption">{caption}</figcaption>}
    </figure>
  );
}
