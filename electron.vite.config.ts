import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { adsAndTrackingLists } from '@ghostery/adblocker-electron';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';
import { buildContentSecurityPolicy } from './config/content-security-policy';
import { buildThirdPartyNotices } from './config/third-party-notices';
import { DANGER_LISTS } from './src/main/domain/dangerous-sites/danger-sources';
import { version } from './package.json';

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

/** Gera `out/main/third-party-notices.txt`, lido só quando o usuário abre os avisos (FEAT-028). */
function thirdPartyNoticesPlugin(): Plugin {
  return {
    name: 'glove-third-party-notices',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'third-party-notices.txt',
        source: buildThirdPartyNotices(__dirname, [...adsAndTrackingLists, ...DANGER_LISTS]),
      });
    },
  };
}

export default defineConfig({
  main: {
    build: { rolldownOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
    plugins: [thirdPartyNoticesPlugin()],
  },
  preload: {
    // Preload em sandbox não pode usar require de pacotes: tudo precisa ir no bundle.
    build: {
      externalizeDeps: false,
      rolldownOptions: {
        input: {
          index: resolve(__dirname, 'src/preload/index.ts'),
          // Script das abas, não da UI (FEAT-055, FEAT-057).
          page: resolve(__dirname, 'src/preload/page/index.ts'),
          // Filtros cosméticos e scriptlets das abas (BUG-004).
          blocker: resolve(__dirname, 'src/preload/blocker/index.ts'),
        },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/ui'),
    base: './',
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    build: {
      // Bundle menor = UI carrega mais rápido (RNF-PERF); o electron-vite não minifica por padrão.
      minify: true,
      rolldownOptions: { input: { index: resolve(__dirname, 'src/ui/index.html') } },
    },
    // Versão do package.json no selo da barra de abas (BUG-008): nunca mais um número fixo.
    define: { __GLOVE_VERSION__: JSON.stringify(version) },
    plugins: [react(), contentSecurityPolicyPlugin()],
  },
});
