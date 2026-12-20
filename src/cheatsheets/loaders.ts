/**
 * 速查卡正文加载器：每个 slug 一条显式动态导入（`?raw` 由 Vite 原样返回字符串），
 * 使 6 张 Markdown 各自成为独立懒加载资源，不进入首屏与其它页面。
 */

export const CHEAT_SHEET_LOADERS: Record<string, () => Promise<string>> = {
  'python-advanced': () => import('./sheets/python-advanced.md?raw').then((m) => m.default),
  'numpy-pandas': () => import('./sheets/numpy-pandas.md?raw').then((m) => m.default),
  'sql-execution-plan': () => import('./sheets/sql-execution-plan.md?raw').then((m) => m.default),
  'probability-causal': () => import('./sheets/probability-causal.md?raw').then((m) => m.default),
  'pytorch-autograd': () => import('./sheets/pytorch-autograd.md?raw').then((m) => m.default),
  'transformer-llm': () => import('./sheets/transformer-llm.md?raw').then((m) => m.default),
};

export async function loadCheatSheetBody(slug: string): Promise<string | null> {
  const loader = CHEAT_SHEET_LOADERS[slug];
  if (!loader) return null;
  return loader();
}
