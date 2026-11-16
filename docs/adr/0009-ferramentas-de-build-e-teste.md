# ADR-0009 — electron-vite, Vitest e Playwright

**Status:** Proposto
**Data:** 2026-11-16
**Decisão relacionada:** D-16, D-17
**Requisitos afetados:** RNF-QUA

## Contexto
O MVP compila o principal com `tsc`, o renderer com `vite`, orquestra com `concurrently` + `wait-on` + `cross-env`, e testa JavaScript compilado com `node:test`.

## Decisão (proposta)
- **Build:** `electron-vite` para principal, preload e renderer, com HMR no desenvolvimento.
- **Unitário/integração:** Vitest, testes em TypeScript ao lado do código (`*.test.ts`).
- **E2E:** Playwright com `_electron.launch`, cobrindo os fluxos essenciais (abrir aba, navegar, bloquear anúncio em página de teste local, modo privado, permissão).
- **Qualidade:** ESLint (flat config + `typescript-eslint` strict-type-checked) e Prettier; `tsc --noEmit` como `typecheck`.
- **Scripts padrão:** `dev`, `build`, `lint`, `format`, `typecheck`, `test`, `test:e2e`, `dist`.

## Consequências
- Remove `concurrently`, `wait-on`, `cross-env` e `cross-fetch`.
- A CI executa `lint`, `typecheck`, `test` e `build` em todo PR; E2E no Windows e Linux.
