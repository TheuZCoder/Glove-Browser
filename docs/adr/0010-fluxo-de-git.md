# ADR-0010 — Fluxo de branches e commits

**Status:** Proposto
**Data:** 2026-11-16
**Decisão relacionada:** D-18
**Requisitos afetados:** RNF-QUA

## Contexto
As diretrizes citam `main`, `develop`, `feature/*` e `fix/*`, com PR para revisão quando houver equipe. Hoje só existe `main`.

## Decisão (proposta)
- `main`: sempre lançável; recebe merge de `develop` em cada release, com tag `vX.Y.Z`.
- `develop`: integração; alvo padrão dos PRs.
- `feature/<assunto>`, `fix/<assunto>`, `docs/<assunto>`, `chore/<assunto>`: branches curtas a partir de `develop`.
- Commits no padrão Conventional Commits, em português ou inglês (escolher um e manter).
- Proteção de branch em `main` e `develop`: PR obrigatório com CI verde.
- Versionamento SemVer; `CHANGELOG.md` gerado a partir dos commits.

## Consequências
- Criar a branch `develop` e configurar proteção no GitHub (ação do mantenedor).
- Histórico existente em `main` é preservado; nada de reescrita.
