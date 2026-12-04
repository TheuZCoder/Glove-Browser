# FEAT-128 — Páginas internas param de se atualizar com a janela escondida

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/128-paginas-internas-escondidas` |
| **Requisitos** | RNF-PERF-01, RF-RES-05 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove (rotina diária de RAM e CPU) · 2026-12-04 |

## 1. Problema

Cinco telas internas se atualizam sozinhas enquanto estão abertas: o gerenciador de tarefas (FEAT-031) e "O que o Glove enviou" (FEAT-051) a cada 2 s, "Quem te segue" (FEAT-056) e o diário de permissões (FEAT-062) a cada 10 s, e as abas guardadas (FEAT-120) a cada 30 s. Se o usuário minimiza o Glove, esconde a janela ou bloqueia a tela com uma delas aberta, as leituras continuam a noite toda. No gerenciador de tarefas, cada leitura faz o processo principal consultar todos os processos do sistema (`app.getAppMetrics()`) e a interface redesenhar a tabela, para ninguém ver.

## 2. Objetivo e fora de escopo

**Objetivo:** as leituras periódicas das páginas internas só rodam com a janela visível. Ao escondê-la, o temporizador é desarmado; ao mostrar de novo, a página lê na hora e volta ao ritmo de sempre.

**Fora de escopo:**
- Janela visível mas sem foco (o usuário olhando o gerenciador de tarefas enquanto usa outro programa): segue atualizando, porque ele pode estar vendo.
- As abas de sites: já congelam com a janela escondida (FEAT-103).

## 3. Histórias de usuário

- Como **quem deixa o gerenciador de tarefas aberto e minimiza o Glove**, quero **que ele pare de medir enquanto não estou vendo** para **o navegador não gastar CPU à toa**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Página interna aberta, janela visível | — | Lê na hora e de novo a cada intervalo, como antes | unitário · E2E |
| CA-02 | Página interna aberta | A janela some | Nenhuma leitura enquanto escondida | unitário |
| CA-03 | Página interna aberta, janela escondida | A janela volta | Lê na hora e retoma o intervalo | unitário |
| CA-04 | Página interna fechada | — | Temporizador desarmado e ouvinte de visibilidade solto | unitário |
| CA-05 | 10 abas, gerenciador de tarefas aberto, janela escondida, 1 min parado | Antes e depois | A CPU do processo principal cai | benchmark |

## 5. Comportamento e interface

**Fluxo principal**
1. A página interna monta e chama `pollWhileVisible(ler, intervalo)`.
2. Com `document.visibilityState` visível, lê na hora e arma o `setInterval`.
3. No `visibilitychange` para `hidden` (janela minimizada, escondida ou tela bloqueada), desarma o temporizador.
4. No `visibilitychange` de volta, lê na hora e arma de novo.
5. Ao fechar a página, solta o ouvinte e desarma.

O gerenciador de tarefas tinha a própria cópia desse laço; agora usa o `usePolledRead` das outras páginas.

**Estados de erro:** os de antes (a leitura que falha mostra o aviso de erro de comunicação).

**Acessibilidade:** não se aplica (nada muda na tela).

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui/shared` | `visible-polling.ts` (novo) | `pollWhileVisible`: temporizador armado só com a janela visível; recebe o documento para teste |
| `ui/shared` | `use-polled-read.ts` | Usa `pollWhileVisible` no lugar do `setInterval` |
| `ui/features` | `task-manager/TaskManagerPage.tsx` | Troca o laço próprio por `usePolledRead` |
| testes | `visible-polling.test.ts`, `tests/benchmark/hidden-window.spec.ts` | CA-01 a CA-05 |

Sem IPC novo, sem mudança no processo principal.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Igual em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Ver a seção 7.1. Memória: nada muda (um ouvinte de `visibilitychange` por página interna aberta). |
| Algum dado pode ir para log? Qual? | Nada novo. |

### 7.1 Medição

`tests/benchmark/hidden-window.spec.ts`, teste novo "gerenciador de tarefas aberto com a janela escondida" (`GLOVE_MEASURE=hidden`, sem ferramenta conectada): 10 abas, Shift+Esc abre o gerenciador, a janela some e o principal é medido num minuto parado. Rodadas alternadas, antes e depois, no contêiner de nuvem:

| Rodada | 1 | 2 | 3 | 4 | 5 | Mediana |
|---|---|---|---|---|---|---|
| CPU do principal, antes (ms/min) | 190 | 180 | 200 | 190 | 170 | **190** |
| CPU do principal, depois (ms/min) | 150 | 120 | 140 | 130 | 130 | **130 (−32%)** |
| Despertares do principal, antes (/min) | 421 | 443 | 450 | 476 | 405 | 443 |
| Despertares do principal, depois (/min) | 388 | 354 | 374 | 363 | 378 | 374 (−16%) |

As faixas não se cruzam (CPU 170–200 contra 120–150; despertares 405–476 contra 354–388). Sem o gerenciador de tarefas aberto, o mesmo cenário dá ~120 ms: com a mudança, a página aberta fica perto do custo de não tê-la aberta. Com a janela visível, nada muda.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-04 | Temporizador com documento de mentira e relógio falso | `src/ui/shared/visible-polling.test.ts` |
| CA-01 | Gerenciador de tarefas, conexões, abas guardadas e quem te segue seguem atualizando | `tests/e2e/task-manager.spec.ts` e os E2E de cada página |
| CA-05 | Medição com a janela escondida | `tests/benchmark/hidden-window.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `pollWhileVisible` e uso no `usePolledRead` e no gerenciador de tarefas
- [x] Testes dos critérios de aceite
- [x] Medição registrada no benchmark e no TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Parar também com a janela sem foco | Sim · Não | Não: visível sem foco ainda pode estar sendo olhada |

## 11. Homologação

- [ ] Abrir o gerenciador de tarefas (Shift+Esc), minimizar o Glove por um minuto e conferir no gerenciador de tarefas do Windows que o processo principal fica parado
- [ ] Voltar: os números aparecem atualizados na hora e seguem mudando a cada 2 s
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação, implementação e medição |
