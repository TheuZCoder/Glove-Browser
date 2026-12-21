/// <reference types="vite/client" />
import type { GloveAPI } from '../contracts/glove-api';

declare global {
  /** Versão do package.json, injetada pelo build (electron.vite.config.ts). */
  const __GLOVE_VERSION__: string;

  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Window só aceita extensão por interface.
  interface Window {
    glove: GloveAPI;
  }
}

export {};
