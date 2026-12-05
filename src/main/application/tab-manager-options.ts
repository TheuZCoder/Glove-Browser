import type { SearchShortcut } from '../../contracts/search-shortcuts';
import type { ExternalPageStatus } from '../../contracts/page-status';
import type { MediaCaptureKind } from '../../contracts/permissions';
import type { HttpExceptions } from '../domain/https-first';
import type { SiteZoomStore } from '../domain/zoom/site-zoom';
import type { HistoryRepository, Logger, TabSurface } from './ports';
import type { PublishUrgency } from './state-publisher';

export type TabManagerOptions = {
  surface: TabSurface;
  logger: Logger;
  maxTabs: number;
  /** Aguardado antes de cada navegação; usado para não abrir páginas antes do bloqueador. */
  beforeNavigate: () => Promise<void>;
  /** Algo mudou nas abas; `background` pode esperar até 1 s junto com outras mudanças. */
  onChange: (urgency?: PublishUrgency) => void;
  now?: () => number;
  /** Endereço de busca do buscador escolhido, terminando no parâmetro da consulta (FEAT-008). */
  searchUrl?: () => string;
  /** Atalhos de busca do usuário (FEAT-117); os do Glove valem sempre. */
  searchShortcuts?: () => readonly SearchShortcut[];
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
  /** A página pode mandar notificações: nunca congelar, para chat e e-mail chegarem (FEAT-095). */
  sendsNotifications?: (contentsId: number, url: string) => boolean;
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
  /** O que o Glove faz com a página agora, além do bloqueador: freio de CPU etc. (Fase 8). */
  pageStatusOf?: (contentsId: number) => ExternalPageStatus;
  /** O site do endereço está em modo cofre: a aba suspensa não guarda cópia (FEAT-060). */
  isVault?: (url: string) => boolean;
  /**
   * Carregar na hora a aba aberta em segundo plano, em vez de esperar o usuário ir para ela
   * (FEAT-102). Só no perfil Desempenho; sem a opção, espera.
   */
  loadsBackgroundTabsAtOnce?: () => boolean;
  /** O site do endereço está com o JavaScript desligado (FEAT-093). */
  isScriptsOff?: (url: string) => boolean;
  /**
   * Sites de golpe e malware (FEAT-119): a página barrada vira "Site perigoso", e "Abrir mesmo
   * assim" libera o site.
   */
  dangerousSites?: { isDangerous(url: string): boolean; allow(url: string): void };
  /**
   * O vídeo tocando flutua sozinho no modo mini quando o usuário sai da aba ou minimiza a janela
   * (FEAT-125). Sem a opção, só pelo botão e pelo atalho.
   */
  autoMiniPlayer?: () => boolean;
};
