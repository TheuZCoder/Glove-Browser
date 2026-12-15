import { describe, expect, it } from 'vitest';
import { badgeVersion } from './badge-version';

describe('badgeVersion (BUG-008)', () => {
  it('mostra maior.menor da versão do package.json', () => {
    expect(badgeVersion('0.2.0')).toBe('0.2');
    expect(badgeVersion('1.10.3')).toBe('1.10');
  });

  it('ignora a parte de pré-lançamento', () => {
    expect(badgeVersion('0.3.0-beta.1')).toBe('0.3');
  });

  it('devolve como veio o que não está no formato', () => {
    expect(badgeVersion('dev')).toBe('dev');
  });
});
