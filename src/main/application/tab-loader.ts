import type { TabLoadError } from '../../contracts/browser-state';
import type { TabFossil } from '../../contracts/fossil';
import { EMPTY_BLOCK_COUNT } from '../domain/blocker/block-counter';
import { HttpExceptions, httpsUpgradeOf } from '../domain/https-first';
import { classifyLoadError, netErrorCode } from '../domain/load-errors';
import { resolveNavigation } from '../domain/navigation';
import { shortcutSearch } from '../domain/search-shortcuts';
import { withoutTracking } from '../domain/tracking-redirects';
import type { TabViewEvents } from './ports';
import type { TabHost } from './tab-host';
import { applyMuted, endFind, restoreNetwork } from './tab-page';
import { isDownloading, showWaiting, type TabRecord } from './tab-record';

/**
 * Carregar, suspender e acordar abas. Aqui moram as regras que mudam o endereço antes de ele
 * sair: parâmetros de rastreio (RF-PRV-09) e HTTPS por padrão (RF-PRV-06).
 */
export class TabLoader {
  readonly httpExceptions: Pick<HttpExceptions, 'allow' | 'isAllowed'>;

  constructor(
    private readonly host: TabHost,
    private readonly eventsFor: (id: number) => TabViewEvents,
  ) {
    this.httpExceptions = host.options.httpExceptions ?? new HttpExceptions();
  }

  /**
   * Endereço digitado para endereço navegável: atalho de busca (`w gato`, FEAT-117) ou o
   * buscador escolhido (FEAT-008).
   */
  resolve(address: string): string {
    const shortcut = shortcutSearch(address, this.host.options.searchShortcuts?.());
    if (shortcut) return shortcut.url;
    const searchUrl = this.host.options.searchUrl?.();
    return searchUrl === undefined
      ? resolveNavigation(address)
      : resolveNavigation(address, searchUrl);
  }

  async load(tab: TabRecord, address: string): Promise<void> {
    // Sem parâmetros de rastreio (RF-PRV-09), antes de qualquer outra coisa.
    const requested = this.withoutTracking(address);
    // HTTPS por padrão (RF-PRV-06): o HTTP pedido só vale depois que o HTTPS falhar e o
    // usuário confirmar.
    const upgraded = this.httpsUpgradeOf(requested);
    tab.upgradedFrom = upgraded === null ? null : requested;
    const destination = upgraded ?? requested;
    // Navegar pelo Glove devolve a rede cortada (FEAT-054); a página sozinha não navega.
    restoreNetwork(tab);
    const view = (tab.view ??= this.host.options.surface.createView(this.eventsFor(tab.id)));
    applyMuted(tab, view);
    startLoading(tab, destination);
    this.host.refresh();

    await this.host.options.beforeNavigate();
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
      this.host.refresh();
    }
  }

  /** A aba de fundo carrega na hora, em vez de esperar o usuário ir para ela (FEAT-102)? */
  loadsBackgroundTabsAtOnce(): boolean {
    return this.host.options.loadsBackgroundTabsAtOnce?.() ?? false;
  }

  /** Carrega a aba de fundo na hora ou deixa esperando o usuário ir para ela (FEAT-102). */
  openInBackground(tab: TabRecord, url: string, title?: string): void {
    if (this.loadsBackgroundTabsAtOnce()) void this.load(tab, url);
    else showWaiting(tab, url, title);
  }

  /** A aba que esperava (FEAT-102) carrega agora, pelas mesmas regras de toda navegação. */
  loadWaiting(tab: TabRecord): void {
    const url = tab.waitingUrl;
    if (url === null) return;
    tab.waitingUrl = null;
    void this.load(tab, url);
  }

  /** O link da página precisa de outro endereço: sem rastreio ou em HTTPS. */
  changesOnNavigation(url: string): boolean {
    return this.withoutTracking(url) !== url || this.httpsUpgradeOf(url) !== null;
  }

  /** Erro da aba; se falhou o HTTPS tentado no lugar do HTTP pedido, oferece o HTTP. */
  loadError(tab: TabRecord, url: string, message: string): TabLoadError {
    const insecureUrl = tab.upgradedFrom;
    const blocked = classifyLoadError(message);
    const dangerous = blocked === 'blocked' && this.host.options.dangerousSites?.isDangerous(url);
    const kind = dangerous === true ? 'dangerous' : blocked;
    const description = netErrorCode(message) ?? message;
    if (insecureUrl !== null && url === httpsUpgradeOf(insecureUrl, () => false)) {
      return { url, description, kind, insecureUrl };
    }
    return { url, description, kind };
  }

  /**
   * Tira a aba da memória e guarda o histórico dela (FEAT-007). A página pode recusar. Com
   * `article`, a cópia é o artigo do modo leitura (FEAT-086) em vez do texto da página.
   */
  async suspend(tab: TabRecord, article?: TabFossil): Promise<void> {
    const view = tab.view;
    if (!view) return;
    // Antes de fechar: depois, não há página para ler (FEAT-052). No cofre, nada fica (FEAT-060).
    const fossil = this.host.options.isVault?.(tab.url) ? null : (article ?? (await view.fossil()));
    if (this.host.find(tab.id) !== tab || tab.view !== view) return;
    const history = await view.discard();
    if (this.host.find(tab.id) !== tab || tab.view !== view) return;
    if (!history) {
      tab.refusedSuspension = true;
      return;
    }
    tab.view = null;
    tab.suspended = history;
    tab.fossil = fossil;
    tab.isLoading = false;
    tab.blocked = EMPTY_BLOCK_COUNT;
    // A página fechou e o corte foi com ela; acordar recarrega com rede (FEAT-054).
    tab.networkCut = false;
    // O usuário pode ter voltado para a aba enquanto ela saía; com a cópia, ela já se lê.
    if (this.host.isActive(tab) && !fossil) void this.wake(tab);
    this.host.refresh();
  }

  /**
   * Modo leitura (FEAT-086): lê o artigo da aba e suspende a página, que sai da memória. A aba
   * mostra o artigo até o usuário pedir a página de volta. `false` sem artigo, no cofre (nada
   * fica guardado, FEAT-060) ou se a página recusou sair.
   */
  async openReader(tab: TabRecord): Promise<boolean> {
    const view = tab.view;
    if (!view || view.isDestroyed() || tab.isNewTab || tab.error) return false;
    if (this.host.options.isVault?.(tab.url)) return false;
    const article = await view.article();
    if (!article || tab.view !== view) return false;
    await this.suspend(tab, article);
    return tab.suspended !== null;
  }

  /** Recria a aba suspensa e recarrega a página em que ela estava. */
  async wake(tab: TabRecord): Promise<void> {
    if (tab.waitingUrl !== null) {
      this.loadWaiting(tab);
      return;
    }
    const history = tab.suspended;
    if (!history) return;
    const view = this.host.options.surface.createView(this.eventsFor(tab.id));
    applyMuted(tab, view);
    tab.view = view;
    tab.suspended = null;
    tab.fossil = null;
    tab.refusedSuspension = false;
    tab.isLoading = true;
    this.host.refresh();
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
      this.host.refresh();
    }
  }

  private withoutTracking(url: string): string {
    if (this.host.options.removesTrackingParams?.(url) === false) return url;
    // Sem o salto de redirecionamento de rastreio (FEAT-092) e sem os parâmetros (RF-PRV-09).
    return withoutTracking(url) ?? url;
  }

  /**
   * O usuário confirmou abrir em HTTP o site sem HTTPS (FEAT-011), ou o site da lista de perigo
   * (FEAT-119); vale até fechar o Glove.
   */
  continueInsecure(tab: TabRecord): void {
    if (tab.error?.kind === 'dangerous') {
      const { url } = tab.error;
      this.host.options.dangerousSites?.allow(url);
      void this.load(tab, url);
      return;
    }
    const insecureUrl = tab.error?.insecureUrl;
    if (insecureUrl === undefined) return;
    this.httpExceptions.allow(new URL(insecureUrl).hostname);
    void this.load(tab, insecureUrl);
  }

  private httpsUpgradeOf(url: string): string | null {
    return httpsUpgradeOf(url, (host) => this.httpExceptions.isAllowed(host));
  }
}

/** A aba passa a mostrar o endereço novo, ainda carregando. */
function startLoading(tab: TabRecord, destination: string): void {
  tab.suspended = null;
  tab.fossil = null;
  tab.beforeLoad = tab.isNewTab ? null : { title: tab.title, url: tab.url };
  tab.downloading = false;
  tab.url = destination;
  tab.title = new URL(destination).hostname;
  tab.error = null;
  tab.blocked = EMPTY_BLOCK_COUNT;
  endFind(tab);
  tab.blockedPopups = [];
  tab.isNewTab = false;
  tab.isLoading = true;
}
