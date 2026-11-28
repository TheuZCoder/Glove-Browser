# FEAT-077 — Silenciar a aba que toca som

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/077-silenciar-aba` |
| **Requisitos** | RF-NAV-14 (novo) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 13 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Com várias abas abertas, um vídeo ou anúncio começa a tocar e o usuário não sabe de qual aba vem o som. Para fazer calar, ele tem que procurar aba por aba, ou fechar a página.

## 2. Objetivo e fora de escopo

**Objetivo:** a aba que toca som mostra um alto-falante. Um clique nele, ou `Ctrl+M` na aba ativa, silencia a aba; outro clique devolve o som. A aba continua silenciada nas próximas páginas dela e quando acorda da suspensão, até o usuário devolver o som.

**Fora de escopo:**
- Silenciar um site para sempre (preferência por site): YAGNI até alguém pedir.
- Volume por aba: o Chromium não oferece pelo Electron.
- Botão no teclado na faixa de abas: a lista de abas só pode ter abas (WCAG 4.1.2, FEAT-030); o teclado usa `Ctrl+M`.

## 3. Histórias de usuário

- Como **pessoa com muitas abas**, quero ver qual delas está tocando e calar só ela com um clique.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma aba com página | A página começa a tocar som | Aparece o alto-falante na aba, e o leitor de tela ouve "Tocando som" | unitário e E2E |
| CA-02 | O alto-falante na aba, ativa ou não | O usuário clica nele | A página daquela aba fica muda e o ícone mostra "silenciada"; outro clique devolve | unitário e E2E |
| CA-03 | A aba ativa | O usuário aperta `Ctrl+M` | Ela silencia ou volta o som | unitário e E2E |
| CA-04 | Uma aba silenciada | Ela é suspensa e depois aberta, ou navega para outra página | Continua silenciada | unitário |
| CA-05 | A aba suspensa | O último aviso do Chromium era "tocando" | Não mostra o alto-falante de som tocando | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O Chromium avisa por evento (`audio-state-changed`) quando a página começa e para de tocar.
2. A aba mostra `Volume2` enquanto toca, e `VolumeX` em vermelho quando está silenciada (mesmo sem tocar, para o usuário lembrar de devolver).
3. O clique chama `tabs:toggle-mute` com o id da aba. `Ctrl+M` age na aba ativa.

**Estados de erro:** id de aba que não existe não faz nada.

**Acessibilidade:** o botão é só para o mouse (`tabIndex=-1`, `aria-hidden`), como o de fechar. O `role="tab"` ganha `aria-description` "Tocando som" ou "Silenciada", e o título do botão anuncia o atalho.

**Textos:** `tabs.mute`, `tabs.unmute`, `tabs.audibleDescription`, `tabs.mutedDescription`.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `shortcuts.ts` | `Ctrl+M` → `toggle-mute` |
| `application` | `tab-record.ts`, `tab-events.ts`, `tab-page.ts`, `tab-loader.ts`, `tab-manager.ts`, `browser-commands.ts` | Estado `audible`/`muted` da aba; a view nova nasce silenciada se a aba estava |
| `infrastructure` | `electron/tab-surface.ts` | `audio-state-changed` e `setAudioMuted` |
| `main/ipc` + `contracts` | `tabs:toggle-mute` (id de aba), `TabState.audible`/`muted` | |
| `ui` | `tabs/TabItem.tsx`, `TabStrip.tsx`, `BrowserChrome.tsx`, `tabs.css` | Alto-falante na aba |

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `tabs:toggle-mute` | id de aba (inteiro ≥ 0, o mesmo esquema de `tabs:close`) | `Result<void>` | entrada inválida |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não; o estado vive na memória da aba |
| Expõe algo novo à página web ou à UI via IPC? | Um canal da UI com id validado pelo roteador, que confere o remetente; nada à página |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Um evento do Chromium só quando o som começa ou para, e um envio de estado coalescido. Nada periódico |
| Algum dado pode ir para log? Qual? | Nenhum |

A aba silenciada que toca continua fora da suspensão, como hoje: o usuário pode querer devolver o som.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-05 | Evento de som, clique por id, aba ativa, acordar da suspensão, id inexistente | `src/main/application/tab-manager.audio.test.ts` |
| CA-03 | `Ctrl+M` → `toggle-mute` | `src/main/domain/shortcuts.test.ts`, `browser-commands.test.ts` |
| CA-01..CA-03 | Página toca um tom; clique e `Ctrl+M` silenciam e devolvem no Electron real | `tests/e2e/tab-audio.spec.ts` |

## 9. Tarefas

- [x] `application` e `infrastructure`: estado e evento de som
- [x] IPC, atalho e UI
- [x] Testes dos critérios de aceite
- [x] Requisito RF-NAV-14, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Qual atalho? | `Ctrl+M` (Firefox) · nenhum (Chrome) | `Ctrl+M`. No macOS, `Cmd+M` minimiza; revisar quando o macOS entrar (D-03) |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] YouTube com duas abas: só a silenciada fica muda
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e testes |
