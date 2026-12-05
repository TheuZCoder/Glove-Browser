import { describe, expect, it } from 'vitest';
import { withGlobalPrivacyControl } from './global-privacy-control';

describe('withGlobalPrivacyControl', () => {
  it('CA-01: acrescenta Sec-GPC: 1 sem tirar os outros cabeçalhos', () => {
    expect(withGlobalPrivacyControl({ Accept: '*/*' })).toEqual({
      Accept: '*/*',
      'Sec-GPC': '1',
    });
  });

  it('não copia nem duplica quando o cabeçalho já existe, em qualquer caixa', () => {
    const headers = { 'sec-gpc': '1' };
    expect(withGlobalPrivacyControl(headers)).toBe(headers);
  });
});
