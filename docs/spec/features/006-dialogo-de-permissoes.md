# FEAT-006 — Diálogo de permissões

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/006-dialogo-de-permissoes` |
| **Requisitos** | RF-PRM-01 (parcial), RF-PRM-02 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0004, ADR-0008 |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

O Glove nega toda permissão sensível, sem perguntar. É seguro, mas videochamadas, mapas e notificações não funcionam, e o usuário não tem como liberar.

## 2. Objetivo e fora de escopo

**Objetivo:** quando uma página pede uma permissão sensível, o Glove pergunta ao usuário, mostra qual site pede e o quê, e respeita "desta vez", "sempre neste site" ou "bloquear".

**Permissões com diálogo:** câmera, microfone, localização, notificações, leitura da área de transferência e MIDI.

**Fora de escopo:**
- USB, HID e Serial (RF-PRM-01): usam outro mecanismo do Electron (escolha de dispositivo). Continuam negados.
- Captura de tela e tela cheia: continuam negadas.
- Revisar e revogar permissões salvas (RF-PRM-03, Fase 3). Até lá, só editando `preferences.json`.
- Indicador de câmera/microfone em uso (RF-PRM-04).
- Exibir as notificações em si: conceder a permissão libera a API; a entrega depende do sistema operacional e não foi verificada.
- Exceção de cookies de terceiros via `storage-access` (ADR-0011): não investigada aqui; continua em aberto.

## 3. Histórias de usuário

- Como **usuário**, quero **decidir site a site quem usa a câmera, o microfone e a localização** para fazer uma videochamada sem liberar isso para toda a web.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página que pede uma permissão sensível | o pedido chega | o diálogo mostra o site (domínio registrável) e o que foi pedido; a página fica sem a permissão enquanto não há resposta | E2E |
| CA-02 | o diálogo aberto | o usuário escolhe "Bloquear" | a página recebe a negativa, a decisão é gravada e o site não pergunta de novo | E2E |
| CA-03 | o diálogo aberto | o usuário escolhe "Permitir desta vez" | a permissão vale para a aba até ela trocar de página; nada é gravado | E2E |
| CA-04 | o diálogo aberto | o usuário escolhe "Sempre neste site" | a decisão é gravada e o site não pergunta de novo; outros sites continuam perguntando | E2E |
| CA-05 | o diálogo aberto | o usuário aperta Esc, troca de página ou fecha a aba | o pedido é negado só desta vez | E2E (Esc) e unitário |
| CA-06 | uma página com iframe de outro site | o iframe pede uma permissão | não abre diálogo e o iframe fica sem a permissão | E2E |
| CA-07 | uma janela privada | uma página pede permissão | não há "Sempre neste site" e nada é gravado; permissões "sempre" salvas na janela normal não valem, bloqueios salvos valem | E2E e unitário |
| CA-08 | uma permissão sem diálogo (USB, tela cheia, uma nova do Chromium) | a página pede | é negada | unitário |

## 5. Comportamento e interface

- O diálogo aparece logo abaixo da barra, à esquerda, sobre uma foto da página (mesmo mecanismo do BUG-001: a página nativa sai da frente enquanto ele está aberto).
- Texto: "`site` quer:" seguido da lista (ex.: "Usar a sua câmera", "Usar o seu microfone"). Câmera e microfone pedidos juntos aparecem num diálogo só.
- Botões: "Bloquear", "Sempre neste site", "Permitir desta vez". Na janela privada não há "Sempre neste site" e um aviso diz que a escolha não é guardada.
- O diálogo pertence à aba que pediu: trocar de aba esconde, voltar mostra de novo. Pedidos da mesma aba entram em fila.
- Copiar texto com um clique (`clipboard-sanitized-write`) é liberado sem pergunta, como nos outros navegadores.

## 6. Design técnico

- **Contrato** (`contracts/permissions.ts`): `PermissionKind`, `PermissionAnswer`, `PermissionPrompt`. `BrowserState.permissionPrompt` traz o pedido da aba ativa. Canal novo `permissions:answer` com `{ promptId, answer }`.
- **Domínio** (`domain/permissions/site-permissions.ts`): `decidePermission` (pura) devolve `granted`, `blocked` ou `ask`; `rememberDecision` e `normalizeSitePermissions` cuidam do que vai para o disco.
- **Aplicação** (`application/permission-service.ts`): fila de pedidos por aba, permissões "desta vez" por aba e gravação das decisões.
- **Infraestrutura** (`infrastructure/electron/permission-gate.ts`): traduz as permissões do Electron e liga `setPermissionRequestHandler` e `setPermissionCheckHandler` de cada sessão de navegação ao serviço. Só o documento principal pode abrir diálogo.
- **Preferências** versão 5: `sitePermissions: { [site]: { [permissão]: 'allow' | 'block' } }`. Versões anteriores migram com a lista vazia.
- O principal só aceita a resposta da janela que está mostrando aquele pedido.

## 7. Privacidade, segurança e recursos

- Nada é concedido sem escolha explícita. Sem resposta, a página fica sem a permissão.
- A decisão é por domínio registrável, igual às exceções do bloqueador (FEAT-002).
- Um iframe nunca abre diálogo, então o diálogo nunca mostra um site diferente do que está na barra de endereço.
- Permissão nova do Chromium nasce negada.
- Nenhuma requisição de rede nova. Nenhuma dependência nova.

## 8. Plano de testes

- Unitários: decisão e normalização (domínio), fila e respostas (serviço), tradução e ligação com a sessão (portão), migração das preferências.
- E2E (`tests/e2e/permissions.spec.ts`): CA-01 a CA-07 com `Notification.requestPermission()` em páginas locais.
- **Não testado:** câmera, microfone e localização com dispositivos reais (os testes automatizados usam só notificações); Windows fora da CI.

## 9. Tarefas

- [x] Contrato, domínio e preferências v5
- [x] `PermissionService` e portão do Electron
- [x] Canal `permissions:answer`, preload e estado publicado
- [x] Diálogo na interface e sobreposição com mais de um motivo
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Iframes podem pedir? | Não nesta versão. Videochamada embutida em outro site não funciona; reavaliar se aparecer caso real. |
| 2 | "Bloquear" na janela privada | Vale para a aba até trocar de página, sem gravar. |
| 3 | `storage-access` como exceção de cookies | Em aberto (ADR-0011). |

## 11. Homologação

- [ ] Videochamada real (câmera e microfone) em Windows
- [ ] Localização num site de mapas
- [ ] Notificação de um site aparece no sistema

## Histórico

- 2026-11-17: criada e implementada.
