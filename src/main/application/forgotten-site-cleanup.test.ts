import { describe, expect, it, vi } from 'vitest';
import type { ForgetSitesAfter } from '../../contracts/forgotten-sites';
import { dayOf } from '../domain/forgotten-sites/forgotten-sites';
import { cleanForgottenSites, type SiteVisits } from './forgotten-site-cleanup';

const NOW = Date.UTC(2026, 10, 29, 12);
const TODAY = dayOf(NOW);

function memoryVisits(initial: Record<string, number>): SiteVisits & { cleaned: number } {
  const days = new Map(Object.entries(initial));
  return {
    cleaned: 0,
    record: (site, day) => days.set(site, Math.max(day, days.get(site) ?? day)),
    recordFirstSeen(sites, day) {
      for (const site of sites) if (!days.has(site)) days.set(site, day);
    },
    lastVisits: () => days,
    forget(sites) {
      for (const site of sites) days.delete(site);
      this.cleaned += sites.length;
    },
    cleanedIn() {
      return this.cleaned;
    },
  };
}

function setup(
  initial: Record<string, number>,
  {
    afterDays = 30,
    cookieSites = [] as string[],
    keep = [] as string[],
    permissionSites = [] as string[],
  } = {},
) {
  const visits = memoryVisits(initial);
  const cleaner = {
    clearSiteData: vi.fn((site: string | null) =>
      site === 'quebra.com' ? Promise.reject(new Error('falhou')) : Promise.resolve(),
    ),
    clearCache: vi.fn(() => Promise.resolve()),
  };
  const permissions = {
    sites: () => permissionSites,
    forgetSite: vi.fn(() => Promise.resolve()),
  };
  const logger = { warn: vi.fn(), error: vi.fn() };
  const run = () =>
    cleanForgottenSites({
      visits,
      cleaner,
      permissions,
      cookieSites: () => Promise.resolve(cookieSites),
      keep: () => new Set(keep),
      afterDays: () => afterDays as ForgetSitesAfter,
      now: () => NOW,
      logger,
    });
  return { visits, cleaner, permissions, logger, run };
}

describe('cleanForgottenSites (FEAT-108)', () => {
  it('CA-01: apaga cookies, dados e cache do site esquecido e conta no mês', async () => {
    const { visits, cleaner, run } = setup({ 'velho.com': TODAY - 31, 'novo.com': TODAY - 2 });
    expect(await run()).toBe(1);
    expect(cleaner.clearSiteData).toHaveBeenCalledWith('velho.com');
    expect(cleaner.clearCache).toHaveBeenCalledWith('velho.com');
    expect([...visits.lastVisits().keys()]).toEqual(['novo.com']);
    expect(visits.cleanedIn('2026-11')).toBe(1);
  });

  it('FEAT-115 CA-01: o site esquecido perde também as permissões lembradas', async () => {
    const { permissions, run } = setup({ 'velho.com': TODAY - 31, 'novo.com': TODAY - 2 });
    await run();
    expect(permissions.forgetSite).toHaveBeenCalledExactlyOnceWith('velho.com');
  });

  it('FEAT-115 CA-02: o site só com permissão começa a contar hoje', async () => {
    const { visits, permissions, run } = setup({}, { permissionSites: ['camera.com'] });
    expect(await run()).toBe(0);
    expect(permissions.forgetSite).not.toHaveBeenCalled();
    expect(visits.lastVisits().get('camera.com')).toBe(TODAY);
  });

  it('CA-02: o site mantido, do favorito ou da aba aberta não sai', async () => {
    const { cleaner, run } = setup({ 'mantido.com': TODAY - 400 }, { keep: ['mantido.com'] });
    expect(await run()).toBe(0);
    expect(cleaner.clearSiteData).not.toHaveBeenCalled();
  });

  it('CA-03: o site com cookies e sem visita começa a contar hoje', async () => {
    const { visits, cleaner, run } = setup({}, { cookieSites: ['antigo.com'] });
    expect(await run()).toBe(0);
    expect(cleaner.clearSiteData).not.toHaveBeenCalled();
    expect(visits.lastVisits().get('antigo.com')).toBe(TODAY);
  });

  it('CA-04: desligada, não faz nada', async () => {
    const { cleaner, run } = setup({ 'velho.com': 0 }, { afterDays: null as unknown as number });
    expect(await run()).toBe(0);
    expect(cleaner.clearSiteData).not.toHaveBeenCalled();
  });

  it('o site que falha fica para a próxima e não para os outros', async () => {
    const { visits, logger, run } = setup({ 'quebra.com': 0, 'velho.com': 1 });
    expect(await run()).toBe(1);
    expect(visits.lastVisits().has('quebra.com')).toBe(true);
    expect(logger.warn).toHaveBeenCalledOnce();
  });
});
