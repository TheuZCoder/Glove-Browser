# BUG-001 — Painel de proteção, avisos e erros ficam escondidos atrás da página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/001-paineis-escondidos-pela-pagina` |
| **Gravidade** | Alta |
| **Requisito/feature afetado** | RF-ADB-06, RF-NAV-09, FEAT-001 (o contador aparece no painel) |
| **Versão onde ocorre** | 0.1.0 / `8f4f6bc` (já existia no MVP) |
| **Autor / data** | Glove · 2026-11-16 |

## 1. Como reproduzir

1. Abrir qualquer página (ex.: uma página local com fundo branco).
2. Clicar no botão "Protegido".
3. Provocar um erro (ex.: `localhost:1`) ou o limite de abas.

**Ambiente:** Linux (Xvfb), build de produção da Fase 1. Afeta todas as plataformas.

## 2. Comportamento esperado × observado

- **Esperado:** o painel de proteção, o aviso de erro de carregamento e o toast aparecem por cima da página.
- **Observado:** só aparecem na nova guia. Com uma página aberta, o painel abre "por baixo" da página e o usuário não vê nada; o mesmo acontece com o aviso "Falha ao carregar" e com o toast de erro.

## 3. Causa raiz

Cada aba é uma `WebContentsView` filha da janela. O Electron sempre desenha views filhas **por cima** do `webContents` da janela, onde a UI React vive. Nenhum `z-index` do CSS da UI consegue ficar acima de uma view nativa. O risco estava listado em `spec/02-arquitetura.md` §9, mas o MVP posicionava esses elementos sobre a área da página.

## 4. Correção

A view da aba só fica na janela quando nada da UI precisa ocupar a área da página. A regra mora no `TabManager` (`syncVisibility`):

| Situação da aba ativa | View na janela? | O que a área da página mostra |
|---|---|---|
| Nova guia | Não | Página de nova guia (UI) |
| Erro de carregamento | Não | Página de erro do Glove (UI), com "Tentar novamente" (início de RF-NAV-09) |
| Algo que cobre a página (diálogo, sugestões, página interna) | Não | Foto da página, capturada no momento da abertura, com o painel por cima |
| Painel da barra aberto (FEAT-075) | Sim, encolhida | A página viva, mais estreita, com o painel na faixa à direita |
| Demais casos | Sim | A página |

- Novo canal IPC `ui:set-overlay` (`boolean` → `{ snapshot: string \| null }`): ao abrir uma sobreposição, o principal captura a página em JPEG, tira a view e devolve a foto; ao fechar, recoloca a view.
- O toast passa a ficar na faixa das abas, que nunca é coberta.
- "Tentar novamente" navega de novo para o endereço que falhou, em vez de recarregar a página de erro interna do Chromium.

> **Atualização 2026-11-27 (FEAT-075, ADR-0019):** os painéis da barra (Proteção, Downloads, Pop-ups) não tiram mais a página da janela: ela encolhe e o painel fica ao lado, para um vídeo não congelar. O canal passou a receber `{ cover, beside }`. O resto desta correção continua valendo para o que cobre a página.

Alternativas descartadas: uma segunda `WebContentsView` transparente para sobreposições (mais um processo de renderização, cerca de 30 MB, e estado duplicado da UI) e encolher a área da página enquanto o painel está aberto (a página "pula").

Arquivos: `application/tab-manager.ts`, `application/ports.ts`, `infrastructure/electron/tab-surface.ts`, `contracts/*`, `ipc` (handler novo), `ui/features/{protection-panel,page-error,toast}`, `ui/shared/use-page-overlay.ts`.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| A view sai da janela com erro, sobreposição ou nova guia e volta quando a situação termina | `src/main/application/tab-manager.test.ts` | Sim (não havia regra de visibilidade) |
| Com uma página aberta, abrir o painel tira a view da janela e mostra a foto; fechar recoloca a view | `tests/e2e/overlay.spec.ts` | Sim |
| Erro de carregamento mostra a página de erro do Glove com a view fora da janela | `tests/e2e/overlay.spec.ts` | Sim |

## 6. Impacto em privacidade, segurança e recursos

- Sem requisição de rede nova.
- A foto da página vai para a UI do navegador, que já é parte confiável do app; nada vai para páginas web nem para o disco.
- Custo: uma captura JPEG (~100–200 kB) por abertura de painel. Nenhum processo novo.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
