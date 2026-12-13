import type { BlockCategory } from '../../contracts/block-count';
import type { BookmarkNode } from '../../contracts/bookmarks';
import type { TabFossil } from '../../contracts/fossil';
import type { TrackerSighting } from '../../contracts/trackers';
import type { MiniPlayerState } from '../../contracts/mini-player';
import type { PermissionUse } from '../../contracts/permission-diary';
import type { ImportedBookmark } from '../domain/bookmarks/netscape-html';
import type { PageHistoryList } from '../domain/page-menu/history-menu';
import type { HistorySearchInput, HistorySearchResult } from '../../contracts/history';
import type { Preferences } from '../domain/preferences';
import type { SavedWindow } from '../domain/session/saved-session';

/**
 * Portas implementadas pela camada `infrastructure`. Os casos de uso dependem só destas
 * interfaces, o que permite testá-los com dublês sem iniciar o Electron.
 */

/** Eventos que uma aba web reporta ao gerenciador de abas. */
export type TabViewEvents = {
  onTitleChanged(title: string): void;
  onLoadingStarted(): void;
  onLoadingStopped(): void;
  onNavigated(): void;
  /** O documento principal começou a navegar (não dispara para âncoras/`pushState`). */
  onDocumentNavigationStarted(navigation: { isSameDocument: boolean }): void;
  onLoadFailed(url: string, description: string): void;
  /**
   * A página, depois de um gesto do usuário, quer abrir um endereço em outro aplicativo
   * (`mailto:` etc.). O esquema já foi conferido; nada é aberto sem confirmação (FEAT-012).
   */
  onExternalProtocol(url: string): void;
  /**
   * A página quer ir para outro endereço (link, script ou redirecionamento). Devolve `true` se
   * o gerenciador assumiu a navegação para trocar o endereço (HTTPS por padrão, FEAT-011, ou
   * sem parâmetros de rastreio, FEAT-018); aí a original deve ser cancelada.
   */
  onNavigationRequested(url: string): boolean;
  /** Chegou (ou mudou) o resultado da busca na página (FEAT-010). */
  onFindResult(result: { activeMatch: number; matches: number }): void;
  /**
   * A página abriu uma janela nova logo depois de um gesto do usuário (clique, tecla), como
   * `target=_blank` ou `window.open` (FEAT-009). A URL já foi validada. Devolve quem recebe o
   * conteúdo do pop-up numa aba nova, ou `null` se não cabe mais aba. `inBackground`: Ctrl+clique
   * ou clique do meio num link, que abre a aba sem tirar o usuário da página (FEAT-085).
   */
  onPopupRequested(url: string, inBackground?: boolean): PopupAcceptor | null;
  /** A página tentou abrir uma janela sem gesto do usuário, e o Glove bloqueou. */
  onPopupBlocked(url: string): void;
  /** A própria página se fechou (`window.close()` num pop-up); a view já não existe. */
  onClosedByPage(): void;
  /**
   * O processo da página terminou sem a página fechar (FEAT-044). `reason` é o motivo do
   * Chromium (`crashed`, `oom`, `killed`...).
   */
  onPageGone(reason: string): void;
  /** A página parou de responder (laço infinito, script travado). */
  onUnresponsive(): void;
  /** A página que tinha parado voltou a responder sozinha. */
  onResponsive(): void;
  /** A página começou (`true`) ou parou de tocar som (FEAT-077). */
  onAudioStateChanged(audible: boolean): void;
  /** A página declarou os ícones dela, em ordem de preferência (FEAT-089). */
  onFaviconsFound(urls: readonly string[]): void;
  /** Um vídeo começou, parou, ou entrou ou saiu do modo mini (FEAT-125). */
  onMiniPlayerChanged(state: MiniPlayerState): void;
  /** A página ganhou o foco (clique, Tab): na tela dividida, a metade vira a ativa (FEAT-123). */
  onFocused(): void;
};

/**
 * Conteúdo web que o Chromium já criou para um pop-up, ligado à página que o abriu. Mantê-lo
 * preserva o `window.opener`, de que logins OAuth dependem. Só a infraestrutura o entende.
 */
export type PopupContents = { readonly kind: 'popup-contents'; readonly state: unknown };

/** Coloca o pop-up numa aba nova e devolve a view dela. */
export type PopupAcceptor = (popup: PopupContents) => TabView;

/**
 * Histórico de uma aba suspensa, para recriá-la como estava (FEAT-007). Só a infraestrutura
 * entende o conteúdo; aqui é opaco.
 */
export type TabHistory = { readonly kind: 'tab-history'; readonly state: unknown };

/** Uma aba web isolada (no Electron, uma `WebContentsView`). */
export type TabView = {
  /** Identificador do conteúdo web; liga eventos do bloqueador à aba. */
  readonly contentsId: number;
  load(url: string): Promise<void>;
  /** `ignoringCache`: baixa tudo de novo, sem o cache (Ctrl+Shift+R). */
  reload(ignoringCache?: boolean): void;
  /** Recarrega a página num processo novo, encerrando o travado se preciso (FEAT-044). */
  recover(): void;
  stop(): void;
  /** Pula `offset` páginas no histórico da aba: negativo volta, positivo avança (FEAT-158). */
  goToOffset(offset: number): void;
  canGoToOffset(offset: number): boolean;
  canGoBack(): boolean;
  canGoForward(): boolean;
  /** As páginas de voltar e avançar e a posição da aberta, para a lista dos botões (FEAT-158). */
  historyList(): PageHistoryList;
  currentUrl(): string;
  isDestroyed(): boolean;
  destroy(): void;
  /** Busca o texto na página e destaca o resultado; a resposta vem em `onFindResult`. */
  find(text: string, options: { forward: boolean; newSession: boolean }): void;
  /** Encerra a busca na página. */
  stopFind(): void;
  /** Aumenta ou diminui a página; 1 é 100% (FEAT-022). */
  setZoomFactor(factor: number): void;
  /**
   * Corta (`true`) ou devolve a rede da página (FEAT-054): com ela cortada, nenhum pedido novo
   * sai deste conteúdo web. A página continua aberta.
   */
  setNetworkCut(cut: boolean): void;
  /** A página está tocando som agora, silenciada ou não. */
  isAudible(): boolean;
  /**
   * Congela (`true`) ou descongela a página de fundo (FEAT-095): congelada, ela não roda nada
   * mas continua na memória. Mostrar, navegar ou suspender a aba descongela antes.
   */
  setFrozen(frozen: boolean): Promise<void>;
  /** O Glove pediu para congelar a página e ainda não a descongelou. */
  isFrozen(): boolean;
  /** Silencia (`true`) ou devolve o som da página (FEAT-077). */
  setAudioMuted(muted: boolean): void;
  /**
   * Põe o vídeo principal da página numa janelinha flutuante, sempre por cima (FEAT-125).
   * Devolve se abriu; o estado novo também chega por `onMiniPlayerChanged`.
   */
  openMiniPlayer(): Promise<boolean>;
  /** Devolve o vídeo do modo mini à página. */
  closeMiniPlayer(): Promise<void>;
  /**
   * Fecha a página para liberar o processo, guardando o histórico (FEAT-007). Devolve `null`, e
   * a página continua aberta, se ela recusar sair (ex.: formulário editado, via `beforeunload`).
   */
  discard(): Promise<TabHistory | null>;
  /**
   * Foto e texto da página, para a aba suspensa continuar legível (FEAT-052). `null` se a
   * página não deixou ler nada.
   */
  fossil(): Promise<TabFossil | null>;
  /** O artigo da página para o modo leitura, ou `null` sem texto bastante (FEAT-086). */
  article(): Promise<TabFossil | null>;
  /** O ícone em `data:` pronto para a aba, ou `null` se não deu para baixá-lo (FEAT-089). */
  favicon(url: string): Promise<string | null>;
  /** Histórico de navegação agora, sem fechar a página; `null` se ela já fechou (FEAT-017). */
  historySnapshot(): TabHistory | null;
  /** Recarrega numa view nova o histórico guardado por `discard`. */
  restore(history: TabHistory): Promise<void>;
};

/** Cria abas e controla quais aparecem na janela. */
export type SplitViews = { left: TabView; right: TabView; ratio: number };

export type TabSurface = {
  /** Cria a view de uma aba; com `popup`, a view mostra o conteúdo já criado para ele. */
  createView(events: TabViewEvents, popup?: PopupContents): TabView;
  show(view: TabView): void;
  hide(view: TabView): void;
  /** Foto da página como data URL (JPEG), para a UI desenhar sob um painel. */
  capture(view: TabView): Promise<string>;
  /** Com `open`, a página encolhe para um painel da barra caber ao lado dela (FEAT-075). */
  setSidePanel(open: boolean): void;
  /** Tela dividida (FEAT-123): as duas views e a proporção da esquerda; `null` desfaz. */
  setSplit(split: SplitViews | null): void;
  /** Histórico de uma página só, para uma aba restaurada que carrega ao ser aberta (FEAT-024). */
  historyOf(page: { url: string; title: string }): TabHistory;
};

/** Motor de bloqueio de anúncios e rastreadores (ADR-0003). */
export type ContentBlocker = {
  /**
   * Carrega as listas: cache, depois as embutidas e, só se `allowDownload`, a rede (FEAT-003).
   * Rejeita quando nenhuma fonte funciona.
   */
  initialize(options: { allowDownload: boolean }): Promise<FilterLists>;
  /** Baixa listas novas e passa a usá-las. Se rejeitar, as listas atuais continuam valendo. */
  update(): Promise<FilterLists>;
  setEnabled(enabled: boolean): void;
  /** Avisado a cada requisição bloqueada, já com a categoria. */
  onRequestBlocked(listener: (event: BlockedRequest) => void): void;
  /**
   * Regra consultada antes de bloquear: recebe a URL do documento principal da página e diz se
   * a proteção está desligada para ela (FEAT-002).
   */
  setExemption(isExempt: ExemptionRule): void;
};

/** De que tipo de janela vem a página: as privadas têm ajustes próprios e temporários (FEAT-004). */
export type ProtectionScope = 'normal' | 'private';

export type ExemptionRule = (documentUrl: string, scope: ProtectionScope) => boolean;

export type FilterLists = {
  /** Quando as listas em uso foram geradas ou baixadas (ms desde 1970). */
  updatedAt: number;
};

export type BlockedRequest = {
  /** Conteúdo web que fez a requisição; `null` quando não há (ex.: service worker). */
  contentsId: number | null;
  category: BlockCategory;
  /** Endereço barrado e o da página que o pediu, se conhecida (FEAT-056). */
  requestUrl: string;
  pageUrl: string | null;
};

/**
 * Histórico local de navegação (FEAT-019, ADR-0012). Só as janelas normais escrevem nele.
 * As gravações não devolvem erro: se o arquivo não abre, o navegador segue sem histórico.
 */
export type HistoryRepository = {
  /** Registra uma visita; a mesma URL vira uma só entrada, com a data da última visita. */
  recordVisit(url: string, visitedAt: number): void;
  /** Troca o título da entrada da URL, se ela existe. */
  updateTitle(url: string, title: string): void;
  search(input: HistorySearchInput): HistorySearchResult;
  /** Páginas com todas as palavras no endereço ou no título, das mais visitadas para as menos. */
  suggest(text: string, limit: number): { url: string; title: string }[];
  remove(id: number): void;
  clear(): void;
  /**
   * Apaga as entradas visitadas desde `since` e/ou de um site (FEAT-023). `null` não filtra:
   * os dois `null` apagam tudo.
   */
  removeMatching(filter: { since: number | null; site: string | null }): void;
  /** Origens (`https://host:porta`) visitadas no site, até `limit`, para limpar os dados dele. */
  originsOf(site: string, limit: number): string[];
};

/**
 * Quem foi barrado em quais sites (FEAT-056, ADR-0012). Só domínios, nunca endereços. Como o
 * histórico, só as janelas normais escrevem, e as gravações não devolvem erro.
 */
export type TrackerSightingsRepository = {
  /** Registra (ou atualiza a data de) cada par domínio barrado × site. */
  record(sightings: readonly { tracker: string; site: string; seenAt: number }[]): void;
  /** Os domínios vistos em mais sites desde `since`. */
  report(since: number): TrackerSighting[];
  /** Mesma regra do histórico: desde `since` (ou tudo) e no site (ou em todos). */
  removeMatching(filter: { since: number | null; site: string | null }): void;
};

/** Diário de permissões (FEAT-062): só usos encerrados, num SQLite próprio. */
export type PermissionDiaryRepository = {
  record(uses: readonly (PermissionUse & { endedAt: number })[]): void;
  /** Os usos que terminaram desde `since`, do mais recente ao mais antigo. */
  list(since: number, limit: number): PermissionUse[];
  /** Mesma regra do histórico: desde `since` (ou tudo) e no site (ou em todos). */
  removeMatching(filter: { since: number | null; site: string | null }): void;
};

/**
 * Abas salvas para restaurar ao iniciar (FEAT-024). Chamadas síncronas: o arquivo é pequeno e
 * precisa estar gravado antes de a última janela fechar.
 */
export type SessionRepository = {
  load(): SavedWindow[];
  save(windows: readonly SavedWindow[]): void;
  remove(): void;
};

/**
 * Favoritos (FEAT-020, ADR-0012). Só mudam por ação do usuário. Se o arquivo não abre, a
 * lista fica vazia e as gravações não fazem nada; o erro vai para o log.
 */
export type BookmarkRepository = {
  /** Todos os itens, cada pasta na ordem dos seus filhos. */
  list(): BookmarkNode[];
  /** Consulta em memória: a barra de endereço pergunta a cada atualização de estado. */
  isBookmarked(url: string): boolean;
  /** Favoritos com todas as palavras no endereço ou no título. */
  suggest(text: string, limit: number): { url: string; title: string }[];
  /** Acrescenta no fim da pasta; devolve o id, ou `null` se a pasta não existe ou falhou. */
  add(input: { parentId: number | null; title: string; url: string }): number | null;
  /** Tira todos os favoritos desta URL. */
  removeUrl(url: string): void;
  createFolder(parentId: number | null, title: string): number | null;
  rename(id: number, title: string): void;
  /** Leva o item para o fim de outra pasta; nunca para dentro dele mesmo. */
  move(id: number, parentId: number | null): void;
  /** Apaga o item e, se for pasta, tudo o que há nela. */
  remove(id: number): void;
  /** Cria uma pasta na raiz com o conteúdo importado; devolve quantos itens entraram. */
  importTree(folderTitle: string, items: readonly ImportedBookmark[]): number;
};

export type PreferencesRepository = {
  load(): Promise<Preferences>;
  save(preferences: Preferences): Promise<void>;
};

export type Logger = {
  warn(message: string, detail?: unknown): void;
  error(message: string, detail?: unknown): void;
};

/** Parte do bloqueador que recebe as regras do usuário (FEAT-032). */
export type CustomRuleEngine = {
  /** As linhas que o motor não entende. */
  invalidRules(lines: readonly string[]): string[];
  /** Troca as regras personalizadas em uso; as listas embutidas continuam. */
  setCustomRules(lines: readonly string[]): void;
};

export type StoredCustomList = {
  url: string;
  /** Texto da lista como foi baixado; fica no disco para valer sem rede. */
  text: string;
  ruleCount: number;
  /** ms desde 1970. */
  updatedAt: number;
  updateFailed: boolean;
};

export type StoredCustomFilters = { rules: string; lists: StoredCustomList[] };

export type CustomFiltersRepository = {
  load(): StoredCustomFilters;
  save(filters: StoredCustomFilters): Promise<void>;
  /** Confere regras vindas de fora (um backup, FEAT-111); `null` se não valem. */
  parse(raw: unknown): StoredCustomFilters | null;
};
