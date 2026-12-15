# BUG-008 — Selo da versão fixo em "BETA 0.1"

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/008-selo-da-versao` |
| **Gravidade** | Baixa |
| **Requisito/feature afetado** | Barra de abas (selo da versão) |
| **Versão onde ocorre** | 0.2.0 / `92db7bc` (develop) |
| **Autor / data** | Claude (homologação da 0.2.0) · 2026-12-15 |

## 1. Como reproduzir

1. Gerar o app com `version: 0.2.0` no package.json.
2. Abrir o Glove e olhar o canto direito da barra de abas.

**Ambiente:** Linux (AppImage 0.2.0 empacotado), também no Windows (o texto é o mesmo).

## 2. Comportamento esperado × observado

- **Esperado:** "BETA 0.2".
- **Observado:** "BETA 0.1".

## 3. Causa raiz

O texto do selo era uma constante em `src/ui/i18n/pt-BR/chrome.ts`, escrita na 0.1.0. Subir a versão no package.json não mexia nele.

## 4. Correção

O build da UI injeta a versão do package.json (`define: __GLOVE_VERSION__` em `electron.vite.config.ts`). `badgeVersion` (`src/ui/features/tabs/badge-version.ts`) reduz para "maior.menor" e o texto passa a ser `versionBadge(versão)`.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| Selo igual a "BETA maior.menor" do package.json | `tests/e2e/version-badge.spec.ts` | Sim |
| Formato maior.menor | `src/ui/features/tabs/badge-version.test.ts` | Não (função nova) |

## 6. Impacto em privacidade, segurança e recursos

Não. Só troca uma constante por outra no build; nada de rede, IPC ou dado gravado.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [x] Teste de regressão incluído na CI
- **Homologado por / data:**
