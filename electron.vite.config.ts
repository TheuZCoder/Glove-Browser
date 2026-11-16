import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';
import { buildContentSecurityPolicy } from './config/content-security-policy';

/** Injeta a CSP no HTML da UI: estrita no build, com as exceções que o HMR exige no dev. */
function contentSecurityPolicyPlugin(): Plugin {
  return {
    name: 'glove-content-security-policy',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        const policy = buildContentSecurityPolicy({ development: context.server !== undefined });
        return html.replace('%GLOVE_CSP%', policy);
      },
    },
  };
}

export default defineConfig({
  main: {
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
  },
  preload: {
    // Preload em sandbox não pode usar require de pacotes: tudo precisa ir no bundle.
    build: {
      externalizeDeps: false,
      rollupOptions: { input: { index: resolve(__dirname, 'src/preload/index.ts') } },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/ui'),
    base: './',
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    build: {
      // Bundle menor = UI carrega mais rápido (RNF-PERF); o electron-vite não minifica por padrão.
      minify: true,
      rollupOptions: { input: { index: resolve(__dirname, 'src/ui/index.html') } },
    },
    plugins: [react(), contentSecurityPolicyPlugin()],
  },
});
