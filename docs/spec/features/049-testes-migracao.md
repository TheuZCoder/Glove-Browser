# FEAT-049 — Testes de migração dos dados de versões antigas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/049-testes-migracao` |
| **Requisitos** | RNF-QUA (dados do usuário preservados), FEAT-019, FEAT-020, FEAT-024 |
| **Pilar principal** | Confiabilidade |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | ADR-0012 (SQLite) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

As preferências já estão na versão 14, e cada versão nova precisa ler os arquivos de todas as anteriores. Os testes existentes partiam do arquivo atual com campos apagados, e não do arquivo que cada versão realmente gravava. O histórico e os favoritos (SQLite) não tinham teste nenhum com um banco criado por uma versão anterior.

## 2. Objetivo e fora de escopo

**Objetivo:** arquivos de teste congelados, um por versão, montados a partir do histórico do git. Um teste confere que cada um abre no Glove atual sem perder o que o usuário escolheu.

**Fora de escopo:**
- Voltar a uma versão mais antiga do Glove (downgrade) com as preferências. Hoje, um arquivo de versão mais nova é recusado: o Glove avisa no log e usa o padrão, e a próxima gravação substitui o arquivo. Como a atualização automática só vai para a frente, isso fica registrado aqui e não muda agora.

## 3. Histórias de usuário

- Como **usuário que atualiza o Glove**, quero **que minhas configurações, abas, histórico e favoritos continuem lá**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O arquivo de preferências de cada versão, do MVP (sem `version`) à 14, com escolhas diferentes do padrão | O Glove atual abre | Toda escolha feita naquela versão continua; os campos que vieram depois recebem o padrão; nenhum aviso no log | unitário |
| CA-02 | O mesmo | Gravar e abrir de novo | Nada muda: a migração roda uma vez só | unitário |
| CA-03 | Arquivos de dois builds de desenvolvimento: a versão 9 do FEAT-024 (com "reabrir abas" e sem zoom) e a versão 13 com o DNS `automatic` | O Glove atual abre | O resto das escolhas continua; só o campo que não existe mais volta ao padrão | unitário |
| CA-04 | A sessão salva da versão 1 | Abrir | As mesmas janelas e abas, com a mesma aba na frente | unitário |
| CA-05 | Histórico e favoritos do esquema 1, criados com o SQL original | Abrir | Pesquisa, sugestões, apagar por site, a estrela e o apagar em cascata funcionam; a retenção de 90 dias vale | unitário |
| CA-06 | Um banco de uma versão futura do esquema (coluna a mais, `user_version = 2`) | O Glove atual abre | Funciona e não baixa o `user_version` para 1 | unitário |

## 5. Comportamento e interface

Nada muda para o usuário. Mudança de código: o histórico e os favoritos não baixam mais o `user_version` de um banco criado por um Glove mais novo (`storage/schema-version.ts`). Assim, quem voltar a uma versão antiga e depois atualizar de novo não tem a migração aplicada duas vezes.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `tests/fixtures/migrations` | `preferences/v00-mvp.json` … `v14.json`, dois builds de desenvolvimento, `session-v1.json`, `history-v1.sql`, `bookmarks-v1.sql` (novos) | O disco de quem usou cada versão. **Não mudam** |
| `infrastructure` | `storage/migrations.test.ts`, `storage/schema-version.ts` (novos); `sqlite-history-repository.ts`, `sqlite-bookmark-repository.ts` | Os testes; não baixar a versão do esquema |

**Regra para versões novas:** ao mudar o formato das preferências, da sessão ou de um banco, acrescente o arquivo da versão nova em `tests/fixtures/migrations` e a linha dele no teste. Os arquivos antigos nunca são editados.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? | Não muda o que o Glove grava. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Impacto esperado de memória/CPU | Uma leitura do `user_version` ao abrir cada banco. |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01 a CA-06 | `src/main/infrastructure/storage/migrations.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] Arquivos congelados e testes
- [x] `user_version` não baixa
- [x] TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | De onde vêm os arquivos | Gerados pelo código atual · Escritos a partir do git | Do git: gerar pelo código atual testaria o código contra ele mesmo |
| 2 | Preferências de uma versão mais nova | Recusar (atual) · Guardar uma cópia · Ler os campos conhecidos | Fica como está por enquanto (ver fora de escopo) |

## 11. Homologação

- [ ] Atualizado de um build antigo para o atual numa máquina de verdade
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação |
