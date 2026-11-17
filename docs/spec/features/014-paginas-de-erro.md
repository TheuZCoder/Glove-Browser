# FEAT-014 — Páginas de erro próprias

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/014-paginas-de-erro` |
| **Requisitos** | RF-NAV-09 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Quando uma página não abre, o Glove já mostra a própria página de erro, mas sempre com o mesmo título ("Não foi possível abrir esta página") e o código cru do Chromium (`ERR_NAME_NOT_RESOLVED`). O usuário não sabe se errou o endereço, se está sem internet ou se o site é perigoso.

## 2. Objetivo e fora de escopo

**Objetivo:** cada tipo de falha (DNS, sem internet, conexão, tempo esgotado, TLS, bloqueio) tem título e explicação em português, com "Tentar novamente". O código do Chromium continua visível como detalhe técnico.

**Fora de escopo:**
- "Continuar mesmo assim" em erro de certificado. O Glove não abre a página; a única exceção é o HTTP depois do aviso do FEAT-011.
- Sugestões de endereço ("você quis dizer...").
- Erros HTTP (404, 500): o site responde, e a página dele é mostrada.

## 3. Histórias de usuário

- Como **usuário**, quero **entender por que a página não abriu e o que posso fazer**.
- Como **usuário**, quero **que o Glove não abra um site com certificado inválido**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um endereço que não existe | o usuário abre | "Este site não foi encontrado", com dica de conferir o endereço | unitário e E2E |
| CA-02 | um site que recusa a conexão | o usuário abre | "Não foi possível conectar ao site" | unitário e E2E |
| CA-03 | um site com TLS inválido | o usuário abre | "A conexão com este site não é segura"; não há botão para ignorar | unitário e E2E |
| CA-04 | qualquer erro | o usuário clica "Tentar novamente" e o problema passou | a página abre e o erro some | E2E |
| CA-05 | sem internet | a conexão volta | o Glove tenta de novo sozinho | manual |
| CA-06 | um código que o Glove não conhece | a página falha | a explicação genérica, com o código | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. `did-fail-load` (ou a rejeição de `loadURL`) traz o código do Chromium.
2. O domínio classifica o código: `dns`, `offline`, `connection`, `timeout`, `tls`, `blocked` ou `unknown`.
3. O erro da aba leva `kind` e só o código (`description`), sem o resto da mensagem do Electron.
4. A UI escolhe ícone, título e texto pelo `kind`. O erro do HTTPS por padrão (FEAT-011) continua com a própria variante.

| Tipo | Códigos | Título |
|---|---|---|
| `dns` | `ERR_NAME_*`, `ERR_DNS_*` | Este site não foi encontrado |
| `offline` | `ERR_INTERNET_DISCONNECTED`, `ERR_NETWORK_CHANGED` | Sem conexão com a internet |
| `connection` | `ERR_CONNECTION_*` (menos timeout), `ERR_ADDRESS_UNREACHABLE`, `ERR_EMPTY_RESPONSE`, `ERR_PROXY_*` | Não foi possível conectar ao site |
| `timeout` | `ERR_TIMED_OUT`, `ERR_CONNECTION_TIMED_OUT` | O site demorou demais para responder |
| `tls` | `ERR_CERT_*`, `ERR_SSL_*` | A conexão com este site não é segura |
| `blocked` | `ERR_BLOCKED_BY_CLIENT` | Esta página foi bloqueada |
| `unknown` | o resto (ex.: `ERR_FAILED`, `ERR_UNSAFE_PORT`) | Não foi possível abrir esta página |

**Acessibilidade:** a página continua `role="alert"`, com o título em `h1` e o botão "Tentar novamente" focável.

**Textos:** `t.pageError.kinds.*`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `browser-state.ts` | `LoadErrorKind` e `TabLoadError.kind` |
| `domain` | `load-errors.ts` | `classifyLoadError` e `netErrorCode` |
| `application` | `tab-manager.ts` | erro da aba com tipo e código |
| `ui` | `page-error/PageError.tsx` | texto por tipo; nova tentativa automática ao voltar a internet |

Nenhum canal IPC novo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. "Tentar novamente" refaz a navegação que o usuário pediu. |
| Grava em disco? Modo privado? | Não. |
| Expõe algo novo via IPC? | Só o campo `kind` no estado. |
| Permissão sensível? | Não. Erro de certificado nunca é contornado. |
| Memória/CPU | Desprezível. |
| Log | Nada novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-03, CA-06 | classificação | `src/main/domain/load-errors.test.ts` |
| tipo e código no erro da aba | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-04 | E2E em loopback (porta fechada, servidor só HTTP, servidor que derruba a primeira conexão) | `tests/e2e/page-errors.spec.ts` |

**Não testado automaticamente:** CA-05 (tirar a máquina da internet no teste derrubaria o próprio teste).

## 9. Tarefas

- [x] Classificação dos códigos
- [x] Tipo no erro da aba
- [x] Textos e ícones por tipo
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Permitir ignorar erro de certificado | Não (seção 2) |
| 2 | Página de erro em HTML servida pelo Glove ou desenhada pela UI | Pela UI, como já era: a página de erro não roda no processo da página e não tem acesso à rede |

## 11. Homologação

- [ ] Wi-Fi desligado: aparece "Sem conexão com a internet"; ao religar, a página abre sozinha
- [ ] `https://expired.badssl.com/`: aparece o erro de TLS, sem botão para continuar
- [ ] Um domínio que não existe (ex.: `https://glove-nao-existe-123.com/`): aparece "Este site não foi encontrado"

## Histórico

- 2026-11-17: criada e implementada.
