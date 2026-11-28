import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const INSTALLER = readFileSync(join(__dirname, '..', 'build', 'installer.nsh'), 'utf8');

describe('registro do Glove no Windows (FEAT-058, FEAT-068)', () => {
  it('o link chega depois de `--`, então nunca vira opção do Chromium', () => {
    const urlCommand = INSTALLER.split('\n').find((line) =>
      line.includes('${GLOVE_URL_CLASS}\\shell\\open\\command'),
    );
    expect(urlCommand).toContain(`'"$INSTDIR\\\${APP_EXECUTABLE_FILENAME}" -- "%1"'`);
  });
});
