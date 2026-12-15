import { describe, expect, it } from 'vitest';
import { SHORTCUTS, type BrowserCommand } from '../../../contracts/keyboard-shortcuts';
import {
  commandsMissingFromList,
  formatShortcut,
  keysOf,
  SHORTCUT_GROUP_IDS,
  SHORTCUT_GROUPS,
  type ShortcutRow,
} from './keyboard-shortcuts';
import { sectionsMatching } from './settings-catalog';

const rowOf = (label: ShortcutRow['label']): ShortcutRow => {
  const row = SHORTCUT_GROUP_IDS.flatMap((group) => SHORTCUT_GROUPS[group]).find(
    (candidate) => candidate.label === label,
  );
  if (!row) throw new Error(`Linha ausente: ${label}`);
  return row;
};

describe('lista dos atalhos de teclado (FEAT-146)', () => {
  it('mostra todo comando que tem atalho (CA-02)', () => {
    expect(commandsMissingFromList()).toEqual([]);
  });

  it('acusa um atalho novo que ficou fora da lista', () => {
    // Simula um comando criado no principal sem linha na lista.
    const command = 'open-extensions' as BrowserCommand;
    expect(
      commandsMissingFromList([...SHORTCUTS, { modifier: 'primary', key: 'e', command }]),
    ).toEqual([command]);
  });

  it('cada comando aparece em uma linha só', () => {
    const commands = SHORTCUT_GROUP_IDS.flatMap((group) =>
      SHORTCUT_GROUPS[group].flatMap((row) => row.commands),
    );
    expect(new Set(commands).size).toBe(commands.length);
  });

  it('escreve a tecla como está no teclado (CA-03)', () => {
    expect(formatShortcut({ modifier: 'primary', key: 't', command: 'open-tab' })).toBe('Ctrl+T');
    expect(
      formatShortcut({ modifier: 'primary', key: 't', shift: true, command: 'reopen-closed-tab' }),
    ).toBe('Ctrl+Shift+T');
    expect(
      formatShortcut({ modifier: 'primary', key: 'r', alt: true, command: 'open-reader' }),
    ).toBe('Ctrl+Alt+R');
    expect(
      formatShortcut({ modifier: 'alt', key: 'p', shift: true, command: 'toggle-presenting' }),
    ).toBe('Alt+Shift+P');
    expect(formatShortcut({ modifier: 'alt', key: 'arrowleft', command: 'go-back' })).toBe('Alt+←');
    expect(
      formatShortcut({
        modifier: 'none',
        key: 'escape',
        shift: true,
        command: 'open-task-manager',
      }),
    ).toBe('Shift+Esc');
    expect(formatShortcut({ modifier: 'none', key: 'f11', command: 'toggle-fullscreen' })).toBe(
      'F11',
    );
  });

  it('junta as teclas de uma linha sem repetir', () => {
    expect(keysOf(rowOf('next-tab'))).toEqual(['Ctrl+Tab', 'Ctrl+PgDn']);
    expect(keysOf(rowOf('reload'))).toEqual(['Ctrl+R', 'F5']);
    // "Ctrl++" com e sem Shift é a mesma tecla impressa.
    expect(keysOf(rowOf('zoom-in'))).toEqual(['Ctrl+=', 'Ctrl++']);
  });

  it('mostra os atalhos de outros navegadores (FEAT-161)', () => {
    expect(keysOf(rowOf('focus-address'))).toEqual(['Ctrl+L', 'Alt+D', 'F6']);
    expect(keysOf(rowOf('open-downloads'))).toEqual(['Ctrl+J']);
    expect(keysOf(rowOf('open-clear-data'))).toEqual(['Ctrl+Shift+Delete']);
  });

  it('numa sequência, mostra só a primeira e a última tecla', () => {
    expect(keysOf(rowOf('select-tab-range'))).toEqual(['Ctrl+1', 'Ctrl+8']);
    expect(keysOf(rowOf('select-last-tab'))).toEqual(['Ctrl+9']);
  });

  it('linha sem atalho na tabela fica vazia', () => {
    expect(keysOf(rowOf('open-tab'), [])).toEqual([]);
  });

  it('a busca das configurações acha a lista por qualquer ação (CA-04)', () => {
    for (const query of [
      'atalho',
      'teclado',
      'zoom',
      'modo mini',
      'imprimir',
      'cortar a rede',
      'downloads',
      'limpar dados',
    ]) {
      expect(sectionsMatching(query).has('keyboardShortcuts')).toBe(true);
    }
  });
});
