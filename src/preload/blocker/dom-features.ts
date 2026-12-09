/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import type { CosmeticFeatures } from '../../contracts/cosmetic-filters';

/**
 * Ids, classes e links que mudaram no DOM, para o CSS cosmético por elemento (BUG-004, FEAT-145).
 *
 * O `DOMMonitor` do Ghostery relia, a cada troca de `class`, `id` ou `href`, o elemento e **tudo o
 * que há dentro dele** (`querySelectorAll`). Um site que troca a classe do `<body>` ao rolar, ou
 * de um player ao esconder os controles, fazia a página inteira ser relida várias vezes por
 * segundo. Uma troca de atributo só muda o próprio elemento: só ele é lido. Nó novo continua lido
 * com tudo o que veio dentro.
 */

/** Tags que o Ghostery ignora: não recebem CSS cosmético. */
const IGNORED_TAGS = new Set(['br', 'head', 'link', 'meta', 'script', 'style', 's']);
/** Os descendentes de um nó novo que podem ter algo a esconder (o mesmo seletor do Ghostery). */
const FEATURE_DESCENDANTS =
  '[id]:not(html):not(body),[class]:not(html):not(body),[href]:not(html):not(body)';
/** O `<script>` que o Ghostery injeta; nunca é novidade. */
const GHOSTERY_SCRIPT_ID = 'ghostery-adblocker-script';
const ELEMENT_NODE = 1;

/** O que é lido de um elemento; o resto do `Element` não importa aqui. */
export type FeatureElement = Pick<Element, 'nodeName' | 'getAttribute'> & {
  classList: Iterable<string>;
};

/** O que é lido de um nó novo: ele e os descendentes que têm id, classe ou link. */
export type FeatureRoot = FeatureElement & {
  querySelectorAll(selectors: string): Iterable<FeatureElement>;
};

type MutationNode = { nodeType: number; id?: string };
/** A parte de um `MutationRecord` que importa. */
export type FeatureMutation = {
  type: string;
  target: MutationNode;
  addedNodes: Iterable<MutationNode>;
};

/** Os elementos a ler: os que mudaram um atributo (sozinhos) e os nós novos (com o que há dentro). */
export type ChangedElements = { own: Set<FeatureElement>; trees: Set<FeatureRoot> };

/** Como no DOM: `nodeType` 1 é um `Element`, que tem tudo o que é lido aqui. */
function isElement(node: MutationNode): node is MutationNode & FeatureRoot {
  return node.nodeType === ELEMENT_NODE;
}

/** Junta as mudanças de um lote do `MutationObserver` em `into`. */
export function collectChanged(mutations: Iterable<FeatureMutation>, into: ChangedElements): void {
  for (const mutation of mutations) {
    if (mutation.type === 'attributes') {
      if (isElement(mutation.target)) into.own.add(mutation.target);
      continue;
    }
    for (const node of mutation.addedNodes) {
      if (isElement(node) && node.id !== GHOSTERY_SCRIPT_ID) {
        into.trees.add(node);
      }
    }
  }
}

/** Quantos elementos estão esperando para ser lidos. */
export function pendingCount({ own, trees }: ChangedElements): number {
  return own.size + trees.size;
}

type FeatureSets = { ids: Set<string>; classes: Set<string>; hrefs: Set<string> };

function readElement(element: FeatureElement, into: FeatureSets): void {
  if (IGNORED_TAGS.has(element.nodeName.toLowerCase())) return;
  const id = element.getAttribute('id');
  if (id !== null) into.ids.add(id);
  for (const name of element.classList) into.classes.add(name);
  const href = element.getAttribute('href');
  if (href !== null) into.hrefs.add(href);
}

/** Ids, classes e links dos elementos que mudaram, sem repetir. */
export function featuresOf({ own, trees }: ChangedElements): FeatureSets {
  const found: FeatureSets = { ids: new Set(), classes: new Set(), hrefs: new Set() };
  for (const element of own) readElement(element, found);
  for (const root of trees) {
    readElement(root, found);
    for (const element of root.querySelectorAll(FEATURE_DESCENDANTS)) readElement(element, found);
  }
  return found;
}

function unseen(values: Set<string>, known: Set<string>): string[] {
  const fresh: string[] = [];
  for (const value of values) {
    if (known.has(value)) continue;
    known.add(value);
    fresh.push(value);
  }
  return fresh;
}

/** O que já foi pedido ao Glove nesta página; cada id, classe ou link vai uma vez só. */
export class KnownFeatures {
  private readonly ids = new Set<string>();
  private readonly classes = new Set<string>();
  private readonly hrefs = new Set<string>();

  /** Só o que ainda não foi pedido; `null` se nada é novo. */
  pickNew(found: FeatureSets): CosmeticFeatures | null {
    const ids = unseen(found.ids, this.ids);
    const classes = unseen(found.classes, this.classes);
    const hrefs = unseen(found.hrefs, this.hrefs);
    return ids.length + classes.length + hrefs.length > 0 ? { ids, classes, hrefs } : null;
  }
}
