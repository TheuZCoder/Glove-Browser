# FEAT-032 — Listas e regras personalizadas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/032-listas-personalizadas` |
| **Requisitos** | RF-ADB-07 |
| **Pilar principal** | Privacidade, com controle do usuário |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | ADR-0003 (Ghostery), ADR-0005 (requisições) |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

As listas embutidas não cobrem tudo. Quem quer bloquear um elemento de um site, ou usar uma lista regional, não tinha como fazer isso.

## 2. Objetivo e fora de escopo

**Objetivo:** em Configurações → Bloqueador:
- **Minhas regras:** um campo de texto, uma regra por linha, no formato do Adblock Plus ou do uBlock Origin. Uma regra que o Ghostery não entende é recusada com um erro que diz qual é, e nada muda.
- **Listas a mais:** até 5 endereços `https://`. Cada lista é baixada ao ser adicionada, guardada no disco e baixada de novo uma vez por dia (com o mesmo interruptor das listas embutidas). Numa lista, as linhas que o Ghostery não entende são ignoradas, como nos outros bloqueadores.

**Fora de escopo:**
- Editor com destaque de sintaxe.
- Escolher entre listas sugeridas (catálogo).
- Listas por HTTP: poderiam ser trocadas no caminho.

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma regra válida | o usuário salva | ela passa a bloquear na hora, sem recompilar as listas | unitário e E2E |
| CA-02 | uma regra inválida | o usuário salva | aparece "Regra que o bloqueador não entende: …" e nada é gravado | unitário e E2E |
| CA-03 | um endereço `https://` com regras | o usuário adiciona | a lista é baixada, contada e aplicada | unitário |
| CA-04 | endereço HTTP, página HTML, lista que não baixa, lista acima de 5 MB | o usuário adiciona | recusa com erro claro | unitário e E2E |
| CA-05 | lista com mais de um dia | passa a checagem periódica | é baixada de novo; se falhar, as regras de antes continuam e o log não tem o endereço | unitário |
| CA-06 | o motor embutido é atualizado | chega o motor novo | as regras do usuário entram nele também | revisão |
| CA-07 | o arquivo salvo estragado ou adulterado | o Glove abre | segue sem regras personalizadas | unitário |

## 4. Leveza

- As regras entram no motor com `updateFromDiff` do Ghostery: só a diferença, sem recompilar as listas.
- O texto das regras fica fora do estado que vai para a UI a cada mudança; a seção lê só quando as configurações abrem.
- O download lê a lista aos pedaços e para em 5 MB.

## 5. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `blocker/custom-filters.ts` | linhas de regra, endereço válido, diferença |
| `application` | `custom-filters-service.ts`, `ports.ts` | validar, salvar, baixar, atualizar |
| `infrastructure` | `blocker/ghostery-blocker.ts`, `blocker/download-text.ts`, `storage/json-custom-filters-repository.ts` | aplicar no motor, baixar, `custom-filters.json` |
| `contracts` | `custom-filters.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `filters:get-custom`, `filters:set-rules`, `filters:add-list`, `filters:remove-list` |
| `ui` | `settings/CustomFiltersSection.tsx` | campo de regras e listas |

## 6. Definição de pronto

- [x] Testes unitários do domínio, do serviço, do arquivo e do download
- [x] E2E: regra bloqueia, regra inválida e lista HTTP recusadas
- [x] ADR-0005 atualizado
- [x] Lint, typecheck, Prettier e build limpos
