# FEAT-056 — Quem te segue

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/056-quem-te-segue` |
| **Requisitos** | RF-PRV-18 (novo), RF-PRV-01 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 6 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0012 (SQLite embutido) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

O contador de bloqueios diz "5 barrados", mas não diz **quem** tentou e se é o mesmo que aparece em todo site. O que assusta, e explica o valor do bloqueador, é ver que um domínio te acompanhou por dezenas de sites na semana.

## 2. Objetivo e fora de escopo

**Objetivo:**
- **Recibo da página**, no painel de proteção: os domínios que a página tentou chamar e foram barrados, com quantas vezes (até 8).
- **"Quem te segue"**, página interna aberta pelo painel ou pelas configurações: os domínios barrados que apareceram em mais sites diferentes nos últimos 7 dias, com exemplos dos sites.

**Fora de escopo:**
- Agrupar domínios por empresa: exigiria uma base de entidades de terceiros (licença e atualização); fica para depois.
- Contar o que não foi barrado (o que passou não é rastreador conhecido).
- Gráfico de rede (estilo Lightbeam).

## 3. Histórias de usuário

- Como **quem quer entender o bloqueador**, quero **ver quem me segue entre sites** para **saber do que estou sendo protegido**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O mesmo domínio barrado em dois sites | O usuário abre "Quem te segue" | O domínio aparece "em 2 sites", com os dois de exemplo | unitário · E2E |
| CA-02 | Bloqueios acontecendo | O tempo passa | Os pares domínio × site vão para o disco em lote, no máximo a cada 30 s, e antes do relatório e da saída | unitário |
| CA-03 | Dados gravados | O usuário limpa o histórico (tudo, por período ou por site) | Os pares do mesmo filtro saem | unitário |
| CA-04 | Janela privada ou Tor | Bloqueios acontecem | Nada é gravado; o recibo da página aparece normalmente | unitário |
| CA-05 | Página com bloqueios | O usuário abre o painel de proteção | O recibo lista os domínios e as contagens | E2E |
| CA-06 | Pares com mais de 30 dias | O Glove abre | Eles saem do arquivo | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Cada bloqueio do Ghostery agora traz o endereço barrado e o da página (a última navegação do documento principal).
2. O domínio barrado entra no recibo da aba, que zera quando o documento troca.
3. Se o domínio é de outro site que não o da página, o par vai para o `TrackerMap`, só se a aba é de uma janela normal. Ele junta na memória e grava em lote no `trackers.sqlite` (uma linha por par, com a última vez).
4. A página "Quem te segue" lê o relatório a cada 10 s enquanto aberta: até 50 domínios, do que apareceu em mais sites ao que apareceu em menos, com até 6 sites de exemplo.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O arquivo não abre | A página diz que nada foi visto | Erro genérico, sem domínio nem site |

**Acessibilidade:** o recibo é uma região "Recibo desta página..."; a lista da semana é uma lista ordenada com nome.

**Textos:** `pt-BR/insights.ts` (`trackers`), `pt-BR/settings.ts` (`about.trackers`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `trackers.ts`, `browser-state.ts` (`receipt`), canal `insights:trackers` | Relatório e recibo |
| `domain` | `trackers/tracker-map.ts` | O que vira "visto em", o recibo e os limites |
| `application` | `tracker-map.ts`, `record-blocked-request.ts`, `clear-browsing-data.ts`, `ports.ts`, `tab-manager.ts`, `tab-record.ts`, `tab-events.ts` | Lote, relatório, limpeza e recibo |
| `infrastructure` | `storage/sqlite-tracker-sightings-repository.ts`, `blocker/ghostery-blocker.ts` | Arquivo e os endereços do bloqueio |
| `composition` | `trackers.ts`, `blocking.ts`, `data-handlers.ts`, `index.ts` | Só janelas normais; abre e fecha com o histórico |
| `ui` | `features/trackers/TrackersPage.tsx`, `protection-panel/PageReceipt.tsx`, `settings/AboutSection.tsx`, `styles/trackers.css` | Recibo e página |

| Canal | Entrada | Saída |
|---|---|---|
| `insights:trackers` | nenhuma | `TrackerReport` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Sim, `trackers.sqlite`: pares domínio barrado × site, com a última vez. Nunca endereços. Janelas privadas e Tor não gravam. Sai com "Limpar histórico" e passa de 30 dias. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, o relatório. À página, nada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Um `Map` pequeno na memória até a gravação; uma transação a cada 30 s no máximo, só se houve bloqueio de outro site; nada roda sem bloqueios. |
| Algum dado pode ir para log? Qual? | Só falhas genéricas do arquivo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| Regras | "Visto em" e recibo | `src/main/domain/trackers/tracker-map.test.ts` |
| CA-02 | Lote | `src/main/application/tracker-map.test.ts` |
| CA-01, CA-03, CA-06 | Arquivo | `src/main/infrastructure/storage/sqlite-tracker-sightings-repository.test.ts` |
| CA-03 | Limpar dados | `src/main/application/clear-browsing-data.test.ts` |
| CA-04 | Só janelas normais | `src/main/composition/trackers.test.ts` |
| Recibo e "visto em" | Bloqueio | `src/main/application/record-blocked-request.test.ts` |
| CA-01, CA-05 | Dois sites com os mesmos rastreadores | `tests/e2e/trackers.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-18 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Onde guardar | Memória · SQLite próprio · Junto do histórico | SQLite próprio (`trackers.sqlite`), apagado junto com o histórico: são sites que o usuário abriu |
| 2 | Domínio ou empresa | Domínio · Empresa | Domínio por ora: empresa exige base de terceiros |
| 3 | Contar o mesmo site | Sim · Não | Não em "Quem te segue" (não é seguir entre sites); sim no recibo |

## 11. Homologação

- [ ] Verificado em build de produção depois de uma semana de uso real
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
