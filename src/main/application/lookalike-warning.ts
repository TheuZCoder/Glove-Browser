import type { LookalikeHost } from '../../contracts/browser-state';
import { lookalikeHostOf } from '../domain/lookalike-host/lookalike-host';

/** Uma página guardada: do histórico, dos favoritos (pastas têm `url` nulo) ou das sugestões. */
type StoredPage = { url: string | null };

/**
 * Marca o disfarce do domínio (FEAT-100) numa página guardada, para a UI trocar o endereço pelo
 * aviso. Sem disfarce, devolve o mesmo objeto: endereço ASCII sem `xn--` sai no primeiro teste.
 */
export function withLookalikeWarning<T extends StoredPage>(
  page: T,
): T & { lookalike?: LookalikeHost } {
  const lookalike = page.url === null ? null : lookalikeHostOf(page.url);
  return lookalike ? { ...page, lookalike } : page;
}
