# TODO — Plano de desenvolvimento do Glove Browser

**Última revisão:** 2026-11-16 (Fase 1 em revisão) · Metodologia: Spec-Driven Development (ver [docs/README.md](docs/README.md))

Cada tarefa referencia requisitos (`RF-*`/`RNF-*` em [docs/spec/01-requisitos.md](docs/spec/01-requisitos.md)), decisões (`D-*` em [docs/DECISOES-EM-ABERTO.md](docs/DECISOES-EM-ABERTO.md)) ou ADRs. Uma tarefa só é marcada como concluída quando cumpre a Definição de Pronto (RNF-QUA). Toda feature nova começa por uma spec a partir de [docs/spec/features/_TEMPLATE.md](docs/spec/features/_TEMPLATE.md) e segue o [workflow](docs/WORKFLOW.md).

Legenda: `[ ]` a fazer · `[~]` em andamento · `[x]` concluído · **P0** crítico · **P1** importante · **P2** desejável

---

## Fase 0 — Decidir e preparar (agora)

Objetivo: fechar as decisões que bloqueiam a fundação e limpar resíduos.

- [x] **P0** Escrever visão, requisitos, arquitetura, diagnóstico do MVP, modelo de ameaças e ADRs propostos (este PR)
- [x] **P0** Revisar e responder as decisões 🔴 em `DECISOES-EM-ABERTO.md` (D-01, D-02, D-13, D-14, D-16, D-17; D-18 já tem o fluxo de branches decidido)
- [x] **P0** Atualizar os ADRs decididos de `Proposto` para `Aceito`
- [x] **P0** Criar a branch `develop` (D-18, ADR-0010)
- [x] **P0** Proteger `main` contra push direto via ruleset no GitHub (feito pelo mantenedor em 2026-11-16)
- [x] **P0** Definir workflow e templates de spec de feature e de bugfix (`docs/WORKFLOW.md`)
- [x] **P1** Limpar o README: remover as linhas `# Glove-Browser` duplicadas e a menção ao nome antigo "Aegis"; apontar para `docs/` (diagnóstico #11)
- [x] **P1** Rodar o app localmente e registrar o que funciona (feito na Fase 1 com Electron real sob Xvfb; ver PR da Fase 1)

## Fase 1 — Fundação (qualidade, estrutura e privacidade básica)

Objetivo: o MVP atual reorganizado em camadas, com CI e as proteções de privacidade baratas ligadas. Nenhuma funcionalidade nova de usuário.

### Ferramentas e CI
- [x] **P0** Migrar build para `electron-vite` e remover `concurrently`, `wait-on`, `cross-env` (D-16, ADR-0009)
- [x] **P0** Configurar ESLint (flat config, `typescript-eslint` strict-type-checked) + Prettier; scripts `lint`, `format`, `typecheck`
- [x] **P0** Migrar testes para Vitest em TypeScript; portar `tests/navigation.test.cjs` (D-17)
- [x] **P0** GitHub Actions: `lint` + `typecheck` + `test` + `build` em todo PR (Windows e Linux)
- [x] **P1** Renovate ou Dependabot para Electron e dependências (D-04, RNF-SEG-07)
- [x] **P1** Regra de fronteiras entre camadas no lint (`eslint-plugin-boundaries` ou `dependency-cruiser`) (ADR-0004)
- [x] **P2** Ativar `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes` no `tsconfig`

### Refatoração em camadas (ADR-0004, diagnóstico #1–#10)
- [x] **P0** Criar a estrutura `src/{main,preload,contracts,ui}` de `02-arquitetura.md` §7
- [x] **P0** `contracts`: canais IPC, tipos e esquemas (D-14, ADR-0008)
- [x] **P0** Roteador IPC único com autenticação de remetente, validação e `Result<T, GloveError>` (RNF-SEG-03)
- [x] **P0** Extrair `TabManager` do `main.ts` (sem estado global de módulo)
- [x] **P0** Extrair `BlockerService` atrás da porta `ContentBlocker` (ADR-0003)
- [x] **P0** Extrair `PreferencesStore` com esquema versionado e gravação atômica assíncrona (diagnóstico #8, #9)
- [x] **P1** Extrair atalhos de teclado para um mapa declarativo testável
- [x] **P1** Dividir `App.tsx` em `ui/features/{tabs,address-bar,protection-panel,new-tab,toast}`
- [x] **P1** Eliminar a constante `CHROME_HEIGHT` duplicada entre TS e CSS (diagnóstico #7)
- [x] **P1** Externalizar textos da UI para `ui/i18n/pt-BR` (RNF-I18N-01)
- [x] **P1** Debounce do envio de estado para a UI (diagnóstico #27, RNF-PERF-02)
- [x] **P2** Remover `cross-fetch` e usar `fetch` nativo (diagnóstico #12)

### Privacidade e segurança básicas
- [x] **P0** `SessionHardening` aplicado a toda sessão: UA neutro (RF-PRV-05), WebRTC `disable_non_proxied_udp` (RF-PRV-04), handlers de permissão
- [x] **P0** Desligar download de dicionários e pré-busca especulativa (RF-PRV-08, ADR-0005) · dicionários desligados em todas as sessões. O Electron não tem o preditor de rede do Chrome (pré-conexão ao passar o mouse, pré-busca da barra) nem o proxy de pré-busca do Google. Medido em 2026-11-24: `<link rel=preconnect>` não abre conexão; `<link rel=prefetch>` vira uma requisição comum, que passa pelo bloqueador. `dns-prefetch` não deu para observar no teste (o resolvedor é falso); entra no teste de privacidade
- [x] **P0** CSP de produção sem `unsafe-inline` em `script-src` (RNF-SEG-04)
- [x] **P1** Teste de privacidade automatizado: iniciar o app sob proxy de captura e falhar se houver requisição fora do ADR-0005 (RF-PRV-01) · [FEAT-039](docs/spec/features/039-teste-de-privacidade.md), `tests/e2e/privacy.spec.ts`. Achou e corrigiu dois vazamentos: o dicionário do corretor baixado do Google em toda sessão nova e a pré-busca de DNS pedida pela página
- [x] **P1** Teste que inspeciona `webPreferences` de toda `WebContentsView` (RNF-SEG-01)
- [x] **P1** Fechar a última janela encerra o app (`window-all-closed` → `app.quit()`, RF-RES-06); medir processos residentes entra no benchmark

### Medição
- [x] **P1** Script de benchmark local: memória com 1, 10 e 30 abas; tempo de inicialização. Salvar a linha de base em `docs/benchmarks/` (RNF-PERF-01) · [FEAT-037](docs/spec/features/037-benchmark-de-recursos.md), `npm run benchmark`; falta rodar na CI
- [ ] **P2** Medir o custo de GPU dos efeitos `blur` da nova guia (diagnóstico #28)

## Fase 2 — Proteção completa

Objetivo: cumprir os pilares de privacidade, bloqueador e recursos para uso diário.

### Bloqueador
- [x] **P0** Contador de bloqueios por aba e por sessão, separado em anúncios/rastreadores (RF-ADB-03) · spec: [FEAT-001](docs/spec/features/001-contador-de-bloqueios.md)
- [x] **P0** Exceções por site com persistência (RF-ADB-04) · spec: [FEAT-002](docs/spec/features/002-excecoes-por-site.md). A lista nas configurações entra com o FEAT-008.
- [x] **P0** Lista de filtros embutida no build + atualização periódica desativável (D-05, RF-ADB-05) · spec: [FEAT-003](docs/spec/features/003-listas-de-filtros.md)
- [~] **P0** Anúncios em vídeo do YouTube passavam: scriptlets do uBlock aplicados tarde demais (RF-ADB-02) · [BUG-004](docs/spec/bugs/BUG-004-anuncios-youtube.md)

### Privacidade
- [x] **P0** Janela privada com partição em memória descartada ao fechar (RF-PRV-02) · spec: [FEAT-004](docs/spec/features/004-janela-privada.md)
- [x] **P0** Spike: técnicas de bloqueio de cookies de terceiros na versão atual do Electron · resultado no [ADR-0011](docs/adr/0011-cookies-de-terceiros.md)
- [x] **P0** Implementar bloqueio de cookies de terceiros conforme o spike (RF-PRV-03) · spec: [FEAT-005](docs/spec/features/005-cookies-de-terceiros.md). Interruptor nas configurações (FEAT-008); falta exceção por site
- [x] **P1** HTTPS por padrão com aviso para HTTP (RF-PRV-06) · spec: [FEAT-011](docs/spec/features/011-https-por-padrao.md)

### Permissões
- [x] **P0** Diálogo de permissão do Glove com "uma vez / sempre / bloquear" (RF-PRM-01, RF-PRM-02) · spec: [FEAT-006](docs/spec/features/006-dialogo-de-permissoes.md). USB/HID/Serial continuam negados
- [x] **P1** Indicador de câmera/microfone em uso (RF-PRM-04)
- [x] **P1** Confirmação para protocolos externos (`mailto:` etc.) (RNF-SEG-05) · spec: [FEAT-012](docs/spec/features/012-protocolos-externos.md)

### Recursos
- [x] **P0** Função pura `selectTabsToSuspend` com testes cobrindo todas as exceções (RF-RES-01, RF-RES-02, ADR-0007) · spec: [FEAT-007](docs/spec/features/007-suspensao-de-abas.md)
- [x] **P0** Adaptador de descarte/restauração de aba e indicador visual de aba suspensa · FEAT-007
- [x] **P1** Perfis Economia / Equilíbrio / Desempenho (RF-RES-03, D-21) · regras no FEAT-007, escolha na interface no FEAT-008

### Navegação e UI
- [x] **P0** Página interna de configurações (RF-DAT-05) · spec: [FEAT-008](docs/spec/features/008-configuracoes-e-buscador.md)
- [x] **P0** Escolha de buscador (RF-NAV-10, D-07) · FEAT-008
- [x] **P1** Buscar na página (RF-NAV-07) · spec: [FEAT-010](docs/spec/features/010-buscar-na-pagina.md)
- [x] **P1** Bloqueio de pop-ups sem gesto e suporte a fluxos OAuth (RF-NAV-04) · spec: [FEAT-009](docs/spec/features/009-bloqueio-de-pop-ups.md)
- [x] **P1** Páginas de erro próprias (RF-NAV-09)
- [x] **P2** Reordenar abas arrastando, Ctrl+Tab (RF-NAV-02) · spec: [FEAT-015](docs/spec/features/015-reordenar-abas.md)

### Testes
- [~] **P0** E2E: abrir aba, navegar, bloquear anúncio numa página de teste servida localmente, modo privado não persiste cookies · base de E2E (Playwright + Electron, servidor local, perfil temporário) entrou com o BUG-001

## Fase 3 — Dados do usuário

- [x] **P0** Decidir armazenamento (D-08) · B, `node:sqlite` (ADR-0012)
- [~] **P0** Histórico local pesquisável, nunca no modo privado (RF-DAT-01) · FEAT-019, em homologação
- [~] **P0** Favoritos com pastas e import/export HTML (RF-DAT-02) · [FEAT-020](docs/spec/features/020-favoritos.md), em homologação
- [x] **P0** Gerenciador de downloads (RF-DAT-03) · spec: [FEAT-016](docs/spec/features/016-gerenciador-de-downloads.md)
- [~] **P1** Sugestões locais na barra de endereço (RF-DAT-04) · [FEAT-021](docs/spec/features/021-sugestoes-na-barra.md), em homologação; sem sugestões do buscador
- [x] **P1** Limpar dados de navegação por período e por site (RF-PRV-07) · [FEAT-023](docs/spec/features/023-limpar-dados-de-navegacao.md)
- [x] **P1** Revisar/revogar permissões por site (RF-PRM-03) · adiantado no FEAT-008
- [x] **P1** Restaurar sessão (opcional) e reabrir aba fechada (RF-NAV-05, RF-NAV-06) · [FEAT-017](docs/spec/features/017-reabrir-aba-fechada.md) e [FEAT-024](docs/spec/features/024-restaurar-sessao.md)
- [x] **P2** Zoom por site, remoção de parâmetros de rastreio (RF-NAV-08, RF-PRV-09) · [FEAT-018](docs/spec/features/018-parametros-de-rastreio.md) e [FEAT-022](docs/spec/features/022-zoom-por-site.md)
- [x] **P2** Limitar timers em segundo plano (RF-RES-04) · `backgroundThrottling` ligado em toda aba desde o FEAT-007 (`web-preferences.ts`, com teste); abas suspensas não rodam nada

## Fase 4 — Distribuição e atualização

- [x] **P0** Electron Fuses endurecidos no empacotamento (RNF-SEG-06) · [FEAT-025](docs/spec/features/025-electron-fuses.md)
- [x] **P0** Instaladores via CI para as plataformas decididas em D-03 (RF-UPD-01) · Windows e Linux, [FEAT-026](docs/spec/features/026-instaladores.md)
- [ ] **P0** Assinatura de código (RF-UPD-02)
- [x] **P0** Verificação de atualização sem identificar o usuário (D-10, RF-UPD-03) · [FEAT-027](docs/spec/features/027-atualizacao-automatica.md)
- [x] **P1** Avisos de licença de terceiros (Electron/Chromium, Ghostery MPL-2.0) incluídos no app · [FEAT-028](docs/spec/features/028-avisos-de-licenca.md)
- [x] **P1** Checklist de segurança do Electron revisado item a item (RNF-SEG-09) · [FEAT-029](docs/spec/features/029-checklist-seguranca-electron.md) e [ADR-0013](docs/adr/0013-checklist-de-seguranca-do-electron.md)
- [x] **P1** Auditoria de acessibilidade por teclado e leitor de tela (RNF-A11Y-*) · [FEAT-030](docs/spec/features/030-acessibilidade.md); falta um teste manual com leitor de tela antes da 1.0
- [x] **P2** Gerenciador de tarefas (RF-RES-05) · [FEAT-031](docs/spec/features/031-gerenciador-de-tarefas.md), Shift+Esc
- [x] **P2** Listas e regras personalizadas (RF-ADB-07) · [FEAT-032](docs/spec/features/032-listas-personalizadas.md)

## Fase 5 — Rumo ao anonimato

- [x] **P1** Revisar ADR-0006 e D-11 com o estado do Electron na época · D-19 = A e D-11 = A (2026-11-23)
- [x] **P1** Proxy SOCKS5/HTTP por janela com DNS pelo proxy (RF-PRV-10) · [FEAT-033](docs/spec/features/033-proxy-por-janela.md)
- [x] **P1** Janela Tor com binário oficial empacotado e testes de vazamento (ADR-0006) · [FEAT-035](docs/spec/features/035-janela-tor.md)
- [x] **P2** Resistência a fingerprinting no nível escolhido em D-11 (RF-PRV-11) · nível A, [FEAT-034](docs/spec/features/034-fingerprinting-basico.md)
- [x] **P2** Importar favoritos de outros navegadores (RF-DAT-06) · [FEAT-036](docs/spec/features/036-importar-de-navegadores.md)
- [x] **P2** DNS sobre HTTPS opcional (RF-PRV-12) · [FEAT-040](docs/spec/features/040-dns-sobre-https.md): DNS do sistema por padrão; Quad9, Mullvad, Cloudflare ou servidor próprio
- [x] **P2** Suspensão de abas sem varredura a cada minuto (RF-RES-01) · [FEAT-041](docs/spec/features/041-suspensao-sem-varredura.md): um só temporizador para o próximo prazo; nenhum quando não há o que suspender
- [x] **P2** Dividir `index.ts` e `tab-manager.ts` sem mudar comportamento (RNF-QUA) · [FEAT-042](docs/spec/features/042-dividir-arquivos-grandes.md): sessões, handlers IPC e opções de teste em `main/composition/`; registro da aba e abas fechadas em módulos próprios
- [x] **P2** Referer entre sites só com a origem (RF-PRV-13) · [FEAT-043](docs/spec/features/043-referer-so-origem.md): vale mesmo quando a página pede o endereço completo

## Fase 6 — Qualidade de código (Clean Code)

Objetivo: arquivos que se leem de cima a baixo, com um assunto só, e regras que impedem a volta atrás. Cada item é um PR que não muda comportamento: os testes unitários e E2E passam sem mudança e o benchmark (FEAT-037) não piora. Medições de 2026-11-24, depois do FEAT-042. A ferramenta foi o ESLint com limites provisórios: funções acima de 60 linhas, complexidade acima de 12 e arquivos acima de 300 linhas.

### Regras e guarda-corpos

- [x] **P1** Guia curto de convenções em [`docs/CONVENCOES.md`](docs/CONVENCOES.md): nomes, quando comentar (o porquê, em português), tamanho de arquivo e de função, onde cada coisa mora (camadas, `main/composition/`, hooks da UI) e como escrever teste
- [x] **P1** Limites no ESLint como erro: `complexity` 12, `max-depth` 3, `max-params` 4, `max-lines-per-function` 80 e `max-lines` 400. Os arquivos que hoje passam do limite ficam numa lista de exceções, e cada item abaixo tira o seu da lista
- [x] **P3** Rever os 24 `as` do código de produção e trocar por guarda de tipo ou esquema valibot onde o dado vem de fora

### Interface (React)

- [x] **P1** Hook `useGloveCall` em `ui/shared/`: trocar a função `call` copiada em `HistoryPage`, `BookmarksPage` e `TaskManagerPage`, e juntar com o `useCommand` a mensagem de falha de comunicação
- [x] **P1** `App.tsx`: o componente tem 359 linhas e complexidade 39. Extrair `useOverlayWhile` (o mesmo efeito aparece 3 vezes), as respostas aos pedidos de permissão e de outro aplicativo, e a troca de página cheia num componente próprio
- [x] **P1** `BookmarksPage.tsx`: o componente tem 310 linhas, com uma função interna de 116. Separar árvore, linha da árvore e menu de importação
- [x] **P1** Configurações: um `useSaveStatus` com `<StatusMessage>` no lugar do tipo `Status` copiado em `ClearDataSection`, `CustomFiltersSection`, `ProxySection` e `SecureDnsSection`. O `SettingsPage` (224 linhas) fica só montando as seções
- [x] **P2** `AddressBar.tsx` (167 linhas, complexidade 20): passar as sugestões e o teclado para um `useAddressSuggestions`
- [x] **P2** `TabStrip.tsx` (171 linhas): passar o arrastar e soltar para um hook
- [x] **P2** Os outros componentes acima de 100 linhas (`ProtectionPanel`, `ProxySection`, `CustomFiltersSection`, `HistoryPage`, `Toolbar`, `NewTabPage`, `TaskManagerPage`): dividir em partes com nome
- [x] **P2** `i18n/pt-BR.ts` (545 linhas): um arquivo por área (`pt-BR/settings.ts`, `pt-BR/bookmarks.ts`...), com o mesmo objeto `t` para quem usa
- [x] **P3** `styles.css` (1.696 linhas): um arquivo de estilo por feature, importado pelo componente. O Vite junta tudo no build, então o peso não muda · 19 arquivos em `ui/app/styles/`, importados por `styles.css` na ordem original em vez de pelo componente: assim a cascata não muda (o CSS do build saiu idêntico, byte a byte)

### Processo principal

- [x] **P1** `parsePreferences` (complexidade 25): uma tabela de campos e uma migração por versão, no lugar dos `if` em sequência · cada campo da tabela diz desde que versão existe (`since`), o que faz o papel da migração: até hoje toda migração só acrescentou um campo com o padrão
- [x] **P2** `executeBrowserCommand` (20 `case`, complexidade 21): um mapa de comando para ação
- [x] **P2** `TabManager.eventsFor` (77 linhas) e `ElectronTabSurface.registerEvents` (82 linhas, uma função de 5 parâmetros): separar por grupo de eventos (navegação, busca, pop-ups, mídia)
- [x] **P2** `registerIpc` (102 linhas) e `openBrowserWindow` (88): passar os grupos de handlers que faltam (configurações, histórico e dados, filtros, tarefas) para `main/composition/`, e a montagem do `TabManager` para uma função própria
- [x] **P3** `parseBookmarksHtml` (complexidade 18) e `firefoxDefaultProfile` (14): quebrar em funções menores
- [x] **P2** `tab-manager.ts` acima de 400 linhas: carregar, suspender e acordar em `tab-loader.ts`, os eventos da página em `tab-events.ts` e as funções da página (busca, zoom, histórico) em `tab-page.ts`. Sai da lista de exceções
- [x] **P2** `index.ts` acima de 400 linhas: estado da janela (`browser-snapshot.ts`), atalhos (`key-input.ts`), montagem do `TabManager` (`tab-manager-factory.ts`) e ciclo de vida da janela (`window-lifecycle.ts`) em `main/composition/`. A lista de exceções do ESLint fica vazia

### Testes

- [x] **P2** `tab-manager.test.ts` (1.391 linhas): um arquivo por assunto (navegação, suspensão, abas fechadas, pop-ups, HTTPS, zoom), com o `setup` num ajudante comum

---

## Fase 7 — Confiabilidade

Objetivo: o navegador se recupera sozinho do que der errado, e os testes provam isso. Lista aprovada pelo Matheus em 2026-11-26; um PR por item, em ordem.

- [~] **P1** Aba que caiu ou travou mostra página de erro e se recupera (RF-NAV-11) · [FEAT-044](docs/spec/features/044-aba-travada.md)
- [~] **P1** Suspender abas de fundo sob pressão de memória, em qualquer perfil (RF-RES-07) · [FEAT-045](docs/spec/features/045-pressao-de-memoria.md)
- [~] **P1** "Limpar ao sair" para cookies e dados, com sites mantidos (RF-PRV-14, D-20) · [FEAT-046](docs/spec/features/046-limpar-ao-sair.md)
- [~] **P2** Teste de vazamento de memória: abrir e fechar abas e janelas privadas em série · [FEAT-047](docs/spec/features/047-teste-vazamento-memoria.md)
- [~] **P2** Fuzz da barra de endereço, dos esquemas IPC e dos dados guardados · [FEAT-048](docs/spec/features/048-fuzz-endereco-ipc.md), achou o [BUG-003](docs/spec/bugs/BUG-003-barra-endereco-entrada-quebrada.md)
- [~] **P2** Testes de migração de preferências, sessão, histórico e favoritos de versões antigas · [FEAT-049](docs/spec/features/049-testes-migracao.md)
- [~] **P2** Teste rápido do instalador gerado (abre e carrega uma página): `npm run smoke` · [FEAT-050](docs/spec/features/050-teste-instalador.md)

---

## Fase 8 — Ideias inéditas

Objetivo: as 12 ideias de [docs/IDEIAS-INEDITAS.md](docs/IDEIAS-INEDITAS.md), que nenhum outro navegador entrega pronto. Matheus pediu todas em 2026-11-26; um PR por ideia, em ordem.

- [~] **P1** Painel "O que o Glove enviou": os pedidos do próprio navegador, conferidos com o ADR-0005 (RF-PRV-15) · [FEAT-051](docs/spec/features/051-conexoes-do-glove.md)
- [~] **P1** Aba fóssil: a aba suspensa mostra o texto dela sem recarregar, até o usuário pedir (RF-RES-08) · [FEAT-052](docs/spec/features/052-aba-fossil.md)
- [~] **P1** Orçamento de CPU por site: o site que abusa da CPU por 30 s fica mais lento e avisa; um clique libera (RF-RES-09) · [FEAT-053](docs/spec/features/053-orcamento-de-cpu.md)
- [~] **P1** Cortar a rede da aba: a página fica aberta sem pedir nada à rede, até o usuário devolver (RF-PRV-16) · [FEAT-054](docs/spec/features/054-cortar-rede-da-aba.md)
- [~] **P1** Escudo de formulário: o e-mail e a senha digitados não vão a outro site antes do envio (RF-PRV-17) · [FEAT-055](docs/spec/features/055-escudo-de-formulario.md)
- [~] **P1** Quem te segue: recibo da página e os domínios barrados em vários sites na semana (RF-PRV-18) · [FEAT-056](docs/spec/features/056-quem-te-segue.md)
- [~] **P1** Detector de fingerprinting que aprende: o script de outro site que mede o aparelho é avisado e bloqueado dali em diante (RF-PRV-19) · [FEAT-057](docs/spec/features/057-detector-de-fingerprinting.md)
- [~] **P1** Links de fora em quarentena: o link de e-mail ou chat abre numa janela privada, e um clique o leva para a normal (RF-PRV-20) · [FEAT-058](docs/spec/features/058-links-em-quarentena.md)
- [~] **P1** Dieta de página: no perfil Economia, a página de mais de 3 MB para vídeos e fontes, e um clique libera (RF-RES-10) · [FEAT-059](docs/spec/features/059-dieta-de-pagina.md)
- [~] **P1** Modo cofre por site: sem terceiros, sem histórico e fora das capturas de tela (RF-PRV-21) · [FEAT-060](docs/spec/features/060-modo-cofre.md)
- [~] **P1** Modo tela compartilhada: Alt+Shift+P esconde abas, sugestões, histórico e downloads durante a reunião (RF-PRV-22) · [FEAT-061](docs/spec/features/061-tela-compartilhada.md)
- [~] **P2** Diário de permissões: quando cada site usou câmera, microfone e as outras permissões, com duração, nas configurações (RF-PRM-05) · [FEAT-062](docs/spec/features/062-diario-de-permissoes.md)

## Fase 9 — Menos RAM (2026-11-27)

Análise de 2026-11-27: o custo fixo quase não tem mais o que cortar sem perder isolamento; o ganho está nas abas. O Matheus aprovou as propostas 1, 3 e 4 (a suspensão do perfil Equilibrado fica em 30 min).

- [~] **P1** Benchmark sem a ferramenta de teste conectada: com DevTools ligado, toda aba conta como visível (RNF-PERF-01) · [FEAT-063](docs/spec/features/063-benchmark-sem-ferramenta.md)
- [~] **P1** Um processo por site: abas do mesmo site dividem o processo, −100 MB com 10 abas do mesmo site (RF-RES-11) · [FEAT-064](docs/spec/features/064-um-processo-por-site.md)

## Fase 10 — Aparência (2026-11-27)

Pedido do Matheus: um modo escuro para o navegador.

- [~] **P1** Aparência Sistema, Claro ou Escuro para a interface e os sites, e escurecer sites sem tema escuro (RF-NAV-12) · [FEAT-065](docs/spec/features/065-modo-escuro.md)

## Fase 11 — Testes e segurança (2026-11-27)

Pedido do Matheus: melhorar os testes e a segurança. Auditoria com o checklist do Electron, o `npm audit` e a cobertura dos testes; aprovado "todos, em ordem", um PR por item.

- [~] **P0** Electron 45.4.1 → 45.5.0, dentro dos 7 dias da RNF-SEG-07 · PR #107
- [~] **P0** A UI do app empacotado ignora `ELECTRON_RENDERER_URL` (RNF-SEG-06) · PR #108 · [BUG-005](docs/spec/bugs/BUG-005-ui-carrega-url-do-ambiente.md)
- [~] **P1** E2E de página hostil: `webPreferences` de todo `WebContents` em execução, sem Node, `glove://`, `file://` nem `<webview>` (RNF-SEG-01) · PR #111 · [FEAT-066](docs/spec/features/066-pagina-hostil.md)
- [~] **P1** Testes unitários das guardas de navegação, pop-ups e downloads (`tab-surface.ts`, `download-tracker.ts`); o nome do download nunca leva pasta · PR #114 · [FEAT-067](docs/spec/features/067-testes-guardas-da-aba.md)
- [~] **P1** Windows: o link chega como `-- "%1"`, sem virar opção da linha de comando · PR #115 · [FEAT-068](docs/spec/features/068-link-do-windows-sem-opcoes.md)
- [x] **P2** Arquivos do perfil só para o usuário no Linux (RNF-SEG-08): medido, a pasta do perfil já nasce `0700`; nada a mudar · [FEAT-070](docs/spec/features/070-scripts-das-abas-revisados.md)
- [~] **P2** `npm run test:coverage` com cobertura mínima por camada, no `check` e na CI · PR #116 · [FEAT-069](docs/spec/features/069-cobertura-minima.md)
- [~] **P2** RNF-SEG-02 e ADR-0013 citam os scripts das abas; o canal cosmético confere o `url` da página · [FEAT-070](docs/spec/features/070-scripts-das-abas-revisados.md)

Fora: os 6 avisos "moderate" do `npm audit` vêm do `minimatch` do electron-builder, só no build e com padrões nossos; `npm audit --omit=dev` dá 0.

## Fase 12 — Painéis sem congelar a página (2026-11-27)

Pedido do Matheus: abrir um painel não deve congelar o vídeo da aba.

- [~] **P1** Painéis da barra ao lado da página, que encolhe e continua rodando, em vez de uma foto (RF-NAV-13) · [FEAT-075](docs/spec/features/075-painel-ao-lado-da-pagina.md) · [ADR-0019](docs/adr/0019-paineis-da-barra-ao-lado-da-pagina.md)
- [ ] **P2** Diálogos de permissão e protocolo e a lista de sugestões sem foto (empurrar a página para baixo?) · FEAT-075 §10

## Fase 13 — Novas features (2026-11-28)

Pedido do Matheus: propor e já implementar as recomendadas, um PR por feature.

- [~] **P1** Sinal "não venda meus dados": `Sec-GPC: 1` em todo pedido e `navigator.globalPrivacyControl` (RF-PRV-23) · [FEAT-076](docs/spec/features/076-sinal-gpc.md)
- [~] **P1** Silenciar aba: alto-falante na aba que toca som, clique ou Ctrl+M (RF-NAV-14) · [FEAT-077](docs/spec/features/077-silenciar-aba.md)
- [~] **P1** Som só depois de um clique na página: nada de vídeo tocando sozinho com som (RF-RES-12) · [FEAT-078](docs/spec/features/078-som-so-apos-clique.md)
- [~] **P1** Avisos de cookies escondidos com a lista do uBlock Origin, sem custo de memória medido (RF-ADB-09) · [FEAT-079](docs/spec/features/079-avisos-de-cookies.md)
- [~] **P1** Economia na bateria: fora da tomada, o Equilíbrio usa as regras do Economia (RF-RES-13) · [FEAT-080](docs/spec/features/080-economia-na-bateria.md)

## Fase 14 — Configurações fáceis de achar (2026-11-28)

Pedido do Matheus: melhorar a usabilidade e o visual das configurações.

- [~] **P1** Configurações em 6 grupos, navegação lateral, busca e opções com setas (RF-NAV-15) · [FEAT-081](docs/spec/features/081-configuracoes-organizadas.md)
- [~] **P1** Navegação lateral leva direto a cada seção, com setas e seção marcada ao rolar (RF-NAV-15) · [FEAT-083](docs/spec/features/083-navegacao-por-secao.md)

## Fase 15 — Rotina diária de RAM e CPU (2026-11-28)

Uma melhoria pequena por manhã, medida com o benchmark antes e depois. O que não paga o custo fica registrado em [docs/benchmarks/README.md](docs/benchmarks/README.md).

- [~] **P1** Sonda de fingerprinting só olha o WebGL quando a página cria um contexto: −22 MB com 30 abas, ~0,75 MB por aba (RNF-PERF-01) · [FEAT-082](docs/spec/features/082-sonda-webgl-sob-demanda.md)
- [x] ~~Respostas de imagens, scripts e XHR sem passar pelo processo principal (`onHeadersReceived` só para documentos)~~: medido com a página de 300 imagens, CPU do principal e da rede no ruído (o JavaScript do Glove custa ~0,15 ms por pedido); descartado, ver `docs/benchmarks/README.md` (2026-11-29)
- [~] **P2** Orçamento de CPU para de medir com a janela escondida e tudo congelado: processo principal 100 → 80 ms de CPU por minuto escondido (RNF-PERF-01) · [FEAT-126](docs/spec/features/126-orcamento-de-cpu-com-janela-escondida.md)
- [~] **P2** Quadro que troca o endereço sem recarregar (carrossel, anúncio, widget) não acorda mais a aba, o histórico e a interface: com 20 trocas/s, principal 910 → 460 ms e interface 550 → 0 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-128](docs/spec/features/128-carregamento-so-do-documento-principal.md)
- [~] **P2** Páginas internas (gerenciador de tarefas, conexões, rastreadores, permissões, abas guardadas) param de ler números com a janela escondida: com o gerenciador aberto e a janela escondida, principal 140 → 90 ms e interface 80 → 40 ms de CPU por minuto (RNF-PERF-01) · [FEAT-129](docs/spec/features/129-leituras-paradas-com-a-janela-escondida.md)
- [~] **P2** Contadores (bloqueios, bytes de download) vão à interface uma vez por segundo, não quatro: com 30 abas e a da frente pedindo 20 rastreadores/s, interface 440 → 170 ms e principal 520 → 440 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-131](docs/spec/features/131-contadores-uma-vez-por-segundo.md)
- [x] ~~Memorizar as abas na interface (`React.memo` + abas iguais reaproveitadas)~~: na mesma medição, interface 440 → 420 ms, no ruído; descartado (2026-12-04)
- [~] **P2** Título que muda sem parar (chat piscando, placar, letreiro) vai à interface no máximo uma vez por segundo; a primeira troca segue na hora: com 10 trocas/s, interface 500 → 60 ms e principal 180 → 100 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-133](docs/spec/features/133-titulo-que-muda-sem-parar.md)
- [~] **P2** Ícone de carregando da aba gira em 8 passos e para depois de 5 voltas: com uma aba que não termina de carregar, interface 260 → 20 ms e GPU 280 → 20 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-136](docs/spec/features/136-icone-de-carregando-leve.md)
- [~] **P2** Cursor de texto da interface parado, sem piscar: com a nova guia aberta e o foco na busca, interface 120 → 10 ms e GPU 100 → 0 ms de CPU por minuto, e a interface deixa de acordar 8 vezes por segundo (RNF-PERF-01) · [FEAT-139](docs/spec/features/139-cursor-sem-piscar.md)
- [~] **P2** Ícone da aba que muda sem parar vai à interface uma vez por segundo: página trocando o ícone 10 vezes por segundo, interface 660 → 90 ms e principal 220 → 140 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-142](docs/spec/features/142-icone-que-muda-sem-parar.md)
- [~] **P2** Vigia cosmético das páginas lê só o elemento que trocou de classe, não tudo o que há dentro dele: página grande trocando classes no `<body>` e num player, página 550 → 160 ms de CPU em 20 s (RNF-PERF-01) · [FEAT-145](docs/spec/features/145-vigia-cosmetico-leve.md)
- [x] ~~Mandar à interface só as abas que mudaram~~: navegar 20 vezes com 30 abas abertas custa à interface só +110 ms que com 1 aba; descartado (2026-12-09)

## Fase 16 — Rotina diária de aparência e acessibilidade (2026-11-28)

Uma melhoria pequena por tarde, com teste que trava a acessibilidade.

- [~] **P1** Contraste do tema claro: texto digitado na busca da nova guia (era branco no branco) e cadeado HTTPS (1,7:1 → 5,4:1) (RNF-A11Y-03) · [FEAT-084](docs/spec/features/084-contraste-tema-claro.md)
- [~] **P2** Anel de foco do teclado igual em todo controle: listas de escolha e áreas de texto ganham o anel azul da UI (RNF-A11Y-01) · [FEAT-101](docs/spec/features/101-foco-visivel.md)
- [~] **P2** Alvos de clique de 24 px (fechar aba, alto-falante da aba, interruptores) e X da aba sem opacidade, 2,8:1 → 4,1:1 ou mais (RNF-A11Y-04) · [FEAT-127](docs/spec/features/127-alvos-de-clique.md)
- [~] **P2** Leitor de tela anuncia quantos resultados a busca do histórico e a busca nas abas acharam (RNF-A11Y-02) · [FEAT-130](docs/spec/features/130-anuncio-dos-resultados.md)
- [~] **P2** Alvos de 24 px dentro dos painéis: X dos painéis da barra (28 × 22), link do recibo de rastreio (15 px) e trilha dos favoritos (23 px) (RNF-A11Y-04) · [FEAT-129](docs/spec/features/129-alvos-nos-paineis.md)
- [~] **P2** Busca nas abas: X fora da opção da lista (axe `nested-interactive`) e Delete fecha a aba escolhida pelo teclado (RNF-A11Y-01, RNF-A11Y-02) · [FEAT-130](docs/spec/features/130-busca-nas-abas-teclado.md)
- [~] **P2** Alto contraste do Windows: interruptores, opção escolhida, aba atual e item atual visíveis nas cores do sistema; interruptor não encolhe ao lado de texto longo (RNF-A11Y-05) · [FEAT-132](docs/spec/features/132-alto-contraste.md)
- [~] **P2** Foco do teclado continua na lista depois de apagar ou abrir uma linha no histórico e nas abas guardadas; lista vazia leva o foco ao aviso (RNF-A11Y-01) · [FEAT-134](docs/spec/features/134-foco-depois-de-apagar.md)
- [~] **P2** Foco do teclado continua na lista das configurações depois de tirar um site (exceções do bloqueador, limite de CPU, cofre, JavaScript desligado, impressões digitais aprendidas) ou esquecer uma permissão (RNF-A11Y-01) · [FEAT-137](docs/spec/features/137-foco-nas-listas-das-configuracoes.md)
- [~] **P2** Foco do teclado continua nos favoritos: apagar, mover e confirmar mantêm o lugar na lista; a confirmação de apagar pasta abre em "Cancelar"; fechar o campo de nome devolve o foco a quem o abriu (RNF-A11Y-01) · [FEAT-140](docs/spec/features/140-foco-nos-favoritos.md)
- [~] **P2** Foco do teclado ao abrir e subir de pasta nos favoritos: entrar leva à primeira linha (ou ao aviso de pasta vazia), subir leva à pasta de onde se veio (RNF-A11Y-01) · [FEAT-143](docs/spec/features/143-foco-ao-abrir-pasta.md)
- [~] **P2** Lista dos atalhos de teclado em Configurações → Geral, da mesma tabela que o principal executa; a busca acha pelo nome da ação ("zoom", "modo mini") (RF-NAV-42) · [FEAT-146](docs/spec/features/146-lista-de-atalhos.md)
- [~] **P2** Ctrl+clique, clique do meio e Ctrl+Enter abrem em nova aba nos favoritos, no histórico e nos sites da nova guia, sem fechar a lista nem trocar de aba (RF-NAV-45) · [FEAT-153](docs/spec/features/153-abrir-em-nova-aba-com-clique.md)
- [~] **P2** "Baixar de novo" na lista de downloads para o que foi cancelado ou falhou, sem voltar à página; o foco do teclado vai para o download novo (RF-DAT-12) · [FEAT-155](docs/spec/features/155-baixar-de-novo.md)
- [~] **P2** Busca nos favoritos: acha em todas as pastas pelo nome ou endereço, diz onde cada um mora e deixa mover, renomear e apagar dali; Esc limpa a busca (RF-DAT-14) · [FEAT-157](docs/spec/features/157-busca-nos-favoritos.md)
- [~] **P2** Atalhos de outros navegadores: Ctrl+J abre os downloads (mesmo sem nenhum), Ctrl+Shift+Delete leva a "Limpar dados", Alt+D e F6 vão à barra de endereço (RF-NAV-48) · [FEAT-161](docs/spec/features/161-atalhos-de-outros-navegadores.md)
- [~] **P2** Abas que não cabem na faixa rolam em vez de sumir: a aba ativa aparece inteira e a roda do mouse leva às do começo (RF-NAV-02) · [BUG-009](docs/spec/bugs/BUG-009-abas-que-nao-cabem.md)

## Fase 17 — Propostas de melhorias (2026-11-28)

As 16 propostas de [docs/PROPOSTAS-MELHORIAS.md](docs/PROPOSTAS-MELHORIAS.md). Matheus pediu todas em 2026-11-28; um PR por item, mesclado na `develop` depois das checagens locais. O que medir regressão de RAM ou CPU fica registrado como descartado.

- [~] **P1** Vídeo em tela cheia cobre a tela, sem a barra do navegador (RF-NAV-16) · [BUG-006](docs/spec/bugs/BUG-006-tela-cheia-do-video.md)
- [~] **P1** Menu do botão direito em link, imagem, campo, seleção e página; links em segundo plano (RF-NAV-17) · [FEAT-085](docs/spec/features/085-menu-do-botao-direito.md)
- [~] **P1** Modo leitura que mostra o artigo e tira a página da memória (RF-RES-14) · [FEAT-086](docs/spec/features/086-modo-leitura.md)
- [~] **P2** Atalhos que faltam: F5, Ctrl+Shift+R, Ctrl+1..9, Esc e F11 (RF-NAV-18) · [FEAT-087](docs/spec/features/087-atalhos-que-faltam.md)
- [~] **P2** "Ir para a aba" nas sugestões da barra, para não abrir o mesmo site duas vezes (RF-DAT-07) · [FEAT-088](docs/spec/features/088-ir-para-a-aba.md)
- [~] **P2** Ícone do site nas abas, só do mesmo site e só na memória (RF-NAV-19) · [FEAT-089](docs/spec/features/089-icone-do-site.md)
- [~] **P2** Fixar aba e menu do botão direito na aba (RF-NAV-20, RF-RES-02) · [FEAT-090](docs/spec/features/090-fixar-aba.md)
- [~] **P2** Imprimir (Ctrl+P, com salvar como PDF) e salvar a página (Ctrl+S) (RF-NAV-21) · [FEAT-091](docs/spec/features/091-imprimir-salvar.md)
- [~] **P2** Pular redirecionamentos de rastreio de buscadores e redes sociais (RF-PRV-24) · [FEAT-092](docs/spec/features/092-pular-redirecionamentos.md)
- [~] **P2** Desligar o JavaScript por site pelo painel de proteção (RF-PRV-25) · [FEAT-093](docs/spec/features/093-javascript-por-site.md)
- [~] **P2** Esconder um elemento pelo menu do botão direito, com regra pessoal (RF-ADB-10) · [FEAT-094](docs/spec/features/094-esconder-elemento.md)
- [~] **P2** Congelar as abas de fundo antes de suspender: CPU 24% → 4% com 9 abas ocupadas (RF-RES-15) · [FEAT-095](docs/spec/features/095-congelar-abas.md)
- [~] **P2** "Mais visitados" na nova guia, do histórico local (RF-DAT-08) · [FEAT-096](docs/spec/features/096-mais-visitados.md)
- [~] **P2** Fundo da nova guia com gradiente em vez de `filter: blur`: CPU ao redimensionar 57% → 24%, −16 MB · [FEAT-097](docs/spec/features/097-fundo-sem-blur.md)
- [x] ~~Páginas internas sob demanda (`React.lazy`)~~: medido, ganho no ruído (−0,4 MB, partida igual); descartado, ver `docs/benchmarks/README.md`
- [~] **P3** Corrigir ortografia com o corretor do sistema, só Windows e macOS, desligado por padrão (RF-NAV-22) · [FEAT-099](docs/spec/features/099-corrigir-ortografia.md)

## Fase 18 — Rotina diária de novas funções (2026-11-28)

Uma função nova e pequena por noite, pela rotina das 18:43. Numeração: FEAT-097 a 099 ficaram para os itens 14 a 16 da Fase 17.

- [~] **P1** Aviso de endereço disfarçado: domínio com letras cirílicas ou gregas que imitam as latinas troca o cadeado pelo aviso "Disfarçado" (RF-PRV-26) · [FEAT-100](docs/spec/features/100-endereco-disfarcado.md)
- [~] **P2** Mostrar em Unicode, na barra, os domínios internacionais legítimos (hoje em Punycode): latino com acento e um alfabeto só (cirílico, grego, árabe, hebraico, tailandês, devanágari, coreano, chinês/japonês); o resto fica em Punycode · [FEAT-100](docs/spec/features/100-endereco-disfarcado.md) §5.1
- [~] **P3** Aceitar nome internacional digitado sem `https://` (`münchen.de` virava busca) · [FEAT-100](docs/spec/features/100-endereco-disfarcado.md) §5.3
- [~] **P2** Aviso de endereço disfarçado nas sugestões da barra (histórico, favoritos e abas abertas) · [FEAT-100](docs/spec/features/100-endereco-disfarcado.md) §5.2
- [~] **P3** Aviso de endereço disfarçado também nas páginas de histórico e de favoritos · [FEAT-100](docs/spec/features/100-endereco-disfarcado.md) §5.4
- [~] **P2** "Abrir link na janela Tor" no menu do botão direito das janelas normal e privada: aba nova na janela Tor aberta, ou uma janela Tor nova (RF-PRV-33) · [FEAT-138](docs/spec/features/138-abrir-link-no-tor.md)
- [~] **P3** Menu do botão direito nos favoritos e no histórico: nova aba, janela privada, janela Tor, copiar (RF-PRV-34) · [FEAT-141](docs/spec/features/141-menu-nos-favoritos-e-historico.md)
- [~] **P2** Menu do botão direito na barra de endereço com "Colar e ir" e menu de edição nos campos da interface (RF-NAV-27) · [FEAT-144](docs/spec/features/144-menu-na-barra-de-endereco.md)
- [ ] **P3** Abrir na janela Tor também pelas sugestões da barra · FEAT-138 §2, FEAT-141 §2
- [~] **P2** "Abas fechadas recentemente" no menu da aba: as 10 últimas fechadas da janela, pelo título, e reabre uma específica sem trazer as outras (RF-NAV-06) · [FEAT-147](docs/spec/features/147-abas-fechadas-recentemente.md)
- [~] **P2** Nova janela normal (Ctrl+N e menu da aba) e reabrir a janela normal fechada: Ctrl+Shift+T sem aba fechada e "Abas fechadas recentemente" (RF-NAV-43) · [FEAT-148](docs/spec/features/148-nova-janela-e-reabrir-janela.md)
- [ ] **P3** Reabrir a janela com o histórico de voltar e avançar de cada aba e o mesmo tamanho e posição · FEAT-148 §2
- [~] **P2** Completar o domínio na barra enquanto se digita (`git` → `github.com`, resto selecionado; Enter abre, → aceita, Backspace apaga); disfarçado nunca completa; `site.com:8080` digitado deixa de dar erro (RF-NAV-46) · [FEAT-154](docs/spec/features/154-completar-endereco-na-barra.md)
- [ ] **P3** Completar também o caminho (`github.com/glo` → `github.com/glove`) quando o domínio já está inteiro · FEAT-154 §2
- [~] **P2** Histórico de um site: "Mostrar só o histórico de *site*" em cada linha (com subdomínios) e "Apagar o histórico de *site*" com confirmação (RF-DAT-13) · [FEAT-156](docs/spec/features/156-historico-de-um-site.md)
- [~] **P2** Lista de páginas no Voltar e no Avançar: clique direito ou segurar mostra as páginas pelo título e pula direto para uma; "Mostrar todo o histórico" (RF-NAV-47) · [FEAT-158](docs/spec/features/158-lista-voltar-avancar.md)
- [~] **P2** Barra de favoritos, desligada por padrão: Ctrl+Shift+B ou Configurações › Aparência; os itens da raiz a um clique, pastas e "Todos os favoritos" em menu nativo; relê só quando os favoritos mudam (RF-DAT-15) · [FEAT-162](docs/spec/features/162-barra-de-favoritos.md)
- [ ] **P3** Barra de favoritos: arrastar para reordenar e soltar um link nela; "Abrir todos" de uma pasta · FEAT-162 §2
- [~] **P2** Abrir o endereço selecionado (texto sem link) em nova aba pelo menu do botão direito; ignora parênteses, aspas e pontuação em volta; `package.json` não conta (RF-NAV-49) · [FEAT-164](docs/spec/features/164-abrir-endereco-selecionado.md)
- [ ] **P3** Abrir o endereço selecionado também na janela privada ou na Tor · FEAT-164 §2

---

## Fase 19 — Propostas da 3ª rodada (2026-11-29)

Os 12 itens de [docs/PROPOSTAS-RODADA-3.md](docs/PROPOSTAS-RODADA-3.md), todos pedidos pelo Matheus; um PR por item.

- [~] **P1** Abas abertas em segundo plano só carregam quando o usuário vai para elas: −51 MB com 5 abas do mesmo site (RF-RES-16) · [FEAT-102](docs/spec/features/102-abas-de-fundo-sob-demanda.md)
- [~] **P1** Janela minimizada, escondida ou com a tela bloqueada congela todas as abas, inclusive a ativa (RF-RES-17) · [FEAT-103](docs/spec/features/103-janela-escondida-congela.md)
- [~] **P1** Sem `<a ping>`, e sem beacon, `ping` ou relatório de CSP para outro site (RF-PRV-27) · [FEAT-104](docs/spec/features/104-sem-avisos-para-outros-sites.md)
- [~] **P1** Aviso de download disfarçado: `fatura.pdf.exe`, nome com texto invertido ou programa por HTTP pausa e pergunta (RF-DAT-09) · [FEAT-105](docs/spec/features/105-download-disfarcado.md)
- [~] **P2** Buscar nas abas abertas com Ctrl+Shift+A ou pelo botão da barra (RF-NAV-23) · [FEAT-106](docs/spec/features/106-buscar-nas-abas.md)
- [~] **P2** Menos animações: os sites recebem `prefers-reduced-motion` e os GIFs tocam uma vez (RF-RES-18) · [FEAT-107](docs/spec/features/107-menos-animacoes.md)
- [~] **P2** Faxina de sites esquecidos: cookies, dados e cache de site sem visita há 90 dias saem sozinhos (RF-PRV-28) · [FEAT-108](docs/spec/features/108-faxina-sites-esquecidos.md)
- [~] **P3** Spike do leitor de PDF: o do Chromium já abre nas abas; dois processos a mais enquanto o PDF está aberto (RF-NAV-24) · [FEAT-109](docs/spec/features/109-leitor-pdf.md)
- [~] **P2** Capturar a página: Ctrl+Shift+S salva a área visível e o menu oferece a página inteira, pelo gerenciador de downloads (RF-NAV-25) · [FEAT-110](docs/spec/features/110-capturar-pagina.md)
- [~] **P2** Backup cifrado: favoritos, configurações e regras pessoais num arquivo `.glove` com senha (RF-DAT-10, ADR-0020) · [FEAT-111](docs/spec/features/111-backup-cifrado.md)
- [~] **P2** Pasta de sincronização: o mesmo arquivo cifrado numa pasta que o usuário já sincroniza, com os favoritos juntados item por item (RF-DAT-11, ADR-0020) · [FEAT-112](docs/spec/features/112-pasta-de-sincronizacao.md)
- [x] **P3** Spike da interface em Preact: medido e descartado (heap −0,9 MB, processo no ruído) · [benchmarks](docs/benchmarks/README.md)
- [x] **P3** Spike da partida: medido e descartado (o adiável soma < 3 ms; ler o bloqueador mais cedo não ajudou) · [benchmarks](docs/benchmarks/README.md)

## Fase 20 — Propostas da 4ª rodada (2026-11-30)

Os 12 itens de [docs/PROPOSTAS-RODADA-4.md](docs/PROPOSTAS-RODADA-4.md), todos pedidos pelo Matheus; um PR por item.

- [~] **P1** Sem as APIs de anúncio do Chromium: Topics, Protected Audience e `<fencedframe>` desligados (RF-PRV-29) · [FEAT-113](docs/spec/features/113-sem-apis-de-anuncio.md)
- [~] **P1** `window.name` apagado quando a aba troca de site, pela barra ou por link (RF-PRV-30) · [FEAT-114](docs/spec/features/114-window-name-por-site.md)
- [~] **P2** A faxina dos sites esquecidos tira também as permissões lembradas (RF-PRV-31) · [FEAT-115](docs/spec/features/115-faxina-tira-permissoes.md)
- [~] **P2** Tor: "Nova identidade" e aviso de versão `.onion` (RF-PRV-32) · [FEAT-116](docs/spec/features/116-tor-nova-identidade.md)
- [~] **P2** Atalhos de busca na barra: `w gato` busca na Wikipédia; o usuário cria os dele (RF-NAV-26) · [FEAT-117](docs/spec/features/117-atalhos-de-busca.md)
- [~] **P2** Dica da aba: título, site e memória com o mouse ou o foco, e "Suspender" na dica e no menu da aba (RF-RES-19) · [FEAT-118](docs/spec/features/118-dica-da-aba.md)
- [~] **P1** Sites de golpe e malware: "Site perigoso" com a lista do URLhaus e de phishing conferida no computador, num índice de 1,2 MB (RF-ADB-11, ADR-0021) · [FEAT-119](docs/spec/features/119-sites-perigosos.md)
- [~] **P2** Guardar as abas da janela numa lista (Ctrl+Shift+G ou menu da aba) e abrir uma, todas ou apagar depois (RF-RES-20) · [FEAT-120](docs/spec/features/120-guardar-abas.md)
- [~] **P3** Guardar sozinho as abas paradas: ao abrir, com "Reabrir as abas" ligado, as restauradas que não foram para a frente há 7 ou 30 dias vão para "Abas guardadas"; desligado por padrão, nada residente (RF-RES-23) · [FEAT-135](docs/spec/features/135-arquivar-abas-paradas.md)
- [~] **P1** Vídeos e posts incorporados só carregam ao clicar: um processo a menos por quadro de fora, e o serviço só sabe da visita se o usuário carregar (RF-RES-21) · [FEAT-121](docs/spec/features/121-incorporados-ao-clicar.md)
- [~] **P1** Vídeo pelo decodificador da placa: AV1 ou VP9 que iriam para o processador "não tocam" e o site escolhe o formato da placa; falta medir no Windows (RF-RES-22) · [FEAT-122](docs/spec/features/122-video-pela-placa.md)
- [~] **P2** Duas abas lado a lado: Ctrl+clique ou menu da aba, divisória que se arrasta, a barra vale para a metade com foco (RF-NAV-41) · [FEAT-123](docs/spec/features/123-tela-dividida.md)
- [x] ~~V8 econômico (`--optimize-for-size`) no perfil Economia~~: medido com 10 e 30 abas, menos de 1% de RAM e o JavaScript das páginas 38% mais lento; descartado, ver `docs/benchmarks/README.md` (2026-11-30)

## Fase 21 — Modo mini (2026-11-30)

Pedido do Matheus: o vídeo, principalmente do YouTube, flutuando num canto da tela enquanto ele joga, como o picture-in-picture do Chrome, só que melhor.

- [~] **P1** Modo mini: botão na barra e Ctrl+Shift+M, abre sozinho ao trocar de aba, minimizar ou ir para o jogo, vídeo incorporado e site que proíbe também flutuam, a aba do vídeo não congela (RF-NAV-40) · [FEAT-125](docs/spec/features/125-modo-mini.md)
- [ ] **P3** Atalho global (funcionar com o jogo em primeiro plano, sem o Glove focado) · FEAT-125 §2

## Fase 22 — Para quem joga (2026-12-11)

Itens 1, 2 e 3 de [docs/PROPOSTAS-GAMERS.md](docs/PROPOSTAS-GAMERS.md), pedidos pelo Matheus ("Pode fazer"). Os itens 4, 6 e 7 foram pedidos em 2026-12-14 ("Trabalhe agora nas melhorias gamers"); o 5 foi decidido em 2026-12-15 (lista por site).

- [~] **P1** Jogos do navegador e na nuvem prendem o mouse e as teclas; Esc e trocar de aba soltam (RF-PRM-06) · [FEAT-149](docs/spec/features/149-mouse-preso-em-jogos.md)
- [ ] **P3** Aviso "Pressione Esc para soltar o mouse" por cima da página · FEAT-149 §2
- [~] **P1** No Windows, com um jogo ou outro programa na frente, as páginas do Glove ficam com prioridade baixa; som e chamadas ficam normais (RF-RES-24) · [FEAT-150](docs/spec/features/150-prioridade-baixa-sem-foco.md)
- [~] **P1** Modo jogo: botão e Alt+Shift+G congelam na hora as abas de fundo, aplicam as regras do Economia, pausam os downloads e adiam as atualizações; som e chamadas seguem (RF-RES-25) · [FEAT-151](docs/spec/features/151-modo-jogo.md)
- [ ] **P3** Modo jogo ligar sozinho quando um jogo abre em tela cheia (spike: API nativa do Windows) · FEAT-151 §2
- [~] **P2** Controle virtual: jogos na nuvem que só aceitam controle (Xbox Cloud Gaming) com mouse e teclado, opt-in por site, teclas e sensibilidade nas configurações (RF-NAV-44) · [FEAT-152](docs/spec/features/152-controle-virtual.md)
- [ ] **P3** Perfis de teclas por jogo, roda do mouse como botão · FEAT-152 §2
- [~] **P1** O orçamento de CPU não freia o jogo da frente (tela cheia, mouse preso ou site do controle virtual); minerador de fundo segue freado (RF-RES-09) · [FEAT-159](docs/spec/features/159-jogo-na-frente-sem-freio.md)
- [~] **P1** Compartilhar a tela e janelas com Discord, Meet e afins: diálogo do Glove com miniaturas, sempre pergunta, som do computador no Windows, ícone na aba e modo tela compartilhada junto; nega em iframe e no Tor (RF-PRM-07) · [FEAT-160](docs/spec/features/160-compartilhar-tela.md)
- [ ] **P3** Compartilhar só uma aba do Glove (com o som dela) · FEAT-160 §2
- [~] **P2** Chamadas e jogos na nuvem por UDP nos sites ligados no escudo (janela normal sem proxy); os outros, a privada, o Tor e o proxy seguem só por proxy (RF-PRV-04) · [FEAT-163](docs/spec/features/163-udp-por-site.md)

## Fora de escopo (até nova decisão)

Contas e servidor de sincronização (a sincronização por arquivo cifrado, sem conta, entrou pelo ADR-0020), loja de extensões (D-12), mobile, IA, cripto, conteúdo patrocinado.
