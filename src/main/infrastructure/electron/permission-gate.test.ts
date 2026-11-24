import { describe, expect, it } from 'vitest';
import { permissionPolicy } from './permission-gate';

describe('permissionPolicy', () => {
  it.each([
    ['media', ['video'], ['camera']],
    ['media', ['audio'], ['microphone']],
    ['media', ['video', 'audio'], ['camera', 'microphone']],
    ['geolocation', [], ['geolocation']],
    ['notifications', [], ['notifications']],
    ['clipboard-read', [], ['clipboard-read']],
    ['midi', [], ['midi']],
    ['midiSysex', [], ['midi']],
  ])('pergunta por %s %o', (permission, mediaTypes, kinds) => {
    expect(permissionPolicy(permission, mediaTypes)).toEqual(kinds);
  });

  it('libera sem pergunta só a cópia de texto com gesto do usuário', () => {
    expect(permissionPolicy('clipboard-sanitized-write', [])).toBe('allow');
  });

  it.each(['usb', 'hid', 'serial', 'display-capture', 'fullscreen', 'openExternal', 'nova'])(
    'nega %s, que não tem diálogo',
    (permission) => {
      expect(permissionPolicy(permission, [])).toBe('deny');
    },
  );

  it('nega mídia sem tipo conhecido', () => {
    expect(permissionPolicy('media', [])).toBe('deny');
    expect(permissionPolicy('media', ['unknown'])).toBe('deny');
  });
});
