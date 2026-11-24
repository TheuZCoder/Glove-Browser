import { describe, expect, it } from 'vitest';
import {
  isActivatingInput,
  MAX_BLOCKED_POPUPS,
  rememberBlockedPopup,
  USER_ACTIVATION_MS,
  UserActivation,
} from './popup-policy';

describe('UserActivation', () => {
  it('sem gesto, não libera pop-up', () => {
    expect(new UserActivation().consume(1_000)).toBe(false);
  });

  it('libera um pop-up logo depois do gesto e gasta a liberação', () => {
    const activation = new UserActivation();
    activation.record(1_000);
    expect(activation.consume(1_200)).toBe(true);
    expect(activation.consume(1_300)).toBe(false);
  });

  it('a liberação expira depois do prazo', () => {
    const activation = new UserActivation();
    activation.record(1_000);
    expect(activation.consume(1_000 + USER_ACTIVATION_MS + 1)).toBe(false);
  });

  it('vale até o fim do prazo', () => {
    const activation = new UserActivation();
    activation.record(1_000);
    expect(activation.consume(1_000 + USER_ACTIVATION_MS)).toBe(true);
  });

  it('relógio que voltou não libera', () => {
    const activation = new UserActivation();
    activation.record(5_000);
    expect(activation.consume(4_000)).toBe(false);
  });
});

describe('isActivatingInput', () => {
  it('clique e tecla contam como gesto', () => {
    expect(isActivatingInput('mouseDown')).toBe(true);
    expect(isActivatingInput('keyDown', 'a')).toBe(true);
    expect(isActivatingInput('gestureTap')).toBe(true);
  });

  it('mover o mouse, rolar ou soltar tecla não contam', () => {
    expect(isActivatingInput('mouseMove')).toBe(false);
    expect(isActivatingInput('mouseWheel')).toBe(false);
    expect(isActivatingInput('keyUp', 'a')).toBe(false);
    expect(isActivatingInput(undefined)).toBe(false);
  });

  it('Esc e modificadores sozinhos não contam', () => {
    expect(isActivatingInput('rawKeyDown', 'Escape')).toBe(false);
    expect(isActivatingInput('rawKeyDown', 'Shift')).toBe(false);
    expect(isActivatingInput('rawKeyDown', 'Control')).toBe(false);
  });
});

describe('rememberBlockedPopup', () => {
  it('acrescenta no fim', () => {
    expect(rememberBlockedPopup(['https://a.test/'], 'https://b.test/')).toEqual([
      'https://a.test/',
      'https://b.test/',
    ]);
  });

  it('não repete: o mesmo endereço vai para o fim', () => {
    expect(rememberBlockedPopup(['https://a.test/', 'https://b.test/'], 'https://a.test/')).toEqual(
      ['https://b.test/', 'https://a.test/'],
    );
  });

  it('esquece os mais antigos acima do máximo', () => {
    let list: readonly string[] = [];
    for (let i = 0; i <= MAX_BLOCKED_POPUPS; i++)
      list = rememberBlockedPopup(list, `https://p${i}.test/`);
    expect(list).toHaveLength(MAX_BLOCKED_POPUPS);
    expect(list[0]).toBe('https://p1.test/');
  });
});
