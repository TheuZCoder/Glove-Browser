import type { ReceiptEntry } from './trackers';
/** Estado publicado pelo processo principal para a UI. A UI apenas projeta este estado. */

import type { BlockCount } from './block-count';
import type { DownloadState } from './downloads';
import type { ExternalProtocolPrompt } from './external-protocols';
import type { PageStatus } from './page-status';
import type { MediaCaptureKind, PermissionPrompt } from './permissions';
import type { ScreenSharePrompt } from './screen-share';
import type { MiniPlayerState } from './mini-player';
import type { SettingsState } from './settings';
import type { TorState } from './tor';

/** O que deu errado ao abrir a página, para a página de erro explicar (RF-NAV-09). */
export const LOAD_ERROR_KINDS = [
  'dns',
  'offline',
  'connection',
  'proxy',
  'timeout',
  'tls',
  'blocked',
  // Site da lista de golpe e malware (FEAT-119).
  'dangerous',
  // A página caiu, ficou sem memória ou parou de responder (FEAT-044).
  'crashed',
  'out-of-memory',
  'unresponsive',
  'unknown',
] as const;

export type LoadErrorKind = (typeof LOAD_ERROR_KINDS)[number];

export type TabLoadError = {
  url: string;
  /** Código do Chromium (`ERR_NAME_NOT_RESOLVED`...), mostrado como detalhe técnico. */
  description: string;
  kind: LoadErrorKind;
  /**
   * A página foi pedida em HTTP, o Glove tentou HTTPS e não conseguiu (FEAT-011). É o endereço
   * HTTP que o usuário pode abrir mesmo assim, depois de confirmar.
   */
  insecureUrl?: string;
};

/** Resultado da busca na página (FEAT-010). */
export type FindResult = {
  /** Posição do resultado em destaque, a partir de 1; 0 sem resultados. */
  activeMatch: number;
  matches: number;
};

/** Endereço com letras de outro alfabeto que imitam as latinas (FEAT-100, RF-PRV-26). */
export type LookalikeHost = {
  /** O domínio como ele se mostra para quem lê (`аррӏе.com`). */
  shown: string;
  /** O domínio latino que ele imita (`apple.com`), quando dá para dizer; `null` se não. */
  looksLike: string | null;
};

export type TabState = {
  id: number;
  /** Vazio enquanto a página não informou título; a UI decide o texto de fallback. */
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  error: TabLoadError | null;
  /** Bloqueios na página atual da aba; zera a cada página nova (FEAT-001). */
  blocked: BlockCount;
  /** Domínio registrável da página (ex.: `example.com`); `null` na nova guia ou sem página. */
  site: string | null;
  /** A aba foi suspensa para liberar memória; recarrega ao ser ativada (FEAT-007). */
  isSuspended: boolean;
  /**
   * A aba suspensa guardou foto e texto (FEAT-052): ao abri-la, a UI mostra a cópia e só
   * recarrega quando o usuário pede.
   */
  hasFossil: boolean;
  /** Resultado da busca na página; `null` sem busca ou enquanto o primeiro não chegou. */
  find: FindResult | null;
  /** Pop-ups bloqueados na página atual, do mais antigo ao mais novo; zera a cada página (FEAT-009). */
  blockedPopups: readonly string[];
  /** Sites a que o escudo de formulário não deixou a página mandar o que foi digitado (FEAT-055). */
  formLeaks: readonly string[];
  /** Com quem a página tentou falar e foi barrada, os que mais tentaram primeiro (FEAT-056). */
  receipt: readonly ReceiptEntry[];
  /** Domínios pegos medindo o aparelho nesta página; bloqueados dali em diante (FEAT-057). */
  fingerprinters: readonly string[];
  /** A página anunciou a versão `.onion` (só nas janelas Tor): a barra oferece abrir (FEAT-116). */
  onionLocation: string | null;
  /**
   * Câmera e microfone que a página começou a usar (RF-PRM-04). O Electron não avisa quando a
   * captura termina: a marca fica até a aba trocar de página ou fechar (FEAT-013).
   */
  mediaCapture: readonly MediaCaptureKind[];
  /** A página da aba está nos favoritos: a estrela da barra fica cheia (FEAT-020). */
  isBookmarked: boolean;
  /** Zoom da página; 1 é 100% (FEAT-022). A barra mostra o valor quando não é 100%. */
  zoom: number;
  /** O que o Glove está fazendo com a página agora: freio de CPU etc. (Fase 8). */
  pageStatus: PageStatus;
  /** A página está tocando som agora, silenciada ou não (FEAT-077). */
  audible: boolean;
  /** O usuário silenciou a aba. */
  muted: boolean;
  /** O vídeo da página pode flutuar ou já está flutuando no modo mini (FEAT-125). */
  miniPlayer: MiniPlayerState;
  /** Ícone do site em `data:image/...`, reduzido a 32 px; `null` mostra o globo (FEAT-089). */
  favicon: string | null;
  /** Fixada à esquerda, só com o ícone (FEAT-090). */
  pinned: boolean;
  /**
   * O domínio da página usa letras de outro alfabeto que imitam as latinas: a barra avisa
   * (FEAT-100). `null` no endereço comum, na nova guia e nas páginas internas.
   */
  lookalike: LookalikeHost | null;
  /**
   * O endereço como a barra mostra: igual a `url`, com o domínio internacional legítimo em
   * Unicode (`münchen.de` no lugar de `xn--mnchen-3ya.de`). O que pode enganar fica em Punycode.
   */
  displayUrl: string;
};

/** Listas de filtros em uso (FEAT-003). */
export type FilterListsState = {
  /** Data das listas em ISO 8601; `null` enquanto nenhuma carregou. */
  updatedAt: string | null;
  updatesEnabled: boolean;
  /** A última tentativa de atualizar falhou; as listas de `updatedAt` continuam valendo. */
  updateFailed: boolean;
};

export type BlockerState = {
  enabled: boolean;
  ready: boolean;
  error: string | null;
  /** Bloqueios desde que o navegador abriu, inclusive os sem aba (ex.: service workers). */
  sessionBlocked: BlockCount;
  /** Sites com a proteção desligada, em ordem alfabética (FEAT-002). */
  exceptions: readonly string[];
  filters: FilterListsState;
};

export type BrowserState = {
  tabs: TabState[];
  activeTabId: number | null;
  /** Janela privada: sessão em memória, apagada ao fechar (FEAT-004). */
  isPrivate: boolean;
  blocker: BlockerState;
  /** Pedido de permissão da aba ativa esperando resposta; `null` se não há (FEAT-006). */
  permissionPrompt: PermissionPrompt | null;
  /** Pedido da aba ativa para compartilhar a tela; `null` se não há (FEAT-160). */
  screenSharePrompt: ScreenSharePrompt | null;
  /** Pedido da aba ativa para abrir outro aplicativo; `null` se não há (FEAT-012). */
  externalProtocolPrompt: ExternalProtocolPrompt | null;
  /** Downloads da sessão da janela, do mais novo ao mais antigo (FEAT-016). */
  downloads: DownloadState[];
  /** As páginas desta janela saem pelo proxy do Glove (FEAT-033) ou pelo Tor (FEAT-035). */
  proxied: boolean;
  /** Conexão à rede Tor, só nas janelas Tor (FEAT-035); `null` nas outras. */
  tor: TorState | null;
  settings: SettingsState;
  /** Modo tela compartilhada (FEAT-061): vale em todas as janelas ao mesmo tempo. */
  presenting: boolean;
  /** Modo jogo (FEAT-151): vale em todas as janelas ao mesmo tempo, só na memória. */
  gameMode: boolean;
  /** Tela dividida (FEAT-123): as abas da esquerda e da direita e a proporção da esquerda. */
  split: SplitState | null;
  /**
   * Muda a cada gravação nos favoritos (FEAT-162): a barra de favoritos só pede a lista de novo
   * quando ele muda.
   */
  bookmarksRevision: number;
};

export type SplitState = { leftId: number; rightId: number; ratio: number };
