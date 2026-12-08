import { app, BrowserWindow } from 'electron';
import { watchFieldMenu } from './field-menu';
import { uiStartUrl } from './ui-files';
import { uiWebPreferences } from './web-preferences';

export type MainWindowOptions = {
  preloadPath: string;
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
  watchFieldMenu(window);

  // BUG-005: o servidor do Vite só vale fora do app empacotado e na própria máquina.
  const devServerUrl = process.env.ELECTRON_RENDERER_URL;
  void window.loadURL(uiStartUrl({ devServerUrl, packaged: app.isPackaged }));
  return window;
}
