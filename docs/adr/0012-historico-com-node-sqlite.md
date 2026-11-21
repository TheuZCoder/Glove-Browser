# ADR-0012 — Histórico e favoritos com o `node:sqlite` embutido

**Status:** Aceito (Matheus, 2026-11-21)
**Data:** 2026-11-21
**Decisão relacionada:** D-08
**Requisitos afetados:** RF-DAT-01, RF-DAT-02, RF-DAT-04

## Contexto
A Fase 3 traz dados que crescem com o uso: histórico, favoritos e sugestões na barra de endereço. Eles precisam de busca rápida por texto e de gravação que não corrompa o arquivo se o Glove fechar no meio. As preferências usam um JSON pequeno, que é reescrito inteiro a cada mudança.

## Opções consideradas
1. **A. `better-sqlite3`**: SQLite maduro e rápido.
   - Contra: é um módulo nativo. Precisa ser recompilado para cada versão do Electron e para cada plataforma, o que pesa na CI e no empacotamento (Fase 4).
2. **B. `node:sqlite`**: o SQLite que já vem no Node do Electron (Electron 45 traz o Node 24).
   - A favor: nada a instalar nem compilar; API síncrona parecida com a do `better-sqlite3`; FTS5 disponível se a busca precisar.
   - Contra: o módulo ainda não é estável no Node e a API pode mudar numa versão futura. No Node 22 da CI ele escreve um aviso (`ExperimentalWarning`); no Node 24 do Electron 45 o aviso não aparece.
3. **C. Arquivos JSON**: simples, mas reescrever e varrer o arquivo inteiro fica lento com dezenas de milhares de visitas.

## Decisão
Opção B, escolhida pelo Matheus em 2026-11-21. O primeiro uso é o histórico (FEAT-019), em `history.sqlite` no perfil do usuário.

## Consequências
- Todo o acesso fica em `infrastructure/storage`, atrás da porta `HistoryRepository`. Se a API do `node:sqlite` mudar, ou se for preciso voltar para o `better-sqlite3`, só esse arquivo muda.
- Cada atualização do Electron precisa rodar `sqlite-history-repository.test.ts` e o E2E do histórico. Os testes de unidade rodam no Node da máquina (22 na CI), que também tem o módulo.
- O aviso de módulo experimental só aparece nos testes de unidade (Node 22). Não afeta o usuário.
- O arquivo usa WAL e `secure_delete`; "apagar tudo" também faz checkpoint e `VACUUM`, para o que foi apagado sair do disco.
- Favoritos (RF-DAT-02) e sugestões (RF-DAT-04) devem usar o mesmo mecanismo, cada um com sua tabela e seu `user_version`.
