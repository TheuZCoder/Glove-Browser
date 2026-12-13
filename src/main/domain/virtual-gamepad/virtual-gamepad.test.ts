import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_VIRTUAL_GAMEPAD,
} from '../../../contracts/virtual-gamepad';
import { normalizeVirtualGamepad } from './virtual-gamepad';

describe('normalizeVirtualGamepad (CA-09)', () => {
  it('mantém o que foi salvo certo', () => {
    const saved = {
      bindings: { ...DEFAULT_GAMEPAD_BINDINGS, a: 'KeyJ', b: null },
      sensitivity: 80,
      invertY: true,
    };
    expect(normalizeVirtualGamepad(saved)).toEqual(saved);
  });

  it('volta ao padrão sem derrubar as outras preferências', () => {
    expect(normalizeVirtualGamepad(null)).toBe(DEFAULT_VIRTUAL_GAMEPAD);
    expect(normalizeVirtualGamepad([])).toBe(DEFAULT_VIRTUAL_GAMEPAD);
    expect(normalizeVirtualGamepad({ bindings: 'x', sensitivity: 0, invertY: 'sim' })).toEqual(
      DEFAULT_VIRTUAL_GAMEPAD,
    );
    expect(normalizeVirtualGamepad({ sensitivity: 101 }).sensitivity).toBe(50);
    expect(normalizeVirtualGamepad({ sensitivity: 2.5 }).sensitivity).toBe(50);
  });

  it('tecla inválida, Esc ou repetida fica sem tecla', () => {
    const { bindings } = normalizeVirtualGamepad({
      bindings: { a: 'Escape', b: 'KeyC', x: 'KeyC', y: 42, lb: '<script>', rb: 'Mouse9' },
    });
    expect(bindings.a).toBeNull();
    expect(bindings.b).toBe('KeyC');
    expect(bindings.x).toBeNull();
    expect(bindings.y).toBeNull();
    expect(bindings.lb).toBeNull();
    expect(bindings.rb).toBeNull();
    expect(bindings.leftStickUp).toBeNull();
  });
});
