import { describe, expect, it, vi } from 'vitest';
import type { ClearDataInput } from '../../contracts/clear-data';
import { clearBrowsingData } from './clear-browsing-data';

const NOW = Date.UTC(2026, 10, 22, 12);
const HOUR = 60 * 60 * 1000;
const NOTHING: ClearDataInput = {
  period: 'all',
  site: null,
  history: false,
  siteData: false,
  cache: false,
  permissions: false,
};

function setup() {
  const trackers = { removeMatching: vi.fn() };
  const diary = { removeMatching: vi.fn() };
  const dependencies = {
    now: () => NOW,
    history: { removeMatching: vi.fn() },
    trackers,
    diary,
    insights: [trackers, diary],
    forgetClosedTabs: vi.fn(),
    browsingData: {
      clearSiteData: vi.fn(() => Promise.resolve()),
      clearCache: vi.fn(() => Promise.resolve()),
    },
    permissions: { forgetSite: vi.fn(() => Promise.resolve()) },
  };
  return dependencies;
}

describe('clearBrowsingData', () => {
  it('apaga só o que foi marcado, de todos os sites (CA-01)', async () => {
    const dependencies = setup();
    await clearBrowsingData({ ...NOTHING, history: true, cache: true }, dependencies);
    expect(dependencies.history.removeMatching).toHaveBeenCalledWith({ since: null, site: null });
    // FEAT-056: "Quem te segue" diz quais sites foram abertos e sai com o histórico.
    expect(dependencies.trackers.removeMatching).toHaveBeenCalledWith({ since: null, site: null });
    // FEAT-062: o diário de permissões também.
    expect(dependencies.diary.removeMatching).toHaveBeenCalledWith({ since: null, site: null });
    expect(dependencies.forgetClosedTabs).toHaveBeenCalledWith(null);
    expect(dependencies.browsingData.clearCache).toHaveBeenCalledWith(null);
    expect(dependencies.browsingData.clearSiteData).not.toHaveBeenCalled();
    expect(dependencies.permissions.forgetSite).not.toHaveBeenCalled();
  });

  it('o período vale para o histórico; o site vale para tudo (CA-02, CA-03)', async () => {
    const dependencies = setup();
    await clearBrowsingData(
      {
        period: 'hour',
        site: 'https://www.gatos.example/fotos',
        history: true,
        siteData: true,
        cache: true,
        permissions: true,
      },
      dependencies,
    );
    expect(dependencies.history.removeMatching).toHaveBeenCalledWith({
      since: NOW - HOUR,
      site: 'gatos.example',
    });
    expect(dependencies.forgetClosedTabs).toHaveBeenCalledWith('gatos.example');
    expect(dependencies.browsingData.clearSiteData).toHaveBeenCalledWith('gatos.example');
    expect(dependencies.browsingData.clearCache).toHaveBeenCalledWith('gatos.example');
    expect(dependencies.permissions.forgetSite).toHaveBeenCalledWith('gatos.example');
  });

  it('recusa um site inválido sem apagar nada (CA-05)', async () => {
    const dependencies = setup();
    await expect(
      clearBrowsingData({ ...NOTHING, site: 'não é site', history: true }, dependencies),
    ).rejects.toMatchObject({ code: 'INVALID_ADDRESS' });
    expect(dependencies.history.removeMatching).not.toHaveBeenCalled();
  });

  it('sem histórico aberto, segue limpando o resto', async () => {
    const dependencies = { ...setup(), history: null };
    await clearBrowsingData({ ...NOTHING, history: true, siteData: true }, dependencies);
    expect(dependencies.browsingData.clearSiteData).toHaveBeenCalledWith(null);
  });
});
