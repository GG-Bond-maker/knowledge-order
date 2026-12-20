/**
 * Markdown 渲染安全工具：HTML 转义与链接协议白名单。
 * 纯函数，便于单元测试与复用。
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

const ALLOWED_SCHEMES = new Set(['http', 'https', 'mailto']);

/**
 * 校验链接地址，返回可安全写入 <a href> 的值；不安全时返回 null。
 * 允许：http/https/mailto、锚点、站内相对路径；拒绝 javascript:/data:/vbscript: 等。
 */
export function sanitizeHref(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const url = raw.trim();
  if (!url) return null;
  // 控制字符（含换行/制表）可用于混淆协议，直接拒绝
  if (/[\u0000-\u001f\u007f]/.test(url)) return null;

  // 去掉空白后判断是否带协议（防止 "java\tscript:" 之类）
  const compact = url.replace(/\s+/g, '');
  if (compact.startsWith('#')) return url;
  if (compact.startsWith('/') || compact.startsWith('./') || compact.startsWith('../')) return url;

  const schemeMatch = compact.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    // 无协议视为相对路径
    return url;
  }
  const scheme = schemeMatch[1].toLowerCase();
  if (ALLOWED_SCHEMES.has(scheme)) return url;
  return null;
}
