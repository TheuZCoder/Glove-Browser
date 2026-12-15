<p align="center">
  <img src="build/icon.svg" alt="Ícone do Glove Browser" width="120" height="120">
</p>

<h1 align="center">Glove Browser</h1>

<p align="center">
  Um navegador leve, discreto e privado por padrão, baseado no Chromium.<br>
  Sem conta, sem telemetria e com bloqueador de anúncios embutido.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-blue"></a>
  <img alt="Versão 0.2.0" src="https://img.shields.io/badge/vers%C3%A3o-0.2.0-orange">
  <img alt="Plataformas: Windows e Linux" src="https://img.shields.io/badge/plataformas-Windows%20%7C%20Linux-lightgrey">
  <img alt="Estado: experimental" src="https://img.shields.io/badge/estado-experimental-yellow">
</p>

> [!WARNING]
> O Glove ainda é **experimental**. Os instaladores não são assinados e o código não passou por auditoria externa. Não use o Glove para operações sensíveis antes da versão 1.0.

## Sumário

- [Por que o Glove](#por-que-o-glove)
- [Recursos](#recursos)
- [O que o Glove envia pela rede](#o-que-o-glove-envia-pela-rede)
- [Instalar e compilar](#instalar-e-compilar)
- [Desenvolvimento](#desenvolvimento)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Documentação](#documentação)
- [Como contribuir](#como-contribuir)
- [Segurança](#segurança)
- [Licença](#licença)
- [In English](#in-english)

## Por que o Glove

O Glove nasceu de quatro pilares. Cada decisão do projeto passa por eles.

1. **Privacidade e anonimato.** Nada de telemetria comportamental, conta ou histórico enviado para servidores. Proteção contra rastreadores, isolamento de dados entre sites, janela privada que não guarda nada e, para quem precisa de mais, proxy por janela e uma janela Tor.
2. **Consumo mínimo de recursos.** Abas inativas são suspensas, o trabalho em segundo plano é limitado e não há serviços residentes. O usuário escolhe entre os perfis Economia, Equilíbrio e Desempenho, e no notebook fora da tomada o Equilíbrio passa sozinho para as regras do Economia. O isolamento de segurança nunca é sacrificado para economizar alguns megabytes.
3. **Bloqueador de anúncios embutido.** Funciona sem instalar extensão, com o motor do [Ghostery](https://github.com/ghostery/adblocker). Bloqueia anúncios e rastreadores, mostra quantos bloqueios aconteceram e aceita exceções por site.
4. **Segurança.** Páginas isoladas do sistema, permissões sensíveis só com autorização e as recomendações de segurança do Electron aplicadas e revisadas item a item.

## Recursos

**Proteção**
- Bloqueio de anúncios e rastreadores com listas embutidas no instalador e atualização diária que pode ser desligada.
- Contador de bloqueios por aba, separado em anúncios e rastreadores, e exceções por site.
- Avisos de cookies escondidos sem clicar em "aceitar" nos sites cobertos pela lista do uBlock Origin.
- Listas e regras de filtro personalizadas.
- Bloqueio de cookies de terceiros, remoção de parâmetros de rastreio dos links, Referer só com a origem entre sites e o sinal Global Privacy Control ("não venda meus dados") em todo pedido.
- HTTPS por padrão, com aviso antes de abrir uma página HTTP.
- Resistência básica a fingerprinting e um detector que aprende quais scripts medem o seu aparelho.
- DNS sobre HTTPS opcional (Quad9, Mullvad, Cloudflare ou um servidor próprio).
- Proxy SOCKS5 ou HTTP por janela e janela Tor com o binário oficial do Tor Project.

**Recursos que outros navegadores não têm**
- **O que o Glove enviou:** a lista de cada pedido feito pelo próprio navegador, conferida com a lista fechada do [ADR-0005](docs/adr/0005-zero-telemetria-e-requisicoes-documentadas.md).
- **Quem te segue:** um recibo de cada página e os domínios que apareceram em vários sites na semana.
- **Escudo de formulário:** o e-mail e a senha digitados não vão para outro site antes de você enviar o formulário.
- **Cortar a rede da aba** (`Ctrl+Shift+X`): a página continua aberta sem falar com a internet.
- **Aba fóssil:** a aba suspensa mostra o texto dela sem recarregar.
- **Orçamento de CPU por site:** o site que abusa da CPU fica mais lento e avisa.
- **Dieta de página:** no perfil Economia, páginas pesadas param de baixar vídeos e fontes até você liberar.
- **Modo cofre por site:** sem terceiros, sem histórico e fora das capturas de tela.
- **Links de fora em quarentena:** o link vindo do e-mail ou do chat abre primeiro numa janela privada.
- **Modo tela compartilhada** (`Alt+Shift+P`): esconde abas, sugestões, histórico e downloads durante uma reunião.
- **Diário de permissões:** quando cada site usou câmera, microfone e as outras permissões, e por quanto tempo.
- **Controle virtual:** jogos na nuvem que só aceitam controle (como o Xbox Cloud Gaming) funcionam com mouse e teclado, só nos sites que você ligar, com teclas e sensibilidade ajustáveis.

**Navegação**
- Abas com reordenação, reabrir aba fechada, restaurar sessão e buscar na página. A aba que toca som mostra um alto-falante, e um clique (ou `Ctrl+M`) a silencia. Vídeo e áudio com som só começam depois de um clique na página.
- Histórico e favoritos locais (com pastas, importação de outros navegadores e HTML), sugestões locais na barra de endereço e gerenciador de downloads.
- Diálogo de permissões com "uma vez / sempre / bloquear", indicador de câmera e microfone e bloqueio de pop-ups.
- Zoom por site, páginas de erro próprias e recuperação de abas que caíram.
- Gerenciador de tarefas (`Shift+Esc`), limpar dados de navegação e "limpar ao sair".
- Tema claro, escuro ou do sistema, com opção de escurecer os sites.
- Atualização automática sem identificar o usuário, que pode ser desligada.

<details>
<summary><b>Atalhos de teclado</b></summary>

| Atalho | Ação |
|---|---|
| `Ctrl+T` / `Ctrl+W` | Nova aba / fechar aba |
| `Ctrl+Shift+T` | Reabrir a última aba fechada |
| `Ctrl+Shift+N` | Nova janela privada |
| `Ctrl+L` / `Alt+D` / `F6` | Ir para a barra de endereço |
| `Ctrl+R` | Recarregar |
| `Alt+←` / `Alt+→` | Voltar / avançar |
| `Ctrl+F` | Buscar na página |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Próxima aba / aba anterior |
| `Ctrl+Shift+PgDn` / `Ctrl+Shift+PgUp` | Mover a aba para a direita / esquerda |
| `Ctrl+H` | Histórico |
| `Ctrl+J` | Downloads |
| `Ctrl+Shift+Delete` | Limpar dados de navegação |
| `Ctrl+D` / `Ctrl+Shift+O` | Favoritar / abrir favoritos |
| `Ctrl+Shift+B` | Mostrar ou esconder a barra de favoritos |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | Zoom |
| `Shift+Esc` | Gerenciador de tarefas |
| `Ctrl+M` | Silenciar ou devolver o som da aba |
| `Ctrl+Shift+X` | Cortar ou devolver a rede da aba |
| `Alt+Shift+P` | Modo tela compartilhada |

No macOS, `Ctrl` vira `Cmd`.
</details>

## O que o Glove envia pela rede

Sem ação sua, o Glove só faz os pedidos listados no [ADR-0005](docs/adr/0005-zero-telemetria-e-requisicoes-documentadas.md), e todos podem ser desligados:

| Pedido | Para onde | Quando |
|---|---|---|
| Atualizar as listas de filtros | `raw.githubusercontent.com` (repositório público do Ghostery) | No máximo uma vez por dia |
| Baixar listas personalizadas | Só os endereços que você adicionou | Ao adicionar e no máximo uma vez por dia |
| Verificar atualização do Glove | Releases deste repositório no GitHub | Ao abrir e a cada 24 h, só no app instalado |
| Conectar à rede Tor | Relays escolhidos pelo `tor` oficial | Só com uma janela Tor aberta |
| DNS sobre HTTPS | Só o servidor que você escolheu | Desligado por padrão |

Um teste automatizado ([FEAT-039](docs/spec/features/039-teste-de-privacidade.md)) abre o navegador, registra todo o tráfego e falha se aparecer qualquer pedido fora dessa lista. Dentro do app, a página "O que o Glove enviou" mostra os mesmos pedidos para você conferir.

## Instalar e compilar

Ainda não há versão publicada em Releases. Por enquanto, gere o instalador a partir do código.

**Requisitos**
- [Node.js](https://nodejs.org/) **22 ou mais novo**, com npm.
- [Git](https://git-scm.com/). No Windows, o Git para Windows já traz o `gpg` usado para conferir a assinatura do Tor.
- Windows 10/11 ou Linux x64. O macOS está planejado para depois.
- Acesso à internet na primeira compilação: o build baixa as listas de filtros e o pacote oficial do Tor (de `torproject.org`, com a assinatura conferida).

**Passo a passo**

```bash
git clone https://github.com/TheuZCoder/Glove-Browser.git
cd Glove-Browser
npm install            # instala as dependências e baixa o Electron

npm run dist:win       # Windows: instalador .exe em release/
npm run dist:linux     # Linux: AppImage e .deb em release/
npm run smoke          # opcional: abre o app gerado e confere que carrega uma página
```

Os instaladores ainda **não são assinados**. No Windows, o SmartScreen vai pedir confirmação na primeira execução.

## Desenvolvimento

```bash
npm run dev            # app em modo desenvolvimento, com recarga da interface
npm run build          # build de produção em out/
npm start              # abre o build de produção
npm run filters:build  # gera as listas de filtros embutidas (precisa de rede)
npm run tor:fetch      # baixa o tor oficial para resources/tor/ (precisa de rede)
```

**Qualidade.** Um PR só é mesclado com tudo verde:

```bash
npm run check          # Prettier, ESLint, TypeScript e testes com cobertura, sem alterar arquivos
npm run lint           # ESLint strict-type-checked e fronteiras entre camadas
npm run typecheck      # TypeScript strict nos projetos node e web
npm test               # testes unitários e de integração (Vitest)
npm run test:e2e       # build e testes no Electron real (Playwright). No Linux sem tela: xvfb-run -a
npm run format         # formata o código com Prettier
npm run benchmark      # memória, CPU e tempo de partida; ver docs/benchmarks/
```

Leveza é um requisito, não um detalhe: mudanças que mexem com memória ou CPU são medidas com `npm run benchmark` contra a [linha de base](docs/benchmarks/README.md).

## Estrutura do projeto

```
src/
  main/                 # processo principal, o único com privilégios
    index.ts            # ponto de entrada
    composition/        # monta serviços, sessões, janelas e handlers IPC
    domain/             # regras puras: navegação, atalhos, preferências, suspensão
    application/        # casos de uso e portas: TabManager, BlockerService, ...
    infrastructure/     # adaptadores: Electron, Ghostery, SQLite, arquivos, tor
    ipc/                # roteador IPC: remetente, validação, Result
  preload/              # expõe window.glove à interface, a partir do contrato
  contracts/            # canais, tipos e esquemas IPC compartilhados
  ui/                   # React: app/, features/, shared/, i18n/
config/                 # CSP da interface e pacote do tor
build/                  # ícones e script do instalador
scripts/                # geração das listas de filtros e download do tor
tests/                  # e2e, privacidade, benchmark e smoke
docs/                   # especificações, ADRs, benchmarks e fluxo de trabalho
```

A interface não acessa nada privilegiado: tudo passa por IPC validado. As regras de dependência entre camadas estão em [docs/spec/02-arquitetura.md](docs/spec/02-arquitetura.md) e o ESLint as verifica.

## Documentação

O projeto segue **Spec-Driven Development**: nenhuma funcionalidade é implementada antes de ter uma especificação com critérios de aceite.

| Documento | Conteúdo |
|---|---|
| [docs/README.md](docs/README.md) | Mapa de toda a documentação |
| [docs/spec/00-visao.md](docs/spec/00-visao.md) | Visão, pilares, objetivos e não objetivos |
| [docs/spec/01-requisitos.md](docs/spec/01-requisitos.md) | Requisitos com IDs e critérios de aceite |
| [docs/spec/02-arquitetura.md](docs/spec/02-arquitetura.md) | Processos, camadas e contratos IPC |
| [docs/spec/04-modelo-de-ameacas.md](docs/spec/04-modelo-de-ameacas.md) | Ativos, adversários e ameaças |
| [docs/spec/features/](docs/spec/features/) | Uma especificação por funcionalidade |
| [docs/adr/](docs/adr/) | Decisões de arquitetura (ADRs) |
| [docs/WORKFLOW.md](docs/WORKFLOW.md) e [docs/CONVENCOES.md](docs/CONVENCOES.md) | Como trabalhar e como escrever o código |
| [TODO.md](TODO.md) | Plano em fases e o que falta |

## Como contribuir

Contribuições são bem-vindas. O fluxo completo está em [docs/WORKFLOW.md](docs/WORKFLOW.md); o resumo:

1. **Comece pela spec.** Copie [`docs/spec/features/_TEMPLATE.md`](docs/spec/features/_TEMPLATE.md) (ou o [template de bug](docs/spec/bugs/_TEMPLATE.md)) e descreva o comportamento esperado com critérios de aceite.
2. **Crie a branch a partir de `develop`:** `feature/NNN-nome` para algo novo, `bugfix/NNN-nome` para correções, `docs/nome` e `chore/nome` para documentação e manutenção.
3. **Commits em [Conventional Commits](https://www.conventionalcommits.org/pt-br/)**, como `feat(blocker): ...` ou `fix(tabs): ...`.
4. **Abra o PR para `develop`.** A `main` só recebe versões homologadas, vindas da `develop`.
5. **Antes de pedir revisão,** rode `npm run check` e os testes E2E relevantes e preencha o [checklist do PR](.github/pull_request_template.md).

Algumas regras do projeto:
- TypeScript strict, sem `any` sem justificativa e sem exceção silenciosa.
- A interface (React) não contém regra de negócio nem acesso privilegiado.
- Nenhum pedido de rede automático novo sem atualizar o ADR-0005.
- Nenhuma regressão de memória, CPU, segurança ou privacidade sem decisão documentada.
- Dependência nova só depois de avaliar manutenção, licença, tamanho e segurança.
- Decisões significativas viram um ADR curto em [docs/adr/](docs/adr/).

## Segurança

Encontrou uma vulnerabilidade? **Não abra uma issue pública.** Use o relato privado do GitHub, na aba **Security** deste repositório ("Report a vulnerability"), para que a falha possa ser corrigida antes de ser divulgada.

O modelo de ameaças está em [docs/spec/04-modelo-de-ameacas.md](docs/spec/04-modelo-de-ameacas.md) e a revisão do checklist de segurança do Electron no [ADR-0013](docs/adr/0013-checklist-de-seguranca-do-electron.md).

**Limitações conhecidas**
- O bloqueador não garante 100%, principalmente com anúncios servidos pelo próprio site.
- A resistência a fingerprinting é básica. Para anonimato forte, o Tor Browser continua sendo a referência.
- Instaladores sem assinatura de código e sem auditoria externa.

## Licença

O código do Glove está sob a [licença MIT](LICENSE).

As dependências têm licenças próprias: o Ghostery Adblocker usa **MPL-2.0**, e o Electron, o Chromium e as demais bibliotecas têm seus avisos. O app instalado inclui os avisos de licença de terceiros ([FEAT-028](docs/spec/features/028-avisos-de-licenca.md)). "Chromium" e "Tor" são marcas de seus respectivos donos; o Glove não é afiliado a eles.

## In English

**Glove Browser** is a lightweight, privacy-first desktop browser built on Chromium (via Electron). It has no accounts and no telemetry, ships with a built-in ad and tracker blocker (Ghostery engine), suspends idle tabs to save memory, and offers per-window proxies, a Tor window and optional DNS over HTTPS. It is **experimental** and currently available for Windows and Linux, built from source:

```bash
git clone https://github.com/TheuZCoder/Glove-Browser.git
cd Glove-Browser && npm install
npm run dist:win   # or: npm run dist:linux
```

Requires Node.js 22+ and Git. The documentation and code comments are in Brazilian Portuguese. Contributions follow the workflow in [docs/WORKFLOW.md](docs/WORKFLOW.md) (branch from `develop`, PR back to `develop`). Licensed under [MIT](LICENSE).
