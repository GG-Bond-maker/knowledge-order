import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { loadContent } from './store/contentStore';
import { initPersistence } from './store/persistence';
import { initDraftStore } from './store/draftStore';
import './styles/reset.css';
// katex 样式随 Markdown.tsx（懒加载 chunk）按需引入，不再打进首屏 CSS
import './styles/global.css';
import './styles/pages.css';
import './styles/dashboard.css';
import './styles/home-dashboard.css';
import './styles/difficulty.css';
import './styles/study.css';

function Bootstrap() {
  useEffect(() => {
    // 应用启动时从后端加载内容（失败会自动回退内置内容）
    void loadContent();
    // 学习状态同步：本地后端在线时自动同步，无后端时静默降级为 localStorage
    initPersistence();
    // 空闲时把旧版分散草稿键一次性迁移到聚合键（LRU 上限）
    initDraftStore();
  }, []);

  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Bootstrap />
  </StrictMode>,
);
