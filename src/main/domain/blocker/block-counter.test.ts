import { describe, expect, it } from 'vitest';
import {
  countAfterNavigation,
  EMPTY_BLOCK_COUNT,
  recordBlock,
  totalBlocked,
} from './block-counter';

describe('block-counter', () => {
  it('soma bloqueios por categoria sem alterar o contador anterior', () => {
    const first = recordBlock(EMPTY_BLOCK_COUNT, 'ads');
    const second = recordBlock(first, 'trackers');
    expect(first).toEqual({ ads: 1, trackers: 0 });
    expect(second).toEqual({ ads: 1, trackers: 1 });
    expect(totalBlocked(second)).toBe(2);
  });

  it('CA-03: navegação no mesmo documento mantém a contagem', () => {
    const count = { ads: 3, trackers: 2 };
    expect(countAfterNavigation(count, { isSameDocument: true })).toBe(count);
  });

  it('CA-02: página nova zera a contagem', () => {
    expect(countAfterNavigation({ ads: 3, trackers: 2 }, { isSameDocument: false })).toEqual(
      EMPTY_BLOCK_COUNT,
    );
  });
});
