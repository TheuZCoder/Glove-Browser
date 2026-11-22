# FEAT-026 — Instaladores Windows e Linux pela CI

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/026-instaladores` |
| **Requisitos** | RF-UPD-01 |
| **Pilar principal** | Distribuição |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | nenhum; D-03 = A |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Hoje só existe `npm run dist:win`, rodado à mão. Não há instalador para Linux nem um caminho repetível para gerar uma versão.

## 2. Objetivo e fora de escopo

**Objetivo:** com a D-03 (Windows agora, Linux nesta fase), uma tag `vX.Y.Z` faz a CI gerar o instalador NSIS do Windows, o AppImage e o `.deb` do Linux, e sobe tudo num release em rascunho no GitHub.

**Fora de escopo:**
- Assinatura de código (RF-UPD-02): espera o certificado; o workflow já tem o lugar das variáveis.
- macOS (D-03).
- Atualização automática (FEAT-027, D-10). Os arquivos `latest.yml` e `latest-linux.yml` que ela vai ler já saem aqui.
- Ícone próprio do app.

## 3. Histórias de usuário

- Como **mantenedor**, quero **gerar uma versão com uma tag**, sem montar instaladores na minha máquina.
- Como **usuário de Linux**, quero **um AppImage ou um `.deb`**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma tag `v0.2.0` enviada | a CI roda | o release em rascunho recebe `Glove-Browser-Setup-0.2.0.exe`, `glove-browser-0.2.0-x86_64.AppImage`, `glove-browser-0.2.0-amd64.deb` e os `latest*.yml` | CI |
| CA-02 | o workflow rodado à mão | termina | os arquivos ficam só como artefatos do job, sem release | CI |
| CA-03 | a verificação (`npm run check`) falha | a CI roda | nenhum instalador é gerado | CI |
| CA-04 | `npm run dist:linux` | rodado numa máquina Linux | gera o AppImage e o `.deb` sem publicar | manual (feito em 2026-11-22) |

## 5. Comportamento e interface

1. `.github/workflows/release.yml`: dois jobs (Windows e Ubuntu), cada um roda `npm run check`, compila as listas de filtros e o app, e chama o electron-builder.
2. Com tag: `--publish always` e `releaseType: draft`. Publicar o release é sempre à mão.
3. `package.json`: alvos `AppImage` e `deb`, categoria `Network;WebBrowser`, nomes de arquivo sem espaço, `publish` para `TheuZCoder/Glove-Browser`, e o script `dist:linux`.
4. O `.deb` exige um mantenedor com e-mail: usa o endereço noreply do GitHub do dono do repositório, que é público.

## 6. Design técnico

| Parte | Arquivos | Responsabilidade |
|---|---|---|
| CI | `.github/workflows/release.yml` | gerar e subir os instaladores |
| empacotamento | `package.json` | alvos, nomes, publicação |
| docs | `docs/DECISOES-EM-ABERTO.md`, `TODO.md` | D-03 aceita |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não no app. |
| Grava em disco? | Não muda. |
| Segurança da CI | `contents: write` só neste workflow; o token é o `GITHUB_TOKEN` do próprio run. O release nasce em rascunho. |
| Memória/CPU | Não muda o app. Tamanho: AppImage ~135 MB e `.deb` ~107 MB, quase tudo Electron/Chromium. |

## 8. Plano de testes

| Critério | Teste |
|---|---|
| CA-04 | `electron-builder --linux AppImage deb --publish never` aqui: gerou os dois arquivos e o `latest-linux.yml`; o AppImage abriu; `dpkg-deb -I` mostra dependências e mantenedor |
| CA-01 a CA-03 | primeira tag depois do merge (os runners do Actions estão parados por limite de uso da conta) |

## 9. Tarefas

- [x] Alvos Linux e nomes de arquivo
- [x] Workflow de release
- [x] D-03 registrada

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Publicar direto ou rascunho | Rascunho; publicar é uma ação consciente |
| 2 | E-mail do mantenedor do `.deb` | Noreply do GitHub do dono; trocar se houver um endereço do projeto |

## 11. Homologação

- [ ] Instalar o `.exe` no Windows (vai aparecer o aviso do SmartScreen até haver assinatura)
- [ ] Instalar o `.deb` num Ubuntu e abrir pelo menu
- [ ] Abrir o AppImage num Linux sem instalar nada

## Histórico

- 2026-11-22: criada e implementada.
