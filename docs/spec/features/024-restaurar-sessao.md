# FEAT-024 — Restaurar sessão (opcional)

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/024-restaurar-sessao` |
| **Requisitos** | RF-NAV-05 |
| **Pilar principal** | Usabilidade, com leveza e privacidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Ao fechar o Glove, as abas abertas se perdem. Quem trabalha com várias abas precisa abrir tudo de novo a cada vez.

## 2. Objetivo e fora de escopo

**Objetivo:** uma opção nas configurações, desligada por padrão, reabre ao iniciar as abas das janelas normais da última vez. Só a aba da frente carrega; as outras esperam ser abertas, para a partida não gastar memória.

**Fora de escopo:**
- Voltar e avançar das abas restauradas (só a página atual volta).
- Restaurar depois de travar o Glove (a sessão é gravada a cada mudança de abas, então o que perder é pouco, mas não há tela de "restaurar?").
- Tamanho e posição das janelas.
- Janelas privadas, nunca.

## 3. Histórias de usuário

- Como **usuário**, quero **reabrir o Glove com as abas de ontem**.
- Como **usuário preocupado com privacidade**, quero **que nada disso fique no disco se eu não pedir**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | a opção desligada (padrão) | o Glove fecha e abre | abre só a nova guia e não há arquivo de sessão | unitário e E2E |
| CA-02 | a opção ligada e abas abertas | o Glove fecha e abre | as abas voltam na mesma ordem, com a mesma aba na frente | unitário e E2E |
| CA-03 | abas restauradas | o Glove abre | só a aba da frente carrega; as outras carregam ao serem abertas | unitário e E2E |
| CA-04 | uma janela privada aberta | o Glove fecha e abre | nada dela volta | E2E |
| CA-05 | a opção ligada | o usuário desliga | o arquivo de sessão é apagado na hora | unitário e E2E |
| CA-06 | um arquivo de sessão estragado ou adulterado | o Glove abre | abre a nova guia; só endereços http(s) válidos voltam, até 10 janelas e 30 abas cada | unitário |

## 5. Comportamento e interface

1. A cada mudança de abas numa janela normal, a gravação é agendada para 2 segundos depois; só grava se a lista de endereços mudou.
2. Ao fechar a última janela normal, ou ao sair com Ctrl+Q/Cmd+Q, as abas são gravadas antes de fechar, e o fechamento das abas não apaga a sessão.
3. Nova guia e páginas internas não entram.
4. Preferências versão 10: `restoreSession`, padrão `false`.

**Interface:** seção "Ao abrir o Glove" nas configurações, com o interruptor "Reabrir as abas da última vez".

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `session/saved-session.ts`, `preferences.ts` | formato e validação da sessão; preferência v10 |
| `application` | `session-saver.ts`, `tab-manager.ts`, `settings-commands.ts`, `ports.ts` | gravação agendada; `sessionWindow` e `restore`; `setRestoreSession` |
| `infrastructure` | `storage/json-session-repository.ts`, `electron/tab-surface.ts` | `session.json` com gravação atômica; `historyOf` |
| `contracts` | `settings.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `restoreSession`, canal `settings:set-restore-session` |
| `main` | `index.ts` | ligar a gravação às janelas normais, restaurar em `start` |
| `ui` | `settings/SettingsPage.tsx` | interruptor |

**Abas de trás:** entram como abas suspensas (FEAT-007), com um histórico de uma página só. Abrir uma delas usa o mesmo caminho de acordar uma aba suspensa.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. Só a aba da frente carrega ao iniciar. |
| Grava em disco? Modo privado? | Só com a opção ligada: endereço e título das abas normais em `session.json`. Desligar apaga o arquivo. Nada das janelas privadas. |
| Expõe algo novo via IPC? | `settings:set-restore-session`, um booleano. |
| Permissão sensível? | Não. |
| Memória/CPU | Abas de trás não criam página até serem abertas. A gravação junta mudanças por 2 s e compara um texto pequeno. |
| Log | Só falhas, sem endereços. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-06 | formato e limites | `src/main/domain/session/saved-session.test.ts` |
| CA-01 | migração | `src/main/domain/preferences.test.ts` |
| CA-01, CA-02, CA-05 | gravação | `src/main/application/session-saver.test.ts` |
| CA-02, CA-03 | restaurar | `src/main/application/tab-manager.test.ts` |
| CA-05 | opção | `src/main/application/settings-commands.test.ts` |
| CA-06 | arquivo | `src/main/infrastructure/storage/json-session-repository.test.ts` |
| CA-01 a CA-05 | E2E fechando e abrindo o mesmo perfil | `tests/e2e/restore-session.spec.ts` |

## 9. Tarefas

- [x] Formato da sessão e preferência
- [x] Gravação agendada e ao fechar
- [x] Restaurar com abas de trás suspensas
- [x] Interruptor nas configurações
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Guardar voltar/avançar de cada aba | Não: o histórico do Chromium traz o estado das páginas e pesa no disco. Só a página atual. |
| 2 | Padrão | Desligado, como pede o RF-NAV-05 |
| 3 | Várias janelas normais | Voltam todas; fechar uma janela enquanto outra fica aberta tira ela da sessão, como no Chrome |

## 11. Homologação

- [ ] Ligar, abrir 5 abas, fechar pelo X da janela e abrir: as 5 voltam e só a da frente carrega
- [ ] Mesma coisa com Ctrl+Q
- [ ] Desligar e conferir que `session.json` some da pasta do perfil

## Histórico

- 2026-11-22: criada e implementada.
