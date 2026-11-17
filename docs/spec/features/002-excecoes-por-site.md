# FEAT-002 — Exceções da proteção por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/002-excecoes-por-site` |
| **Requisitos** | RF-ADB-04, RF-ADB-06 |
| **Pilar principal** | Bloqueador |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0003, ADR-0004, ADR-0008 |
| **Autor / data** | Glove · 2026-11-16 |

## 1. Problema

Alguns sites quebram com o bloqueador ou o usuário quer apoiá-los vendo anúncios. Hoje a única saída é desligar a proteção **inteira**, para todos os sites.

## 2. Objetivo e fora de escopo

**Objetivo:** desligar a proteção só para o site da aba atual, com a escolha lembrada entre execuções.

**Fora de escopo:**
- Lista de exceções na página de configurações (FEAT-008 usa `blocker.exceptions`, já publicado aqui).
- Exceções por caminho ou por tipo de recurso.
- Modo privado: a exceção feita lá não é salva (entra com o FEAT-004).

## 3. Histórias de usuário

- Como **usuário**, quero **desligar o bloqueio só neste site** para **usar um site que quebrou sem perder a proteção nos outros**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página de `news.example.com` com anúncios | o usuário desliga "Proteção neste site" | a aba recarrega, nada é bloqueado e o botão mostra "Liberado" | E2E |
| CA-02 | a exceção para `example.com` | o usuário abre `shop.example.com` | também está liberado (a exceção vale para o domínio registrável) | unitário |
| CA-03 | a exceção para `example.com` | o usuário abre `other.org` | a proteção funciona normalmente | E2E |
| CA-04 | a exceção salva | o Glove reinicia | a exceção continua valendo | unitário (repositório) |
| CA-05 | um site liberado | o usuário religa "Proteção neste site" | a aba recarrega e volta a bloquear | unitário |
| CA-06 | a proteção global desligada | o painel abre | o interruptor do site não aparece (não há o que liberar) | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O painel de proteção mostra o interruptor "Proteção neste site" quando a aba tem um site (não na nova guia) e a proteção global está ligada.
2. Ao alternar, o principal adiciona ou remove o site da lista, salva as preferências e recarrega a aba ativa.
3. O adaptador do Ghostery consulta a lista em cada requisição, injeção cosmética e cabeçalho, usando a URL do **documento principal** da página (não a do recurso).

**Site** = domínio registrável (eTLD+1, ex.: `news.example.co.uk` → `example.co.uk`). IP e `localhost` usam o próprio host.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Falha ao salvar | Toast "A mudança vale nesta sessão, mas não foi possível salvá-la" | Erro sem URL |
| Aba sem site (nova guia, erro) | Interruptor não aparece | — |

**Acessibilidade:** interruptor com `role="switch"` e rótulo "Proteção neste site".

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `blocker/site.ts`, `blocker/site-exceptions.ts`, `preferences.ts` (v2) | Site de uma URL; adicionar/remover/consultar; migração v1 → v2 |
| `application` | `toggle-site-protection.ts`, `BlockerService` (lista em memória) | Alterna, salva, recarrega |
| `infrastructure` | `blocker/ghostery-blocker.ts` | Envolve `onBeforeRequest`, `onHeadersReceived` e `onInjectCosmeticFilters` do Ghostery com a checagem |
| `contracts` | `channels.ts`, `schemas.ts`, `browser-state.ts` | Canal `blocker:toggle-site`; `TabState.site`; `BlockerState.exceptions` |
| `ui` | `protection-panel/*` | Interruptor e estado "Liberado" |

**Qual é o documento principal de uma requisição.** Há duas fontes: a URL do frame de topo (`details.frame.top.url`) e a última navegação de documento principal que o WebContents pediu. Elas divergem por um instante a cada troca de página, porque o frame só muda de URL quando o novo documento é confirmado e as primeiras requisições dele podem chegar antes. Nos testes isso fez um anúncio de um site protegido passar logo depois de sair de um site liberado. Por isso a exceção só vale quando as duas fontes apontam para um site liberado; na dúvida, a proteção continua.

**Por que não regras `@@||site^$document` do próprio motor:** testamos `updateFromDiff` com essa regra e o motor continuou bloqueando. Envolver os três pontos de entrada do adaptador é explícito, testável e não depende do motor.

### 6.2 Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `blocker:toggle-site` | nenhuma (age sobre o site da aba ativa) | `void` |

### 6.3 Dados persistidos

`preferences.json` passa para a versão 2: `{ version: 2, adblockEnabled, protectionExceptions: string[] }`. Arquivos v0 (MVP) e v1 migram sem perda. Entradas inválidas são descartadas.

### 6.4 Dependências novas

`tldts-experimental` (MIT), que **já vinha** como dependência do Ghostery. Agora é declarada explicitamente porque o código importa dela. Não muda o tamanho do app.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não |
| Grava algo em disco? | A lista de sites liberados, em `preferences.json` local |
| Expõe algo novo? | O site da aba e a lista de exceções vão para a UI do navegador; nada para páginas |
| Impacto | Uma consulta em `Set` por requisição |
| Dados em log? | Nenhum domínio |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-02 | `src/main/domain/blocker/site.test.ts`, `site-exceptions.test.ts` |
| CA-04 | `src/main/domain/preferences.test.ts`, `json-preferences-repository.test.ts` |
| CA-05 | `src/main/application/toggle-site-protection.test.ts` |
| CA-06 | `src/ui/features/protection-panel/protection-status.test.ts` |
| CA-01, CA-02, CA-03, CA-05, CA-06 | `tests/e2e/site-exceptions.spec.ts` (sites simulados com `*.test` apontando para o servidor local) |

## 9. Tarefas

- [x] Spec
- [x] `domain`: site, exceções, preferências v2
- [x] `application`: alternar exceção
- [x] `infrastructure`: checagem nos três pontos do Ghostery
- [x] `contracts` + `ipc`: canal novo
- [x] `ui`: interruptor e estado "Liberado"
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Exceção por host exato ou por domínio registrável? | A: host · B: domínio | B: é o que o usuário entende por "site" e é o que Brave e uBO fazem |
| 2 | Sufixos privados (`github.io`, `blogspot.com`) contam como "site"? | A: só sufixos ICANN · B: incluir privados | B: `alice.github.io` e `bob.github.io` são de donos diferentes; liberar um não deve liberar o outro |
| 3 | O que fazer quando não dá para saber o documento da requisição? | A: liberar · B: proteger | B: errar para o lado da proteção |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-16 | Criação e implementação |
