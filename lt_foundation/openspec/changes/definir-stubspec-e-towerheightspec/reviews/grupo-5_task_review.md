# Review do Grupo 5 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado

## Resumo

O Grupo 5 (tasks 5.1–5.3) fecha o fluxo pós-aprovação **ingestão→catálogo** e a **consulta de
compatibilidade** do `tower-catalog`, com desacoplamento entre contextos via evento de domínio. A entrega:

- **Schema**: `ReviewEntityType` ganha `TOWER_STUB`/`TOWER_HEIGHT` (migração aditiva, comentada com RN-220) e
  `ReviewItem.data Json?` (payload parseado sob revisão, transportado no evento).
- **Validation (emissor)**: `ReviewItemApprovedEvent` + constante `REVIEW_ITEM_APPROVED`; novo
  `ApproveReviewItemUseCase` que aprova (via `PrismaReviewRepository.approve`) e publica o evento com
  `emitAsync`; o controller passa a usar o use case; o módulo o provê.
- **Tower-catalog (consumidor)**: contrato `StubDrawingParsedData`/`HeightFormationParsedData` em
  `application/ports/parsed-data.ts`; `ParsedDataAssembler` que traduz `data`→payloads do grupo 3, expande
  variantes (1 doc → N specs) e sinaliza V-214; `CheckStubCompatibilityUseCase` (consulta bloqueante);
  `ReviewItemApprovedListener` (`@OnEvent`, adapter inbound) que filtra por `entityType` e chama os use cases
  de registro do grupo 3.
- **Wiring**: `TowerModule` liga ports→adapters, provê use cases, assembler e listener; `AppModule` importa
  `EventEmitterModule.forRoot()` + `TowerModule` — fechando o item de rastreamento do review do Grupo 4
  (binding de DI dos adapters).
- **E2E**: `approve-to-catalog.int-spec.ts` (Testcontainers/Postgres 16) prova aprovar `TOWER_STUB`/
  `TOWER_HEIGHT` → persistência real no catálogo; V-214 (seed não fabricado); `entityType` alheio ignorado.

A qualidade mantém o padrão alto dos Grupos 1–4. As decisões do usuário (orquestração por evento; `data` como
fonte do payload; contrato = grupo 3, não o schema legado da spec 25 §9.2/§9.3) estão corretamente
documentadas em `design.md` e implementadas de forma coerente. Reproduzi a verificação: `nx run @lt/api:test`
= 19 suítes / 110 testes verdes; `jest --listTests` não lista nenhum `*.int-spec.ts` (0) — o gate permanece
livre de Docker. (Nota: o prompt citou 111 unit; medi 110 via cache do Nx — diferença de contagem irrelevante,
todas verdes.)

Não há problemas críticos nem major. Os achados são minor/rastreamento.

## Arquivos Revisados

| Arquivo                                                                              | Status | Problemas |
| ------------------------------------------------------------------------------------ | ------ | --------- |
| `apps/api/prisma/schema.prisma` (enum += TOWER_STUB/HEIGHT; ReviewItem.data)         | ✅ Ok  | 0         |
| `validation/application/events/review-item-approved.event.ts`                        | ✅ Ok  | 0         |
| `validation/application/use-cases/approve-review-item.use-case.ts`                   | ✅ Ok  | 0         |
| `validation/presentation/validation.controller.ts`                                   | ⚠️     | 1 (minor) |
| `validation/validation.module.ts`                                                    | ✅ Ok  | 0         |
| `tower-catalog/application/ports/parsed-data.ts`                                     | ✅ Ok  | 0         |
| `tower-catalog/application/services/parsed-data.assembler.ts` (+ .spec)              | ✅ Ok  | 0         |
| `tower-catalog/application/use-cases/check-stub-compatibility.use-case.ts` (+ .spec) | ✅ Ok  | 0         |
| `tower-catalog/presentation/listeners/review-item-approved.listener.ts` (+ .spec)    | ✅ Ok  | 0         |
| `tower-catalog/tower.module.ts`                                                      | ✅ Ok  | 0         |
| `apps/api/src/app.module.ts` (EventEmitter + TowerModule)                            | ✅ Ok  | 0         |
| `tower-catalog/.../__integration__/approve-to-catalog.int-spec.ts`                   | ✅ Ok  | 0         |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

Nenhum.

### 🟢 Minor

- **`catch (e: any)` no `approve` do controller (`validation.controller.ts:94`).** O bloco captura o erro do
  use case como `any` e remapeia para `BadRequestException(e.message)`. É **pré-existente** (já estava em
  `main`; o grupo só trocou o alvo chamado de `this.repo.approve` para `this.approveReviewItem.execute`), e o
  lint do projeto não acusa, mas é o único `any` na superfície tocada e o AGENTS pede "sem `any`". Sugestão
  (opcional, não bloqueante):

  ```ts
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Falha ao aprovar o item.";
    throw new BadRequestException(message);
  }
  ```

  Observação adicional de granularidade de erro: hoje tanto a falha de regra (`V-301` campos não
  inspecionados) quanto uma eventual falha do listener de persistência viram o mesmo `400`. Como o
  `emitAsync` é aguardado dentro do use case, uma exceção no `ReviewItemApprovedListener` propagaria e o item
  já estaria marcado `APPROVED` no banco (o `update` ocorre antes do `emitAsync`). Não é um problema do escopo
  desta change — a aprovação e a persistência no catálogo não estão numa transação —, mas vale registrar para
  um grupo futuro (ver Recomendações).

- **Tipagem do payload do evento via `as StubDrawingParsedData` no listener (`review-item-approved.listener.ts:34,51`).**
  `event.data` é `unknown` (correto — o evento não deve conhecer o shape de cada consumidor) e o listener o
  afunila com `as` para o contrato do grupo 3. É o ponto de fronteira natural e idêntico em espírito à dupla
  asserção dos mappers JSONB já aceita no Grupo 4. O risco (payload malformado vindo da ingestão) é mitigado
  por: o campo só é populado pela pipeline controlada, e o `RegisterStubSpecUseCase`/`TowerHeightSpec`
  reconstroem VOs via construtor, que revalidam invariantes (ex.: `TheoreticalStayLocationVO > 0`). Opcional:
  um parse/guard leve (Zod) na fronteira do assembler se o `data` passar a vir de origem menos controlada.

- **`locationTableRowCount` ausente (undefined) não dispara V-214 — apenas `=== 0` dispara
  (`parsed-data.assembler.ts:39`).** A lógica é `data.locationTableRowCount === 0`, então um payload de
  `TOWER_HEIGHT` **sem** o campo (undefined) preserva o `stayLocation` e não emite alerta. Isso está
  **correto** conforme o contrato (V-214 = "tabela retorna 0 linhas"; ausência do contador ≠ 0 linhas), e é
  coerente com "ausência ≠ zero". Registro apenas para deixar explícito que o comportamento é intencional e
  que a pipeline de ingestão (fora de escopo) deve sempre popular `locationTableRowCount` quando houver tabela
  de locação — caso contrário uma tabela vazia poderia escapar como `undefined`. Sem ação neste grupo.

## ✅ Destaques Positivos

- **Desacoplamento entre contextos exemplar (ADR 0002 / Hexagonal).** O `validation` emite um evento com
  payload `unknown` e **não conhece** nenhum consumidor — o comentário do evento e do `ApproveReviewItemUseCase`
  deixam isso explícito ("a validação não conhece os contextos consumidores"). O `tower-catalog` consome via
  `ReviewItemApprovedListener` (`@OnEvent`), um **adapter inbound** corretamente alojado em `presentation/`,
  que não vaza framework para `application/`/`domain/`. A alternativa acoplada (use case da validação chamando
  o do catálogo) foi explicitamente descartada em `design.md`. Direção de dependência preservada: o listener
  (presentation) → use cases (application) → domínio; o `validation` depende só da constante/interface do
  evento, não do catálogo.

- **RN-207 honrada ponta a ponta — defesa em profundidade.** Nada persiste fora do evento pós-aprovação: (1)
  o evento só é emitido **após** `repo.approve` (que já barra campos não inspecionados — V-301); (2) o listener
  monta payloads com `status: "APPROVED"`; (3) os use cases de registro do grupo 3 **revalidam**
  `record.status !== "APPROVED"` e lançam `BadRequestException`. Mesmo que um caminho futuro emita o evento sem
  aprovação, o guard do grupo 3 ainda barra a persistência. O E2E prova o caminho feliz contra Postgres real.

- **RN-220 (destino por entityType) implementada fielmente.** O listener roteia `TOWER_STUB` →
  `RegisterStubSpecUseCase` e `TOWER_HEIGHT` → `RegisterTowerHeightSpecUseCase`, e **ignora** qualquer outro
  `entityType` (early return) e `data` nula — ambos cobertos por teste unitário e o caso "FOUNDATION ignorado"
  também no E2E (`findByWork` retorna só o stub do teste anterior). Bate com a tabela RN-220 da spec 25 §.

- **V-214 tratada como alerta, sem seed silencioso (ausência ≠ zero).** Quando `locationTableRowCount === 0`,
  o `ParsedDataAssembler` acumula um alerta textual (`"V-214: ..."`) e zera o `stayLocation` para `undefined`
  — **mas mantém** a composição de alturas (que não depende da tabela de locação). O listener loga o alerta
  via `Logger.warn`. O E2E confirma contra Postgres: `hasStayLocation() === false` e
  `composition.quantityOf("TRONCO SUPERIOR") === 1`. A ausência nunca vira zero. Coerente com spec 25 §
  (V-214 = Alerta) e fecha a pendência de rastreamento que vinha desde o Grupo 1.

- **Consulta de compatibilidade bloqueante bem desenhada (V-106/V-208/V-504).** O
  `CheckStubCompatibilityUseCase` mantém a regra no domínio (`StubSpec.isSectionCompatible`) e só orquestra:
  retorna `blocking: true` em **três** situações distintas e explicadas por `reason` — stub ausente (ausência
  ≠ zero: não se afirma compatibilidade sem dado), faixa desconhecida (exige revisão) e seção fora da faixa.
  O `StubCompatibilityResult` separa `found`/`compatible`/`blocking`, o que dá à seleção de fundação a
  granularidade para distinguir "não há dado" de "há dado e é incompatível". As 4 situações estão cobertas por
  teste unitário com o port mockado, mapeando diretamente o Scenario "Stub incompatível com a fundação" da
  spec delta.

- **Assembler concentra a expansão de variantes e isola o contrato de ingestão do domínio.** `assembleStub`
  expande 1 documento em N `StubSpecPayload` (um por pé/extensão) e `assembleHeight` em N
  `TowerHeightSpecPayload`, injetando o `workId` do evento (não do payload — decisão documentada). A separação
  `parsed-data.ts` (shape da ingestão) vs `parsed-record.ts` (payload do domínio do grupo 3) é limpa e o
  comentário cita a divergência deliberada do schema legado da spec 25 §9.3.

- **Wiring de DI completo e o rastreamento do Grupo 4 fechado.** `TowerModule` provê
  `{ provide: StubSpecRepository, useClass: Postgres...Adapter }` (idem height), todos os use cases, o
  assembler e o listener; `AppModule` importa `EventEmitterModule.forRoot()` e `TowerModule`. Isso resolve o
  item 1 das Recomendações do review do Grupo 4 (sem o binding, o use case do grupo 3 não resolveria o port em
  runtime). O E2E monta o grafo com `EventEmitterModule.forRoot()` e `app.init()` (que registra os `@OnEvent`),
  provando que o fluxo funciona de ponta a ponta no runtime real do Nest.

- **`emitAsync` (não `emit`) é a escolha correta.** Como a persistência no catálogo acontece no listener e
  precisa ocorrer dentro do ciclo de vida da requisição de aprovação, `await emitAsync` aguarda os listeners
  assíncronos — o comentário justifica a escolha. Com `emit` (fire-and-forget) o E2E teria corrida e a
  persistência poderia não ter ocorrido quando o `findByKey` roda.

- **Idioma correto.** Identificadores, enum values, colunas, tipos em inglês; comentários e `describe`/`it`
  em pt-BR citando IDs (RN-220, RN-207/ADR 0004, V-214, V-106/V-208/V-504). Mensagens de erro/alerta ao
  usuário em pt-BR. Sem número mágico, métodos curtos (handle do listener ~35 linhas, ≤ 3 níveis via early
  return), sem flags booleanas de comportamento.

## Conformidade com Padrões

| Padrão                                                                               | Status                            |
| ------------------------------------------------------------------------------------ | --------------------------------- |
| Arquitetura (evento desacopla contextos; listener = adapter inbound; ports/adapters) | ✅                                |
| Idioma (código EN / comentários e testes pt-BR)                                      | ✅                                |
| Regras de domínio (RN-220, RN-207, V-214 ausência≠zero, Decimal)                     | ✅                                |
| Clean Code                                                                           | ✅ (1 `any` pré-existente, minor) |
| Testes (TDD, cobertura, runners; gate sem Docker)                                    | ✅                                |

Notas:

- **Arquitetura ✅**: `@nestjs/event-emitter` aparece só na borda (use case emissor em `application/` do
  validation — aceitável, é orquestração de aplicação — e no listener em `presentation/` do tower-catalog). O
  domínio de ambos os contextos permanece **intacto** (nenhum arquivo de `domain/` foi tocado no grupo). O
  `validation` não importa nada de `tower-catalog` e vice-versa, exceto o listener importando a
  constante/interface do evento — dependência unidirecional e sobre um contrato estável, não sobre
  implementação.
- **Regras de domínio ✅**: V-214 é alerta (spec 25 §ok), seed não fabricado; compatibilidade bloqueante nos
  3 casos; `Decimal`→`number` na fronteira já tratado no Grupo 4 e não regredido aqui. `ReviewItem.data` é
  `Json?` (ausência explícita, não default).
- **Testes ✅**: Jest `*.spec.ts` (unit, 110 verdes) e `*.int-spec.ts` (E2E Testcontainers/Postgres). Os
  adapters externos não entram (nenhum Roboflow/Document AI neste grupo). `jest --listTests` = 0 int-specs no
  target `test` → **gate não depende de Docker**, reproduzido aqui. TDD respeitado (assembler/use case/listener
  têm `.spec` cobrindo cenários dos specs, incluindo bordas: data nula, entityType alheio, faixa desconhecida,
  tabela vazia).

## Recomendações

Opcional / rastreamento (não bloqueiam o grupo):

1. (Minor) Trocar `catch (e: any)` por `catch (e: unknown)` com narrowing no `approve` do controller — remove
   o único `any` da superfície; pré-existente de `main`.
2. (Rastreamento — grupo futuro / `foundation-design`) Avaliar **atomicidade** entre aprovar o `ReviewItem` e
   persistir no catálogo. Hoje `repo.approve` (update para `APPROVED`) ocorre **antes** do `emitAsync`; se o
   listener falhar, o item fica `APPROVED` sem o dado no catálogo e o erro vira um `400` genérico. Opções:
   transação abrangendo emissão, outbox pattern, ou reprocessamento idempotente (os registros já são upsert
   por chave de negócio, o que ajuda). Fora do escopo desta change.
3. (Minor, herdado do Grupo 4) Considerar um guard/parse (Zod) do `event.data` na fronteira do assembler se a
   origem do `data` deixar de ser a pipeline controlada.
4. (Rastreamento — task 6.2) Atualizar o rastro em `Docs/.specs/00_INDEX.md §7` e `10_DOMAIN_OVERVIEW.md §5`
   (pendente no Grupo 6, não neste).

## Veredito

**Aprovado.** O Grupo 5 cumpre integralmente as tasks 5.1–5.3: o fluxo pós-aprovação ingestão→catálogo é
orquestrado por **evento de domínio** (desacoplando `validation` de `tower-catalog` conforme ADR 0002, com o
listener como adapter inbound), **RN-220** roteia por `entityType` e ignora o alheio, **RN-207** é honrada em
profundidade (evento só pós-aprovação + guard revalidado no grupo 3), **V-214** é alerta sem seed silencioso
(ausência ≠ zero, provado contra Postgres real), e a consulta de compatibilidade é **bloqueante** nos três
casos (ausente / faixa desconhecida / fora da faixa), apoiando V-106/V-208/V-504. O wiring de DI fecha o item
de rastreamento do Grupo 4. Idioma e Clean Code em ordem; os achados são minor/rastreamento (um `any`
pré-existente no controller, asserção de tipo na fronteira do listener, e a nota de atomicidade aprovação↔
persistência para um grupo futuro). O gate continua **livre de Docker** (0 int-specs no target `test`,
verificado por `jest --listTests`), com 110 unit verdes e o E2E approve→catálogo verde contra Postgres 16.
Pode seguir para o Grupo 6 (verificação de integração e atualização do rastro nas specs de negócio).
