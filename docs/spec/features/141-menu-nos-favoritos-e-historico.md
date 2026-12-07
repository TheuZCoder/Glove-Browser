# FEAT-141 — Menu do botão direito nos favoritos e no histórico

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/141-menu-nos-favoritos-e-historico` |
| **Requisitos** | RF-PRV-34 (novo), RF-PRV-33, RF-DAT-01 |
| **Pilar principal** | Privacidade e anonimato |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-07 |

## 1. Problema

Os favoritos e o histórico só abrem um endereço na aba atual. Para abrir um deles pela janela Tor (ou numa janela privada, ou numa aba nova sem sair da lista), o usuário precisa abrir, copiar o endereço da barra e colar na outra janela. É o segundo passo do FEAT-138, que levou o item ao menu das páginas.

## 2. Objetivo e fora de escopo

**Objetivo:** clique direito (ou tecla de menu, ou Shift+F10) num favorito ou numa entrada do histórico mostra o mesmo menu de link das páginas: "Abrir link em nova aba", "Abrir link em janela privada" (só na janela normal), "Abrir link na janela Tor" (nas janelas normal e privada) e "Copiar endereço do link".

**Fora de escopo:**
- Sugestões da barra de endereço: a lista fecha ao perder o foco e o menu nativo a fecharia; fica para um incremento próprio (TODO).
- "Mais visitados" da nova guia e "Abas guardadas".
- Abrir uma pasta inteira de favoritos de uma vez.

## 3. Histórias de usuário

- Como **quem guardou um fórum ou um site de denúncia nos favoritos**, quero **abri-lo direto pela janela Tor** para **não levar o meu IP nem os cookies da janela normal até ele, sem copiar e colar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Janela normal, favorito ou entrada do histórico http(s) | Clique direito | Menu com nova aba, janela privada, janela Tor e copiar; cada item leva o endereço ao destino | unitário + E2E |
| CA-02 | Janela privada / janela Tor | Clique direito | A privada não oferece outra privada; a Tor não oferece privada nem Tor | unitário |
| CA-03 | Endereço fora de http(s) | Clique direito | Só "Copiar endereço do link" | unitário |
| CA-04 | Nenhuma janela Tor aberta | "Abrir link na janela Tor" no histórico | Abre uma janela Tor indo para o endereço; a janela normal fica como estava | E2E |
| CA-05 | Favorito focado pelo teclado | Shift+F10 ou tecla de menu | O mesmo menu abre | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Na página de favoritos ou de histórico, clique direito num item.
2. Escolhe o destino.
3. Nova aba: abre em segundo plano nesta janela (a lista continua aberta). Privada e Tor: como no FEAT-138 (a Tor reaproveita a janela Tor mais nova).

O endereço copiado vai sem `utm_*`, `fbclid` e afins, como no menu da página. Pastas de favoritos não têm menu.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Janela cheia (limite de abas) | Nada abre | Os mesmos avisos do menu da página, sem o endereço |
| Endereço inválido da UI | Nada | Recusa do validador IPC |

**Acessibilidade:** menu nativo do sistema; a tecla de menu e Shift+F10 no item focado disparam `contextmenu`, que abre o mesmo menu.

**Textos:** os mesmos do menu da página (no processo principal).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `domain/page-menu/page-menu.ts` | `linkMenuItems` (antes interno) passa a ser a regra única dos itens de link |
| `infrastructure` | `infrastructure/electron/link-menu.ts` (novo) | Monta o menu nativo do link e executa o item |
| composição | `composition/page-menu.ts`, `index.ts` | `linkActions`/`linkContext` compartilhados pelos dois menus; handler `links:show-menu` |
| UI | `ui/shared/show-link-menu.ts`, `HistoryPage.tsx`, `BookmarkRow.tsx` | Só pede o menu com o endereço; nenhuma regra |

### 6.2 Contratos IPC

| Canal | Direção | Entrada | Saída | Validação |
|---|---|---|---|---|
| `links:show-menu` | UI → main | endereço (`string`) | nada | texto até `MAX_ADDRESS_LENGTH`; o domínio só oferece abrir para http(s); só a UI confiável chama |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não. A página pedida sai pelo destino escolhido, como qualquer aba dele. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou à UI via IPC? | Um canal só para a UI confiável, que recebe um endereço e mostra um menu; as páginas da web não o alcançam. |
| Permissão sensível? | Não. |
| Memória/CPU | Zero em repouso: nada residente, o menu é montado a cada clique e descartado. Benchmark antes/depois no PR. |
| Log | Só os avisos de limite de abas, sem o endereço. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-03 | Itens por janela e esquema | `src/main/domain/page-menu/page-menu.test.ts` |
| CA-01 | Cada item leva o endereço; copiar sem rastreio | `src/main/infrastructure/electron/link-menu.test.ts` |
| CA-01, CA-04, CA-05 | Histórico → janela Tor (tor falso); favorito → nova aba e copiar pelo Shift+F10 | `tests/e2e/link-menu.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `linkMenuItems` exportado
- [x] `infrastructure`: menu nativo do link
- [x] composição e IPC
- [x] UI: histórico e favoritos
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Botão a mais em cada linha ou menu do botão direito? | Botão · Menu | Menu: não pesa na lista nem no foco por Tab, e é o que o usuário já conhece das páginas |
| 2 | Menu só com "Abrir na janela Tor"? | Só Tor · Menu de link completo | Completo: mesma regra do menu da página, sem código novo de decisão |

## 11. Homologação

- [ ] No Windows: clique direito num favorito → "Abrir link na janela Tor" abre a janela Tor e a página carrega depois de conectar
- [ ] No histórico: "Abrir link em nova aba" abre em segundo plano sem fechar a lista
- [ ] Tecla de menu do teclado num item focado abre o menu
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-07 | Criação e implementação pela rotina noturna de novas funções |
