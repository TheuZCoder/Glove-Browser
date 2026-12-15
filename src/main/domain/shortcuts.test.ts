import { describe, expect, it } from 'vitest';
import { commandForKey, type KeyInput } from './shortcuts';

function key(partial: Partial<KeyInput>): KeyInput {
  return {
    type: 'keyDown',
    key: '',
    control: false,
    meta: false,
    alt: false,
    shift: false,
    ...partial,
  };
}

describe('commandForKey', () => {
  it.each([
    [key({ key: 'l', control: true }), 'focus-address'],
    [key({ key: 'T', control: true }), 'open-tab'],
    [key({ key: 'T', control: true, shift: true }), 'reopen-closed-tab'],
    [key({ key: 'n', control: true }), 'open-window'],
    [key({ key: 'N', control: true, shift: true }), 'open-private-window'],
    [key({ key: 'w', meta: true }), 'close-active-tab'],
    [key({ key: 'r', control: true }), 'reload'],
    [key({ key: 'ArrowLeft', alt: true }), 'go-back'],
    [key({ key: 'ArrowRight', alt: true }), 'go-forward'],
    [key({ key: 'f', control: true }), 'find-in-page'],
    [key({ key: 'Tab', control: true }), 'next-tab'],
    [key({ key: 'Tab', control: true, shift: true }), 'previous-tab'],
    [key({ key: 'PageDown', control: true }), 'next-tab'],
    [key({ key: 'PageUp', control: true }), 'previous-tab'],
    [key({ key: 'PageDown', control: true, shift: true }), 'move-tab-right'],
    [key({ key: 'PageUp', control: true, shift: true }), 'move-tab-left'],
    [key({ key: 'h', control: true }), 'open-history'],
    [key({ key: 'd', control: true }), 'toggle-bookmark'],
    [key({ key: 'O', control: true, shift: true }), 'open-bookmarks'],
    [key({ key: 'Escape', shift: true }), 'open-task-manager'],
    [key({ key: 'G', control: true, shift: true }), 'save-tabs'],
    [key({ key: 'A', control: true, shift: true }), 'open-tab-search'],
    [key({ key: 'B', control: true, shift: true }), 'toggle-bookmarks-bar'],
    [key({ key: '=', control: true }), 'zoom-in'],
    [key({ key: '+', control: true, shift: true }), 'zoom-in'],
    [key({ key: '+', control: true }), 'zoom-in'],
    [key({ key: '-', control: true }), 'zoom-out'],
    [key({ key: '0', control: true }), 'zoom-reset'],
    [key({ key: 'X', control: true, shift: true }), 'toggle-network-cut'],
    [key({ key: 'P', alt: true, shift: true }), 'toggle-presenting'],
    [key({ key: 'G', alt: true, shift: true }), 'toggle-game-mode'],
    [key({ key: 'm', control: true }), 'toggle-mute'],
    [key({ key: 'r', control: true, alt: true }), 'open-reader'],
    [key({ key: 'R', control: true, shift: true }), 'reload-ignoring-cache'],
    [key({ key: 'F5' }), 'reload'],
    [key({ key: 'F5', control: true }), 'reload-ignoring-cache'],
    [key({ key: 'F5', shift: true }), 'reload-ignoring-cache'],
    [key({ key: 'Escape' }), 'stop-loading'],
    [key({ key: 'Escape', shift: true }), 'open-task-manager'],
    [key({ key: 'F11' }), 'toggle-fullscreen'],
    [key({ key: '1', control: true }), 'select-tab-1'],
    [key({ key: '8', meta: true }), 'select-tab-8'],
    [key({ key: '9', control: true }), 'select-last-tab'],
    [key({ key: 'p', control: true }), 'print-page'],
    [key({ key: 's', control: true }), 'save-page'],
    [key({ key: 'd', alt: true }), 'focus-address'],
    [key({ key: 'F6' }), 'focus-address'],
    [key({ key: 'j', control: true }), 'open-downloads'],
    [key({ key: 'Delete', control: true, shift: true }), 'open-clear-data'],
  ] as const)('mapeia o atalho %o para %s', (input, command) => {
    expect(commandForKey(input)).toBe(command);
  });

  it('ignora teclas sem o modificador certo', () => {
    expect(commandForKey(key({ key: 't' }))).toBeNull();
    expect(commandForKey(key({ key: 'ArrowLeft', control: true }))).toBeNull();
    // Tab sozinho continua mudando o foco.
    expect(commandForKey(key({ key: 'Tab' }))).toBeNull();
  });

  it('Ctrl+Alt não casa com o atalho só de Ctrl (FEAT-086)', () => {
    expect(commandForKey(key({ key: 't', control: true, alt: true }))).toBeNull();
  });

  it('Alt+D e F6 só casam sozinhos: AltGr (Ctrl+Alt) e Shift+F6 ficam com a página (FEAT-161)', () => {
    expect(commandForKey(key({ key: 'd', alt: true, control: true }))).toBeNull();
    expect(commandForKey(key({ key: 'F6', shift: true }))).toBeNull();
    // Delete sem Ctrl+Shift continua apagando o texto.
    expect(commandForKey(key({ key: 'Delete', shift: true }))).toBeNull();
    expect(commandForKey(key({ key: 'Delete', control: true }))).toBeNull();
  });

  it('diferencia atalhos com e sem Shift', () => {
    // Ctrl+N abre a janela normal (FEAT-148); com Shift, a privada.
    expect(commandForKey(key({ key: 'n', control: true }))).toBe('open-window');
    expect(commandForKey(key({ key: 'N', control: true, shift: true }))).toBe(
      'open-private-window',
    );
    expect(commandForKey(key({ key: 'g', control: true }))).toBeNull();
    // Ctrl+B sem Shift é o negrito dos editores das páginas (FEAT-162).
    expect(commandForKey(key({ key: 'b', control: true }))).toBeNull();
  });

  it('ignora eventos que não são keyDown', () => {
    expect(commandForKey(key({ type: 'keyUp', key: 't', control: true }))).toBeNull();
  });
});
