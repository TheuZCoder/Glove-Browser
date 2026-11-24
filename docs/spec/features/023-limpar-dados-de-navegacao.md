# FEAT-023 — Limpar dados de navegação

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/023-limpar-dados` |
| **Requisitos** | RF-PRV-07 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0012 |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Hoje o usuário só consegue apagar o histórico inteiro (FEAT-019) ou esquecer uma permissão por vez (FEAT-008). Não há como apagar cookies, cache e dados de um site, nem só o que foi feito na última hora.

## 2. Objetivo e fora de escopo

**Objetivo:** uma seção nas configurações apaga histórico, cookies e dados de sites, cache e permissões lembradas, por período e, se o usuário quiser, só de um site.

**Fora de escopo:**
- Senhas, formulários e downloads (o Glove não guarda senhas nem formulários; a lista de downloads já tem "Limpar").
- Limpar sozinho ao fechar o navegador.
- Janelas privadas: elas já apagam tudo ao fechar (RF-PRV-02).
- Período para cookies, cache e permissões (ver decisão 1).

## 3. Histórias de usuário

- Como **usuário**, quero **apagar o que fiz na última hora** sem perder o resto do histórico.
- Como **usuário**, quero **sair de um site de vez**, apagando cookies, dados e permissões só dele.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | o que foi marcado (histórico, cookies e dados, cache, permissões) | o usuário clica em "Apagar dados" | só isso é apagado | unitário e E2E |
| CA-02 | um período (hora, 24 h, 7 dias, 4 semanas, sempre) | apaga o histórico | saem as páginas visitadas nesse período | unitário e E2E |
| CA-03 | um site digitado (`exemplo.com`, `www.exemplo.com` ou endereço inteiro) | apaga | sai só o que é desse site, incluindo subdomínios | unitário e E2E |
| CA-04 | o histórico marcado | apaga | as abas fechadas que o Ctrl+Shift+T reabriria também saem | unitário |
| CA-05 | um site inválido | apaga | nada sai e aparece o erro | unitário e E2E |

## 5. Comportamento e interface

1. "Site" é o domínio registrável, a mesma regra do bloqueador e das permissões.
2. O histórico guarda a última visita de cada endereço. Apagar "a última hora" tira os endereços visitados nela, inclusive as visitas anteriores deles.
3. Por site, os cookies são escolhidos pelo domínio. O resto (localStorage, IndexedDB, service workers, cache) é limpo nas origens conhecidas do site: o próprio site, `www.`, os domínios dos cookies, as abas abertas e o histórico (até 1000 origens).
4. Sem site, tudo da sessão normal sai.

**Interface:** seção "Limpar dados de navegação" nas configurações, depois de Privacidade: período, campo do site, quatro caixas e o botão "Apagar dados". A frase abaixo das caixas explica que o período vale para o histórico. O resultado aparece ao lado do botão.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `clear-data.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `ClearDataInput`, canal `data:clear` |
| `domain` | `clear-data/clear-data.ts` | período em milissegundos, site digitado |
| `application` | `clear-browsing-data.ts`, `permission-service.ts`, `tab-manager.ts`, `ports.ts` | caso de uso, `forgetSite`, `forgetClosedTabs` |
| `infrastructure` | `storage/sqlite-history-repository.ts`, `electron/browsing-data.ts` | `removeMatching` e `originsOf` com a função SQL `glove_site`; cookies e `session.clearData` |
| `ui` | `settings/ClearDataSection.tsx` | formulário |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Só apaga. As preferências são regravadas sem as permissões esquecidas. A sessão privada não é tocada. |
| Expõe algo novo via IPC? | `data:clear`, com esquema estrito; o site é validado no principal. |
| Permissão sensível? | Não. |
| Memória/CPU | Nada roda sem o clique. Por site, lê a lista de cookies uma vez e uma coluna do histórico. |
| Log | Só falhas. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02, CA-03, CA-05 | período e site | `src/main/domain/clear-data/clear-data.test.ts` |
| CA-01 a CA-05 | caso de uso | `src/main/application/clear-browsing-data.test.ts` |
| CA-02, CA-03 | histórico | `src/main/infrastructure/storage/sqlite-history-repository.test.ts` |
| CA-03 | permissões | `src/main/application/permission-service.test.ts` |
| CA-04 | abas fechadas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-03, CA-05 | E2E com cookie e localStorage | `tests/e2e/clear-data.spec.ts` |

## 9. Tarefas

- [x] Regra de período e site
- [x] Histórico por período e site
- [x] Cookies, dados e cache pelo Electron
- [x] Permissões e abas fechadas
- [x] Seção nas configurações
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Período para cookies e cache | O Electron não informa quando um cookie ou arquivo do cache foi criado, e as permissões não têm data. Esses saem inteiros, ou só do site; a interface avisa. |
| 2 | Confirmar antes de apagar | Não: o botão diz o que faz e nada sai sem marcar as caixas, como no Chrome e no Firefox. |
| 3 | Padrão das caixas | Histórico, cookies e cache marcados; permissões não, porque costumam ser escolhas pensadas. |

## 11. Homologação

- [ ] Entrar num site com login, apagar "Cookies e dados" só dele: o login sai e outro site continua logado
- [ ] "Última hora" no histórico: páginas de ontem continuam
- [ ] Apagar permissões de um site: a lista nas configurações atualiza na hora

## Histórico

- 2026-11-22: criada e implementada.
