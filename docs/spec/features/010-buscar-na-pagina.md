# FEAT-010 — Buscar na página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/010-buscar-na-pagina` |
| **Requisitos** | RF-NAV-07 |
| **Pilar principal** | Navegação |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Não dá para procurar uma palavra na página aberta. Ctrl+F não faz nada.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+F abre uma barra de busca que destaca os resultados na página, mostra "N de M" e anda entre eles.

**Fora de escopo:**
- Diferenciar maiúsculas e minúsculas, ou buscar palavra inteira. A busca ignora maiúsculas, como no Chrome.
- Buscar na nova guia, na página de erro ou nas configurações (são telas do Glove, não páginas).
- F3 e Ctrl+G. Enter e Shift+Enter cobrem o mesmo uso.

## 3. Histórias de usuário

- Como **usuário**, quero **achar uma palavra numa página longa** sem ler tudo.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página aberta | Ctrl+F | a barra de busca aparece ao lado da barra de endereço, com o foco no campo | E2E |
| CA-02 | a barra aberta | o usuário digita | os resultados são destacados e a barra mostra "1 de N", ou "Nenhum resultado" | unitário e E2E |
| CA-03 | resultados | Enter, Shift+Enter ou as setas | o destaque vai ao próximo ou ao anterior, voltando ao início depois do último | unitário e E2E |
| CA-04 | a barra aberta | Esc ou o X | a barra fecha e a busca acaba | E2E |
| CA-05 | o foco dentro da página | Ctrl+F | a barra abre do mesmo jeito | E2E |
| CA-06 | uma busca | o usuário troca de aba ou a página muda | a busca acaba; trocar de aba fecha a barra; na nova guia, Ctrl+F não abre | unitário e E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Ctrl+F (Cmd+F no macOS) é lido no principal, venha o foco da UI ou da página, e a UI abre a barra.
2. Cada letra digitada começa uma busca nova; Enter e as setas continuam a busca atual.
3. O resultado vem da página (`found-in-page`) e vai no estado da aba (`find`).

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Nenhum resultado | "Nenhum resultado" | nada |
| Página trocou durante a busca | contagem some até a próxima busca | nada |

**Acessibilidade:** a barra é `role="search"`; campo, setas e X têm nome acessível com o atalho; a contagem é `aria-live="polite"`.

**Textos:** `t.find.*` em `ui/i18n/pt-BR.ts`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `find/find-in-page.ts`, `shortcuts.ts` | `planFind`: busca nova, continuar ou parar; atalho `find-in-page` |
| `application` | `tab-manager.ts`, `browser-commands.ts`, `ports.ts` | `findInPage`, `stopFindInPage`, resultado por aba, fim da busca ao trocar de aba ou de página |
| `infrastructure` | `electron/tab-surface.ts` | `findInPage`/`stopFindInPage('keepSelection')` e `found-in-page` |
| `main/ipc` + `contracts` | `channels.ts`, `schemas.ts`, `browser-state.ts`, `glove-api.ts`, `limits.ts`, preload, `index.ts` | canais `tabs:find` e `tabs:stop-find`; evento `browser:open-find` |
| `ui` | `features/find-bar/FindBar.tsx`, `Toolbar.tsx`, `App.tsx`, `styles.css` | barra de busca |

### Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:find` | `{ text: string (até 1000), forward: boolean }` | `Result<void>` |
| `tabs:stop-find` | nenhuma | `Result<void>` |

**Detalhe do Electron:** em `findInPage`, é `findNext: true` que começa uma busca nova.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não. O texto buscado só existe na memória da UI e da aba. |
| Expõe algo novo via IPC? | Dois canais com entrada validada por esquema (texto limitado a 1000 caracteres). Nada é exposto à página. |
| Permissão sensível? | Não. |
| Memória/CPU | Desprezível; a busca é do próprio Chromium. |
| Log | Nada. O texto buscado nunca vai para log. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02, CA-03 | regra | `src/main/domain/find/find-in-page.test.ts` |
| CA-02, CA-03, CA-06 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| Atalho | mapa de atalhos | `src/main/domain/shortcuts.test.ts` |
| CA-01 a CA-06 | E2E | `tests/e2e/find-in-page.spec.ts` |

## 9. Tarefas

- [x] Regra e atalho
- [x] Gerenciador de abas e adaptador
- [x] Canais IPC
- [x] Barra de busca
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Onde fica a barra | Na barra de ferramentas, ao lado do endereço: uma barra sobre a página exigiria tirar a página da janela (BUG-001), e aí os destaques não apareceriam |
| 2 | O que fazer com a seleção ao fechar | `keepSelection`, como o Chrome |

## 11. Homologação

- [ ] Buscar numa página longa real (ex.: um artigo da Wikipédia)
- [ ] Testado em: Windows · Linux

## Histórico

- 2026-11-17: criada e implementada.
