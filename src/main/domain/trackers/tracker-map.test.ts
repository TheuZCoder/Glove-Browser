import { describe, expect, it } from 'vitest';
import { addToReceipt, RECEIPT_LIMIT, sightingOf } from './tracker-map';

describe('quem te segue (FEAT-056)', () => {
  it('só conta pedido barrado que ia para outro site', () => {
    expect(sightingOf('https://px.rastreio.test/p.gif', 'https://www.jornal.test/a')).toEqual({
      tracker: 'rastreio.test',
      site: 'jornal.test',
    });
    expect(sightingOf('https://ads.jornal.test/x.js', 'https://jornal.test/')).toBeNull();
    expect(sightingOf('https://rastreio.test/', null)).toBeNull();
  });

  it('o recibo soma por domínio, o maior em cima, com limite', () => {
    let receipt = addToReceipt([], 'a.test');
    receipt = addToReceipt(receipt, 'b.test');
    receipt = addToReceipt(receipt, 'b.test');
    expect(receipt).toEqual([
      { site: 'b.test', count: 2 },
      { site: 'a.test', count: 1 },
    ]);
    for (let index = 0; index < 20; index++) receipt = addToReceipt(receipt, `s${index}.test`);
    expect(receipt).toHaveLength(RECEIPT_LIMIT);
    expect(receipt[0]).toEqual({ site: 'b.test', count: 2 });
  });
});
