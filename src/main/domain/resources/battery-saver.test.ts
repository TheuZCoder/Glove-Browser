import { describe, expect, it } from 'vitest';
import { effectiveResourceProfile } from './battery-saver';

describe('effectiveResourceProfile', () => {
  it('CA-01: na bateria, o Equilíbrio usa as regras do Economia', () => {
    expect(effectiveResourceProfile('balanced', { batterySaver: true, onBattery: true })).toBe(
      'economy',
    );
  });

  it('CA-02: na tomada, o Equilíbrio volta ao normal', () => {
    expect(effectiveResourceProfile('balanced', { batterySaver: true, onBattery: false })).toBe(
      'balanced',
    );
  });

  it('CA-03: com a opção desligada, a bateria não muda nada', () => {
    expect(effectiveResourceProfile('balanced', { batterySaver: false, onBattery: true })).toBe(
      'balanced',
    );
  });

  it('CA-04: Economia e Desempenho, escolhidos pelo usuário, não mudam', () => {
    const power = { batterySaver: true, onBattery: true };
    expect(effectiveResourceProfile('performance', power)).toBe('performance');
    expect(effectiveResourceProfile('economy', power)).toBe('economy');
  });
});
