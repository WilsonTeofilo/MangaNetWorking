import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Fontes oficiais self-hosted — MangaNetWorking (apenas subsets latin para reduzir payload inicial)
import '@fontsource/anton/latin.css';
import '@fontsource/bowlby-one/latin.css';
import '@fontsource/silkscreen/latin.css';
import '@fontsource-variable/archivo';

import App from './App';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Registro de Service Worker PWA para suporte a cache e leitura offline
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[PWA] Falha ao registrar Service Worker:', err);
    });
  });
}
