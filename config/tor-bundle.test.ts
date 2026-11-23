import { describe, expect, it } from 'vitest';
import {
  isSignedByTorProject,
  latestTorBundleVersion,
  TOR_SIGNING_KEY_FINGERPRINT,
  torBundlePlatform,
  torBundleUrls,
  validSignatureKeys,
} from './tor-bundle';

describe('pacote do tor (FEAT-035)', () => {
  it('escolhe a plataforma da D-03', () => {
    expect(torBundlePlatform('linux', 'x64')).toBe('linux-x86_64');
    expect(torBundlePlatform('win32', 'x64')).toBe('windows-x86_64');
    expect(torBundlePlatform('darwin', 'arm64')).toBeNull();
    expect(torBundlePlatform('linux', 'arm64')).toBeNull();
  });

  it('monta as URLs do pacote e da assinatura', () => {
    expect(torBundleUrls('14.5.9', 'linux-x86_64')).toEqual({
      archive:
        'https://dist.torproject.org/torbrowser/14.5.9/tor-expert-bundle-linux-x86_64-14.5.9.tar.gz',
      signature:
        'https://dist.torproject.org/torbrowser/14.5.9/tor-expert-bundle-linux-x86_64-14.5.9.tar.gz.asc',
    });
  });

  it.each(['15.0a1', '../14.5', '14', '14.5.9/x', ''])('recusa a versão %j', (version) => {
    expect(() => torBundleUrls(version, 'windows-x86_64')).toThrow('Versão do Tor inválida');
  });

  it('lê a versão estável do downloads.json', () => {
    expect(latestTorBundleVersion({ version: '14.5.9', downloads: {} })).toBe('14.5.9');
    expect(() => latestTorBundleVersion({ version: '15.0a2' })).toThrow();
    expect(() => latestTorBundleVersion(null)).toThrow();
  });

  it('só aceita assinatura válida da chave do Tor Project', () => {
    const sub = 'A'.repeat(40);
    const valid = `[GNUPG:] NEWSIG\n[GNUPG:] GOODSIG 4E2C6E8793298290 Tor Browser Developers\n[GNUPG:] VALIDSIG ${sub} 2026-11-01 1793500000 0 4 0 1 10 00 ${TOR_SIGNING_KEY_FINGERPRINT}\n`;
    expect(validSignatureKeys(valid)).toEqual([TOR_SIGNING_KEY_FINGERPRINT]);
    expect(isSignedByTorProject(valid)).toBe(true);

    const otherKey = valid.replace(TOR_SIGNING_KEY_FINGERPRINT, 'B'.repeat(40));
    expect(isSignedByTorProject(otherKey)).toBe(false);
    // `GOODSIG` sem `VALIDSIG` (chave expirada ou revogada) não basta.
    expect(
      isSignedByTorProject('[GNUPG:] GOODSIG 4E2C6E8793298290 Tor\n[GNUPG:] EXPKEYSIG x'),
    ).toBe(false);
  });
});
