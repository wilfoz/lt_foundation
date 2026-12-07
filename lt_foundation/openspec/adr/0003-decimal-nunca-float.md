# 0003 — Decimal nunca float para grandezas e valores

- **Status**: Aceita
- **Data**: 2026-12-06

## Contexto

O motor calcula volumes de escavação, cotas, ângulos e quantitativos que alimentam planilhas contratuais. O
`number` de JavaScript é ponto flutuante binário (IEEE-754) e acumula erro em somas e multiplicações
decimais — inaceitável quando a saída precisa de paridade numérica com planilhas de referência.

## Decisão

Toda grandeza física e todo valor de negócio usam aritmética decimal:

- No banco: colunas `NUMERIC(p,s)` (nunca `FLOAT`/`DOUBLE`).
- No código: `Prisma.Decimal` (ou biblioteca decimal equivalente) para persistência e cálculo; `number`
  binário só para índices, contagens discretas e coordenadas de layout sem significado contratual.
- Conversão para `number`/`string` apenas na borda (serialização de DTO, exibição), nunca no meio do cálculo.

## Consequências

- O motor de cálculo é determinístico e reproduz os números das planilhas de referência dentro da tolerância
  declarada.
- Na review, uma grandeza de negócio tipada como `number` ou uma coluna `FLOAT` é violação.
- Testes de domínio cobrem casos de borda (zero, negativo, máximo) com asserts sobre `Decimal`.
