import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { migrateLegacyData } from './utils/storage';
import App from './App.jsx';
import './index.css';

// Safely migrate data from the original standalone HTML app if present
migrateLegacyData();

// Register Service Worker for offline/installable PWA support
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
