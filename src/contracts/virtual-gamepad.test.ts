import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  GAMEPAD_CONTROLS,
  isGamepadInput,
  isSensitivity,
  withBinding,
} from './virtual-gamepad';

describe('controle virtual: contrato (CA-08, CA-11)', () => {
  it('o padrão não repete tecla e não usa Esc', () => {
    const inputs = Object.values(DEFAULT_GAMEPAD_BINDINGS).filter((input) => input !== null);
    expect(new Set(inputs).size).toBe(inputs.length);
    expect(inputs.every(isGamepadInput)).toBe(true);
    expect(Object.keys(DEFAULT_GAMEPAD_BINDINGS)).toEqual([...GAMEPAD_CONTROLS]);
  });

  it('aceita teclas e botões do mouse, nunca Esc', () => {
    expect(isGamepadInput('KeyW')).toBe(true);
    expect(isGamepadInput('Mouse2')).toBe(true);
    expect(isGamepadInput('Escape')).toBe(false);
    expect(isGamepadInput('Mouse3')).toBe(false);
    expect(isGamepadInput('')).toBe(false);
    expect(isGamepadInput(1)).toBe(false);
  });

  it('sensibilidade inteira de 1 a 100', () => {
    expect(isSensitivity(1)).toBe(true);
    expect(isSensitivity(100)).toBe(true);
    expect(isSensitivity(0)).toBe(false);
    expect(isSensitivity(50.5)).toBe(false);
    expect(isSensitivity('50')).toBe(false);
  });

  it('a tecla nova sai do controle que a tinha', () => {
    const next = withBinding(DEFAULT_GAMEPAD_BINDINGS, 'a', 'KeyC');
    expect(next.a).toBe('KeyC');
    expect(next.b).toBeNull();
    expect(withBinding(next, 'a', null).a).toBeNull();
    expect(DEFAULT_GAMEPAD_BINDINGS.a).toBe('Space');
  });
});
