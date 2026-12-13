# FEAT-156 — Ver e apagar o histórico de um site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/156-historico-de-um-site` |
| **Requisitos** | RF-DAT-13, RF-DAT-01, RF-PRV-07 |
| **Pilar principal** | Privacidade (usabilidade do histórico) |
| **Fase do TODO** | Fase 18 |
| **ADRs relacionados** | ADR-0012 (histórico em SQLite) |
| **Autor / data** | Claude, rotina noturna de novas funções, a pedido do Matheus · 2026-12-12 |

## 1. Problema

Na página de histórico dá para buscar por texto e remover uma página de cada vez. Quem quer ver tudo o que abriu de um site (ou apagar os rastros dele) precisa buscar pelo nome, o que também traz páginas de outros sites que citam esse nome no endereço ou no título, e depois apagar linha por linha. Apagar o histórico de um site inteiro já existe em "Limpar dados de navegação" (FEAT-023), mas fica escondido nas configurações e pede para digitar o site.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **"Mais deste site" no histórico, com "Apagar o histórico deste site"** | **Escolhido.** Uso real: procurar "aquela página do site X que abri semana passada" e querer tirar um site do histórico (presente, banco, saúde, um site que não se quer ver sugerido na barra) são coisas do dia a dia; o Firefox tem "Esquecer este site" e o Chrome "Mais deste site" pelo mesmo motivo. Ajuda de fato: um clique na própria linha mostra só aquele site (com subdomínios), e mais dois apagam tudo dele, em vez de buscar e apagar linha por linha ou ir às configurações; verificar abrindo duas páginas de um site e uma de outro, apertando o ícone de filtro numa delas e depois "Apagar o histórico de …". Viável: o histórico já sabe agrupar por site (`glove_site`, FEAT-023/096) e a limpeza por site já existe e é testada; só um campo a mais na busca, nada residente. Não trivial: junta busca precisa e limpeza por site, que hoje pedem dois caminhos longos, e torna fácil achar uma função que o Glove já tem. |
| Arrastar o arquivo baixado do painel para outra janela ou página | Descartado por ora: útil, mas o uso é menos frequente que o histórico e o teste de arrastar entre aplicativos não dá para automatizar aqui (só manual no Windows). |
| Mover a aba para uma janela nova | Descartado: grande demais para um PR (cada janela tem o seu `TabManager`), como já avaliado na FEAT-147. |

## 2. Objetivo e fora de escopo

**Objetivo:**
- Cada linha do histórico com endereço web ganha um botão "Mais de *site*" (ícone de filtro), ao lado do de remover.
- Apertar mostra só as páginas daquele site (domínio registrável: `github.com` traz `gist.github.com`), com uma faixa "Só *site*" e o botão "Mostrar tudo". A busca por texto continua valendo dentro do site.
- Com o filtro e sem texto na busca, "Apagar o histórico de *site*" com confirmação no lugar do botão, como no "Apagar todo o histórico". Apaga pelo mesmo caminho do "Limpar dados" por site (FEAT-023): páginas, "Quem te segue", diário de permissões e abas fechadas daquele site.
- Depois de apagar, a página volta à lista completa e o foco vai para a busca.

**Fora de escopo:**
- Apagar também cookies e dados do site: continua em "Limpar dados de navegação". A página do histórico só mexe no histórico.
- Filtro por site nas sugestões da barra.
- Atalho de teclado próprio.

## 3. Histórias de usuário

- Como **quem procura uma página**, quero **ver só o histórico de um site** para **achar o que abri nele sem o ruído de outros sites**.
- Como **quem cuida da privacidade**, quero **apagar o histórico de um site de uma vez** para **ele não aparecer mais no histórico nem nas sugestões da barra**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Histórico com páginas de `a.test`, `www.a.test`, `b.test` e uma de `b.test` com "a.test" no endereço | Busca com `site = a.test` | Vêm só as de `a.test` e subdomínios | integração (SQLite) |
| CA-02 | Filtro de site e texto | Busca | Vêm só as do site que também batem com o texto | integração (SQLite) |
| CA-03 | Entrada do histórico | Busca pela IPC | Cada entrada web traz o seu `site`; `about:`/`file:` não | unitário |
| CA-04 | Canal `history:search` | `site` com maiúscula, esquema ou maior que 253 | A entrada é recusada | unitário (esquemas) |
| CA-05 | Página do histórico | Aperta "Mais de a.test" | A lista mostra só `a.test`, a faixa "Só a.test" aparece e o foco vai para "Mostrar tudo" | E2E |
| CA-06 | Filtro ativo | Aperta "Apagar o histórico de a.test" e confirma | Somem as páginas de `a.test`; as de `b.test` ficam; a lista volta completa e o foco vai para a busca | E2E |
| CA-07 | Filtro ativo | Aperta "Mostrar tudo" | A lista completa volta | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Na página de histórico, a pessoa aperta o ícone de filtro ao lado de uma página de `github.com`.
2. A lista recarrega só com `github.com` (e subdomínios). Acima, a faixa: "Só github.com · [Mostrar tudo] · [Apagar o histórico de github.com]".
3. "Apagar o histórico de github.com" troca o botão por "Apagar o histórico de github.com? Não dá para desfazer. [Apagar] [Cancelar]".
4. Confirmar apaga e volta à lista completa.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Histórico não abriu | Lista vazia, como hoje | "Glove: falha ao buscar no histórico." (já existe) |
| Falha ao apagar | Aviso de erro de sempre (`onError`); a lista não muda | "Glove: falha ao apagar o histórico." (já existe) |

**Acessibilidade:** o botão de filtro tem nome "Mostrar só o histórico de *site*"; a faixa é um `role="group"` com nome; o anúncio de resultados ("N páginas encontradas") também fala com o filtro. Alvo de 30 px como o de remover.

**Textos:** `history.moreFromSite`, `history.onlySite`, `history.showAll`, `history.clearSite`, `history.confirmClearSiteQuestion`, `history.confirmClearSite`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `history.ts`, `schemas.ts` | `site` opcional na entrada e na busca; esquema do site |
| `infrastructure` | `storage/sqlite-history-repository.ts` | Condição `glove_site(url) = ?` na busca |
| `composition` | `data-handlers.ts` | Preenche `site` de cada entrada (`siteOf`) |
| `ui` | `features/history/*` | Botão, faixa, confirmação; apagar pelo `browsingData.clear` existente |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `history:search` | `{ query, before, site: site \| null }` (site: minúsculo, `[a-z0-9.:-]`, até 253) | `HistorySearchResult` (entradas com `site?`) | entrada inválida |
| `data:clear` (existente) | `{ period: 'all', site, history: true, siteData: false, cache: false, permissions: false }` | `void` | `INVALID_ADDRESS` |

### 6.3 Dados persistidos

Nenhum novo. Nada muda no esquema do banco.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só apaga do histórico local (com `secure_delete` e `wal_checkpoint`, como o "Limpar dados"). A janela privada não grava histórico; a página nela mostra o histórico normal, como antes. |
| Expõe algo novo à página web ou à UI via IPC? | Só um campo na busca, validado com o mesmo esquema de site dos outros canais. Nada para a página web. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nada residente. A busca com site calcula `glove_site` por linha só quando o filtro está ligado (mesmo custo dos "Mais visitados"); sem filtro, a consulta é a de antes. `siteOf` em até 100 entradas por página de resultados. Benchmark `resources.spec.ts` antes e depois. |
| Algum dado pode ir para log? Qual? | Não; os logs de falha já existentes não levam endereço nem site. |

**Medição** (`resources.spec.ts`, build de produção sem o Playwright conectado, Linux no contêiner, 4 núcleos):

| Cenário | develop | FEAT-156 |
|---|---:|---:|
| Partida até a barra utilizável | 299 ms | 306 ms |
| Memória com 1 aba | 300,1 MB | 301,0 MB |
| Memória com 10 abas | 432,0 MB | 431,3 MB |
| CPU ociosa com 10 abas | 0% | 0,2% |
| Memória com 10 abas, 9 suspensas | 332,4 MB | 334,4 MB |
| Memória com 30 abas | 661,3 MB | 660,7 MB |

Tudo no ruído da máquina: a mudança só roda com a página do histórico aberta.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | busca com site | `src/main/infrastructure/storage/sqlite-history-repository.test.ts` |
| CA-03 | `site` nas entradas | `src/main/composition/data-handlers.test.ts` |
| CA-04 | esquema | `src/contracts/schemas.test.ts` |
| CA-05..07 | fluxo na página | `tests/e2e/history-site.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `contracts` + `infrastructure` + composição
- [x] `ui`
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Filtrar por host exato ou por site (domínio registrável)? | host · site | Site: é o que a pessoa chama de "o site" e é a mesma regra do "Limpar dados", dos "Mais visitados" e do bloqueador. |
| 2 | Apagar só o histórico ou também cookies? | só histórico · tudo | Só histórico, na página do histórico; o resto continua no "Limpar dados", que já explica cada item. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-12 | Criação e implementação |
