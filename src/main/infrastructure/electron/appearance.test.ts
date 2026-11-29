import { describe, expect, it } from 'vitest';
import type { Appearance } from '../../../contracts/settings';
import { applyAppearance, blinkSettings, windowBackground } from './appearance';

describe('aparência (FEAT-065)', () => {
  it('passa a escolha para o tema nativo, que vale para a UI e os sites', () => {
    const theme: { themeSource: Appearance } = { themeSource: 'system' };
    applyAppearance(theme, 'light');
    expect(theme.themeSource).toBe('light');
    applyAppearance(theme, 'system');
    expect(theme.themeSource).toBe('system');
  });

  it('a janela privada fica sempre escura; a normal segue o tema', () => {
    expect(windowBackground(true, false)).toBe(windowBackground(true, true));
    expect(windowBackground(false, true)).toBe('#10141e');
    expect(windowBackground(false, false)).toBe('#eff1f6');
  });

  it('CA-05: o escuro forçado vai na mesma opção que já desliga o prefetch de DNS', () => {
    expect(blinkSettings({ forceDarkPages: false })).toBe(
      'dnsPrefetchingEnabled=false,hyperlinkAuditingEnabled=false',
    );
    expect(blinkSettings({ forceDarkPages: true })).toBe(
      'dnsPrefetchingEnabled=false,hyperlinkAuditingEnabled=false,forceDarkModeEnabled=true',
    );
  });
});
