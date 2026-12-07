# Review do Grupo 4 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado

## Resumo

O Grupo 4 (tasks 4.1–4.3) entrega a camada de persistência (infraestrutura Prisma) do bounded context
`tower-catalog`: os dois models Prisma (`StubSpec` → `stub_spec`, `TowerHeightSpec` → `tower_height_spec`) com
back-relations em `Work`, os mappers domínio↔Prisma, os dois adapters que implementam os ports abstratos do
Grupo 3 (`save` via upsert pela chave, `findByKey`, `findByWork`), o helper de Testcontainers (Postgres 16 +
`prisma db push`) e as duas suítes de integração. A configuração de testes separa as integrações do target
`test` do gate (novo `jest-integration.json` + script `test:int`), e exclui as integrações do build.

A qualidade é alta e coerente com o padrão aprovado nos Grupos 1–3. A decisão de modelagem do usuário —
payload aninhado em **JSONB** com as colunas de chave de negócio indexadas (exceção: `totalHeight` em NUMERIC
por ser grandeza E parte da chave única) — está documentada no comentário dos models e implementada de forma
consistente nos mappers. As três propriedades centrais da change estão preservadas no roundtrip JSONB e
cobertas por teste de integração real: **unicidade/escopo por obra** (RN-510), **ausência ≠ zero**
(segmento/compatibility/stayLocation ausentes voltam `undefined`, nunca 0) e **Decimal → number na fronteira**.
A verificação do usuário bate: build OK, 99 unit (int-specs excluídos), 9 int-specs verdes contra Postgres 16,
lint 0 erros — reproduzido aqui (`nx run @lt/api:test` = 16 suítes/99 testes verdes; `jest --listTests` não
lista nenhum `*.int-spec.ts`; lint sem erros e sem warning em arquivos do grupo).

Não há problemas críticos nem major. A camada respeita Clean Architecture/Hexagonal (adapters implementam os
ports abstratos, mappers isolam o domínio do `@prisma/client`, domínio puro intacto). RN-207 continua honrada:
o adapter é um sumidouro neutro consumido pelo use case de registro do Grupo 3, que é quem barra o não
aprovado — o adapter não contorna esse guard em nenhum caminho. As ressalvas são de rastreamento (wiring de DI
e teste de `findByWork` por consumidor ficam para o Grupo 5) e minor (tipagem do JSONB via `as unknown`,
inerente ao Prisma).

## Arquivos Revisados

| Arquivo                                                                       | Status | Problemas |
| ----------------------------------------------------------------------------- | ------ | --------- |
| `apps/api/prisma/schema.prisma` (models StubSpec/TowerHeightSpec + relations) | ✅ Ok  | 0         |
| `infrastructure/persistence/stub-spec.mapper.ts`                              | ✅ Ok  | 0         |
| `infrastructure/persistence/tower-height-spec.mapper.ts`                      | ✅ Ok  | 0         |
| `infrastructure/persistence/postgres-stub-spec.repository.ts`                 | ✅ Ok  | 0         |
| `infrastructure/persistence/postgres-tower-height-spec.repository.ts`         | ✅ Ok  | 0         |
| `infrastructure/persistence/__integration__/postgres-testcontainer.ts`        | ✅ Ok  | 0         |
| `.../__integration__/postgres-stub-spec.repository.int-spec.ts`               | ✅ Ok  | 0         |
| `.../__integration__/postgres-tower-height-spec.repository.int-spec.ts`       | ✅ Ok  | 0         |
| `apps/api/jest-integration.json`                                              | ✅ Ok  | 0         |
| `apps/api/package.json` (`test:int`, devDep Testcontainers)                   | ✅ Ok  | 0         |
| `apps/api/tsconfig.build.json` (exclusões int-spec/\_\_integration\_\_)       | ✅ Ok  | 0         |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

Nenhum.

### 🟢 Minor

- **Tipagem do JSONB via `as unknown as ...` nos mappers (dupla asserção).** Em `stub-spec.mapper.ts:21-25`
  e `tower-height-spec.mapper.ts:27-28` o payload Prisma `JsonValue` é afunilado para a interface local com
  `row.geometry as unknown as StubGeometryJson` (e análogos). É o padrão idiomático do Prisma para JSON
  tipado (o client expõe `Json` como `JsonValue`, não validável estaticamente), não um `any`, e lint passa
  sem warning. Mitigado pelo teste de integração real que valida o roundtrip. Fica a observação de que o
  contrato do payload JSONB não é verificado em runtime na leitura — se o schema físico divergir do domínio
  (ex.: migração futura mudando a forma do JSON), o erro só aparece no acesso à propriedade. Opcional:
  considerar um guard/parse leve (ou Zod) na fronteira em grupos futuros se o payload passar a vir de origens
  menos controladas que o próprio mapper de escrita.

- **`findByWork` ainda sem consumidor/teste unitário de use case (rastreamento, herdado do Grupo 3).** O
  adapter implementa `findByWork` e as int-specs o exercitam indiretamente (`findByWork(workId)` nos testes de
  unicidade/escopo), o que já é mais do que o Grupo 3 tinha. Permanece a nota do review anterior: nenhum use
  case de aplicação consome `findByWork` ainda. Esperado para os Grupos 5–6 (consulta por obra / ingestão);
  registro apenas para a superfície do port não ficar sem consumidor ao fechar a change.

- **Adapters não registrados em nenhum `TowerModule` / binding de DI ausente.** Não há
  `tower-catalog.module.ts` ligando o token do port (`StubSpecRepository`/`TowerHeightSpecRepository`) ao
  adapter Postgres (`{ provide: StubSpecRepository, useClass: PostgresStubSpecRepositoryAdapter }`), nem
  provisão do `PrismaService` para o contexto. Isso é **esperado** no Grupo 4 (persistência isolada; o wiring
  do fluxo validação→tower-catalog é a task 5.2) e os adapters são instanciados diretamente nas int-specs com
  o `PrismaService` do container, então não bloqueia. Registro para garantir que o binding entre na task 5.2 —
  sem ele, o use case do Grupo 3 não resolve o port em runtime.

- **Alinhamento de nomenclatura port↔adapter.** O port chama-se `StubSpecRepository` e o adapter
  `PostgresStubSpecRepositoryAdapter` — sufixos canônicos corretos (`Repository` para o port, `Adapter` para a
  implementação). Sem ação; apenas confirmando aderência à convenção de sufixos do AGENTS.

## ✅ Destaques Positivos

- **Decisão de modelagem JSONB implementada de forma coerente e bem documentada.** Os comentários nos models
  (`schema.prisma:379-383` e `400-403`) explicam o "porquê" da escolha (chave de negócio indexada em colunas,
  payload aninhado em JSONB, `totalHeight` em NUMERIC por ser grandeza E chave) — comentário que explica
  decisão, não o óbvio. A exceção do `totalHeight Decimal @db.Decimal(8,2)` respeita o ADR 0003 exatamente
  onde importa (grandeza que participa da unicidade), e a conversão `Decimal → number` é feita no único ponto
  correto: a fronteira do mapper (`tower-height-spec.mapper.ts:34`, `row.totalHeight.toNumber()`), com
  comentário justificando que o domínio modela grandezas como `number`.

- **Ausência ≠ zero preservada ponta a ponta no roundtrip JSONB — e testada contra Postgres real.** O
  `StubSpecMapper` escreve `Prisma.JsonNull` quando `compatibility` é ausente (não um objeto vazio nem zeros)
  e relê `null → undefined` (`:37`); o `TowerHeightSpecMapper` só serializa `stayLocation` quando
  `hasStayLocation()`, idem. As int-specs provam: `segments.C` volta `undefined` (não 0),
  `hasCompatibilityRange() === false` após JSON null, e autoportante sem estai volta `hasStayLocation() ===
false`. Essa é a propriedade mais delicada de um roundtrip JSONB e está coberta no nível de integração, não
  só mockada.

- **Adapters implementam os ports abstratos sem vazar framework para o domínio.** Ambos `extends` a classe
  abstrata do port (`PostgresStubSpecRepositoryAdapter extends StubSpecRepository`) e injetam `PrismaService`
  via construtor com `super()` — token de DI idiomático do NestJS. Nenhum import de `@prisma/client` cruza
  para `domain/` ou `application/`: o `@prisma/client` aparece só nos dois mappers e nos adapters (camada
  `infrastructure/`), exatamente como o ADR 0002 exige. O domínio permanece intacto (nenhum arquivo de
  `domain/` foi tocado no grupo).

- **`save` como upsert pela chave de negócio reforça RN-510 no nível físico.** O `@@unique([workId,
towerType, extension, leg])` (stub) e `@@unique([workId, towerType, totalHeight])` (height) tornam a
  unicidade por obra uma invariante do banco, e o upsert usa exatamente essa chave composta, com `update`
  tocando só os campos de payload. A idempotência é testada ("re-registrar atualiza, não duplica") e o escopo
  por obra também ("mesma chave em outra obra coexiste"). As FKs `onDelete: Cascade` em `Work` são coerentes
  com catálogo versionado sob a obra.

- **Mappers isolam o domínio do Prisma e não reinterpretam dados.** `toDomain`/`toPersistence` reconstroem as
  VOs via construtor (reaplicando invariantes do domínio na leitura — ex.: `TheoreticalStayLocationVO` revalida
  `> 0`), sem lógica de negócio nova. Os segmentos A–I são guardados "como declarados", honrando o Open
  Question do design.md (semântica fina não confirmada) em vez de forçar interpretação.

- **Gate permanece livre de Docker — verificado.** O `test` target usa `testRegex: .*\.spec\.ts$`, que **não**
  casa `*.int-spec.ts` (o caractere antes de `spec` é `-`, não `.`); confirmado por `jest --listTests` (nenhum
  int-spec listado) e pela separação física via `jest-integration.json` (`testRegex: .*\.int-spec\.ts$`,
  `--runInBand`, `testTimeout` 180s) com script dedicado `test:int`. O `tsconfig.build.json` exclui
  `**/*.int-spec.ts` e `**/__integration__/**`, mantendo helper e testes fora do artefato de produção. O
  helper do container traz comentário explícito de "não é código de produção". Resultado: `npm run gate`
  (e `nx run @lt/api:test`) roda 99 testes sem exigir Postgres/Docker.

- **Idioma correto.** Identificadores, models, colunas (`@@map` para snake_case) e tipos em inglês;
  comentários e `describe`/`it` em pt-BR, citando IDs de regra (RN-510, RN-207/ADR 0004, RN-208/209). Sem
  `any`, sem número mágico, métodos curtos, ≤ 3 níveis de aninhamento.

## Conformidade com Padrões

| Padrão                                                        | Status |
| ------------------------------------------------------------- | ------ |
| Arquitetura (adapters↔ports, mappers isolam domínio↔Prisma)   | ✅     |
| Idioma (código/colunas EN / comentários e testes pt-BR)       | ✅     |
| Regras de domínio (Decimal→number, ausência≠zero, RN-510/207) | ✅     |
| Clean Code                                                    | ✅     |
| Testes (TDD, Testcontainers Postgres, gate sem Docker)        | ✅     |

Notas:

- **Arquitetura ✅**: `@prisma/client` confinado a `infrastructure/persistence/` (mappers + adapters);
  adapters estendem os ports abstratos do Grupo 3; `domain/` e `application/` não foram tocados. Direção de
  dependência `infrastructure → application → domain` respeitada (infra implementa o port).
- **Regras de domínio ✅**: `totalHeight` em NUMERIC (ADR 0003) e convertido na fronteira; ausência ≠ zero
  preservada via `Prisma.JsonNull`/omissão e revalidada na reconstrução das VOs. RN-207 não é violada: o
  adapter é consumido pelo use case de registro (Grupo 3) que detém o guard de aprovação; o adapter não expõe
  caminho que contorne esse guard.
- **Testes ✅**: runner correto (Jest `*.int-spec.ts` para integração; `*.spec.ts` para unidade),
  Testcontainers só para Postgres (nenhum adapter externo — Roboflow/Document AI — envolvido neste grupo),
  TDD (int-specs cobrem escrita/leitura por obra e unicidade da chave — task 4.2). 9 int-specs verdes contra
  Postgres 16 (verificação do usuário), 99 unit verdes reproduzidos aqui.

## Recomendações

Opcional / rastreamento (não bloqueiam o grupo):

1. (Rastreamento — task 5.2) Criar o `TowerModule` com o binding de DI dos ports aos adapters Postgres e a
   provisão do `PrismaService`, para o use case de registro do Grupo 3 resolver o port em runtime.
2. (Rastreamento — Grupos 5–6) Dar a `findByWork` um consumidor de aplicação (use case de consulta por obra)
   com teste, fechando a superfície do port.
3. (Minor, opcional) Avaliar um parse/guard leve do payload JSONB na leitura (`toDomain`) se futuramente o
   JSON puder vir de origem diferente do próprio mapper de escrita, substituindo a dupla asserção
   `as unknown as`.
4. (Rastreamento) Cobrir o Scenario V-214 (tabela de locação vazia → alerta) na task 5.1 — segue pendente dos
   reviews anteriores; não é escopo do Grupo 4.

## Veredito

**Aprovado.** O Grupo 4 cumpre integralmente as tasks 4.1–4.3: models Prisma com chave única por obra e
payload JSONB (decisão de modelagem do usuário, documentada; `totalHeight` em NUMERIC pelo ADR 0003), mappers
que isolam o domínio do Prisma, adapters que implementam os ports abstratos do Grupo 3 via upsert/findByKey/
findByWork, e testes de integração com Testcontainers que provam unicidade/escopo por obra (RN-510), ausência
≠ zero no roundtrip JSONB e Decimal→number na fronteira — contra Postgres 16 real. A Clean Architecture/
Hexagonal e o idioma são respeitados, RN-207 permanece honrada (o adapter não contorna o guard de aprovação do
use case), e o gate continua livre de Docker (int-specs fora do target `test`, confirmado por `jest
--listTests` e pelo `tsconfig.build.json`). Sem problemas críticos ou major; os achados são minor/rastreamento,
com destaque para garantir, na task 5.2, o wiring de DI dos ports aos adapters. Pode seguir para o Grupo 5
(ingestão / persistência pós-aprovação).
