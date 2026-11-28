import { EventEmitter } from 'node:events';
import type { WebContents } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import type { PopupAcceptor, TabView, TabViewEvents } from '../../application/ports';
import { USER_ACTIVATION_MS } from '../../domain/popups/popup-policy';
import { guardPage, type GuardedContents, type PopupAdopter } from './tab-guards';

type OpenHandler = Parameters<WebContents['setWindowOpenHandler']>[0];
type OpenResponse = ReturnType<OpenHandler>;

/** Um WebContents de mentira: eventos de verdade e o handler de `window.open` guardado. */
class FakeContents extends EventEmitter {
  openHandler: OpenHandler | null = null;
  setWindowOpenHandler(handler: OpenHandler): void {
    this.openHandler = handler;
  }
}

function setup(options: { navigationTaken?: boolean; popupAccepted?: boolean } = {}) {
  let clock = 1_000_000;
  const contents = new FakeContents();
  const acceptor = vi.fn<PopupAcceptor>(() => ({}) as TabView);
  const events = {
    onExternalProtocol: vi.fn(),
    onPopupBlocked: vi.fn(),
    onPopupRequested: vi.fn(() => (options.popupAccepted === false ? null : acceptor)),
    onNavigationRequested: vi.fn(() => options.navigationTaken ?? false),
  };
  const popupContents = {} as unknown as WebContents;
  const adoptPopup = vi.fn<PopupAdopter>(() => popupContents);
  guardPage(contents as unknown as GuardedContents, events as unknown as TabViewEvents, {
    partition: 'persist:normal',
    adoptPopup,
    now: () => clock,
  });

  const gesture = (type = 'mouseDown', keyCode?: string) => {
    contents.emit('input-event', {}, keyCode === undefined ? { type } : { type, keyCode });
  };
  /** Emite um evento de navegação e diz se o Glove o cancelou. */
  const navigation = (name: 'will-navigate' | 'will-redirect', url: string, isMainFrame = true) => {
    const event = { url, isMainFrame, preventDefault: vi.fn() };
    contents.emit(name, event);
    return event.preventDefault.mock.calls.length > 0;
  };
  const open = (url: string): OpenResponse => {
    if (!contents.openHandler) throw new Error('Sem handler de window.open.');
    return contents.openHandler({ url } as Parameters<OpenHandler>[0]);
  };
  const advance = (ms: number) => {
    clock += ms;
  };
  return { events, acceptor, adoptPopup, popupContents, gesture, navigation, open, advance };
}

describe('guardPage: navegação da aba (RNF-SEG-05)', () => {
  it('links da web passam pelo gerenciador e seguem se ele não assumir', () => {
    const { events, navigation } = setup();
    expect(navigation('will-navigate', 'https://site.test/a')).toBe(false);
    expect(events.onNavigationRequested).toHaveBeenCalledWith('https://site.test/a');
  });

  it('o gerenciador assume a navegação (HTTPS por padrão, limpeza de parâmetros)', () => {
    const { navigation } = setup({ navigationTaken: true });
    expect(navigation('will-navigate', 'http://site.test/?utm_source=x')).toBe(true);
  });

  it.each([
    'file:///etc/passwd',
    'javascript:alert(1)',
    'glove://ui/index.html',
    'data:text/html,<script>alert(1)</script>',
    'chrome://settings',
    'view-source:https://site.test/',
  ])('%s nunca carrega na aba, nem com gesto, e não vira pedido externo', (url) => {
    const { events, gesture, navigation } = setup();
    gesture();
    expect(navigation('will-navigate', url)).toBe(true);
    expect(navigation('will-redirect', url)).toBe(true);
    expect(events.onExternalProtocol).not.toHaveBeenCalled();
    expect(events.onNavigationRequested).not.toHaveBeenCalled();
  });

  it('esquema externo sem gesto é cancelado sem perguntar nada', () => {
    const { events, navigation } = setup();
    expect(navigation('will-navigate', 'mailto:a@b.test')).toBe(true);
    expect(events.onExternalProtocol).not.toHaveBeenCalled();
  });

  it('esquema externo com gesto pergunta uma vez; o gesto é gasto', () => {
    const { events, gesture, navigation } = setup();
    gesture();
    expect(navigation('will-navigate', 'mailto:a@b.test')).toBe(true);
    expect(navigation('will-navigate', 'magnet:?xt=urn:btih:abc')).toBe(true);
    expect(events.onExternalProtocol).toHaveBeenCalledTimes(1);
    expect(events.onExternalProtocol).toHaveBeenCalledWith('mailto:a@b.test');
  });

  it('o gesto vence depois do prazo do Chromium', () => {
    const { events, gesture, navigation, advance } = setup();
    gesture();
    advance(USER_ACTIVATION_MS + 1);
    navigation('will-navigate', 'mailto:a@b.test');
    expect(events.onExternalProtocol).not.toHaveBeenCalled();
  });

  it('teclas modificadoras e Esc não contam como gesto', () => {
    const { events, gesture, navigation } = setup();
    gesture('keyDown', 'Shift');
    gesture('rawKeyDown', 'Escape');
    gesture('mouseMove');
    navigation('will-navigate', 'mailto:a@b.test');
    expect(events.onExternalProtocol).not.toHaveBeenCalled();
  });

  it('redirecionamento externo nunca pergunta: o usuário não clicou nele', () => {
    const { events, gesture, navigation } = setup();
    gesture();
    expect(navigation('will-redirect', 'mailto:a@b.test')).toBe(true);
    expect(events.onExternalProtocol).not.toHaveBeenCalled();
  });

  it('redirecionamento de subquadro segue sem passar pelo gerenciador', () => {
    const { events, navigation } = setup({ navigationTaken: true });
    expect(navigation('will-redirect', 'http://anuncio.test/', false)).toBe(false);
    expect(events.onNavigationRequested).not.toHaveBeenCalled();
    expect(navigation('will-redirect', 'http://site.test/', true)).toBe(true);
  });
});

describe('guardPage: window.open e target=_blank (FEAT-009)', () => {
  it('sem gesto, o pop-up é negado e avisado', () => {
    const { events, open } = setup();
    expect(open('https://popup.test/')).toEqual({ action: 'deny' });
    expect(events.onPopupBlocked).toHaveBeenCalledWith('https://popup.test/');
    expect(events.onPopupRequested).not.toHaveBeenCalled();
  });

  it('com gesto, vira aba do Glove com as proteções de toda aba, por cima das da página', () => {
    const { acceptor, adoptPopup, popupContents, gesture, open } = setup();
    gesture();
    const response = open('https://popup.test/');
    if (response.action !== 'allow') throw new Error('Pop-up negado.');
    expect(response.outlivesOpener).toBe(true);
    expect(response.overrideBrowserWindowOptions?.webPreferences).toMatchObject({
      partition: 'persist:normal',
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    });
    const options = { webPreferences: { nodeIntegration: true } };
    expect(response.createWindow?.(options)).toBe(popupContents);
    expect(adoptPopup).toHaveBeenCalledWith(acceptor, options);
  });

  it('um gesto libera um pop-up só', () => {
    const { events, gesture, open } = setup();
    gesture();
    expect(open('https://um.test/').action).toBe('allow');
    expect(open('https://dois.test/')).toEqual({ action: 'deny' });
    expect(events.onPopupBlocked).toHaveBeenCalledWith('https://dois.test/');
  });

  it('o gerenciador recusa (ex.: janela fechando): negado', () => {
    const { gesture, open } = setup({ popupAccepted: false });
    gesture();
    expect(open('https://popup.test/')).toEqual({ action: 'deny' });
  });

  it.each(['file:///etc/passwd', 'javascript:alert(1)', 'glove://ui/index.html', 'about:blank'])(
    '%s nunca abre janela, nem com gesto',
    (url) => {
      const { events, gesture, open } = setup();
      gesture();
      expect(open(url)).toEqual({ action: 'deny' });
      expect(events.onPopupRequested).not.toHaveBeenCalled();
      expect(events.onExternalProtocol).not.toHaveBeenCalled();
    },
  );

  it('esquema externo por window.open com gesto vira pedido de confirmação', () => {
    const { events, gesture, open } = setup();
    gesture();
    expect(open('mailto:a@b.test')).toEqual({ action: 'deny' });
    expect(events.onExternalProtocol).toHaveBeenCalledWith('mailto:a@b.test');
  });
});
