import type { OnHeadersReceivedListenerDetails } from 'electron';
import { describe, expect, it } from 'vitest';
import { announcedOnion, headerOf } from './onion-location';

const ONION = 'http://abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrstuv.onion/';

const details = (overrides: Partial<OnHeadersReceivedListenerDetails>) =>
  ({
    url: 'https://site.example/',
    resourceType: 'mainFrame',
    responseHeaders: { 'Onion-Location': [ONION] },
    ...overrides,
  }) as OnHeadersReceivedListenerDetails;

describe('Onion-Location (FEAT-116)', () => {
  it('lê o cabeçalho sem diferença de maiúsculas', () => {
    expect(headerOf({ 'ONION-location': ['x'] }, 'onion-location')).toBe('x');
    expect(headerOf(undefined, 'onion-location')).toBeUndefined();
  });

  it('só a página principal anuncia', () => {
    expect(announcedOnion(details({}))).toBe(ONION);
    expect(announcedOnion(details({ resourceType: 'subFrame' }))).toBeNull();
  });
});
