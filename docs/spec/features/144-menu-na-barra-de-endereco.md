# FEAT-144 — Menu do botão direito na barra de endereço, com "Colar e ir"

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/144-menu-na-barra-de-endereco` |
| **Requisitos** | RF-NAV-27 (novo), RF-NAV-17 |
| **Pilar principal** | Interface e usabilidade |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-08 |

## 1. Problema

O Electron não tem menu do botão direito e o FEAT-085 só deu um às páginas. Na interface do Glove, o clique direito não faz nada: na barra de endereço não dá para colar um link com o mouse, e o mesmo vale para a busca da nova guia, a busca na página, a busca nas abas e a busca do histórico. Quem copia um link de um e-mail ou de um chat e vai colar na barra com o botão direito, como faz em qualquer navegador, não consegue; precisa saber do Ctrl+V e ainda apertar Enter.

## 2. Objetivo e fora de escopo

**Objetivo:**
- Clique direito (ou tecla de menu, ou Shift+F10) na barra de endereço abre um menu nativo com Recortar, Copiar, Colar, **"Colar e ir para …"** (ou **"Colar e pesquisar "…""** quando o texto copiado não é um endereço) e Selecionar tudo.
- Os outros campos de texto da interface ganham o menu de edição das páginas: Desfazer, Refazer, Recortar, Copiar, Colar e Selecionar tudo.

**Fora de escopo:**
- "Copiar endereço sem rastreio" na barra: o Copiar copia o que está escrito, como nos outros navegadores.
- Tirar o foco da barra depois do "Colar e ir": a barra já mostra o endereço novo; o Enter também não move o foco hoje.
- Corretor ortográfico nos campos da interface (eles têm `spellcheck` desligado).

## Por que vale a pena

Candidatos avaliados com o filtro do Matheus (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Menu do botão direito na barra de endereço, com "Colar e ir"** | **Escolhido.** Colar um link na barra é das ações mais comuns de um navegador, e hoje o clique direito na barra não faz nada. Ajuda de fato: copiar um link, clique direito na barra, "Colar e ir para …", e a página abre num clique em vez de clicar, Ctrl+V e Enter. De quebra, todo campo da interface passa a colar pelo mouse. Viável sem dependência e sem nada residente: o menu é montado no clique e descartado. Não é refinamento de nada anterior. |
| Lista das "abas fechadas recentemente" no menu da aba, para reabrir uma específica | Útil e barato (a pilha de 25 já está na memória), mas menos frequente que colar um endereço e já coberto em parte pelo Ctrl+Shift+T. Fica no TODO como próximo candidato. |
| Abrir na janela Tor pelas sugestões da barra (pendente do FEAT-138/141) | Descartado: mais um incremento de uma série que já rende pouco, e caso de nicho. |

## 3. Histórias de usuário

- Como **quem recebe links por e-mail e chat**, quero **colar e abrir o link pela barra com o botão direito** para **não precisar de Ctrl+V e Enter**.
- Como **quem usa mais o mouse que o teclado**, quero **colar nos campos de busca do Glove pelo botão direito**, como em qualquer programa.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Um endereço copiado | Clique direito na barra | Menu com Recortar, Copiar, Colar, "Colar e ir para <começo do endereço>" e Selecionar tudo | unitário + E2E |
| CA-02 | O menu da barra aberto | "Colar e ir para …" | A aba ativa abre o endereço, pelo mesmo caminho do Enter (HTTPS por padrão, atalhos de busca); nenhuma aba nova | unitário + E2E |
| CA-03 | Texto que não é endereço copiado (`gatos pretos`, `javascript:…`) | Clique direito na barra | O item vira "Colar e pesquisar "…"" e busca no buscador escolhido | unitário + E2E |
| CA-04 | Nada copiado, barra vazia | Clique direito ou Shift+F10 | Colar e "Colar e ir" desligados; Recortar, Copiar e Selecionar tudo desligados sem seleção ou sem texto | unitário + E2E |
| CA-05 | Endereço quebrado em linhas (copiado de e-mail ou PDF) | "Colar e ir" | As linhas viram um endereço só; outro texto vira uma linha | unitário |
| CA-06 | Qualquer outro campo de texto da interface (busca da nova guia, busca na página, busca nas abas, histórico) | Clique direito | Menu de edição; "Colar" cola o texto | unitário + E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Clique direito na barra: ela ganha o foco e seleciona o endereço (como no clique comum), e o principal lê a área de transferência uma vez.
2. O menu mostra o começo do texto copiado no item (até 24 caracteres, numa linha), para a pessoa ver o que vai abrir.
3. "Colar e ir" leva o mesmo texto lido ao abrir o menu; Recortar, Copiar, Colar e Selecionar tudo agem direto no campo. "Colar" abre as sugestões da barra, como digitar.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Texto que a barra recusa (`javascript:`, `file:`) | Busca pelo texto, como o rótulo "Colar e pesquisar" prometeu | nada |
| Busca também falha (sem aba ativa) | Nada abre | `Glove: "Colar e ir" não abriu a página.` (sem o texto) |
| Texto maior que 4096 caracteres | Colar e "Colar e ir" desligados | nada |
| Entrada inválida da UI | Nada | Recusa do validador IPC |

**Acessibilidade:** menu nativo do sistema; a tecla de menu e Shift+F10 no campo focado disparam `contextmenu`, que abre o mesmo menu.

**Textos:** no processo principal, como os do menu da página (FEAT-085).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `navigation.ts` | `looksLikeAddress`: a regra do Enter na barra, sem lançar erro |
| `domain` | `page-menu/address-menu.ts` (novo), `page-menu/page-menu.ts` | Itens do menu da barra, `pastedAddress` (linhas, espaços, limite); `editMenuItems` exportado e reaproveitado |
| `infrastructure` | `electron/field-menu.ts` (novo), `electron/main-window.ts` | Menu nativo da barra; `watchFieldMenu` dá o menu de edição aos outros campos da UI |
| composição | `composition/page-menu.ts`, `index.ts` | `menuHandlers` (antes `linkMenuHandlers`) ganha `address:show-menu`; "Colar e ir" vai por `tabs.navigate`, e o que a barra recusa vira busca |
| UI | `features/toolbar/AddressBar.tsx` | Só pede o menu com o estado do campo e cancela o menu genérico; nenhuma regra |

### 6.2 Contratos IPC

| Canal | Direção | Entrada | Saída | Validação |
|---|---|---|---|---|
| `address:show-menu` | UI → main | `{ hasSelection: boolean; hasText: boolean }` | nada | objeto estrito com dois booleanos; só a UI confiável chama; o texto colado nunca vem da UI |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não. Só a página escolhida em "Colar e ir", como o Enter na barra. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou à UI via IPC? | Um canal só para a UI confiável, com dois booleanos. A área de transferência é lida no principal, só no clique direito na barra, e não vai para a UI nem para log. As páginas da web não alcançam nada disso. |
| Permissão sensível? | Não. |
| Memória/CPU | Zero em repouso: um ouvinte de `context-menu` na UI (sem custo até o clique) e o menu montado e descartado a cada clique. Benchmark antes/depois no PR. |
| Log | Só a falha do "Colar e ir", sem o texto. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03..CA-05 | Itens, rótulos, desligados, linhas | `src/main/domain/page-menu/address-menu.test.ts` |
| CA-02, CA-03 | `looksLikeAddress` concorda com `resolveNavigation` | `src/main/domain/navigation.test.ts` |
| CA-02, CA-05, CA-06 | Cada item age no campo; "Colar e ir" leva o texto lido | `src/main/infrastructure/electron/field-menu.test.ts` |
| CA-01..CA-04, CA-06 | Barra → "Colar e ir" abre a página; "Colar e pesquisar"; Shift+F10 com nada copiado; colar na busca da nova guia | `tests/e2e/address-menu.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `looksLikeAddress`, `address-menu.ts`, `editMenuItems`
- [x] `infrastructure`: `field-menu.ts`, ouvinte na janela da UI
- [x] composição e IPC `address:show-menu`
- [x] UI: barra de endereço
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como o principal sabe que o clique foi na barra? | `type="url"` no campo · IPC próprio | IPC próprio: `type="url"` apara espaços do valor e quebraria buscas digitadas na barra |
| 2 | Ler a área de transferência ao abrir o menu? | Ao abrir · Só ao escolher | Ao abrir: o rótulo mostra o que vai abrir, e o item fica desligado sem nada copiado. É leitura local, no clique do usuário, como nos outros navegadores |

## 11. Homologação

- [ ] No Windows: copiar um link de outro programa, clique direito na barra → "Colar e ir para …" abre a página
- [ ] Texto comum copiado → "Colar e pesquisar "…"" busca no buscador escolhido
- [ ] Clique direito na busca da nova guia e na busca na página (Ctrl+F) → "Colar" cola
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-08 | Criação e implementação pela rotina noturna de novas funções |
