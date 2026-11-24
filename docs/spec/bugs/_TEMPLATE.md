<!--
  TEMPLATE DE CORREÇÃO DE BUG — Glove Browser
  Como usar:
    1. Copie para docs/spec/bugs/BUG-NNN-descricao-curta.md
    2. Abra a branch bugfix/NNN-descricao-curta a partir de develop.
    3. Primeiro escreva o teste que reproduz o bug (ele deve falhar), depois corrija.
  Bugs triviais (erro de digitação, ajuste de CSS sem impacto) podem dispensar este arquivo:
  basta descrever no PR. Na dúvida, crie o arquivo.
  Guia completo: docs/WORKFLOW.md
-->

# BUG-NNN — Descrição curta do problema

| Campo | Valor |
|---|---|
| **Status** | Aberto · Em correção · Em homologação · Corrigido |
| **Branch** | `bugfix/NNN-descricao-curta` |
| **Gravidade** | Crítica (segurança/privacidade/perda de dados) · Alta · Média · Baixa |
| **Requisito/feature afetado** | RF-XXX-NN · FEAT-NNN |
| **Versão onde ocorre** | 0.x.y / commit |
| **Autor / data** | Nome · AAAA-MM-DD |

## 1. Como reproduzir

1.
2.

**Ambiente:** sistema operacional, versão do Glove.

## 2. Comportamento esperado × observado

- **Esperado:**
- **Observado:**

## 3. Causa raiz

<!-- Preencher depois da investigação. Por que aconteceu, não só onde. -->

## 4. Correção

<!-- O que muda e por que essa é a menor correção segura. Arquivos tocados. -->

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| | | Sim |

## 6. Impacto em privacidade, segurança e recursos

<!-- A correção altera requisições de rede, dados gravados, IPC ou consumo? "Não" também é resposta. -->

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
