# FEAT-005 — Bloqueio de cookies de terceiros

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/005-cookies-de-terceiros` |
| **Requisitos** | RF-PRV-03 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0011 (proposto neste PR) |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Cookies de terceiros são o meio mais simples de seguir uma pessoa de site em site: o mesmo rastreador embutido em vários sites recebe o mesmo cookie em todos. O Glove hoje os envia e grava normalmente.

## 2. Objetivo e fora de escopo

**Objetivo:** por padrão, não enviar nem gravar cookies em contexto de terceiro, sem afetar os cookies do site que o usuário está visitando.

**Fora de escopo:**
- Interruptor na interface (entra com a página de configurações, FEAT-008). Por enquanto a preferência só muda editando `preferences.json`.
- Exceção por site (depende da investigação de `storage-access` no FEAT-006; ver ADR-0011).
- Limpar cookies ao sair (D-20).

## 3. Histórias de usuário

- Como **usuário**, quero que **rastreadores embutidos não me reconheçam entre sites** sem ter de configurar nada.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um rastreador com cookie gravado em visita direta | outro site o embute (imagem, iframe, fetch) | o cookie não é enviado | E2E |
| CA-02 | um rastreador embutido em outro site | ele tenta gravar cookie por cabeçalho ou `document.cookie` | nada é gravado | E2E |
| CA-03 | o bloqueio ligado | o usuário visita um site diretamente | os cookies desse site funcionam | E2E |
| CA-04 | `blockThirdPartyCookies: false` nas preferências | o Glove reinicia | cookies de terceiros voltam a funcionar | spike (script) |
| CA-05 | preferências da versão 3 | o Glove abre | migram para a versão 4 com o bloqueio ligado | unitário |

## 5. Comportamento e interface

Nenhuma mudança visível nesta entrega. O bloqueio vale para todas as janelas, inclusive as privadas, e só muda ao reiniciar.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `preferences.ts` (v4) | `blockThirdPartyCookies`; migração por campo e versão |
| `infrastructure` | `electron/app-hardening.ts` | Aplica a opção do Chromium antes de `app.whenReady()` |
| `main/index.ts` | — | Lê as preferências antes de `whenReady` |
| testes | `tests/e2e/third-party-cookies.spec.ts`, `scripts/spikes/third-party-cookies.mjs` | Alarme para atualizações do Electron; experimento do spike |

A técnica e as alternativas estão no ADR-0011.

### 6.3 Dados persistidos

`preferences.json` versão 4: novo campo `blockThirdPartyCookies` (padrão `true`). Versões 0 a 3 migram sem perda. A leitura passou a tratar cada campo pela versão em que surgiu, em vez de um bloco de código por versão.

### 6.4 Dependências novas

`selfsigned` (MIT), só de desenvolvimento: gera o certificado do servidor HTTPS do teste E2E. Não vai para o instalador.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não |
| Grava algo em disco? | Só a preferência |
| Risco | Sites que dependem de cookies de terceiros podem quebrar (logins embutidos, widgets). Saída atual: desligar a preferência e reiniciar |
| Impacto | Nenhum custo por requisição: o bloqueio é do próprio serviço de rede |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01, CA-02, CA-03 | `tests/e2e/third-party-cookies.spec.ts` |
| CA-04 | `scripts/spikes/third-party-cookies.mjs` (variante "sem nada") |
| CA-05 | `src/main/domain/preferences.test.ts` |

## 9. Tarefas

- [x] Spike e ADR-0011
- [x] Preferência v4
- [x] Opção aplicada na inicialização
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | D-09: técnica | A: `webRequest` · B: opção do Chromium · C: não bloquear | B proposta, por causa do spike. **Aguarda aceite**, porque a recomendação original era A |
| 2 | Exceção por site | permissão `storage-access` · lista própria | Em aberto; investigar no FEAT-006 |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Navegação em sites reais com login (Google, Microsoft, bancos) sem quebra grave
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-17 | Spike, ADR-0011 e implementação |
