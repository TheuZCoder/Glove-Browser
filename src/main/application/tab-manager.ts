import type { BlockCategory } from '../../contracts/block-count';
import type { TabState } from '../../contracts/browser-state';
import type { PageOverlay } from '../../contracts/channels';
import type { TabFossil } from '../../contracts/fossil';
import { oldestBackgroundTab } from '../domain/resources/memory-pressure';
import type { SavedWindow } from '../domain/session/saved-session';
import {
  nextSuspensionAt,
  selectTabsToSuspend,
  type SuspensionCandidate,
} from '../domain/resources/tab-suspension';
import type { TaskTab } from '../domain/resources/task-list';
import { ClosedTabs, pageCopyOf, type ClosedTab, type PageCopy } from './closed-tabs';
import { recordBlocked, recordFinding, tabOfContents } from './tab-findings';
import type { PopupAcceptor, PopupContents, TabView, TabViewEvents } from './ports';
import { tabViewEvents } from './tab-events';
import { sessionWindowOf, tabStates } from './tab-states';
import { idAtShortcut, moveInList, neighborId, pinnedCount, stepPosition } from './tab-positions';
import type { TabHost } from './tab-host';
import { tabFreezingOf, type WindowFreezing } from './tab-freezing';
import { miniPlayersOf, type MiniPlayers } from './tab-mini-player';
import { TabLoader } from './tab-loader';
import { snapshotForCover } from './settle-within';
import { splitControlOf, TabFront, type SplitControl } from './tab-split';
import type { TabManagerOptions } from './tab-manager-options';
import { pageToolsOf, type PageTools } from './tab-page-tools';
import {
  backFromDownload,
  goInHistory,
  keepUsedDays,
  leaveFront,
  reloadTab,
  setNetworkCut,
  tabSite,
  toggleMuted,
  zoomSite,
} from './tab-page';
import {
  ensureRoomForTab,
  newTabRecord,
  type PageFinding,
  showPopup,
  showSavedPage,
  suspensionCandidatesOf,
  taskTabOf,
  type TabRecord,
} from './tab-record';

export { MAX_CLOSED_TABS } from './closed-tabs';
export type { TabManagerOptions } from './tab-manager-options';

/**
 * Ciclo de vida das abas: abrir, ativar, fechar, navegar e publicar o estado.
 *
 * Também decide quando a view da aba ativa fica na janela. O Electron desenha views nativas
 * sempre por cima da UI React, então a view sai da janela sempre que a UI precisa da área da
 * página: nova guia, página de erro ou algo que a cobre (BUG-001). Painéis da barra não (FEAT-075).
 */
export class TabManager {
  private readonly tabs: TabRecord[] = [];
  private activeTabId: number | null = null;
  private nextTabId = 1;
  private overlayOpen = false;
  private nextPromptId = 1;
  /** As views na janela: a da ativa e, na tela dividida, a da outra metade (FEAT-123). */
  private readonly front: TabFront;
  private readonly closedTabs = new ClosedTabs();
  private readonly host: TabHost;
  private readonly loader: TabLoader;
  /** As abas desta janela para o congelamento (FEAT-095, FEAT-103). */
  readonly freezing: WindowFreezing;
  /** O modo mini dos vídeos desta janela (FEAT-125). */
  readonly miniPlayers: MiniPlayers;
  /** A tela dividida desta janela (FEAT-123). */
  readonly splitView: SplitControl;
  /** Busca na página e pedido de abrir outro aplicativo, na aba ativa (FEAT-010, FEAT-012). */
  readonly pageTools: PageTools;

  constructor(private readonly options: TabManagerOptions) {
    this.host = {
      options,
      find: (id) => this.find(id),
      isActive: (tab) => this.isFront(tab.id),
      refresh: (urgency) => {
        this.syncVisibility();
        options.onChange(urgency);
      },
      now: () => this.now(),
    };
    this.front = new TabFront(options.surface, this.host);
    this.loader = new TabLoader(this.host, (id) => this.eventsFor(id));
    this.freezing = tabFreezingOf(this.tabs, (id) => this.isFront(id), this.host);
    this.miniPlayers = miniPlayersOf(this.host, () => this.active());
    this.pageTools = pageToolsOf(() => this.active(), options);
    this.splitView = splitControlOf(this.front.split, this.host, {
      activeId: () => this.activeTabId,
      activate: (id) => {
        this.activate(id);
      },
      wake: (tab) => this.loader.wake(tab),
      layout: () => {
        this.syncVisibility();
      },
    });
  }

  get activeId(): number | null {
    return this.activeTabId;
  }

  snapshot(): TabState[] {
    return tabStates(this.tabs, this.options);
  }

  /** As abas para o gerenciador de tarefas (FEAT-031). */
  taskTabs(): TaskTab[] {
    return this.tabs.map((tab) => taskTabOf(tab, this.isFront(tab.id)));
  }

  /**
   * Suspende uma aba a pedido do usuário, pelo gerenciador de tarefas. A aba ativa não: ela
   * acordaria na mesma hora. Devolve se a aba foi suspensa; a página pode recusar sair.
   */
  async suspendTab(id: number): Promise<boolean> {
    const tab = this.find(id);
    if (!tab || this.isFront(id) || !tab.view || tab.isNewTab) return false;
    await this.loader.suspend(tab);
    return tab.suspended !== null;
  }

  /** Modo leitura da aba ativa (FEAT-086); ver `TabLoader.openReader`. */
  openReader(): Promise<boolean> {
    const tab = this.active();
    return tab ? this.loader.openReader(tab) : Promise.resolve(false);
  }

  /** Endereço e título da página da aba ativa; `null` na nova guia e na página de erro. */
  activePage(): { url: string; title: string } | null {
    const tab = this.active();
    if (!tab || tab.isNewTab || tab.error || !tab.url) return null;
    return { url: tab.url, title: tab.title };
  }

  /** Site da página na aba ativa; `null` na nova guia e na página de erro. */
  activeSite(): string | null {
    const tab = this.active();
    return tab ? tabSite(tab) : null;
  }

  /** Id do conteúdo web da aba ativa; `null` se ela ainda não carregou página. */
  activeContentsId(): number | null {
    return this.active()?.view?.contentsId ?? null;
  }

  /**
   * Abre uma aba e a ativa. Com endereço, ele é validado antes de a aba existir. `quarantined`
   * marca o link que veio de outro aplicativo (FEAT-058).
   */
  open(address?: string, quarantined = false): void {
    const destination = address === undefined ? undefined : this.loader.resolve(address);
    ensureRoomForTab(this.tabs.length, this.options.maxTabs);
    const tab = this.addTab(quarantined);
    if (destination !== undefined) void this.loader.load(tab, destination);
    this.options.onChange();
  }

  /**
   * Abre o endereço numa aba nova ao lado da ativa, sem trocar de aba (FEAT-085). Fora do perfil
   * Desempenho, só carrega quando o usuário for para a aba (FEAT-102).
   */
  openInBackground(address: string, title?: string): void {
    const destination = this.loader.resolve(address);
    ensureRoomForTab(this.tabs.length, this.options.maxTabs);
    const tab = this.addBackgroundTab();
    this.loader.openInBackground(tab, destination, title);
    this.options.onChange();
  }

  /**
   * Abre numa aba nova um pop-up que a aba ativa bloqueou, pela posição em `blockedPopups`
   * (FEAT-009). Ele sai da lista. Sem `window.opener`: a página que o pediu já seguiu adiante.
   */
  openBlockedPopup(index: number): void {
    const tab = this.active();
    const url = tab?.blockedPopups[index];
    if (!tab || url === undefined) return;
    // Antes de tirar da lista: sem espaço, o pop-up continua lá.
    ensureRoomForTab(this.tabs.length, this.options.maxTabs);
    tab.blockedPopups = tab.blockedPopups.filter((_, position) => position !== index);
    this.open(url);
  }

  activate(id: number): void {
    const target = this.find(id);
    if (!target || this.activeTabId === id) return;
    const previous = this.active();
    if (previous) leaveFront(previous, this.now());
    this.activeTabId = id;
    // Uma aba fora da divisão ocupa a área inteira; a outra metade vira de fundo (FEAT-123).
    if (!this.front.split.has(id)) this.front.split.end();
    void this.miniPlayers.switched(previous, target);
    // Com a cópia, a aba se lê sem recarregar (FEAT-052); sem ela, acorda ou carrega (FEAT-102).
    if (!target.fossil) void this.loader.wake(target);
    this.syncVisibility();
    this.options.onChange();
  }

  /** As abas com página web desta janela, para restaurar ao iniciar (FEAT-024). */
  sessionWindow(): SavedWindow | null {
    return sessionWindowOf(this.tabs, this.activeTabId, this.now());
  }

  /**
   * Reabre as abas salvas (RF-NAV-05). Só a da frente carrega; as outras ficam como suspensas
   * e carregam quando o usuário as abre, para a partida não gastar memória com todas.
   */
  restore(saved: SavedWindow): void {
    const room = Math.max(this.options.maxTabs - this.tabs.length, 0);
    const created = saved.tabs.slice(0, room).map((page) => {
      const tab = this.addTab();
      showSavedPage(tab, page, this.options.surface.historyOf(page));
      tab.pinned = page.pinned === true;
      return tab;
    });
    const target = created[saved.active] ?? created.at(-1);
    if (!target) return;
    this.activate(target.id);
    // Depois de criar todas: cada aba nova tirava a anterior da frente e zerava a data (FEAT-135).
    keepUsedDays(created, saved, target);
    if (target.suspended) void this.loader.wake(target);
    this.options.onChange();
  }

  /**
   * Apagar o histórico também esquece as abas fechadas (FEAT-023): de um site, ou todas com
   * `null`. Elas não têm data, então o período não vale aqui.
   */
  forgetClosedTabs(site: string | null): void {
    if (this.closedTabs.forget(site)) this.options.onChange();
  }

  /** Há aba fechada para Ctrl+Shift+T reabrir. */
  get canReopenClosed(): boolean {
    return !this.closedTabs.isEmpty;
  }

  /**
   * Ctrl+Shift+T: reabre a última aba fechada nesta janela, no lugar em que estava e com o
   * histórico de voltar e avançar (RF-NAV-06). Com `closedId`, reabre essa aba da lista das
   * fechadas recentemente (FEAT-147). No limite de abas, não faz nada.
   */
  reopenClosed(closedId?: number): void {
    const closed = this.tabs.length < this.options.maxTabs && this.closedTabs.take(closedId);
    if (closed) this.openCopy(closed, closed.index);
  }

  /** As abas fechadas mais recentes desta janela, para o menu da aba (FEAT-147). */
  recentlyClosed(limit: number): readonly ClosedTab[] {
    return this.closedTabs.recent(limit);
  }

  /** Abre uma cópia da aba logo ao lado dela, com o histórico de voltar e avançar (FEAT-090). */
  duplicate(id: number): void {
    const index = this.tabs.findIndex((tab) => tab.id === id);
    const source = this.tabs[index];
    if (!source || source.isNewTab) return;
    ensureRoomForTab(this.tabs.length, this.options.maxTabs);
    this.openCopy(pageCopyOf(source), index + 1);
  }

  /**
   * Fixa ou solta a aba (FEAT-090). A fixada vai para o fim das fixadas, à esquerda; a solta,
   * para logo depois delas.
   */
  togglePin(id: number): void {
    const tab = this.find(id);
    if (!tab || tab.isNewTab) return;
    tab.pinned = !tab.pinned;
    moveInList(this.tabs, id, pinnedCount(this.tabs) - (tab.pinned ? 1 : 0));
    this.options.onChange();
  }

  /** Ctrl+Tab e Ctrl+Shift+Tab: a aba ao lado, dando a volta nas pontas (RF-NAV-02). */
  activateNext(step: 1 | -1): void {
    const next = neighborId(this.tabs, this.activeTabId, step);
    if (next !== null) this.activate(next);
  }

  /** Ctrl+1 a Ctrl+9: a aba da posição, e Ctrl+9 a última (FEAT-087). */
  activateAt(digit: number): void {
    const id = idAtShortcut(this.tabs, digit);
    if (id !== null) this.activate(id);
  }

  /**
   * Põe a aba na posição `toIndex` (arrastar na barra de abas, RF-NAV-02). Posições fora da
   * lista vão para a ponta mais próxima.
   */
  move(id: number, toIndex: number): void {
    if (moveInList(this.tabs, id, toIndex)) this.options.onChange();
  }

  /** Ctrl+Shift+PageUp/PageDown: move a aba ativa uma posição, sem dar a volta. */
  moveActive(step: 1 | -1): void {
    const to = stepPosition(this.tabs, this.activeTabId, step);
    if (to !== null && this.activeTabId !== null) this.move(this.activeTabId, to);
  }

  /**
   * A navegação da aba virou download (FEAT-016). O arquivo vai para a lista de downloads e a
   * aba volta para onde estava: a página anterior ou a nova guia, sem página de erro.
   */
  downloadStarted(contentsId: number): void {
    const tab = tabOfContents(this.tabs, contentsId);
    if (tab && backFromDownload(tab)) this.host.refresh();
  }

  close(id: number): void {
    const index = this.tabs.findIndex((tab) => tab.id === id);
    const tab = this.tabs[index];
    if (!tab) return;
    const wasActive = this.activeTabId === id;
    const leavesSplit = this.front.split.has(id) && this.front.split.end();
    this.closedTabs.remember(tab, index);
    this.tabs.splice(index, 1);
    if (wasActive) {
      this.activeTabId = null;
      this.syncVisibility();
    }
    this.destroyView(tab);
    if (leavesSplit && !wasActive) this.syncVisibility();
    if (wasActive) {
      const neighbor = this.tabs[Math.min(index, this.tabs.length - 1)];
      if (neighbor) this.activate(neighbor.id);
      else this.open();
    }
    this.options.onChange();
  }

  /**
   * O site da aba ativa não tem HTTPS e o usuário confirmou abrir em HTTP (FEAT-011). O host
   * passa a abrir em HTTP sem aviso enquanto o Glove estiver aberto.
   */
  continueInsecure(): void {
    const tab = this.active();
    if (tab) this.loader.continueInsecure(tab);
  }

  /** Ctrl+W; a aba fixada não fecha por engano, só pelo menu dela (FEAT-090). */
  closeActive(): void {
    if (this.activeTabId !== null && !this.active()?.pinned) this.close(this.activeTabId);
  }

  async navigate(address: string): Promise<void> {
    const tab = this.active();
    if (!tab) return;
    await this.loader.load(tab, this.loader.resolve(address));
  }

  /** Pula `offset` páginas no histórico da aba ativa: `-1` volta, `1` avança (FEAT-158). */
  goBy(offset: number): void {
    if (goInHistory(this.active(), offset)) this.options.onChange();
  }

  /** As páginas de voltar e avançar da aba ativa, para a lista dos botões (FEAT-158). */
  activeHistory(): ReturnType<TabView['historyList']> | null {
    return this.active()?.view?.historyList() ?? null;
  }

  /**
   * Corta ou devolve a rede da aba ativa (FEAT-054): a página continua aberta, mas nenhum pedido
   * novo sai dela. Navegar pelo Glove devolve a rede.
   */
  toggleNetworkCut(): void {
    const tab = this.active();
    if (tab && setNetworkCut(tab, !tab.networkCut)) this.options.onChange();
  }

  /** Silencia ou devolve o som da aba; sem `id`, da aba ativa (FEAT-077). */
  toggleMute(id?: number): void {
    if (toggleMuted(id === undefined ? this.active() : this.find(id))) this.options.onChange();
  }

  /** Foto e texto da aba ativa suspensa, para a UI desenhar (FEAT-052). */
  activeFossil(): TabFossil | null {
    const tab = this.active();
    return tab?.suspended ? tab.fossil : null;
  }

  /** Recarrega a aba ativa, ou a `id` (menu da aba, FEAT-090); `ignoringCache` é o Ctrl+Shift+R. */
  reload(ignoringCache = false, id = this.activeTabId): void {
    const tab = id === null ? undefined : this.find(id);
    if (tab) reloadTab(tab, (suspended) => void this.loader.wake(suspended), ignoringCache);
  }

  /** A página da aba ativa ainda carrega: só então o Esc é do navegador (FEAT-087). */
  get activeIsLoading(): boolean {
    return this.active()?.isLoading ?? false;
  }

  stop(): void {
    this.active()?.view?.stop();
  }

  /**
   * Ctrl+= / Ctrl+- / Ctrl+0 na aba ativa (FEAT-022). O novo valor vale para todas as abas
   * desta janela no mesmo site e fica lembrado para ele.
   */
  zoomActive(direction: 1 | -1 | 0): void {
    const tab = this.active();
    if (tab && zoomSite(this.tabs, tab, direction, this.options.siteZoom)) this.options.onChange();
  }

  /** Alguma aba desta janela mostra o conteúdo web. */
  ownsContents(contentsId: number): boolean {
    return tabOfContents(this.tabs, contentsId) !== undefined;
  }

  /**
   * O Glove pegou a página fazendo algo e barrou: mandar o que foi digitado a outro site
   * (FEAT-055) ou medir o aparelho (FEAT-057); o site entra no aviso da aba. Ou a página
   * anunciou a versão `.onion` (FEAT-116), que a barra oferece.
   */
  recordFinding(contentsId: number, finding: PageFinding, value: string): void {
    if (recordFinding(tabOfContents(this.tabs, contentsId), finding, value))
      this.options.onChange();
  }

  /**
   * Conta um bloqueio na aba dona do conteúdo. Devolve `false` se nenhuma aba é dona
   * (ex.: service worker); o bloqueio ainda conta no total da sessão.
   */
  recordBlocked(contentsId: number, category: BlockCategory, site: string | null = null): boolean {
    return recordBlocked(tabOfContents(this.tabs, contentsId), category, site);
  }

  /**
   * Um painel da barra (`beside`) só encolhe a página, que segue rodando (FEAT-075). O que cobre
   * (`cover`) tira a página da janela e devolve uma foto dela para a UI desenhar por baixo.
   */
  async setOverlay({ cover, beside }: PageOverlay): Promise<string | null> {
    this.options.surface.setSidePanel(beside);
    const view = this.front.mainView;
    const capture = cover && view ? this.options.surface.capture(view) : null;
    const snapshot = capture && (await snapshotForCover(capture, this.options.logger));
    this.overlayOpen = cover;
    this.syncVisibility();
    return snapshot;
  }

  /**
   * Suspende as abas em segundo plano há mais de `suspendAfterMs` (FEAT-007). A aba some da
   * memória e volta, recarregando, quando o usuário a ativa.
   */
  async suspendInactive(suspendAfterMs: number | null): Promise<void> {
    const ids = selectTabsToSuspend(this.suspensionCandidates(), this.now(), suspendAfterMs);
    const tabs = ids.map((id) => this.find(id)).filter((tab) => tab !== undefined);
    await Promise.all(tabs.map((tab) => this.loader.suspend(tab)));
  }

  /** A aba de fundo que sairia primeiro sob pressão de memória (FEAT-045). */
  pressureCandidate(): { id: number; inactiveSince: number } | null {
    return oldestBackgroundTab(this.suspensionCandidates());
  }

  /** Quando alguma aba desta janela pode vencer o prazo; `null` se nenhuma pode (FEAT-041). */
  nextSuspensionAt(suspendAfterMs: number | null): number | null {
    return nextSuspensionAt(this.suspensionCandidates(), this.now(), suspendAfterMs);
  }

  private suspensionCandidates(): SuspensionCandidate[] {
    return suspensionCandidatesOf(
      this.tabs,
      (id) => this.isFront(id),
      this.options.usesCameraOrMicrophone,
    );
  }

  /** Encerra todas as abas; usado quando a janela é fechada. */
  destroyAll(): void {
    for (const tab of this.tabs) this.destroyView(tab);
    this.tabs.length = 0;
    this.activeTabId = null;
    this.front.reset();
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private eventsFor(id: number): TabViewEvents {
    return tabViewEvents(id, {
      host: this.host,
      loader: this.loader,
      acceptPopup: (url, inBackground) => this.acceptPopup(url, inBackground),
      close: (tabId) => {
        this.close(tabId);
      },
      nextPromptId: () => this.nextPromptId++,
      focused: (tabId) => {
        this.splitView.pageFocused(tabId);
      },
    });
  }

  private acceptPopup(url: string, inBackground: boolean): PopupAcceptor | null {
    if (this.tabs.length >= this.options.maxTabs) {
      // Um site não deve conseguir derrubar o principal abrindo janelas demais.
      this.options.logger.warn('Glove: pedido de nova aba recusado: limite de abas atingido.');
      return null;
    }
    // Ctrl+clique e clique do meio (FEAT-102): recusa o pop-up, que já nasceria carregando.
    if (inBackground && !this.loader.loadsBackgroundTabsAtOnce()) {
      this.openInBackground(url);
      return null;
    }
    return (popup) => this.openPopup(url, popup, inBackground);
  }

  /** Abre a aba do pop-up já com a view que o Chromium criou, ligada à página de origem. */
  private openPopup(url: string, popup: PopupContents, inBackground: boolean): TabView {
    const tab = inBackground ? this.addBackgroundTab() : this.addTab();
    const view = this.options.surface.createView(this.eventsFor(tab.id), popup);
    showPopup(tab, view, url);
    this.syncVisibility();
    this.options.onChange();
    return view;
  }

  /**
   * Cria uma aba logo depois da ativa, sem ativá-la (FEAT-085), como os outros navegadores fazem
   * com o link aberto em segundo plano. Quem chama avisa a UI.
   */
  private addBackgroundTab(): TabRecord {
    const tab = newTabRecord(this.nextTabId++, this.now());
    const activeIndex = this.tabs.findIndex(({ id }) => id === this.activeTabId);
    this.tabs.splice(Math.max(activeIndex + 1, pinnedCount(this.tabs)), 0, tab);
    return tab;
  }

  /** Cria uma aba de nova guia e a ativa; quem chama avisa a UI. */
  private addTab(quarantined = false): TabRecord {
    const tab = { ...newTabRecord(this.nextTabId++, this.now()), quarantined };
    this.tabs.push(tab);
    this.activate(tab.id);
    return tab;
  }

  /** A página guardada numa aba nova, ativa, na posição `index`; com histórico, acorda nele. */
  private openCopy(page: PageCopy, index: number): void {
    const tab = this.addTab();
    this.move(tab.id, index);
    // Com histórico, o mesmo caminho da aba suspensa (FEAT-007): a view nova o recebe.
    showSavedPage(tab, page, page.history);
    if (page.history) void this.loader.wake(tab);
    else void this.loader.load(tab, page.url);
    this.options.onChange();
  }

  /** Coloca na janela as views que devem aparecer agora: a ativa e, dividida, a outra metade. */
  private syncVisibility(): void {
    this.front.sync(this.active(), this.overlayOpen);
  }

  private destroyView(tab: TabRecord): void {
    if (tab.view) this.front.hide(tab.view);
    if (tab.view && !tab.view.isDestroyed()) tab.view.destroy();
    tab.view = null;
  }

  private isFront(id: number): boolean {
    return this.front.isFront(id, this.activeTabId);
  }

  private active(): TabRecord | undefined {
    return this.activeTabId === null ? undefined : this.find(this.activeTabId);
  }

  private find(id: number): TabRecord | undefined {
    return this.tabs.find((tab) => tab.id === id);
  }
}
