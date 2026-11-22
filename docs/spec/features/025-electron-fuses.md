# FEAT-025 — Electron Fuses endurecidos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/025-electron-fuses` |
| **Requisitos** | RNF-SEG-06 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

O executável do Electron vem com recursos de desenvolvimento ligados. Com eles, qualquer programa na máquina pode rodar o Glove como Node.js (`ELECTRON_RUN_AS_NODE`), injetar código por `NODE_OPTIONS`, abrir o depurador com `--inspect` ou trocar o código do app por uma pasta solta ao lado do `app.asar`.

## 2. Objetivo e fora de escopo

**Objetivo:** o empacotamento vira os fuses do Electron para fechar essas portas, e a interface deixa de depender de privilégios extras do `file://`.

**Fora de escopo:**
- Assinatura de código (RF-UPD-02), que depende do certificado.
- Instaladores pela CI (próximo item da Fase 4).

## 3. Histórias de usuário

- Como **usuário**, quero **que outro programa no meu computador não consiga usar o Glove para rodar código**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | o app empacotado | se lê os fuses | `RunAsNode`, `EnableNodeOptionsEnvironmentVariable`, `EnableNodeCliInspectArguments` e `GrantFileProtocolExtraPrivileges` desligados; `EnableEmbeddedAsarIntegrityValidation`, `OnlyLoadAppFromAsar` e `EnableCookieEncryption` ligados | manual (`@electron/fuses read`) |
| CA-02 | o app empacotado | abre | a interface carrega de `glove://ui/` | manual e E2E |
| CA-03 | `ELECTRON_RUN_AS_NODE=1` ou `NODE_OPTIONS` | o app empacotado abre | as variáveis são ignoradas | manual |
| CA-04 | um endereço `glove://` com `..`, barra invertida, byte nulo ou outro host | é pedido | nada fora da pasta da interface é servido | unitário |

## 5. Comportamento e interface

1. `package.json` (`build.electronFuses`) lista os fuses; o electron-builder os aplica antes de assinar.
2. A interface é servida pelo esquema `glove://ui/`, registrado só na sessão da UI. As abas usam outras sessões e não alcançam esse esquema.
3. Sem mudança visível. A CSP continua com `'self'`, que agora é `glove://ui`.
4. `EnableCookieEncryption`: os cookies passam a ser cifrados com a chave do sistema, como no Chrome. É de mão única: cookies antigos são cifrados ao serem regravados.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| empacotamento | `package.json` | `asar: true`, `electronFuses` |
| `infrastructure` | `electron/ui-files.ts`, `electron/ui-protocol.ts`, `electron/main-window.ts` | resolver o arquivo pedido, servir `glove://`, carregar a UI por ele |
| `main` | `index.ts` | registrar o esquema antes de `whenReady` e servir na sessão padrão |
| testes | `tests/e2e/glove-app.ts` | achar a janela pela URL `glove://ui/` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não muda. Os cookies ficam cifrados. |
| Expõe algo novo via IPC? | Não. |
| Permissão sensível? | Não. |
| Memória/CPU | Nada perceptível. A verificação do `app.asar` vale no Windows e no macOS e é feita na leitura. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-04 | caminhos aceitos e recusados | `src/main/infrastructure/electron/ui-files.test.ts` |
| CA-02 | todos os E2E carregam a UI por `glove://` | `tests/e2e/*` |
| CA-01 a CA-03 | `electron-builder --linux dir`, `@electron/fuses read`, abrir o binário e conferir a UI | manual (feito em 2026-11-22) |

## 9. Tarefas

- [x] Fuses no empacotamento
- [x] Interface por `glove://`
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | `GrantFileProtocolExtraPrivileges` | Desligado. Com ele desligado, a UI por `file://` não carrega os módulos; por isso o esquema próprio, que é o caminho recomendado pelo Electron. |
| 2 | `EnableCookieEncryption` | Ligado, como no Chrome. |

## 11. Homologação

- [ ] Instalar no Windows e conferir que abre e navega normalmente
- [ ] `ELECTRON_RUN_AS_NODE=1 "Glove Browser.exe"` abre o navegador, não um Node

## Histórico

- 2026-11-22: criada e implementada.
