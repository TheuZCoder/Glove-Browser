import { describe, expect, it } from 'vitest';
import { blockedBadge, protectionStatus } from './protection-status';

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

describe('blockedBadge', () => {
  it('mostra o total de bloqueios da página com a proteção ativa', () => {
    expect(blockedBadge('active', { ads: 3, trackers: 2 })).toBe('5');
  });

  it('esconde o número quando não há bloqueios', () => {
    expect(blockedBadge('active', { ads: 0, trackers: 0 })).toBeNull();
  });

  it.each(['disabled', 'unavailable', 'starting'] as const)(
    'CA-05: não mostra número com a proteção %s',
    (status) => {
      expect(blockedBadge(status, { ads: 3, trackers: 2 })).toBeNull();
    },
  );

  it('abrevia acima de 999', () => {
    expect(blockedBadge('active', { ads: 990, trackers: 10 })).toBe('999+');
  });
});
