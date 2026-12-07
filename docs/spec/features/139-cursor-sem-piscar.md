# FEAT-139 — Cursor de texto da interface parado, sem piscar

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/139-cursor-sem-piscar` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02, RNF-A11Y-03 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-07 |

## 1. Problema

O Glove abre na nova guia com o foco na busca. O cursor de texto piscando faz o Chromium acordar o processo da interface 8 vezes por segundo e a GPU desenhar um quadro novo a cada meio segundo, sem fim, enquanto a janela está à vista e ninguém mexe nela. Medido: com o Glove parado na nova guia, a interface gastava ~120 ms e a GPU ~100 ms de CPU por minuto, só pelo cursor. O mesmo vale para qualquer campo da interface com o foco (barra de endereço, busca do histórico, das configurações, das abas).

## 2. Objetivo e fora de escopo

**Objetivo:** o cursor de texto dos campos da interface fica aceso e parado. Ele continua visível e no mesmo lugar; só deixa de piscar. Com a nova guia parada, a interface e a GPU vão a ~0 de CPU.

**Fora de escopo:**
- O cursor dentro das páginas da web: é da página, e o Glove não muda o estilo dos sites.
- Esconder o cursor ou mudar a cor ou a largura dele.
- Uma opção para voltar a piscar (YAGNI; o cursor parado também é o que a WCAG 2.2.2 recomenda para movimento contínuo).

## 3. Histórias de usuário

- Como **usuário que deixa o Glove aberto na nova guia**, quero que o navegador parado não gaste processador nem bateria.
- Como **usuário que digita na barra de endereço**, quero continuar vendo onde está o cursor.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O Glove aberto na nova guia | O campo com o foco é lido | O estilo calculado tem `caret-animation: manual` | E2E |
| CA-02 | O Glove parado na nova guia, sem ferramenta conectada | 60 s de medição, depois de 5 s | A CPU da interface e da GPU cai na mediana de 3 rodadas, e a interface não acorda mais 8 vezes por segundo | benchmark (manual) |
| CA-03 | Um campo com o foco | Olhar a tela | O cursor continua visível, aceso | manual (captura com `caret: 'initial'` conferida) |

## 5. Comportamento e interface

1. Um campo da interface ganha o foco: o cursor aparece aceso, como antes.
2. O cursor não apaga e acende mais; segue o texto ao digitar, como sempre.

**Estados de erro:** não se aplica. Num Chromium sem `caret-animation`, a regra é ignorada e o cursor volta a piscar, sem quebrar nada.

**Acessibilidade:** menos movimento contínuo na tela (RNF-A11Y-03); o cursor fica sempre visível, em vez de sumir metade do tempo. O leitor de tela não muda.

**Textos:** nenhum.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| UI | `src/ui/app/styles/base.css` (`:root`) | `caret-animation: manual`, que é herdada por todos os campos |
| testes | `tests/e2e/steady-caret.spec.ts`, `tests/benchmark/blinking-caret.spec.ts` | CA-01 e a medição |

Só CSS. A propriedade `caret-animation` (CSS UI 4) está no Chromium desde a versão 140; o Electron 45 usa o Chromium 142. Com `manual`, o navegador não pisca o cursor.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada. CPU: medida com `blinking-caret.spec.ts` |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, Xvfb, GPU por software, build de produção, sem ferramenta conectada, 3 rodadas de cada, Glove parado na nova guia com o foco na busca, 60 s começando 5 s depois de abrir):

```sh
npm run build && GLOVE_MEASURE=caret xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blinking-caret
```

| | Interface (ms) | GPU (ms) | Principal (ms) | Interface acorda |
|---|---|---|---|---|
| Antes (piscando) | 140 / 120 / 100 (mediana 120) | 100 / 90 / 100 (mediana 100) | 50 / 50 / 50 | 8 /s |
| **Depois (parado)** | 10 / 0 / 20 (mediana 10) | 0 / 0 / 0 | 50 / 50 / 50 | 0 /s |

Numa medição exploratória de 20 s com 10 abas de sites carregadas (a da frente é uma página da web, sem campo da interface com o foco), a interface já ficava em 0: o custo é só de quando um campo da interface tem o foco, que é o estado da nova guia.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | estilo calculado do campo com o foco | `tests/e2e/steady-caret.spec.ts` |
| CA-02 | medição manual | `tests/benchmark/blinking-caret.spec.ts` |
| CA-03 | captura conferida na implementação | manual |

## 9. Tarefas

- [x] Spec
- [x] CSS
- [x] Teste CA-01
- [x] Medição antes e depois (CA-02)
- [x] `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Parar só a busca da nova guia ou todos os campos? | Só a nova guia; todos | Todos: a regra é uma só no `:root`, e qualquer campo com o foco tem o mesmo custo |
| 2 | Piscar alguns segundos e depois parar (como o macOS)? | Animar `caret-color` à mão por 5 s; parado desde o início | Parado: a animação manual também acordaria a interface, e o cursor aceso é sempre visível |

## 11. Homologação

- [ ] No Windows, abrir o Glove: o cursor aparece na busca da nova guia, aceso e parado
- [ ] Digitar na barra de endereço e na busca das configurações: o cursor segue o texto normalmente
- [ ] Gerenciador de tarefas do Windows com o Glove parado na nova guia: a CPU fica em 0%
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-07 | Criação, implementação e medição (rotina diária de RAM e CPU) |
