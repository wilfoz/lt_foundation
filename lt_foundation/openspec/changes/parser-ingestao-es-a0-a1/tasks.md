# Tasks

> Contexto alvo: `apps/api/src/modules/project-ingestion`. Parser determinístico (campos extraídos →
> `ParsedRecord.data` no contrato do `tower-catalog`) + classificação por filename (RN-214) + enfileiramento
> de `ReviewItem` (RN-205/RN-207/RN-220). Sem migração (ReviewItem.data e entityType já existem). Código EN,
> comentários/testes pt-BR; ausência ≠ zero. TDD: a task de teste antecede a de implementação.

## 1. Classificação do documentType (capability `document-classification`)

- [x] 1.1 Escrever testes do classificador por filename (RN-214): `ES-A0` → `STUB_DRAWING`, `ES-A1/A2` →
      `HEIGHT_FORMATION`, fora da convenção → `UNKNOWN`, e override manual prevalece. Testes falham sem a
      implementação.
- [x] 1.2 Implementar o serviço de classificação (filename → documentType semântico + override), sinalizando
      V-213 informativo para `STUB_DRAWING`; verificar com 1.1 verde.

## 2. Parser de prancha de engenharia (capability `engineering-sheet-parsing`)

- [x] 2.1 Definir o contrato de entrada (`ExtractedStubSheet`/`ExtractedHeightSheet`: linhas/campos + confiança)
      e escrever testes do parser ES-A0 com fixtures: gera 1 `ParsedRecord(TOWER_STUB)` com uma variante por
      `(extensão, pé)`, geometria topo/base e segmentos A–I; segmento ausente não vira zero. Testes falham sem
      a implementação.
- [x] 2.2 Implementar o parser ES-A0 (campos → `StubDrawingParsedData`); verificar com 2.1 verde.
- [x] 2.3 Escrever testes do parser ES-A1 com fixtures: gera 1 `ParsedRecord(TOWER_HEIGHT)` com uma variante
      por altura (composição + seed A/B/C/D/H/L) e `locationTableRowCount`; tabela vazia → `0` sem fabricar
      seed (V-214). Testes falham sem a implementação.
- [x] 2.4 Implementar o parser ES-A1 (campos → `HeightFormationParsedData`) e a seleção de parser por
      `documentType` (recusa tipo não suportado, preserva confiança por campo); verificar com 2.3 verde.

## 3. Enfileiramento na validação (capability `review-queue-enqueue`)

- [x] 3.1 Escrever testes (port mockado) do use case de enfileiramento: cria `ReviewItem` com `entityType`,
      `workId` e `data` do `ParsedRecord`; `workId` ausente é recusado; `ReviewField` com `needsReview` para
      campos abaixo do limite de confiança (RN-205) e sem `needsReview` acima; não registra no catálogo
      (RN-207). Testes falham sem a implementação.
- [x] 3.2 Definir o outbound port `ReviewQueuePort` em `application/ports/` e o use case de enfileiramento
      (aplica o limite de confiança RN-205); verificar com 3.1 verde.
- [x] 3.3 Implementar o adapter Prisma do `ReviewQueuePort` (cria `ReviewItem` + `ReviewField`) e wiring de DI
      no `project-ingestion.module.ts`; verificar que a aplicação compila e os providers resolvem (`nx build`).

## 4. Fluxo de ingestão ES-A0/ES-A1

- [x] 4.1 Escrever teste do caso de uso de ponta a ponta de ingestão (classificar → parsear → enfileirar) com
      ports mockados: dado um documento ES-A0/ES-A1 e um `workId`, resulta em `ReviewItem` PENDING com o `data`
      correto. Testes falham sem a ligação.
- [x] 4.2 Implementar o caso de uso que orquestra classificação → parser → enfileiramento (recebendo `workId`
      e os campos extraídos atrás do port) e expor o endpoint de ingestão; verificar com 4.1 verde.

## 5. Verificação de integração

- [x] 5.1 Teste de integração (Jest + Testcontainers/Postgres) do adapter de `ReviewQueuePort`: enfileirar um
      `ParsedRecord(TOWER_STUB)` e um `(TOWER_HEIGHT)` cria `ReviewItem`+`ReviewField` consultáveis na fila da
      obra, com `data` íntegro (round-trip JSONB). Rodar `npm run gate` verde.
- [x] 5.2 Atualizar o rastro na spec de negócio `Docs/.specs/25_DOCUMENT_INGESTION.md` indicando que o parser
      de ES-A0/ES-A1 e o enfileiramento de `ReviewItem` (RN-214/RN-205/RN-220) passaram a estar definidos
      (referência às capabilities em `openspec/specs/project-ingestion/`).

## Workflow follow-up

- Executar `@task-reviewer` ao fim de cada grupo e registrar o veredito em `reviews/`.
- Rodar `/executar-qa --change parser-ingestao-es-a0-a1` antes de propor o archive.
- Sincronizar os specs delta e arquivar via `/openspec-archive-change` com o QA aprovado.
