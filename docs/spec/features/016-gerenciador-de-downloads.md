# FEAT-016 — Gerenciador de downloads

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/016-gerenciador-de-downloads` |
| **Requisitos** | RF-DAT-03 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | nenhum (não depende da D-08: a lista é da sessão) |
| **Autor / data** | Glove · 2026-11-21 |

## 1. Problema

O Glove deixa o Electron cuidar dos downloads: aparece o "salvar como" do sistema e mais nada. Não há progresso, nem como pausar, cancelar ou achar o arquivo depois. Pior: a aba que abriu o link mostra "Não foi possível abrir esta página" (`ERR_FAILED`), porque a navegação virou download.

## 2. Objetivo e fora de escopo

**Objetivo:** uma lista de downloads na barra, com progresso, pausar, continuar, cancelar e "mostrar na pasta", e a opção de perguntar onde salvar ou salvar direto na pasta Downloads.

**Fora de escopo:**
- Histórico de downloads entre sessões: a lista é da sessão e some ao fechar o Glove. Fica para depois do histórico (D-08).
- Abrir o arquivo pelo Glove. Só "mostrar na pasta", para um clique nunca executar um programa baixado.
- Escolher outra pasta padrão nas configurações.
- Verificação de malware.

## 3. Histórias de usuário

- Como **usuário**, quero **ver o progresso de um download e pausar ou cancelar**.
- Como **usuário**, quero **achar o arquivo que acabei de baixar**.
- Como **usuário**, quero **decidir se o Glove pergunta onde salvar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | "perguntar onde salvar" desligado | um link baixa um arquivo | ele vai para a pasta Downloads, a lista abre sozinha com o arquivo e a aba não mostra erro | unitário e E2E |
| CA-02 | um arquivo com o mesmo nome já na pasta | baixa de novo | o novo ganha número: `relatorio (1).pdf` | unitário e E2E |
| CA-03 | um download em andamento | pausar, continuar, cancelar | o estado muda; cancelado não deixa arquivo | unitário e E2E |
| CA-04 | um download concluído | "mostrar na pasta" | o gerenciador de arquivos abre com o arquivo selecionado; o arquivo não é aberto | unitário e E2E |
| CA-05 | downloads terminados | "Limpar lista" | a lista esvazia; os arquivos ficam no disco | unitário e E2E |
| CA-06 | uma janela privada | baixa um arquivo | só ela vê o download; ao fechar, o que ainda baixava é cancelado | unitário e E2E |
| CA-07 | "perguntar onde salvar" ligado (padrão) | um link baixa um arquivo | aparece o "salvar como" já na pasta Downloads; cancelar não deixa nada na lista | manual |
| CA-08 | uma página aberta | um link dela baixa um arquivo | a aba continua na página, com o título dela | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. `will-download` na sessão da janela. Sem perguntar, o Glove escolhe um nome livre na pasta Downloads e chama `setSavePath`. Perguntando, o Electron mostra o "salvar como" com a pasta Downloads sugerida.
2. O download entra na lista da sessão. `updated` e `done` atualizam bytes e estado.
3. A aba cuja navegação virou download volta para onde estava: a página anterior ou a nova guia. A falha que vem dessa navegação não vira página de erro.
4. O botão de downloads aparece na barra no primeiro download, com o número dos que estão em andamento. A lista abre sozinha quando um download novo começa; a lista fica ao lado da página, que encolhe e continua rodando (FEAT-066; antes a página saía da frente, BUG-001).

**Estados:** em andamento (barra de progresso), pausado, concluído, cancelado e falhou (riscado). Um download interrompido que o Chromium consegue continuar mostra "Continuar".

**Acessibilidade:** cada item é um `listitem` com o nome do arquivo; os botões têm nome com o arquivo ("Pausar relatorio.pdf"); a barra é `progressbar` com valor quando o tamanho é conhecido; Esc fecha a lista.

**Textos:** `t.downloads.*` e `t.settings.downloads.*`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `downloads.ts`, `browser-state.ts`, `settings.ts`, canais | `DownloadState`, `BrowserState.downloads`, `askDownloadLocation` |
| `domain` | `downloads/unique-file-name.ts`, `preferences.ts` (versão 8) | nome livre; preferência nova |
| `application` | `download-list.ts`, `tab-manager.ts`, `settings-commands.ts` | lista por sessão; `downloadStarted`; salvar a opção |
| `infrastructure` | `electron/download-tracker.ts` | `will-download`, `updated`, `done`, `showItemInFolder` |
| `main` | `index.ts` | uma lista por sessão (normal compartilhada, uma por janela privada) |
| `ui` | `downloads/Downloads.tsx`, `SettingsPage.tsx` | botão, lista e opção |

| Canal | Entrada | Saída |
|---|---|---|
| `downloads:pause` / `resume` / `cancel` / `show-in-folder` | id inteiro ≥ 1 | `Result<void>` |
| `downloads:clear` | nada | `Result<void>` |
| `settings:set-ask-download-location` | boolean | `Result<void>` |

O roteador passa a ter 32 canais. Cada comando só vale para a lista da janela que chamou e para o estado certo (pausar só o que baixa, mostrar na pasta só o que terminou).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | O arquivo baixado, onde o usuário escolheu ou na pasta Downloads, também na janela privada (como nos outros navegadores). A lista fica só na memória. A preferência vai para `preferences.json`. |
| Expõe algo novo via IPC? | Seis canais com esquema estrito. A UI recebe só o nome do arquivo, nunca o caminho. |
| Permissão sensível? | Não. O Glove nunca abre o arquivo baixado. |
| Memória/CPU | Até 100 itens na lista; os terminados mais antigos saem primeiro. |
| Log | Nada. Nome e endereço do arquivo não vão para o log. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02 | nome livre | `src/main/domain/downloads/unique-file-name.test.ts` |
| CA-01, CA-03 a CA-06 | lista | `src/main/application/download-list.test.ts` |
| CA-01, CA-08 | aba que virou download | `src/main/application/tab-manager.test.ts` |
| preferência v8 | preferências | `src/main/domain/preferences.test.ts` |
| CA-01 a CA-06 | E2E com servidor próprio (arquivo inteiro e arquivo lento) | `tests/e2e/downloads.spec.ts` |

**Não testado automaticamente:** CA-07 (o "salvar como" é uma janela do sistema).

## 9. Tarefas

- [x] Lista e nome livre
- [x] Adaptador do Electron e lista por sessão
- [x] Aba volta para onde estava
- [x] Botão, lista e opção nas configurações
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Abrir o arquivo pelo Glove | Não; só mostrar na pasta (seção 2) |
| 2 | Guardar a lista entre sessões | Depois do histórico (D-08) |
| 3 | Abrir a lista sozinha a cada download | Sim, para o usuário ver para onde o arquivo foi; Esc fecha |

## 11. Homologação

- [ ] Windows: "perguntar onde salvar" abre o diálogo na pasta Downloads; cancelar não deixa item
- [ ] Windows: "mostrar na pasta" abre o Explorer com o arquivo selecionado
- [ ] Download grande de um site real: pausar e continuar
- [ ] Fechar a janela privada no meio de um download cancela e apaga o arquivo parcial

## Histórico

- 2026-11-21: criada e implementada.
