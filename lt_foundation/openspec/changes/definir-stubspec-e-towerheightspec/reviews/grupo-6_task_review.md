# Review do Grupo 6 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado

## Resumo

O Grupo 6 (tasks 6.1–6.2) **fecha a change**: adiciona a verificação de integração ponta a ponta com fixtures
realistas (ES-A0/ES-A1) e atualiza o rastro nas specs de negócio. A entrega:

- **6.1 — E2E (`catalog-population.int-spec.ts`)**: monta um Nest app real (`EventEmitterModule.forRoot()` +
  `app.init()`) contra Postgres 16 via Testcontainers e exercita o **fluxo completo**: cria um `ReviewItem`
  com `data`, chama `ApproveReviewItemUseCase.execute` → `PrismaReviewRepository.approve` → `emitAsync` →
  `ReviewItemApprovedListener` (`@OnEvent`, registrado no `app.init()`) → `ParsedDataAssembler` → use cases de
  registro do grupo 3 → adapters Postgres → e então **consulta por chave** via `FindStubSpecUseCase`/
  `FindTowerHeightSpecUseCase`. Não há atalho: a persistência ocorre pelo mesmo caminho de produção, não por
  chamada direta aos use cases de registro.
- **Fixtures (`fixtures/es-a0-a1.fixtures.ts`)**: `ES_A0_STUB` (StubDrawingParsedData, N51SL, duas variantes
  de pé A/B por extensão 0) e `ES_A1_HEIGHT` (HeightFormationParsedData, N51CR, duas alturas com seed teórico
  A/B/C/D/H/L). Tipadas pelo contrato real `StubDrawingParsedData`/`HeightFormationParsedData` da ingestão —
  qualquer divergência de shape quebraria a compilação do teste.
- **6.2 — Rastro de specs**: `00_INDEX.md §7` com a pendência das entidades **riscada e marcada RESOLVIDO**
  (referência à change e às capabilities); `10_DOMAIN_OVERVIEW.md §4.3` passa a citar `StubSpec`/
  `TowerHeightSpec` apontando para a nova **§5.8**, que define as duas entidades (sketches TS fiéis ao código)
  e expande `ReviewItem.entityType` com `TOWER_STUB`/`TOWER_HEIGHT` (coerente com o enum Prisma do Grupo 5).

A verificação citada no prompt confere com o código: o alvo `test` usa `testRegex: ".*\\.spec\\.ts$"`, que
**não** casa `*.int-spec.ts` (o separador antes de `spec` é `-`, não `.`), e os int-specs rodam apenas no
alvo dedicado `test:int` (`jest-integration.json --runInBand`). Logo o **gate permanece livre de Docker** e o
E2E `catalog-population` roda só sob `nx run @lt/api:test:int` (Postgres real).

Não há problemas críticos nem major. O único achado é minor/rastreamento: o rastro aponta para
`openspec/specs/tower-catalog/...` enquanto as specs delta ainda vivem em `openspec/changes/.../specs/` (o
diretório `openspec/specs/` só tem `.gitkeep` até o archive) — ponteiro correto pós-archive, hoje ainda não
materializado.

## Arquivos Revisados

| Arquivo                                                             | Status | Problemas |
| ------------------------------------------------------------------- | ------ | --------- |
| `tower-catalog/.../__integration__/fixtures/es-a0-a1.fixtures.ts`   | ✅ Ok  | 0         |
| `tower-catalog/.../__integration__/catalog-population.int-spec.ts`  | ✅ Ok  | 0         |
| `Docs/.specs/00_INDEX.md` (§7 — pendência RESOLVIDO)                | ⚠️     | 1 (minor) |
| `Docs/.specs/10_DOMAIN_OVERVIEW.md` (§4.3 + §5.8 + enum entityType) | ⚠️     | 1 (minor) |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

Nenhum.

### 🟢 Minor

- **Ponteiro de rastro para `openspec/specs/tower-catalog/` ainda não materializado**
  (`Docs/.specs/00_INDEX.md:237`, `10_DOMAIN_OVERVIEW.md §4.3` e `§5.8`). As três referências apontam para
  `openspec/specs/tower-catalog/stub-spec/` e `.../tower-height-spec/`, mas `openspec/specs/` contém apenas
  `.gitkeep` — as specs delta vivem em `openspec/changes/definir-stubspec-e-towerheightspec/specs/tower-catalog/`.
  O ponteiro só fica válido **após** `/openspec-sync-specs` ou `/openspec-archive-change`, que é exatamente o
  próximo passo do workflow (ver `tasks.md — Workflow follow-up`). É coerente com a própria `proposal.md`
  (que usa o mesmo caminho `openspec/specs/tower-catalog/`) e com o Grupo 5, portanto **intencionalmente
  forward-looking** — não um erro de digitação. Sem ação neste grupo; apenas garantir que o archive
  efetivamente promova as capabilities para `openspec/specs/` (caso contrário o link ficará permanentemente
  pendurado). Alternativa, se quiser rastro à prova de ordem: citar também o caminho atual da change entre
  parênteses.

- **`segments.C` presente como letra no VO mas não exercitado pelas fixtures** (observação, não defeito). As
  fixtures cobrem segmentos A/B; o `StubGeometryVO` aceita A–I. Fica fora do escopo de 6.1 (o objetivo é o
  fluxo ponta a ponta, não a cobertura exaustiva de todos os segmentos, já coberta nos testes de unidade do
  Grupo 1). Nenhuma ação.

## ✅ Destaques Positivos

- **6.1 exercita o fluxo real ponta a ponta, sem atalho.** O teste **não** chama `RegisterStubSpecUseCase`
  diretamente: cria o `ReviewItem` e invoca `ApproveReviewItemUseCase`, deixando o evento
  (`REVIEW_ITEM_APPROVED`, `emitAsync`) acionar o `ReviewItemApprovedListener` registrado por `app.init()`.
  Assim o teste prova **aprovação → evento → assembler → registro → persistência Postgres → consulta por
  chave** no runtime real do Nest, cobrindo o mesmo grafo de DI de produção (bindings `StubSpecRepository`/
  `TowerHeightSpecRepository` → adapters Postgres). É a verificação de integração que faltava fechar a change.

- **Fixtures tipadas pelo contrato de ingestão (compile-time safety).** `ES_A0_STUB`/`ES_A1_HEIGHT` são
  anotadas com `StubDrawingParsedData`/`HeightFormationParsedData` (os mesmos tipos consumidos pelo assembler
  e pelo listener). Qualquer deriva futura do contrato quebra a compilação do fixture — o teste não pode
  divergir silenciosamente do shape real. Os valores são realistas e rastreados a
  `VALIDACAO-CONTEXTO-TECNICA-V1` (stub N51SL cotas topo/base + A/B; alturas N51CR 37,5/43,5 m com A/B/C/D/H/L
  em mm), não placeholders.

- **Ausência ≠ zero provado contra Postgres real (não contra mock).** `legB` traz só o segmento A; a asserção
  `legB.geometry.segments.B` → `toBeUndefined()` percorre o round-trip JSONB completo (mapper → `jsonb` →
  mapper) e confirma que um segmento não declarado volta como `undefined`, nunca `0`. Idem o terceiro teste:
  chave inexistente (`extension "9", leg "D"`) → `findStub` retorna `null`, não um objeto zerado. Isso valida
  o invariante central da change no único lugar onde ele poderia regredir: a serialização.

- **Seed THEORETICAL verificado após persistência.** `h375.theoreticalStayLocation().status === "THEORETICAL"`,
  `.a === 12000` e `isUsableAsFinalLocation() === false` confirmam que o VO `TheoreticalStayLocationVO`
  sobrevive ao round-trip com o status correto e que a entidade mantém a regra RN-208/RN-209 (seed nunca é
  locação final). `composition.quantityOf("EXTENSAO 4,5m") === 3` valida o `MastCompositionVO` ponta a ponta.
  Cobre diretamente os Scenarios "Seed teórico de locação dos estais" e "Consulta da composição por altura" da
  capability `tower-height-spec`.

- **6.2: sketches das specs fiéis ao código.** A §5.8 descreve `StubSpec` (workId/towerType/extension/leg/
  geometry/`compatibility?`) e `TowerHeightSpec` (workId/towerType/totalHeight/composition/`stayLocation?`
  THEORETICAL) **exatamente** como as entidades implementadas (`stub-spec.entity.ts`,
  `tower-height-spec.entity.ts`) — incluindo a opcionalidade de `compatibility`/`stayLocation` (ausência ≠
  default). O enum `ReviewItem.entityType` em §5.2 ganha `TOWER_STUB`/`TOWER_HEIGHT` com comentário RN-220,
  batendo com o `enum ReviewEntityType` do `schema.prisma` do Grupo 5. A §4.3 aponta para a §5.8, mantendo
  coerência interna do documento.

- **Pendência de 00_INDEX efetivamente resolvida, não apenas anotada.** O item antes marcado "não definidas em
  nenhuma spec — TODO criar" está **riscado** (`~~...~~`) e marcado **RESOLVIDO** com a change e os caminhos
  das capabilities — o mesmo padrão já usado na linha anterior (enum `FoundationType`). O rastro é
  bidirecional: 00_INDEX → capability, e 10 §5.8 → capability + change.

- **Separação gate/integração correta (sem Docker no gate).** `testRegex: ".*\\.spec\\.ts$"` exclui
  `*.int-spec.ts` (confirmado: `int-spec.ts` não contém `.spec.ts` literal); `test:int` isola os E2E em
  `jest-integration.json --runInBand`. O `nx.json` exclui `int-spec` dos inputs de cache. Consistente com o
  verificado nos Grupos 4 e 5.

- **Idioma correto.** Identificadores, tipos, chaves de fixture e valores de enum em inglês; comentários e
  descrições `describe`/`it` em pt-BR citando IDs (task 6.1, RN-220, ES-A0/ES-A1, V-214, ausência ≠ zero,
  THEORETICAL). Nenhum `any` introduzido na superfície de produção (os `as never`/`as unknown` existem só no
  helper de teste `approveWith`, na fronteira de criação do `ReviewItem`, aceitável em teste).

## Conformidade com Padrões

| Padrão                                                                     | Status |
| -------------------------------------------------------------------------- | ------ |
| Arquitetura (E2E usa grafo DI real; listener presentation; ports/adapters) | ✅     |
| Idioma (código/fixtures EN / comentários e testes pt-BR)                   | ✅     |
| Regras de domínio (ausência≠zero, THEORETICAL, Decimal, RN-207/RN-220)     | ✅     |
| Clean Code                                                                 | ✅     |
| Testes (TDD, cobertura E2E, runners; gate sem Docker)                      | ✅     |

Notas:

- **Arquitetura ✅**: o E2E valida justamente a composição hexagonal em runtime — evento desacopla
  `validation` de `tower-catalog`, listener como adapter inbound em `presentation/`, adapters Postgres ligados
  aos ports. Nenhum arquivo de `domain/` foi tocado no grupo.
- **Regras de domínio ✅**: ausência≠zero verificado no round-trip JSONB (segmento e chave inexistente);
  THEORETICAL e `isUsableAsFinalLocation() === false` confirmados pós-persistência; RN-207 honrada (persiste
  só via evento pós-aprovação). O rastro 6.2 não altera comportamento — apenas documenta.
- **Testes ✅**: o novo `catalog-population.int-spec.ts` é E2E (Testcontainers/Postgres 16), fora do gate;
  roda no alvo `test:int` (prompt: 15 testes / 4 suítes verdes, incluindo este). `npm run gate` verde nos 4
  projetos sem Docker. TDD respeitado no espírito — a verificação de integração fecha a cobertura dos
  Scenarios das capabilities contra o banco real.

## Recomendações

Opcional / rastreamento (não bloqueiam o grupo):

1. (Minor — próximo passo do workflow) Ao rodar `/openspec-archive-change` (ou `/openspec-sync-specs`),
   confirmar que as capabilities `stub-spec`/`tower-height-spec` são promovidas para
   `openspec/specs/tower-catalog/` — só então os ponteiros adicionados em `00_INDEX.md` e
   `10_DOMAIN_OVERVIEW.md §5.8` deixam de ser forward-looking. Se o archive não promover, ajustar o caminho no
   rastro.
2. (Rastreamento — herdado do Grupo 5) A nota de atomicidade aprovação↔persistência (o `ReviewItem` fica
   `APPROVED` antes do `emitAsync`; falha no listener não reverte) permanece para um grupo futuro
   (`foundation-design`). O E2E deste grupo cobre o caminho feliz; não endereça o caminho de falha do
   listener, o que é coerente com o escopo.
3. (Opcional) Acrescentar uma asserção de que `composition.quantityOf("TRONCO SUPERIOR") === 1` em `h375`
   (hoje só `h435` verifica composição) para simetria — melhoria cosmética, a cobertura já é suficiente.

## Veredito

**Aprovado.** O Grupo 6 cumpre integralmente as tasks 6.1–6.2 e fecha a change. A **6.1** exercita de fato o
fluxo ponta a ponta — **aprovação → evento → assembler → persistência Postgres → consulta por chave** — no
runtime real do Nest com Testcontainers, usando fixtures ES-A0/ES-A1 realistas e tipadas pelo contrato de
ingestão, e prova os invariantes críticos **contra o banco real**: ausência ≠ zero (segmento não declarado →
`undefined`; chave inexistente → `null`) e seed `THEORETICAL` não consumível como locação final. A **6.2**
resolve de verdade as pendências citadas: `00_INDEX.md §7` com o item riscado e marcado RESOLVIDO, e
`10_DOMAIN_OVERVIEW.md` com §4.3 apontando para a nova §5.8, cujas definições de `StubSpec`/`TowerHeightSpec`
e o enum `entityType` (+`TOWER_STUB`/`TOWER_HEIGHT`) são **fiéis ao código e ao enum Prisma** do Grupo 5. O
**gate está verde sem Docker** (int-spec isolado no alvo `test:int`), com os 15 testes de integração verdes
contra Postgres 16. Idioma e Clean Code em ordem. Único achado: o rastro aponta para
`openspec/specs/tower-catalog/` (ainda vazio até o archive) — minor, forward-looking e alinhado ao próximo
passo do workflow. Progresso OpenSpec 17/17. Pronto para `/executar-qa` e, com o QA aprovado,
`/openspec-archive-change`.
