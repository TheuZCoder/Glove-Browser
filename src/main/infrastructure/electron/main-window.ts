import { BrowserWindow } from 'electron';
import { uiWebPreferences } from './web-preferences';

export type MainWindowOptions = {
  preloadPath: string;
  /** URL do servidor de desenvolvimento; ausente no build de produção. */
  devServerUrl: string | undefined;
  /** Endereço da interface no build (`glove://ui/index.html`). */
  uiUrl: string;
  /** Cor de fundo antes de a UI desenhar (`windowBackground`, FEAT-065). */
  backgroundColor: string;
};

/** Cria a janela da UI do navegador. A UI nunca navega nem abre janelas. */
export function createMainWindow(options: MainWindowOptions): BrowserWindow {
  const window = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 880,
    minHeight: 540,
    backgroundColor: options.backgroundColor,
    title: 'Glove Browser',
    autoHideMenuBar: true,
    webPreferences: uiWebPreferences(options.preloadPath),
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  if (options.devServerUrl) void window.loadURL(options.devServerUrl);
  else void window.loadURL(options.uiUrl);
  return window;
}
