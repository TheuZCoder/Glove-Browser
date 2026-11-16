# ADR-0004 — Evoluir o MVP para uma arquitetura em camadas

**Status:** Aceito (decidido pelo mantenedor em 2026-11-16)
**Data:** 2026-11-16
**Decisão relacionada:** D-13
**Requisitos afetados:** RNF-QUA, RNF-SEG-03

## Contexto
O `electron/main.ts` do MVP concentra janela, abas, IPC, preferências, bloqueador e atalhos com estado global mutável; o `App.tsx` concentra toda a UI. Isso fere SRP e o critério "sem acoplamento entre React, IPC, navegação e mecanismos privilegiados". A segurança base do MVP, porém, está correta.

## Opções consideradas
1. **Refatorar o MVP em camadas** (`domain`, `application`, `infrastructure`, `ipc`, `contracts`, `ui`) com regras de importação verificadas por lint.
2. **Reescrever do zero** — perde código validado e o histórico sem ganho claro.
3. **Organizar só por funcionalidade** — mais simples, mas sem garantia de que regras puras fiquem livres de Electron.

## Decisão
Opção 1, de forma incremental: cada PR extrai um módulo com testes, mantendo o app funcionando. Detalhes em `spec/02-arquitetura.md`.

## Consequências
- `domain` testável sem Electron; testes unitários rápidos.
- Regra de lint de fronteiras quebra a CI se `ui` importar `electron` ou `domain` importar `node:*`.
- Mais arquivos e algumas interfaces (portas); evitar portas para algo que só tem uma implementação e nenhum teste que precise substituí-la (YAGNI).

## Implementação (Fase 1)
- As fronteiras são verificadas com `no-restricted-imports` por pasta no `eslint.config.mjs`, sem dependência nova (`eslint-plugin-boundaries`/`dependency-cruiser` ficam para quando a regra por pasta não bastar).
- Portas em `src/main/application/ports.ts`: `TabSurface`/`TabView` (abas), `ContentBlocker`, `PreferencesRepository` e `Logger`. Elas existem porque os testes de `TabManager`, `BlockerService` e `toggleProtection` usam dublês.
- A `WebContentsView` de uma aba só é criada na primeira navegação; a nova guia é desenhada pela UI. Economiza um processo de página por nova guia e evita `WebContents` vazios, que travam ferramentas de automação como o Playwright.
