# BUG-007 — `navigator.languages` mostra os idiomas do sistema

| Campo | Valor |
|---|---|
| **Status** | Aberto |
| **Branch** | — |
| **Gravidade** | Média (privacidade: traço de digital) |
| **Requisito/feature afetado** | RF-PRV-05 · FEAT-034 (CA-02) |
| **Versão onde ocorre** | 0.1.0 / develop de 2026-12-04 |
| **Autor / data** | Claude · 2026-12-04 |

## 1. Como reproduzir

1. Num sistema com outro idioma além do pt-BR (no Linux, `LANG=C.UTF-8`, como na CI; no Windows, um segundo idioma de exibição).
2. Abrir no Glove uma página que lê `navigator.languages`.

**Ambiente:** Electron 45.5, Linux (CI e local com `LANG=C.UTF-8`). No Windows a CI também falhava no mesmo teste.

## 2. Comportamento esperado × observado

- **Esperado:** `navigator.languages` = `["pt-BR"]`, igual ao `Accept-Language` (FEAT-034, decisão 1).
- **Observado:** `["pt-BR", "c"]` com `LANG=C.UTF-8`. O cabeçalho continua só `pt-BR`.

## 3. Causa raiz

O Electron monta a lista do JS com o idioma do app mais os idiomas preferidos do sistema (`app.getPreferredSystemLanguages()`). O teste de FEAT-034 passava só onde o sistema não tinha idioma configurado.
Conferido: nem `session.setUserAgent(ua, 'pt-BR')` nem `--accept-lang=pt-BR` mudam o `navigator.languages`.

## 4. Correção

Ainda não feita. Precisa de um caminho sem script na página (que é detectável), ou de uma decisão documentada se o único caminho for script.
Enquanto isso, o E2E `tests/e2e/fingerprinting.spec.ts` confere o cabeçalho e o primeiro idioma do JS, e não a lista inteira.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| Voltar a exigir `languages` = `["pt-BR"]` | `tests/e2e/fingerprinting.spec.ts` | Sim (CI Linux e Windows) |

## 6. Impacto em privacidade, segurança e recursos

Privacidade: a lista de idiomas do sistema ajuda a distinguir usuários. Sem impacto em rede, dados gravados ou consumo.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
