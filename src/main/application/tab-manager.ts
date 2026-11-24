import type { BlockCategory, BlockCount } from '../../contracts/block-count';
import type { FindResult, TabLoadError, TabState } from '../../contracts/browser-state';
import type { ExternalProtocolPrompt } from '../../contracts/external-protocols';
import type { MediaCaptureKind } from '../../contracts/permissions';
import type { TaskState } from '../../contracts/tasks';
import {
  countAfterNavigation,
  EMPTY_BLOCK_COUNT,
  recordBlock,
} from '../domain/blocker/block-counter';
import { siteOf } from '../domain/blocker/site';
import { externalSchemeOf } from '../domain/external-protocols';
import { planFind } from '../domain/find/find-in-page';
import { GloveFailure } from '../domain/glove-failure';
import { historyTitle, historyUrl } from '../domain/history';
import { DEFAULT_ZOOM, stepZoom, type SiteZoomStore } from '../domain/zoom/site-zoom';
import { HttpExceptions, httpsUpgradeOf } from '../domain/https-first';
import { savedWindowOf, type SavedWindow } from '../domain/session/saved-session';
import { withoutTrackingParams } from '../domain/tracking-params';
import { classifyLoadError, netErrorCode } from '../domain/load-errors';
import { isSafeWebUrl, resolveNavigation } from '../domain/navigation';
import { rememberBlockedPopup } from '../domain/popups/popup-policy';
import {
  nextSuspensionAt,
  selectTabsToSuspend,
  type SuspensionCandidate,
} from '../domain/resources/tab-suspension';
import type { TaskTab } from '../domain/resources/task-list';
import type {
  HistoryRepository,
  Logger,
  PopupAcceptor,
  PopupContents,
  TabHistory,
  TabSurface,
  TabView,
  TabViewEvents,
} from './ports';

/** Abas fechadas que Ctrl+Shift+T ainda reabre, por janela (RF-NAV-06). */
export const MAX_CLOSED_TABS = 25;

/** O que fica de uma aba fechada para reabri-la, só na memória da janela. */
type ClosedTab = {
  index: number;
  title: string;
  url: string;
  history: TabHistory | null;
};

const NO_MEDIA_CAPTURE: readonly MediaCaptureKind[] = [];

type TabRecord = {
  readonly id: number;
  /**
   * Criada só na primeira navegação: uma nova guia é desenhada pela UI e não precisa de
   * processo de página. Isso economiza memória e evita WebContents vazios.
   */
  view: TabView | null;
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  error: TabLoadError | null;
  blocked: BlockCount;
  /** Histórico da aba suspensa; com ele, `view` é `null` e o processo da página foi liberado. */
  suspended: TabHistory | null;
  /** Quando a aba deixou de ser a ativa (ms desde 1970). */
  inactiveSince: number;
  /** A página recusou sair na última tentativa de suspensão; só tenta de novo noutra página. */
  refusedSuspension: boolean;
  /** Endereço HTTP trocado por HTTPS na última navegação; `null` se não houve troca (FEAT-011). */
  upgradedFrom: string | null;
  /** Pedido para abrir outro aplicativo esperando o usuário (FEAT-012). */
  externalPrompt: ExternalProtocolPrompt | null;
  /** Texto buscado agora na página e o último resultado (FEAT-010). */
  findText: string | null;
  find: FindResult | null;
  /** Pop-ups que a página tentou abrir sem gesto do usuário (FEAT-009). */
  blockedPopups: readonly string[];
  /** Título e endereço antes da última navegação pedida, para voltar se ela virar download. */
  beforeLoad: { title: string; url: string } | null;
  /** A navegação atual virou download (FEAT-016): a falha que vem dela não é erro. */
  downloading: boolean;
  /** Zoom aplicado à página da aba; 1 é 100% (FEAT-022). */
  zoom: number;
};

export type TabManagerOptions = {
  surface: TabSurface;
  logger: Logger;
  maxTabs: number;
  /** Aguardado antes de cada navegação; usado para não abrir páginas antes do bloqueador. */
  beforeNavigate: () => Promise<void>;
  onChange: () => void;
  now?: () => number;
  /** Endereço de busca do buscador escolhido, terminando no parâmetro da consulta (FEAT-008). */
  searchUrl?: () => string;
  /**
   * Hosts em que o usuário aceitou HTTP (FEAT-011). Compartilhado pelas janelas do mesmo tipo
   * (normal ou privada); sem ele, a lista é só desta janela.
   */
  httpExceptions?: Pick<HttpExceptions, 'allow' | 'isAllowed'>;
  /** Entrega a outro aplicativo um endereço confirmado pelo usuário (FEAT-012). */
  openExternal?: (url: string) => void;
  /**
   * Tirar os parâmetros de rastreio deste endereço (FEAT-018)? Falso quando a proteção está
   * desligada, no geral ou no site. Sem a opção, sempre tira.
   */
  removesTrackingParams?: (url: string) => boolean;
  /** Câmera ou microfone liberados para a página da aba: nunca suspender (RF-RES-02). */
  usesCameraOrMicrophone?: (contentsId: number, url: string) => boolean;
  /** Câmera e microfone que a página da aba começou a usar (RF-PRM-04). */
  mediaCaptureOf?: (contentsId: number) => readonly MediaCaptureKind[];
  /** Onde as visitas são registradas (FEAT-019). As janelas privadas não recebem: nada é gravado. */
  history?: Pick<HistoryRepository, 'recordVisit' | 'updateTitle'>;
  /** A URL está nos favoritos; consulta em memória, feita a cada publicação (FEAT-020). */
  isBookmarked?: (url: string) => boolean;
  /**
   * Zoom lembrado por site (FEAT-022). A janela normal guarda nas preferências; a privada,
   * só na memória dela. Sem isto, o zoom vale só até a aba trocar de site.
   */
  siteZoom?: SiteZoomStore;
};

/**
 * Ciclo de vida das abas: abrir, ativar, fechar, navegar e publicar o estado.
 *
 * Também decide quando a view da aba ativa fica na janela. O Electron desenha views nativas
 * sempre por cima da UI React, então a view sai da janela sempre que a UI precisa da área da
 * página: nova guia, página de erro ou um painel aberto (BUG-001).
 */
export class TabManager {
  private readonly tabs: TabRecord[] = [];
  private activeTabId: number | null = null;
  private nextTabId = 1;
  private overlayOpen = false;
  private nextPromptId = 1;
  private shownView: TabView | null = null;
  private readonly httpExceptions: Pick<HttpExceptions, 'allow' | 'isAllowed'>;
  private readonly closedTabs: ClosedTab[] = [];

  constructor(private readonly options: TabManagerOptions) {
    this.httpExceptions = options.httpExceptions ?? new HttpExceptions();
  }

  get activeId(): number | null {
    return this.activeTabId;
  }

  snapshot(): TabState[] {
    return this.tabs.map((tab) => ({
      id: tab.id,
      title: tab.title,
      url: tab.url,
      isNewTab: tab.isNewTab,
      isLoading: tab.isLoading,
      canGoBack: !tab.isNewTab && (tab.view?.canGoBack() ?? false),
      canGoForward: !tab.isNewTab && (tab.view?.canGoForward() ?? false),
      error: tab.error,
      blocked: tab.blocked,
      site: this.siteOf(tab),
      isSuspended: tab.suspended !== null,
      find: tab.find,
      blockedPopups: tab.blockedPopups,
      mediaCapture: this.mediaCaptureOf(tab),
      isBookmarked: !tab.isNewTab && !tab.error && (this.options.isBookmarked?.(tab.url) ?? false),
      zoom: tab.zoom,
    }));
  }

  private mediaCaptureOf(tab: TabRecord): readonly MediaCaptureKind[] {
    const view = tab.view && !tab.view.isDestroyed() ? tab.view : null;
    if (!view || tab.isNewTab) return NO_MEDIA_CAPTURE;
    return this.options.mediaCaptureOf?.(view.contentsId) ?? NO_MEDIA_CAPTURE;
  }

  /** As abas para o gerenciador de tarefas (FEAT-031). */
  taskTabs(): TaskTab[] {
    return this.tabs.map((tab) => {
      const view = tab.view && !tab.view.isDestroyed() ? tab.view : null;
      let state: TaskState = 'running';
      if (tab.suspended) state = 'suspended';
      else if (tab.isNewTab || !view) state = 'new';
      return {
        id: tab.id,
        title: tab.title,
        url: tab.isNewTab ? '' : tab.url,
        isActive: tab.id === this.activeTabId,
        state,
        contentsId: state === 'running' && view ? view.contentsId : null,
      };
    });
  }

  /**
   * Suspende uma aba a pedido do usuário, pelo gerenciador de tarefas. A aba ativa não: ela
   * acordaria na mesma hora. Devolve se a aba foi suspensa; a página pode recusar sair.
   */
  async suspendTab(id: number): Promise<boolean> {
    const tab = this.find(id);
    if (!tab || id === this.activeTabId || !tab.view || tab.isNewTab) return false;
    await this.suspend(id);
    return tab.suspended !== null;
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
    return tab ? this.siteOf(tab) : null;
  }

  /** Id do conteúdo web da aba ativa; `null` se ela ainda não carregou página. */
  activeContentsId(): number | null {
    return this.active()?.view?.contentsId ?? null;
  }

  /** Abre uma aba e a ativa. Com endereço, ele é validado antes de a aba existir. */
  open(address?: string): void {
    const destination = address === undefined ? undefined : this.resolve(address);
    this.ensureRoomForTab();
    const tab = this.addTab();
    if (destination !== undefined) void this.load(tab, destination);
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
    this.ensureRoomForTab();
    tab.blockedPopups = tab.blockedPopups.filter((_, position) => position !== index);
    this.open(url);
  }

  activate(id: number): void {
    const target = this.find(id);
    if (!target || this.activeTabId === id) return;
    const previous = this.active();
    if (previous) {
      previous.inactiveSince = this.now();
      // A busca é da aba que estava na frente; a barra de busca fecha ao trocar de aba.
      this.endFind(previous);
    }
    this.activeTabId = id;
    if (target.suspended) void this.wake(target);
    this.syncVisibility();
    this.options.onChange();
  }

  /** As abas com página web desta janela, para restaurar ao iniciar (FEAT-024). */
  sessionWindow(): SavedWindow | null {
    return savedWindowOf(
      this.tabs.map((tab) => ({
        url: tab.url,
        title: tab.title,
        isNewTab: tab.isNewTab,
        active: tab.id === this.activeTabId,
      })),
    );
  }

  /**
   * Reabre as abas salvas (RF-NAV-05). Só a da frente carrega; as outras ficam como suspensas
   * e carregam quando o usuário as abre, para a partida não gastar memória com todas.
   */
  restore(saved: SavedWindow): void {
    const room = Math.max(this.options.maxTabs - this.tabs.length, 0);
    const created = saved.tabs.slice(0, room).map((page) => {
      const tab = this.addTab();
      tab.isNewTab = false;
      tab.url = page.url;
      tab.title = page.title;
      tab.suspended = this.options.surface.historyOf(page);
      return tab;
    });
    const target = created[saved.active] ?? created.at(-1);
    if (!target) return;
    this.activate(target.id);
    if (target.suspended) void this.wake(target);
    this.options.onChange();
  }

  /**
   * Apagar o histórico também esquece as abas fechadas (FEAT-023): de um site, ou todas com
   * `null`. Elas não têm data, então o período não vale aqui.
   */
  forgetClosedTabs(site: string | null): void {
    const kept = this.closedTabs.filter((closed) => site !== null && siteOf(closed.url) !== site);
    if (kept.length === this.closedTabs.length) return;
    this.closedTabs.splice(0, this.closedTabs.length, ...kept);
    this.options.onChange();
  }

  /** Há aba fechada para Ctrl+Shift+T reabrir. */
  get canReopenClosed(): boolean {
    return this.closedTabs.length > 0;
  }

  /**
   * Ctrl+Shift+T: reabre a última aba fechada nesta janela, no lugar em que estava e com o
   * histórico de voltar e avançar (RF-NAV-06). No limite de abas, não faz nada.
   */
  reopenClosed(): void {
    const closed = this.closedTabs.at(-1);
    if (!closed || this.tabs.length >= this.options.maxTabs) return;
    this.closedTabs.pop();
    const tab = this.addTab();
    this.move(tab.id, closed.index);
    tab.isNewTab = false;
    tab.title = closed.title;
    tab.url = closed.url;
    if (closed.history) {
      // O mesmo caminho da aba suspensa (FEAT-007): a view nova recebe o histórico.
      tab.suspended = closed.history;
      void this.wake(tab);
    } else {
      void this.load(tab, closed.url);
    }
    this.options.onChange();
  }

  /** Ctrl+Tab e Ctrl+Shift+Tab: a aba ao lado, dando a volta nas pontas (RF-NAV-02). */
  activateNext(step: 1 | -1): void {
    const index = this.tabs.findIndex((tab) => tab.id === this.activeTabId);
    if (index === -1 || this.tabs.length < 2) return;
    const next = this.tabs[(index + step + this.tabs.length) % this.tabs.length];
    if (next) this.activate(next.id);
  }

  /**
   * Põe a aba na posição `toIndex` (arrastar na barra de abas, RF-NAV-02). Posições fora da
   * lista vão para a ponta mais próxima.
   */
  move(id: number, toIndex: number): void {
    const from = this.tabs.findIndex((tab) => tab.id === id);
    const tab = this.tabs[from];
    if (!tab) return;
    const to = Math.max(0, Math.min(toIndex, this.tabs.length - 1));
    if (to === from) return;
    this.tabs.splice(from, 1);
    this.tabs.splice(to, 0, tab);
    this.options.onChange();
  }

  /** Ctrl+Shift+PageUp/PageDown: move a aba ativa uma posição, sem dar a volta. */
  moveActive(step: 1 | -1): void {
    const index = this.tabs.findIndex((tab) => tab.id === this.activeTabId);
    if (index === -1) return;
    const to = index + step;
    if (to < 0 || to >= this.tabs.length || this.activeTabId === null) return;
    this.move(this.activeTabId, to);
  }

  /**
   * A navegação da aba virou download (FEAT-016). O arquivo vai para a lista de downloads e a
   * aba volta para onde estava: a página anterior ou a nova guia, sem página de erro.
   */
  downloadStarted(contentsId: number): void {
    const tab = this.tabs.find(({ view }) => view?.contentsId === contentsId);
    const view = tab?.view;
    if (!tab || !view || view.isDestroyed()) return;
    tab.downloading = true;
    tab.error = null;
    tab.isLoading = false;
    const current = view.currentUrl();
    if (current === '' || current === 'about:blank') {
      tab.isNewTab = true;
      tab.url = '';
      tab.title = '';
    } else {
      if (tab.beforeLoad?.url === current) tab.title = tab.beforeLoad.title;
      tab.url = current;
    }
    this.syncVisibility();
    this.options.onChange();
  }

  close(id: number): void {
    const index = this.tabs.findIndex((tab) => tab.id === id);
    const tab = this.tabs[index];
    if (!tab) return;
    const wasActive = this.activeTabId === id;
    this.rememberClosed(tab, index);
    this.tabs.splice(index, 1);
    if (wasActive) {
      this.activeTabId = null;
      this.syncVisibility();
    }
    this.destroyView(tab);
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
    const insecureUrl = tab?.error?.insecureUrl;
    if (!tab || insecureUrl === undefined) return;
    this.httpExceptions.allow(new URL(insecureUrl).hostname);
    void this.load(tab, insecureUrl);
  }

  /**
   * Busca na página da aba ativa (FEAT-010). O mesmo texto vai ao próximo (ou anterior)
   * resultado; texto novo recomeça; texto vazio encerra.
   */
  findInPage(text: string, forward: boolean): void {
    const tab = this.active();
    const view = tab?.view;
    if (!tab || !view || tab.isNewTab || tab.error) return;
    const step = planFind(tab.findText, text, forward);
    if (step.kind === 'stop') {
      this.stopFindInPage();
      return;
    }
    if (step.newSession) tab.find = null;
    tab.findText = step.text;
    view.find(step.text, { forward: step.forward, newSession: step.newSession });
    this.options.onChange();
  }

  /** Encerra a busca na aba ativa. */
  stopFindInPage(): void {
    const tab = this.active();
    if (tab?.findText == null) return;
    this.endFind(tab);
    this.options.onChange();
  }

  /** Pedido da aba ativa para abrir outro aplicativo, se houver (FEAT-012). */
  activeExternalPrompt(): ExternalProtocolPrompt | null {
    return this.active()?.externalPrompt ?? null;
  }

  /** Resposta ao pedido da aba ativa; outro `promptId` (pedido antigo ou de outra aba) é ignorado. */
  answerExternalProtocol(promptId: number, open: boolean): void {
    const tab = this.active();
    const prompt = tab?.externalPrompt;
    if (!tab || prompt?.id !== promptId) return;
    tab.externalPrompt = null;
    if (open) this.options.openExternal?.(prompt.url);
    this.options.onChange();
  }

  closeActive(): void {
    if (this.activeTabId !== null) this.close(this.activeTabId);
  }

  async navigate(address: string): Promise<void> {
    const tab = this.active();
    if (!tab) return;
    await this.load(tab, this.resolve(address));
  }

  goBack(): void {
    const view = this.active()?.view;
    if (view?.canGoBack()) view.goBack();
  }

  goForward(): void {
    const view = this.active()?.view;
    if (view?.canGoForward()) view.goForward();
  }

  reload(): void {
    const tab = this.active();
    if (tab && !tab.isNewTab) tab.view?.reload();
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
    const site = tab ? this.siteOf(tab) : null;
    if (!tab || site === null) return;
    const factor = direction === 0 ? DEFAULT_ZOOM : stepZoom(tab.zoom, direction);
    this.options.siteZoom?.set(site, factor);
    for (const other of this.tabs) {
      if (this.siteOf(other) === site) this.applyZoom(other, factor);
    }
    this.options.onChange();
  }

  private applyZoom(tab: TabRecord, factor: number): void {
    tab.zoom = factor;
    if (tab.view && !tab.view.isDestroyed()) tab.view.setZoomFactor(factor);
  }

  /** Ao chegar numa página, usa o zoom lembrado para o site dela (ou 100%). */
  private restoreZoom(tab: TabRecord): void {
    const site = this.siteOf(tab);
    if (site === null) return;
    const factor = this.options.siteZoom?.get(site) ?? DEFAULT_ZOOM;
    if (factor !== tab.zoom || factor !== DEFAULT_ZOOM) this.applyZoom(tab, factor);
  }

  /**
   * Conta um bloqueio na aba dona do conteúdo. Devolve `false` se nenhuma aba é dona
   * (ex.: service worker); o bloqueio ainda conta no total da sessão.
   */
  recordBlocked(contentsId: number, category: BlockCategory): boolean {
    const tab = this.tabs.find((candidate) => candidate.view?.contentsId === contentsId);
    if (!tab) return false;
    tab.blocked = recordBlock(tab.blocked, category);
    return true;
  }

  /**
   * Abre ou fecha uma sobreposição da UI (painel, diálogo) sobre a área da página.
   * Ao abrir, devolve uma foto da página para a UI desenhar por baixo do painel.
   */
  async setOverlay(open: boolean): Promise<string | null> {
    const view = this.shownView;
    const snapshot = open && view ? await this.options.surface.capture(view) : null;
    this.overlayOpen = open;
    this.syncVisibility();
    return snapshot;
  }

  /**
   * Suspende as abas em segundo plano há mais de `suspendAfterMs` (FEAT-007). A aba some da
   * memória e volta, recarregando, quando o usuário a ativa.
   */
  async suspendInactive(suspendAfterMs: number | null): Promise<void> {
    const ids = selectTabsToSuspend(this.suspensionCandidates(), this.now(), suspendAfterMs);
    await Promise.all(ids.map((id) => this.suspend(id)));
  }

  /** Quando alguma aba desta janela pode vencer o prazo; `null` se nenhuma pode (FEAT-041). */
  nextSuspensionAt(suspendAfterMs: number | null): number | null {
    return nextSuspensionAt(this.suspensionCandidates(), this.now(), suspendAfterMs);
  }

  private suspensionCandidates(): SuspensionCandidate[] {
    return this.tabs.map((tab) => {
      const view = tab.view && !tab.view.isDestroyed() ? tab.view : null;
      return {
        id: tab.id,
        isActive: tab.id === this.activeTabId,
        hasPage: view !== null && !tab.isNewTab && !tab.error && !tab.refusedSuspension,
        isLoading: tab.isLoading,
        inactiveSince: tab.inactiveSince,
        isAudible: view?.isAudible() ?? false,
        usesCameraOrMicrophone:
          view !== null &&
          (this.options.usesCameraOrMicrophone?.(view.contentsId, tab.url) ?? false),
      };
    });
  }

  /** Encerra todas as abas; usado quando a janela é fechada. */
  destroyAll(): void {
    for (const tab of this.tabs) this.destroyView(tab);
    this.tabs.length = 0;
    this.activeTabId = null;
    this.shownView = null;
  }

  private async load(tab: TabRecord, address: string): Promise<void> {
    // Sem parâmetros de rastreio (RF-PRV-09), antes de qualquer outra coisa.
    const requested = this.withoutTracking(address);
    // HTTPS por padrão (RF-PRV-06): o HTTP pedido só vale depois que o HTTPS falhar e o
    // usuário confirmar.
    const upgraded = this.httpsUpgradeOf(requested);
    tab.upgradedFrom = upgraded === null ? null : requested;
    const destination = upgraded ?? requested;
    const view = (tab.view ??= this.options.surface.createView(this.eventsFor(tab.id)));
    tab.suspended = null;
    tab.beforeLoad = tab.isNewTab ? null : { title: tab.title, url: tab.url };
    tab.downloading = false;
    tab.url = destination;
    tab.title = new URL(destination).hostname;
    tab.error = null;
    tab.blocked = EMPTY_BLOCK_COUNT;
    this.endFind(tab);
    tab.blockedPopups = [];
    tab.isNewTab = false;
    tab.isLoading = true;
    this.syncVisibility();
    this.options.onChange();

    await this.options.beforeNavigate();
    if (view.isDestroyed()) return;
    try {
      await view.load(destination);
    } catch (error) {
      // `downloadStarted` pode ter marcado a aba enquanto o carregamento esperava.
      if (view.isDestroyed() || isDownloading(tab)) return;
      tab.error ??= this.loadError(
        tab,
        destination,
        error instanceof Error ? error.message : 'Falha na navegação.',
      );
      tab.isLoading = false;
      this.syncVisibility();
      this.options.onChange();
    }
  }

  private withoutTracking(url: string): string {
    if (this.options.removesTrackingParams?.(url) === false) return url;
    return withoutTrackingParams(url) ?? url;
  }

  private httpsUpgradeOf(url: string): string | null {
    return httpsUpgradeOf(url, (host) => this.httpExceptions.isAllowed(host));
  }

  /** Erro da aba; se falhou o HTTPS tentado no lugar do HTTP pedido, oferece o HTTP. */
  private loadError(tab: TabRecord, url: string, message: string): TabLoadError {
    const insecureUrl = tab.upgradedFrom;
    const kind = classifyLoadError(message);
    const description = netErrorCode(message) ?? message;
    if (insecureUrl !== null && url === httpsUpgradeOf(insecureUrl, () => false)) {
      return { url, description, kind, insecureUrl };
    }
    return { url, description, kind };
  }

  private async suspend(id: number): Promise<void> {
    const tab = this.find(id);
    const view = tab?.view;
    if (!tab || !view) return;
    const history = await view.discard();
    if (this.find(id) !== tab || tab.view !== view) return;
    if (!history) {
      tab.refusedSuspension = true;
      return;
    }
    tab.view = null;
    tab.suspended = history;
    tab.isLoading = false;
    tab.blocked = EMPTY_BLOCK_COUNT;
    // O usuário pode ter voltado para a aba enquanto ela saía.
    if (tab.id === this.activeTabId) void this.wake(tab);
    this.syncVisibility();
    this.options.onChange();
  }

  /** Recria a aba suspensa e recarrega a página em que ela estava. */
  private async wake(tab: TabRecord): Promise<void> {
    const history = tab.suspended;
    if (!history) return;
    const view = this.options.surface.createView(this.eventsFor(tab.id));
    tab.view = view;
    tab.suspended = null;
    tab.refusedSuspension = false;
    tab.isLoading = true;
    this.syncVisibility();
    this.options.onChange();
    try {
      await view.restore(history);
    } catch (error) {
      if (view.isDestroyed()) return;
      const message = error instanceof Error ? error.message : 'Falha ao reabrir a aba.';
      tab.error ??= {
        url: tab.url,
        description: netErrorCode(message) ?? message,
        kind: classifyLoadError(message),
      };
      tab.isLoading = false;
      this.syncVisibility();
      this.options.onChange();
    }
  }

  private resolve(address: string): string {
    const searchUrl = this.options.searchUrl?.();
    return searchUrl === undefined
      ? resolveNavigation(address)
      : resolveNavigation(address, searchUrl);
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private eventsFor(id: number): TabViewEvents {
    const withTab = (update: (tab: TabRecord) => void) => () => {
      const tab = this.find(id);
      if (!tab) return;
      update(tab);
      this.syncVisibility();
      this.options.onChange();
    };
    return {
      onTitleChanged: (title) => {
        withTab((tab) => {
          tab.title = title.trim();
          this.recordTitle(tab);
        })();
      },
      onLoadingStarted: withTab((tab) => {
        tab.isLoading = true;
        tab.error = null;
      }),
      onLoadingStopped: withTab((tab) => {
        tab.isLoading = false;
        this.syncUrl(tab);
      }),
      onNavigated: withTab((tab) => {
        this.syncUrl(tab);
        this.recordVisit(tab);
        this.restoreZoom(tab);
      }),
      onDocumentNavigationStarted: (navigation) => {
        withTab((tab) => {
          tab.blocked = countAfterNavigation(tab.blocked, navigation);
          if (!navigation.isSameDocument) {
            tab.refusedSuspension = false;
            tab.externalPrompt = null;
            // O Chromium encerra a busca quando a página troca.
            tab.findText = null;
            tab.find = null;
            tab.blockedPopups = [];
          }
        })();
      },
      onLoadFailed: (url, description) => {
        withTab((tab) => {
          if (tab.downloading) return;
          tab.error = this.loadError(tab, url, description);
          tab.isLoading = false;
        })();
      },
      onNavigationRequested: (url) => {
        const tab = this.find(id);
        if (!tab) return false;
        const changes = this.withoutTracking(url) !== url || this.httpsUpgradeOf(url) !== null;
        if (!changes) return false;
        void this.load(tab, url);
        return true;
      },
      onExternalProtocol: (url) => {
        const scheme = externalSchemeOf(url);
        if (scheme === null) return;
        withTab((tab) => {
          // O pedido mais novo substitui o anterior: só um diálogo por aba.
          const site = tab.isNewTab ? null : siteOf(tab.url);
          tab.externalPrompt = { id: this.nextPromptId++, site, scheme, url };
        })();
      },
      onFindResult: (result) => {
        withTab((tab) => {
          if (tab.findText !== null) tab.find = result;
        })();
      },
      onPopupRequested: (url) => this.acceptPopup(url),
      onPopupBlocked: (url) => {
        withTab((tab) => (tab.blockedPopups = rememberBlockedPopup(tab.blockedPopups, url)))();
      },
      onClosedByPage: () => {
        this.close(id);
      },
    };
  }

  private acceptPopup(url: string): PopupAcceptor | null {
    if (this.tabs.length >= this.options.maxTabs) {
      // Um site não deve conseguir derrubar o principal abrindo janelas demais.
      this.options.logger.warn('Glove: pedido de nova aba recusado: limite de abas atingido.');
      return null;
    }
    return (popup) => this.openPopup(url, popup);
  }

  /** Abre a aba do pop-up já com a view que o Chromium criou, ligada à página de origem. */
  private openPopup(url: string, popup: PopupContents): TabView {
    const tab = this.addTab();
    const view = this.options.surface.createView(this.eventsFor(tab.id), popup);
    tab.view = view;
    tab.url = url;
    tab.title = new URL(url).hostname;
    tab.isNewTab = false;
    tab.isLoading = true;
    this.syncVisibility();
    this.options.onChange();
    return view;
  }

  private ensureRoomForTab(): void {
    if (this.tabs.length >= this.options.maxTabs) {
      throw new GloveFailure(
        'TAB_LIMIT_REACHED',
        `Limite de ${this.options.maxTabs} abas atingido.`,
      );
    }
  }

  /** Cria uma aba de nova guia e a ativa; quem chama avisa a UI. */
  private addTab(): TabRecord {
    const id = this.nextTabId++;
    const tab: TabRecord = {
      id,
      view: null,
      title: '',
      url: '',
      isNewTab: true,
      isLoading: false,
      error: null,
      blocked: EMPTY_BLOCK_COUNT,
      suspended: null,
      inactiveSince: this.now(),
      refusedSuspension: false,
      blockedPopups: [],
      findText: null,
      find: null,
      upgradedFrom: null,
      externalPrompt: null,
      beforeLoad: null,
      downloading: false,
      zoom: DEFAULT_ZOOM,
    };
    this.tabs.push(tab);
    this.activate(id);
    return tab;
  }

  private endFind(tab: TabRecord): void {
    if (tab.findText !== null && tab.view && !tab.view.isDestroyed()) tab.view.stopFind();
    tab.findText = null;
    tab.find = null;
  }

  /** URL da página que a aba mostra agora, como entra no histórico; `null` se não deve entrar. */
  private historyUrlOf(tab: TabRecord): string | null {
    if (!this.options.history || !tab.view || tab.view.isDestroyed() || tab.error) return null;
    return historyUrl(tab.view.currentUrl());
  }

  private recordVisit(tab: TabRecord): void {
    const url = this.historyUrlOf(tab);
    // O título chega depois, em `page-title-updated`; o desta hora ainda é o da página anterior.
    if (url !== null) this.options.history?.recordVisit(url, this.now());
  }

  private recordTitle(tab: TabRecord): void {
    const url = this.historyUrlOf(tab);
    if (url !== null && tab.title) this.options.history?.updateTitle(url, historyTitle(tab.title));
  }

  private syncUrl(tab: TabRecord): void {
    if (!tab.view || tab.view.isDestroyed()) return;
    const url = tab.view.currentUrl();
    if (isSafeWebUrl(url)) {
      tab.url = url;
      tab.isNewTab = false;
    }
  }

  /** Coloca na janela apenas a view que deve aparecer agora (no máximo uma). */
  private syncVisibility(): void {
    const tab = this.active();
    const desired = tab?.view && !tab.isNewTab && !tab.error && !this.overlayOpen ? tab.view : null;
    if (desired === this.shownView) return;
    // Mesmo com a página já fechada (pop-up que se fechou), a view precisa sair da janela.
    if (this.shownView) this.options.surface.hide(this.shownView);
    if (desired) this.options.surface.show(desired);
    this.shownView = desired;
  }

  private rememberClosed(tab: TabRecord, index: number): void {
    if (tab.isNewTab || tab.url === '') return;
    const view = tab.view && !tab.view.isDestroyed() ? tab.view : null;
    this.closedTabs.push({
      index,
      title: tab.title,
      url: tab.url,
      history: tab.suspended ?? view?.historySnapshot() ?? null,
    });
    if (this.closedTabs.length > MAX_CLOSED_TABS) this.closedTabs.shift();
  }

  private destroyView(tab: TabRecord): void {
    if (tab.view && tab.view === this.shownView) {
      this.options.surface.hide(tab.view);
      this.shownView = null;
    }
    if (tab.view && !tab.view.isDestroyed()) tab.view.destroy();
    tab.view = null;
  }

  private active(): TabRecord | undefined {
    return this.activeTabId === null ? undefined : this.find(this.activeTabId);
  }

  private find(id: number): TabRecord | undefined {
    return this.tabs.find((tab) => tab.id === id);
  }

  private siteOf(tab: TabRecord): string | null {
    return tab.isNewTab || tab.error ? null : siteOf(tab.url);
  }
}

/** Lido por função: o TypeScript não sabe que `downloading` muda durante um `await`. */
function isDownloading(tab: TabRecord): boolean {
  return tab.downloading;
}
