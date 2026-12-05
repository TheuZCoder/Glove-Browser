# BUG-006 — Vídeo em tela cheia fica abaixo da barra do navegador

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/006-tela-cheia-do-video` |
| **Gravidade** | Média |
| **Requisito/feature afetado** | RF-NAV-16 (novo) · FEAT-075 |
| **Versão onde ocorre** | 0.1.0 / `develop` depois do PR #135 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Como reproduzir

1. Abrir um vídeo (YouTube, ou qualquer página que chame `requestFullscreen()`).
2. Pôr o vídeo em tela cheia.

**Ambiente:** qualquer sistema; conferido no Electron 45.5 com uma `WebContentsView` em `y = 80`.

## 2. Comportamento esperado × observado

- **Esperado:** o vídeo cobre a tela inteira; Esc volta ao normal.
- **Observado:** o botão de tela cheia não faz nada. No teste E2E, `requestFullscreen()` nunca entra em tela cheia. Liberada a permissão, aparece o segundo defeito: a janela vai para tela cheia, mas a página continua no mesmo retângulo, abaixo da barra de abas e de endereço.

## 3. Causa raiz

Duas causas, uma atrás da outra:

1. **Permissão negada.** O `permission-gate.ts` nega toda permissão sem diálogo, e `fullscreen` estava nessa lista. O Chromium pede essa permissão a cada `requestFullscreen()`, então nenhuma página entrava em tela cheia.
2. **Página no lugar errado.** Com `WebContentsView`, o Electron põe a janela em tela cheia quando a página pede, mas não mexe no tamanho da view: quem posiciona as views é o app. O Glove não ouvia `enter-html-full-screen` nem `leave-html-full-screen`, então a view ficava com os limites de sempre (`y = CHROME_HEIGHT`).

## 4. Correção

- `permission-gate.ts`: `fullscreen` passa a ser liberada sem pergunta, como no Chrome e no Firefox. O Chromium continua exigindo um gesto do usuário e, num iframe (vídeo embutido), o atributo `allowfullscreen`.
- `page-bounds.ts`: função pura que dá os limites da página a partir do tamanho da janela, do painel ao lado (FEAT-075) e da tela cheia. Em tela cheia, a página cobre a janela inteira e ignora o painel.
- `tab-surface.ts`: ouve os dois eventos da aba que está na frente e refaz os limites. Se a aba sai da frente em tela cheia (outra aba, Ctrl+T, um painel que cobre a página, a aba fechou), a janela sai da tela cheia e a página recebe `document.exitFullscreen()` num mundo isolado.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| `fullscreen` liberada | `src/main/infrastructure/electron/permission-gate.test.ts` | Sim (era negada) |
| Limites em tela cheia, com e sem painel | `src/main/infrastructure/electron/page-bounds.test.ts` | Sim (a função não existia) |
| A página em tela cheia cobre a janela e volta para baixo da barra | `tests/e2e/fullscreen.spec.ts` | Sim |
| Trocar de aba sai da tela cheia | `tests/e2e/fullscreen.spec.ts` | Sim |

## 6. Impacto em privacidade, segurança e recursos

Nenhuma requisição, dado gravado ou IPC novo. Memória e CPU: só um `setBounds` ao entrar e sair da tela cheia. Segurança: em tela cheia, a página cobre a barra de endereço e poderia desenhar uma barra falsa. É o mesmo risco de todo navegador; o Chromium só deixa entrar com um gesto do usuário e o Electron sai com Esc antes de a página ver a tecla. Diferente do Chrome, o Electron não mostra o aviso "Pressione Esc para sair"; um aviso próprio fica como melhoria futura (exige uma view por cima da página).

## 7. Homologação

- [ ] No Windows, vídeo do YouTube em tela cheia cobre a tela; Esc e o botão do player voltam ao normal
- [ ] Ctrl+Tab em tela cheia sai da tela cheia
- **Homologado por / data:**
