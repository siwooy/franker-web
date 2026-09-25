import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installPress } from './lib/motion';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/* every button gives a little under a finger — one listener for all of them */
installPress();

/* Pictures are kept on the device by path (public/sw.js), so a second visit
   draws them from disk. Production only: under the dev server every module is
   its own request and a worker in the way of those is nothing but confusing. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
