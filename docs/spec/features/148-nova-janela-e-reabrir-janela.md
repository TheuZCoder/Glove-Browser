# FEAT-148 — Nova janela e reabrir a janela fechada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/148-nova-janela-e-reabrir-janela` |
| **Requisitos** | RF-NAV-43 |
| **Pilar principal** | Interface e usabilidade |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-10 |

## 1. Problema

O Glove não tem como abrir uma segunda janela normal: Ctrl+N não faz nada, e só a janela privada e a Tor têm botão e atalho. Quem quer separar o trabalho das compras em duas janelas, ou arrastar uma janela para o outro monitor, não consegue. E quem tinha duas janelas e fecha uma sem querer perde todas as abas dela de uma vez: Ctrl+Shift+T só conhece as abas fechadas da própria janela, e a pilha some com a janela (FEAT-147 §2).

## 2. Objetivo e fora de escopo

**Objetivo:**
- Ctrl+N abre uma janela normal com a nova guia, de qualquer janela (como nos outros navegadores, também da privada). O menu da aba ganha "Nova janela (Ctrl+N)" para quem usa o mouse, e a lista de atalhos das configurações (FEAT-146) mostra o atalho.
- Fechar uma janela normal guarda na memória as abas com página web dela e qual estava na frente; as 5 últimas janelas fechadas ficam.
- Numa janela normal sem aba fechada, Ctrl+Shift+T reabre a última janela fechada inteira. A lista "Abas fechadas recentemente" do menu da aba mostra, depois das abas, cada janela como "Janela com 3 abas: <título da aba da frente>", e reabre a escolhida.
- A janela volta como a sessão restaurada (FEAT-024): só a aba da frente carrega; as outras ficam suspensas até o usuário ir para elas, e as fixadas continuam fixadas.

**Fora de escopo:**
- Histórico de voltar e avançar de cada aba e tamanho/posição da janela: a janela volta como na sessão restaurada. Fica no TODO.
- Gravar em disco: a lista fica só na memória e some ao fechar o Glove. Fechar a última janela continua encerrando o Glove (RF-RES-06), e "Reabrir as abas" ao abrir (FEAT-024) continua cuidando desse caso.
- Janelas privadas e Tor: nunca entram na lista, e a janela privada não reabre janela normal (nem pelo atalho nem pelo menu).
- Um botão na barra para a janela nova: a barra já tem muitos botões; o atalho e o menu da aba bastam.

## Por que vale a pena

Candidatos avaliados com o filtro do Matheus (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Nova janela (Ctrl+N) e reabrir a janela fechada** | **Escolhido.** Ao avaliar o item do TODO "reabrir a janela inteira" (FEAT-147 §2), apareceu um buraco maior: o Glove não abre uma segunda janela normal de jeito nenhum, e Ctrl+N é dos atalhos mais usados em qualquer navegador. Ajuda de fato: Ctrl+N abre a janela; fechar uma janela com abas e apertar Ctrl+Shift+T na outra traz tudo de volta; verificar com duas janelas, fechando uma pelo X. Viável sem dependência e sem custo: a janela nova é a mesma da partida, e guardar a janela fechada é uma lista de endereços e títulos na memória (no máximo 5 × 30 abas), lida só no clique ou no atalho. Não é refinamento: as duas coisas não existiam. |
| Reabrir só a janela fechada (sem Ctrl+N) | Descartado sozinho: sem Ctrl+N quase nunca há duas janelas normais (só ao abrir o Glove de novo ou com a sessão restaurada), então quase nunca haveria janela para reabrir. Entrou junto com o Ctrl+N. |
| Abrir na janela Tor pelas sugestões da barra (pendente do FEAT-138/141) | Descartado: mais um incremento de uma série que já rende pouco, e caso de nicho. |
| "Mover aba para uma janela nova" no menu da aba | Descartado por ora: bem maior (passar a view e o estado da aba entre janelas, sessão, tela dividida). Fica mais fácil de propor agora que há janela normal nova. |

## 3. Histórias de usuário

- Como **quem trabalha com duas telas**, quero **abrir uma segunda janela normal com Ctrl+N** para **deixar uma em cada tela**.
- Como **quem fechou a janela errada**, quero **trazê-la de volta com Ctrl+Shift+T ou pelo menu da aba** para **não reabrir as abas uma por uma**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma janela aberta | Ctrl+N | Abre uma janela normal com a nova guia | unitário + E2E |
| CA-02 | Duas janelas normais, a segunda com abas | A segunda fecha pelo X | As abas dela ficam na lista das janelas fechadas | unitário + E2E |
| CA-03 | Janela normal sem aba fechada | Ctrl+Shift+T | A última janela fechada volta, com as abas na ordem e a mesma aba na frente; sai da lista | unitário + E2E |
| CA-04 | Janela fechada na lista | Menu da aba → "Abas fechadas recentemente" | Mostra "Janela com N abas: <título>"; escolher reabre essa janela | unitário + E2E |
| CA-05 | Menu da aba | "Nova janela (Ctrl+N)" | Abre uma janela normal | E2E |
| CA-06 | Janela privada | Ctrl+Shift+T sem aba fechada | Nada abre; a janela normal fechada continua na lista; a privada nunca entra na lista | unitário + E2E |
| CA-07 | Janelas fechadas na lista | Apagar o histórico (todo ou de um site) | Somem as janelas, ou só as abas do site; a janela sem abas sai | unitário |
| CA-08 | Mais de 5 janelas fechadas | Fechar a 6ª | A mais antiga sai | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Ctrl+N (ou menu da aba → "Nova janela (Ctrl+N)") abre a janela normal.
2. A pessoa fecha uma janela normal pelo X: o principal guarda as abas dela antes de fecharem.
3. Na outra janela, Ctrl+Shift+T reabre primeiro as abas fechadas dessa janela; sem nenhuma, reabre a última janela fechada. Pelo menu da aba, escolhe a janela que quiser.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Nenhuma janela fechada | Ctrl+Shift+T não faz nada, como antes | nada |
| Janela com só a nova guia | Não entra na lista (não há o que reabrir) | nada |

**Acessibilidade:** atalho de teclado; menu nativo navegável pelas setas.

**Textos:** "Nova janela (Ctrl+N)", "Janela com 1 aba: …", "Janela com 3 abas: …"; na lista de atalhos, "Nova janela" e "Reabrir a aba ou a janela que você fechou".

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `keyboard-shortcuts.ts` | Comando `open-window` (Ctrl+N) |
| `domain` | `tab-menu/tab-menu.ts` | `closedWindowLabel` e `recentlyClosedWindowItems`: rótulo de cada janela |
| `application` | `closed-windows.ts`, `browser-commands.ts` | `ClosedWindows` (até 5, `take`, `forget` por site); Ctrl+Shift+T cai na janela quando não há aba |
| `composition` | `normal-windows.ts`, `window-lifecycle.ts`, `tab-menu.ts`, `saved-tabs.ts`, `key-input.ts`, `data-handlers.ts`, `private-memory.ts` | Guarda a janela no `close`, só normal; reabre por `openBrowserWindow('normal', saved)`; itens do menu da aba; esquece com o histórico. `private-memory.ts` tirou de `index.ts` o que as janelas privadas guardam, para o arquivo caber nas 400 linhas |

### 6.2 Contratos IPC

Nenhum canal novo: o atalho é lido no principal e o menu já é pedido por `tabs:show-menu`.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? Modo privado? | Não. Só na memória do principal; janelas privadas e Tor nunca entram; apagar o histórico esquece (FEAT-023) |
| Expõe algo novo à página ou à UI? | Não. Os títulos ficam no principal e vão só para o menu nativo |
| Permissão sensível? | Não |
| Memória/CPU | Até 5 janelas × 30 endereços e títulos na memória (poucos KB). Nada residente nem periódico: lido no atalho ou no clique. A janela reaberta carrega só a aba da frente. Benchmark (abaixo) no ruído |
| Log | Nada |

**Medição** (`npm run benchmark`, build de produção, listas reais, Linux x64 4 núcleos, Xvfb, sem Playwright conectado). As duas primeiras rodadas da develop deram ~20 MB a mais em todos os cenários, inclusive a nova guia, que este código não toca: a máquina oscilou. Por isso vale a comparação com a rodada da develop feita logo depois, intercalada:

| Cenário | Antes (develop, intercalada) | Depois (2 rodadas) |
|---|---:|---:|
| Partida até a barra | 303 ms | 298 · 296 ms |
| 1 aba (nova guia) | 299,7 MB | 300,8 · 299,9 MB |
| 10 abas carregadas | 432,3 MB | 429,8 · 433,7 MB |
| CPU ociosa, 10 abas | 0,2% | 0,3% · 0,1% |
| Despertares, 10 abas | 12/s | 12/s · 12/s |
| 10 abas, 9 suspensas | 332,6 MB | 332,9 · 332,7 MB |
| 30 abas carregadas | 660,5 MB | 661,9 · 660,8 MB |

Diferenças dentro do ruído (±1%): o código novo só roda ao fechar uma janela normal, no atalho e no clique do menu.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | Ctrl+N vira `open-window` | `src/main/domain/shortcuts.test.ts`, `src/main/application/browser-commands.test.ts` |
| CA-02, CA-03, CA-07, CA-08 | Lista, ordem, limite, esquecer por site | `src/main/application/closed-windows.test.ts` |
| CA-03, CA-06 | Ctrl+Shift+T sem aba fechada; só a janela normal | `src/main/application/browser-commands.test.ts`, `src/main/composition/normal-windows.test.ts` |
| CA-04 | Rótulos | `src/main/domain/tab-menu/tab-menu.test.ts` |
| CA-01 a CA-06 | Fluxo real com duas janelas | `tests/e2e/normal-windows.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `contracts`, `domain`, `application`, `composition`
- [x] Testes dos critérios de aceite
- [x] Requisitos (RF-NAV-43) e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ctrl+Shift+T: aba ou janela primeiro | Ordem global de fechamento · abas da janela primeiro | Abas da janela primeiro: previsível e sem guardar horário; a janela entra quando a pilha está vazia |
| 2 | Quantas janelas | 1 · 5 · 10 | 5: cobre o "fechei a errada" sem acumular |
| 3 | Ctrl+N na janela privada | Abre normal · não faz nada | Abre normal, como nos outros navegadores; nada da privada passa para ela |

## 11. Homologação

- [ ] No Windows: Ctrl+N abre a janela; fechar uma janela com 3 abas pelo X e apertar Ctrl+Shift+T na outra traz as 3; a lista "Abas fechadas recentemente" mostra a janela
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-10 | Criação, implementação e testes |
