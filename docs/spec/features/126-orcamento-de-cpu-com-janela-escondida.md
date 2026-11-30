# FEAT-126 — Orçamento de CPU parado com a janela escondida

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/126-orcamento-de-cpu-com-janela-escondida` |
| **Requisitos** | RNF-PERF-01, RF-RES-09, RF-RES-17 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove (rotina diária de RAM e CPU) · 2026-11-30 |

## 1. Problema

O orçamento de CPU por site (FEAT-053) mede todas as abas a cada 10 s enquanto existe alguma página aberta. Com a janela minimizada ou a tela bloqueada, a FEAT-103 congela todas as abas, e página congelada não roda: não há o que frear. Mesmo assim a medição continuava, a noite inteira se o computador ficasse bloqueado, acordando o processo principal para ler os processos do sistema e não achar nada.

## 2. Objetivo e fora de escopo

**Objetivo:** o temporizador do orçamento de CPU só fica armado enquanto alguma aba tem página rodando e **não congelada**. Esconder a janela (com tudo congelado) para a medição; mostrar de novo volta a medir.

**Fora de escopo:**
- O monitor de pressão de memória (FEAT-045, a cada 30 s com abas de fundo): segue armado, porque outros programas podem apertar a memória com o Glove escondido.
- O perfil Desempenho: já não tem orçamento nem congela a janela.

## 3. Histórias de usuário

- Como **quem deixa o navegador minimizado ou o computador bloqueado**, quero **que o Glove não acorde à toa** para **gastar menos bateria e CPU quando não estou usando**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Duas abas com página | A janela some e todas congelam; depois volta | Nenhuma página está acordada enquanto escondida; ao mostrar, volta a haver | unitário |
| CA-02 | A aba ativa toca som | A janela some | Ela não congela e a medição continua (um minerador numa aba que toca som ainda é medido) | unitário |
| CA-03 | Só a nova guia aberta | — | Não conta como página acordada | unitário |
| CA-04 | 10 abas, janela escondida, 1 min parado | Antes e depois | A CPU do processo principal cai, e esconder e mostrar continua devolvendo a aba rodando | benchmark · E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. A janela é minimizada, escondida ou a tela bloqueia: a FEAT-103 congela as abas dela.
2. Quando o congelamento termina, a suspensão avisa (`onWindowFrozen`) e o orçamento de CPU confere de novo se precisa medir: `hasPages` agora pergunta a cada janela se ela tem página acordada (`WindowFreezing.hasAwakePage`).
3. Sem página acordada em nenhuma janela, o `setInterval` é desarmado (e as páginas freadas são soltas, como já era sem páginas).
4. A janela volta: as abas descongelam, o aviso vem de novo e a medição recomeça.

Abas que a FEAT-103 deixa rodando (tocando som, fixadas, carregando, com notificações) mantêm a medição.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O congelamento falha | Nada novo; o orçamento confere de novo assim mesmo | O erro do congelamento, como antes |

**Acessibilidade:** não se aplica (sem interface).

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `application` | `tab-freezing.ts` | `hasAwakePage()`: alguma aba rodando e não congelada |
| `composition` | `cpu-budget.ts`, `tab-suspension.ts`, `resource-guards.ts` | `hasPages` usa `hasAwakePage`; o fim do congelamento da janela reagenda o orçamento |
| testes | `tab-manager.freeze.test.ts`, `tests/benchmark/hidden-window.spec.ts` | CA-01 a CA-04 |

`TabManager` está no limite de linhas do lint: a pergunta mora no `WindowFreezing` dele, que já conhece as abas e o congelamento.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Igual em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | `tests/benchmark/hidden-window.spec.ts` (`GLOVE_MEASURE=hidden`, sem ferramenta conectada): 10 abas, janela escondida, 1 min parado. 5 rodadas alternadas de cada lado: **CPU do processo principal 100 / 100 / 100 / 100 / 100 ms antes, 80 / 80 / 90 / 80 / 80 ms depois (mediana 100 → 80 ms por minuto, −20%)**. Despertares das threads do principal: mediana 395 → 353 por minuto, mas as rodadas variam de 277 a 493 dos dois lados (ruído). Uma medição custa ~0,6 ms com 10 abas (`app.getAppMetrics()` e o processo de cada aba). Memória: nada muda. Com a janela visível, o comportamento é o de antes (a aba ativa nunca congela). |
| Algum dado pode ir para log? Qual? | Nada novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-03 | `hasAwakePage` com a janela escondida, som e nova guia | `src/main/application/tab-manager.freeze.test.ts` |
| CA-04 | Medição com a janela escondida; E2E de esconder e mostrar | `tests/benchmark/hidden-window.spec.ts`, `tests/e2e/hidden-window-freeze.spec.ts`, `tests/e2e/cpu-budget.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `hasAwakePage` e o aviso do fim do congelamento
- [x] Testes dos critérios de aceite
- [x] Medição registrada no benchmark e no TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Parar também o monitor de pressão de memória com a janela escondida | Sim · Não | Não: é quando outro programa mais pode precisar da memória, e ele só lê um número do sistema a cada 30 s |

## 11. Homologação

- [ ] Minimizar o Glove com algumas abas abertas e conferir no gerenciador de tarefas do Windows que o processo principal fica parado
- [ ] Voltar e conferir que uma página que abusa da CPU ainda é freada depois de 30 s
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-30 | Criação, implementação e medição |
