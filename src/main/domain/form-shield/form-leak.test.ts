import { describe, expect, it } from 'vitest';
import { carriesSecret, isSecret, needlesOf, type Hasher } from './form-leak';

// Hash de mentira, legível: o de verdade é do Node e é testado na infraestrutura.
const hash: Hasher = (algorithm, text) => `${algorithm}[${text}]`;
const email = needlesOf('Maria.Silva@Exemplo.com', hash);

describe('escudo de formulário: agulhas (FEAT-055)', () => {
  it('guarda senha e e-mail completo, não texto curto nem comum', () => {
    expect(isSecret({ kind: 'password', value: 'segredo1' })).toBe(true);
    expect(isSecret({ kind: 'text', value: 'maria@exemplo.com' })).toBe(true);
    expect(isSecret({ kind: 'text', value: 'maria@exe' })).toBe(false);
    expect(isSecret({ kind: 'text', value: 'São Paulo' })).toBe(false);
    expect(isSecret({ kind: 'password', value: '1234' })).toBe(false);
  });

  it.each([
    ['o texto', 'https://coleta.test/?em=maria.silva@exemplo.com'],
    ['codificado para URL', 'https://coleta.test/?em=Maria.Silva%40Exemplo.com'],
    ['com + no lugar de espaço', 'email=maria.silva%40exemplo.com&x=a+b'],
    ['em base64', `https://coleta.test/?d=${btoa('Maria.Silva@Exemplo.com')}`],
    ['em SHA-256', `{"em":"${hash('sha256', 'maria.silva@exemplo.com')}"}`],
    ['em MD5, maiúsculo', `md5=${hash('md5', 'maria.silva@exemplo.com').toUpperCase()}`],
    ['em SHA-1', `h=${hash('sha1', 'maria.silva@exemplo.com')}`],
  ])('acha o e-mail %s', (_name, haystack) => {
    expect(carriesSecret(haystack, [email])).toBe(true);
  });

  it('não acha o que não está lá, nem com % solto', () => {
    expect(carriesSecret('https://coleta.test/?q=100%&em=outra@exemplo.com', [email])).toBe(false);
    expect(carriesSecret('qualquer coisa', [])).toBe(false);
  });
});
