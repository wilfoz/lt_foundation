# Proposal

## Why

O `tower-catalog` já consome `ParsedRecord` aprovados (evento `ReviewItemApproved` → listener → use cases de
registro) e o `foundation-design` já consome o catálogo. Mas **ninguém produz** esses `ParsedRecord` nem os
enfileira para validação: hoje o `project-ingestion` só gera `ExtractedData` genérica e faz commit direto de
`Tower` (não cria `ReviewItem`, não conhece `STUB_DRAWING`/`HEIGHT_FORMATION`). O enum `ReviewEntityType` já
tem `TOWER_STUB`/`TOWER_HEIGHT` e o `ReviewItem` já tem `data` (Json) — mas nada os preenche.

Esta change implementa o **elo que falta a montante**: classificar o documento como ES-A0/ES-A1 (RN-214),
**parsear** os campos extraídos para o contrato `ParsedRecord.data` consumido pelo `tower-catalog`, e
**enfileirar** o `ReviewItem` correspondente para a validação humana (RN-207/RN-220). Fecha o ciclo
documento → parser → fila de validação → (evento já existente) → catálogo.

## What Changes

- **Classificação por filename (RN-214)**: deriva o `documentType` semântico (`STUB_DRAWING` para `ES-A0`,
  `HEIGHT_FORMATION` para `ES-A1`) da convenção de nome `LT-L-GERAL-{TypeCode}-{SheetType}-…`, com override
  manual. Sinaliza V-213 (ES-A0 sem camada de texto → OCR total) como informativo.
- **Parser de prancha de engenharia**: transforma os **campos/linhas de tabela já extraídos** (contrato de
  entrada determinístico — a extração OCR/Roboflow fica atrás do port e **fora do escopo**) em
  `ParsedRecord.data`:
  - ES-A0 → `StubDrawingParsedData` (um `stubVariant` por extensão×pé: geometria topo/base + segmentos A–I +
    faixa de compatibilidade de seção);
  - ES-A1 → `HeightFormationParsedData` (um variant por altura: composição do mastro + seed teórico
    A/B/C/D/H/L + `locationTableRowCount` para V-214).
  - Gera **1 `ParsedRecord(TOWER_STUB)` por ES-A0** e **1 `ParsedRecord(TOWER_HEIGHT)` por ES-A1** (RN-220).
- **Enfileiramento na validação**: cria o `ReviewItem` (com `entityType`, `workId` explícito da obra e `data`
  preenchido) e os `ReviewField` por campo, marcando `needsReview` quando a confiança do campo extraído está
  abaixo do limite (RN-205). Nada persiste no domínio sem aprovação humana (RN-207) — o registro no catálogo
  continua disparado pelo evento de aprovação já existente.

## Capabilities

### New Capabilities

- `project-ingestion/document-classification`: classificação do `documentType` semântico por convenção de
  filename (RN-214) + override manual; base para selecionar o parser.
- `project-ingestion/engineering-sheet-parsing`: parse determinístico de ES-A0/ES-A1 (campos extraídos →
  `ParsedRecord.data` no contrato do `tower-catalog`), um registro por documento (RN-220).
- `project-ingestion/review-queue-enqueue`: criação do `ReviewItem` (entityType, `workId`, `data`) + campos
  com `needsReview` por baixa confiança (RN-205), sem persistir no domínio antes da aprovação (RN-207).

### Modified Capabilities

- (nenhuma) — `project-ingestion` ainda não possui capabilities em `openspec/specs/`; estas são as primeiras
  do contexto. As specs de negócio afetadas em `Docs/.specs/` (25) são citadas como rastro.

## Impact

- **Bounded context**: `project-ingestion` ganha a classificação, os parsers de ES-A0/ES-A1 e o
  enfileiramento de `ReviewItem` (novo outbound port `ReviewQueuePort` + adapter Prisma). Consome o contrato
  `StubDrawingParsedData`/`HeightFormationParsedData` definido pelo `tower-catalog` (apenas o tipo, sem
  acoplar a entidades do catálogo).
- **Specs de negócio**: cita RN-204, RN-205, RN-207, RN-214, RN-217/218, RN-220 e V-213/V-214
  (`Docs/.specs/25_DOCUMENT_INGESTION.md`).
- **Sem migração de schema**: `ReviewItem.data` e `ReviewEntityType.{TOWER_STUB,TOWER_HEIGHT}` já existem.

## Fora de escopo (explícito)

- Extração OCR/Roboflow em si (modelos/workspace `unknown` no backlog): o parser consome campos já extraídos
  atrás do port; a integração real do provider OCR fica para outra change.
- Pipeline assíncrono/jobs (`IngestionJob`) e reprocessamento — o fluxo permanece via use cases.
- Parsers de outros documentTypes (`FOUNDATION_PLAN`, `CALC_MEMORY`, `FIELD_SURVEY`, `TOWER_LIST`).
- Divergência de schema da spec 25 §9.2/§9.3 (histórica): o contrato autoritativo é o do `tower-catalog`
  (`application/ports/parsed-data.ts`), definido na change `definir-stubspec-e-towerheightspec`.
