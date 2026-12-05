import { screen, webContents, type Event, type InputEvent, type WebContents } from 'electron';
import { SPLIT_GAP } from '../../contracts/layout';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

/** Um quadro a cada 16 ms enquanto arrasta; a UI recebe a posição bem menos vezes. */
const FRAME_MS = 16;
const ANNOUNCE_MS = 120;
/** Se o soltar do botão se perder, o arrasto acaba sozinho. */
const MAX_DRAG_MS = 30_000;

/**
 * Arrastar a divisória da tela dividida (FEAT-123). As páginas são views nativas por cima da UI:
 * assim que o mouse sai do vão, a UI não recebe mais o movimento. Então o principal segue o
 * cursor da tela até o botão ser solto, na UI ou em qualquer página.
 */
function createSplitDrag() {
  let stop: (() => void) | null = null;
  const end = () => {
    const current = stop;
    stop = null;
    current?.();
  };
  const start = ({ window, tabs }: BrowserRuntime, areaWidth: number) => {
    end();
    const startedAt = Date.now();
    let announcedAt = 0;
    const follow = () => {
      if (window.isDestroyed() || !tabs.splitView.state || Date.now() - startedAt > MAX_DRAG_MS) {
        end();
        return;
      }
      const x = screen.getCursorScreenPoint().x - window.getContentBounds().x;
      const announce = Date.now() - announcedAt >= ANNOUNCE_MS;
      if (announce) announcedAt = Date.now();
      tabs.splitView.setRatio((x - SPLIT_GAP / 2) / Math.max(1, areaWidth - SPLIT_GAP), announce);
    };
    const timer = setInterval(follow, FRAME_MS);
    const onInput = (_event: Event, input: InputEvent) => {
      if (input.type === 'mouseUp') end();
    };
    const watched: WebContents[] = webContents.getAllWebContents();
    for (const contents of watched) contents.on('input-event', onInput);
    stop = () => {
      clearInterval(timer);
      for (const contents of watched)
        if (!contents.isDestroyed()) contents.off('input-event', onInput);
      // A posição final chega à UI.
      if (!window.isDestroyed() && tabs.splitView.state) {
        tabs.splitView.setRatio(tabs.splitView.state.ratio, true);
      }
    };
  };
  return { start, end };
}

/** Tela dividida (FEAT-123): dividir, desfazer e arrastar a divisória, na janela que pediu. */
export function splitHandlers(
  runtimeOf: (sender: IpcSender) => BrowserRuntime,
): Pick<
  IpcHandlers,
  'tabs:split' | 'tabs:unsplit' | 'tabs:drag-split' | 'tabs:end-split-drag' | 'tabs:set-split-ratio'
> {
  const drag = createSplitDrag();
  return {
    'tabs:split': (tabId, sender) => {
      runtimeOf(sender).tabs.splitView.splitWith(tabId);
    },
    'tabs:unsplit': (_input, sender) => {
      runtimeOf(sender).tabs.splitView.unsplit();
    },
    'tabs:drag-split': (areaWidth, sender) => {
      drag.start(runtimeOf(sender), areaWidth);
    },
    'tabs:end-split-drag': () => {
      drag.end();
    },
    'tabs:set-split-ratio': (ratio, sender) => {
      runtimeOf(sender).tabs.splitView.setRatio(ratio, true);
    },
  };
}
