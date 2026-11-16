# ADR-0010 — Fluxo de branches e commits

**Status:** Aceito (fluxo de branches decidido pelo mantenedor em 2026-11-16)
**Data:** 2026-11-16
**Decisão relacionada:** D-18
**Requisitos afetados:** RNF-QUA

## Contexto
As diretrizes do projeto citavam `main`, `develop`, `feature/*` e `fix/*`, com PR para revisão quando houver equipe. Em 2026-11-16 o mantenedor pediu: todo desenvolvimento em `develop`, `main` só depois da homologação, push direto na `main` bloqueado, `feature/*` para coisas novas e **`bugfix/*`** para correções (substitui o `fix/*` das diretrizes).

## Decisão
- `main`: somente versões homologadas; recebe PR de `develop` em cada release, com tag `vX.Y.Z`. Push direto bloqueado por ruleset.
- `develop`: integração; alvo padrão de todos os PRs.
- `feature/NNN-nome`: funcionalidade nova, a partir de `develop`, ligada à spec `docs/spec/features/NNN-nome.md`.
- `bugfix/NNN-nome`: correção de bug, a partir de `develop`, ligada a `docs/spec/bugs/BUG-NNN-nome.md`.
- `hotfix/nome`: só para correção crítica já lançada; sai da `main` e volta para `main` e `develop`.
- `docs/nome` e `chore/nome`: documentação e manutenção sem mudança de comportamento.
- Commits no padrão Conventional Commits (tipos e escopos em `docs/WORKFLOW.md`). Mensagens em português (D-18, decidido em 2026-11-16). Gerenciador de pacotes: npm.
- Versionamento SemVer; `CHANGELOG.md` gerado a partir dos commits (Fase 4).

O passo a passo completo está em [docs/WORKFLOW.md](../WORKFLOW.md).

## Consequências
- Branch `develop` criada em 2026-11-16 a partir da `main`.
- Proteção da `main` (e opcionalmente da `develop`) via ruleset é configurada pelo mantenedor em Settings › Rules; quando a CI existir, exigir checks verdes.
- PRs que não seguem a convenção de nome de branch devem ser renomeados antes da revisão.
- Histórico existente em `main` é preservado; nada de reescrita.
