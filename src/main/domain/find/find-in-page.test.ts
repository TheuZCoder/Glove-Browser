import { describe, expect, it } from 'vitest';
import { planFind } from './find-in-page';

describe('planFind', () => {
  it('texto novo começa uma busca nova', () => {
    expect(planFind(null, 'glove', true)).toEqual({
      kind: 'search',
      text: 'glove',
      forward: true,
      newSession: true,
    });
    expect(planFind('glov', 'glove', true)).toMatchObject({ newSession: true });
  });

  it('o mesmo texto vai para o próximo ou o anterior', () => {
    expect(planFind('glove', 'glove', true)).toMatchObject({ newSession: false, forward: true });
    expect(planFind('glove', 'glove', false)).toMatchObject({ newSession: false, forward: false });
  });

  it('texto vazio encerra a busca', () => {
    expect(planFind('glove', '', true)).toEqual({ kind: 'stop' });
    expect(planFind(null, '', true)).toEqual({ kind: 'stop' });
  });
});
