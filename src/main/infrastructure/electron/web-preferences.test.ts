import { describe, expect, it } from 'vitest';
import { spellcheckAvailable } from '../../domain/spellcheck/spellcheck';
import { tabWebPreferences, uiWebPreferences } from './web-preferences';

const REQUIRED = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webSecurity: true,
  allowRunningInsecureContent: false,
  webviewTag: false,
};

describe('webPreferences', () => {
  it('abas web nascem isoladas, sem Node e sem preload', () => {
    const preferences = tabWebPreferences('persist:teste');
    expect(preferences).toMatchObject({ ...REQUIRED, partition: 'persist:teste' });
    // Só onde o sistema tem corretor (FEAT-099): no Windows e no macOS sim, no Linux não.
    expect(preferences.spellcheck).toBe(spellcheckAvailable(process.platform));
    expect(preferences.preload).toBeUndefined();
    expect(preferences.nodeIntegrationInSubFrames).toBe(false);
    expect(preferences.backgroundThrottling).toBe(true);
  });

  it('RF-RES-12: som só depois de um gesto na página (FEAT-078)', () => {
    expect(tabWebPreferences('persist:teste').autoplayPolicy).toBe(
      'document-user-activation-required',
    );
  });

  it('a UI do navegador tem as mesmas proteções e só o preload a mais', () => {
    expect(uiWebPreferences('/app/preload.js')).toMatchObject({
      ...REQUIRED,
      spellcheck: false,
      preload: '/app/preload.js',
    });
  });
});
