import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

const FOSSIL = { title: 'Página A', text: 'Texto da página' };
const LIMIT = 1_000;

/** Duas abas com página; a primeira guarda cópia ao ser suspensa (FEAT-052). */
async function suspendedWithFossil(isVault?: (url: string) => boolean) {
  let time = 0;
  const context = setup({ now: () => time, ...(isVault && { isVault }) });
  context.manager.open('https://a.test/');
  await Promise.resolve();
  context.surface.view(0).fossilResult = FOSSIL;
  context.manager.open('https://b.test/');
  await Promise.resolve();
  for (const view of context.surface.views) view.events.onLoadingStopped();
  time += LIMIT;
  await context.manager.suspendInactive(LIMIT);
  const firstId = context.manager.snapshot()[0]?.id ?? 0;
  return { ...context, firstId };
}

describe('TabManager: aba fóssil (FEAT-052)', () => {
  it('CA-01: a aba suspensa guarda a cópia e avisa a UI', async () => {
    const { manager } = await suspendedWithFossil();
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: true, hasFossil: true });
  });

  it('FEAT-060: a aba de um site em modo cofre não guarda cópia, e a barra mostra o cofre', async () => {
    const { manager } = await suspendedWithFossil((url) => url.startsWith('https://a.test'));
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: true, hasFossil: false });
    expect(manager.snapshot()[1]?.pageStatus.vault).toBe(false);
  });

  it('CA-02: abrir a aba mostra a cópia sem recriar a página', async () => {
    const { manager, surface, firstId } = await suspendedWithFossil();
    manager.activate(firstId);
    await Promise.resolve();
    expect(surface.views).toHaveLength(2);
    expect(manager.activeFossil()).toEqual(FOSSIL);
    expect(manager.snapshot()[0]?.isSuspended).toBe(true);
  });

  it('CA-03: recarregar a cópia acorda a página e esquece a cópia', async () => {
    const { manager, surface, firstId } = await suspendedWithFossil();
    manager.activate(firstId);
    manager.reload();
    await Promise.resolve();
    expect(surface.view(2).restoredFrom).toEqual({ kind: 'tab-history', state: 'https://a.test/' });
    expect(manager.activeFossil()).toBeNull();
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: false, hasFossil: false });
  });

  it('CA-04: navegar a partir da cópia carrega o endereço novo', async () => {
    const { manager, surface, firstId } = await suspendedWithFossil();
    manager.activate(firstId);
    await manager.navigate('https://c.test/');
    expect(surface.view(2).load).toHaveBeenCalledWith('https://c.test/');
    expect(manager.snapshot()[0]?.hasFossil).toBe(false);
  });

  it('CA-05: sem cópia, a aba suspensa recarrega ao ser aberta, como antes', async () => {
    const { manager, surface } = setup();
    manager.open('https://a.test/');
    await Promise.resolve();
    manager.open('https://b.test/');
    await Promise.resolve();
    await manager.suspendTab(manager.snapshot()[0]?.id ?? 0);
    expect(manager.snapshot()[0]?.hasFossil).toBe(false);
    manager.activate(manager.snapshot()[0]?.id ?? 0);
    await Promise.resolve();
    expect(surface.views).toHaveLength(3);
  });

  it('a cópia da aba ativa só existe enquanto ela está suspensa', async () => {
    const { manager } = await suspendedWithFossil();
    expect(manager.activeFossil()).toBeNull();
  });
});
