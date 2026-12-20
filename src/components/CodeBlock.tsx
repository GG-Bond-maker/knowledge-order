/**
 * 代码块：highlight.js 语法高亮 + 语言标签 + 一键复制。
 *
 * - 仅注册内容实际用到的语言（python / sql / bash / json / yaml / ini /
 *   markdown / javascript / typescript / xml / css），其余按纯文本转义展示；
 * - highlight.js 输出已做 HTML 转义，未知语言走本地 escapeHtml，避免注入；
 * - 保留 `<pre data-lang><code>` 结构以兼容既有样式与守卫脚本。
 */

import { useMemo, useRef, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import yaml from 'highlight.js/lib/languages/yaml';
import ini from 'highlight.js/lib/languages/ini';
import markdown from 'highlight.js/lib/languages/markdown';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import { escapeHtml } from '../utils/markdownSafety';
import './CodeBlock.css';

let registered = false;
function ensureRegistered() {
  if (registered) return;
  registered = true;
  hljs.registerLanguage('python', python);
  hljs.registerLanguage('sql', sql);
  hljs.registerLanguage('bash', bash);
  hljs.registerLanguage('json', json);
  hljs.registerLanguage('yaml', yaml);
  hljs.registerLanguage('ini', ini);
  hljs.registerLanguage('markdown', markdown);
  hljs.registerLanguage('javascript', javascript);
  hljs.registerLanguage('typescript', typescript);
  hljs.registerLanguage('xml', xml);
  hljs.registerLanguage('css', css);
}

interface LangInfo {
  hljs?: string;
  label: string;
}

/** 语言别名 → highlight.js 语言与显示名 */
const LANG_MAP: Record<string, LangInfo> = {
  python: { hljs: 'python', label: 'Python' },
  py: { hljs: 'python', label: 'Python' },
  sql: { hljs: 'sql', label: 'SQL' },
  sqlite: { hljs: 'sql', label: 'SQL' },
  bash: { hljs: 'bash', label: 'Bash' },
  sh: { hljs: 'bash', label: 'Shell' },
  shell: { hljs: 'bash', label: 'Shell' },
  zsh: { hljs: 'bash', label: 'Shell' },
  json: { hljs: 'json', label: 'JSON' },
  jsonc: { hljs: 'json', label: 'JSON' },
  yaml: { hljs: 'yaml', label: 'YAML' },
  yml: { hljs: 'yaml', label: 'YAML' },
  ini: { hljs: 'ini', label: 'INI' },
  toml: { hljs: 'ini', label: 'TOML' },
  conf: { hljs: 'ini', label: 'Config' },
  cfg: { hljs: 'ini', label: 'Config' },
  markdown: { hljs: 'markdown', label: 'Markdown' },
  md: { hljs: 'markdown', label: 'Markdown' },
  javascript: { hljs: 'javascript', label: 'JavaScript' },
  js: { hljs: 'javascript', label: 'JavaScript' },
  jsx: { hljs: 'javascript', label: 'JSX' },
  typescript: { hljs: 'typescript', label: 'TypeScript' },
  ts: { hljs: 'typescript', label: 'TypeScript' },
  tsx: { hljs: 'typescript', label: 'TSX' },
  html: { hljs: 'xml', label: 'HTML' },
  xml: { hljs: 'xml', label: 'XML' },
  svg: { hljs: 'xml', label: 'SVG' },
  vue: { hljs: 'xml', label: 'Vue' },
  css: { hljs: 'css', label: 'CSS' },
  scss: { hljs: 'css', label: 'SCSS' },
  text: { label: 'Text' },
  txt: { label: 'Text' },
  plaintext: { label: 'Text' },
  csv: { label: 'CSV' },
  tsv: { label: 'TSV' },
  log: { label: 'Log' },
  output: { label: 'Output' },
  r: { label: 'R' },
  java: { label: 'Java' },
  go: { label: 'Go' },
  rust: { label: 'Rust' },
  c: { label: 'C' },
  cpp: { label: 'C++' },
};

export function languageLabel(lang?: string): string {
  if (!lang) return 'Text';
  const key = lang.trim().toLowerCase();
  return LANG_MAP[key]?.label ?? lang.trim();
}

/** 返回高亮后的安全 HTML（未知语言按纯文本转义） */
export function highlightCode(code: string, lang?: string): { html: string; hljsLang?: string } {
  const key = (lang ?? '').trim().toLowerCase();
  const info = LANG_MAP[key];
  if (info?.hljs) {
    ensureRegistered();
    try {
      const html = hljs.highlight(code, { language: info.hljs, ignoreIllegals: true }).value;
      return { html, hljsLang: info.hljs };
    } catch {
      return { html: escapeHtml(code) };
    }
  }
  return { html: escapeHtml(code) };
}

interface CodeBlockProps {
  lang?: string;
  code: string;
}

export function CodeBlock({ lang, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const { html, hljsLang } = useMemo(() => highlightCode(code, lang), [code, lang]);
  const label = languageLabel(lang);

  const copy = async () => {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <figure className="code-block">
      <figcaption className="code-block-head">
        <span className="code-block-lang">{label}</span>
        <button
          type="button"
          className={`code-block-copy ${copied ? 'is-copied' : ''}`}
          onClick={copy}
          aria-label={copied ? '已复制代码' : '复制代码'}
        >
          {copied ? '✓ 已复制' : '复制'}
        </button>
      </figcaption>
      <pre data-lang={lang} className="code-block-pre">
        <code className={hljsLang ? `hljs language-${hljsLang}` : 'hljs'} dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </figure>
  );
}
