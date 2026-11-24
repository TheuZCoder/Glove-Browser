# ADR-0002 — Usar Electron como base técnica

**Status:** Aceito (decidido pelo mantenedor em 2026-11-16)
**Data:** 2026-11-16
**Decisão relacionada:** D-02
**Requisitos afetados:** todos; especialmente RNF-SEG-07, RF-PRV-11, RF-ADB-*

## Contexto
O Glove precisa do motor Chromium. O MVP 0.1 já usa Electron 45 com `WebContentsView`. O time é pequeno e escreve TypeScript/React.

## Opções consideradas
1. **Electron** — Chromium + Node prontos, atualizações a cada 8 semanas com backports de segurança, documentação de segurança madura, TypeScript ponta a ponta. Contras: atrasa alguns dias em correções do Chromium; não expõe recursos internos (Safe Browsing, cookies de terceiros nativos, anti-fingerprinting de baixo nível); extensões só parcialmente; cada janela carrega também o runtime Node no processo principal.
2. **Fork do Chromium** (modelo Brave/Ungoogled) — controle total do motor e das proteções de privacidade. Contras: build de várias horas em máquina com 32+ GB de RAM, rebase de patches a cada versão, equipe C++ dedicada. Inviável no estágio atual.
3. **CEF** — mais leve que um fork, controle maior que o Electron. Contras: C++, comunidade menor, ferramentas de UI e empacotamento a construir.

## Decisão
Usar Electron, sempre na última versão estável suportada, e encapsular toda API do Electron na camada `infrastructure/electron` para que uma migração futura (ex.: CEF) troque adaptadores, não regras de negócio.

## Consequências
- Promessas de privacidade limitadas ao que o Electron permite; documentadas em `spec/04-modelo-de-ameacas.md`.
- Política de atualização rápida obrigatória (D-04, RNF-SEG-07).
- Fuses e checklist de segurança do Electron passam a ser requisitos (RNF-SEG-06, RNF-SEG-09).
