# FEAT-138 — Abrir link na janela Tor

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/138-abrir-link-no-tor` |
| **Requisitos** | RF-PRV-33 (novo), RF-NAV-17, RF-PRV-32 |
| **Pilar principal** | Privacidade e anonimato |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-06 |

## 1. Problema

Para abrir pelo Tor um link que está numa página da janela normal ou privada, o usuário precisa copiar o endereço, abrir a janela Tor e colar. É justamente o link "sensível" (um fórum, uma denúncia, um `.onion` citado numa notícia) que acaba aberto na janela normal, com o IP e os cookies dela, porque o caminho certo dá trabalho.

## 2. Objetivo e fora de escopo

**Objetivo:** "Abrir link na janela Tor" no menu do botão direito de um link http(s) nas janelas normal e privada. Com uma janela Tor aberta, o link vira uma aba nova nela; sem nenhuma, abre uma janela Tor já indo para o link.

**Fora de escopo:**
- Abrir em janela Tor pelas sugestões da barra, favoritos ou histórico.
- Detectar sozinho um link `.onion` na janela normal e oferecer o Tor.
- Atalho de teclado (Ctrl+Alt+clique): fica para quando houver pedido.

## 3. Histórias de usuário

- Como **quem lê notícias na janela normal**, quero **abrir um link específico pelo Tor** para **o site não ver meu IP nem os cookies da minha janela normal, sem copiar e colar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Janela normal ou privada | Clique direito num link http(s) | O menu tem "Abrir link na janela Tor", depois de "janela privada" (que só a normal oferece). A janela Tor não oferece o item: lá a aba nova já sai pelo Tor | unitário |
| CA-02 | Nenhuma janela Tor aberta | Escolhe o item | Abre uma janela Tor com a aba indo para o link; a página espera o tor conectar (nada sai direto) | unitário + E2E |
| CA-03 | Uma ou mais janelas Tor abertas | Escolhe o item | O link vira uma aba nova na janela Tor mais nova, que vem para a frente; nenhuma janela nova | unitário + E2E |
| CA-04 | Link `mailto:`, `javascript:` ou outro esquema | Clique direito | O item não aparece (só "Copiar endereço do link") | unitário |
| CA-05 | Janela Tor no limite de abas | Escolhe o item | Nada abre, o aviso vai ao log, como nos outros itens do menu | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Clique direito num link da página.
2. "Abrir link na janela Tor".
3. A janela Tor (nova ou a que já estava aberta) vem para a frente com o link numa aba ativa.

Só o endereço vai para o Tor: nada de cookies, `Referer` ou `window.opener` da página de origem. O endereço passa pelo mesmo caminho de qualquer aba (salto de redirecionamento de rastreio, parâmetros de rastreio, HTTPS por padrão).

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Janela Tor cheia | Nada abre | `Glove: link do menu não abriu na janela Tor: limite de abas atingido.` (sem o endereço) |
| Tor não sobe | A janela Tor mostra o erro e "Tentar de novo" (FEAT-035) | o do FEAT-035 |

**Acessibilidade:** menu nativo do sistema, navegável por teclado (tecla de menu ou Shift+F10).

**Textos:** "Abrir link na janela Tor", no domínio do menu (os textos do menu nativo ficam no processo principal, ver FEAT-085 §10).

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `domain/page-menu/page-menu.ts` | Item novo `open-link-in-tor-window`, só com `offersTorWindow` e link http(s) |
| `application` | `application/tor-links.ts` (novo) | Escolhe a janela Tor mais nova ou pede uma nova |
| `infrastructure` | `infrastructure/electron/page-menu.ts` | O item chama `openInTorWindow` |
| composição | `composition/page-menu.ts`, `composition/runtime.ts`, `index.ts` | Liga a escolha às janelas abertas; `bringToFront` e `WindowOptions` passam a ser compartilhados |

### 6.2 Contratos IPC

Nenhum: o menu é nativo e roda no processo principal.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não. A página pedida sai pelo tor da janela Tor, como qualquer aba dela. |
| Grava algo em disco? | Não. A janela Tor continua sem histórico nem sessão salva. |
| Expõe algo novo à página ou à UI via IPC? | Não. O endereço vem do Chromium (`ContextMenuParams.linkURL`), não da página; só http(s) é oferecido. |
| Permissão sensível? | Não. |
| Memória/CPU | Zero em repouso: um item a mais no menu montado a cada clique. Ao usar, reaproveita a janela Tor aberta (uma aba a mais em vez de um processo de interface e uma sessão novos). Benchmark antes/depois no PR. |
| Log | Só o aviso de limite de abas, sem o endereço. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04 | Itens do menu por janela e esquema | `src/main/domain/page-menu/page-menu.test.ts` |
| CA-02 | O item leva o link clicado | `src/main/infrastructure/electron/page-menu.test.ts` |
| CA-02, CA-03, CA-05 | Janela nova, a mais nova, erro de limite | `src/main/application/tor-links.test.ts` |
| CA-02, CA-03 | Fluxo real com o tor falso: janela nova, depois aba na mesma | `tests/e2e/tor-link.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: item do menu
- [x] `application`: escolha da janela Tor
- [x] composição: ligar às janelas
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Janela Tor nova a cada link ou aba na existente? | Nova · Existente | Existente (a mais nova), como o Brave: poupa um processo de interface e a espera do tor; quem quer separar usa "Nova identidade" |
| 2 | Oferecer na janela privada? | Sim · Não | Sim: a privada esconde do disco, não do site; o Tor esconde o IP |

## 11. Homologação

- [ ] No Windows, com o tor de verdade: clique direito num link na janela normal → "Abrir link na janela Tor" abre a janela Tor e a página carrega depois de conectar
- [ ] Com a janela Tor aberta, outro link vira aba nela
- [ ] Um link `.onion` numa página normal abre pela janela Tor
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-06 | Criação e implementação pela rotina noturna de novas funções |
