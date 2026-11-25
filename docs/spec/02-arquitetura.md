# 02 — Arquitetura proposta

**Status:** Aceito (D-02, D-13) · **Última revisão:** 2026-11-16

Esta arquitetura parte do MVP 0.1 existente (Electron + React + Ghostery) e reorganiza o código para cumprir as diretrizes de Clean Code do projeto. Ela depende das decisões D-02 (base técnica) e D-13 (estrutura em camadas) em [DECISOES-EM-ABERTO.md](../DECISOES-EM-ABERTO.md).

## 1. Modelo de processos

```
┌──────────────────────────── Processo principal (Node, privilegiado) ────────────────────────────┐
│  composition root (main.ts)                                                                       │
│  ├─ TabManager ─ SuspensionPolicy        ├─ PermissionService      ├─ PreferencesStore            │
│  ├─ NavigationService                    ├─ BlockerService (Ghostery) ├─ HistoryStore / Bookmarks │
│  ├─ SessionFactory (normal / privado)    ├─ DownloadService        └─ IPC router (validação)     │
└───────────────┬───────────────────────────────────────────────┬───────────────────────────────────┘
                │ IPC tipado e validado (contextBridge)         │ controla (sem IPC exposto)
┌───────────────▼─────────────┐                 ┌────────────────▼──────────────────────────────────┐
│ UI do navegador (renderer)  │                 │ Abas web: uma WebContentsView por aba              │
│ React, sandbox, CSP estrita │                 │ sandbox, sem Node, sem contextBridge, partição     │
│ só fala com window.glove    │                 │ por perfil (normal persistente / privado memória)  │
└─────────────────────────────┘                 └────────────────────────────────────────────────────┘
```

Princípios:

- **O processo principal é a única camada privilegiada.** A UI pede ações; o principal decide e executa.
- **Abas web não conhecem o Glove.** Nenhuma API do navegador é exposta a sites.
- **A UI é uma projeção do estado.** O principal publica um estado imutável (ou eventos incrementais); a UI apenas renderiza e envia intenções.

## 2. Camadas e direção de dependência

```
ui (React)  ──►  contracts (tipos + esquemas IPC)  ◄──  main/ipc  ──►  application  ──►  domain
                                                                          ▲
                                                     infrastructure ──────┘ (implementa portas)
```

| Camada | Conteúdo | Pode depender de |
|---|---|---|
| `domain` | Regras puras: resolução de endereço, política de suspensão, decisão de permissão, cálculo de exceção do bloqueador, modelos (`Tab`, `SitePermission`) | nada além de TypeScript |
| `application` | Casos de uso que orquestram o domínio: `OpenTab`, `Navigate`, `ToggleSiteProtection`, `SuspendIdleTabs` | `domain` e **portas** (interfaces) |
| `infrastructure` | Adaptadores de tecnologia: Electron (`WebContentsView`, `session`), Ghostery, sistema de arquivos, `safeStorage` | `application` (implementa portas), bibliotecas externas |
| `main/ipc` | Roteador IPC: autentica o remetente, valida com esquema, chama o caso de uso, mapeia erro | `application`, `contracts` |
| `contracts` | Nomes de canais, tipos e esquemas de validação compartilhados entre principal e UI | biblioteca de validação (D-14) |
| `ui` | Componentes React, hooks de apresentação, textos | `contracts` (somente tipos) e `window.glove` |

Regras verificáveis por lint de importação (`no-restricted-imports` por pasta em `eslint.config.mjs`, ver ADR-0004):

- `domain` não importa `electron`, `node:*`, React nem Ghostery.
- `ui` não importa nada de `main/`, `electron` nem `infrastructure`.
- Somente `infrastructure` importa `electron` e `@ghostery/*` (exceto o composition root).

## 3. Módulos propostos

| Módulo | Responsabilidade única | Requisitos |
|---|---|---|
| `navigation` | Transformar texto da barra em destino seguro; validar esquemas | RF-NAV-01, RNF-SEG-05 |
| `tabs` | Ciclo de vida das abas (criar, ativar, fechar, ordenar) e estado publicado | RF-NAV-02..06 |
| `suspension` | Decidir quais abas suspender a partir de tempo, perfil e exceções (função pura) e aplicar via adaptador | RF-RES-01..04 |
| `blocker` | Inicializar o motor, ligar/desligar por sessão, exceções por site, contadores | RF-ADB-* |
| `permissions` | Política de decisão (pura) + fila de pedidos pendentes + persistência das decisões | RF-PRM-* |
| `sessions` | Criar e endurecer sessões Electron (normal persistente, privada em memória): UA, WebRTC, cookies de terceiros, handlers | RF-PRV-* |
| `preferences` | Ler/gravar configurações com esquema, versão e gravação atômica | RF-DAT-05 |
| `history`, `bookmarks`, `downloads` | Dados do usuário (Fase 3) | RF-DAT-01..03 |
| `updates` | Verificação e aplicação de atualização (Fase 4) | RF-UPD-* |

## 4. Contrato IPC

- Canais nomeados como `<domínio>:<ação>` e declarados **uma única vez** em `contracts`.
- Cada canal tem esquema de entrada e de saída. O roteador:
  1. rejeita remetente que não seja a UI principal (já existe no MVP: `authorizeUI`);
  2. valida a entrada; payload inválido retorna erro tipado, nunca lança exceção crua;
  3. chama o caso de uso;
  4. retorna `Result<T, GloveError>` serializável (`{ ok: true, value } | { ok: false, error: { code, message } }`).
- Eventos do principal para a UI (`browser:state`) também têm esquema e são enviados com *debounce* para evitar re-render a cada evento de carregamento.
- O preload expõe apenas funções nomeadas (`window.glove.tabs.open(url)`), nunca `ipcRenderer` genérico.

## 5. Sessões e perfis

| Sessão | Partição | Persistência | Uso |
|---|---|---|---|
| Normal | `persist:glove-default` | Disco | Navegação comum |
| Privada | `glove-private-<uuid>` (sem `persist:`) | Memória, descartada ao fechar a janela | RF-PRV-02 |
| Tor/proxy (futuro) | `glove-tor-<uuid>` | Memória | ADR-0006 |

Toda sessão passa pelo mesmo `SessionHardening` (handlers de permissão, UA, WebRTC, bloqueador, cookies de terceiros), para que nenhuma sessão nova nasça desprotegida.

## 6. Persistência local

- Pasta de dados do Electron (`app.getPath('userData')`), um arquivo por responsabilidade.
- Preferências: JSON versionado com migração explícita e gravação atômica (escrever em arquivo temporário + `rename`).
- Histórico e favoritos: SQLite com o `node:sqlite` embutido (D-08, ADR-0012).
- Nada de URLs navegadas em logs.

## 7. Estrutura de pastas proposta

```
glove-browser/
  docs/                      # specs, ADRs, decisões (este diretório)
  src/
    main/
      index.ts               # composition root: cria serviços e injeta adaptadores
      composition/           # partes do composition root: sessões, grupos de handlers IPC, opções de teste
      ipc/                   # roteador, autenticação de remetente, mapeamento de erros
      application/           # casos de uso, portas (interfaces)
      domain/                # regras puras + testes unitários ao lado (*.test.ts)
      infrastructure/
        electron/            # adaptadores de WebContentsView, session, window
        blocker/             # adaptador Ghostery
        storage/             # arquivos, safeStorage
    preload/
      index.ts               # expõe window.glove a partir de contracts
    contracts/               # canais, tipos e esquemas IPC
    ui/                      # React
      app/                   # layout e providers
      features/              # tabs, address-bar, protection-panel, new-tab, settings
      shared/                # componentes e hooks genéricos
      i18n/
  tests/
    integration/             # serviços com Electron real
    e2e/                     # fluxos essenciais (Playwright + Electron)
    privacy/                 # captura de tráfego: o navegador não fala sozinho
```

## 8. Ferramentas de build e qualidade (propostas)

| Necessidade | Proposta | Decisão |
|---|---|---|
| Build principal + preload + renderer | `electron-vite` (substitui `tsc` + `concurrently` + `wait-on`) | D-16 |
| Testes unitários e de integração | Vitest | D-17 |
| E2E | Playwright com `_electron` | D-17 |
| Lint/format | ESLint (flat config, `typescript-eslint` strict-type-checked) + Prettier | Já exigido pelas instruções |
| Fronteiras de camada | `no-restricted-imports` por pasta (sem dependência nova) | D-13 |
| Empacotamento | `electron-builder` (já no MVP) | D-03 |
| CI | GitHub Actions: lint, typecheck, test, build por plataforma | Fase 1 |

## 9. Riscos técnicos conhecidos

| Risco | Impacto | Mitigação |
|---|---|---|
| Electron atrasa alguns dias em relação ao Chrome em correções de segurança | Janela de exposição a CVEs | RNF-SEG-07, Renovate/Dependabot, release rápida |
| Electron não expõe todas as proteções do Chromium (ex.: controle nativo de cookies de terceiros, Safe Browsing) | Recursos de privacidade precisam ser reimplementados | D-09 e ADR-0005 |
| Anúncios servidos pelo próprio domínio (YouTube) | Bloqueio parcial | Comunicar como melhor esforço (RF-ADB-08) |
| Suspender aba perde estado de formulários | Perda de dados do usuário | Exceções em RF-RES-02 |
| `WebContentsView` sem `<webview>` complica sobreposição de menus/popovers da UI sobre a página | UX | Popovers em `WebContentsView` próprias ou redimensionar a área da página |
