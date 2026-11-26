# BUG-003 — Barra de endereço quebra com IP inválido ou caractere partido

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/003-barra-endereco-entrada-quebrada` |
| **Gravidade** | Baixa |
| **Requisito/feature afetado** | RF-NAV-01 · FEAT-008 (buscador) |
| **Versão onde ocorre** | develop até `afee89a` |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Como reproduzir

1. Digite `999.999.999.999` na barra de endereço e tecle Enter.
2. Ou cole um texto que termina no meio de um emoji (meio par UTF-16, como `gato \ud83d`) e tecle Enter.

Achado pelo fuzz da barra de endereço (Fase 7, item 5).

## 2. Comportamento esperado × observado

- **Esperado:** os dois viram uma busca no buscador escolhido.
- **Observado:** nada abre. O IPC devolve "Erro interno do navegador." e o log registra `Glove: erro inesperado em tabs:navigate.`, com um `TypeError: Invalid URL` no primeiro caso e um `URIError: URI malformed` no segundo.

## 3. Causa raiz

`resolveNavigation` contava com o parser de URL e com `encodeURIComponent` sem tratar falhas:
- `999.999.999.999` passa no teste "parece IPv4" (`\d{1,3}` quatro vezes), mas `new URL('https://999.999.999.999')` lança, porque cada parte de um IPv4 vai até 255.
- `encodeURIComponent` lança com metade de um par UTF-16 sozinha.

## 4. Correção

Em `src/main/domain/navigation.ts`:
- O endereço que parece um nome de site só é usado se `isSafeWebUrl` (que já captura o erro do parser) aceitar. Senão, o texto vira busca.
- Antes da busca, as metades soltas de pares UTF-16 viram "�" (U+FFFD), como o Chromium faz ao codificar.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| pesquisa texto com caractere partido ao meio em vez de quebrar | `src/main/domain/navigation.test.ts` | Sim |
| pesquisa o que parece IP mas não é um endereço válido | `src/main/domain/navigation.test.ts` | Sim |

## 6. Impacto em privacidade, segurança e recursos

Nenhum. O texto que antes falhava agora vai para o buscador que o usuário escolheu, como qualquer outra busca.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
