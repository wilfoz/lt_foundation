# Proposal

## Why

Hoje o upload de um documento numa obra apenas grava o arquivo e o `WorkDocument`
fica parado em `UPLOADED` — a análise nunca é iniciada. O adapter de OCR (docTR)
está no ar mas não é registrado nem chamado por ninguém, não há conversão de
OCR → campos, e não existe gatilho após o upload. A "segunda metade" do pipeline
(classificação por filename, parser ES-A0/ES-A1 → `ParsedRecord`, enfileiramento
de `ReviewItem`, validação humana e persistência pós-aprovação) já foi construída
na change `parser-ingestao-es-a0-a1`, mas só é acionável com campos **já
extraídos**. Esta change fecha a "primeira metade": liga o upload à análise real,
fazendo o `pipelineStatus` avançar até **Aguardando revisão** (`PENDING_REVIEW`)
ou **Falhou** (`FAILED`), com o motivo visível.

Cobre a spec 25 (`Docs/.specs/25_DOCUMENT_INGESTION.md`): RN-201, RN-203 (adaptado
— ver escopo), RN-204, RN-205, RN-207, RN-209, RN-212, RN-214, RN-215, RN-216,
RN-217/218/219 (camada de texto), RN-221 (label); validações V-203, V-204, V-205,
V-206, V-207, V-209, V-210, V-211, V-213; critérios CA-250, CA-251 (adaptado),
CA-256, CA-257, CA-259, CA-260/261/262, CA-263, CA-264, CA-265. RN-207 (nenhum
dado persiste sem aprovação humana) é inviolável e permanece garantido pela fila
existente.

## What Changes

- **Orquestração do pipeline no caminho da obra (`WorkDocument`)**: após o upload,
  um evento in-process (`@nestjs/event-emitter`, já presente) dispara a análise em
  background. O `WorkDocument.pipelineStatus` passa a transitar
  `UPLOADED → PROCESSING → PENDING_REVIEW` (ou `→ FAILED`), com `errorMessage`
  quando falha (RN-212, 3 tentativas). `documentType = UNKNOWN` bloqueia a análise
  e exige classificação manual (RN-209 / V-203).
- **Extração por OCR real (docTR)**: registra o `DoctrHttpAdapter` e adiciona a
  conversão `OcrWord[] → ExtractedStubSheet / ExtractedHeightSheet /
ExtractedFoundationSheet`, com confiança por campo (RN-205). **Sem Roboflow**:
  OCR no documento inteiro (caminho de fallback já previsto por V-204 e marcado
  como TODO na spec §13).
- **Classificação estendida para FD**: o classificador passa a reconhecer
  `FD → FOUNDATION_PLAN` (RN-214), além de ES-A0/ES-A1 já suportados.
- **Parser de FD (`FOUNDATION_PLAN`)**: a tabela de dimensões gera **N**
  `ParsedRecord(FOUNDATION_CATALOG)`, um por linha/variante de tamanho (RN-215,
  RN-216), com `foundationTypeCode` por obra (RN-224, sem enum fixo).
- **Enfileiramento estendido**: a fila de validação passa a aceitar
  `FOUNDATION_CATALOG` e **múltiplos** `ParsedRecord` por documento (RN-216),
  além do caso 1-registro de ES-A0/ES-A1.
- **Label automático** (RN-221) derivado do `documentType` + filename, gravado no
  `WorkDocument` logo após a classificação.
- **Schema**: campos novos em `WorkDocument` (`documentType`, `documentLabel`,
  `errorMessage`, vínculo com `ReviewItem`); migration Prisma.

## Capabilities

### New Capabilities

- `project-ingestion/document-analysis-pipeline`: orquestração assíncrona
  (evento in-process) que, a partir do upload de um `WorkDocument`, executa
  classificação → extração → parse → enfileiramento e governa as transições de
  `pipelineStatus` (incl. `FAILED` com motivo e retry) e o bloqueio por `UNKNOWN`.
- `project-ingestion/ocr-field-extraction`: extração dos campos de uma prancha a
  partir do OCR (docTR, documento inteiro, sem Roboflow), produzindo os contratos
  `ExtractedStubSheet`/`ExtractedHeightSheet`/`ExtractedFoundationSheet` com
  confiança por valor (RN-203 adaptado via V-204, RN-205, RN-217/218/219).
- `project-ingestion/foundation-plan-parsing`: parse de `FOUNDATION_PLAN` (FD) —
  tabela de dimensões → N `ParsedRecord(FOUNDATION_CATALOG)` (RN-215, RN-216),
  preservando ausência de dado (não vira zero).

### Modified Capabilities

- `project-ingestion/document-classification`: adiciona a regra `FD → FOUNDATION_PLAN`
  (RN-214) e estende `EngineeringDocumentType` com `FOUNDATION_PLAN`; ES-A0/ES-A1 e
  o override manual permanecem inalterados.
- `project-ingestion/review-queue-enqueue`: passa a aceitar `entityType =
FOUNDATION_CATALOG` e o enfileiramento de **múltiplos** `ParsedRecord` por
  documento (um `ReviewItem` por registro), além do caso de registro único.

## Impact

- **Código (apps/api)**: `project-ingestion.module.ts` (registrar `DoctrHttpAdapter`
  no `DocumentAiPort`); novo use case de análise + listener de evento de upload;
  novo adapter OCR→campos; extensão do `DocumentClassifierService` e do
  `EngineeringSheetParser`/novo parser FD; extensão do `EnqueueParsedRecordUseCase`;
  `work-document.controller`/repository (emitir evento, expor `pipelineStatus`,
  `documentLabel`, `errorMessage`).
- **Banco**: migration Prisma em `WorkDocument` (novos campos + vínculo opcional ao
  `ReviewItem`). Append-only de auditoria inalterado.
- **Infra**: usa o `ocr-service` (docTR) já no compose; `OCR_SERVICE_URL`
  configurável. Sem Redis/BullMQ.
- **Dependências**: nenhuma nova lib de runtime.

## Out of Scope (explícito)

- **Roboflow / detecção de regiões** (RN-202, RN-211) — OCR direto no documento
  (V-204). Modelos Roboflow seguem TODO na spec §13.
- **Persistência pós-aprovação de `FOUNDATION_CATALOG` no `foundation-catalog`**
  (RN-220) — esta change leva o FD **até `PENDING_REVIEW`**; o listener de
  aprovação → `FoundationCatalogItem` é follow-up. ES-A0/ES-A1 continuam
  persistindo no `tower-catalog` pelo listener já existente.
- **`PROJECT_CONSTANTS`** do `notes_block` (RN-222), e os tipos `CALC_MEMORY`,
  `FIELD_SURVEY`, `TOWER_LIST`, `EXCEL_BATCH`.
- **Fila persistente / jobs com retry durável** (BullMQ) — orquestração in-process.
- **UI** (timeline `JobStatusCard`, SSE/WebSocket) — o backend expõe
  `pipelineStatus`/`documentLabel`/`errorMessage`; a tela é change separada.
- **Classificador automático por conteúdo** além do hint de filename (spec §13).
