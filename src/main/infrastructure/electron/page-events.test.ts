import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import type { TabViewEvents } from '../../application/ports';
import { forwardPageEvents } from './page-events';

/** Só o que `forwardPageEvents` usa da página: eventos e se o documento principal carrega. */
class FakeContents extends EventEmitter {
  loadingMainFrame = false;
  isLoadingMainFrame = () => this.loadingMainFrame;
}

function setup() {
  const contents = new FakeContents();
  const events = {
    onTitleChanged: vi.fn(),
    onLoadingStarted: vi.fn(),
    onLoadingStopped: vi.fn(),
    onNavigated: vi.fn(),
    onDocumentNavigationStarted: vi.fn(),
    onFaviconsFound: vi.fn(),
    onFindResult: vi.fn(),
    onLoadFailed: vi.fn(),
    onFocused: vi.fn(),
  };
  forwardPageEvents(
    contents as unknown as Electron.WebContents,
    events as unknown as TabViewEvents,
  );
  return { contents, events };
}

const navigation = (isMainFrame: boolean, isSameDocument: boolean) => ({
  isMainFrame,
  isSameDocument,
});

/** A ordem que o Chromium usa quando um quadro troca o endereço sem recarregar. */
function frameReplacesState(contents: FakeContents): void {
  contents.emit('did-start-loading');
  contents.emit('did-start-navigation', navigation(false, true));
  contents.emit('did-navigate-in-page', {}, 'https://widget.example/#2', false, 1, 2);
  contents.emit('did-stop-loading');
}

describe('forwardPageEvents: carregamento só do documento principal (FEAT-128)', () => {
  it('CA-01: quadro que troca o endereço sem recarregar não mexe na aba', () => {
    const { contents, events } = setup();
    for (let slide = 0; slide < 20; slide += 1) frameReplacesState(contents);
    expect(events.onLoadingStarted).not.toHaveBeenCalled();
    expect(events.onLoadingStopped).not.toHaveBeenCalled();
    expect(events.onNavigated).not.toHaveBeenCalled();
  });

  it('CA-02: o documento principal carregando liga e desliga o carregamento da aba', () => {
    const { contents, events } = setup();
    contents.loadingMainFrame = true;
    contents.emit('did-start-loading');
    contents.emit('did-start-navigation', navigation(true, false));
    contents.emit('did-navigate');
    contents.loadingMainFrame = false;
    contents.emit('did-stop-loading');
    expect(events.onLoadingStarted).toHaveBeenCalledTimes(1);
    expect(events.onNavigated).toHaveBeenCalledTimes(1);
    expect(events.onLoadingStopped).toHaveBeenCalledTimes(1);
  });

  it('CA-03: troca de endereço sem recarregar no documento principal ainda atualiza a aba', () => {
    const { contents, events } = setup();
    contents.emit('did-start-loading');
    contents.emit('did-start-navigation', navigation(true, true));
    contents.emit('did-navigate-in-page', {}, 'https://site.example/#secao', true, 1, 1);
    contents.emit('did-stop-loading');
    expect(events.onNavigated).toHaveBeenCalledTimes(1);
    expect(events.onLoadingStarted).not.toHaveBeenCalled();
  });

  it('CA-04: o documento principal navegando no meio da carga de um quadro carrega a aba', () => {
    const { contents, events } = setup();
    contents.emit('did-start-loading');
    contents.emit('did-start-navigation', navigation(false, false));
    contents.emit('did-start-navigation', navigation(true, false));
    contents.emit('did-stop-loading');
    expect(events.onLoadingStarted).toHaveBeenCalledTimes(1);
    expect(events.onLoadingStopped).toHaveBeenCalledTimes(1);
  });
});

describe('forwardPageEvents: troca de documento e falhas', () => {
  it('avisa só a navegação do documento principal, dizendo se recarrega', () => {
    const { contents, events } = setup();
    contents.emit('did-start-navigation', navigation(false, false));
    contents.emit('did-start-navigation', navigation(true, true));
    expect(events.onDocumentNavigationStarted).toHaveBeenCalledTimes(1);
    expect(events.onDocumentNavigationStarted).toHaveBeenCalledWith({ isSameDocument: true });
  });

  it('ignora a navegação cancelada e a falha de um quadro', () => {
    const { contents, events } = setup();
    contents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://site.example/', true);
    contents.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'https://ad.example/', false);
    expect(events.onLoadFailed).not.toHaveBeenCalled();
    contents.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'https://x.example/', true);
    expect(events.onLoadFailed).toHaveBeenCalledWith('https://x.example/', 'ERR_NAME_NOT_RESOLVED');
  });
});
