import { describe, expect, it } from 'vitest';
import { blockedBadge, protectionStatus, showsSiteSwitch } from './protection-status';

describe('protectionStatus', () => {
  it.each([
    [{ enabled: false, ready: true, error: null }, 'disabled'],
    [{ enabled: true, ready: false, error: 'sem rede' }, 'unavailable'],
    [{ enabled: true, ready: true, error: null }, 'active'],
    [{ enabled: true, ready: false, error: null }, 'starting'],
  ] as const)('%o → %s', (blocker, expected) => {
    expect(protectionStatus(blocker)).toBe(expected);
  });

  it('mostra "Liberado" no site com exceção e "Protegido" nos outros (FEAT-002)', () => {
    const blocker = { enabled: true, ready: true, error: null, exceptions: ['example.com'] };
    expect(protectionStatus(blocker, 'example.com')).toBe('allowed');
    expect(protectionStatus(blocker, 'other.org')).toBe('active');
    expect(protectionStatus({ ...blocker, enabled: false }, 'example.com')).toBe('disabled');
  });
});

describe('showsSiteSwitch', () => {
  it('aparece com a proteção ligada numa página', () => {
    expect(showsSiteSwitch({ enabled: true }, 'example.com')).toBe(true);
  });

  it('CA-06: some com a proteção global desligada ou sem página', () => {
    expect(showsSiteSwitch({ enabled: false }, 'example.com')).toBe(false);
    expect(showsSiteSwitch({ enabled: true }, null)).toBe(false);
  });
});

describe('blockedBadge', () => {
  it('mostra o total de bloqueios da página com a proteção ativa', () => {
    expect(blockedBadge('active', { ads: 3, trackers: 2 })).toBe('5');
  });

  it('esconde o número quando não há bloqueios', () => {
    expect(blockedBadge('active', { ads: 0, trackers: 0 })).toBeNull();
  });

  it.each(['disabled', 'allowed', 'unavailable', 'starting'] as const)(
    'CA-05: não mostra número com a proteção %s',
    (status) => {
      expect(blockedBadge(status, { ads: 3, trackers: 2 })).toBeNull();
    },
  );

  it('abrevia acima de 999', () => {
    expect(blockedBadge('active', { ads: 990, trackers: 10 })).toBe('999+');
  });
});
