import { describe, expect, it } from 'vitest';
import { isFingerprinter, learnedRule } from './fingerprint-judge';

describe('detector de fingerprinting (FEAT-057)', () => {
  it('CA-03: aprende quem junta duas técnicas, nunca captcha nem antifraude', () => {
    expect(isFingerprinter('fp.test', new Set(['canvas']))).toBe(false);
    expect(isFingerprinter('fp.test', new Set(['canvas', 'audio']))).toBe(true);
    expect(isFingerprinter('hcaptcha.com', new Set(['canvas', 'webgl', 'audio']))).toBe(false);
  });

  it('bloqueia o domínio só como terceiro', () => {
    expect(learnedRule('fp.test')).toBe('||fp.test^$third-party');
  });
});
