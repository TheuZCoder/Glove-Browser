import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CHROME_HEIGHT,
  SIDE_PANEL_WIDTH,
  TAB_STRIP_HEIGHT,
  TOOLBAR_HEIGHT,
} from '../contracts/layout';
import App from './app/App';
import './app/styles.css';

function applyLayoutVariables(root: HTMLElement): void {
  root.style.setProperty('--tabs-height', `${TAB_STRIP_HEIGHT}px`);
  root.style.setProperty('--toolbar-height', `${TOOLBAR_HEIGHT}px`);
  root.style.setProperty('--chrome-height', `${CHROME_HEIGHT}px`);
  root.style.setProperty('--side-panel-width', `${SIDE_PANEL_WIDTH}px`);
}

const container = document.getElementById('root');
if (!container) throw new Error('Elemento #root não encontrado em index.html.');

applyLayoutVariables(document.documentElement);
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
