import type { ClearDataInput } from '../../contracts/clear-data';
import { clearSiteOf, clearSince } from '../domain/clear-data/clear-data';
import { GloveFailure } from '../domain/glove-failure';
import type { HistoryRepository } from './ports';

/** Cookies, dados e cache da sessão normal; `null` vale para todos os sites. */
export type BrowsingDataCleaner = {
  clearSiteData(site: string | null): Promise<void>;
  clearCache(site: string | null): Promise<void>;
};

export type ClearBrowsingDataDependencies = {
  now: () => number;
  history: Pick<HistoryRepository, 'removeMatching'> | null;
  /**
   * "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062): dizem quais sites o usuário
   * abriu, então saem com o histórico.
   */
  insights: readonly Pick<HistoryRepository, 'removeMatching'>[];
  /** As abas fechadas das janelas normais, que o Ctrl+Shift+T reabriria. */
  forgetClosedTabs: (site: string | null) => void;
  browsingData: BrowsingDataCleaner;
  permissions: { forgetSite(site: string | null): Promise<void> };
};

/**
 * "Limpar dados de navegação" (FEAT-023, RF-PRV-07). O período vale para o histórico, que tem
 * data. O Electron não informa quando um cookie ou arquivo do cache foi criado, e as permissões
 * não têm data: esses saem inteiros, ou só do site escolhido. Só a sessão normal é tocada; as
 * janelas privadas apagam tudo ao fechar.
 */
export async function clearBrowsingData(
  input: ClearDataInput,
  dependencies: ClearBrowsingDataDependencies,
): Promise<void> {
  const site = clearSiteOf(input.site);
  if (site === undefined) {
    throw new GloveFailure('INVALID_ADDRESS', 'O site para limpar não é um endereço válido.');
  }
  const work: Promise<void>[] = [];
  // Antes do histórico: para achar as origens do site, a limpeza dos dados consulta o histórico
  // logo no início da chamada.
  if (input.siteData) work.push(dependencies.browsingData.clearSiteData(site));
  if (input.cache) work.push(dependencies.browsingData.clearCache(site));
  if (input.permissions) work.push(dependencies.permissions.forgetSite(site));
  if (input.history) {
    const filter = { since: clearSince(input.period, dependencies.now()), site };
    dependencies.history?.removeMatching(filter);
    for (const insight of dependencies.insights) insight.removeMatching(filter);
    dependencies.forgetClosedTabs(site);
  }
  await Promise.all(work);
}
