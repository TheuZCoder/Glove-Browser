import { describe, expect, it } from 'vitest';
import { externalLinkOf } from './external-link';

describe('externalLinkOf', () => {
  it('acha o link http(s) depois das opções', () => {
    expect(
      externalLinkOf(['/opt/glove/glove-browser', '--no-sandbox', 'https://exemplo.com/a?b=1']),
    ).toBe('https://exemplo.com/a?b=1');
    expect(externalLinkOf(['glove.exe', 'http://loja.test:8080/'])).toBe('http://loja.test:8080/');
  });

  it('sem link, ou com outro esquema, não há o que abrir', () => {
    expect(externalLinkOf(['glove.exe'])).toBeNull();
    expect(externalLinkOf(['glove.exe', '--user-data-dir=/tmp/x', '.'])).toBeNull();
    expect(externalLinkOf(['glove.exe', 'file:///etc/passwd'])).toBeNull();
    expect(externalLinkOf(['glove.exe', 'javascript:alert(1)'])).toBeNull();
    expect(externalLinkOf(['glove.exe', '--url=https://exemplo.com/'])).toBeNull();
  });

  it('ignora endereços gigantes', () => {
    expect(externalLinkOf(['glove.exe', `https://exemplo.com/${'a'.repeat(9000)}`])).toBeNull();
  });
});

describe('externalLinkOf com o `--` do registro do Windows (FEAT-068)', () => {
  it('o link depois de `--` é aberto', () => {
    expect(externalLinkOf(['glove.exe', '--', 'https://exemplo.com/'])).toBe(
      'https://exemplo.com/',
    );
  });

  it('o que um link malformado tentar passar como opção nunca vira link', () => {
    expect(
      externalLinkOf(['glove.exe', '--', 'https://exemplo.com/', '--gpu-launcher=calc.exe']),
    ).toBe('https://exemplo.com/');
    expect(externalLinkOf(['glove.exe', '--', '--renderer-cmd-prefix=calc.exe'])).toBeNull();
  });
});
