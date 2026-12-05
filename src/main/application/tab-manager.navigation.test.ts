import { describe, expect, it, vi } from 'vitest';
import { TabManager } from './tab-manager';
import { FakeSurface, setup } from './tab-manager.fixtures';

describe('TabManager: navegação: rastreio, downloads, HTTPS e outros aplicativos', () => {
  describe('parâmetros de rastreio (FEAT-018)', () => {
    const TRACKED = 'https://loja.example/item?id=7&utm_source=news&fbclid=abc';
    const CLEAN = 'https://loja.example/item?id=7';

    it('o endereço digitado abre sem os parâmetros, e a barra mostra o limpo', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate(TRACKED);
      expect(surface.view(0).load).toHaveBeenCalledWith(CLEAN);
      expect(manager.snapshot()[0]?.url).toBe(CLEAN);
    });

    it('link ou redirecionamento com rastreio é trocado pelo limpo', async () => {
      const { manager, surface } = setup();
      manager.open('loja.example');
      await Promise.resolve();
      const view = surface.view(0);
      expect(view.events.onNavigationRequested(TRACKED)).toBe(true);
      await Promise.resolve();
      expect(view.load).toHaveBeenLastCalledWith(CLEAN);
      expect(view.events.onNavigationRequested(CLEAN)).toBe(false);
    });

    it('o link que passa pelo redirecionamento do Google vai direto ao destino (FEAT-092)', async () => {
      const { manager, surface } = setup();
      manager.open('busca.example');
      await Promise.resolve();
      const view = surface.view(0);
      const hop = `https://www.google.com/url?q=${encodeURIComponent(TRACKED)}&usg=x`;
      expect(view.events.onNavigationRequested(hop)).toBe(true);
      await Promise.resolve();
      expect(view.load).toHaveBeenLastCalledWith(CLEAN);
      expect(manager.snapshot()[0]?.url).toBe(CLEAN);
    });

    it('com a proteção desligada no site, o endereço fica como está', async () => {
      const { manager, surface } = setup({ removesTrackingParams: () => false });
      manager.open();
      await manager.navigate(TRACKED);
      expect(surface.view(0).load).toHaveBeenCalledWith(TRACKED);
      expect(surface.view(0).events.onNavigationRequested(TRACKED)).toBe(false);
    });
  });

  describe('navegação que vira download (FEAT-016)', () => {
    it('a nova guia volta a ser nova guia, sem erro', async () => {
      const { manager, surface } = setup();
      manager.open();
      const view = () => surface.view(0);
      const loading = manager.navigate('arquivos.example.com/relatorio.pdf');
      await Promise.resolve();
      view().load.mockRejectedValueOnce(new Error('ERR_FAILED'));
      view().url = '';
      manager.downloadStarted(view().contentsId);
      await loading;
      view().events.onLoadFailed('https://arquivos.example.com/relatorio.pdf', 'ERR_FAILED');
      expect(manager.snapshot()[0]).toMatchObject({
        isNewTab: true,
        url: '',
        title: '',
        error: null,
        isLoading: false,
      });
    });

    it('uma página aberta continua com o endereço e o título dela', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const view = surface.view(0);
      view.events.onTitleChanged('Exemplo');
      await manager.navigate('example.com/baixar.zip');
      view.url = 'https://example.com/';
      manager.downloadStarted(view.contentsId);
      view.events.onLoadFailed('https://example.com/baixar.zip', 'ERR_ABORTED');
      expect(manager.snapshot()[0]).toMatchObject({
        url: 'https://example.com/',
        title: 'Exemplo',
        error: null,
        isNewTab: false,
      });
    });

    it('a próxima navegação volta a mostrar erros', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const view = surface.view(0);
      manager.downloadStarted(view.contentsId);
      await manager.navigate('example.com/outra');
      view.events.onLoadFailed('https://example.com/outra', 'ERR_CONNECTION_REFUSED');
      expect(manager.snapshot()[0]?.error).toMatchObject({ kind: 'connection' });
    });

    it('download de um conteúdo que não é aba é ignorado', () => {
      const { manager, onChange } = setup();
      manager.open();
      onChange.mockClear();
      manager.downloadStarted(9999);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('HTTPS por padrão (FEAT-011)', () => {
    it('tenta HTTPS no lugar do HTTP digitado', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('https://example.com/a');
      expect(manager.snapshot()[0]?.url).toBe('https://example.com/a');
    });

    it('endereço local continua em HTTP', async () => {
      const { manager, surface } = setup();
      manager.open('http://localhost:3000/');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('http://localhost:3000/');
    });

    it('se o HTTPS falhar, o erro oferece o HTTP pedido', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/a', 'ERR_SSL_PROTOCOL_ERROR');
      expect(manager.snapshot()[0]?.error).toEqual({
        url: 'https://example.com/a',
        description: 'ERR_SSL_PROTOCOL_ERROR',
        kind: 'tls',
        insecureUrl: 'http://example.com/a',
      });
    });

    it('erro de outra página não oferece HTTP', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_CONNECTION_REFUSED');
      expect(manager.snapshot()[0]?.error).not.toHaveProperty('insecureUrl');
    });

    it('confirmar abre em HTTP e o host não é mais trocado', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/a', 'ERR_SSL_PROTOCOL_ERROR');
      manager.continueInsecure();
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenLastCalledWith('http://example.com/a');
      expect(manager.snapshot()[0]?.error).toBeNull();

      await manager.navigate('http://example.com/b');
      expect(surface.view(0).load).toHaveBeenLastCalledWith('http://example.com/b');
      await manager.navigate('http://other.example.com/');
      expect(surface.view(0).load).toHaveBeenLastCalledWith('https://other.example.com/');
    });

    it('FEAT-119: site da lista de perigo vira "Site perigoso", e "Abrir mesmo assim" libera', async () => {
      const allowed = new Set<string>();
      const dangerousSites = {
        isDangerous: (url: string) => url.includes('golpe') && !allowed.has(new URL(url).host),
        allow: vi.fn((url: string) => allowed.add(new URL(url).host)),
      };
      const { manager, surface } = setup({ dangerousSites });
      manager.open('https://golpe.top/login');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://golpe.top/login', 'ERR_BLOCKED_BY_CLIENT');
      expect(manager.snapshot()[0]?.error).toEqual({
        url: 'https://golpe.top/login',
        description: 'ERR_BLOCKED_BY_CLIENT',
        kind: 'dangerous',
      });
      manager.continueInsecure();
      await Promise.resolve();
      expect(dangerousSites.allow).toHaveBeenCalledWith('https://golpe.top/login');
      expect(surface.view(0).load).toHaveBeenLastCalledWith('https://golpe.top/login');

      // Bloqueado pelo motor de anúncios, sem estar na lista: continua "bloqueada".
      surface.view(0).events.onLoadFailed('https://anuncio.test/', 'ERR_BLOCKED_BY_CLIENT');
      expect(manager.snapshot()[0]?.error?.kind).toBe('blocked');
    });

    it('sem o aviso na tela, confirmar não faz nada', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      manager.continueInsecure();
      expect(surface.view(0).load).toHaveBeenCalledOnce();
    });

    it('link ou redirecionamento para HTTP é assumido e vai para HTTPS', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const events = surface.view(0).events;
      expect(events.onNavigationRequested('http://news.example.com/x')).toBe(true);
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenLastCalledWith('https://news.example.com/x');
      expect(events.onNavigationRequested('https://news.example.com/x')).toBe(false);
      expect(events.onNavigationRequested('http://192.168.0.1/')).toBe(false);
    });

    it('usa a lista de hosts aceitos recebida', async () => {
      const allowed = new Set(['legacy.example.com']);
      const surface = new FakeSurface();
      const manager = new TabManager({
        surface,
        logger: { warn: vi.fn(), error: vi.fn() },
        maxTabs: 5,
        beforeNavigate: () => Promise.resolve(),
        onChange: vi.fn(),
        httpExceptions: {
          allow: (host) => allowed.add(host),
          isAllowed: (host) => allowed.has(host),
        },
      });
      manager.open('http://legacy.example.com/');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('http://legacy.example.com/');
    });
  });

  describe('protocolos externos (FEAT-012)', () => {
    function withOpener() {
      const openExternal = vi.fn();
      const surface = new FakeSurface();
      const manager = new TabManager({
        surface,
        logger: { warn: vi.fn(), error: vi.fn() },
        maxTabs: 5,
        beforeNavigate: () => Promise.resolve(),
        onChange: vi.fn(),
        openExternal,
      });
      manager.open('news.example.com');
      return { manager, surface, openExternal };
    }

    it('mostra o pedido com o site e só abre depois de confirmado', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('mailto:a@example.com');
      const prompt = manager.pageTools.activeExternalPrompt();
      expect(prompt).toMatchObject({
        site: 'example.com',
        scheme: 'mailto',
        url: 'mailto:a@example.com',
      });
      expect(openExternal).not.toHaveBeenCalled();
      manager.pageTools.answerExternalProtocol(prompt?.id ?? 0, true);
      expect(openExternal).toHaveBeenCalledWith('mailto:a@example.com');
      expect(manager.pageTools.activeExternalPrompt()).toBeNull();
    });

    it('cancelar não abre nada', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:123');
      manager.pageTools.answerExternalProtocol(
        manager.pageTools.activeExternalPrompt()?.id ?? 0,
        false,
      );
      expect(openExternal).not.toHaveBeenCalled();
      expect(manager.pageTools.activeExternalPrompt()).toBeNull();
    });

    it('resposta a um pedido antigo é ignorada', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:1');
      const old = manager.pageTools.activeExternalPrompt()?.id ?? 0;
      surface.view(0).events.onExternalProtocol('tel:2');
      manager.pageTools.answerExternalProtocol(old, true);
      expect(openExternal).not.toHaveBeenCalled();
      expect(manager.pageTools.activeExternalPrompt()?.url).toBe('tel:2');
    });

    it('esquema fora da lista é ignorado', () => {
      const { manager, surface } = withOpener();
      surface.view(0).events.onExternalProtocol('ms-msdt:/id x');
      expect(manager.pageTools.activeExternalPrompt()).toBeNull();
    });

    it('o pedido some quando a página troca e é da aba que pediu', () => {
      const { manager, surface } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:1');
      manager.open();
      expect(manager.pageTools.activeExternalPrompt()).toBeNull();
      const first = manager.snapshot()[0]?.id ?? 0;
      manager.activate(first);
      expect(manager.pageTools.activeExternalPrompt()?.url).toBe('tel:1');
      surface.view(0).events.onDocumentNavigationStarted({ isSameDocument: false });
      expect(manager.pageTools.activeExternalPrompt()).toBeNull();
    });
  });
});
