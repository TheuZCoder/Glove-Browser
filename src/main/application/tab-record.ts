import type { BlockCount } from '../../contracts/block-count';
import type { FindResult, TabLoadError, TabState } from '../../contracts/browser-state';
import type { ExternalProtocolPrompt } from '../../contracts/external-protocols';
import type { TabFossil } from '../../contracts/fossil';
import type { MediaCaptureKind } from '../../contracts/permissions';
import type { MiniPlayerState } from '../../contracts/mini-player';
import { NO_PAGE_STATUS, type PageStatus } from '../../contracts/page-status';
import type { TaskState } from '../../contracts/tasks';
import type { ReceiptEntry } from '../../contracts/trackers';
import { EMPTY_BLOCK_COUNT } from '../domain/blocker/block-counter';
import { GloveFailure } from '../domain/glove-failure';
import { lookalikeHostOf } from '../domain/lookalike-host/lookalike-host';
import { readableUrlOf } from '../domain/lookalike-host/readable-url';
import type { SuspensionCandidate } from '../domain/resources/tab-suspension';
import type { TaskTab } from '../domain/resources/task-list';
import { DEFAULT_ZOOM } from '../domain/zoom/site-zoom';
import type { TabHistory, TabView } from './ports';
import type { TabManagerOptions } from './tab-manager-options';

/**
 * O que o `TabManager` guarda de cada aba, e as fotos dela para a UI, o gerenciador de tarefas e
 * a suspensão. Sem lógica de ciclo de vida: isso fica no `TabManager`.
 */
export type TabRecord = {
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
  /**
   * Endereço da aba aberta em segundo plano que ainda não carregou (FEAT-102): a página só
   * carrega quando o usuário vai para a aba. Enquanto isso, `view` é `null`.
   */
  waitingUrl: string | null;
  /** Foto e texto da aba suspensa, lidos sem recarregar (FEAT-052); some ao acordar. */
  fossil: TabFossil | null;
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
  /** A rede da página está cortada (FEAT-054); volta em qualquer navegação pedida pelo Glove. */
  networkCut: boolean;
  /** Sites a que o escudo não deixou a página mandar o que foi digitado (FEAT-055). */
  formLeaks: readonly string[];
  /** Com quem a página tentou falar e foi barrada (FEAT-056). */
  receipt: readonly ReceiptEntry[];
  /** Domínios pegos medindo o aparelho nesta página (FEAT-057). */
  fingerprinters: readonly string[];
  /** Versão `.onion` anunciada pela página, nas janelas Tor (FEAT-116). */
  onionLocation: string | null;
  /** Aberta a partir de outro aplicativo, numa janela privada (FEAT-058). */
  quarantined: boolean;
  /** A página está tocando som, pelo último aviso do Chromium (FEAT-077). */
  audible: boolean;
  /** O usuário silenciou a aba; vale para as próximas páginas dela, até ele devolver o som. */
  muted: boolean;
  /** O vídeo da página no modo mini, pelo último aviso dela (FEAT-125). */
  miniPlayer: MiniPlayerState;
  /** O Glove abriu o modo mini sozinho, ao sair da aba: ele fecha quando o usuário voltar. */
  miniPlayerByLeaving: boolean;
  /** Ícone da página em `data:` (FEAT-089); só na memória, some ao trocar de documento. */
  favicon: string | null;
  /** O ícone pedido por último; a resposta de um pedido antigo é descartada. */
  faviconRequest: string | null;
  /** Fixada à esquerda (FEAT-090): não suspende sozinha e Ctrl+W não a fecha. */
  pinned: boolean;
};

/** A aba aberta em segundo plano mostra o endereço e espera o usuário para carregar (FEAT-102). */
export function showWaiting(tab: TabRecord, url: string, title = ''): void {
  tab.isNewTab = false;
  tab.url = url;
  // Até a página carregar, o título é o conhecido (aba guardada, FEAT-120) ou o nome do site.
  tab.title = title || (URL.parse(url)?.hostname ?? '');
  tab.waitingUrl = url;
}

/** Avisos por site que a aba guarda até trocar de documento. */
export type PageFinding = 'formLeaks' | 'fingerprinters' | 'onionLocation';

/** Uma nova guia, ainda sem view nem página. */
/** Recusa abrir mais uma aba quando a janela já está no limite. */
export function ensureRoomForTab(tabCount: number, maxTabs: number): void {
  if (tabCount >= maxTabs) {
    throw new GloveFailure('TAB_LIMIT_REACHED', `Limite de ${maxTabs} abas atingido.`);
  }
}

export function newTabRecord(id: number, now: number): TabRecord {
  return {
    id,
    view: null,
    title: '',
    url: '',
    isNewTab: true,
    isLoading: false,
    error: null,
    blocked: EMPTY_BLOCK_COUNT,
    suspended: null,
    waitingUrl: null,
    fossil: null,
    inactiveSince: now,
    refusedSuspension: false,
    blockedPopups: [],
    findText: null,
    find: null,
    upgradedFrom: null,
    externalPrompt: null,
    beforeLoad: null,
    downloading: false,
    zoom: DEFAULT_ZOOM,
    networkCut: false,
    formLeaks: [],
    receipt: [],
    fingerprinters: [],
    onionLocation: null,
    quarantined: false,
    audible: false,
    muted: false,
    miniPlayer: 'none',
    miniPlayerByLeaving: false,
    favicon: null,
    faviconRequest: null,
    pinned: false,
  };
}

/** A aba do pop-up nasce com a view que o Chromium criou, já carregando (FEAT-009). */
export function showPopup(tab: TabRecord, view: TabView, url: string): void {
  tab.view = view;
  tab.url = url;
  tab.title = new URL(url).hostname;
  tab.isNewTab = false;
  tab.isLoading = true;
}

/** A aba passa a mostrar uma página salva, ainda sem view (sessão restaurada, aba reaberta). */
export function showSavedPage(
  tab: TabRecord,
  page: { url: string; title: string },
  history: TabHistory | null,
): void {
  tab.isNewTab = false;
  tab.url = page.url;
  tab.title = page.title;
  tab.suspended = history;
}

/** Sites guardados em cada aviso da página; o mais novo fica no fim. */
const MAX_FINDING_SITES = 5;

export function rememberSite(sites: readonly string[], site: string): readonly string[] {
  if (sites.includes(site)) return sites;
  return [...sites, site].slice(-MAX_FINDING_SITES);
}

/** A view da aba, se ela existe e ainda não foi destruída. */
export function liveView(tab: TabRecord): TabView | null {
  return tab.view && !tab.view.isDestroyed() ? tab.view : null;
}

/** Lido por função: o TypeScript não sabe que `downloading` muda durante um `await`. */
export function isDownloading(tab: TabRecord): boolean {
  return tab.downloading;
}

/** O que só o `TabManager` sabe sobre a aba na hora da foto. */
export type TabStateExtras = {
  site: string | null;
  mediaCapture: readonly MediaCaptureKind[];
  isBookmarked: boolean;
  pageStatus: PageStatus;
};

export function tabStateOf(tab: TabRecord, extras: TabStateExtras): TabState {
  return {
    id: tab.id,
    title: tab.title,
    url: tab.url,
    isNewTab: tab.isNewTab,
    isLoading: tab.isLoading,
    canGoBack: !tab.isNewTab && (tab.view?.canGoBack() ?? false),
    canGoForward: !tab.isNewTab && (tab.view?.canGoForward() ?? false),
    error: tab.error,
    blocked: tab.blocked,
    site: extras.site,
    // A aba que espera carregar (FEAT-102) aparece como suspensa: não há página na memória.
    isSuspended: tab.suspended !== null || tab.waitingUrl !== null,
    hasFossil: tab.suspended !== null && tab.fossil !== null,
    find: tab.find,
    blockedPopups: tab.blockedPopups,
    formLeaks: tab.formLeaks,
    receipt: tab.receipt,
    fingerprinters: tab.fingerprinters,
    onionLocation: tab.onionLocation,
    mediaCapture: extras.mediaCapture,
    isBookmarked: extras.isBookmarked,
    zoom: tab.zoom,
    pageStatus: extras.pageStatus,
    // A aba suspensa não toca nada, mesmo que o último aviso tenha sido "tocando".
    audible: tab.audible && liveView(tab) !== null,
    muted: tab.muted,
    miniPlayer: shownMiniPlayer(tab),
    favicon: tab.favicon,
    pinned: tab.pinned,
    lookalike: tab.isNewTab ? null : lookalikeHostOf(tab.url),
    displayUrl: tab.isNewTab ? '' : readableUrlOf(tab.url),
  };
}

/** A aba suspensa não tem vídeo, mesmo que o último aviso tenha sido outro (FEAT-125). */
function shownMiniPlayer(tab: TabRecord): MiniPlayerState {
  return liveView(tab) === null ? 'none' : tab.miniPlayer;
}

/** A aba no gerenciador de tarefas (FEAT-031). */
export function taskTabOf(tab: TabRecord, isActive: boolean): TaskTab {
  const view = liveView(tab);
  let state: TaskState = 'running';
  if (tab.suspended || tab.waitingUrl !== null) state = 'suspended';
  else if (tab.isNewTab || !view) state = 'new';
  return {
    id: tab.id,
    title: tab.title,
    url: tab.isNewTab ? '' : tab.url,
    isActive,
    state,
    contentsId: state === 'running' && view ? view.contentsId : null,
  };
}

/** A aba para as regras de suspensão (FEAT-007). */
export function suspensionCandidateOf(
  tab: TabRecord,
  isActive: boolean,
  usesCameraOrMicrophone: (view: TabView) => boolean,
): SuspensionCandidate {
  const view = liveView(tab);
  return {
    id: tab.id,
    isActive,
    hasPage: view !== null && !tab.isNewTab && !tab.error && !tab.refusedSuspension,
    isLoading: tab.isLoading,
    inactiveSince: tab.inactiveSince,
    // O vídeo no modo mini está à vista, mesmo sem som e com a aba no fundo (FEAT-125).
    isAudible: (view?.isAudible() ?? false) || (view !== null && tab.miniPlayer === 'open'),
    usesCameraOrMicrophone: view !== null && usesCameraOrMicrophone(view),
    isPinned: tab.pinned,
  };
}

/** As abas da janela para as regras de suspensão, com a câmera e o microfone de cada página. */
export function suspensionCandidatesOf(
  tabs: readonly TabRecord[],
  /** A aba está na frente: a ativa e, na tela dividida, a outra metade (FEAT-123). */
  isFront: (id: number) => boolean,
  usesCameraOrMicrophone: ((contentsId: number, url: string) => boolean) | undefined,
): SuspensionCandidate[] {
  return tabs.map((tab) =>
    suspensionCandidateOf(
      tab,
      isFront(tab.id),
      (view) => usesCameraOrMicrophone?.(view.contentsId, tab.url) ?? false,
    ),
  );
}

/** O que o Glove faz com a página da aba agora; nada sem página aberta (Fase 8). */
export function pageStatusOf(
  tab: TabRecord,
  options: Pick<TabManagerOptions, 'pageStatusOf' | 'isVault' | 'isScriptsOff'>,
): PageStatus {
  const view = liveView(tab);
  if (!view || tab.isNewTab) return NO_PAGE_STATUS;
  return {
    ...(options.pageStatusOf?.(view.contentsId) ?? { cpuLimited: false, dietTrimmed: null }),
    networkCut: tab.networkCut,
    quarantined: tab.quarantined,
    vault: options.isVault?.(tab.url) ?? false,
    scriptsOff: options.isScriptsOff?.(tab.url) ?? false,
  };
}
