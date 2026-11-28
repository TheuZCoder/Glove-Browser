# Glove Browser

Navegador **experimental** para desktop, baseado no Chromium (via Electron), com privacidade por padrão, bloqueio integrado de anúncios e rastreadores (Ghostery) e uso econômico de recursos.

> **Estado atual:** MVP 0.1 reorganizado em camadas (Fase 1). Ainda não é um navegador de produção: não use para operações sensíveis antes da auditoria, assinatura e política de atualização (Fase 4).

## Documentação

O projeto segue Spec-Driven Development. Comece por [docs/README.md](docs/README.md); o fluxo de trabalho está em [docs/WORKFLOW.md](docs/WORKFLOW.md), as decisões em [docs/DECISOES-EM-ABERTO.md](docs/DECISOES-EM-ABERTO.md) e [docs/adr/](docs/adr/), e o plano em [TODO.md](TODO.md).

## Requisitos

- Node.js **22+** e npm.
- Windows 10/11 é o alvo inicial; Linux funciona para desenvolvimento.

## Comandos

```bash
npm install          # instala dependências (baixa o Electron)
npm run dev          # app em modo desenvolvimento, com HMR na UI
npm run build        # build de produção em out/
npm start            # abre o build de produção
npm run filters:build  # gera as listas de filtros embutidas em resources/filters (precisa de rede)
npm run dist:win     # gera as listas + instalador Windows (.exe) em release/
npm run dist:linux   # o mesmo para Linux (AppImage e .deb)
npm run smoke        # abre o Glove empacotado em release/ e confere que carrega uma página
```

Qualidade (os mesmos passos rodam na CI em todo PR):

```bash
npm run lint         # ESLint (strict-type-checked) + fronteiras entre camadas
npm run typecheck    # TypeScript strict nos dois projetos (node e web)
npm test             # Vitest
npm run test:e2e     # build + Playwright no Electron real (Linux: use xvfb-run)
npm run format       # Prettier
npm run check        # tudo acima, sem alterar arquivos
npm run benchmark    # memória, CPU e partida; ver docs/benchmarks/
```

## Estrutura

```
src/
  main/                     # processo principal (único com privilégios)
    index.ts                # composition root: monta serviços e adaptadores
    domain/                 # regras puras: navegação, atalhos, User-Agent, preferências
    application/            # casos de uso e portas: TabManager, BlockerService, ...
    infrastructure/         # adaptadores: Electron (abas, janela, sessão), Ghostery, arquivos
    ipc/                    # roteador IPC: remetente, validação, Result
  preload/                  # expõe window.glove a partir do contrato
  contracts/                # canais, tipos e esquemas IPC compartilhados
  ui/                       # React: app/, features/, shared/, i18n/
config/                     # CSP da UI
```

As regras de dependência entre camadas estão em [docs/spec/02-arquitetura.md](docs/spec/02-arquitetura.md) e são verificadas pelo ESLint.

## O que já funciona

- Abas com `WebContentsView`, barra de endereço com busca (DuckDuckGo), voltar, avançar, recarregar, parar.
- Atalhos `Ctrl+L`, `Ctrl+T`, `Ctrl+W`, `Ctrl+R`, `Alt+←`, `Alt+→`.
- Bloqueio Ghostery de anúncios e rastreadores, com interruptor global persistente e estado honesto ("Indisponível" se os filtros não carregarem).
- Segurança: sandbox, isolamento de contexto, sem Node nas páginas, IPC com remetente autenticado e entrada validada, CSP estrita, só `http`/`https` navegáveis, permissões sensíveis negadas.
- Privacidade básica: User-Agent sem Electron/Glove, WebRTC sem vazar IP local, sem download de dicionários, e Referer só com a origem quando a requisição vai para outro site.

## Limitações conhecidas

- O bloqueador não garante 100%, principalmente com anúncios servidos pelo próprio site.
- Na primeira execução os filtros são baixados do CDN da Ghostery e guardados em cache (ver ADR-0005).
- Ainda não há modo privado, exceções por site, contador de bloqueios, histórico, favoritos, downloads, suspensão de abas nem diálogo de permissões. Veja o [TODO.md](TODO.md).

## Licenças

O código do Glove está sob MIT. As dependências têm licenças próprias: Ghostery Adblocker usa **MPL-2.0**; Electron/Chromium e demais bibliotecas têm seus avisos. Antes de distribuir um binário, inclua os avisos de licença de todas as dependências.
