# FEAT-008 — Configurações e escolha de buscador

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/008-configuracoes-e-buscador` |
| **Requisitos** | RF-DAT-05, RF-NAV-10, RF-RES-03 (interface), RF-PRM-03, RF-PRV-03 (interruptor) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0007, ADR-0008, ADR-0011 |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Várias escolhas do Glove só mudam editando `preferences.json`: cookies de terceiros, perfil de recursos, permissões lembradas. O buscador é fixo (DuckDuckGo), sem o usuário ter escolhido.

## 2. Objetivo e fora de escopo

**Objetivo:** uma página de configurações com tudo o que o usuário já pode decidir, e a escolha do buscador no primeiro uso (D-07 B).

**Fora de escopo:**
- Endereço `glove://settings`: a página abre pelo botão da barra, por cima da área da página, como os painéis. O requisito aceita "ou equivalente".
- Buscador personalizado (URL própria) e sugestões de busca enquanto digita (fariam requisições a cada tecla).
- Histórico, dados de navegação e restauração de sessão (Fase 3).

## 3. Histórias de usuário

- Como **usuário**, quero **escolher onde minhas buscas vão** sem aceitar um padrão que eu não escolhi.
- Como **usuário**, quero **ver e desfazer o que eu já liberei** (sites sem proteção, permissões) num lugar só.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | nenhum buscador escolhido | o usuário abre uma nova guia | a nova guia mostra a escolha entre DuckDuckGo, Brave Search, Startpage, Mojeek e Google; depois da escolha, ela some | E2E |
| CA-02 | um buscador escolhido | o usuário digita um texto livre na barra | a busca abre nesse buscador | unitário e E2E |
| CA-03 | a página de configurações | o usuário troca o buscador | a próxima busca já usa o novo, sem reiniciar | E2E |
| CA-04 | a página de configurações | o usuário escolhe outro perfil de recursos | a escolha é gravada e vale na próxima conferência de abas | E2E |
| CA-05 | a página de configurações | o usuário muda o bloqueio de cookies de terceiros | a escolha é gravada e um aviso diz que vale ao reiniciar | E2E |
| CA-06 | um site com a proteção desligada | o usuário clica em "Proteger" na lista | o site volta a ser protegido e sai da lista gravada | unitário e E2E |
| CA-07 | uma permissão lembrada | o usuário clica em "Esquecer" | a decisão some da lista gravada e o site pergunta de novo no próximo pedido | unitário e E2E |
| CA-08 | um valor inválido chega pelo IPC | qualquer canal novo | é recusado pelo esquema | unitário |

## 5. Comportamento e interface

- Botão de engrenagem "Configurações" na barra, ao lado de "Nova janela privada". A página cobre a área da página; fecha com o X ou Esc.
- Seções: Buscador, Uso de memória (Economia, Equilíbrio, Desempenho, com o tempo de cada um), Privacidade (cookies de terceiros), Bloqueador (bloqueio integrado, atualização das listas, sites liberados) e Permissões lembradas.
- Enquanto não há buscador escolhido, a busca usa o DuckDuckGo, como no MVP.
- Na janela privada a página é a mesma e as mudanças valem para todo o Glove.

## 6. Design técnico

- **Contrato** `contracts/settings.ts`: buscadores (nome e URL de busca), perfis, `SettingsState`. `BrowserState.settings` leva o estado à UI.
- **Domínio:** `resolveNavigation(texto, urlDeBusca)`; `forgetDecision` e `listDecisions` nas permissões; preferências versão 7 com `searchEngine` (`null` até a escolha; versões anteriores migram para `null`).
- **Aplicação:** `settings-commands.ts` (buscador, perfil, cookies, religar site, esquecer permissão); `BlockerService.removeException`; `PermissionService.revoke`.
- **IPC:** `settings:set-search-engine`, `settings:set-resource-profile`, `settings:set-third-party-cookies`, `blocker:remove-exception`, `permissions:revoke`, todos com esquema Valibot.
- **UI:** `SettingsPage`, `SearchEngineChoice` na nova guia, `Switch` compartilhado.

## 7. Privacidade, segurança e recursos

- Nenhuma requisição de rede nova: a escolha do buscador não consulta nada.
- Nenhum buscador recebe nada até o usuário pesquisar.
- Nenhuma dependência nova.

## 8. Plano de testes

- Unitários: casos de uso das configurações, `resolveNavigation` com buscador, `forgetDecision`/`listDecisions`, migração das preferências, contagem de canais do roteador.
- E2E (`tests/e2e/settings.spec.ts`): CA-01 a CA-07.
- **Não testado:** se as URLs de busca dos cinco buscadores funcionam de verdade (o E2E não acessa a internet); conferido só que o endereço montado é o esperado.

## 9. Tarefas

- [x] Contrato, preferências v7 e domínio
- [x] Casos de uso e canais IPC
- [x] Página de configurações e escolha na nova guia
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Buscador padrão | D-07 B: escolha no primeiro uso; até lá, DuckDuckGo |
| 2 | Revisar permissões (RF-PRM-03, Fase 3) | Adiantado aqui, porque a lista já existe e a página também |

## 11. Homologação

- [ ] Pesquisar algo em cada um dos cinco buscadores
- [ ] Desligar o bloqueio de cookies, reiniciar e conferir que um login embutido volta a funcionar

## Histórico

- 2026-11-17: criada e implementada.
