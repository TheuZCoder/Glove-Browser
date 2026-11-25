// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Fronteiras entre camadas (ADR-0004, spec/02-arquitetura.md §2).
 * Cada entrada lista o que a pasta NÃO pode importar; a CI quebra se a regra for violada.
 */
const privilegedModules = ['electron', 'electron/*', 'node:*', '@ghostery/*'];

/**
 * Limites de tamanho e complexidade (docs/CONVENCOES.md §2). Valem para o código de produção;
 * os testes têm `describe` longos por natureza.
 */
const sizeLimits = {
  'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
  complexity: ['error', 12],
  'max-depth': ['error', 3],
  'max-params': ['error', 4],
};

/**
 * Arquivos que ainda passam dos limites, com as regras que estouram. A lista só diminui: cada
 * tarefa da Fase 6 do TODO tira o seu arquivo daqui.
 * @type {Record<string, (keyof typeof sizeLimits)[]>}
 */
const sizeLimitExceptions = {
  'src/main/application/browser-commands.ts': ['complexity'],
  'src/main/application/tab-manager.ts': ['max-lines'],
  'src/main/composition/window-handlers.ts': ['max-lines-per-function'],
  'src/main/domain/bookmarks/browser-import.ts': ['complexity'],
  'src/main/domain/bookmarks/netscape-html.ts': ['complexity'],
  'src/main/domain/preferences.ts': ['complexity'],
  'src/main/index.ts': ['max-lines', 'max-lines-per-function'],
  'src/main/infrastructure/electron/tab-surface.ts': ['max-lines-per-function', 'max-params'],
  'src/ui/app/App.tsx': ['max-lines-per-function', 'complexity'],
  'src/ui/features/blocked-popups/BlockedPopups.tsx': ['max-lines-per-function'],
  'src/ui/features/bookmarks/BookmarksPage.tsx': ['max-lines-per-function'],
  'src/ui/features/history/HistoryPage.tsx': ['max-lines-per-function'],
  'src/ui/features/new-tab/NewTabPage.tsx': ['max-lines-per-function'],
  'src/ui/features/protection-panel/ProtectionPanel.tsx': ['max-lines-per-function'],
  'src/ui/features/settings/ClearDataSection.tsx': ['max-lines-per-function'],
  'src/ui/features/settings/CustomFiltersSection.tsx': ['max-lines-per-function'],
  'src/ui/features/settings/ProxySection.tsx': ['max-lines-per-function'],
  'src/ui/features/settings/SecureDnsSection.tsx': ['max-lines-per-function'],
  'src/ui/features/settings/SettingsPage.tsx': ['max-lines-per-function'],
  'src/ui/features/tabs/TabStrip.tsx': ['max-lines-per-function'],
  'src/ui/features/task-manager/TaskManagerPage.tsx': ['max-lines-per-function'],
  'src/ui/features/toolbar/AddressBar.tsx': ['max-lines-per-function', 'complexity'],
  'src/ui/features/toolbar/Toolbar.tsx': ['max-lines-per-function'],
  'src/ui/i18n/pt-BR.ts': ['max-lines'],
};

/** @param {string[]} groups @param {string} message */
function forbidImports(groups, message) {
  return { 'no-restricted-imports': ['error', { patterns: [{ group: groups, message }] }] };
}

export default tseslint.config(
  {
    ignores: [
      'out/',
      'dist/',
      'dist-electron/',
      'release/',
      'coverage/',
      'node_modules/',
      'resources/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: [
            'eslint.config.mjs',
            'scripts/*.mjs',
            'scripts/spikes/*.mjs',
            'tests/fixtures/*.mjs',
            'tests/fixtures/*.cjs',
          ],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      // O projeto usa `type` para formas de dados e contratos; uma só convenção.
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: [
      'eslint.config.mjs',
      'scripts/**/*.mjs',
      'tests/fixtures/*.mjs',
      'tests/fixtures/*.cjs',
    ],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: { globals: globals.node },
  },
  {
    // Ganchos carregados com `electron -r` têm de ser CommonJS.
    files: ['tests/fixtures/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...forbidImports(
        [...privilegedModules, '**/main/**', '**/preload/**'],
        'A UI só conversa com o processo principal por window.glove e pelos tipos de contracts.',
      ),
    },
  },
  {
    files: [
      'src/main/**/*.ts',
      'src/preload/**/*.ts',
      'config/**/*.ts',
      'tests/**/*.ts',
      '*.config.ts',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/contracts/**/*.ts'],
    rules: forbidImports(
      [...privilegedModules, 'react', '**/main/**', '**/ui/**', '**/preload/**'],
      'contracts é compartilhado entre principal e UI e não pode depender de nenhum dos dois.',
    ),
  },
  {
    files: ['src/main/domain/**/*.ts'],
    rules: forbidImports(
      [...privilegedModules, 'react', '**/application/**', '**/infrastructure/**', '**/ipc/**'],
      'domain contém apenas regras puras, sem Electron, Node ou camadas externas.',
    ),
  },
  {
    files: ['src/main/application/**/*.ts'],
    rules: forbidImports(
      [...privilegedModules, 'react', '**/infrastructure/**', '**/ipc/**'],
      'application depende só de domain e de portas; adaptadores ficam em infrastructure.',
    ),
  },
  {
    files: ['src/main/ipc/**/*.ts'],
    rules: forbidImports(
      [...privilegedModules, '**/infrastructure/**'],
      'O roteador IPC chama casos de uso; não acessa Electron nem adaptadores diretamente.',
    ),
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      // \`expect(dublê.metodo)\` é o padrão do Vitest para verificar chamadas de mocks.
      '@typescript-eslint/unbound-method': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts'],
    rules: sizeLimits,
  },
  ...Object.entries(sizeLimitExceptions).map(([file, rules]) => ({
    files: [file],
    rules: Object.fromEntries(rules.map((rule) => [rule, 'off'])),
  })),
  prettier,
);
