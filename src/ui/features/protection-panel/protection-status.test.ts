import { describe, expect, it } from 'vitest';
import { protectionStatus } from './protection-status';

describe('protectionStatus', () => {
  it.each([
    [{ enabled: false, ready: true, error: null }, 'disabled'],
    [{ enabled: true, ready: false, error: 'sem rede' }, 'unavailable'],
    [{ enabled: true, ready: true, error: null }, 'active'],
    [{ enabled: true, ready: false, error: null }, 'starting'],
  ] as const)('%o → %s', (blocker, expected) => {
    expect(protectionStatus(blocker)).toBe(expected);
  });
});
