# Architecture Decision Records (ADR)

Decisões arquiteturais com efeito duradouro no projeto. Uma ADR registra **uma** decisão: o contexto que a
motivou, a decisão em si e as consequências. ADRs são imutáveis depois de aceitas — uma nova decisão que
revoga outra entra como uma nova ADR que marca a anterior como _Substituída_.

## Formato

```markdown
# NNNN — Título curto no imperativo

- **Status**: Proposta | Aceita | Substituída por ADR-XXXX
- **Data**: AAAA-MM-DD

## Contexto

O que força a decisão (restrições, specs, trade-offs).

## Decisão

O que foi decidido, em voz ativa.

## Consequências

O que passa a valer — positivo e negativo — e o que o agente deve verificar na Definition of Done.
```

## Índice

| ADR                                                | Título                                                 | Status |
| -------------------------------------------------- | ------------------------------------------------------ | ------ |
| [0001](0001-decisoes-em-adr.md)                    | Registrar decisões arquiteturais em ADR                | Aceita |
| [0002](0002-arquitetura-hexagonal-por-contexto.md) | Clean Architecture + Hexagonal por bounded context     | Aceita |
| [0003](0003-decimal-nunca-float.md)                | Decimal nunca float para grandezas e valores           | Aceita |
| [0004](0004-validacao-humana-obrigatoria.md)       | Validação humana obrigatória de dados extraídos por IA | Aceita |
