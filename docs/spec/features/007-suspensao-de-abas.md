# FEAT-007 — Suspensão de abas inativas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/007-suspensao-de-abas` |
| **Requisitos** | RF-RES-01, RF-RES-02, RF-RES-03 (regras, sem interface), RF-RES-04 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0007, ADR-0004 |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Toda aba aberta mantém um processo de página vivo, mesmo esquecida há horas. Com muitas abas, o Glove gasta memória que o usuário não está usando.

## 2. Objetivo e fora de escopo

**Objetivo:** liberar a memória das abas que ficaram em segundo plano por muito tempo, sem perder o lugar delas e sem atrapalhar quem está numa chamada, ouvindo algo ou preenchendo um formulário.

**Fora de escopo:**
- Escolher o perfil na interface (entra com a página de configurações, FEAT-008). Até lá, o perfil fica em `preferences.json` e o padrão é "Equilíbrio".
- Suspender sob pressão de memória (perfil "Desempenho") e o gerenciador de tarefas (RF-RES-05).
- Abas fixadas e downloads: ainda não existem. Quando existirem, entram nas exceções.
- Guardar a posição de rolagem além do que o próprio histórico do Chromium guarda.

## 3. Histórias de usuário

- Como **usuário com muitas abas**, quero **que as abas esquecidas parem de ocupar memória** para o computador não ficar lento, sem precisar fechá-las.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma aba em segundo plano há mais que o limite do perfil | o Glove confere as abas (a cada minuto) | a página é fechada, a aba continua na barra com título e endereço e aparece como suspensa | unitário e E2E |
| CA-02 | uma aba suspensa | o usuário clica nela | a página recarrega e "Voltar" continua levando às páginas anteriores | unitário e E2E |
| CA-03 | uma aba tocando áudio ou com câmera/microfone liberados | passa do limite | não é suspensa | unitário |
| CA-04 | uma aba com formulário editado (`beforeunload`) | passa do limite | a página recusa sair, continua aberta e não é tentada de novo até trocar de página | unitário e E2E |
| CA-05 | a aba ativa, a nova guia, a página de erro ou uma aba carregando | passa do limite | não é suspensa | unitário |
| CA-06 | o perfil "Desempenho" | qualquer tempo | nada é suspenso por tempo | unitário |

## 5. Comportamento e interface

- Limites (D-21): Economia 5 min, Equilíbrio 30 min (padrão), Desempenho nunca.
- A aba suspensa fica mais apagada, com ícone de lua, e a dica diz "Suspensa para economizar memória. Recarrega ao abrir."
- A contagem de bloqueios da aba zera ao suspender, porque a página recarrega ao voltar.
- Abas em segundo plano já têm timers e animações mais lentos (`backgroundThrottling`, RF-RES-04).

## 6. Design técnico

- **Domínio** (`domain/resources/tab-suspension.ts`): `selectTabsToSuspend(tabs, now, limite)` (pura), perfis e limites.
- **Aplicação** (`TabManager`): guarda quando cada aba deixou de ser a ativa; `suspendInactive(limite)` escolhe, pede à view para sair e guarda o histórico; ativar uma aba suspensa cria uma view nova e restaura o histórico.
- **Porta** `TabView`: `isAudible()`, `discard()` (devolve o histórico, ou `null` se a página recusou) e `restore(histórico)`.
- **Infraestrutura** (`ElectronTabView`): `discard` usa `close({ waitForBeforeUnload: true })` e trata `will-prevent-unload` como recusa (sem `preventDefault`); 5 s sem resposta também contam como recusa. `restore` usa `navigationHistory.restore`.
- **Câmera/microfone:** `PermissionService.usesCameraOrMicrophone` diz se a página tem uma dessas permissões liberada.
- **Preferências** versão 6: `resourceProfile` (`economy`, `balanced`, `performance`). Versões anteriores migram para `balanced`.
- **Teste:** a opção `--glove-test-suspend-after-ms=N` encurta o limite. Ela só vale fora do app empacotado.

## 7. Privacidade, segurança e recursos

- Nenhuma requisição de rede nova. Nenhuma dependência nova.
- Janela privada: o histórico guardado fica só na memória, como a própria janela.
- Ao reativar, a página recarrega: estado que a página não declara em `beforeunload` (ex.: um jogo) se perde. É o custo aceito no ADR-0007.

## 8. Plano de testes

- Unitários: regras e perfis (domínio), suspensão e retorno no `TabManager`, câmera/microfone no `PermissionService`, migração das preferências.
- E2E (`tests/e2e/tab-suspension.spec.ts`): CA-01, CA-02 e CA-04.
- **Não testado:** áudio de verdade e chamadas reais (só unitário); o ganho de memória em números (benchmark ainda não existe).

## 9. Tarefas

- [x] Regras puras e perfis
- [x] Suspensão e retorno no gerenciador de abas
- [x] Adaptador do Electron (fechar respeitando `beforeunload`, restaurar histórico)
- [x] Indicador na barra de abas
- [x] Preferências v6
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Valores dos perfis | D-21: Equilíbrio (30 min) como padrão |
| 2 | Como saber se há formulário editado | `beforeunload` da própria página (ADR-0007) |
| 3 | Câmera/microfone "em uso" | Permissão liberada conta como em uso; o Electron não informa a captura ativa diretamente |

## 11. Homologação

- [ ] Abrir umas 10 abas de sites reais, esperar 30 min e conferir que voltam ao clicar
- [ ] Um formulário real (ex.: um e-mail sendo escrito) não perde o texto
- [ ] Uma aba tocando música não é suspensa

## Histórico

- 2026-11-17: criada e implementada.
