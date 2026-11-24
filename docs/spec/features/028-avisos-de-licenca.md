# FEAT-028 — Avisos de licença de terceiros no app

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/028-avisos-de-licenca` |
| **Requisitos** | Fase 4: avisos de licença (Electron/Chromium, Ghostery MPL-2.0) |
| **Pilar principal** | Transparência, com leveza |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

O Glove distribui o Electron, o Chromium, a biblioteca do Ghostery (MPL-2.0), o React e outras bibliotecas, além das listas de filtros compiladas no instalador. As licenças pedem que os avisos de copyright e o texto da licença acompanhem o app, e a MPL-2.0 pede que se diga onde está o código-fonte.

## 2. Objetivo e fora de escopo

**Objetivo:** Configurações → "Sobre o Glove" → "Avisos de licença de terceiros" mostra a versão do Glove e um texto com:
- Electron (licença MIT completa);
- Chromium (aponta para o `LICENSES.chromium.html` que o electron-builder já põe na pasta do app, com 5,6 MB);
- listas de filtros com origem e licença;
- cada pacote npm de produção (direto e indireto) com versão, licença e endereço do código-fonte, e o texto de cada licença, uma vez só quando vários pacotes têm o mesmo texto.

**Fora de escopo:**
- Mostrar o arquivo do Chromium dentro do app (5,6 MB de HTML; fica no disco).
- Tradução dos textos de licença (vão no original, como manda a licença).

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | o build | gera o app | `out/main/third-party-notices.txt` lista as dependências de produção e nenhuma de desenvolvimento | unitário |
| CA-02 | uma lista nova de filtros no Ghostery | os testes rodam | o teste falha até a origem e a licença dela serem cadastradas | unitário |
| CA-03 | o usuário nas configurações | clica em "Avisos de licença de terceiros" | vê a versão e o texto; Esc volta às configurações | E2E |
| CA-04 | a página fechada | o Glove roda | o texto não fica na memória: só é lido do disco ao abrir a página | revisão |

## 4. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| build | `config/third-party-notices.ts`, `electron.vite.config.ts` | percorre `node_modules` a partir das `dependencies` e gera o texto no build do principal |
| `contracts` | `about.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | canal `app:about` sem entrada |
| `main` | `index.ts` | lê o arquivo sob demanda |
| `ui` | `features/about/LicensesPage.tsx`, `SettingsPage.tsx`, `pt-BR.ts` | seção "Sobre o Glove" e a página |

O arquivo gerado tem cerca de 60 kB e vai dentro do `app.asar`. Como é gerado a cada build a partir do que está instalado, não fica desatualizado e não entra no Git.

## 5. Definição de pronto

- [x] Testes unitários do gerador
- [x] E2E da página
- [x] Conferido no pacote Linux: `LICENSE.electron.txt` e `LICENSES.chromium.html` na pasta do app, avisos no asar
- [x] Lint, typecheck, Prettier e build limpos
