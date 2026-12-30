import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './styles/tokens.css';
import './styles/global.css';
import './styles/print.css';
import App from './App.tsx';
import { AppProvider } from './context/AppContext';

// Safe service worker registration — preserves all IndexedDB data across updates
registerSW({
  immediate: true,
  onNeedRefresh() {
    // autoUpdate handles cache upgrades silently without clearing IndexedDB
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>
);
