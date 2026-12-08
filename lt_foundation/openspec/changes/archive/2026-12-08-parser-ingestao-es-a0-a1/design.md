# Design

## Context

Ver `proposal.md — Why`. Estado atual do `project-ingestion` (mapeado no código):

- `DocumentParserPort.parse(buffer, documentType, projectType)` → `ParsedProjectData` genérico
  (`towerParams/legs/elements`); `CompositeDocumentParserAdapter` roteia por formato (XLS real; PDF/DWG stub).
- `DocumentAiPort` (OCR Doctr) existe mas **não é chamado** pelo pipeline.
- `ExtractProjectData` → `ExtractedData` → `ValidateExtractedData` → `CommitExtractedData` (cria `Tower`).
  **Nenhum `ReviewItem` é criado**; `validation/PrismaReviewRepository` só lê/aprova (sem `create`).
- `DocumentType` no código é **formato** (PDF/XLS/DWG); não há `documentType` semântico
  (STUB_DRAWING/HEIGHT_FORMATION). `ReviewItem.data` (Json) e `ReviewEntityType.{TOWER_STUB,TOWER_HEIGHT}`
  **já existem** no schema (change anterior).
- Contrato alvo: `tower-catalog/application/ports/parsed-data.ts`
  (`StubDrawingParsedData`/`HeightFormationParsedData`) — autoritativo sobre a spec 25 §9.2/§9.3 (histórica).

## Goals / Non-Goals

**Goals:**

- Produzir `ParsedRecord.data` no contrato do `tower-catalog` de forma **determinística e testável**, a partir
  de campos já extraídos, sem acoplar o parse à extração OCR/Roboflow.
- Enfileirar `ReviewItem` PENDING por obra, reutilizando o modelo existente (`data` + `entityType`), sem
  migração de schema.

**Non-Goals (design-level):**

- Não chamar Roboflow/OCR nem montar `IngestionJob`/fila assíncrona.
- Não alterar o fluxo `ExtractedData`→`CommitExtractedData` (projeto genérico) existente.
- Não tocar o `tower-catalog` (consome só o **tipo** do contrato).

## Decisions

- **Contrato de entrada do parser = campos/tabelas já extraídos (determinístico).** Defino tipos de entrada
  no `project-ingestion` (ex.: `ExtractedStubSheet`/`ExtractedHeightSheet`: linhas com valores + confiança
  por campo). A extração (OCR/Roboflow) produz esse contrato atrás do `DocumentAiPort`/parser — fora do
  escopo. Alternativa (parsear `OcrWord[]` cru) descartada: depende de modelos não configurados e é frágil de
  testar. O parser é uma função pura de domínio/aplicação exercitável por fixtures.
- **`documentType` semântico vive na aplicação, sem enum no Prisma.** A classificação (RN-214) retorna
  `STUB_DRAWING`/`HEIGHT_FORMATION`/`UNKNOWN` (union TS) e seleciona o parser e o `entityType` do `ReviewItem`.
  Não persisto o tipo semântico em `ProjectDocument` (evita migração); o que importa a jusante é
  `ReviewItem.entityType` + `data`. Alternativa (coluna nova em `ProjectDocument`) adiável.
- **Enfileiramento via outbound port `ReviewQueuePort` no `project-ingestion`.** Um adapter Prisma cria
  `ReviewItem` + `ReviewField` (append na fila). Mantém o `project-ingestion` desacoplado do contexto
  `validation` (que só lê/aprova) e respeita Hexagonal. Alternativa (importar um use case de `validation`)
  descartada: `validation` não expõe criação hoje, e o enfileiramento é responsabilidade da ingestão.
- **`workId` explícito na ingestão.** O `ReviewItem` exige `workId` (catálogo por obra — RN-510); a
  `ProjectDocument` não o carrega. O `workId` é entrada do caso de uso de ingestão/parse, não derivado.
- **RN-205 no enfileiramento, não no parser.** O parser preserva a confiança por campo; a decisão de
  `needsReview` (limite padrão 0,6, configurável) é aplicada ao montar os `ReviewField`. Mantém o parser puro
  (sem política de confiança).

## Risks / Trade-offs

- **Contrato de entrada do parser é uma hipótese até a extração real existir.** → Mitigação: baseá-lo no
  contrato de saída do `tower-catalog` (fonte de verdade) e nas estruturas reais de ES-A0/ES-A1
  (VALIDACAO-CONTEXTO); fixtures espelham as pranchas conhecidas. Quando o OCR for integrado, só o adapter de
  extração muda.
- **`ReviewField` por campo exige uma convenção de `key`.** → Mitigação: `key` em caminho estável (ex.:
  `variants[0].geometry.top.x`) derivado do `data`, suficiente para override na validação; a semântica fina
  não altera o contrato das specs.
- **Divergência spec 25 §9.2/§9.3 vs contrato do catálogo.** → Mitigação: o contrato do `tower-catalog` é
  autoritativo (decisão da change anterior); a spec 25 é rastro e será atualizada.

## Open Questions

- Convenção exata de `key` dos `ReviewField` (caminho no `data` vs rótulo amigável) — deferível; não altera
  as specs nem o número de tasks.
- Limite de confiança por `documentType` (RN-205/RN-206) — usa o padrão 0,6 configurável; afinar com
  engenharia depois, sem mudar o contrato.
