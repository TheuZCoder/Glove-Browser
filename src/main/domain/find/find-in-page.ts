/**
 * Regra da busca na página (FEAT-010, RF-NAV-07): decide se o texto pedido começa uma busca
 * nova, continua a atual (próxima/anterior) ou encerra a busca.
 */

export type FindStep =
  | { readonly kind: 'stop' }
  | {
      readonly kind: 'search';
      readonly text: string;
      readonly forward: boolean;
      /** Texto diferente do atual: o Chromium recomeça a contagem do primeiro resultado. */
      readonly newSession: boolean;
    };

/** `current` é o texto buscado agora na aba, ou `null` se não há busca. */
export function planFind(current: string | null, text: string, forward: boolean): FindStep {
  if (text === '') return { kind: 'stop' };
  return { kind: 'search', text, forward, newSession: text !== current };
}
