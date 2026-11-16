# 03 — Diagnóstico do MVP 0.1

**Status:** Rascunho · **Base:** commit `d9cd890` ("primeiro commit") · **Última revisão:** 2026-11-16

Leitura do código atual comparada com a spec e com as diretrizes de Clean Code do projeto. O código **não foi executado** nesta análise (sem `npm install`); os pontos abaixo vêm de leitura estática.

## O que já está bom e deve ser preservado

- Abas com `WebContentsView` (não `<webview>`, não `<iframe>`), seguindo a recomendação atual do Electron.
- `sandbox`, `contextIsolation`, `nodeIntegration: false` e `webSecurity` tanto na UI quanto nas abas.
- `authorizeUI` verifica que o IPC vem da janela principal.
- `setWindowOpenHandler` nega janelas e abre como aba; `will-navigate` bloqueia esquemas inseguros; a UI não navega.
- Permissões sensíveis negadas por padrão (seguro, mas precisa virar diálogo: RF-PRM-01).
- `navigation.ts` é uma função pura, testada, e rejeita `javascript:`, `file:`, `data:` e `chrome:`.
- Estado do bloqueador honesto: "Indisponível" quando o motor falha (RF-ADB-06).
- Preferências lidas com validação de tipo, sem `any`.

## Lacunas em relação à spec e às diretrizes

### Estrutura e Clean Code

| # | Problema | Onde | Diretriz/requisito | Proposta |
|---|---|---|---|---|
| 1 | `main.ts` concentra janela, abas, IPC, preferências, bloqueador e atalhos (~345 linhas, estado global mutável) | `electron/main.ts` | SRP, critério de aceite 2 | Dividir nos módulos de `02-arquitetura.md` §3 |
| 2 | `App.tsx` concentra barra de abas, barra de endereço, painel de proteção, nova guia e toasts | `src/App.tsx` | SRP, separação UI | Separar em `ui/features/*` |
| 3 | IPC sem validação de payload (`id: number` e `url: string` vêm sem verificação) | `registerIPC` | RNF-SEG-03 | Esquemas em `contracts` |
| 4 | Sem ESLint, Prettier nem script `typecheck`/`lint` | `package.json` | Padrões de desenvolvimento | Fase 1 |
| 5 | Testes rodam sobre JS compilado (`dist-electron`) em `.cjs`, sem TypeScript | `tests/` | Testes unitários | Vitest sobre o TS (D-17) |
| 6 | Sem CI | — | "Exigir antes de mesclar" | GitHub Actions na Fase 1 |
| 7 | `CHROME_HEIGHT = 108` duplicado entre TS e CSS | `main.ts`, `styles.css` | DRY | Uma constante em `contracts` ou medir a UI e informar via IPC |
| 8 | Gravação de preferências síncrona e não atômica (`writeFileSync`); falha de gravação lança dentro do handler IPC | `savePreferences` | Tratamento explícito de erros | Gravação atômica assíncrona com erro tipado |
| 9 | `loadPreferences` engole qualquer erro, inclusive JSON corrompido | `loadPreferences` | Sem exceções silenciosas | Diferenciar "arquivo inexistente" de "arquivo inválido" e registrar o segundo |
| 10 | `createTab` lança exceção ao atingir 30 abas, sem mensagem tratada na UI | `createTab` | Estados de falha previsíveis | Retornar erro tipado; reavaliar o limite com a suspensão de abas |
| 11 | README com três linhas duplicadas `# Glove-Browser` e menção a "Aegis" (nome anterior) | `README.md` | Código sem resíduos | Limpar na Fase 0 |
| 12 | Dependência `cross-fetch` desnecessária: Electron/Node 22 têm `fetch` nativo e `net.fetch` | `package.json` | Avaliar dependências | Remover |
| 13 | `lucide-react` importado por ícone (ok com tree-shaking), mas 16 ícones na primeira tela | `App.tsx` | Bundle | Medir na Fase 1 |

### Privacidade

| # | Problema | Requisito | Proposta |
|---|---|---|---|
| 14 | User-Agent padrão do Electron contém `Electron/x` e o nome do app: identifica o usuário e quebra alguns sites | RF-PRV-05 | `session.setUserAgent` com UA do Chrome equivalente |
| 15 | WebRTC pode revelar IP local | RF-PRV-04 | `webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')` |
| 16 | Verificador ortográfico do Electron baixa dicionários de um CDN do Google no Windows/Linux | RF-PRV-08 | Desligar ou apontar `setSpellCheckerDictionaryDownloadURL` para fonte própria/opt-in |
| 17 | Listas de filtros baixadas do CDN da Ghostery na inicialização, sem documentação | RF-PRV-01, ADR-0005 | Documentar, permitir desligar, considerar lista embutida (D-05) |
| 18 | Cookies de terceiros permitidos | RF-PRV-03 | D-09 |
| 19 | Sem modo privado | RF-PRV-02 | Fase 2 |
| 20 | Buscador DuckDuckGo fixo no código | RF-NAV-10 | Configurável (D-07) |

### Segurança

| # | Problema | Requisito | Proposta |
|---|---|---|---|
| 21 | CSP da UI permite `script-src 'unsafe-inline'` | RNF-SEG-04 | Remover no build de produção (o Vite não precisa disso em produção) |
| 22 | Electron Fuses não configurados | RNF-SEG-06 | `@electron/fuses` no empacotamento |
| 23 | Sem política de atualização do Electron nem do app | RNF-SEG-07, RF-UPD-* | Renovate/Dependabot + D-04/D-10 |
| 24 | Protocolos externos (`mailto:`) silenciosamente ignorados | RNF-SEG-05 | Diálogo de confirmação |
| 25 | `toggleBlocker` recarrega a aba ativa sem avisar | UX | Manter, mas comunicar no painel |

### Recursos

| # | Problema | Requisito | Proposta |
|---|---|---|---|
| 26 | Nenhuma suspensão de abas; todas as abas mantêm processo vivo | RF-RES-01 | Fase 2 |
| 27 | `broadcast()` envia o estado inteiro a cada evento de carregamento de qualquer aba | RNF-PERF-02 | Debounce e/ou eventos incrementais |
| 28 | Página inicial usa `filter: blur(90px)` em dois elementos e gradientes grandes | RNF-PERF-02, "evitar efeitos visuais caros" | Medir; trocar por imagem estática ou gradiente simples se custar GPU |

## Conclusão

O MVP é uma boa prova de conceito e as escolhas de segurança base estão certas. A recomendação é **evoluir o código existente** (refatorar em camadas na Fase 1) em vez de reescrever do zero, preservando o histórico do Git. Ver D-02 e D-13.

## Situação após a Fase 1 (2026-11-16)

Resolvidos: #1–#10 (camadas, IPC validado, lint, Vitest, CI, constante de layout única, preferências atômicas e versionadas, erros tipados), #11 (README), #12 (`cross-fetch` removido), #14 (UA neutro), #15 (WebRTC), #16 (dicionários), #21 (CSP sem `unsafe-inline` em produção), #23 em parte (Dependabot semanal; política D-04 ainda aberta) e #27 (estado agrupado a cada ~16 ms).

Encontrados ao rodar o app de verdade (Electron sob Xvfb):

| # | Achado | Correção |
|---|---|---|
| 29 | `Alt+←` e `Alt+→` nunca funcionaram: o MVP comparava a tecla com `left`/`right`, mas o Electron informa `ArrowLeft`/`ArrowRight` | Mapa de atalhos em `domain/shortcuts.ts` com teste |
| 30 | Cada nova guia criava uma `WebContentsView` vazia; isso gasta memória e trava o Playwright (que espera todo alvo carregar) | A view nasce só na primeira navegação |
| 31 | A sessão padrão (usada pela UI) tentava baixar dicionários de `redirector.gvt1.com` | `SessionHardening` aplicado também à sessão padrão |
| 32 | O renderer saía sem minificar (670 kB) | `minify: true`: 237 kB |

Continuam abertos: #13 (medir bundle de ícones), #17–#20 (Fase 2), #22 (Fuses, Fase 4), #24–#26, #28 e a pré-busca especulativa, que o Electron não expõe.
