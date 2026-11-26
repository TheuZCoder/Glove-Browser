# FEAT-055 — Escudo de formulário

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/055-escudo-de-formulario` |
| **Requisitos** | RF-PRV-17 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 5 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0008 (IPC) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Scripts de analytics e de "session replay" leem o e-mail (e às vezes a senha) enquanto a pessoa digita e mandam para os servidores deles antes de ela enviar o formulário, muitas vezes como hash (SHA-256, MD5) para "advanced matching". O estudo Leaky Forms (USENIX Security 2022) achou isso em milhares dos sites mais acessados. Os bloqueadores só pegam os domínios que estão nas listas.

## 2. Objetivo e fora de escopo

**Objetivo:** enquanto o usuário não envia, um pedido da página a **outro site** que leve a senha ou o e-mail digitado é cancelado, em qualquer forma comum: texto, codificado para URL, base64, MD5, SHA-1 ou SHA-256 (do texto e dele em minúsculas). O painel de proteção diz para onde a página tentou mandar.

**Fora de escopo:**
- Impedir a leitura do campo. A pesquisa descartou: muitos sites servem o próprio código de outro domínio (twitter.com e twimg.com, facebook.com e fbcdn.net), e barrar a leitura quebraria o login deles.
- Mensagens em WebSocket já aberto, WebRTC e service workers, que não passam pelo `webRequest` com a aba.
- Formulários dentro de iframes: o script roda no documento principal.
- Pedidos que disfarçam o texto de outro jeito (criptografia própria, pedaços) ou que vão para o mesmo site.

## 3. Histórias de usuário

- Como **quem começa a se cadastrar e desiste**, quero **que meu e-mail não saia da página antes de eu enviar** para **não virar contato de anúncio de quem eu nem conheço**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | E-mail ou senha digitado, sem envio | A página pede a outro site com o texto ou um hash dele | O pedido é cancelado e o painel mostra o site | unitário · E2E |
| CA-02 | O mesmo | O pedido vai para o mesmo site (ex.: `api.loja.com`) ou não leva o texto | Ele passa | unitário |
| CA-03 | O usuário clicou num botão, apertou Enter ou o formulário foi enviado | A página pede a outro site com o texto | Ele passa: o envio foi do usuário | unitário · E2E |
| CA-04 | Proteção desligada (geral ou no site) | O usuário digita | Nada é vigiado | unitário |
| CA-05 | Nada sensível digitado | A página faz pedidos | Nenhum pedido passa pelo escudo | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Toda sessão de navegação (normal, privada, Tor) ganha um preload de página (`out/preload/form-shield.js`), que roda no mundo isolado do documento principal, fora do alcance dos scripts da página.
2. A cada `input`/`change`, ele junta os campos de senha e os que têm `@` (até 8, 512 caracteres cada) e manda ao processo principal, só se mudou.
3. O processo principal guarda as "agulhas" de cada senha e e-mail completo (5 caracteres ou mais) e passa a examinar os pedidos daquele `webContents` no `RequestGate`.
4. Um pedido a outro site que leva alguma agulha no endereço ou no corpo (até 64 KB) é cancelado e o site entra na lista da aba (até 5), mostrada no painel de proteção.
5. Clique de verdade (`isTrusted`) num botão, Enter num campo ou `submit` esquecem as agulhas: os pedidos seguintes são do usuário. Trocar de documento ou fechar a página também esquece.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Pedido barrado | A página segue; o painel de proteção lista o site | Nada |

**Acessibilidade:** o aviso no painel é `role="status"`.

**Textos:** `pt-BR/insights.ts` (`formShield`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `form-shield.ts`, `browser-state.ts` (`formLeaks`) | Mensagens do preload e o aviso da aba |
| `domain` | `form-shield/form-leak.ts` | O que é segredo, as agulhas e a busca |
| `application` | `form-shield.ts`, `tab-record.ts`, `tab-events.ts`, `tab-manager.ts` | Guardar até o envio, decidir e contar à aba |
| `infrastructure` | `electron/form-shield.ts`, `electron/request-gate.ts` (inspetor por conteúdo) | IPC conferido, corpo do pedido, hashes do Node |
| `preload` | `form-shield.ts` (entrada nova do electron-vite) | Contar o que foi digitado e quando o usuário enviou |
| `composition` | `form-shield.ts`, `browsing-sessions.ts`, `index.ts` | Proteção por janela e o script em cada sessão |
| `ui` | `protection-panel/ProtectionPanel.tsx`, `styles/blocker.css` | O aviso |

| Canal (preload da página → principal) | Entrada | Saída |
|---|---|---|
| `glove-form-shield:typed` | `FormShieldField[]` (conferido) | nenhuma |
| `glove-form-shield:submitted` | nenhuma | nenhuma |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. O que foi digitado vive só na memória do processo principal, até o envio, a troca de página ou o fechamento; vale igual nas janelas privadas e Tor. |
| Expõe algo novo à página web ou à UI via IPC? | À página, nada: o preload fica no mundo isolado. Os dois canais só aceitam mensagens do documento principal, com forma e tamanho conferidos. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Sem nada digitado, nenhum pedido passa pelo escudo. Com segredo, uma busca de texto por pedido da aba, até 64 KB de corpo; três hashes por mudança no campo. |
| Algum dado pode ir para log? Qual? | Nada; o texto digitado nunca vai para log. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Agulhas e busca | `src/main/domain/form-shield/form-leak.test.ts` |
| CA-01 a CA-05 | Escudo com dependências falsas | `src/main/application/form-shield.test.ts` |
| CA-05 | Inspetor no gate | `src/main/infrastructure/electron/request-gate.test.ts` |
| Mensagens e corpo | Adaptador | `src/main/infrastructure/electron/form-shield.test.ts` |
| CA-01, CA-03 | Página com "rastreador" que manda o e-mail a cada tecla | `tests/e2e/form-shield.spec.ts` |

## 9. Tarefas

- [x] Spike: ler ou enviar (decisão 1)
- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `preload`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-17 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Barrar a leitura ou o envio | Leitura (getter de `value` no mundo da página) · Envio (`webRequest`) | Envio: barrar a leitura quebra sites que servem o próprio código de outro domínio, e é o envio que vaza |
| 2 | O que conta como "enviar" | Só `submit` · Também clique em botão e Enter | Também clique e Enter: muitos sites não usam `<form>` |
| 3 | Quais campos | Só `type=email/password` · Qualquer campo com e-mail completo | Qualquer campo com e-mail completo, e toda senha: muitos sites usam `type=text` para e-mail |

## 11. Homologação

- [ ] Verificado em build de produção em sites reais de login e cadastro (com Meta Pixel e session replay)
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação, pesquisa e implementação |
