import { adsAndTrackingLists } from '@ghostery/adblocker-electron';
import { describe, expect, it } from 'vitest';
import { MAIN_FILTER_LISTS } from './filter-lists';

describe('MAIN_FILTER_LISTS', () => {
  it('RF-ADB-09: anúncios e rastreadores, mais a lista de avisos de cookies do uBlock', () => {
    expect(MAIN_FILTER_LISTS.slice(0, adsAndTrackingLists.length)).toEqual(adsAndTrackingLists);
    expect(MAIN_FILTER_LISTS.at(-1)).toMatch(/\/ublock-origin\/annoyances-cookies\.txt$/);
  });

  it('não leva a EasyList Cookie, que custa memória a mais (FEAT-079 §10)', () => {
    expect(MAIN_FILTER_LISTS.some((url) => url.includes('easylist-cookie'))).toBe(false);
  });
});
