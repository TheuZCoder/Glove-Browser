import { describe, expect, it, vi } from 'vitest';
import { setup } from './tab-manager.fixtures';

describe('TabManager: busca na página e zoom', () => {
  describe('busca na página (FEAT-010)', () => {
    it('texto novo começa uma busca; o mesmo texto vai ao próximo ou ao anterior', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      manager.pageTools.findInPage('glove', true);
      manager.pageTools.findInPage('glove', false);
      expect(surface.view(0).find.mock.calls).toEqual([
        ['glove', { forward: true, newSession: true }],
        ['glove', { forward: true, newSession: false }],
        ['glove', { forward: false, newSession: false }],
      ]);
    });

    it('publica o resultado que a página informa', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      surface.view(0).events.onFindResult({ activeMatch: 2, matches: 5 });
      expect(manager.snapshot()[0]?.find).toEqual({ activeMatch: 2, matches: 5 });
    });

    it('texto novo apaga o resultado anterior até chegar o novo', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 5 });
      manager.pageTools.findInPage('gloves', true);
      expect(manager.snapshot()[0]?.find).toBeNull();
    });

    it('ignora resultado que chega depois de a busca acabar', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      manager.pageTools.stopFindInPage();
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 5 });
      expect(manager.snapshot()[0]?.find).toBeNull();
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
    });

    it('texto vazio encerra a busca', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      manager.pageTools.findInPage('', true);
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
      expect(surface.view(0).find).toHaveBeenCalledOnce();
    });

    it('não busca na nova guia nem na página de erro', () => {
      const { manager, surface } = setup();
      manager.open();
      manager.pageTools.findInPage('glove', true);
      manager.navigate('example.com').catch(() => undefined);
      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_FAILED');
      manager.pageTools.findInPage('glove', true);
      expect(surface.view(0).find).not.toHaveBeenCalled();
    });

    it('trocar de aba ou de página encerra a busca', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.pageTools.findInPage('glove', true);
      surface.view(0).events.onDocumentNavigationStarted({ isSameDocument: false });
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 1 });
      expect(manager.snapshot()[0]?.find).toBeNull();

      manager.pageTools.findInPage('glove', true);
      const firstId = manager.activeId;
      manager.open('other.example');
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
      if (firstId !== null) manager.activate(firstId);
      manager.pageTools.findInPage('glove', true);
      expect(surface.view(0).find).toHaveBeenLastCalledWith('glove', {
        forward: true,
        newSession: true,
      });
    });
  });

  describe('zoom por site (FEAT-022)', () => {
    function withZoom(saved: Record<string, number> = {}) {
      const zooms = new Map(Object.entries(saved));
      const siteZoom = {
        get: (site: string) => zooms.get(site),
        set: vi.fn((site: string, factor: number) => {
          zooms.set(site, factor);
        }),
      };
      return { zooms, siteZoom, ...setup({ siteZoom }) };
    }

    it('aumenta, diminui e volta a 100%, lembrando por site', () => {
      const { manager, surface, siteZoom } = withZoom();
      manager.open('news.example.com');
      manager.zoomActive(1);
      manager.zoomActive(1);
      expect(surface.view(0).setZoomFactor).toHaveBeenLastCalledWith(1.25);
      expect(manager.snapshot()[0]?.zoom).toBe(1.25);
      expect(siteZoom.set).toHaveBeenLastCalledWith('example.com', 1.25);
      manager.zoomActive(-1);
      expect(manager.snapshot()[0]?.zoom).toBe(1.1);
      manager.zoomActive(0);
      expect(siteZoom.set).toHaveBeenLastCalledWith('example.com', 1);
      expect(manager.snapshot()[0]?.zoom).toBe(1);
    });

    it('vale para as outras abas do mesmo site, não para as de outro', () => {
      const { manager, surface } = withZoom();
      manager.open('a.example.com');
      manager.open('outro.org');
      manager.open('b.example.com');
      manager.zoomActive(1);
      expect(surface.view(0).setZoomFactor).toHaveBeenCalledWith(1.1);
      expect(surface.view(1).setZoomFactor).not.toHaveBeenCalled();
      expect(manager.snapshot().map(({ zoom }) => zoom)).toEqual([1.1, 1, 1.1]);
    });

    it('ao navegar, usa o zoom lembrado do site; sem lembrança, 100%', async () => {
      const { manager, surface } = withZoom({ 'example.com': 1.5 });
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://example.com/';
      view.events.onNavigated();
      expect(view.setZoomFactor).toHaveBeenLastCalledWith(1.5);
      await manager.navigate('outro.org');
      view.url = 'https://outro.org/';
      view.events.onNavigated();
      expect(view.setZoomFactor).toHaveBeenLastCalledWith(1);
      expect(manager.snapshot()[0]?.zoom).toBe(1);
    });

    it('a nova guia não tem zoom', () => {
      const { manager, siteZoom } = withZoom();
      manager.open();
      manager.zoomActive(1);
      expect(siteZoom.set).not.toHaveBeenCalled();
    });
  });
});
