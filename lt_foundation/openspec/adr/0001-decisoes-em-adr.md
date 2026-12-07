# 0001 — Registrar decisões arquiteturais em ADR

- **Status**: Aceita
- **Data**: 2026-12-06

## Contexto

Decisões de arquitetura estavam espalhadas entre specs, CLAUDE.md e conversas. Sem um registro estável,
agentes e pessoas reabrem discussões já encerradas e normalizam divergências em silêncio.

## Decisão

Toda decisão arquitetural com efeito duradouro é registrada como uma ADR em `openspec/adr/`, numerada e
imutável. Mudar uma decisão aceita exige uma nova ADR que marque a anterior como _Substituída_.

## Consequências

- O AGENTS.md aponta para as ADRs como fundamento das regras da Definition of Done.
- Uma change que introduz ou altera uma decisão arquitetural cria/atualiza a ADR correspondente no mesmo PR.
- Agentes consultam `openspec/adr/` antes de propor mudanças estruturais.
