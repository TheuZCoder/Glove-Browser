import { describe, expect, it } from 'vitest';
import {
  collectChanged,
  featuresOf,
  KnownFeatures,
  pendingCount,
  type ChangedElements,
  type FeatureElement,
  type FeatureMutation,
} from './dom-features';

type Attributes = { id?: string; class?: string; href?: string };

/** Elemento de mentira: conta quantas vezes a árvore dele foi percorrida. */
class FakeElement {
  readonly nodeType = 1;
  scans = 0;

  constructor(
    readonly nodeName: string,
    private readonly attributes: Attributes = {},
    private readonly descendants: FakeElement[] = [],
  ) {}

  get id(): string {
    return this.attributes.id ?? '';
  }

  get classList(): string[] {
    return (this.attributes.class ?? '').split(' ').filter(Boolean);
  }

  getAttribute(name: keyof Attributes): string | null {
    return this.attributes[name] ?? null;
  }

  querySelectorAll(): FeatureElement[] {
    this.scans += 1;
    return this.descendants;
  }
}

const empty = (): ChangedElements => ({ own: new Set(), trees: new Set() });
const attributeChange = (target: FakeElement): FeatureMutation => ({
  type: 'attributes',
  target,
  addedNodes: [],
});
const added = (...nodes: { nodeType: number; id?: string }[]): FeatureMutation => ({
  type: 'childList',
  target: { nodeType: 1 },
  addedNodes: nodes,
});

describe('elementos que mudaram (FEAT-145)', () => {
  it('CA-01: troca de classe lê só o elemento, não o que há dentro dele', () => {
    const child = new FakeElement('DIV', { class: 'filho' });
    const body = new FakeElement('BODY', { class: 'scrolled' }, [child]);
    const pending = empty();
    collectChanged([attributeChange(body)], pending);

    const found = featuresOf(pending);

    expect([...found.classes]).toEqual(['scrolled']);
    expect(body.scans).toBe(0);
  });

  it('CA-02: nó novo é lido com tudo o que veio dentro', () => {
    const ad = new FakeElement('DIV', { id: 'x', class: 'ad-slot', href: '/a' });
    const section = new FakeElement('SECTION', { class: 'bloco' }, [ad]);
    const pending = empty();
    collectChanged([added(section)], pending);

    const found = featuresOf(pending);

    expect([...found.classes]).toEqual(['bloco', 'ad-slot']);
    expect([...found.ids]).toEqual(['x']);
    expect([...found.hrefs]).toEqual(['/a']);
    expect(section.scans).toBe(1);
  });

  it('ignora texto, o script do Ghostery e tags que não recebem CSS', () => {
    const script = new FakeElement('SCRIPT', { class: 'nao' });
    const ghostery = new FakeElement('SCRIPT', { id: 'ghostery-adblocker-script' });
    const pending = empty();
    collectChanged(
      [added({ nodeType: 3 }, ghostery, script), attributeChange(script), attributeChange(script)],
      pending,
    );

    expect(pendingCount(pending)).toBe(2);
    expect([...featuresOf(pending).classes]).toEqual([]);
  });

  it('conta o mesmo elemento uma vez só no lote', () => {
    const player = new FakeElement('DIV', { class: 'player autohide' });
    const pending = empty();
    collectChanged([attributeChange(player), attributeChange(player)], pending);

    expect(pendingCount(pending)).toBe(1);
  });
});

describe('o que já foi pedido', () => {
  it('CA-03: cada id, classe ou link vai ao Glove uma vez só', () => {
    const known = new KnownFeatures();
    const first = known.pickNew({
      ids: new Set(['a']),
      classes: new Set(['ad-slot', 'card']),
      hrefs: new Set(),
    });
    const again = known.pickNew({
      ids: new Set(['a']),
      classes: new Set(['card', 'novo']),
      hrefs: new Set(['/x']),
    });

    expect(first).toEqual({ ids: ['a'], classes: ['ad-slot', 'card'], hrefs: [] });
    expect(again).toEqual({ ids: [], classes: ['novo'], hrefs: ['/x'] });
  });

  it('nada novo: não pede nada', () => {
    const known = new KnownFeatures();
    known.pickNew({ ids: new Set(), classes: new Set(['card']), hrefs: new Set() });

    expect(known.pickNew({ ids: new Set(), classes: new Set(['card']), hrefs: new Set() })).toBe(
      null,
    );
  });
});
