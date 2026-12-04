# FEAT-129 — Páginas internas param de ler números com a janela escondida

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/129-leituras-paradas-com-a-janela-escondida` |
| **Requisitos** | RNF-PERF-01, RF-RES-17 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove (rotina diária de RAM e CPU) · 2026-12-04 |

## 1. Problema

Algumas páginas internas pedem números novos ao processo principal de tempos em tempos: o gerenciador de tarefas (FEAT-031) e "O que o Glove enviou" (FEAT-051) a cada 2 s, "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062) a cada 10 s, as abas guardadas (FEAT-120) a cada 30 s. Se a pessoa minimiza a janela ou bloqueia a tela com uma delas aberta, as leituras continuam a noite inteira. A FEAT-103 congela as abas, mas não a interface, que segue acordando a si mesma e o processo principal (o gerenciador de tarefas lê todos os processos do sistema a cada leitura) para desenhar números que ninguém vê.

## 2. Objetivo e fora de escopo

**Objetivo:** as leituras periódicas das páginas internas só acontecem com a interface visível. Com a janela minimizada, escondida ou a tela bloqueada (`document.hidden`), o temporizador é desarmado; ao voltar, a página lê na hora e retoma o ritmo de antes.

**Fora de escopo:**
- Leituras que já são sob demanda (dica da aba, busca no histórico, sugestões da barra): não têm temporizador.
- O que o processo principal faz sozinho (orçamento de CPU, pressão de memória): coberto pela FEAT-126.

## 3. Histórias de usuário

- Como **quem deixa o gerenciador de tarefas aberto e minimiza o navegador**, quero **que o Glove não fique trabalhando para uma tela que ninguém vê** para **gastar menos CPU e bateria**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página interna com leitura periódica aberta e a janela visível | O tempo passa | Lê ao abrir e a cada intervalo, como antes | unitário |
| CA-02 | A mesma página aberta | A janela some (`document.hidden`) | Nenhuma leitura enquanto escondida | unitário |
| CA-03 | A janela escondida com a página aberta | A janela volta | Lê na hora e retoma o intervalo; nunca arma dois temporizadores | unitário |
| CA-04 | A página aberta | Ela fecha | O temporizador e o ouvinte de visibilidade saem | unitário |
| CA-05 | Gerenciador de tarefas aberto, 10 abas, janela escondida, 1 min parado | Antes e depois | A CPU do processo principal e da interface cai | benchmark |

## 5. Comportamento e interface

**Fluxo principal**
1. Uma página interna monta `usePolledRead` (o gerenciador de tarefas passou a usar o mesmo gancho, em vez de um temporizador próprio).
2. `pollWhileVisible` lê na hora e arma o `setInterval` se a interface está visível.
3. `visibilitychange` com `document.hidden`: desarma. Visível de novo: lê na hora e rearma.
4. Fechar a página solta o ouvinte e o temporizador.

Na tela, nada muda: ao voltar para a janela, os números são lidos no mesmo instante.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| A leitura falha | O aviso de erro de sempre (`onError`) | Nada novo |

**Acessibilidade:** não se aplica (sem interface nova).

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui/shared` | `poll-while-visible.ts` (novo) | Agenda uma leitura periódica só com o documento visível; sem React, testável com um documento de mentira |
| `ui/shared` | `use-polled-read.ts` | Usa `pollWhileVisible` no lugar do `setInterval` direto |
| `ui/features/task-manager` | `TaskManagerPage.tsx` | Troca o temporizador próprio por `usePolledRead` (mesma leitura, menos código) |
| testes | `poll-while-visible.test.ts`, `tests/benchmark/hidden-panels.spec.ts` | CA-01 a CA-05 |

A interface usa `document.hidden`, que o Chromium já põe em `true` quando a janela é minimizada, escondida ou coberta pela tela bloqueada (o `backgroundThrottling` da janela continua ligado). Não precisa de IPC novo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Igual em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | `tests/benchmark/hidden-panels.spec.ts` (`GLOVE_MEASURE=hidden-panels`, sem ferramenta conectada): 10 abas, gerenciador de tarefas aberto, janela escondida, CPU do processo principal e da interface em 1 min parado. 3 rodadas alternadas de cada lado: **principal 140 / 140 / 150 ms antes, 90 / 90 / 90 ms depois (mediana 140 → 90 ms por minuto, −36%); interface 70 / 80 / 80 ms antes, 40 / 50 / 30 ms depois (mediana 80 → 40 ms, −50%)**. Memória: um ouvinte de evento por página aberta. Com a janela visível, nada muda. |
| Algum dado pode ir para log? Qual? | Nada novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-04 | Temporizadores falsos e documento de mentira | `src/ui/shared/poll-while-visible.test.ts` |
| CA-05 | Medição com a janela escondida e o gerenciador aberto | `tests/benchmark/hidden-panels.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `pollWhileVisible` e `usePolledRead` com ele
- [x] Gerenciador de tarefas no gancho comum
- [x] Testes dos critérios de aceite
- [x] Medição registrada no benchmark e no TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ao voltar, esperar o próximo intervalo ou ler na hora | Esperar · Ler na hora | Ler na hora: a pessoa voltou para ver os números, e uma leitura só não pesa |

## 11. Homologação

- [ ] Abrir o gerenciador de tarefas, minimizar o Glove e conferir no gerenciador de tarefas do Windows que o processo principal e o da interface ficam parados
- [ ] Voltar e conferir que os números aparecem atualizados na hora e seguem mudando a cada 2 s
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação, implementação e medição |
