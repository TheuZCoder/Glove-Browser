/**
 * "Esconder este elemento" (FEAT-094): monta, a partir do elemento clicado, a regra cosmética
 * `site##seletor` que entra nas listas pessoais (FEAT-032). Regras puras; quem lê a página
 * descreve o elemento e os pais dele.
 */

/** Um elemento do caminho, do clicado para cima. */
export type ElementStep = {
  tag: string;
  id: string;
  classes: readonly string[];
  /** Posição entre os irmãos com a mesma tag, a partir de 1. */
  nthOfType: number;
};

/** Quantos níveis o seletor sobe, no máximo; mais que isso quebra quando a página muda. */
export const MAX_SELECTOR_DEPTH = 4;
const MAX_CLASSES = 2;
/** Classes e ids que parecem gerados (hash, número longo) mudam a cada versão do site. */
const STABLE_NAME = /^[A-Za-z][\w-]{0,40}$/;
const GENERATED = /\d{3,}|[a-z]+\d+[a-z]+\d|^css-|^sc-|^jsx-/i;
const TAG = /^[a-z][a-z0-9-]*$/;

function isStable(name: string): boolean {
  return STABLE_NAME.test(name) && !GENERATED.test(name);
}

/** Um nível do seletor e se ele já basta sozinho (um id). */
function stepSelector(step: ElementStep): { selector: string; unique: boolean } | null {
  const tag = step.tag.toLowerCase();
  if (!TAG.test(tag)) return null;
  if (step.id !== '' && isStable(step.id)) return { selector: `#${step.id}`, unique: true };
  const classes = step.classes.filter(isStable).slice(0, MAX_CLASSES);
  if (classes.length > 0) return { selector: `${tag}.${classes.join('.')}`, unique: false };
  return { selector: `${tag}:nth-of-type(${String(step.nthOfType)})`, unique: false };
}

/**
 * O seletor mais curto que aponta o elemento: para no primeiro id estável e sobe no máximo
 * `MAX_SELECTOR_DEPTH` níveis. `null` se o caminho é vazio ou estranho (`html`, `body`).
 */
export function selectorFor(path: readonly ElementStep[]): string | null {
  const first = path[0];
  if (!first || ['html', 'body', 'head'].includes(first.tag.toLowerCase())) return null;
  const parts: string[] = [];
  for (const step of path.slice(0, MAX_SELECTOR_DEPTH)) {
    if (['html', 'body'].includes(step.tag.toLowerCase())) break;
    const part = stepSelector(step);
    if (!part) return null;
    parts.unshift(part.selector);
    if (part.unique) break;
  }
  return parts.join(' > ');
}

/** A regra que esconde o elemento só neste host. */
export function hideRuleFor(host: string, selector: string): string {
  return `${host}##${selector}`;
}

/** As regras pessoais com a nova no fim, sem repetir uma que já está lá. */
export function withRule(rules: string, rule: string): string {
  const lines = rules.split('\n').map((line) => line.trim());
  if (lines.includes(rule)) return rules;
  return rules.trim() === '' ? rule : `${rules.replace(/\s+$/, '')}\n${rule}`;
}
