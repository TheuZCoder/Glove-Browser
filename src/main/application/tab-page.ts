import { siteOf } from '../domain/blocker/site';
import { planFind } from '../domain/find/find-in-page';
import { historyTitle, historyUrl } from '../domain/history';
import { isSafeWebUrl } from '../domain/navigation';
import { DEFAULT_ZOOM, stepZoom, type SiteZoomStore } from '../domain/zoom/site-zoom';
import type { HistoryRepository } from './ports';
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
 * ou para a nova guia, sem página de erro.
 */
export function backFromDownload(tab: TabRecord, current: string): void {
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
