# QA — foundation-design-consome-tower-catalog

## Rodada QA — 2026-12-07 — foundation-design-consome-tower-catalog

**Executor**: executar-qa
**Alvo**: change `foundation-design-consome-tower-catalog`
**Resultado**: APROVADO
**Ambiente**: change **backend-only** (sem UI). API/Web não iniciadas (a change não adiciona telas; os
endpoints EP-010/EP-011 afetados são cobertos por testes). Postgres :5432 (dev); integração via **Postgres 16
efêmero (Testcontainers)**, fora do gate.

### Checklist de cenários

Critério = cada `#### Scenario:` das specs delta em
`openspec/changes/.../specs/foundation-design/{stay-location-seed,stub-foundation-compatibility}/spec.md`.

| Cenário (spec)                                                          | Tipo     | Resultado | Evidência                                                      |
| ----------------------------------------------------------------------- | -------- | --------- | -------------------------------------------------------------- |
| stay-location-seed › Seed teórico disponível no catálogo                | unit/int | ✅ PASSOU | -unit (`apply-theoretical-stay-location`), -int (`consume-…`)  |
| stay-location-seed › Seed teórico ausente (ausência ≠ zero → bloqueia)  | unit     | ✅ PASSOU | qa-2026-12-07-api-unit-foundation-design.txt                   |
| stay-location-seed › Campo disponível exige recálculo (seed não final)  | unit     | ✅ PASSOU | -unit (`…` THEORETICAL, não RECALCULATED)                      |
| stub-foundation-compatibility › Seção dentro da faixa (aceita)          | unit/int | ✅ PASSOU | -unit (`select-…`, `stub-compatibility-validation`), -int      |
| stub-foundation-compatibility › Seção fora da faixa → BLOQUEANTE        | unit/int | ✅ PASSOU | -unit (`select-…`, `emit-spreadsheet`), -int (`consume-…`)     |
| stub-foundation-compatibility › Stub não encontrado → bloqueante        | unit     | ✅ PASSOU | -unit (`stub-compatibility-validation`, `select-… element`)    |
| stub-foundation-compatibility › Faixa de compatibilidade desconhecida   | unit     | ✅ PASSOU | -unit (`check-stub-compatibility` do tower-catalog, propagado) |
| stub-foundation-compatibility › Emissão bloqueada por incompatibilidade | unit/int | ✅ PASSOU | -unit (`emit-spreadsheet` V-016), -int (`consume-…`)           |

### Testes automatizados

| Comando                                                          | Resultado                    | Evidência                                    |
| ---------------------------------------------------------------- | ---------------------------- | -------------------------------------------- |
| `npx nx run @lt/api:test -- --testPathPattern=foundation-design` | ✅ 13 suítes / 79 testes     | qa-2026-12-07-api-unit-foundation-design.txt |
| `npx nx run @lt/api:test:int`                                    | ✅ 5 suítes / 18 testes (TC) | qa-2026-12-07-api-integration.txt            |
| `npm run gate`                                                   | ✅ lint+test+build (4 proj.) | qa-2026-12-07-gate.txt                       |

> Integração via Testcontainers no alvo dedicado `test:int`, fora do `gate` — gate não exige Docker.

### Acessibilidade e responsividade

- **N/A** — change backend-only, sem telas. Nenhum componente Angular/rota web adicionada.

### Bugs encontrados e correções

Nenhum durante esta rodada de QA. Observação: o review final (`reviews/grupo-final_task_review.md`) havia
apontado 3 achados Major (gate de stub dormente por falta de `workId` em EP-010/EP-011), **corrigidos antes
do QA** — a emissão final passou a exigir `workId` (`emit-spreadsheet.use-case.ts`) e EP-010 agrega as
validações de stub; cobertos por `emit-spreadsheet.use-case.spec.ts`.

### Gate da Definition of Done

- [x] `npm run db:generate` (via `gate`)
- [x] `npx nx format:check` (via `gate`)
- [x] `npx nx run-many -t lint test build` — 4 projetos verdes

### Observações / pendências

- As 2 capabilities (`foundation-design/stay-location-seed`, `stub-foundation-compatibility`) serão
  promovidas para `openspec/specs/foundation-design/` no `/openspec-archive-change`.
- Sem migração de schema nesta change: o seed usa a coluna `theoreticalData` já existente (agora mapeada no
  `PrismaTowerRepository`); a compatibilidade é reavaliada on-the-fly (não persiste resultado).
- Endpoints EP-010/EP-011 agora aceitam `workId` (query/body); emissão final sem `workId` é rejeitada.
