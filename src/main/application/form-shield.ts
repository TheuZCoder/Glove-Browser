import { siteOf } from '../domain/blocker/site';
import {
  carriesSecret,
  isSecret,
  MAX_SECRETS,
  needlesOf,
  type Hasher,
  type Needles,
  type TypedField,
} from '../domain/form-shield/form-leak';

export type FormShieldDependencies = {
  hash: Hasher;
  /** A proteção vale nesta página do conteúdo: bloqueador ligado e site sem exceção. */
  protects: (contentsId: number, pageUrl: string) => boolean;
  /** Passa (ou deixa de passar) os pedidos do conteúdo por `inspect`. */
  watch: (contentsId: number, watching: boolean) => void;
  /** Um pedido levaria o que foi digitado a outro site, e foi cancelado. */
  onLeakBlocked: (contentsId: number, destinationSite: string) => void;
};

type GuardedPage = { site: string; needles: Needles[] };

/**
 * Escudo de formulário (FEAT-055, RF-PRV-17). Guarda, só na memória, o que o usuário digitou em
 * senhas e e-mails de cada página até ele enviar o formulário. Nesse meio-tempo, um pedido a
 * outro site com esse texto (ou um hash dele) é cancelado: é o vazamento que o estudo Leaky
 * Forms (USENIX Security 2022) achou em milhares de sites. Sem nada digitado, nenhum pedido
 * passa por aqui.
 */
export class FormShield {
  private readonly pages = new Map<number, GuardedPage>();

  constructor(private readonly deps: FormShieldDependencies) {}

  /** A página informou os campos sensíveis como estão agora. */
  typed(contentsId: number, pageUrl: string, fields: readonly TypedField[]): void {
    const site = siteOf(pageUrl);
    const secrets = fields.filter(isSecret).slice(0, MAX_SECRETS);
    if (site === null || secrets.length === 0 || !this.deps.protects(contentsId, pageUrl)) {
      this.forget(contentsId);
      return;
    }
    const needles = secrets.map(({ value }) => needlesOf(value, this.deps.hash));
    if (!this.pages.has(contentsId)) this.deps.watch(contentsId, true);
    this.pages.set(contentsId, { site, needles });
  }

  /** O usuário enviou (clicou num botão ou apertou Enter): o que vier agora é pedido dele. */
  submitted(contentsId: number): void {
    this.forget(contentsId);
  }

  /** A página trocou de documento ou fechou. */
  forget(contentsId: number): void {
    if (!this.pages.delete(contentsId)) return;
    this.deps.watch(contentsId, false);
  }

  /** `true` se o pedido levaria um segredo a outro site; quem chama o cancela. */
  inspect(contentsId: number, url: string, body: string): boolean {
    const page = this.pages.get(contentsId);
    if (!page) return false;
    const destination = siteOf(url);
    if (destination === null || destination === page.site) return false;
    if (!carriesSecret(body === '' ? url : `${url}\n${body}`, page.needles)) return false;
    this.deps.onLeakBlocked(contentsId, destination);
    return true;
  }
}
