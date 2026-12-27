# Design

## Context

Ver `proposal.md — Why`. Estado atual relevante (confirmado no código):

- **Upload da obra** (`work/presentation/controllers/work-document.controller.ts` →
  `prisma-work-document.repository.ts`) grava o arquivo e cria `WorkDocument` em
  `UPLOADED`. Nada mais avança.
- O enum Prisma `WorkDocumentPipelineStatus` **já** tem `UPLOADED / PROCESSING /
PENDING_REVIEW / REVIEWED / FAILED` — só `UPLOADED` é usado hoje.
- A "segunda metade" existe em `project-ingestion`: `DocumentClassifierService`
  (ES-A0/ES-A1 por filename), `EngineeringSheetParser` (campos → `ParsedRecord`),
  `EnqueueParsedRecordUseCase` → `ReviewQueuePort` → `ReviewItem`, validação humana
  e persistência no `tower-catalog` via evento de aprovação (RN-220).
- O adapter de OCR `DoctrHttpAdapter` (`infrastructure/ocr/`) implementa
  `DocumentAiPort` (`ocrPage`/`ocrRegion` → `ocr-service` docTR) mas **não está
  registrado no módulo** e ninguém o chama.
- `@nestjs/event-emitter` está instalado e `EventEmitterModule.forRoot()` ativo.
- Não há Roboflow, BullMQ nem `@nestjs/schedule`.

## Goals / Non-Goals

**Goals**

- Ligar upload → análise → `pipelineStatus` até `PENDING_REVIEW`/`FAILED`, reusando
  classificação, parser e fila existentes.
- Extração por OCR real (docTR) sem Roboflow; suportar ES-A1, ES-A0 e FD.
- Manter RN-207 (nada persiste no destino sem aprovação humana).

**Non-Goals** (além do "Out of Scope" do proposal)

- Não introduzir um agregado `IngestionJob` nem tabelas `DocumentRegion`/
  `ExtractedField` da spec §4 — o estado do pipeline vive no `WorkDocument`.
- Não tocar no fluxo paralelo `ProjectDocument` (`POST /projects/upload`).

## Decisions

### D1 — Pipeline ancorado no `WorkDocument`, não em `IngestionJob`

Avançar `WorkDocument.pipelineStatus` e vincular os `ReviewItem` ao documento.
**Por quê:** é o caminho que a UI de obras usa e onde os arquivos reais estão; a
spec §4 modela um `IngestionJob` rico (regiões, campos, JobStatus de 8 estados),
mas replicá-lo duplicaria o que já existe e reescreveria o upload. O enum de 5
estados do `WorkDocument` cobre o fluxo sem Roboflow (sem `ROBOFLOW_PENDING`/
`OCR_PENDING`/`CLASSIFYING` — colapsados em `PROCESSING`).
**Alternativa descartada:** criar `IngestionJob` fiel à spec — adiado; exigiria
migração grande e um segundo modelo de documento concorrente ao `WorkDocument`.

### D2 — Orquestração por evento in-process (fire-and-forget) + polling de status

Após o upload, emitir `WorkDocumentUploadedEvent`; um listener roda a análise com
`@nestjs/event-emitter` (sem aguardar na resposta do upload). O progresso é
observável lendo `pipelineStatus`/`errorMessage` pelo endpoint de listagem já
existente. Retry (3×, RN-212) é laço no listener.
**Por quê:** zero infra nova; o emitter já está no projeto. OCR leva 3-4 s/página —
síncrono no request bloquearia o cliente.
**Alternativa descartada:** BullMQ + Redis — mais robusto (retry durável,
visibilidade), mas adiciona Redis ao compose e um runtime de filas; registrado como
evolução futura (ver Riscos R2).

### D3 — Sem Roboflow: OCR no documento inteiro + adapter OCR→campos por tipo

Registrar `DoctrHttpAdapter` no `DocumentAiPort`. Criar um adapter de extração
(`OcrSheetExtractionAdapter`) que chama `ocrPage` por página e converte
`OcrWord[]` (valor + geometria + confiança) nos contratos
`ExtractedStubSheet`/`ExtractedHeightSheet`/`ExtractedFoundationSheet` via
heurística determinística de linhas/colunas (agrupamento por `y`/`x` das
bounding boxes). A confiança do OCR é propagada por valor (`Measured`).
**Por quê:** V-204 já prevê "0 regiões → OCR no doc inteiro"; os modelos Roboflow
estão marcados TODO na spec §13.
**Alternativa descartada:** Roboflow para detecção de regiões — fora de escopo.

### D4 — FD como parser próprio + extensões mínimas no restante

`FOUNDATION_PLAN` ganha um `FoundationPlanParser` (domínio) que produz N
`ParsedRecord(FOUNDATION_CATALOG)`. O `DocumentClassifierService` passa a mapear
`FD → FOUNDATION_PLAN` e `EngineeringDocumentType` ganha `FOUNDATION_PLAN`. O
`EnqueueParsedRecordUseCase` passa a iterar sobre N registros (1 `ReviewItem` por
registro). O `EngineeringSheetParser` (ES-A0/ES-A1) permanece como está.
**Por quê:** FD tem contrato (`FoundationCatalogParsedData`), multiplicidade
(RN-216) e destino (`foundation-catalog`) distintos de ES — não cabe no parser de
engenharia.

### D5 — Mudanças de schema (migração aditiva)

- `WorkDocument`: `+ documentType String?`, `+ documentLabel String?`,
  `+ errorMessage String?`, e relação `reviewItems ReviewItem[]`.
- `ReviewItem`: `+ workDocumentId String?` (+ relação) para vincular os itens ao
  documento de origem (necessário para a transição a `PENDING_REVIEW` e para
  reprocessar).
- `ReviewEntityType`: `+ FOUNDATION_CATALOG` (RN-220; o enum tem `FOUNDATION`
  genérico, mas o contrato da spec 25 é `FOUNDATION_CATALOG`).

`documentType` fica como `String?` (o `EngineeringDocumentType` é tipo de
aplicação, sem enum Prisma — segue a convenção já adotada no classifier).

### D6 — Aprovação de `FOUNDATION_CATALOG` não persiste ainda (guarda explícita)

FD chega a `PENDING_REVIEW`, mas o listener de aprovação (`tower-catalog`) só trata
`TOWER_STUB`/`TOWER_HEIGHT`. Para não haver no-op silencioso ao aprovar um item FD,
o caminho de aprovação SHALL sinalizar que a persistência de `FOUNDATION_CATALOG`
no `foundation-catalog` ainda não está disponível (erro/aviso claro), em vez de
marcar `REVIEWED` sem efeito. A persistência é follow-up (ver proposal Out of Scope
e RN-220).

## Risks / Trade-offs

- **R1 — Qualidade do OCR em tabelas sem Roboflow** (stub ES-A0 teve 62% de campos
  com confiança < 0,6 nos testes) → muitos `needsReview`. **Mitigação:** tudo passa
  pela validação humana (RN-207); confiança média < 0,5 marca V-209; a heurística
  OCR→campos é calibrada contra os 8 PDFs reais já disponíveis.
- **R2 — Orquestração in-process não é durável**: um restart do processo deixa um
  documento preso em `PROCESSING`. **Mitigação:** `PROCESSING` é reprocessável por
  ação explícita; um varredor de documentos presos e/ou BullMQ ficam como evolução.
- **R3 — Aprovar FD sem destino** (ver D6). **Mitigação:** guarda explícita no
  caminho de aprovação; nenhuma transição `REVIEWED` sem persistência real.
- **R4 — Grandezas físicas**: OCR entrega `number`; o `ReviewField`/`data`
  transportam valores crus. **Mitigação:** a conversão para `Decimal/NUMERIC`
  ocorre na persistência do catálogo (fora de escopo), preservando a regra de nunca
  usar float no domínio; nesta change os valores só trafegam para revisão.

## Migration Plan

1. Migration Prisma aditiva (colunas nulas + novo valor de enum). Colunas nulas não
   quebram linhas existentes; `ALTER TYPE ... ADD VALUE` é compatível com os
   `WorkDocument` já gravados.
2. Deploy do backend: `DoctrHttpAdapter` registrado + listener de upload ativo.
   Depende do `ocr-service` (docTR) no compose e de `OCR_SERVICE_URL`.
3. Rollback: reverter a migração é seguro (campos opcionais; o valor de enum pode
   permanecer sem uso). Documentos já em `PROCESSING` voltam a ser reprocessáveis.

## Open Questions

- Padrões exatos de texto do `title_block`/tabela FD para calibrar `soilClass`,
  `foundationTypeCode` e as colunas de dimensão — refináveis na implementação
  contra os PDFs reais, sem alterar os specs (os cenários afirmam comportamento,
  não regex).
- Threshold de confiança por tipo de campo (numérico vs. texto) — mantém-se o
  padrão 0,6 já existente; ajuste fino é deferível.
