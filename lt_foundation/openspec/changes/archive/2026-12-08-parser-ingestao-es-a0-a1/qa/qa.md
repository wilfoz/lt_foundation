# QA — parser-ingestao-es-a0-a1

## Rodada QA — 2026-12-08 — parser-ingestao-es-a0-a1

**Executor**: executar-qa
**Alvo**: change `parser-ingestao-es-a0-a1`
**Resultado**: APROVADO
**Ambiente**: change **backend-only** (sem UI). API/Web não iniciadas; o endpoint de ingestão é coberto por
testes de use case/adapter. Postgres :5432 (dev); integração via **Postgres 16 efêmero (Testcontainers)**,
fora do gate.

### Checklist de cenários

Critério = cada `#### Scenario:` das 3 specs delta em
`openspec/changes/.../specs/project-ingestion/{document-classification,engineering-sheet-parsing,review-queue-enqueue}/spec.md`.

| Cenário (spec)                                                           | Tipo     | Resultado | Evidência                                             |
| ------------------------------------------------------------------------ | -------- | --------- | ----------------------------------------------------- |
| document-classification › Filename ES-A0 → STUB_DRAWING                  | unit     | ✅ PASSOU | qa-2026-12-08-api-unit-project-ingestion.txt          |
| document-classification › Filename ES-A1 → HEIGHT_FORMATION              | unit     | ✅ PASSOU | -unit (`document-classifier`)                         |
| document-classification › Filename fora da convenção → UNKNOWN           | unit     | ✅ PASSOU | -unit (`document-classifier`)                         |
| document-classification › Override manual prevalece                      | unit     | ✅ PASSOU | -unit (`document-classifier`, `ingest-engineering-…`) |
| document-classification › ES-A0 marca V-213 informativo                  | unit     | ✅ PASSOU | -unit (`document-classifier`)                         |
| engineering-sheet-parsing › ES-A0 gera 1 ParsedRecord(TOWER_STUB)        | unit     | ✅ PASSOU | -unit (`engineering-sheet.parser`)                    |
| engineering-sheet-parsing › Segmento ausente não vira zero               | unit     | ✅ PASSOU | -unit (`engineering-sheet.parser`)                    |
| engineering-sheet-parsing › ES-A1 gera 1 ParsedRecord(TOWER_HEIGHT)      | unit     | ✅ PASSOU | -unit (`engineering-sheet.parser`)                    |
| engineering-sheet-parsing › Tabela de locação vazia → rowCount 0 (V-214) | unit     | ✅ PASSOU | -unit (`engineering-sheet.parser`)                    |
| engineering-sheet-parsing › documentType não suportado                   | unit     | ✅ PASSOU | -unit (`engineering-sheet.parser`)                    |
| review-queue-enqueue › Enfileira ReviewItem de TOWER_STUB                | unit/int | ✅ PASSOU | -unit (`enqueue-parsed-record`), -int (`prisma-…`)    |
| review-queue-enqueue › workId obrigatório                                | unit     | ✅ PASSOU | -unit (`enqueue-parsed-record`)                       |
| review-queue-enqueue › Campo abaixo do limite → needsReview (RN-205)     | unit/int | ✅ PASSOU | -unit (`enqueue-parsed-record`), -int (`prisma-…`)    |
| review-queue-enqueue › Campo com confiança suficiente (sem needsReview)  | unit     | ✅ PASSOU | -unit (`enqueue-parsed-record`)                       |
| review-queue-enqueue › Enfileirar não registra no catálogo (RN-207)      | unit     | ✅ PASSOU | -unit (`enqueue-parsed-record`)                       |

### Testes automatizados

| Comando                                                          | Resultado                    | Evidência                                    |
| ---------------------------------------------------------------- | ---------------------------- | -------------------------------------------- |
| `npx nx run @lt/api:test -- --testPathPattern=project-ingestion` | ✅ 4 suítes / 21 testes      | qa-2026-12-08-api-unit-project-ingestion.txt |
| `npx nx run @lt/api:test:int`                                    | ✅ 5 suítes / 18 testes (TC) | qa-2026-12-08-api-integration.txt            |
| `npm run gate`                                                   | ✅ lint+test+build (4 proj.) | qa-2026-12-08-gate.txt                       |

> Integração via Testcontainers no alvo dedicado `test:int`, fora do `gate` — gate não exige Docker. O
> int-spec desta change é `prisma-review-queue.adapter.int-spec.ts` (round-trip JSONB + ReviewField).

### Acessibilidade e responsividade

- **N/A** — change backend-only, sem telas.

### Bugs encontrados e correções

Nenhum durante esta rodada. Observação: o review final (`reviews/grupo-final_task_review.md`) apontou 1 Major
(endpoint de ingestão sem DTO validável) — **corrigido antes do QA** com `IngestEngineeringSheetDto`
(class-validator + Swagger) e mapeamento DTO→input no controller.

### Gate da Definition of Done

- [x] `npm run db:generate` (via `gate`)
- [x] `npx nx format:check` (via `gate`)
- [x] `npx nx run-many -t lint test build` — 4 projetos verdes

### Observações / pendências

- As 3 capabilities serão promovidas para `openspec/specs/project-ingestion/` no `/openspec-archive-change`.
- Sem migração: reusa `ReviewItem.data` (JSONB) e o enum `ReviewEntityType.{TOWER_STUB,TOWER_HEIGHT}`.
- Fora de escopo (registrado): extração OCR/Roboflow real, provider OCR definitivo e classificador automático
  além do hint de filename — o parser consome campos já extraídos atrás do port.
