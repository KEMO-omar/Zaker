import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import '../styles.css';
import './theme/tokens.css';
import './theme/v2.css';

// Register VitePWA Service Worker in both Dev and Production for reliable full offline mode
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      try {
        window.dispatchEvent(new CustomEvent('pwa-offline-ready'));
      } catch {}
    },
    onNeedRefresh() {
      // autoUpdate handles activation silently on next load
    },
    onRegisterError(err) {
      console.warn('[PWA] Service worker registration error:', err);
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
