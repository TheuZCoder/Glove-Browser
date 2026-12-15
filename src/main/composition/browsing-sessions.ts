import type { TabManager } from '../application/tab-manager';
import { watchOnionLocation } from '../infrastructure/electron/onion-location';
import { app, session, webContents, type Session } from 'electron';
import { STRICT_WEBRTC_POLICY } from '../domain/webrtc/udp-sites';
import { DownloadList } from '../application/download-list';
import type { PermissionService } from '../application/permission-service';
import type { Logger, ProtectionScope } from '../application/ports';
import type { TorService } from '../application/tor-service';
import type { GhosteryBlocker } from '../infrastructure/blocker/ghostery-blocker';
import { trackDownloads } from '../infrastructure/electron/download-tracker';
import { installFormShieldScript } from '../infrastructure/electron/form-shield';
import { installPermissionGate } from '../infrastructure/electron/permission-gate';
import { applySpellcheck, hardenSession } from '../infrastructure/electron/session-hardening';
import { applySessionProxy, defaultProxyConfig } from '../infrastructure/electron/session-proxy';
import { proxyRulesFor } from '../domain/proxy';
import type { Preferences } from '../domain/preferences';

/** WebRTC só por proxy nas abas abertas da sessão (RF-PRV-04). */
function restrictWebRtc(target: Session): void {
  for (const contents of webContents.getAllWebContents()) {
    if (contents.session === target) contents.setWebRTCIPHandlingPolicy(STRICT_WEBRTC_POLICY);
  }
}

/** A sessão de todas as janelas normais. */
export const BROWSING_PARTITION = 'persist:glove-browsing';
/** Sem o prefixo `persist:`, o Electron mantém a partição só em memória (FEAT-004). */
const PRIVATE_PARTITION_PREFIX = 'glove-private-';

export type BrowsingSessionsOptions = {
  appName: string;
  contentBlocker: Pick<GhosteryBlocker, 'addSession' | 'removeSession'>;
  permissions: PermissionService;
  torService: Pick<TorService, 'acquire'>;
  /** As regras de proxy das preferências para o escopo; `null` sem proxy (FEAT-033). */
  proxyRules: (scope: ProtectionScope) => string | null;
  /** O proxy de quando o Glove não aplica nenhum (linha de comando ou sistema). */
  fallbackProxy: () => Parameters<typeof applySessionProxy>[2];
  logger: Logger;
  /** O corretor ortográfico está ligado nas preferências (FEAT-099). */
  spellcheck?: () => boolean;
  /** A página de uma janela Tor anunciou a versão `.onion` (FEAT-116). */
  onOnionLocation?: (contentsId: number, onionUrl: string) => void;
  /** Quem precisa de cada sessão de página preparada: dieta (FEAT-059), cofre (FEAT-060). */
  onPrepared?: readonly ((target: Session) => void)[];
  /** Compartilhar a tela (FEAT-160), que precisa saber se a sessão é Tor. */
  screenShare?: (target: Session, tor: boolean) => void;
  /** As opções de download que valem em todas as sessões (FEAT-016). */
  downloads: {
    /** Só os bytes mudaram: `background`, para a UI não redesenhar a cada pedaço. */
    publish: ConstructorParameters<typeof DownloadList>[0];
    askWhereToSave: () => boolean;
    downloadsDirectory: () => string;
    onDownloadFromPage: (contentsId: number) => void;
  };
};

export type PreparedSession = {
  partition: string;
  target: Session;
  downloads: DownloadList;
};

/**
 * As sessões em que as abas navegam (spec/02-arquitetura.md §5): a normal, comum a todas as
 * janelas normais, e uma por janela privada ou Tor. Cada uma recebe o endurecimento, o
 * bloqueador, o portão de permissões e o proxy antes da primeira página.
 */
export class BrowsingSessions {
  /**
   * Sessões abertas e o proxy delas (FEAT-033). A navegação de cada aba espera `proxyReady`,
   * então nenhuma página sai antes de o proxy valer.
   */
  private readonly open = new Map<
    Session,
    { scope: ProtectionScope; tor: boolean; proxyReady: Promise<void> }
  >();
  /** Listas de downloads por sessão (FEAT-016). */
  private readonly downloadLists = new Map<Session, DownloadList>();
  private privateOpened = 0;

  constructor(private readonly options: BrowsingSessionsOptions) {}

  prepare(scope: ProtectionScope, tor: boolean): PreparedSession {
    const partition =
      scope === 'private'
        ? `${PRIVATE_PARTITION_PREFIX}${String(++this.privateOpened)}`
        : BROWSING_PARTITION;
    const target = session.fromPartition(partition);
    // A sessão normal é a mesma para todas as janelas normais; prepará-la de novo é inofensivo.
    hardenSession(target, { appNames: [this.options.appName] });
    this.applySpellcheck(target);
    this.options.contentBlocker.addSession(target, scope);
    // Escudo de formulário (FEAT-055): o script vale nas sessões privadas e Tor também.
    installFormShieldScript(target);
    // Depois do endurecimento, que nega tudo: o portão passa a perguntar pelas sensíveis (FEAT-006).
    installPermissionGate(target, scope, this.options.permissions);
    this.options.screenShare?.(target, tor);
    // A navegação espera o proxy por `proxyReady`; a falha já é registrada ao aplicar.
    if (tor) void this.applyTorProxy(target);
    else void this.applyProxy(target, scope);
    for (const prepared of this.options.onPrepared ?? []) prepared(target);
    return { partition, target, downloads: this.downloadListFor(target) };
  }

  /** Liga ou desliga o corretor em toda sessão aberta, pela preferência atual (FEAT-099). */
  reapplySpellcheck(): void {
    for (const target of this.open.keys()) this.applySpellcheck(target);
  }

  private applySpellcheck(target: Session): void {
    applySpellcheck(target, this.options.spellcheck?.() ?? false, {
      platform: process.platform,
      preferredLanguages: () => app.getPreferredSystemLanguages(),
    });
  }

  /** As sessões de página abertas agora. */
  sessions(): Session[] {
    return [...this.open.keys()];
  }

  /** Espera o proxy da sessão valer; rejeita se ele falhou. */
  proxyReady(target: Session): Promise<void> | undefined {
    return this.open.get(target)?.proxyReady;
  }

  /** Reaplica o proxy em toda sessão aberta, depois que o usuário muda a configuração. */
  async reapplyProxy(): Promise<void> {
    await Promise.all(
      [...this.open]
        // As janelas Tor não seguem o proxy das configurações.
        .filter(([, { tor }]) => !tor)
        .map(([target, { scope }]) => this.applyProxy(target, scope)),
    );
  }

  /** Apaga o que a janela privada deixou em memória e solta a sessão (RF-PRV-02). */
  discardPrivate(target: Session): void {
    this.options.contentBlocker.removeSession(target);
    this.open.delete(target);
    // O que a janela privada ainda baixava é cancelado; o que terminou fica no disco.
    this.downloadLists.get(target)?.cancelAll();
    this.downloadLists.delete(target);
    Promise.all([
      target.clearStorageData(),
      target.clearCache(),
      target.clearAuthCache(),
      target.clearHostResolverCache(),
    ]).catch((error: unknown) => {
      this.options.logger.error('Glove: falha ao limpar a sessão privada.', error);
    });
  }

  /**
   * Aplica o proxy das preferências na sessão. Se falhar, a promessa guardada continua rejeitada
   * e a navegação não sai: melhor não abrir a página do que abrir sem o proxy pedido.
   */
  private applyProxy(target: Session, scope: ProtectionScope): Promise<void> {
    const rules = this.options.proxyRules(scope);
    // Com proxy, nenhuma aba aberta fica com UDP liberado por site (FEAT-163).
    if (rules !== null) restrictWebRtc(target);
    const proxyReady = applySessionProxy(target, rules, this.options.fallbackProxy());
    // O erro não vai para o log: a mensagem do Chromium pode trazer o endereço do proxy.
    proxyReady.catch(() => {
      this.options.logger.error('Glove: falha ao aplicar o proxy.');
    });
    this.open.set(target, { scope, tor: false, proxyReady });
    return proxyReady;
  }

  /**
   * Sessão de uma janela Tor (FEAT-035): o proxy aponta para o SOCKS do tor antes do primeiro
   * pedido. Até o tor abrir a porta, um pedido que escape falha em vez de sair direto.
   */
  private applyTorProxy(target: Session): Promise<void> {
    const proxyReady = this.options.torService
      .acquire()
      .then((port) =>
        applySessionProxy(
          target,
          `socks5://127.0.0.1:${String(port)}`,
          this.options.fallbackProxy(),
        ),
      );
    proxyReady.catch(() => {
      this.options.logger.error('Glove: falha ao preparar a janela Tor.');
    });
    this.open.set(target, { scope: 'private', tor: true, proxyReady });
    const { onOnionLocation } = this.options;
    if (onOnionLocation) watchOnionLocation(target, onOnionLocation);
    return proxyReady;
  }

  /** A lista de downloads da sessão, criada (e ligada ao Electron) na primeira janela dela. */
  private downloadListFor(target: Session): DownloadList {
    const existing = this.downloadLists.get(target);
    if (existing) return existing;
    const { publish, ...tracking } = this.options.downloads;
    const list = new DownloadList(publish);
    trackDownloads(target, { list, ...tracking });
    this.downloadLists.set(target, list);
    return list;
  }
}

/** As sessões de página com as preferências e as janelas do processo. */
export function createBrowsingSessions(sources: {
  contentBlocker: BrowsingSessionsOptions['contentBlocker'];
  permissions: PermissionService;
  torService: BrowsingSessionsOptions['torService'];
  preferences: () => Preferences;
  /** As abas de todas as janelas: ficam sabendo do download (FEAT-016) e do `.onion` (FEAT-116). */
  tabManagers: () => Iterable<Pick<TabManager, 'downloadStarted' | 'recordFinding'>>;
  publish: BrowsingSessionsOptions['downloads']['publish'];
  onPrepared: NonNullable<BrowsingSessionsOptions['onPrepared']>;
  screenShare: NonNullable<BrowsingSessionsOptions['screenShare']>;
  logger: Logger;
}): BrowsingSessions {
  return new BrowsingSessions({
    appName: app.getName(),
    contentBlocker: sources.contentBlocker,
    permissions: sources.permissions,
    torService: sources.torService,
    proxyRules: (scope) => proxyRulesFor(sources.preferences().proxy, scope),
    fallbackProxy: () => defaultProxyConfig(app.commandLine),
    logger: sources.logger,
    onPrepared: sources.onPrepared,
    screenShare: sources.screenShare,
    spellcheck: () => sources.preferences().spellcheck,
    onOnionLocation: (contentsId, onionUrl) => {
      for (const tabs of sources.tabManagers())
        tabs.recordFinding(contentsId, 'onionLocation', onionUrl);
    },
    downloads: {
      publish: sources.publish,
      askWhereToSave: () => sources.preferences().askDownloadLocation,
      downloadsDirectory: () => app.getPath('downloads'),
      onDownloadFromPage: (contentsId) => {
        for (const tabs of sources.tabManagers()) tabs.downloadStarted(contentsId);
      },
    },
  });
}
