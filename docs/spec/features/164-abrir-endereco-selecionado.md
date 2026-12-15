# FEAT-164 — Abrir o endereço selecionado em nova aba

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/164-abrir-endereco-selecionado` |
| **Requisitos** | RF-NAV-49 |
| **Pilar principal** | Recursos (usabilidade) |
| **Fase do TODO** | Fase 18 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de novas funções (Claude) · 2026-12-15 |

## 1. Problema

Endereços escritos como texto, sem link, aparecem o tempo todo: num e-mail em texto puro, num comentário de fórum, num chat, num README, numa página de documentação ou num trecho de código. Hoje, para abrir um deles, a pessoa seleciona, copia, abre uma aba, cola e aperta Enter. O menu do botão direito do Glove só oferece "Copiar" e "Pesquisar", então "pesquisar" o endereço leva a uma busca em vez do site.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Abrir o endereço selecionado em nova aba pelo menu do botão direito** | **Escolhido.** Uso real: endereço sem link aparece em e-mail, chat, fórum, código e documentação toda semana; ajuda de fato: selecionar e um clique abrem o site ao lado, no lugar de copiar, abrir aba, colar e Enter (5 passos → 2); viável: regra pura no domínio reaproveitando a da barra de endereço, item no menu nativo que já é montado só no clique, sem dependência nova, sem IPC novo e sem nada residente; não trivial: regra nova que reconhece o endereço no meio da frase (parênteses, aspas, ponto final, parêntese da Wikipedia) e separa site de nome de arquivo (`package.json`) pelo sufixo público. |
| "Abrir todos" de uma pasta na barra de favoritos (TODO, P3) | Descartado: a barra é desligada por padrão e abrir uma pasta inteira é uso de poucos. |
| Completar também o caminho na barra (TODO, P3) | Descartado: refinamento do FEAT-154, que já completa o domínio. |

Como verificar: numa página com o texto `veja exemplo.com/preços.`, selecionar `exemplo.com/preços.` (com o ponto), clicar com o botão direito e escolher "Abrir "exemplo.com/preços." em nova aba": a aba abre ao lado, em `https://exemplo.com/preços`, sem o ponto.

## 2. Objetivo e fora de escopo

**Objetivo:** com um endereço selecionado fora de um link, o menu do botão direito da página mostra, primeiro, "Abrir "…" em nova aba"; a aba abre em segundo plano, ao lado, como "Abrir link em nova aba".

**Fora de escopo:**
- Abrir o endereço selecionado na janela privada ou na janela Tor: o menu ficaria comprido para um caso raro; quem precisa copia e cola.
- Achar um endereço dentro de uma seleção com várias palavras (`veja exemplo.com agora`): a seleção precisa ser só o endereço, como em outros navegadores, para não adivinhar errado.
- Transformar o texto da página em links clicáveis: mexeria em toda página, com custo de CPU.
- O mesmo item nas listas e campos da interface do Glove: lá os endereços já são links.

## 3. Histórias de usuário

- Como **quem lê um e-mail, um chat ou um código com endereços sem link**, quero **abrir o endereço selecionado com um clique** para **não copiar, abrir aba e colar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Seleção `exemplo.com`, `https://…`, `localhost:3000/x`, IP ou domínio internacional | Clique direito | O primeiro item é "Abrir "…" em nova aba", antes de "Copiar" e "Pesquisar" | unitário · E2E |
| CA-02 | Seleção com o que a cerca na frase: `(exemplo.com).`, aspas, `«»`, `<…>`, `?` final | Clique direito | O endereço aberto vem sem isso; o `)` de `wiki/Java_(linguagem)` fica | unitário |
| CA-03 | Item escolhido | — | A aba abre em segundo plano, ao lado, no endereço | unitário · E2E |
| CA-04 | Texto comum, várias palavras, `package.json`, `index.js`, `3.14`, e-mail, `javascript:`, `file:`, `data:`, `tel:`, seleção dentro de um link | Clique direito | Sem o item | unitário · E2E |
| CA-05 | Endereço selecionado num campo de texto da página | Clique direito | O item vem antes de "Pesquisar", sem repetir "Copiar" | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A pessoa seleciona o endereço e clica com o botão direito (ou tecla de menu).
2. A regra `selectionAddress` tira o que cerca o endereço na frase, aplica a regra da barra de endereço (`looksLikeAddress` + `resolveNavigation`) e, sem `http(s)://` escrito, exige um sufixo público de verdade (lista do `tldts`, já usada pelo bloqueador), `localhost` ou IP.
3. O item vai com o endereço pronto em `value`; o adaptador só chama `openInBackground(value)`.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Seleção não é endereço | O menu de sempre, sem o item | nada |
| Endereço disfarçado (FEAT-100) | Abre; a barra da aba nova mostra "Disfarçado", como em qualquer navegação | nada |

**Acessibilidade:** item do menu nativo, alcançável pelo teclado (tecla de menu / Shift+F10) como os outros.

**Textos:** `Abrir "<seleção encurtada a 24 caracteres>" em nova aba`, no domínio do menu (o menu nativo não usa o i18n da UI).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `page-menu/selection-address.ts` (novo), `page-menu/page-menu.ts` | Reconhecer o endereço na seleção; incluir o item `open-selection-address` com o endereço em `value` |
| `infrastructure` | `electron/page-menu.ts` | Executar o item: `openInBackground(value)` |

Sem IPC novo, sem dado persistido, sem dependência nova (`tldts-experimental` já está no projeto, em `domain/blocker/site.ts`).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Só abre o endereço quando a pessoa escolhe o item. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Na janela privada e na Tor a aba abre na própria janela, como "Abrir link em nova aba". |
| Expõe algo novo à página web ou à UI via IPC? | Não. A seleção vem do Chromium (`ContextMenuParams.selectionText`); só sai endereço http(s) (mesma regra da barra), e a aba nova passa pelas mesmas proteções de qualquer navegação (parâmetros de rastreio, HTTPS primeiro, sites perigosos, aviso de disfarçado). |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nenhum parado: a regra roda só no clique direito com seleção, uma vez. Benchmark antes e depois no PR. |
| Algum dado pode ir para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-04 | Regra da seleção | `src/main/domain/page-menu/selection-address.test.ts` |
| CA-01, CA-04, CA-05 | Itens do menu | `src/main/domain/page-menu/page-menu.test.ts` |
| CA-03 | Execução do item | `src/main/infrastructure/electron/page-menu.test.ts` |
| CA-01, CA-03, CA-04 | Clique direito real numa seleção, menu guardado, aba nova ao lado | `tests/e2e/page-menu.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `selectionAddress` e item no menu
- [x] `infrastructure`: executar o item
- [x] Testes dos critérios de aceite
- [x] Documentação (requisitos, TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Abrir em segundo plano ou trocar para a aba nova? | Segundo plano · frente | Segundo plano, igual a "Abrir link em nova aba" do Glove: quem está lendo continua lendo. |
| 2 | Como não confundir `package.json` com site? | Regex · sufixo público | Sufixo público (`tldts`, ICANN) quando não há `http(s)://`; `main.py` (`.py` é o Paraguai) ainda conta, como nos outros navegadores. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-15 | Criação e implementação (rotina diária de novas funções) |
