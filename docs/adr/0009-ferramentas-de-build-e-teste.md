# ADR-0009 — electron-vite, Vitest e Playwright

**Status:** Aceito (decidido pelo mantenedor em 2026-11-16)
**Data:** 2026-11-16
**Decisão relacionada:** D-16, D-17
**Requisitos afetados:** RNF-QUA

## Contexto
O MVP compila o principal com `tsc`, o renderer com `vite`, orquestra com `concurrently` + `wait-on` + `cross-env`, e testa JavaScript compilado com `node:test`.

## Decisão
- **Build:** `electron-vite` para principal, preload e renderer, com HMR no desenvolvimento.
- **Unitário/integração:** Vitest, testes em TypeScript ao lado do código (`*.test.ts`).
- **E2E:** Playwright com `_electron.launch`, cobrindo os fluxos essenciais (abrir aba, navegar, bloquear anúncio em página de teste local, modo privado, permissão).
- **Qualidade:** ESLint (flat config + `typescript-eslint` strict-type-checked) e Prettier; `tsc --noEmit` como `typecheck`.
- **Scripts padrão:** `dev`, `build`, `lint`, `format`, `typecheck`, `test`, `test:e2e`, `dist`.

## Consequências
- Remove `concurrently`, `wait-on`, `cross-env` e `cross-fetch`.
- A CI executa `lint`, `typecheck`, `test` e `build` em todo PR; E2E no Windows e Linux.

## Implementação (Fase 1)
- `electron-vite` 6, saída em `out/{main,preload,renderer}`; o renderer é minificado (o padrão do electron-vite não minifica).
- A CSP da UI é gerada por `config/content-security-policy.ts` e injetada no HTML: estrita no build, com `unsafe-inline` e o WebSocket do HMR só no `dev`.
- Vitest 5 com testes `*.test.ts` ao lado do código. ESLint 10 (flat config, `strictTypeChecked` + `stylisticTypeChecked`), Prettier 3 (Markdown fora, para não reescrever as tabelas das specs).
- E2E com Playwright fica para a Fase 2, junto com os primeiros fluxos de privacidade.
