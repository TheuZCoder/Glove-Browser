import { describe, expect, it } from 'vitest';
import { GloveFailure } from '../domain/glove-failure';
import type { PopupContents } from './ports';
import { setup } from './tab-manager.fixtures';

describe('TabManager: pop-ups', () => {
  describe('pop-ups (FEAT-009)', () => {
    const popup: PopupContents = { kind: 'popup-contents', state: 'conteúdo do pop-up' };

    it('com gesto, abre o pop-up numa aba nova ativa, com o conteúdo já criado', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      const accept = surface.view(0).events.onPopupRequested('https://login.example/');
      expect(accept).not.toBeNull();
      const view = accept?.(popup);
      expect(view).toBe(surface.view(1));
      expect(surface.view(1).popup).toBe(popup);
      expect(surface.view(1).load).not.toHaveBeenCalled();
      expect(manager.snapshot()[1]).toMatchObject({
        url: 'https://login.example/',
        isNewTab: false,
        isLoading: true,
      });
      expect(manager.activeId).toBe(manager.snapshot()[1]?.id);
      expect(surface.visible.has(surface.view(1))).toBe(true);
    });

    it('recusa o pop-up e registra quando passa do limite de abas', () => {
      const { manager, surface, logger } = setup({ maxTabs: 1 });
      manager.open('example.com');
      expect(surface.view(0).events.onPopupRequested('https://popup.example/')).toBeNull();
      expect(manager.snapshot()).toHaveLength(1);
      expect(logger.warn).toHaveBeenCalledOnce();
    });

    it('sem gesto, lembra o pop-up bloqueado na aba, sem abrir aba', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://ads.example/');
      surface.view(0).events.onPopupBlocked('https://ads.example/2');
      expect(manager.snapshot()).toHaveLength(1);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual([
        'https://ads.example/',
        'https://ads.example/2',
      ]);
    });

    it('a lista zera numa página nova, mas não em navegação dentro da página', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      const events = surface.view(0).events;
      events.onPopupBlocked('https://ads.example/');
      events.onDocumentNavigationStarted({ isSameDocument: true });
      expect(manager.snapshot()[0]?.blockedPopups).toHaveLength(1);
      events.onDocumentNavigationStarted({ isSameDocument: false });
      expect(manager.snapshot()[0]?.blockedPopups).toEqual([]);
    });

    it('abre depois o pop-up bloqueado pedido pelo usuário e o tira da lista', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://a.example/');
      surface.view(0).events.onPopupBlocked('https://b.example/');
      manager.openBlockedPopup(1);
      await Promise.resolve();
      expect(manager.snapshot()).toHaveLength(2);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual(['https://a.example/']);
      expect(surface.view(1).load).toHaveBeenCalledWith('https://b.example/');
    });

    it('posição inexistente não abre nada', () => {
      const { manager } = setup();
      manager.open('example.com');
      manager.openBlockedPopup(0);
      expect(manager.snapshot()).toHaveLength(1);
    });

    it('no limite de abas, falha e mantém o pop-up na lista', () => {
      const { manager, surface } = setup({ maxTabs: 1 });
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://a.example/');
      expect(() => {
        manager.openBlockedPopup(0);
      }).toThrow(GloveFailure);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual(['https://a.example/']);
    });

    it('fecha a aba quando a própria página se fecha (fim do login OAuth)', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupRequested('https://login.example/')?.(popup);
      const popupView = surface.view(1);
      popupView.destroyed = true;
      popupView.events.onClosedByPage();
      expect(manager.snapshot()).toHaveLength(1);
      expect(surface.visible.has(popupView)).toBe(false);
      expect(surface.visible.has(surface.view(0))).toBe(true);
    });
  });
});
