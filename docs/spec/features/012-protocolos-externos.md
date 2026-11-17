# FEAT-012 — Confirmação para protocolos externos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/012-protocolos-externos` |
| **Requisitos** | RNF-SEG-05 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Links como `mailto:` e `tel:` não fazem nada no Glove: toda navegação fora de `http`/`https` é cancelada sem aviso. E abrir qualquer esquema sem perguntar seria perigoso, porque alguns esquemas do sistema já foram usados para atacar o computador a partir de um link.

## 2. Objetivo e fora de escopo

**Objetivo:** um link para um esquema conhecido (`mailto:`, `tel:`, `magnet:`...) clicado pelo usuário pede confirmação. Se o usuário confirmar, o endereço vai para o aplicativo do sistema.

**Fora de escopo:**
- "Sempre permitir este site": cada pedido é confirmado.
- Registrar o Glove como aplicativo de algum esquema.
- Esquemas fora da lista. São ignorados, como hoje.

## 3. Histórias de usuário

- Como **usuário**, quero **clicar num link de e-mail ou telefone e abrir o aplicativo certo**.
- Como **usuário**, quero **que nenhuma página abra outro programa sem eu saber**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um link `mailto:` | o usuário clica | aparece "<site> quer abrir o seu aplicativo de e-mail" com o endereço inteiro | unitário e E2E |
| CA-02 | o diálogo | Cancelar ou Esc | nada é aberto e a página continua | unitário e E2E |
| CA-03 | o diálogo | Abrir | o endereço vai para o sistema (`shell.openExternal`) e a página continua | unitário e E2E |
| CA-04 | uma página | ela tenta abrir um esquema externo sem clique ou tecla do usuário | nada acontece | E2E |
| CA-05 | um esquema fora da lista (`ms-msdt:`, `search-ms:`, `file:`...) | o usuário clica | nada acontece | unitário e E2E |
| CA-06 | um pedido aberto | a página troca, ou chega um pedido novo | o pedido antigo some; responder a ele não abre nada | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Navegação ou `window.open` para fora da web é sempre cancelada.
2. Se o esquema está na lista e houve gesto do usuário (a mesma regra dos pop-ups, FEAT-009), a aba guarda um pedido.
3. A UI mostra o diálogo no lugar do de permissões; a página sai da frente enquanto ele está aberto (BUG-001).
4. Abrir chama `shell.openExternal` com o endereço do pedido, que fica no principal; a UI só manda o número do pedido.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Nenhum aplicativo para o esquema | nada | aviso sem o endereço (pode ter e-mail ou telefone) |

**Acessibilidade:** `alertdialog` com título e descrição; Esc cancela; "Abrir" é o botão principal.

**Textos:** `t.externalProtocol.*`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `external-protocols.ts` | lista de esquemas aceitos e `externalSchemeOf` (limite de 2048 caracteres) |
| `application` | `tab-manager.ts`, `ports.ts` | pedido por aba, `answerExternalProtocol`, `openExternal` injetado |
| `infrastructure` | `electron/tab-surface.ts` | `will-navigate` e `setWindowOpenHandler` mandam o pedido quando há gesto |
| `main` | `index.ts` | `shell.openExternal`; estado `externalProtocolPrompt` |
| `contracts` + preload | `external-protocols.ts`, canais | canal `protocols:answer` |
| `ui` | `external-protocol/ExternalProtocolPrompt.tsx`, `App.tsx` | diálogo |

| Canal | Entrada | Saída |
|---|---|---|
| `protocols:answer` | `{ promptId: inteiro ≥ 1, open: boolean }` | `Result<void>` |

**Por que lista do que pode:** no Windows, `ms-msdt:` (Follina) e `search-ms:` abriram caminho para executar código a partir de um link. Uma lista do que não pode sempre fica para trás.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não. O pedido fica na memória da aba. |
| Expõe algo novo via IPC? | `protocols:answer` com esquema estrito; só responde ao pedido atual da aba ativa da janela que chamou; o endereço nunca vem da UI. |
| Permissão sensível? | Abre outro aplicativo, sempre com confirmação. |
| Memória/CPU | Desprezível. |
| Log | Só "nenhum aplicativo abriu o endereço externo", sem o endereço. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-05 | lista | `src/main/domain/external-protocols.test.ts` |
| CA-01 a CA-03, CA-05, CA-06 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-05 | E2E (`shell.openExternal` trocado por um registro) | `tests/e2e/external-protocols.spec.ts` |

**Não testado:** abrir de verdade um aplicativo do sistema.

## 9. Tarefas

- [x] Lista e regra
- [x] Pedido por aba e resposta
- [x] Adaptador e principal
- [x] Diálogo
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Lista do que pode ou do que não pode | Do que pode (seção 6) |
| 2 | Lembrar a escolha por site | Não, por enquanto; cada pedido é confirmado |

## 11. Homologação

- [ ] `mailto:` abre o aplicativo de e-mail no Windows e no Linux
- [ ] `magnet:` abre o cliente de torrent, se houver um

## Histórico

- 2026-11-17: criada e implementada.
