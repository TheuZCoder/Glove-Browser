/// <reference types="vite/client" />
import type { GloveAPI } from '../contracts/glove-api';

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Window só aceita extensão por interface.
  interface Window {
    glove: GloveAPI;
  }
}

export {};
