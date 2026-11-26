# FEAT-044 — Aba que caiu ou travou se recupera

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/044-aba-travada` |
| **Requisitos** | RF-NAV-11 (novo), RF-NAV-09 |
| **Pilar principal** | Segurança (confiabilidade) |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Quando o processo de uma página cai (falha do Chromium, falta de memória, processo encerrado pelo sistema) ou a página trava num laço, o Glove não percebe: a aba fica em branco ou congelada, sem explicação e sem saída além de fechá-la.

## 2. Objetivo e fora de escopo

**Objetivo:** a aba mostra a página de erro do Glove (a mesma do FEAT-014) dizendo o que houve, e "Tentar novamente" abre a página de novo num processo novo.

**Fora de escopo:**
- Recarregar sozinho. Uma página que cai em laço gastaria CPU e memória sem ninguém olhando.
- Diálogo "Esperar / Fechar" como o do Chrome: o aviso dentro da aba basta, e some se a página voltar.
- Recuperar o que estava digitado na página.

## 3. Histórias de usuário

- Como **usuário**, quero **saber que a página caiu e reabri-la com um clique** para **não ficar com uma aba em branco sem saber por quê**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma aba com página aberta | O processo da página cai | A aba mostra "Esta página parou de funcionar", com o endereço e "Tentar novamente"; as outras abas seguem normais | unitário · E2E |
| CA-02 | A aba do CA-01 | O usuário clica em "Tentar novamente" | A página carrega de novo num processo novo e o aviso some | unitário · E2E |
| CA-03 | Uma aba com página aberta | O sistema ou o Chromium tiram a página por falta de memória (`oom`, `memory-eviction`) | A explicação fala de memória e sugere fechar outras abas | unitário |
| CA-04 | Uma aba com página aberta | A página para de responder | A aba mostra "Esta página não está respondendo"; se a página voltar sozinha, o aviso some; "Tentar novamente" encerra o processo travado e recarrega | unitário |
| CA-05 | Uma aba suspensa ou fechada | O processo antigo dela termina | Nada aparece: fechar e suspender não são queda | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O Electron avisa `render-process-gone` (com o motivo) ou `unresponsive` na aba.
2. O `TabManager` guarda o erro na aba (tipos novos `crashed`, `out-of-memory`, `unresponsive`). Como em qualquer erro, a view sai da janela e a UI desenha a página de erro.
3. "Tentar novamente" chama `tabs:reload`. Com erro de processo, o `TabManager` pede `recover()` à view: se o processo ainda existe (página travada), ele é encerrado com `forcefullyCrashRenderer()`, e a página é recarregada.
4. `did-start-loading` limpa o erro e a página volta à janela.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Processo caiu | "Esta página parou de funcionar" | `Glove: o processo de uma aba terminou (<motivo>).`, sem o endereço |
| Falta de memória | "A página usou memória demais" | Idem |
| Página travada | "Esta página não está respondendo" | Nada |

**Acessibilidade:** a página de erro já é `role="alert"` com o botão focável (FEAT-014).

**Textos:** `pageError.kinds.crashed`, `pageError.kinds['out-of-memory']`, `pageError.kinds.unresponsive` em `src/ui/i18n/pt-BR/pages.ts`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `browser-state.ts` | Três tipos novos em `LOAD_ERROR_KINDS` |
| `domain` | `page-failure.ts` (novo) | Motivo do Chromium → tipo de erro; quais erros pedem processo novo |
| `application` | `ports.ts`, `tab-events.ts`, `tab-manager.ts` | Eventos `onPageGone`, `onUnresponsive` e `onResponsive`; `TabView.recover()`; `reload` escolhe entre recarregar e recuperar |
| `infrastructure` | `electron/tab-surface.ts` | Escuta os eventos; ignora a queda quando o Glove fechou, suspendeu ou encerrou a página para recuperá-la |
| `ui` | `i18n/pt-BR/pages.ts` | Textos; a página de erro é a do FEAT-014, sem mudança |

### 6.2 Contratos IPC

Nenhum canal novo: "Tentar novamente" usa `tabs:reload`.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Só recarrega quando o usuário pede. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. Igual em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. Só três valores novos no tipo de erro já publicado. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Três ouvintes de evento por aba; nada roda até a página cair. Não há recarga automática. |
| Algum dado pode ir para log? Qual? | Só o motivo do Chromium (`crashed`, `oom`...), nunca o endereço. |

`forcefullyCrashRenderer()` encerra o processo inteiro. Se o Chromium tiver posto outra aba do mesmo site no mesmo processo, ela cai junto e mostra o mesmo aviso. Isso só acontece quando o usuário escolhe recarregar uma página travada.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Processo derrubado pelo principal; "Tentar novamente" | `tests/e2e/tab-crash.spec.ts` |
| CA-01 a CA-05 | Erro na aba, `recover` × `reload`, travar e voltar, aba suspensa, log sem endereço | `src/main/application/tab-manager.crash.test.ts` |
| CA-03 | Motivos do Chromium | `src/main/domain/page-failure.test.ts` |

O travamento (CA-04) não tem E2E: o Chromium só acusa a página travada depois de ~30 s sem responder a um gesto.

## 9. Tarefas

- [x] Spec
- [x] `domain`: `page-failure.ts`
- [x] `application`: eventos e `reload`
- [x] `infrastructure`: eventos do Electron e `recover`
- [x] `ui`: textos
- [x] Testes dos critérios de aceite
- [x] Requisito RF-NAV-11 e TODO (Fase 7)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Recarregar sozinho depois da queda? | Sim · Não | Não: página em laço gastaria CPU; o usuário decide |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
