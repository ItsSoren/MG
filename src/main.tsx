import { runMegaPushEpochResetOnce } from './game/epochReset';
runMegaPushEpochResetOnce();

import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Recover once if the browser fails to fetch a stale dynamic module chunk after an update/restart
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const key = 'mg_vite_preload_reloaded';
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
      event.preventDefault();
      window.location.reload();
    } catch {
      // Ignore storage errors
    }
  });
}

// Dynamically synchronize canonical URL and OpenGraph absolute URLs with the active deployment domain
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
  if (!ogUrl) {
    ogUrl = document.createElement('meta');
    ogUrl.setAttribute('property', 'og:url');
    document.head.appendChild(ogUrl);
  }
  ogUrl.content = canonicalUrl;

  const absoluteLogoUrl = new URL('./logo.png', canonicalUrl).href;
  const ogImg = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
  if (ogImg) ogImg.content = absoluteLogoUrl;
  const twImg = document.querySelector<HTMLMetaElement>('meta[name="twitter:image"]');
  if (twImg) twImg.content = absoluteLogoUrl;
}

createRoot(document.getElementById('root')!).render(<App />);
