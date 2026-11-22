# FEAT-022 — Zoom por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/022-zoom-por-site` |
| **Requisitos** | RF-NAV-08 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Alguns sites têm letra pequena demais, outros grande demais. Hoje o Glove não tem zoom: o usuário não consegue ler melhor uma página nem mantém o ajuste ao voltar para o site.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+= (ou Ctrl++), Ctrl+- e Ctrl+0 mudam o zoom da aba ativa. O nível vale para o site inteiro, fica lembrado nas janelas normais e aparece num selo na barra de endereço.

**Fora de escopo:**
- Zoom padrão para todos os sites nas configurações.
- Ctrl+roda do mouse e gesto de pinça.
- Zoom só do texto.
- Lista de sites com zoom nas configurações (o selo e o Ctrl+0 já desfazem).

## 3. Histórias de usuário

- Como **usuário**, quero **aumentar a letra de um site e encontrar o mesmo tamanho quando eu voltar**.
- Como **usuário do modo privado**, quero **que o zoom não deixe rastro dos sites que visitei**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página | o usuário aperta Ctrl+= ou Ctrl+- | o zoom anda um passo (25% a 500%) e o selo mostra o valor | unitário e E2E |
| CA-02 | um site com zoom | outra aba ou página do mesmo site abre | ela já abre com o mesmo zoom | unitário e E2E |
| CA-03 | o selo de zoom | o usuário clica nele ou aperta Ctrl+0 | o site volta a 100% e o selo some | E2E |
| CA-04 | uma janela normal | o Glove reinicia | o zoom do site continua o mesmo | unitário |
| CA-05 | uma janela privada | o usuário muda o zoom | nada vai para o disco e o zoom some quando a janela fecha | unitário |
| CA-06 | preferências da versão 8 ou zoom inválido no arquivo | o Glove abre | segue sem zoom guardado, sem erro | unitário |

## 5. Comportamento e interface

1. Passos iguais aos dos outros navegadores: 25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400 e 500%.
2. "Site" é o mesmo do bloqueador (FEAT-002): o domínio sem `www.`.
3. Mudar o zoom aplica a todas as abas da janela no mesmo site.
4. 100% não é guardado: voltar ao normal apaga o site da lista.
5. A lista guarda no máximo 500 sites; o mais antigo sai primeiro.
6. Páginas internas (nova guia, erro) não têm zoom.

**Interface:** selo "125%" na barra de endereço, à esquerda da estrela, só quando o zoom não é 100%. Clicar volta a 100%.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `zoom/site-zoom.ts`, `preferences.ts`, `shortcuts.ts` | passos, lista com limite, preferências v9, atalhos |
| `application` | `tab-manager.ts`, `browser-commands.ts`, `ports.ts` | `zoomActive`, restaurar o zoom ao navegar |
| `infrastructure` | `electron/tab-surface.ts` | `setZoomFactor` |
| `contracts` | `browser-state.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `TabState.zoom`, canal `tabs:reset-zoom` |
| `main` | `index.ts` | preferências nas janelas normais, memória na privada |
| `ui` | `toolbar/AddressBar.tsx` | selo de zoom |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Só os sites com zoom diferente de 100%, em `preferences.json`. No modo privado, fica na memória da janela. |
| Expõe algo novo via IPC? | `tabs:reset-zoom`, sem entrada. |
| Permissão sensível? | Não. |
| Memória/CPU | Um número por aba e um mapa de até 500 sites; nada roda sem o usuário pedir. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04 | passos e lista | `src/main/domain/zoom/site-zoom.test.ts` |
| CA-06 | migração | `src/main/domain/preferences.test.ts` |
| CA-01, CA-02, CA-05 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 | atalhos | `src/main/domain/shortcuts.test.ts` |
| CA-01 a CA-03 | E2E | `tests/e2e/site-zoom.spec.ts` |

## 9. Tarefas

- [x] Passos e lista de sites
- [x] Preferências v9
- [x] Zoom nas abas e atalhos
- [x] Selo na barra
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Guardar por site ou por endereço exato | Por site, como Chrome e Firefox |
| 2 | Zoom no modo privado | Funciona, mas só na memória da janela |

## 11. Homologação

- [ ] Ctrl+= num site real, fechar e abrir o Glove: o site volta com o mesmo zoom
- [ ] Teclado ABNT2: Ctrl+= e Ctrl+- funcionam
- [ ] Janela privada: o zoom não aparece depois numa janela normal

## Histórico

- 2026-11-22: criada e implementada.
