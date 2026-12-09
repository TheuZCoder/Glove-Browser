import { describe, expect, it, vi } from 'vitest';
import { MAX_CLOSED_TABS } from './tab-manager';
import { setup } from './tab-manager.fixtures';

const DAY = 86_400_000;
const TODAY = 20_000;
const NOW = TODAY * DAY + 3_600_000;

describe('TabManager: sessão, abas fechadas, histórico e favoritos', () => {
  describe('restaurar sessão (FEAT-024)', () => {
    const saved = {
      tabs: [
        { url: 'https://a.example/', title: 'A' },
        { url: 'https://b.example/', title: 'B' },
        { url: 'https://c.example/', title: 'C' },
      ],
      active: 1,
    };

    it('reabre as abas e só carrega a da frente', () => {
      const { manager, surface } = setup();
      manager.restore(saved);
      const tabs = manager.snapshot();
      expect(tabs.map(({ url, title }) => [url, title])).toEqual([
        ['https://a.example/', 'A'],
        ['https://b.example/', 'B'],
        ['https://c.example/', 'C'],
      ]);
      expect(manager.activeId).toBe(tabs[1]?.id);
      expect(tabs.map(({ isSuspended }) => isSuspended)).toEqual([true, false, true]);
      expect(surface.views).toHaveLength(1);
      expect(surface.view(0).restoredFrom).toEqual({
        kind: 'tab-history',
        state: 'https://b.example/',
      });

      manager.activate(tabs[2]?.id ?? 0);
      expect(surface.views).toHaveLength(2);
      expect(manager.snapshot()[2]?.isSuspended).toBe(false);
    });

    it('respeita o limite de abas', () => {
      const { manager } = setup({ maxTabs: 2 });
      manager.restore({ ...saved, active: 2 });
      expect(manager.snapshot().map(({ url }) => url)).toEqual([
        'https://a.example/',
        'https://b.example/',
      ]);
    });

    it('guarda só as páginas web da janela', async () => {
      const { manager } = setup({ now: () => NOW });
      manager.open('a.example');
      await Promise.resolve();
      manager.open();
      expect(manager.sessionWindow()).toEqual({
        tabs: [{ url: 'https://a.example/', title: 'a.example', usedOn: TODAY }],
        active: 0,
      });
    });

    it('CA-05 (FEAT-135): a aba restaurada mantém o dia em que foi usada; a da frente é hoje', () => {
      const { manager } = setup({ now: () => NOW });
      manager.restore({
        tabs: [
          { url: 'https://a.example/', title: 'A', usedOn: TODAY - 12 },
          { url: 'https://b.example/', title: 'B', usedOn: TODAY - 3 },
          { url: 'https://c.example/', title: 'C' },
        ],
        active: 1,
      });
      expect(manager.sessionWindow()?.tabs.map(({ usedOn }) => usedOn)).toEqual([
        TODAY - 12,
        TODAY,
        TODAY,
      ]);
    });
  });

  describe('reabrir aba fechada (FEAT-017)', () => {
    async function withPages(...addresses: string[]) {
      const context = setup();
      for (const address of addresses) {
        context.manager.open(address);
        await Promise.resolve();
      }
      const order = () => context.manager.snapshot().map((tab) => tab.url);
      return { ...context, order };
    }

    it('reabre a última aba fechada no mesmo lugar, ativa e com o histórico', async () => {
      const { manager, surface, order } = await withPages('a.example', 'b.example', 'c.example');
      const closedView = surface.view(1);
      manager.close(manager.snapshot()[1]?.id ?? 0);
      expect(order()).toEqual(['https://a.example/', 'https://c.example/']);
      expect(manager.canReopenClosed).toBe(true);

      manager.reopenClosed();
      await Promise.resolve();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/', 'https://c.example/']);
      const reopened = manager.snapshot()[1];
      expect(manager.activeId).toBe(reopened?.id);
      expect(reopened).toMatchObject({ title: 'b.example', isNewTab: false });
      const restored = surface.views.at(-1);
      expect(restored).not.toBe(closedView);
      expect(restored?.restoredFrom).toEqual({ kind: 'tab-history', state: 'https://b.example/' });
      expect(manager.canReopenClosed).toBe(false);
    });

    it('reabre na ordem inversa do fechamento', async () => {
      const { manager, order } = await withPages('a.example', 'b.example', 'c.example');
      const [, second, third] = manager.snapshot();
      manager.close(third?.id ?? 0);
      manager.close(second?.id ?? 0);
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/']);
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/', 'https://c.example/']);
    });

    it('lista as fechadas da mais nova para a mais antiga e reabre uma específica (FEAT-147)', async () => {
      const { manager, order } = await withPages(
        'a.example',
        'b.example',
        'c.example',
        'd.example',
      );
      const [, second, third, fourth] = manager.snapshot();
      manager.close(second?.id ?? 0);
      manager.close(fourth?.id ?? 0);
      manager.close(third?.id ?? 0);
      const recent = manager.recentlyClosed(10);
      expect(recent.map((closed) => closed.url)).toEqual([
        'https://c.example/',
        'https://d.example/',
        'https://b.example/',
      ]);
      expect(manager.recentlyClosed(2)).toHaveLength(2);

      manager.reopenClosed(recent[2]?.closedId);
      expect(order()).toEqual(['https://a.example/', 'https://b.example/']);
      expect(manager.recentlyClosed(10).map((closed) => closed.url)).toEqual([
        'https://c.example/',
        'https://d.example/',
      ]);
      // A mesma aba não abre duas vezes; Ctrl+Shift+T segue pela mais nova.
      manager.reopenClosed(recent[2]?.closedId);
      expect(order()).toHaveLength(2);
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://c.example/', 'https://b.example/']);
    });

    it('apagar o histórico esquece as abas fechadas do site, ou todas (FEAT-023)', async () => {
      const { manager, order } = await withPages('a.example', 'b.example', 'c.example');
      const [, second, third] = manager.snapshot();
      manager.close(third?.id ?? 0);
      manager.close(second?.id ?? 0);

      manager.forgetClosedTabs('b.example');
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://c.example/']);

      manager.close(manager.snapshot()[1]?.id ?? 0);
      manager.forgetClosedTabs(null);
      expect(manager.canReopenClosed).toBe(false);
    });

    it('nova guia fechada não entra na lista; sem nada para reabrir, não faz nada', () => {
      const { manager, onChange } = setup();
      manager.open();
      manager.open();
      manager.close(2);
      onChange.mockClear();
      manager.reopenClosed();
      expect(manager.snapshot()).toHaveLength(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('aba suspensa fechada volta com o histórico guardado', async () => {
      const now = { value: 0 };
      const context = setup({ now: () => now.value });
      context.manager.open('a.example');
      await Promise.resolve();
      context.manager.open('b.example');
      await Promise.resolve();
      for (const view of context.surface.views) view.events.onLoadingStopped();
      now.value = 10_000;
      await context.manager.suspendInactive(1000);
      expect(context.manager.snapshot()[0]?.isSuspended).toBe(true);
      context.manager.close(1);
      context.manager.reopenClosed();
      await Promise.resolve();
      expect(context.surface.views.at(-1)?.restoredFrom).toEqual({
        kind: 'tab-history',
        state: 'https://a.example/',
      });
    });

    it('no limite de abas, não reabre e guarda a aba para depois', async () => {
      const { manager } = await withPages('a.example', 'b.example');
      manager.close(2);
      manager.open('c.example');
      manager.open('d.example');
      manager.open('e.example');
      manager.open('f.example');
      expect(manager.snapshot()).toHaveLength(5);
      manager.reopenClosed();
      expect(manager.snapshot()).toHaveLength(5);
      expect(manager.canReopenClosed).toBe(true);
    });

    it('lembra no máximo as últimas abas fechadas', async () => {
      const { manager } = setup({ maxTabs: 100 });
      manager.open('a.example');
      for (let index = 0; index < MAX_CLOSED_TABS + 5; index++) {
        manager.open(`p${String(index)}.example`);
        await Promise.resolve();
        manager.closeActive();
      }
      let reopened = 0;
      while (manager.canReopenClosed) {
        manager.reopenClosed();
        reopened++;
      }
      expect(reopened).toBe(MAX_CLOSED_TABS);
      // Todas voltam para a posição 1; a última a voltar é a mais antiga lembrada, a sexta.
      expect(manager.snapshot()[1]?.url).toBe('https://p5.example/');
    });
  });

  describe('histórico (FEAT-019)', () => {
    const setupWithHistory = () => {
      const history = { recordVisit: vi.fn(), updateTitle: vi.fn() };
      return { history, ...setup({ history, now: () => 1000 }) };
    };

    it('registra cada página visitada e o título que ela publica', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://example.com/';
      view.events.onNavigated();
      view.events.onTitleChanged('  Exemplo  ');

      expect(history.recordVisit).toHaveBeenCalledExactlyOnceWith('https://example.com/', 1000);
      expect(history.updateTitle).toHaveBeenCalledExactlyOnceWith(
        'https://example.com/',
        'Exemplo',
      );
    });

    it('não grava a nova guia, páginas de erro, títulos vazios nem endereços fora da web', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.events.onTitleChanged('   ');
      view.url = 'chrome-error://chromewebdata/';
      view.events.onNavigated();
      view.url = 'https://example.com/';
      view.events.onLoadFailed('https://example.com/', 'ERR_CONNECTION_REFUSED');
      view.events.onNavigated();
      view.events.onTitleChanged('Erro');

      expect(history.recordVisit).not.toHaveBeenCalled();
      expect(history.updateTitle).not.toHaveBeenCalled();
    });

    it('nunca grava usuário e senha do endereço', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://eu:segredo@example.com/x';
      view.events.onNavigated();

      expect(history.recordVisit).toHaveBeenCalledExactlyOnceWith('https://example.com/x', 1000);
    });

    it('sem histórico (janela privada), navegar não grava nada', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      expect(() => {
        surface.view(0).events.onNavigated();
        surface.view(0).events.onTitleChanged('Exemplo');
      }).not.toThrow();
    });
  });

  describe('favoritos (FEAT-020)', () => {
    it('marca a aba cuja página é favorita, nunca a nova guia ou a página de erro', () => {
      const { manager, surface } = setup({ isBookmarked: (url) => url === 'https://example.com/' });
      manager.open();
      expect(manager.snapshot()[0]?.isBookmarked).toBe(false);
      expect(manager.activePage()).toBeNull();

      manager.open('example.com');
      expect(manager.snapshot()[1]?.isBookmarked).toBe(true);
      surface.view(0).events.onTitleChanged('Exemplo');
      expect(manager.activePage()).toEqual({ url: 'https://example.com/', title: 'Exemplo' });

      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_FAILED');
      expect(manager.snapshot()[1]?.isBookmarked).toBe(false);
      expect(manager.activePage()).toBeNull();
    });
  });
});
