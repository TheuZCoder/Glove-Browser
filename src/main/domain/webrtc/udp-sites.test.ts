import { describe, expect, it } from 'vitest';
import { webRtcPolicyFor, type WebRtcContext } from './udp-sites';

const listed: WebRtcContext = {
  site: 'discord.com',
  udpSites: ['discord.com'],
  normalWindow: true,
  proxied: false,
};

describe('webRtcPolicyFor (FEAT-163)', () => {
  it('CA-01: site da lista, janela normal sem proxy: UDP pela interface pública', () => {
    expect(webRtcPolicyFor(listed)).toBe('default_public_interface_only');
  });

  it('CA-02: fora da lista, como antes: UDP só por proxy', () => {
    expect(webRtcPolicyFor({ ...listed, site: 'outro.com' })).toBe('disable_non_proxied_udp');
    expect(webRtcPolicyFor({ ...listed, site: null })).toBe('disable_non_proxied_udp');
  });

  it('CA-03: janela privada, Tor ou com proxy nunca liberam', () => {
    expect(webRtcPolicyFor({ ...listed, normalWindow: false })).toBe('disable_non_proxied_udp');
    expect(webRtcPolicyFor({ ...listed, proxied: true })).toBe('disable_non_proxied_udp');
  });
});
