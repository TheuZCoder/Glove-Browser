import { describe, expect, it } from 'vitest';
import { hideRuleFor, selectorFor, withRule, type ElementStep } from './hide-element';

const step = (tag: string, extra: Partial<ElementStep> = {}): ElementStep => ({
  tag,
  id: '',
  classes: [],
  nthOfType: 1,
  ...extra,
});

describe('selectorFor (FEAT-094)', () => {
  it('para no primeiro id estável', () => {
    expect(
      selectorFor([step('div', { classes: ['banner'] }), step('aside', { id: 'lateral' })]),
    ).toBe('#lateral > div.banner');
    expect(selectorFor([step('div', { id: 'promo' })])).toBe('#promo');
  });

  it('usa até duas classes estáveis e ignora as geradas', () => {
    expect(selectorFor([step('div', { classes: ['css-1x2y3z', 'ad', 'box', 'extra'] })])).toBe(
      'div.ad.box',
    );
  });

  it('sem classe nem id, usa a posição entre os irmãos', () => {
    expect(selectorFor([step('p', { nthOfType: 3 }), step('section', { id: 'texto' })])).toBe(
      '#texto > p:nth-of-type(3)',
    );
  });

  it('sobe no máximo 4 níveis e para no body', () => {
    const path = [step('a'), step('li'), step('ul'), step('nav'), step('header'), step('body')];
    expect(selectorFor(path)).toBe(
      'nav:nth-of-type(1) > ul:nth-of-type(1) > li:nth-of-type(1) > a:nth-of-type(1)',
    );
    expect(selectorFor([step('div', { classes: ['x'] }), step('body')])).toBe('div.x');
  });

  it('recusa body, caminho vazio e tag estranha', () => {
    expect(selectorFor([step('body')])).toBeNull();
    expect(selectorFor([])).toBeNull();
    expect(selectorFor([step('div"]{}')])).toBeNull();
  });

  it('id que parece gerado não vale como id', () => {
    expect(selectorFor([step('div', { id: 'ember1234', classes: ['card'] })])).toBe('div.card');
  });
});

describe('regra pessoal', () => {
  it('monta a regra do host', () => {
    expect(hideRuleFor('www.exemplo.com', 'div.ad')).toBe('www.exemplo.com##div.ad');
  });

  it('põe a regra no fim, sem repetir', () => {
    expect(withRule('', 'a.com##x')).toBe('a.com##x');
    expect(withRule('! minhas\nb.com##y\n', 'a.com##x')).toBe('! minhas\nb.com##y\na.com##x');
    expect(withRule('a.com##x', 'a.com##x')).toBe('a.com##x');
  });
});
