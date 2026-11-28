# FEAT-059 — Dieta de página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/059-dieta-de-pagina` |
| **Requisitos** | RF-RES-10 (novo), RF-RES-04 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 8 (ideia 9 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Páginas de notícia e de loja passam fácil de 10 MB, quase tudo vídeo que toca sozinho e fontes da web. Os "modos de economia" antigos (Opera Turbo, Chrome Lite) passavam o tráfego por servidores da empresa. Não existe dieta 100% local.

## 2. Objetivo e fora de escopo

**Objetivo:**
- No perfil **Economia**, a página que passa de **3 MB** deixa de baixar **vídeo, áudio e fontes da web** até trocar de documento.
- A barra mostra "Dieta: N itens parados"; um clique libera o site até fechar o Glove e recarrega a página.
- Nos outros perfis, nada é ouvido nem contado.

**Fora de escopo:**
- Parar imagens: sem elas o conteúdo some; o ganho de "imagens fora da tela" exige mexer na página.
- Dizer quantos MB foram economizados: o pedido é parado antes de existir resposta, então o tamanho não é conhecido. O aviso conta os pedidos.
- Liberar sites para sempre: a liberação vale até fechar o Glove.
- Orçamento escolhido pelo usuário: começa fixo no perfil; vira opção se for pedido.

## 3. Histórias de usuário

- Como **quem usa internet móvel ou máquina fraca**, quero **que páginas pesadas parem o que é dispensável** para **gastar menos dados, memória e CPU**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Perfil Economia | A página baixa mais de 3 MB e depois pede uma fonte | A fonte não sai e a barra diz "Dieta: 1 item parado" | unitário · E2E |
| CA-02 | Página em dieta | A aba vai para outra página | A conta recomeça e a dieta sai | unitário |
| CA-03 | Página em dieta | O usuário clica no aviso | O site é liberado até fechar o Glove, a página recarrega e baixa tudo | unitário · E2E |
| CA-04 | Perfil Equilíbrio ou Desempenho | Qualquer página | Nada é ouvido nem parado; mudar de perfil solta as páginas em dieta | unitário · E2E |
| CA-05 | Em dieta | A página pede a si mesma, scripts, estilos, imagens ou dados | Tudo isso passa | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Com o perfil Economia, cada sessão de página ganha um ouvinte de `webRequest.onCompleted` (só leitura). O peso de cada resposta é o `Content-Length`; o que veio do cache não conta.
2. A resposta do documento principal começa uma página nova para aquele conteúdo.
3. Passou de 3 MB, a `PageDiet` põe o conteúdo em dieta no `RequestGate` da sessão: pedidos `media` e `font` dele são cancelados, e cada um soma no aviso.
4. "Carregar tudo" (`tabs:release-diet`) libera o site da aba ativa nesta execução e recarrega.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Resposta sem `Content-Length` ou interrompida | Ela não conta: a dieta erra para o lado de deixar passar | Nada |

**Acessibilidade:** o aviso é um botão com nome "Esta página passou de 3 MB e o Glove parou vídeos e fontes. Carregar tudo neste site".

**Textos:** `pt-BR/insights.ts` (`pageDiet`), `pt-BR/settings.ts` (dica do perfil Economia).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `page-status.ts` (`dietTrimmed`), canal `tabs:release-diet` | Aviso |
| `domain` | `resources/page-diet.ts` | Peso por perfil, o que é dispensável, bytes da resposta |
| `application` | `page-diet.ts`, `tab-record.ts` | Conta por página, dieta e liberação |
| `infrastructure` | `electron/page-weight.ts`, `electron/request-gate.ts` | Ouvir respostas; cancelar vídeo, áudio e fontes |
| `composition` | `page-diet.ts`, `resource-guards.ts`, `browsing-sessions.ts`, `tor.ts`, `index.ts` | Sessões, perfil e o comando |
| `ui` | `PageStatusChips.tsx`, `BrowserChrome.tsx` | Aviso |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Vale em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, um comando sem entrada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Fora do perfil Economia, nenhum ouvinte. Nele, uma soma por resposta e um teste de conjunto por pedido da página em dieta. Bloquear fontes da web também tira uma fonte de fingerprinting. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-04, CA-05 | Regras | `src/main/domain/resources/page-diet.test.ts` |
| CA-01 a CA-04 | Conta e dieta | `src/main/application/page-diet.test.ts` |
| CA-05 | Cancelamento | `src/main/infrastructure/electron/request-gate.test.ts` |
| CA-01, CA-03, CA-04 | Página pesada que pede uma fonte | `tests/e2e/page-diet.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-RES-10 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Em que perfil | Todos · Só Economia · Opção à parte | Só Economia: quem escolheu economizar aceita perder vídeo e fontes |
| 2 | O que parar | Vídeo/áudio · Fontes · Imagens | Vídeo, áudio e fontes. Imagens ficam |
| 3 | Como medir | `Content-Length` · Protocolo de depuração | `Content-Length` em `onCompleted`: sem anexar depurador a cada aba |

## 11. Homologação

- [ ] Verificado em sites reais pesados (notícias, lojas) no perfil Economia
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
