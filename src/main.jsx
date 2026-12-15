import { jsx as _jsx } from "react/jsx-runtime";
import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { registerUnauthorizedHandler } from './services/api';
import { clearAuthSession } from './store/authSlice';
import { store } from './store/store';
import './styles/index.css';

registerUnauthorizedHandler(() => {
  store.dispatch(clearAuthSession());
});

window.__sdInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__sdInstallPrompt = e;
  window.dispatchEvent(new Event('sd-install-ready'));
});
window.addEventListener('appinstalled', () => {
  window.__sdInstallPrompt = null;
  window.dispatchEvent(new Event('sd-install-ready'));
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    if (import.meta.env.DEV) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
      if ('caches' in window) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      }
    } else {
      navigator.serviceWorker.register('/sw.js').then((reg) => reg.update()).catch(() => {});
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  _jsx(React.StrictMode, {
    children: _jsx(Provider, { store: store, children: _jsx(App, {}) }),
  })
);
