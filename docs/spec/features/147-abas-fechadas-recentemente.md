# FEAT-147 — Abas fechadas recentemente no menu da aba

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/147-abas-fechadas-recentemente` |
| **Requisitos** | RF-NAV-06 (ampliado) |
| **Pilar principal** | Interface e usabilidade |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-09 |

## 1. Problema

O Glove guarda na memória as 25 últimas abas fechadas de cada janela (FEAT-017), mas só deixa reabri-las uma por vez, da mais nova para a mais antiga, com Ctrl+Shift+T ou "Reabrir aba fechada". Quem fechou sem querer uma aba que fechou há três abas precisa reabrir as três e fechar de novo as duas que não queria, sem ver antes o que vai voltar. E quem não conhece o atalho nem sabe que a lista existe.

## 2. Objetivo e fora de escopo

**Objetivo:**
- O menu do botão direito da aba ganha "Abas fechadas recentemente", logo depois de "Reabrir aba fechada", com as 10 últimas abas fechadas da janela pelo título (ou pelo site, quando não há título), da mais nova para a mais antiga.
- Escolher uma reabre só ela, no lugar em que estava e com o histórico de voltar e avançar, como o Ctrl+Shift+T; as outras continuam na lista.
- "Reabrir aba fechada" passa a mostrar o atalho (Ctrl+Shift+T), para ensinar quem usa o mouse.

**Fora de escopo:**
- Reabrir uma janela que já fechou (a pilha é da janela e vai embora com ela). Feito no [FEAT-148](148-nova-janela-e-reabrir-janela.md).
- Gravar a lista em disco: continua só na memória, e apagar o histórico continua esquecendo-a (FEAT-023).
- Ícone do site em cada item: exigiria guardar o ícone de cada aba fechada; o título basta para reconhecer.

## Por que vale a pena

Candidatos avaliados com o filtro do Matheus (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **"Abas fechadas recentemente" no menu da aba** | **Escolhido.** Fechar a aba errada é das coisas mais comuns ao navegar, e muitas vezes a pessoa só percebe depois de fechar outras. Ajuda de fato: clique direito em qualquer aba, "Abas fechadas recentemente", e a aba certa volta num clique, sem reabrir e fechar de novo as do meio; verificar fechando três abas e reabrindo a primeira pela lista. Viável sem dependência e sem custo: a pilha já está na memória e o menu é montado no clique e descartado. Não é refinamento de algo já feito: hoje não há como ver nem escolher as abas fechadas. Era o próximo candidato registrado pelo FEAT-144. |
| Abrir na janela Tor pelas sugestões da barra (pendente do FEAT-138/141) | Descartado: mais um incremento de uma série que já rende pouco, e caso de nicho. |
| "Mover aba para uma janela nova" no menu da aba | Descartado por ora: menos frequente no dia a dia e bem maior (passar a view e o estado da aba entre janelas, sessão, divisão de tela), não cabe com folga num PR revisável. |

## 3. Histórias de usuário

- Como **quem fecha várias abas seguidas**, quero **ver as abas fechadas e reabrir só a que fechei sem querer** para **não reabrir e fechar de novo as outras**.
- Como **quem usa mais o mouse**, quero **achar as abas fechadas pelo menu da aba** sem saber de atalho.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Abas fechadas na janela | O menu da aba abre | "Abas fechadas recentemente" lista as até 10 últimas, da mais nova para a mais antiga | unitário + E2E |
| CA-02 | Aba fechada sem título ou com título longo/quebrado | A lista é montada | Mostra o site; o título vira uma linha de até 60 caracteres; `&` aparece como está | unitário |
| CA-03 | A lista com várias abas | Escolher uma do meio | Só ela reabre, ativa, no lugar em que estava e com o histórico; sai da lista; Ctrl+Shift+T segue pela mais nova | unitário |
| CA-04 | Três abas fechadas | Escolher a mais antiga pelo menu | Ela volta e as outras duas continuam na lista | E2E |
| CA-05 | A aba reaberta pela lista | O menu abre de novo | Ela não está mais na lista | E2E |
| CA-06 | Nenhuma aba fechada | O menu da aba abre | "Abas fechadas recentemente" aparece desligado, sem submenu | E2E |
| CA-07 | No limite de abas da janela | Escolher uma da lista | Nada abre e ela continua na lista | unitário (mesmo caminho do Ctrl+Shift+T) |

## 5. Comportamento e interface

**Fluxo principal**
1. Clique direito numa aba (ou tecla de menu com a aba em foco).
2. Depois de "Reabrir aba fechada (Ctrl+Shift+T)", o item "Abas fechadas recentemente ▸" abre a lista.
3. Escolher um título reabre a aba pelo mesmo caminho do Ctrl+Shift+T (FEAT-017).

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| A aba já saiu da pilha (apagar histórico com o menu aberto) | Nada abre | nada |
| Limite de abas | Nada abre, como no Ctrl+Shift+T | nada |

**Acessibilidade:** menu nativo do sistema, navegável pelas setas; o submenu abre com → ou Enter.

**Textos:** no processo principal, como os outros itens do menu da aba (FEAT-090).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `tab-menu/tab-menu.ts` | `recentlyClosedItems` e `recentlyClosedLabel`: até 10, rótulo numa linha, site quando sem título, `&` dobrado |
| `application` | `closed-tabs.ts`, `tab-manager.ts` | Cada aba fechada ganha `closedId`; `recent(limit)`, `take(closedId?)`; `TabManager.recentlyClosed` e `reopenClosed(closedId?)` |
| `composition` | `tab-menu.ts` | `recentlyClosedMenuItem`: o submenu nativo, montado a cada clique |

### 6.2 Contratos IPC

Nenhum canal novo: o menu já é pedido por `tabs:show-menu` e montado no principal.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? Modo privado? | Não. A pilha continua só na memória da janela; na janela privada some ao fechar, como antes |
| Expõe algo novo à página ou à UI? | Não. Os títulos ficam no principal e vão só para o menu nativo |
| Permissão sensível? | Não |
| Memória/CPU | Um número por aba fechada (no máximo 25 por janela). Nada residente nem periódico: a lista é lida no clique. Benchmark (abaixo) no ruído |
| Log | Nada |

**Medição** (`npm run benchmark`, build de produção, listas reais, Linux x64 4 núcleos, Xvfb, sem Playwright conectado; antes = develop, 2 rodadas de cada lado, 1ª rodada do antes descartada como aquecimento):

| Cenário | Antes | Depois (2 rodadas) |
|---|---:|---:|
| 1 aba (nova guia) | 298,2 MB | 300,3 · 300,1 MB |
| 10 abas carregadas | 429,1 MB | 429,3 · 429,8 MB |
| CPU ociosa, 10 abas | 0,1% | 0,2% · 0,2% |
| Despertares, 10 abas | 12/s | 12/s · 12/s |
| 30 abas carregadas | 658,2 MB | 661,5 · 659,1 MB |

Diferenças dentro do ruído do cenário (±1%); o código novo só roda quando o menu da aba abre.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Rótulos, limite de 10 | `src/main/domain/tab-menu/tab-menu.test.ts` |
| CA-03, CA-07 | Lista e reabrir uma específica | `src/main/application/tab-manager.session.test.ts` |
| CA-04, CA-05, CA-06 | Menu nativo trocado por um que guarda o menu | `tests/e2e/reopen-closed-tab.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `composition`
- [x] Testes dos critérios de aceite
- [x] Requisitos (RF-NAV-06) e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quantas na lista | 10 · todas as 25 | 10, como os outros navegadores; o resto segue no Ctrl+Shift+T |
| 2 | Onde | Menu da aba · menu próprio na barra | Menu da aba: já existe e já tem "Reabrir aba fechada"; nada novo na barra |

## 11. Homologação

- [ ] No Windows: fechar 3 abas, reabrir a mais antiga pelo menu da aba; título com `&` aparece certo
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-09 | Criação, implementação e testes |
