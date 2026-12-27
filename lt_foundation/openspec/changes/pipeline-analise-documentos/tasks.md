# Tasks

## 1. Schema e fundação

- [x] 1.1 Migration Prisma: adicionar `documentType String?`, `documentLabel String?`,
      `errorMessage String?` em `WorkDocument`; `workDocumentId String?` + relação em
      `ReviewItem`; `FOUNDATION_CATALOG` no enum `ReviewEntityType`. Verificar com
      `npm run db:migrate` aplicando sem erro e `npx prisma validate` ok.
- [x] 1.2 Registrar `DoctrHttpAdapter` como provider de `DocumentAiPort` em
      `project-ingestion.module.ts` e exportá-lo para consumo. Verificar que o módulo
      compila (`nx run @lt/api:build`) e que `DocumentAiPort` resolve (teste de
      bootstrap do módulo).

## 2. Classificação de FD (document-classification)

- [x] 2.1 Estender `EngineeringDocumentType` com `FOUNDATION_PLAN` e mapear
      `FD → FOUNDATION_PLAN` no `DocumentClassifierService`. Verificar com teste
      unitário: filename `LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf` → `FOUNDATION_PLAN`;
      ES-A0/ES-A1 e `UNKNOWN` inalterados (regressão).

## 3. Extração OCR→campos (ocr-field-extraction)

- [x] 3.1 Criar `OcrSheetExtractionPort` (application) e `OcrSheetExtractionAdapter`
      (infra) que chama `DocumentAiPort.ocrPage` no documento inteiro e agrupa
      `OcrWord[]` por geometria em linhas/colunas. Verificar com teste unitário usando
      um `OcrPageResult` fixo (fixture) → linhas/colunas esperadas.
- [x] 3.2 Mapear o resultado agrupado para `ExtractedHeightSheet` (ES-A1),
      `ExtractedStubSheet` (ES-A0) e `ExtractedFoundationSheet` (FD, novo contrato),
      propagando `Measured { value, confidence }` por valor e deixando campos não lidos
      **ausentes**. Verificar com teste unitário: confiança preservada e segmento/medida
      ausente ≠ zero.
- [x] 3.3 Propagar falha/indisponibilidade do OCR como erro (não retornar contrato
      vazio como sucesso). Verificar com teste unitário simulando erro do
      `DocumentAiPort` → extração lança/sinaliza falha.

## 4. Parser de FD (foundation-plan-parsing)

- [x] 4.1 Definir o contrato `ExtractedFoundationSheet` e `FoundationCatalogParsedData`
      (campos do título + geometria por linha, por obra — RN-224). Verificar via
      `nx run @lt/api:build` (tipos compilam) e import nos testes de 4.2.
- [x] 4.2 Implementar `FoundationPlanParser` (domínio) gerando N
      `ParsedRecord(FOUNDATION_CATALOG)`, 1 por linha (RN-216), com `sourceRowIndex`/
      `size`, título compartilhado e ausência preservada. Verificar com teste unitário:
      tabela de 5 linhas → 5 registros com `foundationTypeCode`/`towerType`/`soilClass`/
      `size`/`H`/`D_fuste`; `D_base` ausente em seção constante.
- [x] 4.3 Tabela de dimensões com 0 linhas → nenhum registro e sinaliza V-210
      (bloqueante). Verificar com teste unitário.

## 5. Enfileiramento de N registros (review-queue-enqueue)

- [x] 5.1 Estender o enfileiramento para aceitar `FOUNDATION_CATALOG` e iterar sobre
      N `ParsedRecord` (1 `ReviewItem` por registro), vinculando `workId` e
      `workDocumentId`. Verificar com teste unitário: 5 registros → 5 `ReviewItem`
      PENDING; 1 registro → 1 item; `needsReview` marcado por confiança < 0,6 (RN-205).
- [x] 5.2 Recusar enfileiramento sem `workId`. Verificar com teste unitário
      (regressão do comportamento existente).

## 6. Orquestração do pipeline (document-analysis-pipeline)

- [x] 6.1 Definir `WorkDocumentUploadedEvent` e emitir no upload do `WorkDocument`
      (sem aguardar a análise). Verificar com teste do controller: resposta retorna sem
      bloquear e o evento é emitido (spy no `EventEmitter`).
- [x] 6.2 Implementar `AnalyzeWorkDocumentUseCase` + listener: classificar → derivar
      `documentLabel` (RN-221) → extrair (OCR) → parsear por tipo → enfileirar; transitar
      `UPLOADED → PROCESSING → PENDING_REVIEW`. Verificar com teste de integração do caso
      de uso (ES-A1): status final `PENDING_REVIEW`, `ReviewItem` criado, label gravado.
- [x] 6.3 `UNKNOWN` não extrai: permanece `UPLOADED`, grava motivo (V-203), sem
      `PENDING_REVIEW`/`FAILED`. Verificar com teste unitário.
- [x] 6.4 Retry 3× e `FAILED` com `errorMessage` quando a extração falha (RN-212);
      reprocessar reinicia de `PROCESSING`. Verificar com teste unitário simulando OCR
      indisponível → `FAILED` + motivo; reprocesso → `PROCESSING`.

## 7. Guarda de aprovação de FOUNDATION_CATALOG (design D6)

- [x] 7.1 No caminho de aprovação, sinalizar explicitamente que a persistência de
      `FOUNDATION_CATALOG` no `foundation-catalog` ainda não está disponível (sem no-op
      silencioso nem transição `REVIEWED`). Verificar com teste unitário: aprovar um
      `ReviewItem(FOUNDATION_CATALOG)` retorna erro/aviso claro; TOWER_STUB/TOWER_HEIGHT
      inalterados.

## 8. Exposição e reprocessamento

- [x] 8.1 Expor `pipelineStatus`, `documentType`, `documentLabel`, `errorMessage` e
      o vínculo de `ReviewItem` na listagem/detalhe de documentos da obra. Verificar com
      teste do controller (payload contém os campos).
- [x] 8.2 Endpoint de reprocessamento (para `FAILED` e para `UNKNOWN` após override
      manual de `documentType`). Verificar com teste do controller: dispara nova análise.

## 9. Verificação de integração

- [x] 9.1 Teste de integração ponta a ponta (Testcontainers) com um PDF ES-A1 real
      dos exemplos: upload → (OCR via `ocr-service`) → `PENDING_REVIEW` com `ReviewItem`
      e `documentLabel` corretos. Marcar/condicionar se o `ocr-service` não estiver
      disponível no ambiente de CI.
- [x] 9.2 Rodar o gate dos projetos afetados: `npx nx affected -t lint test build`
      verde e `npx openspec validate pipeline-analise-documentos --strict` ok.

## Workflow follow-up

- Revisar cada grupo concluído com `@task-reviewer`.
- Rodar `/executar-qa --change pipeline-analise-documentos` contra os cenários dos specs.
- Arquivar a change com `/openspec-archive-change pipeline-analise-documentos` após o DoD.
