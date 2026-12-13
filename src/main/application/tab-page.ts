import { siteOf } from '../domain/blocker/site';
import { planFind } from '../domain/find/find-in-page';
import { historyTitle, historyUrl } from '../domain/history';
import { isSafeWebUrl } from '../domain/navigation';
import { isPageFailure } from '../domain/page-failure';
import { startOfDay, type SavedWindow } from '../domain/session/saved-session';
import { DEFAULT_ZOOM, stepZoom, type SiteZoomStore } from '../domain/zoom/site-zoom';
import type { HistoryRepository, TabView } from './ports';
import { liveView, type TabRecord } from './tab-record';

/** Onde as visitas da janela são registradas; as janelas privadas não têm. */
type History = Pick<HistoryRepository, 'recordVisit' | 'updateTitle'> | undefined;

/** Site da página da aba; `null` na nova guia e na página de erro. */
export function tabSite(tab: TabRecord): string | null {
  return tab.isNewTab || tab.error ? null : siteOf(tab.url);
}

/** Encerra a busca na página da aba (FEAT-010). */
export function endFind(tab: TabRecord): void {
  if (tab.findText !== null) liveView(tab)?.stopFind();
  tab.findText = null;
  tab.find = null;
}

/**
 * A aba saiu da frente: conta o tempo em segundo plano (FEAT-007) e fecha a busca, que é da aba
 * que estava na frente.
 */
export function leaveFront(tab: TabRecord, now: number): void {
  tab.inactiveSince = now;
  endFind(tab);
}

/**
 * As abas restauradas voltam com o dia em que estiveram na frente (FEAT-135): reabrir o Glove
 * não conta como usar a aba. A da frente está em uso agora e fica como está.
 */
export function keepUsedDays(
  created: readonly TabRecord[],
  saved: SavedWindow,
  front: TabRecord,
): void {
  created.forEach((tab, index) => {
    const usedOn = saved.tabs[index]?.usedOn;
    if (tab !== front && usedOn !== undefined) tab.inactiveSince = startOfDay(usedOn);
  });
}

/**
 * Busca o texto na página (FEAT-010): o mesmo texto vai ao próximo (ou anterior) resultado e
 * texto novo recomeça. Devolve `stop` quando o texto vazio pede para encerrar a busca, e
 * `no-page` quando a aba não tem página onde buscar.
 */
export function findInTab(
  tab: TabRecord,
  text: string,
  forward: boolean,
): 'searching' | 'stop' | 'no-page' {
  const view = tab.view;
  if (!view || tab.isNewTab || tab.error) return 'no-page';
  const step = planFind(tab.findText, text, forward);
  if (step.kind === 'stop') return 'stop';
  if (step.newSession) tab.find = null;
  tab.findText = step.text;
  view.find(step.text, { forward: step.forward, newSession: step.newSession });
  return 'searching';
}

/**
 * A navegação virou download (FEAT-016): a aba volta para a página que a view ainda mostra,
 * ou para a nova guia, sem página de erro. `false` sem página viva.
 */
export function backFromDownload(tab: TabRecord): boolean {
  const view = liveView(tab);
  if (!view) return false;
  const current = view.currentUrl();
  tab.downloading = true;
  tab.error = null;
  tab.isLoading = false;
  if (current === '' || current === 'about:blank') {
    tab.isNewTab = true;
    tab.url = '';
    tab.title = '';
  } else {
    if (tab.beforeLoad?.url === current) tab.title = tab.beforeLoad.title;
    tab.url = current;
  }
  return true;
}

/** Copia para a aba o endereço que a página mostra agora, se for web. */
export function syncUrl(tab: TabRecord): void {
  if (!tab.view || tab.view.isDestroyed()) return;
  const url = tab.view.currentUrl();
  if (isSafeWebUrl(url)) {
    tab.url = url;
    tab.isNewTab = false;
  }
}

/** URL da página que a aba mostra agora, como entra no histórico; `null` se não deve entrar. */
function historyUrlOf(tab: TabRecord, history: History): string | null {
  if (!history || !tab.view || tab.view.isDestroyed() || tab.error) return null;
  return historyUrl(tab.view.currentUrl());
}

/** Registra a visita (FEAT-019). */
export function recordVisit(tab: TabRecord, history: History, now: number): void {
  const url = historyUrlOf(tab, history);
  // O título chega depois, em `page-title-updated`; o desta hora ainda é o da página anterior.
  if (url !== null) history?.recordVisit(url, now);
}

/** Atualiza no histórico o título da página que a aba mostra. */
export function recordTitle(tab: TabRecord, history: History): void {
  const url = historyUrlOf(tab, history);
  if (url !== null && tab.title) history?.updateTitle(url, historyTitle(tab.title));
}

/**
 * Corta ou devolve a rede da página da aba (FEAT-054). Devolve `false` se a aba não tem página
 * aberta: na nova guia, na página de erro e na aba suspensa não há o que cortar.
 */
export function setNetworkCut(tab: TabRecord, cut: boolean): boolean {
  const view = liveView(tab);
  if (!view || tab.isNewTab || tab.error) return false;
  tab.networkCut = cut;
  view.setNetworkCut(cut);
  return true;
}

/**
 * Silencia ou devolve o som da aba (FEAT-077); vale também para as próximas páginas dela. Devolve
 * `false` se a aba não existe.
 */
export function toggleMuted(tab: TabRecord | undefined): boolean {
  if (!tab) return false;
  tab.muted = !tab.muted;
  liveView(tab)?.setAudioMuted(tab.muted);
  return true;
}

/** A view nova da aba (primeira página, aba acordada) nasce silenciada se a aba estava. */
export function applyMuted(tab: TabRecord, view: TabView): void {
  if (tab.muted) view.setAudioMuted(true);
}

/** Antes de uma navegação pedida pelo usuário pelo Glove, a rede volta (FEAT-054). */
export function restoreNetwork(tab: TabRecord): void {
  if (!tab.networkCut) return;
  tab.networkCut = false;
  liveView(tab)?.setNetworkCut(false);
}

/**
 * Pula `offset` páginas no histórico da aba (negativo volta, positivo avança; FEAT-158), com a
 * rede de volta. `false` se não há para onde.
 */
export function goInHistory(tab: TabRecord | undefined, offset: number): boolean {
  const view = tab?.view;
  if (!tab || !view || offset === 0 || !view.canGoToOffset(offset)) return false;
  restoreNetwork(tab);
  view.goToOffset(offset);
  return true;
}

/** Recarrega a aba; a cópia de uma aba suspensa acorda a página de verdade (FEAT-052). */
export function reloadTab(
  tab: TabRecord,
  wake: (tab: TabRecord) => void,
  ignoringCache = false,
): void {
  if (tab.isNewTab) return;
  // A aba de fundo que espera (FEAT-102) também acorda: carrega pela primeira vez.
  if (tab.suspended || tab.waitingUrl !== null) {
    wake(tab);
    return;
  }
  restoreNetwork(tab);
  // A página caiu ou travou: só um processo novo a traz de volta (FEAT-044).
  if (tab.error && isPageFailure(tab.error.kind)) tab.view?.recover();
  else tab.view?.reload(ignoringCache);
}

/** Aplica o zoom na aba e na página dela, se estiver aberta (FEAT-022). */
export function applyZoom(tab: TabRecord, factor: number): void {
  tab.zoom = factor;
  liveView(tab)?.setZoomFactor(factor);
}

/**
 * Ctrl+= / Ctrl+- / Ctrl+0 (FEAT-022): o novo valor vale para todas as abas da janela no mesmo
 * site e fica lembrado para ele. Devolve `false` se a aba não tem site.
 */
export function zoomSite(
  tabs: readonly TabRecord[],
  tab: TabRecord,
  direction: 1 | -1 | 0,
  siteZoom: SiteZoomStore | undefined,
): boolean {
  const site = tabSite(tab);
  if (site === null) return false;
  const factor = direction === 0 ? DEFAULT_ZOOM : stepZoom(tab.zoom, direction);
  siteZoom?.set(site, factor);
  for (const other of tabs) {
    if (tabSite(other) === site) applyZoom(other, factor);
  }
  return true;
}

/** Ao chegar numa página, usa o zoom lembrado para o site dela (ou 100%). */
export function restoreZoom(tab: TabRecord, siteZoom: SiteZoomStore | undefined): void {
  const site = tabSite(tab);
  if (site === null) return;
  const factor = siteZoom?.get(site) ?? DEFAULT_ZOOM;
  if (factor !== tab.zoom || factor !== DEFAULT_ZOOM) applyZoom(tab, factor);
}

/**
 * Tira da aba o pedido de abrir outro aplicativo e devolve o endereço dele (FEAT-012). Outro
 * `promptId` (pedido antigo ou de outra aba) é ignorado e devolve `null`.
 */
export function takeExternalPrompt(tab: TabRecord | undefined, promptId: number): string | null {
  const prompt = tab?.externalPrompt;
  if (!tab || prompt?.id !== promptId) return null;
  tab.externalPrompt = null;
  return prompt.url;
}
