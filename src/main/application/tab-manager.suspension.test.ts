import { describe, expect, it, vi } from 'vitest';
import { setup, type SetupOptions } from './tab-manager.fixtures';

describe('TabManager: suspensão e gerenciador de tarefas', () => {
  describe('suspensão de abas inativas (FEAT-007)', () => {
    const LIMIT = 1_000;

    /** Duas abas com página; a primeira fica em segundo plano desde `t = 0`. */
    async function twoTabs(options: SetupOptions = {}) {
      let time = 0;
      const context = setup({ now: () => time, ...options });
      context.manager.open('https://a.test/');
      await Promise.resolve();
      context.manager.open('https://b.test/');
      await Promise.resolve();
      for (const view of context.surface.views) view.events.onLoadingStopped();
      const advance = (ms: number) => (time += ms);
      return { ...context, advance, background: context.surface.view(0) };
    }

    it('CA-01: suspende a aba em segundo plano depois do limite e libera a view', async () => {
      const { manager, advance, background } = await twoTabs();
      advance(LIMIT - 1);
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);

      advance(1);
      await manager.suspendInactive(LIMIT);
      expect(background.isDestroyed()).toBe(true);
      expect(manager.snapshot()[0]).toMatchObject({
        isSuspended: true,
        url: 'https://a.test/',
        site: 'a.test',
      });
      expect(manager.snapshot()[1]?.isSuspended).toBe(false);
    });

    it('CA-02: ativar a aba suspensa recria a view com o histórico guardado', async () => {
      const { manager, surface, advance } = await twoTabs();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      const firstId = manager.snapshot()[0]?.id ?? 0;

      manager.activate(firstId);
      await Promise.resolve();
      const restored = surface.view(2);
      expect(restored.restoredFrom).toEqual({ kind: 'tab-history', state: 'https://a.test/' });
      expect(surface.visible.has(restored)).toBe(true);
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);
    });

    it('CA-03: não suspende a aba que toca áudio ou usa câmera/microfone', async () => {
      const inCall = vi.fn(() => true);
      const { manager, advance, background } = await twoTabs({ usesCameraOrMicrophone: inCall });
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(inCall).toHaveBeenCalledWith(background.contentsId, 'https://a.test/');
      expect(background.isDestroyed()).toBe(false);

      inCall.mockReturnValue(false);
      background.audible = true;
      await manager.suspendInactive(LIMIT);
      expect(background.isDestroyed()).toBe(false);
    });

    it('CA-04: se a página recusa sair, ela continua aberta e não é tentada de novo', async () => {
      const { manager, advance, background } = await twoTabs();
      background.refusesToLeave = true;
      const discard = vi.spyOn(background, 'discard');
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(discard).toHaveBeenCalledOnce();
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);

      // Outra página na mesma aba pode ser suspensa.
      background.refusesToLeave = false;
      background.events.onDocumentNavigationStarted({ isSameDocument: false });
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot()[0]?.isSuspended).toBe(true);
    });

    it('conta o tempo a partir de quando a aba deixou de ser a ativa', async () => {
      const { manager, advance } = await twoTabs();
      const [first, second] = manager.snapshot();
      advance(LIMIT * 5);
      manager.activate(first?.id ?? 0);
      advance(LIMIT - 1);
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot().find(({ id }) => id === second?.id)?.isSuspended).toBe(false);
    });

    it('nunca suspende a aba ativa nem a nova guia', async () => {
      const { manager, advance } = await twoTabs();
      manager.open();
      advance(LIMIT * 10);
      await manager.suspendInactive(LIMIT);
      const [, second, newTab] = manager.snapshot();
      expect(second?.isSuspended).toBe(true);
      expect(newTab?.isSuspended).toBe(false);
    });

    it('FEAT-041: informa o próximo prazo e nenhum quando não há o que suspender', async () => {
      const { manager, advance } = await twoTabs();
      advance(100);
      expect(manager.nextSuspensionAt(LIMIT)).toBe(LIMIT);
      expect(manager.nextSuspensionAt(null)).toBeNull();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(manager.nextSuspensionAt(LIMIT)).toBeNull();
    });

    it('FEAT-045: sob pressão, indica a aba de fundo há mais tempo, nunca a ativa', async () => {
      const { manager, advance } = await twoTabs();
      const [first] = manager.snapshot();
      expect(manager.pressureCandidate()).toEqual({ id: first?.id, inactiveSince: 0 });
      advance(100);
      manager.activate(first?.id ?? 0);
      const [, second] = manager.snapshot();
      expect(manager.pressureCandidate()).toEqual({ id: second?.id, inactiveSince: 100 });
    });

    it('FEAT-045: a aba suspensa ou que recusou sair não é indicada de novo', async () => {
      const { manager, background } = await twoTabs();
      background.refusesToLeave = true;
      await manager.suspendTab(manager.snapshot()[0]?.id ?? 0);
      expect(manager.pressureCandidate()).toBeNull();
    });

    it('navegar numa aba suspensa cria uma view nova', async () => {
      const { manager, surface, advance } = await twoTabs();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      manager.activate(manager.snapshot()[0]?.id ?? 0);
      await manager.navigate('https://c.test/');
      expect(surface.view(2).url).toBe('https://c.test/');
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);
    });
  });

  describe('gerenciador de tarefas (FEAT-031)', () => {
    async function twoPages() {
      const context = setup();
      context.manager.open('https://a.test/');
      await Promise.resolve();
      context.manager.open('https://b.test/');
      await Promise.resolve();
      context.manager.open();
      return context;
    }

    it('lista as abas com o estado e o conteúdo de cada uma', async () => {
      const { manager, surface } = await twoPages();
      expect(manager.taskTabs()).toEqual([
        expect.objectContaining({
          id: 1,
          state: 'running',
          isActive: false,
          contentsId: surface.view(0).contentsId,
        }),
        expect.objectContaining({
          id: 2,
          state: 'running',
          contentsId: surface.view(1).contentsId,
        }),
        { id: 3, title: '', url: '', isActive: true, state: 'new', contentsId: null },
      ]);
    });

    it('suspende uma aba de fundo a pedido e ela aparece sem processo', async () => {
      const { manager, surface } = await twoPages();
      await expect(manager.suspendTab(1)).resolves.toBe(true);
      expect(surface.view(0).isDestroyed()).toBe(true);
      expect(manager.taskTabs()[0]).toMatchObject({ state: 'suspended', contentsId: null });
    });

    it('não suspende a aba ativa, a nova guia nem a página que recusa sair', async () => {
      const { manager, surface } = await twoPages();
      await expect(manager.suspendTab(3)).resolves.toBe(false);
      manager.activate(2);
      await expect(manager.suspendTab(2)).resolves.toBe(false);
      surface.view(0).refusesToLeave = true;
      await expect(manager.suspendTab(1)).resolves.toBe(false);
      expect(manager.taskTabs()[0]?.state).toBe('running');
    });
  });
});
