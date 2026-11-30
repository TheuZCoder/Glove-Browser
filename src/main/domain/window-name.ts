import { siteOf } from './blocker/site';

/**
 * FEAT-114 (RF-PRV-30): `window.name` fica na aba quando ela muda de site, e rastreadores usam
 * isso para levar um identificador de um site ao outro sem cookies. O Firefox e o Safari apagam
 * ao trocar de site; o Chromium, não (conferido no Electron 45.5, pela barra e por link).
 *
 * Guarda o site do último documento de cada aba e diz se o novo documento é de outro site. O
 * primeiro documento da aba nunca apaga: o nome dado por `window.open(url, nome)` é do próprio
 * pedido, não um resto do site anterior.
 */
export class WindowNameSites {
  readonly #lastSite = new Map<number, string>();

  /** Registra o documento novo da aba; `true` se o nome deve ser apagado. */
  enter(contentsId: number, url: string): boolean {
    const site = siteOf(url);
    if (site === null) return false;
    const previous = this.#lastSite.get(contentsId);
    this.#lastSite.set(contentsId, site);
    return previous !== undefined && previous !== site;
  }

  forget(contentsId: number): void {
    this.#lastSite.delete(contentsId);
  }
}
