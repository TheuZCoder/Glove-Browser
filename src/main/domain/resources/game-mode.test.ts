import { describe, expect, it } from 'vitest';
import { gameModeProfile } from './game-mode';

describe('gameModeProfile', () => {
  it.each(['economy', 'balanced', 'performance'] as const)(
    'ligado, %s usa as regras do Economia',
    (profile) => {
      expect(gameModeProfile(profile, true)).toBe('economy');
    },
  );

  it('desligado, o perfil fica como está', () => {
    expect(gameModeProfile('performance', false)).toBe('performance');
    expect(gameModeProfile('balanced', false)).toBe('balanced');
  });
});
