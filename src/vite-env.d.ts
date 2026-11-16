import type { BrowserAPI } from './shared/types';

declare global {
  interface Window { glove: BrowserAPI }
}

export {};
