# Review do Grupo Final (1–5, tasks 1.1–5.2) — parser-ingestao-es-a0-a1

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado com observações

## Resumo

A change implementa o **elo a montante** que faltava: classificar o documento (RN-214), parsear os campos já
extraídos de ES-A0/ES-A1 para o contrato `ParsedRecord.data` do `tower-catalog` e enfileirar o `ReviewItem`
na validação (RN-205/RN-207/RN-220). A entrega fecha o ciclo documento → parser → fila → (evento existente) →
catálogo, sem tocar no `tower-catalog` nem no fluxo `ExtractedData`/`Commit` legado, e sem migração de schema.

A qualidade geral é alta e coerente com as changes anteriores: domínio puro, parser determinístico, outbound
port `ReviewQueuePort` (abstract class) + adapter Prisma, decisões do `design.md` fielmente implementadas,
ausência≠zero preservada no parse e no round-trip JSONB, idioma correto (código EN, comentários/testes pt-BR),
e gate verde sem Docker. **Nenhum problema crítico.** Há **um achado major** (o endpoint de ingestão não usa
DTO decorado: sem validação de entrada em runtime nem schema no Swagger) e alguns minors.

Respostas diretas às três perguntas levantadas no prompt:

- **(a) Import type-only do contrato do tower-catalog — aceitável.** `ingestion-parsed-record.ts` e
  `engineering-sheet.parser.ts` importam apenas `StubDrawingParsedData`/`HeightFormationParsedData`, que por
  sua vez só referenciam **interfaces/type aliases** (`Point2D`, `StubSegments`, `MastModules`,
  `StubCompatibility`). Como não há `verbatimModuleSyntax`/`isolatedModules` ligados, esses imports **elidem
  em tempo de compilação** (type-only de fato) — `project-ingestion.module.ts` **não** importa `TowerModule`,
  então não há acoplamento de runtime nem dependência de DI. É o acoplamento aceitável "a um contrato
  publicado", não a entidades/Prisma do catálogo. Observação menor abaixo sobre deixá-lo explícito com
  `import type`.
- **(b) `extractedValue: ""` placeholder — aceitável.** O valor canônico vive em `ReviewItem.data` (round-trip
  JSONB verificado no int-spec); `ReviewField` é a superfície de revisão (`key` + `confidence` +
  `needsReview`). A coluna `extractedValue` é `String` não-nula no schema atual, então `""` satisfaz o
  contrato sem inventar um valor. É coerente com a decisão de `data` como fonte de verdade. Minor: documentar
  essa convenção na spec (já há comentário no adapter).
- **(c) Endpoint recebe o `sheet` estruturado — coerente com a fronteira.** O `design.md` fixa o contrato de
  entrada = campos já extraídos (OCR/Roboflow fora de escopo, atrás do port). O endpoint recebendo
  `ExtractedStubSheet`/`ExtractedHeightSheet` é fiel a essa fronteira. A ressalva é de **forma** (falta DTO
  validado), não de **escopo** — ver major abaixo.

## Arquivos Revisados

| Arquivo                                                                              | Status       | Problemas |
| ------------------------------------------------------------------------------------ | ------------ | --------- |
| `domain/services/document-classifier.service.ts` (+ .spec)                           | ✅ Ok        | 0         |
| `application/ports/extracted-sheet.ts`                                               | ✅ Ok        | 0         |
| `application/ports/ingestion-parsed-record.ts`                                       | ✅ Ok        | 1 (minor) |
| `domain/services/engineering-sheet.parser.ts` (+ .spec)                              | ✅ Ok        | 1 (minor) |
| `application/ports/review-queue.port.ts`                                             | ✅ Ok        | 0         |
| `application/use-cases/enqueue-parsed-record.use-case.ts` (+ .spec)                  | ✅ Ok        | 0         |
| `infrastructure/persistence/prisma-review-queue.adapter.ts`                          | ✅ Ok        | 0         |
| `application/use-cases/ingest-engineering-sheet.use-case.ts` (+ .spec)               | ✅ Ok        | 0         |
| `presentation/controllers/project-ingestion.controller.ts`                           | ⚠️ Problemas | 1 (major) |
| `project-ingestion.module.ts`                                                        | ✅ Ok        | 0         |
| `infrastructure/persistence/__integration__/prisma-review-queue.adapter.int-spec.ts` | ✅ Ok        | 0         |
| `Docs/.specs/25_DOCUMENT_INGESTION.md §13`                                           | ✅ Ok        | 0         |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

- **Endpoint de ingestão sem DTO validado / sem schema no Swagger**
  (`presentation/controllers/project-ingestion.controller.ts:120`). O handler faz
  `@Body() dto: IngestEngineeringSheetInput`, mas `IngestEngineeringSheetInput` é uma **interface TS**, não uma
  classe com decorators `class-validator`. O `main.ts` registra `ValidationPipe({ whitelist: true,
forbidNonWhitelisted: true, transform: true })`; para uma interface o `metatype` resolve para `Object` e o
  pipe **não valida nada** — o corpo cru passa direto ao use case. Consequências: (1) nenhuma validação de
  `workId`/`filename`/`sheet` na borda (a única defesa é o `if (!input.workId)` no use case → mensagem genérica
  500/400, e um `sheet` malformado só falha fundo adentro no parser); (2) o `forbidNonWhitelisted` **não**
  rejeita campos extras (comportamento inconsistente com `upload`/`validate`, que usam DTOs decorados —
  `UploadProjectDto`/`ValidateExtractedDataDto`); (3) o Swagger não publica schema de corpo (sem `@ApiBody`),
  degradando a doc da API. Diverge do padrão de presentation do próprio módulo.

  **Correção sugerida**: criar um DTO de apresentação decorado (classes aninhadas + `@ValidateNested`/`@Type`),
  por exemplo:

  ```ts
  // presentation/dtos/ingest-engineering-sheet.dto.ts
  export class IngestEngineeringSheetDto {
    @ApiProperty() @IsString() @IsNotEmpty() workId!: string;
    @ApiProperty() @IsString() @IsNotEmpty() filename!: string;
    @ApiPropertyOptional({
      enum: ["STUB_DRAWING", "HEIGHT_FORMATION", "UNKNOWN"],
    })
    @IsOptional()
    @IsIn(["STUB_DRAWING", "HEIGHT_FORMATION", "UNKNOWN"])
    documentTypeOverride?: EngineeringDocumentType;
    @ApiProperty()
    @ValidateNested()
    @Type(() => ExtractedSheetDto)
    sheet!: ExtractedSheetDto; // modela ExtractedStubSheet | ExtractedHeightSheet
  }
  ```

  Manter a interface `IngestEngineeringSheetInput` como contrato do use case (application) e mapear
  DTO→input na presentation. Alternativa mínima, se a modelagem completa do `sheet` for adiada: ao menos
  decorar `workId`/`filename`/`documentTypeOverride` e adicionar `@ApiBody`, documentando que `sheet` é
  validado estruturalmente pelo parser. A ausência de validação profunda do `sheet` é compreensível no escopo
  (o contrato real de extração virá com a integração OCR), mas os campos de controle deveriam ser validados.

### 🟢 Minor

- **Imports de contrato poderiam ser `import type` para tornar a fronteira explícita**
  (`application/ports/ingestion-parsed-record.ts:1`, `domain/services/engineering-sheet.parser.ts:1`). Hoje
  funcionam como type-only por elisão do compilador, mas um `import type { StubDrawingParsedData, ... }`
  documenta a intenção e fica à prova de `verbatimModuleSyntax` se o tsconfig mudar no futuro. Sem impacto
  funcional atual.

- **`mapModules` não guarda entrada `undefined` como `mapSegments` faz**
  (`domain/services/engineering-sheet.parser.ts:168`). `mapSegments` tem `if (!measured) continue;`;
  `mapModules` assume todo valor presente (`Record<string, Measured>` — tipo garante). É consistente com o
  tipo, mas, como o dado vem de extração OCR (fonte potencialmente irregular no futuro adapter), um guard
  simétrico barataria robustez. Opcional; não é defeito contra o contrato.

- **Convenção de `key` do `ReviewField` ainda não especificada** (design.md — Open Questions). O caminho
  `variants[i].geometry.top.x` é estável e suficiente, mas o int-spec usa `@@unique([reviewItemId, key])`:
  nomes de módulo/segmento com caracteres especiais (ex.: `"EXTENSAO 4,5m"`) entram literalmente na `key`
  (`composition.modules.EXTENSAO 4,5m`). Funciona (verificado), porém vale registrar a convenção quando a UI
  de validação consumir essas keys. Deferível, como o próprio design anota.

## ✅ Destaques Positivos

- **Parser é serviço de domínio puro e determinístico.** `EngineeringSheetParser` não depende de NestJS,
  Prisma nem relógio/aleatoriedade; é exercitável por fixtures e devolve `IngestionParsedRecord` com
  `fields[]` carregando a confiança por campo — exatamente a decisão do design (RN-205 fica no enfileiramento,
  não no parser). A seleção por `documentType` recusa tipos não suportados com erro explícito.

- **Ausência ≠ zero honrada em todas as camadas.** No parse: segmento ausente não entra no `data`
  (`mapSegments` devolve `undefined` quando vazio; spread condicional `...(segments ? { segments } : {})`);
  `compatibility`/`stayLocation` ausentes omitidos; `composition` vira `{}` sem `modules` fabricados. No
  round-trip JSONB (int-spec): `segments.A` preservado e `locationTableRowCount: 0` mantido sem fabricar seed
  (V-214). Testes de unidade e integração cobrem o invariante diretamente.

- **Hexagonal correto.** `ReviewQueuePort` como `abstract class` (token de DI) em `application/ports/`;
  `PrismaReviewQueueAdapter extends ReviewQueuePort` em `infrastructure/`; wiring
  `{ provide: ReviewQueuePort, useClass: PrismaReviewQueueAdapter }` no módulo. O `project-ingestion`
  permanece desacoplado do contexto `validation` (que só lê/aprova) e do `tower-catalog` (só o tipo do
  contrato, sem import de módulo). Dependências fluem presentation → application → domain.

- **RN-207 provada estruturalmente.** O `EnqueueParsedRecordUseCase` não tem dependência de `tower-catalog`; o
  único efeito é `reviewQueue.enqueue`. O teste "o único destino é a fila" asserta `toHaveBeenCalledTimes(1)`,
  garantindo que nada é registrado no catálogo antes da aprovação — consistente com o evento de aprovação
  preexistente (grupo anterior) ser a única rota de persistência no destino.

- **RN-205 com limite configurável e fronteira certa.** `lowConfidenceThreshold = 0.6` como constante nomeada
  (sem número mágico espalhado); `needsReview = confidence < threshold`. Testes cobrem acima e abaixo do
  limite. A decisão de confiança vive no enfileiramento, mantendo o parser puro.

- **`workId` obrigatório (RN-510) validado cedo** com `BadRequestException` e mensagem citando a regra; teste
  garante que o port não é acionado sem `workId`.

- **Classificador RN-214 robusto e testado.** Regex ancorada na convenção `LT-L-GERAL-{TypeCode}-{SheetType}`,
  `ES-A0 → STUB_DRAWING`, `ES-A1/A2 → HEIGHT_FORMATION`, fora da convenção → `UNKNOWN` (nunca tipo arbitrário),
  override manual prevalece, V-213 informativo só para `STUB_DRAWING` (teste negativo confirma ausência em
  `HEIGHT_FORMATION`). Cobre todos os Scenarios da spec delta.

- **Integração real (Testcontainers/Postgres 16).** O int-spec enfileira `TOWER_STUB` e `TOWER_HEIGHT`,
  verifica `entityType`/`status=PENDING`/`workId`, round-trip JSONB íntegro, `needsReview` por campo e
  presença na fila pendente da obra — contra o banco real, não mock. Reaproveita o harness de testcontainer do
  `tower-catalog`.

- **Gate livre de Docker.** O alvo `test` usa `testRegex: ".*\\.spec\\.ts$"` (não casa `*.int-spec.ts`); o
  int-spec roda só em `test:int` (`jest-integration.json`, `--runInBand`). `npm run gate` executa
  `nx run-many -t lint test build` — não invoca `test:int` nem Docker. Confirmado nos arquivos de config.

- **Rastro de specs correto.** `Docs/.specs/25_DOCUMENT_INGESTION.md §13` marca o parser/classificação/
  enfileiramento como **definidos**, aponta para as três capabilities e preserva o que segue fora de escopo
  (OCR/Roboflow real). Coerente com a `proposal.md`.

- **Idioma e Clean Code.** Identificadores, tipos, enums e `key`s em inglês; comentários e `describe`/`it` em
  pt-BR citando IDs (RN-205/207/214/220, V-213/V-214). Sem `any` na superfície de produção (os `as never`/
  `as unknown` existem só em helpers de teste e no cast `Prisma.InputJsonValue`, aceitável na borda do
  adapter). Funções curtas, verbais, com early returns; helpers privados de mapeamento bem fatorados.

## Conformidade com Padrões

| Padrão                                                       | Status |
| ------------------------------------------------------------ | ------ |
| Arquitetura (camadas/ports/adapters; type-only no contrato)  | ✅     |
| Idioma (código EN / comentários e testes pt-BR)              | ✅     |
| Regras de domínio (ausência≠zero, RN-205/207/214/220, V-214) | ✅     |
| Clean Code                                                   | ✅     |
| Testes (TDD, cobertura, runners; gate sem Docker)            | ✅     |

Notas:

- **Arquitetura ✅**: domínio puro (classifier/parser), outbound port + adapter Prisma, sem acoplamento de
  runtime ao `tower-catalog` (só tipo) nem ao `validation`. O único ajuste de camada é de **presentation**
  (DTO ausente — major), que não viola a direção das dependências mas quebra a consistência da borda HTTP.
- **Regras de domínio ✅**: `Decimal`/`float` — o parser trabalha com `number` em memória e grava em `Json`
  (JSONB), não persistindo grandeza física em coluna `float`; a materialização em `Decimal`/`NUMERIC` ocorre
  no `tower-catalog` após aprovação (fora desta change). Ausência≠zero, RN-207 (nada no destino antes da
  aprovação), RN-205 (needsReview por confiança), RN-214 (classificação), RN-220 (1 ParsedRecord por
  documento) e V-214 (locationTableRowCount=0 sem seed) todos cobertos.
- **Testes ✅**: TDD respeitado (tasks de teste antecedem implementação); 21 testes de unidade +
  integração Postgres verdes conforme verificado; runners corretos (Jest unit `.spec.ts`, int `.int-spec.ts`).

## Recomendações

Prioridade (antes do QA/produção):

1. **(Major) Criar DTO decorado para o endpoint `POST engineering-sheet/ingest`** com `class-validator` +
   `@ApiBody`/`@ApiProperty`, validando ao menos `workId`/`filename`/`documentTypeOverride` e modelando o
   `sheet`. Mapear DTO → `IngestEngineeringSheetInput` na presentation, mantendo a interface no application.
   Alinha a borda HTTP ao padrão do módulo e dá validação/doc reais.

Opcional / rastreamento (não bloqueiam):

2. (Minor) Trocar os imports do contrato por `import type` em `ingestion-parsed-record.ts` e
   `engineering-sheet.parser.ts` para tornar a fronteira type-only explícita e à prova de mudança de tsconfig.
3. (Minor) Adicionar guard simétrico (`if (!measured) continue;`) em `mapModules` para robustez futura frente
   a extração OCR irregular.
4. (Minor) Registrar na spec a convenção de `key` dos `ReviewField` e a convenção `extractedValue: ""` (valor
   canônico em `ReviewItem.data`) quando a UI de validação for projetada.

## Veredito

**Aprovado com observações.** A change entrega integralmente as tasks 1.1–5.2 (13/13) e cumpre o objetivo:
classificação RN-214, parser determinístico de domínio puro (ES-A0/ES-A1 → contrato do `tower-catalog`,
ausência≠zero), e enfileiramento de `ReviewItem` com RN-205/RN-207/RN-220 — tudo em conformidade com a Clean
Architecture/Hexagonal e com as decisões do `design.md`. As três perguntas do prompt se resolvem
favoravelmente: o import do contrato é type-only de fato (sem acoplamento de runtime), o `extractedValue: ""`
é aceitável (valor canônico em `data`, round-trip JSONB verificado), e o endpoint recebendo o `sheet`
estruturado é fiel à fronteira "campos já extraídos". Gate verde sem Docker; integração contra Postgres 16
real. **Sem problemas críticos.** O único ponto a corrigir antes de produção é **major**: o endpoint de
ingestão não usa DTO decorado, ficando sem validação de entrada em runtime e sem schema no Swagger,
divergindo do padrão dos demais endpoints do módulo. Corrigido o DTO (e, opcionalmente, os minors), a change
está pronta para `/executar-qa` e subsequente archive.

## Resolução dos achados (pós-review)

- **Major (validação do endpoint)**: criado `IngestEngineeringSheetDto` decorado com class-validator
  (`workId`/`filename` `@IsString @IsNotEmpty`, `documentTypeOverride` `@IsOptional @IsIn`, `sheet`
  `@IsObject`) + `@ApiProperty`; o controller agora recebe o DTO e mapeia para o input do use case. O
  `ValidationPipe` global passa a validar o corpo.
- **Minor (import type)**: `ingestion-parsed-record.ts` e `engineering-sheet.parser.ts` passaram a usar
  `import type` para o contrato do `tower-catalog`, tornando explícita a dependência type-only.
- Minors restantes (guard simétrico em `mapModules`, documentar convenção de `key`/`extractedValue`) aceitos
  como baixos; não endereçados. Gate verde (4 projetos) após as correções.
