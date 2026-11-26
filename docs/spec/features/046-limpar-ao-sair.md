# FEAT-046 — Limpar ao sair

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/046-limpar-ao-sair` |
| **Requisitos** | RF-PRV-14 (novo), RF-PRV-07 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | D-20 (opção B), FEAT-023 (limpar dados de navegação) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Nas janelas normais, cookies e dados dos sites ficam guardados entre execuções, como no Chrome. Quem quer começar cada execução sem rastros precisa abrir "Limpar dados de navegação" toda vez, ou usar só janelas privadas e entrar de novo em todas as contas.

## 2. Objetivo e fora de escopo

**Objetivo:** uma opção, desligada por padrão, que apaga cookies, dados dos sites e cache das janelas normais ao fechar o Glove, menos os de uma lista de sites que o usuário quer manter (o e-mail, o banco).

**Fora de escopo:**
- Histórico, favoritos, permissões e zoom: ficam. Quem quer apagar esses usa "Limpar dados de navegação" (FEAT-023).
- Janelas privadas e Tor: já não guardam nada em disco.
- Limpar ao abrir. Se o Glove for morto à força, a limpeza fica para a próxima saída normal (ver decisão 2).

## 3. Histórias de usuário

- Como **usuário preocupado com rastreamento**, quero **que os cookies sumam ao fechar o Glove** para **cada execução começar limpa**, sem perder o login dos poucos sites que eu escolho.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Opção ligada, sem sites mantidos | O Glove fecha | Cookies, armazenamento dos sites (localStorage, IndexedDB, service workers…) e cache das janelas normais são apagados | unitário · E2E |
| CA-02 | Opção ligada, `fica.test` mantido | O Glove fecha | Os cookies e dados de `fica.test` e dos subdomínios dele ficam; os dos outros sites saem | unitário · E2E |
| CA-03 | Opção ligada | O Glove abre de novo | A opção e a lista continuam como estavam | unitário · E2E |
| CA-04 | Opção desligada (padrão) | O Glove fecha | Nada é apagado | unitário · E2E |
| CA-05 | Lista com algo que não é site | Salvar | O principal recusa com "Algum site da lista não é um endereço válido." e nada muda | unitário · E2E |
| CA-06 | A limpeza falha ou passa de 5 s | O Glove fecha | O Glove fecha mesmo assim e registra o problema | unitário |

## 5. Comportamento e interface

Configurações → **Limpar ao sair**: um interruptor e a lista de **Sites mantidos**, com um campo para adicionar e um botão para remover cada um. O que o usuário digita vira site (`https://mail.exemplo.com/x` vira `exemplo.com`), pela mesma regra do bloqueador. No máximo 100 sites.

**Fluxo principal**
1. O usuário fecha a última janela ou sai pelo menu.
2. No `will-quit`, com a opção ligada, o Glove adia a saída e limpa a sessão normal.
3. Sem sites mantidos: um pedido `clearData` com cookies, armazenamento e cache.
4. Com sites mantidos: os cookies dos outros sites saem um a um, e o resto sai num `clearData` com `excludeOrigins` (as origens conhecidas dos sites mantidos: o próprio site, `www.`, os domínios dos cookies, o histórico).
5. Depois, histórico e favoritos fecham, e o Glove sai.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| A limpeza falha | Nada; o Glove fecha | `Glove: falha ao limpar os dados ao sair.` com o erro |
| A limpeza passa de 5 s | Nada; o Glove fecha | `Glove: a limpeza ao sair passou do tempo.` |

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `clear-on-exit.ts` (novo), `settings.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | Tipo, limites, canal `settings:set-clear-on-exit` |
| `domain` | `clear-on-exit.ts` (novo), `preferences.ts` (versão 14) | Lista digitada para sites; leitura do disco |
| `application` | `exit-cleanup.ts` (novo), `settings-commands.ts` | Saída que espera a limpeza, com prazo; comando que confere e grava |
| `infrastructure` | `electron/browsing-data.ts` | `clearAllExcept(keepSites)` |
| `composition` | `exit-cleanup.ts` (novo), `settings-handlers.ts`, `browser-snapshot.ts`, `index.ts` | Liga ao `will-quit`; o `will-quit` antigo (fechar os bancos) passou para cá |
| `ui` | `features/settings/ClearOnExitSection.tsx` (novo), `i18n/pt-BR/settings.ts` | Interruptor e lista |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só a opção e a lista de sites mantidos, nas preferências. Não toca nas janelas privadas nem no Tor. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal novo só para a UI, com esquema estrito (até 100 entradas de até 2048 caracteres). |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nada enquanto o Glove roda; só um pedido de limpeza ao sair, com prazo de 5 s. |
| Algum dado pode ir para log? Qual? | Só o erro, sem sites. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Pedidos ao Electron com sessão falsa | `src/main/infrastructure/electron/browsing-data.test.ts` |
| CA-01, CA-04, CA-06 | Saída que espera, pedido repetido, falha, prazo | `src/main/application/exit-cleanup.test.ts` |
| CA-03, CA-05 | Versão 14 e migração da 13; lista inválida | `src/main/domain/preferences.test.ts`, `src/main/domain/clear-on-exit.test.ts` |
| CA-01 a CA-05 | Liga, mantém um site, fecha e reabre o mesmo perfil | `tests/e2e/clear-on-exit.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `contracts`, `domain`, `application`, `infrastructure`, `composition`, `ui`
- [x] Testes dos critérios de aceite
- [x] Requisito RF-PRV-14, D-20 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | O que apagar | Só cookies · Cookies, dados e cache · Tudo, com histórico | Cookies, dados e cache: é o que rastreia; histórico e favoritos são do usuário |
| 2 | E se o Glove for morto à força? | Limpar também ao abrir · Só ao sair | Só ao sair: limpar ao abrir atrasaria toda partida. A próxima saída normal apaga o que ficou |
| 3 | Lista por site ou por origem | Site · Origem exata | Site, como o resto do Glove: manter `exemplo.com` mantém `mail.exemplo.com` |

## 11. Homologação

- [ ] Verificado em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no tempo de fechar
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
