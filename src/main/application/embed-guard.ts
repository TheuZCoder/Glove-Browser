import type { BlockedEmbed } from '../../contracts/embeds';
import { MAX_EMBED_URL } from '../../contracts/embeds';
import { siteOf } from '../domain/blocker/site';
import { embedServiceOf, loadLabel } from '../domain/embeds/embed-services';

export type EmbedGuardDependencies = {
  /** A proteção vale na página da aba (bloqueador ligado, site sem exceção). */
  protects: (contentsId: number, pageUrl: string) => boolean;
  /** O endereço da página do conteúdo, ou `null` se ele não existe mais. */
  pageUrlOf: (contentsId: number) => string | null;
  /** Conta à página que o quadro parou, para ela pôr o botão no lugar. */
  notify: (contentsId: number, embed: BlockedEmbed) => void;
};

const withoutScheme = (url: string) => url.replace(/^https?:/i, '');

export type EmbedRequest = { webContentsId?: number; url: string; resourceType: string };

/**
 * Incorporados só ao clicar (FEAT-121): o quadro de um serviço da lista não sai enquanto o
 * usuário não clicar. Vale onde a proteção vale; o próprio site do serviço carrega os dele.
 */
export class EmbedGuard {
  /**
   * Endereços liberados por um clique, por conteúdo, sem o esquema (o `http:` pode virar `https:`
   * no caminho). Valem até a página trocar de documento.
   */
  private readonly allowed = new Map<number, Set<string>>();

  constructor(private readonly deps: EmbedGuardDependencies) {}

  /** `true` cancela o pedido. Só olha quadros (`subFrame`); página nova esquece as liberações. */
  inspect({ webContentsId, url, resourceType }: EmbedRequest): boolean {
    if (webContentsId === undefined) return false;
    if (resourceType === 'mainFrame') this.forget(webContentsId);
    if (resourceType !== 'subFrame') return false;
    const service = embedServiceOf(url);
    if (!service) return false;
    const pageUrl = this.deps.pageUrlOf(webContentsId);
    if (pageUrl === null || !this.deps.protects(webContentsId, pageUrl)) return false;
    if (siteOf(pageUrl) === siteOf(url)) return false;
    if (this.allowed.get(webContentsId)?.has(withoutScheme(url))) return false;
    this.deps.notify(webContentsId, { url, label: loadLabel(service), service: service.name });
    return true;
  }

  /** O usuário clicou: este endereço passa nesta página (até ela trocar). `false` se não é da lista. */
  allow(contentsId: number, url: string): boolean {
    if (url.length > MAX_EMBED_URL || embedServiceOf(url) === null) return false;
    let urls = this.allowed.get(contentsId);
    if (!urls) {
      urls = new Set();
      this.allowed.set(contentsId, urls);
    }
    urls.add(withoutScheme(url));
    return true;
  }

  /** O conteúdo fechou. */
  forget(contentsId: number): void {
    this.allowed.delete(contentsId);
  }
}
