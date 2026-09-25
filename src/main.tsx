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
