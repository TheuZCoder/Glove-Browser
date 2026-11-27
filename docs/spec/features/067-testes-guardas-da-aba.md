# FEAT-067 — Testes das guardas de navegação, pop-ups e downloads

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/067-testes-guardas-aba` |
| **Requisitos** | RNF-SEG-05, RF-NAV-04, RF-DAT-03, RNF-QUA |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 11 |
| **ADRs relacionados** | ADR-0013 (itens 13 a 15) |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

As regras que impedem uma aba de navegar para fora da web, de abrir janelas sem gesto e de chamar programas externos moravam dentro de `tab-surface.ts`, que importa o Electron. Por isso não tinham teste unitário (0% de cobertura): só os E2E, que cobrem poucos casos. O `download-tracker.ts` estava com 6%.

Escrevendo os testes, um caso apareceu: o Glove juntava o nome sugerido do download à pasta de downloads sem tirar pastas do nome. O Chromium já limpa o nome que o site manda, então hoje isso não abre brecha, mas `../../.bashrc` viraria um arquivo fora da pasta se essa limpeza mudar.

## 2. Objetivo e fora de escopo

- **Objetivo:** testar cada decisão das guardas sem o Electron, e o download só gravar dentro da pasta escolhida, por conta própria.
- **Fora de escopo:** aviso de arquivo executável e "Mark of the Web" no Windows (a confirmar no Windows antes de virar feature).

## 3. Histórias de usuário

- Como usuário, quero que um site não leve a aba para `file://`, para a UI ou para um programa do sistema sem a minha confirmação.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma aba | Navega ou é redirecionada para `file:`, `javascript:`, `glove:`, `data:`, `chrome:`, `view-source:` | Cancelado, sem perguntar nada, mesmo com gesto | unitário |
| CA-02 | Uma aba | Navega para `mailto:`/`magnet:` | Só com gesto recente (5 s) pergunta, uma vez por gesto; redirecionamento nunca pergunta; Shift/Esc não contam como gesto | unitário |
| CA-03 | Uma aba | `window.open` | Sem gesto: negado e avisado. Com gesto: aba do Glove com as `webPreferences` de toda aba, por cima das da página; um gesto libera um pop-up; esquemas fora da web nunca abrem janela | unitário |
| CA-04 | Um download | O nome sugerido tem pasta (`../`, `\`, `/`) ou caractere de controle | O arquivo fica na pasta de downloads, só com o nome | unitário |
| CA-05 | Downloads | Nome repetido, "salvar como" cancelado, progresso, "mostrar na pasta" | Número no nome, sai da lista, nome do diálogo, só mostra (nunca abre) | unitário |

## 5. Comportamento e interface

Nada muda para o usuário, salvo o CA-04, que hoje o Chromium já garante.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `downloads/safe-file-name.ts` | Só o nome do arquivo, sem pasta |
| `infrastructure` | `electron/tab-guards.ts` (novo, só `import type` do Electron) | Gesto, `window.open`, `will-navigate`, `will-redirect` |
| `infrastructure` | `electron/tab-surface.ts` | Usa `guardPage`; perde cerca de 75 linhas |
| `infrastructure` | `electron/download-tracker.ts` | Usa `safeFileName` |

## 7. Privacidade, segurança e recursos

As guardas mudaram de arquivo sem mudar de comportamento (os E2E de pop-ups, protocolos externos e HTTPS por padrão continuam passando). Sem efeito em memória ou CPU.

## 8. Plano de testes

`tab-guards.test.ts` (23), `download-tracker.test.ts` (11), `safe-file-name.test.ts` (15) e o E2E completo.

## 9. Tarefas

- [x] Spec
- [x] Extrair `guardPage` e testar
- [x] Testes do `download-tracker` e `safeFileName`

## 10. Decisões e perguntas em aberto

- Aviso para executáveis baixados e "Mark of the Web" no Windows: conferir o que o Electron 45 já faz antes de propor.

## 11. Homologação

- [ ] Pop-ups, `mailto:` e downloads funcionam como antes no Windows

## Histórico

- 2026-11-27: criada (Fase 11, item 4).
