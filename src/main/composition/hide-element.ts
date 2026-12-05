import type { BrowserWindow, WebContents } from 'electron';
import type { CustomFiltersService } from '../application/custom-filters-service';
import { hideRuleFor, selectorFor, withRule } from '../domain/hide-element/hide-element';
import { confirmHideRule, elementPathAt } from '../infrastructure/electron/page-element';

export type HideElementDeps = {
  customFilters: Pick<CustomFiltersService, 'get' | 'setRules'>;
  logger: { warn: (message: string) => void };
  /** Lê o elemento e pergunta; trocáveis no teste. */
  elementPathAt?: typeof elementPathAt;
  confirm?: typeof confirmHideRule;
};

/**
 * "Esconder este elemento" (FEAT-094): monta a regra `host##seletor`, mostra para o usuário
 * confirmar e grava nas regras pessoais (FEAT-032). A página esconde na hora; as próximas, pelo
 * bloqueio cosmético que já existe. Devolve se gravou.
 */
export async function hideElement(
  window: BrowserWindow,
  page: WebContents,
  point: { x: number; y: number },
  deps: HideElementDeps,
): Promise<boolean> {
  const path = await (deps.elementPathAt ?? elementPathAt)(page, point.x, point.y);
  const selector = selectorFor(path);
  if (selector === null || page.isDestroyed()) return false;
  const host = new URL(page.getURL()).hostname;
  const rule = hideRuleFor(host, selector);
  if (!(await (deps.confirm ?? confirmHideRule)(window, rule))) return false;
  try {
    await deps.customFilters.setRules(withRule(deps.customFilters.get().rules, rule));
  } catch {
    // O motor recusou o seletor, ou a lista ficaria grande demais: nada muda na página.
    deps.logger.warn('Glove: a regra para esconder o elemento não foi aceita.');
    return false;
  }
  if (!page.isDestroyed()) await page.insertCSS(`${selector} { display: none !important; }`);
  return true;
}
