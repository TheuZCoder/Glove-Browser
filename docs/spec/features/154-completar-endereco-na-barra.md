# FEAT-154 — Completar o domínio na barra enquanto se digita

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/154-completar-endereco-na-barra` |
| **Requisitos** | RF-NAV-46 (novo), RF-DAT-04, RF-PRV-26 |
| **Pilar principal** | Recursos (usabilidade do dia a dia), com Privacidade (FEAT-100) |
| **Fase do TODO** | Fase 18 — Rotina diária de novas funções |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina noturna de novas funções · 2026-12-11 |

## 1. Problema

Para voltar a um site que a pessoa visita todo dia, ela digita o domínio inteiro (`github.com`) ou
procura com as setas na lista de sugestões. Digitar `git` e Enter vira uma busca no DuckDuckGo, o
que não é o que ela queria. Todo navegador grande completa o domínio na própria barra; o Glove
não completava.

Achado no caminho: `site.com:8080` digitado dava erro ("Apenas endereços HTTP ou HTTPS"), porque o
parser de URL lê `site.com:` como esquema. Só `localhost:3000` era tratado.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Uso real | Ajuda de fato | Viável | Não trivial | Resultado |
|---|---|---|---|---|---|
| **Completar o domínio na barra** | Sim: abrir um site conhecido pela barra é o gesto mais repetido do navegador | Sim: `git` + Enter abre o GitHub em vez de pesquisar; menos teclas e nada de setas. Verificar: visitar um site, digitar as 3 primeiras letras e ver o resto selecionado | Sim: usa a lista de sugestões que já é pedida a cada pausa; sem dependência, sem nada residente | Sim: seleção, teclas de aceitar e apagar, IME, colar, disfarce, porta | **Escolhido** |
| Escolher a pasta padrão dos downloads (fora de escopo do FEAT-016) | Sim, mas se ajusta uma vez na vida | Pouco no dia a dia: "perguntar onde salvar" já existe | Sim | Médio | Descartado (a) |
| Bolha do Ctrl+D com nome e pasta do favorito | Média | Pequena: a estrela já favorita com um clique e a página de favoritos edita | Sim | Médio | Descartado (b) |
| Abrir na janela Tor pelas sugestões da barra (P3 no TODO) | Rara | Nicho | Sim | Mais um incremento de série (FEAT-138/141) | Descartado (a, d) |

Venceu porque é o único que muda um gesto feito dezenas de vezes por dia, com custo zero de
memória e CPU.

## 2. Objetivo e fora de escopo

**Objetivo:** ao digitar letra por letra o começo do domínio de uma página que já aparece nas
sugestões (aba aberta, favorito ou histórico), a barra mostra o domínio inteiro com o pedaço
completado selecionado. Enter abre o domínio, a seta para a direita (ou End) aceita e deixa
continuar digitando, Backspace ou Delete apaga só o completado.

**Fora de escopo:**
- Completar o caminho (`github.com/glo` → `github.com/glove`). Fica no TODO como P3.
- Opção para desligar: o comportamento é o de todos os navegadores e Backspace o desfaz na hora.
  Se alguém pedir, vira uma preferência.
- Consultar o buscador enquanto se digita: nada sai do computador (RF-DAT-04).

## 3. Histórias de usuário

- Como **usuário**, quero **digitar só o começo de um site que eu uso** para **abri-lo com Enter
  sem escrever o endereço inteiro nem usar as setas**.
- Como **usuário**, quero **apagar o completado com uma tecla** para **pesquisar exatamente o que
  digitei**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | visitei `https://www.gatos.test:PORTA/fotos/gatos` | digito `Gat` | a barra mostra `Gatos.test:PORTA` (sem `www.` nem caminho, na caixa que digitei) com `os.test:PORTA` selecionado | unitário e E2E |
| CA-02 | CA-01 | digito `o` | a letra escreve por cima e o completado continua | E2E |
| CA-03 | o completado aparece | Backspace | só o completado sai; a barra fica `Gato` e não completa de novo sozinha | unitário e E2E |
| CA-04 | o completado aparece | seta para a direita e `/` | o domínio é aceito e o `/` vai para o fim | E2E |
| CA-05 | digito `www.ga` | Enter | a aba abre `www.gatos.test:PORTA`, não uma busca | E2E |
| CA-06 | texto com espaço, com `/`, `?`, colado ou do editor de idiomas (IME) | — | não completa | unitário e E2E |
| CA-07 | um domínio disfarçado (FEAT-100) está nas sugestões antes do verdadeiro | digito o começo | o disfarçado nunca completa; o próximo que serve completa | unitário |
| CA-08 | domínio internacional legítimo visitado (`münchen.de`) | digito `münch` | completa em Unicode | unitário |
| CA-09 | — | digito `site.com:8080` e Enter | abre `https://site.com:8080/`, não dá erro; `tel:123` continua recusado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A barra já pede sugestões ao principal a cada pausa de 120 ms na digitação (FEAT-021).
2. O principal marca, na primeira sugestão cujo domínio começa com o texto, o campo `completion`
   com o domínio na forma que a pessoa começou (`git` → `github.com`, `www.gi` →
   `www.github.com`, `https://gi` → `https://github.com`). A ordem é a da lista: aba aberta,
   favorito, página mais visitada.
3. A UI só completa se a última mudança foi uma letra digitada (`inputType === 'insertText'`) e
   nenhuma sugestão está marcada pelas setas. Mostra o digitado (na caixa da pessoa) mais o resto
   do domínio e seleciona o resto antes da pintura (`useLayoutEffect`).
4. Resposta atrasada de um texto anterior só vale se ainda continua o texto atual: digitar rápido
   não pisca.

**Teclas:** Enter abre o completado; → ou End aceitam; Backspace/Delete apagam o completado;
↑/↓ escolhem uma sugestão e escondem o completado; Esc fecha a lista como antes.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Sugestões falham | A barra funciona sem completar | nada (já era assim no FEAT-021) |

**Acessibilidade:** o campo passa a `aria-autocomplete="both"` (lista e completar no campo). O
completado é texto selecionado no próprio campo, que o leitor de tela lê. A lista dos atalhos
das configurações (FEAT-146) explica as teclas, e a busca das configurações acha por "completar".

**Textos:** `keyboardShortcuts.addressCompletion` (pt-BR).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `address-completion.ts` (novo); `navigation.ts` | Qual forma do domínio completa o texto; `site.com:8080` é domínio e porta, não esquema |
| `application` | `address-suggestions.ts` | Marca a primeira sugestão que serve, nunca uma disfarçada |
| `contracts` | `suggestions.ts` | Campo opcional `completion` na sugestão |
| `ui` | `toolbar/inline-completion.ts` (novo), `use-completion-selection.ts` (novo), `use-address-input.ts`, `AddressBar.tsx`, lista de atalhos | Mostrar, selecionar, aceitar e apagar o completado |

### 6.2 Contratos IPC

Nenhum canal novo. `suggestions:query` continua com a mesma entrada; a saída ganha o campo
opcional `completion` numa sugestão.

### 6.3 Dados persistidos

Nenhum.

### 6.4 Dependências novas

Nenhuma.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Usa as sugestões locais que já eram pedidas. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Na janela privada completa só a partir do que as sugestões já mostram ali. Com a tela compartilhada (FEAT-061) não há sugestões, logo não completa. |
| Expõe algo novo à página web ou à UI via IPC? | Só o campo `completion`, derivado do endereço que a sugestão já trazia. A página web não vê nada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero residente: uma regex por sugestão (no máximo 6) por pausa na digitação. Benchmark do repositório sem ferramenta conectada, develop × branch intercalados (tabela abaixo). |
| Algum dado pode ir para log? Qual? | Não. |

**Segurança:** domínio disfarçado (homógrafo, FEAT-100) nunca completa: um Enter levaria ao site
falso. Endereço que não é da web (`glove://`, `file:`) nunca completa.

**Medição** (Linux x64, 4 núcleos, Xvfb, `npm run benchmark` cenário `resources`, sem ferramenta
conectada; develop `cea5d58` × branch, intercalados):

| Cenário | develop (2 rodadas) | FEAT-154 (2 rodadas) |
|---|---:|---:|
| Memória com 1 aba | 300,1 · 300,8 MB | 300,7 · 301,7 MB |
| Memória com 10 abas | 431,6 · 435,3 MB | 432,3 · 431,0 MB |
| Memória com 10 abas, 9 suspensas | 333,4 · 333,5 MB | 333,9 · 334,6 MB |
| Memória com 30 abas | 663,1 · 662,5 MB | 662,3 · 662,3 MB |
| CPU ociosa com 10 abas | 0 · 0,2% | 0,2 · 0,2% |
| Despertares com 10 abas ociosas | 12 · 12 /s | 12 · 11 /s |
| Partida até a barra utilizável | 300 · 311 ms | 324 · 294 ms |

Tudo dentro do ruído das rodadas.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-06, CA-08 | formas do domínio, texto que não serve, Unicode, só web | `src/main/domain/address-completion.test.ts` |
| CA-07 | primeira que serve, disfarçado pulado, atalho de busca não completa | `src/main/application/address-suggestions.test.ts` |
| CA-03, CA-06 | texto mostrado e quando completar (`inputType`) | `src/ui/features/toolbar/inline-completion.test.ts` |
| CA-09 | domínio com porta | `src/main/domain/navigation.test.ts` |
| CA-01..CA-06 | fluxo real na barra, axe sem violações | `tests/e2e/address-completion.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `completionFor`; `site.com:8080` abre
- [x] `application`: marca a sugestão
- [x] `ui`: mostrar, selecionar, aceitar, apagar; texto na lista de atalhos
- [x] Testes dos critérios de aceite
- [x] Documentação: requisitos (RF-NAV-46), TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Onde mora a regra | UI ou principal | Principal (domínio + aplicação): a UI só mostra e seleciona; a regra do disfarce já está lá |
| 2 | Completar caminho | sim · só domínio | Só domínio neste incremento: é o que a pessoa lembra e o que menos surpreende |
| 3 | Preferência para desligar | sim · não | Não por enquanto (YAGNI); Backspace desfaz |

## 11. Homologação

- [ ] No Windows: visitar um site, digitar as 3 primeiras letras, conferir o resto selecionado; Enter abre; Backspace pesquisa só o digitado; → aceita
- [ ] IME (teclado com acento morto, ex. `ã`): não completa no meio da composição
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-11 | Criação, implementação e medição |
