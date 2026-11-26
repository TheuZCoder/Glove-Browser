import { describe, expect, it, vi } from 'vitest';
import { FormShield } from './form-shield';

const PAGE = 'https://loja.test/entrar';

function setup() {
  const deps = {
    // Hash de mentira: o domínio testa os de verdade.
    hash: (algorithm: 'md5' | 'sha1' | 'sha256', text: string) => `${algorithm}-${text.length}`,
    protects: vi.fn(() => true),
    watch: vi.fn(),
    onLeakBlocked: vi.fn(),
  };
  return { shield: new FormShield(deps), deps };
}

const email = { kind: 'text', value: 'maria@exemplo.com' } as const;

describe('FormShield (FEAT-055)', () => {
  it('CA-01: barra o e-mail digitado indo para outro site antes do envio', () => {
    const { shield, deps } = setup();
    shield.typed(7, PAGE, [email]);
    expect(deps.watch).toHaveBeenCalledWith(7, true);
    expect(shield.inspect(7, 'https://coleta.test/c?em=maria%40exemplo.com', '')).toBe(true);
    expect(deps.onLeakBlocked).toHaveBeenCalledWith(7, 'coleta.test');
  });

  it('CA-02: deixa passar o mesmo site e o que não leva o texto', () => {
    const { shield } = setup();
    shield.typed(7, PAGE, [email]);
    expect(shield.inspect(7, 'https://api.loja.test/verificar?em=maria@exemplo.com', '')).toBe(
      false,
    );
    expect(shield.inspect(7, 'https://coleta.test/c', '{"evento":"digitou"}')).toBe(false);
  });

  it('CA-03: depois do envio, os pedidos são do usuário e passam', () => {
    const { shield, deps } = setup();
    shield.typed(7, PAGE, [email]);
    shield.submitted(7);
    expect(deps.watch).toHaveBeenLastCalledWith(7, false);
    expect(shield.inspect(7, 'https://newsletter.test/?em=maria@exemplo.com', '')).toBe(false);
  });

  it('acha o texto no corpo do pedido', () => {
    const { shield } = setup();
    shield.typed(7, PAGE, [{ kind: 'password', value: 'minha-senha' }]);
    expect(shield.inspect(7, 'https://replay.test/r', '{"v":"minha-senha"}')).toBe(true);
  });

  it('CA-04: sem proteção na página ou sem nada sensível, não vigia', () => {
    const { shield, deps } = setup();
    shield.typed(7, PAGE, [{ kind: 'text', value: 'São Paulo' }]);
    deps.protects.mockReturnValue(false);
    shield.typed(8, PAGE, [email]);
    expect(deps.watch).not.toHaveBeenCalled();
    expect(shield.inspect(8, 'https://coleta.test/?em=maria@exemplo.com', '')).toBe(false);
  });

  it('apagar o campo deixa de vigiar a página', () => {
    const { shield, deps } = setup();
    shield.typed(7, PAGE, [email]);
    shield.typed(7, PAGE, [{ kind: 'text', value: '' }]);
    expect(deps.watch).toHaveBeenLastCalledWith(7, false);
  });
});
