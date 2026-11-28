# Decisões em aberto

**Última revisão:** 2026-11-16

Cada decisão tem opções, uma **recomendação** e o ADR onde ela será registrada. Para decidir, basta responder com o ID e a opção (ex.: "D-02: A, D-07: C"). Decisões sem resposta seguem a recomendação quando a fase correspondente começar, e o ADR passa de `Proposto` para `Aceito`.

Legenda de urgência: 🔴 bloqueia a Fase 1 · 🟡 precisa estar decidida antes da Fase 2 · 🟢 pode esperar.

---

## ✅ Decididas (bloqueavam a Fase 1)

Em 2026-11-16 o mantenedor aceitou todas as recomendações deste bloco: **D-01 A, D-02 A, D-13 A, D-14 B, D-16 A, D-17 A, D-18 (Conventional Commits em português, npm)**. Os ADRs correspondentes estão `Aceito`.

### D-01 — Ordem dos pilares em caso de conflito — ✅ A
- **A.** Segurança > Privacidade > Bloqueador > Recursos. **(recomendado)**
- **B.** Privacidade > Segurança > Bloqueador > Recursos.
- **C.** Outra ordem.

*Por quê:* a instrução "nunca sacrificar isolamento por RAM" já coloca Segurança acima de Recursos. Colocar Segurança acima de Privacidade evita, por exemplo, adiar atualizações do Electron por causa de uma regressão de privacidade. → `spec/00-visao.md`

### D-02 — Base técnica do navegador — ✅ A
- **A.** Electron (o que o MVP já usa). **(recomendado)**
- **B.** Fork do Chromium (como Brave/Ungoogled Chromium).
- **C.** CEF (Chromium Embedded Framework) com C++.

*Trade-off:* A é viável para uma pessoa ou equipe pequena, permite TypeScript/React e segue as recomendações de segurança do Electron citadas no projeto. Limitações: atraso de dias nas correções do Chromium, sem controle de baixo nível de fingerprinting e suporte parcial a extensões. B dá controle total, mas exige compilar o Chromium (horas, máquinas grandes) e rebasear patches a cada 4 semanas. → **ADR-0002**

### D-13 — Evoluir o MVP ou reescrever; arquitetura em camadas — ✅ A
- **A.** Evoluir o MVP existente, refatorando para as camadas `domain / application / infrastructure / ui` com fronteiras checadas por lint. **(recomendado)**
- **B.** Reescrever do zero seguindo a nova estrutura.
- **C.** Evoluir o MVP com organização por funcionalidade, sem camadas formais.

*Por quê A:* o MVP já acerta a segurança base; reescrever joga fora código funcional. Camadas formais atendem diretamente o critério "sem acoplamento entre React, IPC, navegação e mecanismos privilegiados". → **ADR-0004**

### D-14 — Validação dos contratos IPC — ✅ B
- **A.** Zod (o mais popular, ótima inferência de tipos, bundle maior).
- **B.** Valibot (modular, menor bundle, API semelhante). **(recomendado)**
- **C.** Validadores escritos à mão (zero dependência, mais código).

*Por quê B:* validação roda no principal e no preload; Valibot entrega o mesmo modelo do Zod com bundle menor, alinhado ao pilar de recursos. Zod é igualmente aceitável se preferir a comunidade maior. → **ADR-0008**

### D-16 — Ferramenta de build — ✅ A
- **A.** `electron-vite` (um comando para principal, preload e renderer com HMR). **(recomendado)**
- **B.** Manter o atual: `tsc` + `vite` + `concurrently` + `wait-on` + `cross-env`.

*Por quê A:* remove 3 dependências de orquestração e unifica a configuração. → **ADR-0009**

### D-17 — Ferramentas de teste — ✅ A
- **A.** Vitest (unitário/integração) + Playwright `_electron` (E2E). **(recomendado)**
- **B.** `node:test` (atual) + Playwright.
- **C.** Jest + Playwright.

*Por quê A:* Vitest roda TypeScript direto, compartilha a configuração do Vite e é rápido. → **ADR-0009**

### D-18 — Fluxo de Git e gerenciador de pacotes — ✅ decidido
- **Branches: ✅ decidido (2026-11-16).** `main` só recebe versões homologadas via PR de `develop`; todo desenvolvimento em `develop`; `feature/NNN-nome` para coisas novas e `bugfix/NNN-nome` para correções (substitui o `fix/*` das diretrizes). Ver [WORKFLOW.md](WORKFLOW.md).
- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`). **(recomendado)** Idioma das mensagens: **A.** português **(recomendado, já usado)** · **B.** inglês.
- **Pacotes:** **A.** npm (atual, zero atrito). **(recomendado)** · **B.** pnpm (mais rápido, mais rígido com dependências fantasmas).

*Observação:* a branch `develop` já existe; a proteção da `main` é configurada por você em Settings › Rules. → **ADR-0010 (Aceito)**

---

## 🟡 Antes da Fase 2 (privacidade e bloqueio completos)

### D-03 — Plataformas-alvo — ✅ A (escolhida pelo Matheus em 2026-11-22, ver FEAT-026)
- **A.** Windows primeiro; Linux na Fase 4; macOS depois. **(recomendado, mantém o README atual)**
- **B.** Windows + Linux desde o início.
- **C.** As três desde o início.

*Custo:* macOS exige conta de desenvolvedor Apple (US$ 99/ano) para assinar e notarizar. Windows sem assinatura mostra alerta do SmartScreen.

### D-04 — Política de atualização do Electron
- **A.** Sempre a última versão estável; atualizar em até 7 dias após correção de segurança do Chromium; Renovate abre PRs automaticamente. **(recomendado)**
- **B.** Atualizar só a cada versão principal (a cada 8 semanas).

### D-05 — Origem e atualização das listas de filtros — ✅ B (aceito com o FEAT-003)
- **A.** Listas pré-compiladas da Ghostery baixadas do CDN deles, com cache local (atual).
- **B.** Lista embutida no instalador + atualização periódica a partir do CDN da Ghostery, desativável. **(recomendado)**
- **C.** Somente listas embutidas, atualizadas a cada release do Glove (zero requisições extras).

*Por quê B:* protege já no primeiro uso sem rede, e a atualização periódica mantém a eficácia. A requisição ao CDN é documentada no ADR-0005 e o usuário pode desligar. → **ADR-0003, ADR-0005**

### D-06 — Motor de bloqueio — ✅ A (aceito ao iniciar a Fase 2)
- **A.** `@ghostery/adblocker-electron` (MPL-2.0, já integrado). **(recomendado)**
- **B.** `adblock-rust` da Brave via módulo nativo (mais rápido, mas exige compilar binário nativo por plataforma).

→ **ADR-0003**

### D-07 — Buscador padrão — ✅ B (aceito ao iniciar o FEAT-008)
- **A.** DuckDuckGo fixo como padrão, com opção de trocar. **(atual)**
- **B.** Tela de escolha no primeiro uso (DuckDuckGo, Brave Search, Startpage, Mojeek, Google). **(recomendado)**
- **C.** Brave Search como padrão.

*Por quê B:* respeita a escolha do usuário sem acordo comercial implícito; não exige conta nem requisição extra.

### D-09 — Como bloquear cookies de terceiros — ✅ B (aceito em 2026-11-17, depois do spike)
O Electron não expõe a opção nativa do Chrome. Opções:
- **A.** Interceptar em `webRequest`: remover `Cookie` de requisições de terceiros e `Set-Cookie` de respostas de terceiros, com lista de exceções para login (OAuth). **(recomendado para começar)**
- **B.** Ativar flags do Chromium por linha de comando (ex.: particionamento de armazenamento/CHIPS), se disponíveis na versão do Electron; precisa de pesquisa por versão.
- **C.** Não bloquear na 1.0, apenas os rastreadores via listas.

*Risco de A:* pode quebrar logins integrados; precisa de testes com sites reais. Uma tarefa de pesquisa (spike) na Fase 2 confirma a viabilidade de B.

*Resultado do spike (2026-11-17):* a opção `--test-third-party-cookie-phaseout` bloqueia envio e gravação no Electron 45; A não cobre `document.cookie` em iframes. Detalhes no [ADR-0011](adr/0011-cookies-de-terceiros.md).

### D-20 — Persistência na janela normal — ✅ B (aceito no FEAT-046, 2026-11-26)
- **A.** Cookies e dados persistem entre execuções (como Chrome); limpeza manual.
- **B.** Persistem, mas com opção "limpar ao sair" por site ou global. **(escolhida: opção desligada por padrão, com lista de sites mantidos → [FEAT-046](spec/features/046-limpar-ao-sair.md))**
- **C.** Tudo é apagado ao sair por padrão (máxima privacidade, mais logins repetidos).

### D-21 — Valores iniciais dos perfis de recursos — ✅ Equilíbrio como padrão (aceito ao iniciar o FEAT-007)
| Perfil | Suspender aba inativa após | Proposta |
|---|---|---|
| Economia | 5 min | |
| Equilíbrio (padrão) | 30 min | **(recomendado)** |
| Desempenho | Nunca (só sob pressão de memória) | |

Valores serão recalibrados com o benchmark da Fase 1. → **ADR-0007**

---

## 🟢 Podem esperar

### D-08 — Armazenamento de histórico e favoritos (Fase 3) — ✅ B (aceito em 2026-11-21, ver ADR-0012)
- **A.** SQLite via `better-sqlite3` (busca rápida, módulo nativo a recompilar para cada Electron). **(recomendado)**
- **B.** SQLite via `node:sqlite` embutido no Node (sem módulo nativo; depende da versão do Node no Electron e ainda é marcado como experimental em algumas versões).
- **C.** Arquivos JSON (simples, lento com muitos registros).

*Por quê B:* nada a compilar para cada Electron e plataforma; o acesso fica atrás de uma porta, então trocar depois é barato.

### D-10 — Atualização automática do app (Fase 4) — ✅ A (aceito em 2026-11-22, ver FEAT-027)
- **A.** `electron-updater` com releases do GitHub; checagem ao iniciar e a cada 24 h; sem ID do usuário; desativável. **(recomendado)**
- **B.** Só notificar que há versão nova; download manual.
- **C.** Sem checagem; o usuário acompanha os releases.

### D-11 — Nível de resistência a fingerprinting (Fase 5) — ✅ A (escolhida pelo Matheus em 2026-11-23)
- **A.** Básico: UA neutro, WebRTC, fontes e idiomas padronizados. **(recomendado para 1.0)**
- **B.** Intermediário: aleatorizar canvas/WebGL/áudio por site (como a Brave), via scripts injetados no mundo principal.
- **C.** Avançado: uniformizar tudo como o Tor Browser (inviável de garantir no Electron).

### D-12 — Extensões
- **A.** Sem suporte a extensões na 1.0. **(recomendado)**
- **B.** Suporte parcial via `session.extensions` / `electron-chrome-extensions` para uma lista curta (ex.: gerenciador de senhas).

### D-15 — Idiomas
- **A.** pt-BR na 1.0, estrutura pronta para inglês. **(recomendado)**
- **B.** pt-BR e inglês desde o início.

### D-19 — Proteção de IP / caminho para o anonimato (Fase 5) — ✅ A (escolhida pelo Matheus em 2026-11-23, etapa 1 em FEAT-033)
- **A.** Etapa 1: proxy SOCKS5/HTTP configurável por janela. Etapa 2: "janela Tor" que inicia um processo `tor` empacotado e usa partição própria em memória. **(recomendado)**
- **B.** Integrar uma VPN de terceiros (exige parceria e confiança em outra empresa).
- **C.** Não oferecer proteção de IP; recomendar o Tor Browser.

*Importante:* mesmo com Tor, o Glove não terá o nível de anonimato do Tor Browser (ver `spec/04-modelo-de-ameacas.md`). → **ADR-0006**
