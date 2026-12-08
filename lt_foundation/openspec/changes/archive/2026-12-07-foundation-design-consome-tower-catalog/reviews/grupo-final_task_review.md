# Review do Grupo Final (1–5, tasks 1.1–5.2) — foundation-design-consome-tower-catalog

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado com observações

## Resumo

A change faz o `foundation-design` consumir o `tower-catalog` **apenas pelos use cases exportados**
(`FindTowerHeightSpecUseCase`, `CheckStubCompatibilityUseCase`), fechando o enforcement de duas regras que
estavam sem cobertura no cálculo:

- **Seed teórico de locação estaiada** (`stay-location-seed`): `ApplyTheoreticalStayLocationUseCase` obtém o
  `TowerHeightSpec` por `(workId, towerType, totalHeight)`, semeia A/B/C/D em `element.theoreticalData.distance`,
  marca `dataSource = "THEORETICAL"` e **bloqueia** (BadRequestException) quando o seed não existe — ausência ≠
  zero (RN-006/RN-208/RN-224). O seed sobrevive ao reload graças ao mapeamento de `theoreticalData` no
  `PrismaTowerRepository` (coluna já existia no schema; antes não era mapeada).
- **Compatibilidade stub×fundação** (`stub-foundation-compatibility`): `StubCompatibilityChecker` mapeia a
  seção (caisson → `shaftDiameter`; footing → `min(length, width)`) e chama `CheckStubCompatibilityUseCase`;
  `StubCompatibilityValidationService` reavalia on-the-fly e coleta validações `BLOCKING` por perna/elemento
  (V-106/V-208/V-504), incorporadas ao gate `assertEmissionAllowed` do `EmitSpreadsheetUseCase` (V-016). O
  `ValidationService` de domínio permanece **puro e síncrono** — a reavaliação assíncrona vive na camada de
  aplicação, exatamente como decidido em design.md.

A arquitetura hexagonal foi respeitada com rigor: o consumo em produção se restringe a
`tower-catalog/application/use-cases/` e ao `TowerModule`; **nenhum** import de `domain/` ou `infrastructure/`
do catálogo em código de produção. TDD, idioma e Clean Code em ordem.

O **único achado relevante (Major)** é de wiring: a decisão "`workId` opcional" deixou a cadeia de enforcement
inteira **condicional a um `workId` que o entrypoint de emissão (EP-011) nunca fornece**. Resultado: o gate de
compatibilidade de stub está implementado e testado em nível de serviço/integração, mas **inalcançável pelo
fluxo HTTP real de emissão**. A regra existe mas está dormente na borda. Ver Major #1.

## Arquivos Revisados

| Arquivo                                                                        | Status       | Problemas   |
| ------------------------------------------------------------------------------ | ------------ | ----------- |
| `foundation-design.module.ts`                                                  | ✅ Ok        | 0           |
| `application/use-cases/apply-theoretical-stay-location.use-case.ts`            | ✅ Ok        | 0           |
| `application/use-cases/apply-theoretical-stay-location.use-case.spec.ts`       | ✅ Ok        | 0           |
| `application/services/stub-compatibility.checker.ts`                           | ✅ Ok        | 0 (1 nota)  |
| `application/services/stub-compatibility-validation.service.ts`                | ✅ Ok        | 0 (1 minor) |
| `application/services/stub-compatibility-validation.service.spec.ts`           | ✅ Ok        | 0           |
| `application/use-cases/select-foundation-for-leg.use-case.ts`                  | ⚠️ Problemas | 1 (major)   |
| `application/use-cases/select-foundation-for-element.use-case.ts`              | ⚠️ Problemas | 1 (major)   |
| `application/use-cases/select-foundation-stub-compatibility.spec.ts`           | ✅ Ok        | 0           |
| `application/use-cases/emit-spreadsheet.use-case.ts`                           | ⚠️ Problemas | 1 (major)   |
| `application/use-cases/select-foundation-for-leg.use-case.spec.ts`             | ✅ Ok        | 1 (minor)   |
| `presentation/controllers/{leg,guyed}.controller.ts`                           | ✅ Ok        | 0           |
| `presentation/controllers/calculation.controller.ts` (EP-011/EP-010)           | ⚠️ Problemas | 1 (major)   |
| `presentation/dtos/select-foundation.dto.ts`                                   | ✅ Ok        | 0           |
| `infrastructure/persistence/prisma-tower.repository.ts`                        | ✅ Ok        | 1 (minor)   |
| `infrastructure/persistence/__integration__/consume-tower-catalog.int-spec.ts` | ✅ Ok        | 0           |
| `Docs/.specs/{30,50,55}.md` (rastro)                                           | ✅ Ok        | 0 (forward) |

## Problemas Encontrados

### ⛔ Críticos

Nenhum. (A arquitetura, a regra de ausência≠zero e a pureza do domínio estão corretas; o problema de wiring
abaixo é Major, não Crítico, porque o enforcement existe e está testado — falta ligá-lo à borda.)

### 🟡 Major

- **O gate de compatibilidade de stub é inalcançável pelo fluxo de emissão real (V-016 dormente).**
  `calculation.controller.ts:48-59` (EP-011) chama `emitSpreadsheet.execute({ towerId, format, draft })` **sem
  `workId`**, e `EmitSpreadsheetInputDto` (`calculation.controller.ts:18-21`) sequer tem o campo. Em
  `emit-spreadsheet.use-case.ts:39-41`, `const stubValidations = input.workId ? ... : []` → como `workId` é
  sempre `undefined` na borda, `stubValidations` é **sempre `[]`** e `assertEmissionAllowed` **nunca** barra por
  incompatibilidade de stub. O requisito "Validação de stub participa do gate de emissão / impede a emissão
  (V-016)" (spec `stub-foundation-compatibility`) está implementado no use case, coberto por unit/integração,
  mas **não exercido em produção**. Combinado com a seleção também opt-in (abaixo), a regra `SHALL impede a
emissão` fica sem enforcement efetivo no único caminho que a dispara.
  _Correção sugerida_: propagar `workId` até a emissão. Opção A (mínima) — adicionar `workId` ao
  `EmitSpreadsheetInputDto` e encaminhá-lo no controller. Opção B (mais robusta, recomendada) — resolver o
  `workId` da obra a partir da relação `WorkTower` no controller/camada de obra e **exigi-lo** no gate não-draft:

  ```ts
  // calculation.controller.ts
  class EmitSpreadsheetInputDto {
    format: "XLSX" | "PDF" = "XLSX";
    draft = false;
    workId!: string; // obrigatório para emissão não-draft (gate V-106/V-208/V-504)
  }
  // emit-spreadsheet.use-case.ts — tornar o gate independente de "lembrar" o workId:
  if (!input.draft && !input.workId) {
    throw new BadRequestException(
      "workId é obrigatório para emissão final (gate de compatibilidade de stub).",
    );
  }
  ```

- **`workId` opcional na seleção enfraquece a regra `SHALL verificar` (avaliação crítica solicitada).**
  `select-foundation-for-leg.use-case.ts:70-78` e `select-foundation-for-element.use-case.ts:67-75` só chamam
  o `stubChecker` quando `input.workId` é informado; sem ele, retornam `undefined` sem verificar. A spec diz
  "Ao selecionar a fundação... o foundation-design **SHALL** verificar a compatibilidade". O opt-in é **aceitável
  como feedback imediato** (a seleção não é o ponto de bloqueio — o gate de emissão é, e isso está correto e bem
  justificado em design.md), **desde que** o gate de emissão de fato reavalie tudo on-the-fly com o `workId` —
  o que hoje não ocorre (Major #1). Ou seja: a decisão não enfraquece a regra **por si só**; ela só é segura
  **em conjunto** com um gate de emissão que receba o `workId` obrigatoriamente. Enquanto o gate estiver
  dormente, o par "seleção opt-in + gate opt-in" significa que uma fundação incompatível pode ser selecionada
  **e emitida** sem nenhuma validação. _Correção_: a mesma de Major #1 (tornar o `workId` obrigatório no gate
  não-draft); feito isso, o opt-in na seleção passa a ser puramente cosmético (feedback) e a regra fica
  garantida pelo gate. Manter a seleção opt-in é então defensável.

- **`getValidations` (EP-010) não inclui a compatibilidade de stub.** `calculation.controller.ts:40-46` devolve
  `validationService.validate(tower)` diretamente (domínio puro), sem agregar
  `StubCompatibilityValidationService.collect(...)`. Logo a lista de validações exibida (badges por
  perna/elemento, §6 de `50_VALIDACOES_E_ALERTAS.md`) **não mostra** V-106/V-208/V-504, mesmo quando há
  incompatibilidade. A spec pede que a validação seja "exposta junto às demais validações do cálculo".
  _Correção sugerida_: EP-010 também recebe/resolve `workId` e concatena as validações de stub:
  `[...validate(tower), ...(workId ? await stubValidation.collect(workId, tower) : [])]`.

### 🟢 Minor

- **`as any` no mock do checker em `select-foundation-for-leg.use-case.spec.ts:28-31`.** `const stubChecker =
{ check, sectionOf } as any`. Em teste e na fronteira de mock, tolerável (coerente com o uso de `as unknown`
  nos helpers de teste da change anterior), mas `jest.Mocked<StubCompatibilityChecker>` daria segurança de
  tipo sem custo. Os outros specs já usam o `StubCompatibilityChecker` real — padronizar seria melhor.

- **Leitura de `theoreticalData` do Prisma sem narrowing de tipo** (`prisma-tower.repository.ts:202,244`):
  `if (l.theoreticalData) leg.theoreticalData = l.theoreticalData;` atribui um `Prisma.JsonValue` a um campo
  tipado `FieldMeasurement`/`StayFieldMeasurement` sem validação de shape. Na escrita o `as any` é inevitável
  (contrato `InputJsonValue`), mas na leitura o JSONB poderia ter forma divergente e passaria sem erro. A
  change anterior provou o round-trip JSONB no E2E (e este int-spec confirma `distance` sobrevive), então o
  risco prático é baixo; ainda assim, um cast explícito (`as StayFieldMeasurement`) ou um mapper documentaria a
  intenção. Sem ação obrigatória.

- **Id estrutural vs. V-504 na mensagem** (`stub-compatibility-validation.service.ts:42-49`): a validação usa
  `id: "V-106"`/`"V-208"` e cita `(V-504)` apenas no texto. É uma codificação razoável (id = contexto de
  perna/elemento; V-504 = emissão), coerente com a spec `(V-106/V-208/V-504)`. Apenas registrar a convenção
  para não confundir o consumidor da lista.

### 🟢 Nota (não defeito)

- **H e L (stayLength) do `TowerHeightSpec` não são propagados ao elemento.** O seed aplica só A/B/C/D em
  `theoreticalData.distance` (`apply-theoretical-stay-location.use-case.ts:55-72`). Correto no modelo atual:
  `StayFieldMeasurement` não tem slot para H/L e o recálculo (`recalculate-with-field-data.use-case.ts`) usa
  `tower.Hu` para a altura, consumindo `theoreticalData.distance` como `distProj`. A spec cita "A/B/C/D/H/L" por
  completude da fonte, mas o consumo downstream só precisa das distâncias por elemento. Sem ação.

## ✅ Destaques Positivos

- **Fronteira hexagonal impecável.** Produção só importa `tower-catalog/application/use-cases/` + `TowerModule`
  (verificado por grep: zero imports de `domain/` ou `infrastructure/` do catálogo fora de testes). A decisão
  de design (consumo via `TowerModule`, sem port novo) está honrada e o acoplamento é trivialmente
  encapsulável atrás de um port no futuro, como previsto.

- **Domínio permanece puro e síncrono.** A reavaliação de compatibilidade (assíncrona, consulta ao catálogo)
  foi colocada em `application/services/StubCompatibilityValidationService`, mantendo
  `ValidationService.validate()` determinístico e livre de I/O — exatamente a mitigação escolhida em design.md
  (reavaliar on-the-fly sem persistir resultado nem tornar o ValidationService assíncrono). Decisão
  arquitetural correta e bem executada.

- **Ausência ≠ zero enforçada de ponta a ponta.** O seed ausente lança e **não persiste**
  (`apply-theoretical-stay-location.use-case.spec.ts:90-98`: `towerRepo.update` não é chamado); stub ausente /
  faixa desconhecida → `blocking: true` (`check-stub-compatibility.use-case.ts:26-42`). Nenhum caminho converte
  pendência em `0`.

- **Mapeamento de seção testado nos dois ramos reais.** `select-foundation-stub-compatibility.spec.ts` usa o
  `StubCompatibilityChecker` **real** (não mockado) e verifica `shaftDiameter` (caisson → 0.5) e
  `min(length,width)` (footing → `min(2.4,1.8)=1.8`), além de provar que "a seleção é salva mesmo sendo
  bloqueante" (`towerRepo.update` chamado 1×) — coerente com a decisão "marca, não rejeita".

- **E2E real contra Postgres 16, sem atalho.** `consume-tower-catalog.int-spec.ts` monta um Nest app
  (`app.init()`) com os adapters Postgres reais e exercita: seed aplicado → **persistido** → reload
  (`distance` sobrevive ao JSONB); seção fora da faixa `[0.3,0.6]` com `shaftDiameter=0.9` → validação
  `BLOCKING` → `assertEmissionAllowed` lança `EMISSION_BLOCKED`; seção dentro da faixa → zero validações. Prova
  o invariante no único lugar onde ele poderia regredir (serialização + reavaliação on-the-fly).

- **Gate livre de Docker.** O alvo `test` usa `testRegex: ".*\\.spec\\.ts$"` (não casa `*.int-spec.ts`); o
  int-spec roda só em `test:int` (`jest-integration.json`, `--runInBand`). Confirmado: 75 unit de
  foundation-design verdes no alvo `test` sem contêiner.

- **Idioma correto.** Identificadores, tipos e chaves em inglês; comentários e `describe`/`it` em pt-BR citando
  IDs (RN-006/RN-208/RN-209/RN-212/RN-224, V-016/V-106/V-208/V-504). Nenhum `any` novo na superfície de
  produção (os `as any` de `catalogItem.geometry` preexistem à change; o `as any` novo está só em mock de teste).

- **Rastro das specs de negócio coerente.** `30/50/55` ganham blocos de rastro apontando para as capabilities
  em `openspec/specs/foundation-design/` — forward-looking (materializa no archive), mesmo padrão aprovado no
  grupo 6 da change anterior.

## Conformidade com Padrões

| Padrão                                             | Status |
| -------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)               | ✅     |
| Idioma (código EN / texto pt-BR)                   | ✅     |
| Regras de domínio (Decimal, ausência≠zero, RN-207) | ✅     |
| Clean Code                                         | ✅     |
| Testes (TDD, cobertura, runners)                   | ⚠️     |

Notas:

- **Arquitetura ✅**: consumo inbound via use cases exportados; domínio puro/síncrono; nenhum acoplamento a
  entidade/Prisma do catálogo em produção.
- **Regras de domínio ✅**: ausência≠zero, THEORETICAL não-final (RN-209/RN-212), seção numérica em `number`
  (ADR 0003 respeitado — persistência Decimal fora do escopo tocado).
- **Testes ⚠️**: unit + integração cobrem os três requisitos de cada capability **em nível de serviço/use
  case**, mas falta um teste de controller/E2E provando que a emissão HTTP (EP-011) efetivamente barra por
  incompatibilidade — hoje passaria mesmo com o gate dormente, porque o controller não passa `workId`. Isso é o
  reflexo do Major #1 na cobertura: o teste existente valida o serviço, não a borda.

## Recomendações

1. **(Major — resolver antes de produção)** Propagar `workId` até a emissão e **exigi-lo no gate não-draft**
   (`EmitSpreadsheetInputDto` + controller EP-011), de modo que `StubCompatibilityValidationService.collect`
   sempre rode na emissão final. Sem isso, V-106/V-208/V-504/V-016 não têm enforcement no fluxo real.
2. **(Major)** Incluir a compatibilidade de stub em `getValidations` (EP-010) para que os badges da UI reflitam
   o bloqueio.
3. **(Major)** Após (1), confirmar que a seleção opt-in (`workId?`) permanece apenas feedback — e adicionar um
   teste de controller/E2E que emita via EP-011 com fundação incompatível e espere o bloqueio (fecha a lacuna
   de cobertura de borda).
4. **(Minor)** Tipar o mock do checker com `jest.Mocked<StubCompatibilityChecker>` em
   `select-foundation-for-leg.use-case.spec.ts`; cast explícito na leitura de `theoreticalData` no repositório.
5. **(Workflow)** Garantir que `/openspec-archive-change` promova `stay-location-seed` e
   `stub-foundation-compatibility` para `openspec/specs/foundation-design/`, materializando os ponteiros de
   rastro adicionados em `30/50/55`.

## Veredito

**Aprovado com observações.** A change entrega o consumo do `tower-catalog` com **excelente aderência à Clean
Architecture/Hexagonal** (fronteira restrita aos use cases exportados; domínio puro e síncrono), honra
ausência≠zero (RN-006/RN-208) e o caráter THEORETICAL não-final do seed (RN-209/RN-212), e cobre bem as duas
capabilities em unit + integração contra Postgres real, com o gate livre de Docker. Idioma e Clean Code em
ordem; nenhum problema crítico.

O ponto que impede o "Aprovado" pleno é de **wiring de borda**: a decisão "`workId` opcional" deixou toda a
cadeia de enforcement de compatibilidade de stub **condicional a um `workId` que o entrypoint de emissão
(EP-011) nunca fornece** — logo V-016/V-106/V-208/V-504 estão implementados e testados no serviço, mas
**dormentes no fluxo HTTP real**, e a validação também não aparece em EP-010. A avaliação crítica solicitada: o
opt-in na **seleção** é defensável (a seleção "marca, não rejeita"; o bloqueio pertence ao gate de emissão,
corretamente), **mas só é seguro se o gate de emissão receber o `workId` obrigatoriamente** — o que hoje não
acontece. Enquanto isso não for corrigido, a regra fica sem enforcement efetivo. São ajustes pequenos e
localizados (propagar/exigir `workId` em EP-011/EP-010 + 1 teste de borda); não há retrabalho estrutural.
Recomendo endereçar os três Majors antes do archive/produção e então seguir para `/executar-qa`.

## Resolução dos achados (pós-review)

Os três achados Major (mesma raiz) foram corrigidos antes do QA/archive:

- **EP-011 (emissão)**: `EmitSpreadsheetInputDto` ganhou `workId`; o controller o encaminha e o
  `EmitSpreadsheetUseCase` passou a **exigir `workId` na emissão final** (`!draft` sem `workId` →
  `BadRequestException`), de modo que o gate de compatibilidade de stub (V-106/V-208/V-504, V-016) não pode
  ser contornado. Coberto por `emit-spreadsheet.use-case.spec.ts` (4 testes: exige workId, bloqueia quando
  incompatível, emite quando compatível, draft isento).
- **EP-010 (getValidations)**: passou a agregar as validações de compatibilidade de stub quando `workId` é
  informado (query param), via `StubCompatibilityValidationService`.
- **Seleção opt-in**: mantida como feedback imediato (decisão de design), agora segura porque o gate de
  emissão exige `workId`.

Minors (mock `as any` em teste; leitura de `theoreticalData` sem narrowing no repositório) — aceitos como
baixos, não endereçados. Gate verde (4 projetos); 127 testes unit + 18 de integração.
