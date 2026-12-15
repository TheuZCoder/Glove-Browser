import { readFileSync } from 'node:fs';
import { expect, test } from './glove-app';

// BUG-008: o selo ficou "BETA 0.1" fixo também na 0.2.0. Agora vem do package.json.
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const [major, minor] = version.split('.');

test('o selo da barra de abas mostra a versão do package.json', async ({ glove: { ui } }) => {
  await expect(ui.locator('.version')).toHaveText(`BETA ${major}.${minor}`);
});
