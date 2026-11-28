# FEAT-062 — Diário de permissões

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/062-diario-de-permissoes` |
| **Requisitos** | RF-PRM-05 (novo) |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 8 (ideia 12 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0012 (SQLite embutido) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

As configurações mostram o que está permitido (FEAT-008), não o que foi usado. Quando algo estranho acontece ("o microfone ligou sozinho?"), o usuário não tem como saber qual site usou a câmera ou o microfone, nem por quanto tempo.

## 2. Objetivo e fora de escopo

**Objetivo:** uma seção **Diário de permissões** nas configurações lista, dos últimos 30 dias, cada vez que um site recebeu uma permissão sensível: site, permissão, início, fim e duração ("Câmera: 26/11 14:02 até 14:51 (49 min)"). O que ainda está em uso aparece primeiro, como "em uso desde".

- Um uso começa quando a página **recebe** a permissão (pedir não basta) e termina quando a aba troca de página ou fecha. É o mesmo limite do ícone de câmera e microfone (FEAT-013), porque o Electron não avisa quando a captura acaba.
- Vale para todas as permissões do RF-PRM-01: câmera, microfone, localização, notificações, área de transferência e MIDI.
- Só as janelas normais escrevem. Privadas e Tor nunca.
- "Limpar dados de navegação" com histórico apaga também o diário (o período e o site valem como no histórico).

**Fora de escopo:**
- Saber o instante exato em que a captura parou dentro da página: o Electron não informa.
- Gravar o endereço da página: só o site (domínio registrável).

## 3. Histórias de usuário

- Como **quem desconfia que um site ligou o microfone**, quero **ver quando e por quanto tempo** para **saber o que aconteceu**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Página liga câmera e microfone | O usuário permite | O diário mostra os dois "em uso desde" | unitário · E2E |
| CA-02 | Uso em andamento | A aba troca de página | O diário mostra início, fim e duração | unitário · E2E |
| CA-03 | Uso em andamento | O Glove fecha | O uso termina e fica gravado | unitário |
| CA-04 | Diário com usos | O usuário limpa o histórico | O diário fica vazio (só o site e o período escolhidos) | unitário · E2E |
| CA-05 | Janela privada ou Tor | A página recebe a permissão | Nada entra no diário | unitário · E2E |

## 5. Comportamento e interface

1. `PermissionService` avisa `onUseStarted` quando concede e `onUsesEnded` em `resetTab`.
2. `PermissionDiary` guarda os usos abertos na memória, por aba e permissão; pedir de novo não abre outro.
3. Só o fim vai para o disco: uma linha por uso, em `permission-diary.sqlite`. O que passa de 30 dias sai ao abrir.
4. A seção lê pelo canal `insights:permission-diary` ao aparecer e a cada 10 s enquanto está na tela.

**Acessibilidade:** a seção é uma região com nome "Diário de permissões"; a lista tem o mesmo nome.

**Textos:** `pt-BR/settings.ts` (`settings.diary`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `permission-diary.ts`, canal `insights:permission-diary`, `glove-api.ts` (`permissions.diary`) | Formato e leitura |
| `domain` | `permissions/permission-diary.ts` | Janela de 30 dias, limite e ordem |
| `application` | `permission-diary.ts`, `permission-service.ts`, `clear-browsing-data.ts` (`insights`), `ports.ts` | Usos abertos, fim e limpeza |
| `infrastructure` | `storage/sqlite-permission-diary-repository.ts` | Arquivo próprio |
| `composition` | `permission-diary.ts`, `insights.ts`, `data-handlers.ts`, `index.ts` | Só janelas normais; abre e fecha com o histórico |
| `ui` | `features/settings/PermissionDiarySection.tsx` | A lista |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Site, permissão, início e fim, por 30 dias. No modo privado e no Tor, nada. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, uma leitura sem entrada. À página, nada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Um mapa pequeno por aba com permissão e uma escrita quando a aba troca de página. Nada a cada pedido. |
| Algum dado pode ir para log? Qual? | Só erros de abrir ou gravar o arquivo, sem site. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-04 | Usos abertos, fim, saída e limpeza | `src/main/application/permission-diary.test.ts` |
| Avisos | Concessão e troca de página | `src/main/application/permission-service.test.ts` |
| Arquivo | Ordem, 30 dias, limpeza, arquivo que não abre | `src/main/infrastructure/storage/sqlite-permission-diary-repository.test.ts` |
| CA-05 | Só janela normal | `src/main/composition/permission-diary.test.ts` |
| CA-01, CA-02, CA-04, CA-05 | Câmera falsa do Chromium | `tests/e2e/permission-diary.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `contracts`, `domain`, `application`, `infrastructure`, `composition`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRM-05 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quando o uso termina | Fim da captura · Troca de página | Troca de página: o Electron não avisa o fim da captura (mesmo limite do FEAT-013) |
| 2 | Onde mostrar | Página própria · Configurações | Configurações, logo abaixo das permissões lembradas: é onde o usuário vai procurar |
| 3 | Quais permissões | Só câmera e microfone · Todas | Todas as do RF-PRM-01 |
| 4 | Quanto guardar | 7 dias · 30 dias | 30 dias, como "Quem te segue" |

## 11. Homologação

- [ ] Testado com câmera e microfone reais (Meet, Teams)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
