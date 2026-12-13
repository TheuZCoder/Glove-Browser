# FEAT-155 — Baixar de novo o download cancelado ou que falhou

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/155-tentar-download-de-novo` |
| **Requisitos** | RF-DAT-12, RNF-A11Y-01 |
| **Pilar principal** | Recursos (usabilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de interface e acessibilidade, a pedido do Matheus · 2026-12-12 |

## 1. Problema

Um download cancelado por engano, ou que falhou de vez, fica na lista só com "Cancelado" ou "Falhou" e nenhum botão. Para tentar de novo, a pessoa precisa lembrar de que página veio o arquivo, voltar lá e achar o link outra vez. Às vezes a página já fechou, ou o link estava atrás de um menu ou de uma busca.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **"Baixar de novo" no download cancelado ou que falhou** | **Escolhido.** Uso real: baixar arquivos é rotina, e cancelar sem querer ou ver um download cair acontece com qualquer um (Chrome e Firefox têm "Tentar novamente" pelo mesmo motivo). Ajuda de fato: um clique na própria lista em vez de voltar à página e achar o link de novo; verificar cancelando um download e apertando o botão de girar (o download recomeça na mesma linha). Viável: o Electron já baixa um endereço pela sessão (`session.downloadURL`); só um canal IPC novo, sem dependência nem nada residente. Não trivial: tira um fluxo inteiro (voltar, procurar, clicar) de uma função de uso comum. |
| Página de erro com o botão "Tentar de novo" já focado | Descartado: F5 e Ctrl+R já recarregam, e sem internet a página tenta sozinha quando a conexão volta (RF-NAV-09). Mudaria pouco no uso. |
| Busca na página: começar com o texto selecionado na página | Descartado por ora: útil, mas exige ler a seleção da página por um canal novo a cada Ctrl+F, e a barra já guarda o último texto buscado. Ganho pequeno perto do custo. |

## 2. Objetivo e fora de escopo

**Objetivo:**
- Na lista de downloads, o download cancelado e o que falhou sem como continuar mostram um botão "Baixar *nome* de novo" (ícone de girar).
- Apertar baixa de novo do mesmo endereço, pela mesma sessão da janela (normal, privada ou Tor). O download novo toma o lugar da linha velha, no topo, numa atualização só.
- O download novo passa por tudo que qualquer download passa: pasta e nome livre (FEAT-067), aviso de arquivo disfarçado (FEAT-105), bloqueador e lista de sites perigosos.
- Pelo teclado, o foco vai para o primeiro botão do download novo (pausar), em vez de cair no começo da janela.

**Fora de escopo:**
- Baixar de novo o que concluiu (o arquivo já está na pasta; "Mostrar na pasta" continua lá).
- Endereços `blob:` e `data:` (de página que gerou o arquivo na hora): eles não existem mais depois, então o botão não aparece.
- Download interrompido que o Chromium consegue continuar: segue com o botão "Continuar" de antes.
- Lembrar a lista depois de fechar o Glove: ela continua só na memória (RF-DAT-03).

## 3. Histórias de usuário

- Como **quem baixa arquivos**, quero **baixar de novo, na própria lista, o que cancelei por engano ou que falhou** para **não precisar voltar à página e procurar o link outra vez**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Um download cancelado de endereço `https://` ou `http://` | A pessoa aperta "Baixar *nome* de novo" | O Glove baixa o mesmo endereço pela sessão da janela, e o download novo toma o lugar da linha velha | unitário + E2E |
| CA-02 | Um download que falhou de vez (interrompido, sem como continuar) | A lista é mostrada | O botão "Baixar *nome* de novo" aparece | unitário |
| CA-03 | O botão foi apertado pelo teclado | O download novo chega | O foco vai para "Pausar *nome*" do download novo | E2E |
| CA-04 | Um download concluído, em andamento ou de endereço `blob:`/`data:` | A lista é mostrada | Não há botão de baixar de novo, e o comando é ignorado se chegar | unitário + E2E |
| CA-05 | O botão foi apertado duas vezes antes de o download novo chegar | — | Só um download novo começa | unitário |
| CA-06 | O download baixado de novo tem nome disfarçado | Ele começa | O aviso do FEAT-105 aparece, mesmo sem aba de origem | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A pessoa cancela um download (ou ele falha de vez). A linha mostra "Cancelado" ou "Falhou" e, à direita, o botão de girar.
2. Ela aperta o botão. O principal pede ao Electron `session.downloadURL(endereço)` na sessão da janela.
3. O `will-download` chega sem aba de origem; o download segue o caminho de qualquer outro e entra na lista. Nesse momento a linha velha sai, na mesma atualização.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| O download novo falha de novo | A linha nova mostra "Falhou" e o botão de novo | nada |
| O download novo nunca começa (raro) | A linha velha continua, com o botão | nada |

**Acessibilidade:** botão com nome acessível "Baixar *nome* de novo" e `title` igual; alvo de 24 px como os outros botões da linha; o foco do teclado segue para o download novo (WCAG 2.4.3).

**Textos:** `t.downloads.retry(nome)` → "Baixar *nome* de novo".

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `downloads.ts` (`canRetry`), `channels.ts`, `schemas.ts`, `glove-api.ts` | Estado e canal `downloads:retry` |
| `application` | `download-list.ts` | `canRetry` no fim; `retry(id)` guarda a linha que sai quando o download novo chegar |
| `infrastructure` | `download-tracker.ts`, `download-warning-dialog.ts` | `retry` pela sessão; `will-download` aceita aba nula |
| `main/composition` + `preload` | `window-handlers.ts`, `preload/index.ts` | Liga o canal à lista da janela que pediu |
| `ui` | `Downloads.tsx`, `BrowserChrome.tsx`, `i18n/pt-BR/panels.ts` | Botão e foco depois de baixar de novo |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `downloads:retry` | id do download (inteiro positivo, o mesmo dos outros comandos de download) | `Result<void>` | entrada inválida; id desconhecido é ignorado |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Só quando a pessoa aperta o botão, para o mesmo endereço que ela já baixava, pela sessão da janela (privada continua privada, Tor continua pelo Tor). |
| Grava algo em disco? Como se comporta no modo privado? | Só o arquivo baixado, como qualquer download. O endereço fica só na memória do principal, como antes (a UI não o recebe). |
| Expõe algo novo à página web ou à UI via IPC? | Um canal só para a UI, com o id validado pelo mesmo esquema dos outros comandos de download; age só na lista da janela que pediu. A página não vê nada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nenhum em uso: o endereço já existia no `DownloadItem`; agora uma string por download na closure do handle (a lista tem no máximo 100). Nada residente ou periódico. Não precisa de benchmark. |
| Algum dado pode ir para log? Qual? | Nenhum. |

`session.downloadURL` não faz as checagens de origem de `webContents.downloadURL`. Aqui não há página pedindo: o endereço é o do próprio download da mesma sessão, escolhido antes pela pessoa, e o download novo passa pelo bloqueador, pela lista de sites perigosos e pelo aviso de arquivo disfarçado.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-04, CA-05 | `FEAT-155` em `DownloadList` | `src/main/application/download-list.test.ts` |
| CA-01, CA-04, CA-06 | `baixar de novo (FEAT-155)` | `src/main/infrastructure/electron/download-tracker.test.ts` |
| CA-01, CA-03, CA-04 | `FEAT-155 CA-01/CA-03`, `FEAT-155 CA-04` | `tests/e2e/downloads.spec.ts` |

Captura antes/depois do painel: `glove/baixar-de-novo/painel-antes-depois.png` (arquivos do projeto).

## 9. Tarefas

- [x] Spec com "Por que vale a pena"
- [x] `contracts` + `main` + `preload`: canal `downloads:retry`
- [x] `application`/`infrastructure`: `retry` pela sessão, `will-download` sem aba
- [x] `ui`: botão e foco do teclado
- [x] Testes dos critérios de aceite
- [x] Requisito RF-DAT-12 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Baixar pela aba de origem ou pela sessão | `webContents.downloadURL` · `session.downloadURL` | Sessão: a aba pode ter fechado ou ido para outro site, e baixar pela aba faria o Glove achar que a navegação dela virou download |
| 2 | Quando a linha velha sai | Na hora do clique · quando o download novo chegar | Quando chegar: numa atualização só, sem a lista piscar vazia (com uma linha, o painel fecharia e abriria) |
| 3 | O interrompido que dá para continuar também ganha o botão | Sim · não | Não: "Continuar" já resolve e não baixa tudo de novo |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-12 | Criação e implementação |
