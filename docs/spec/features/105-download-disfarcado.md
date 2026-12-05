# FEAT-105 — Aviso de download disfarçado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/105-download-disfarcado` |
| **Requisitos** | RF-DAT-09 (novo), RF-DAT-03 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 19 (item 5 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

O golpe mais comum de anexo e download falso é um programa com cara de documento: `fatura.pdf.exe` (o Windows esconde a última extensão por padrão) ou `fatura‮fdp.exe`, que um caractere invisível mostra como `fatura` + `exe.pdf`. O Glove salvava sem dizer nada.

## 2. Objetivo e fora de escopo

**Objetivo:** antes de continuar o download, o Glove confere o nome e a origem. Pausa e pergunta quando:
- a última extensão é de programa ou script e a anterior é de documento ou mídia (`.pdf.exe`, `.jpg.scr`);
- o nome tem um caractere que inverte ou isola a direção do texto (U+202A..U+202E, U+2066..U+2069, U+200E, U+200F, U+061C);
- é um programa vindo por HTTP, sem cadeado.

O diálogo do sistema mostra o motivo e o nome real; "Cancelar" é o padrão (Enter e Esc). O caractere de direção sai do nome salvo, que passa a mostrar a extensão real.

**Fora de escopo:**
- Reputação de arquivos ou listas na nuvem (como o Safe Browsing): exigiriam mandar o arquivo ou o endereço para um servidor.
- Avisar todo programa vindo por HTTPS: seria um aviso a cada instalador legítimo, e o usuário aprenderia a ignorar.

## 4. Critérios de aceite

- **CA-01** — `fatura.pdf.exe`, `FOTO.JPG.scr` e `contrato.docx .bat` avisam; `app-1.2.3.exe` e `backup.tar.gz` não.
- **CA-02** — Nome com caractere de direção avisa, qualquer que seja a extensão, e é salvo sem o caractere.
- **CA-03** — Programa por HTTP avisa; o mesmo por HTTPS, não.
- **CA-04** — Documentos (mesmo por HTTP) não avisam.
- **CA-05** — O download fica pausado até a resposta; "Cancelar" (ou falha do diálogo) cancela, "Salvar mesmo assim" continua.

## 6. Design técnico

- `domain/downloads/disguised-download.ts`: `downloadWarningOf(nome sugerido, endereço)` e `withoutDirectionControls`, puras.
- `domain/downloads/safe-file-name.ts`: o nome salvo também perde os caracteres de direção.
- `infrastructure/electron/download-tracker.ts`: no `will-download`, com aviso, `pause()` e pergunta; a resposta faz `resume()` ou `cancel()`. A pergunta é injetável (`confirmRisky`) para os testes.
- `infrastructure/electron/download-warning-dialog.ts`: `dialog.showMessageBox` preso à janela da aba.

## 7. Privacidade, segurança e recursos

- **Privacidade:** nada sai do computador; a regra olha só o nome e o esquema do endereço.
- **Memória/CPU:** zero; duas expressões regulares por download.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01 a CA-04 | `domain/downloads/disguised-download.test.ts` |
| Unitário | CA-02 (nome salvo), CA-05 | `infrastructure/electron/download-tracker.test.ts` |

O diálogo do sistema não abre sob o Playwright sem travar o teste; o caminho até ele é coberto pelos unitários, e o diálogo fica na homologação.

## 11. Homologação

- [ ] No Windows, baixar um arquivo chamado `teste.pdf.exe` (um servidor local serve) e conferir o aviso, o "Cancelar" e o "Salvar mesmo assim"
- **Homologado por / data:**

## Histórico

- 2026-11-29 — Implementado a pedido do Matheus (item 5 da 3ª rodada).
