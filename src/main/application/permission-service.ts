import { isOneOf } from '../../contracts/guards';
import type {
  MediaCaptureKind,
  PermissionAnswer,
  PermissionKind,
  PermissionPrompt,
} from '../../contracts/permissions';
import { siteOf } from '../domain/blocker/site';
import {
  decidePermission,
  forgetDecision,
  rememberDecision,
  type SitePermissions,
} from '../domain/permissions/site-permissions';
import type { ProtectionScope } from './ports';

export type PermissionRequest = {
  /** Aba (conteúdo web) que pediu. */
  contentsId: number;
  /** URL do documento que pediu; a decisão é por site (domínio registrável). */
  url: string;
  kinds: readonly PermissionKind[];
  scope: ProtectionScope;
};

export type PermissionServiceOptions = {
  /** Grava as decisões lembradas. Se rejeitar, a decisão vale só nesta sessão. */
  save: (permissions: SitePermissions) => Promise<void>;
  onChange: () => void;
  /** A página recebeu estas permissões: começa um uso no diário (FEAT-062). */
  onUseStarted?: (use: {
    contentsId: number;
    site: string;
    kinds: readonly PermissionKind[];
  }) => void;
  /** A aba trocou de página ou fechou: os usos dela terminam. */
  onUsesEnded?: (contentsId: number) => void;
};

const MEDIA_CAPTURE_KINDS: readonly MediaCaptureKind[] = ['camera', 'microphone', 'screen'];

function isMediaCapture(kind: PermissionKind): kind is MediaCaptureKind {
  return isOneOf(MEDIA_CAPTURE_KINDS, kind);
}

type Pending = PermissionPrompt & {
  contentsId: number;
  resolve: (granted: boolean) => void;
};

/**
 * Permissões sensíveis (RF-PRM-01/02). Nada é concedido sem uma decisão do usuário: salva
 * ("sempre neste site"), dada nesta aba ("desta vez") ou respondida agora no diálogo. Sem
 * resposta, o pedido fica pendente e a página não recebe a permissão.
 */
export class PermissionService {
  private saved: SitePermissions = {};
  private nextPromptId = 1;
  /** Pedidos esperando resposta, por aba, na ordem em que chegaram. */
  private readonly pending = new Map<number, Pending[]>();
  /** Permissões dadas "desta vez": valem para a aba enquanto ela não troca de página. */
  private readonly grantedOnce = new Map<number, { site: string; kinds: Set<PermissionKind> }>();

  /**
   * Câmera e microfone que a página da aba pediu e recebeu desde que abriu (FEAT-013). O
   * Electron não avisa quando a captura termina, então vale até a aba trocar de página.
   */
  private readonly capturing = new Map<number, Set<MediaCaptureKind>>();

  /** "Bloquear" na janela privada: vale para a aba até ela trocar de página, sem gravar. */
  private readonly blockedOnce = new Map<number, { site: string; kinds: Set<PermissionKind> }>();

  constructor(private readonly options: PermissionServiceOptions) {}

  start(saved: SitePermissions): void {
    this.saved = saved;
  }

  /** Decisões lembradas, para a página de configurações. */
  get savedDecisions(): SitePermissions {
    return this.saved;
  }

  /**
   * Esquece uma decisão lembrada (RF-PRM-03). Vale na hora: o próximo pedido do site pergunta
   * de novo. Permissões já entregues a páginas abertas continuam até elas trocarem de página.
   */
  async revoke(site: string, kind: PermissionKind): Promise<void> {
    if (this.saved[site]?.[kind] === undefined) return;
    this.saved = forgetDecision(this.saved, site, kind);
    this.options.onChange();
    await this.options.save(this.saved);
  }

  /**
   * Esquece todas as decisões lembradas de um site, ou de todos com `null` (FEAT-023). Como em
   * `revoke`, páginas abertas mantêm o que já receberam até trocarem de página.
   */
  async forgetSite(site: string | null): Promise<void> {
    const next =
      site === null
        ? {}
        : Object.fromEntries(Object.entries(this.saved).filter(([key]) => key !== site));
    if (Object.keys(next).length === Object.keys(this.saved).length) return;
    this.saved = next;
    this.options.onChange();
    await this.options.save(this.saved);
  }

  /** Consulta sem perguntar: a página já tem esta permissão? */
  isGranted(request: PermissionRequest): boolean {
    const site = siteOf(request.url);
    return site !== null && this.verdict(site, request) === 'granted';
  }

  /**
   * A página tem câmera ou microfone liberados, ou compartilha a tela: pode estar numa chamada
   * (FEAT-007, FEAT-160) e não deve congelar.
   */
  usesCameraOrMicrophone(contentsId: number, url: string, scope: ProtectionScope): boolean {
    if (this.capturing.get(contentsId)?.has('screen')) return true;
    return (['camera', 'microphone'] as const).some((kind) =>
      this.isGranted({ contentsId, url, kinds: [kind], scope }),
    );
  }

  /**
   * A página começou a ver a tela (FEAT-160). O pedido não passa por aqui (cada um tem o seu
   * diálogo, nunca lembrado), mas o ícone da aba, o diário e "em chamada" são os mesmos da
   * câmera, até a aba trocar de página.
   */
  startScreenCapture(contentsId: number, site: string): void {
    this.recordCapture({ contentsId, url: '', kinds: ['screen'], scope: 'normal' });
    this.options.onUseStarted?.({ contentsId, site, kinds: ['screen'] });
  }

  /** Câmera e microfone que a página da aba começou a usar, nesta ordem (RF-PRM-04). */
  mediaCaptureOf(contentsId: number): MediaCaptureKind[] {
    const kinds = this.capturing.get(contentsId);
    if (!kinds) return [];
    return MEDIA_CAPTURE_KINDS.filter((kind) => kinds.has(kind));
  }

  /** Resolve com a decisão; se for preciso, mostra o diálogo e espera a resposta. */
  async request(request: PermissionRequest): Promise<boolean> {
    const granted = await this.decide(request);
    if (granted) {
      this.recordCapture(request);
      const site = siteOf(request.url);
      if (site !== null) {
        this.options.onUseStarted?.({ contentsId: request.contentsId, site, kinds: request.kinds });
      }
    }
    return granted;
  }

  private decide(request: PermissionRequest): Promise<boolean> {
    const site = siteOf(request.url);
    if (site === null || request.kinds.length === 0) return Promise.resolve(false);
    const verdict = this.verdict(site, request);
    if (verdict !== 'ask') return Promise.resolve(verdict === 'granted');

    return new Promise((resolve) => {
      const queue = this.pending.get(request.contentsId) ?? [];
      queue.push({
        id: this.nextPromptId++,
        contentsId: request.contentsId,
        site,
        kinds: [...request.kinds],
        canRemember: request.scope === 'normal',
        resolve,
      });
      this.pending.set(request.contentsId, queue);
      this.options.onChange();
    });
  }

  /** O pedido que a aba deve mostrar agora, se houver. */
  promptFor(contentsId: number | null): PermissionPrompt | null {
    const first = contentsId === null ? undefined : this.pending.get(contentsId)?.[0];
    if (!first) return null;
    const { id, site, kinds, canRemember } = first;
    return { id, site, kinds, canRemember };
  }

  /** Aplica a resposta do usuário ao diálogo. Ignora respostas a pedidos que já não existem. */
  async answer(promptId: number, answer: PermissionAnswer): Promise<void> {
    const prompt = [...this.pending.values()].flat().find(({ id }) => id === promptId);
    if (!prompt) return;
    this.removePending(prompt);

    // "Sempre" numa janela privada não existe; se chegar, vale como "desta vez".
    const remember = prompt.canRemember && (answer === 'allow-always' || answer === 'block');
    const granted = answer === 'allow-once' || answer === 'allow-always';
    if (granted && !remember) this.grantOnce(prompt);
    if (answer === 'block' && !remember) this.blockUntilNavigation(prompt);
    if (remember) {
      this.saved = rememberDecision(
        this.saved,
        prompt.site,
        prompt.kinds,
        granted ? 'allow' : 'block',
      );
    }
    prompt.resolve(granted);
    this.options.onChange();
    if (remember) await this.options.save(this.saved);
  }

  /**
   * A aba trocou de página ou fechou: pedidos pendentes são negados e as permissões "desta vez"
   * acabam.
   */
  resetTab(contentsId: number): void {
    const queue = this.pending.get(contentsId) ?? [];
    this.pending.delete(contentsId);
    this.grantedOnce.delete(contentsId);
    this.blockedOnce.delete(contentsId);
    const wasCapturing = this.capturing.delete(contentsId);
    for (const prompt of queue) prompt.resolve(false);
    this.options.onUsesEnded?.(contentsId);
    if (queue.length > 0 || wasCapturing) this.options.onChange();
  }

  /**
   * O Chromium pede câmera e microfone a cada `getUserMedia`: um pedido concedido é uma
   * captura que começou.
   */
  private recordCapture(request: PermissionRequest): void {
    const started = request.kinds.filter(isMediaCapture);
    if (started.length === 0) return;
    const kinds = this.capturing.get(request.contentsId) ?? new Set<MediaCaptureKind>();
    const before = kinds.size;
    for (const kind of started) kinds.add(kind);
    this.capturing.set(request.contentsId, kinds);
    if (kinds.size !== before) this.options.onChange();
  }

  private verdict(site: string, request: PermissionRequest) {
    const blocked = this.blockedOnce.get(request.contentsId);
    if (blocked?.site === site && request.kinds.some((kind) => blocked.kinds.has(kind))) {
      return 'blocked';
    }
    const once = this.grantedOnce.get(request.contentsId);
    return decidePermission({
      site,
      kinds: request.kinds,
      saved: this.saved,
      grantedOnce: once?.site === site ? once.kinds : new Set(),
      isPrivate: request.scope === 'private',
    });
  }

  private grantOnce(prompt: Pending): void {
    this.addTo(this.grantedOnce, prompt);
  }

  private blockUntilNavigation(prompt: Pending): void {
    this.addTo(this.blockedOnce, prompt);
  }

  private addTo(
    target: Map<number, { site: string; kinds: Set<PermissionKind> }>,
    prompt: Pending,
  ): void {
    const current = target.get(prompt.contentsId);
    const kinds = current?.site === prompt.site ? current.kinds : new Set<PermissionKind>();
    for (const kind of prompt.kinds) kinds.add(kind);
    target.set(prompt.contentsId, { site: prompt.site, kinds });
  }

  private removePending(prompt: Pending): void {
    const queue = (this.pending.get(prompt.contentsId) ?? []).filter(({ id }) => id !== prompt.id);
    if (queue.length > 0) this.pending.set(prompt.contentsId, queue);
    else this.pending.delete(prompt.contentsId);
  }
}
