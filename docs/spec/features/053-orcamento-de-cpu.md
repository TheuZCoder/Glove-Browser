# FEAT-053 — Orçamento de CPU por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/053-orcamento-de-cpu` |
| **Requisitos** | RF-RES-09 (novo), RF-RES-01 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 8 (ideia 3 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Um minerador, um anúncio pesado ou um script em laço ocupa um núcleo inteiro sem o usuário saber. O notebook esquenta, a bateria some e as outras abas ficam lentas. Os navegadores mostram isso, no máximo, num gerenciador de tarefas que ninguém abre.

## 2. Objetivo e fora de escopo

**Objetivo:** cada aba tem um limite de CPU, pelo perfil de recursos: Economia 30% de um núcleo, Equilíbrio 60%, Desempenho sem limite. Uma aba que passa do limite por 30 s seguidos fica 4× mais lenta e a barra de ferramentas mostra "CPU limitada". Um clique libera o site para sempre; a lista de sites liberados fica nas configurações, em Recursos.

**Fora de escopo:**
- Limite de memória por site (a suspensão de abas já cuida da memória).
- Medir workers e iframes de outros processos separadamente: a medição é pelo processo da página principal.
- Frear abas que tocam áudio (chamada, música): elas nunca são freadas.

## 3. Histórias de usuário

- Como **quem usa notebook na bateria**, quero **que um site que abusa da CPU seja freado sozinho** para **a máquina não esquentar sem eu saber por quê**.
- Como **quem joga ou edita no navegador**, quero **liberar um site com um clique** para **ele rodar na velocidade normal sempre**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Nenhuma aba com página, ou perfil Desempenho | O tempo passa | Nada é medido: nenhum temporizador | unitário |
| CA-02 | Aba acima do limite | Três medições seguidas (30 s) | A página é freada e a barra mostra "CPU limitada" | unitário · E2E |
| CA-03 | Aba acima do limite | Uma medição fica abaixo | A contagem recomeça: um pico de carregamento não freia | unitário |
| CA-04 | Aba freada | O usuário clica "CPU limitada" | O site entra na lista de liberados e todas as páginas dele são soltas | unitário · E2E |
| CA-05 | Site liberado | O usuário clica "Limitar … de novo" nas configurações | O site sai da lista e volta a ter limite | E2E |
| CA-06 | Aba freada | Ela fecha ou vai para outro site | O freio sai | unitário |
| CA-07 | Aba tocando áudio, ou site liberado | Passa do limite | Nunca é freada | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Enquanto existe aba com página e o perfil tem limite, o Glove lê `app.getAppMetrics()` a cada 10 s. O Electron dá a fração da máquina toda; o Glove multiplica pelo número de núcleos para ter "% de um núcleo".
2. Três medições seguidas acima do limite freiam a página com `Emulation.setCPUThrottlingRate` (taxa 4) pelo depurador do próprio `webContents`.
3. O estado da aba ganha `pageStatus.cpuLimited`, e a barra de ferramentas mostra o aviso "CPU limitada". A dica explica o que houve e que o clique libera o site.
4. Liberar grava o site em `cpuUnlimitedSites` (preferências v15) e solta todas as páginas dele, em qualquer janela.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O depurador da página não conecta | A página não é freada | Nada |
| Falha ao ler as métricas | Nada; a próxima medição tenta de novo | Erro genérico, sem endereço |

**Acessibilidade:** o aviso é um botão com nome "Este site usou CPU demais e ficou mais lento. Liberar o site"; a lista nas configurações é uma `list` "Sites liberados do limite de CPU", com um botão "Limitar <site> de novo" por item.

**Textos:** `pt-BR/insights.ts` (`pageStatus`, `cpuBudget`); as dicas dos perfis em `pt-BR/settings.ts` citam o limite.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `page-status.ts`, `browser-state.ts` (`pageStatus`), `settings.ts` (`cpuUnlimitedSites`), canais `tabs:release-cpu` e `settings:remove-cpu-exception` | Aviso da aba e lista de sites liberados |
| `domain` | `resources/cpu-budget.ts`, `preferences.ts` (v15) | Limites por perfil e a regra das três medições |
| `application` | `cpu-budget-monitor.ts`, `tab-record.ts` (`pageStatusOf`), `tab-manager.ts` | Medir só quando precisa, frear, soltar e avisar |
| `infrastructure` | `electron/cpu-throttle.ts` | Frear pelo depurador do `webContents` |
| `composition` | `cpu-budget.ts`, `index.ts` | Medição por processo e os dois canais |
| `ui` | `features/toolbar/PageStatusChips.tsx`, `shared/SiteList.tsx`, `settings/PreferenceSections.tsx` | Aviso na barra e lista nas configurações |

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:release-cpu` | nenhuma | libera o site da aba ativa |
| `settings:remove-cpu-exception` | site | tira o site da lista |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só a lista de sites liberados, nas preferências, quando o usuário libera um site. Na janela privada o freio funciona igual e liberar também grava o site, porque foi um pedido explícito. |
| Expõe algo novo à página web ou à UI via IPC? | À página, nada: o freio é aplicado de fora, pelo depurador. À UI, o aviso e os dois canais acima. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Uma leitura de métricas a cada 10 s, só com página aberta e perfil com limite; nenhum temporizador no perfil Desempenho ou sem abas. A página freada gasta até 4× menos CPU. |
| Algum dado pode ir para log? Qual? | Só a falha genérica de leitura das métricas. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-03, CA-07 | Regra das três medições | `src/main/domain/resources/cpu-budget.test.ts` |
| CA-01, CA-02, CA-04, CA-06 | Monitor com dependências falsas | `src/main/application/cpu-budget-monitor.test.ts` |
| CA-02, CA-04, CA-05 | Página em laço, aviso, liberar e limitar de novo | `tests/e2e/cpu-budget.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-RES-09 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Só a aba em primeiro plano ou todas | Primeiro plano · Todas | Todas: uma aba de fundo em laço gasta a mesma bateria |
| 2 | Limite por perfil | Fixo · Pelo perfil | Pelo perfil: Economia 30%, Equilíbrio 60%, Desempenho sem limite |
| 3 | Como frear | Suspender · `setCPUThrottlingRate` | Frear: a página continua funcionando, só mais devagar |

## 11. Homologação

- [ ] Verificado em build de produção com um site pesado real
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
