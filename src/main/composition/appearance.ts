import type { NativeTheme } from 'electron';
import type { Appearance } from '../../contracts/settings';
import { applyAppearance, windowBackground } from '../infrastructure/electron/appearance';
import type { BrowserRuntime } from './runtime';

export type AppearanceDependencies = {
  theme: Pick<NativeTheme, 'themeSource' | 'shouldUseDarkColors'>;
  runtimes: () => Iterable<Pick<BrowserRuntime, 'window' | 'scope'>>;
};

/** Aparência (FEAT-065): o tema nativo e o fundo das janelas, que acompanha o tema. */
export function createAppearance({ theme, runtimes }: AppearanceDependencies) {
  const backgroundFor = (scope: BrowserRuntime['scope']) =>
    windowBackground(scope === 'private', theme.shouldUseDarkColors);

  return {
    backgroundFor,
    apply: (appearance: Appearance): void => {
      applyAppearance(theme, appearance);
      for (const { window, scope } of runtimes()) window.setBackgroundColor(backgroundFor(scope));
    },
  };
}
