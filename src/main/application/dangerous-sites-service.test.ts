import { describe, expect, it, vi } from 'vitest';
import { DangerousSitesService, type DangerousSitesOptions } from './dangerous-sites-service';

const DAY = 24 * 60 * 60 * 1000;
const list = (...hosts: string[]) => ({
  matches: (url: string) => hosts.includes(new URL(url).hostname),
});

function setup(overrides: Partial<DangerousSitesOptions> = {}) {
  let now = 10 * DAY;
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const options: DangerousSitesOptions = {
    load: vi.fn(() => Promise.resolve({ engine: list('golpe.top'), updatedAt: now - DAY / 2 })),
    download: vi.fn(() => Promise.resolve({ engine: list('novo.top'), updatedAt: now })),
    updatesEnabled: () => true,
    now: () => now,
    logger,
    ...overrides,
  };
  return {
    service: new DangerousSitesService(options),
    options,
    logger,
    advance: (ms: number) => (now += ms),
  };
}

describe('DangerousSitesService (FEAT-119)', () => {
  it('antes de carregar não barra nada; depois barra o site da lista', async () => {
    const { service } = setup();
    expect(service.isDangerous('https://golpe.top/')).toBe(false);
    await service.start();
    expect(service.isDangerous('https://golpe.top/login')).toBe(true);
    expect(service.isDangerous('https://bom.com/')).toBe(false);
    expect(service.isDangerous('não é endereço')).toBe(false);
  });

  it('"Abrir mesmo assim" libera o site até fechar', async () => {
    const { service } = setup();
    await service.start();
    service.allow('https://golpe.top/login');
    expect(service.isDangerous('https://golpe.top/outra')).toBe(false);
  });

  it('atualiza com 24 h, uma vez só, e não com a atualização desligada', async () => {
    const { service, options, advance } = setup();
    await service.refreshIfDue();
    expect(options.download).not.toHaveBeenCalled();
    advance(DAY);
    await Promise.all([service.refreshIfDue(), service.refreshIfDue()]);
    expect(options.download).toHaveBeenCalledTimes(1);
    expect(service.isDangerous('https://novo.top/')).toBe(true);

    const off = setup({ updatesEnabled: () => false });
    off.advance(5 * DAY);
    await off.service.refreshIfDue();
    expect(off.options.download).not.toHaveBeenCalled();
    expect(off.options.load).toHaveBeenCalledWith(false);
  });

  it('sem lista e sem rede, segue sem barrar; falha ao baixar mantém a anterior', async () => {
    const empty = setup({ load: () => Promise.reject(new Error('sem arquivo')) });
    await empty.service.start();
    expect(empty.service.isDangerous('https://golpe.top/')).toBe(false);
    expect(empty.logger.warn).toHaveBeenCalled();

    const failing = setup({ download: () => Promise.reject(new Error('rede')) });
    failing.advance(DAY);
    await failing.service.refreshIfDue();
    expect(failing.service.isDangerous('https://golpe.top/')).toBe(true);
  });
});
