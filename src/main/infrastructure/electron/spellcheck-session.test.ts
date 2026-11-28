import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { NO_DICTIONARY_DOWNLOADS_URL } from '../../domain/spellcheck/spellcheck';
import { applySpellcheck } from './session-hardening';

function spellSession() {
  const fake = {
    availableSpellCheckerLanguages: ['en-US', 'pt-BR'],
    setSpellCheckerEnabled: vi.fn(),
    setSpellCheckerLanguages: vi.fn(),
    setSpellCheckerDictionaryDownloadURL: vi.fn(),
  };
  return { fake, session: fake as unknown as Session };
}

const languages = () => ['pt-BR'];

describe('corretor ortográfico na sessão (FEAT-099)', () => {
  it('no Windows liga com o idioma do sistema e nunca baixa do Google', () => {
    const { fake, session } = spellSession();
    applySpellcheck(session, true, { platform: 'win32', preferredLanguages: languages });
    expect(fake.setSpellCheckerDictionaryDownloadURL).toHaveBeenCalledWith(
      NO_DICTIONARY_DOWNLOADS_URL,
    );
    expect(fake.setSpellCheckerLanguages).toHaveBeenCalledWith(['pt-BR']);
    expect(fake.setSpellCheckerEnabled).toHaveBeenLastCalledWith(true);
  });

  it('no macOS deixa o idioma com o sistema', () => {
    const { fake, session } = spellSession();
    applySpellcheck(session, true, { platform: 'darwin', preferredLanguages: languages });
    expect(fake.setSpellCheckerLanguages).not.toHaveBeenCalled();
    expect(fake.setSpellCheckerEnabled).toHaveBeenLastCalledWith(true);
  });

  it('desligado, ou no Linux mesmo ligado, fica sem corretor e sem idiomas (RF-PRV-08)', () => {
    for (const [enabled, platform] of [
      [false, 'win32'],
      [true, 'linux'],
    ] as const) {
      const { fake, session } = spellSession();
      const preferredLanguages = vi.fn(languages);
      applySpellcheck(session, enabled, { platform, preferredLanguages });
      expect(fake.setSpellCheckerEnabled).toHaveBeenLastCalledWith(false);
      expect(fake.setSpellCheckerLanguages).toHaveBeenLastCalledWith([]);
      expect(fake.setSpellCheckerDictionaryDownloadURL).not.toHaveBeenCalled();
      expect(preferredLanguages).not.toHaveBeenCalled();
    }
  });
});
