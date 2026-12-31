# Design

## Context

Ver `proposal.md — Why`. Estado atual do `foundation-design` (mapeado no código):

- Seleção de fundação: `SelectFoundationForLegUseCase` e `SelectFoundationForElementUseCase`
  (`application/use-cases/`) atribuem uma `Foundation` à perna/elemento e persistem; **não** validam stub hoje.
- Seed teórico: `RecalculateWithFieldDataUseCase` usa `leg.theoreticalData`/`element.theoreticalData` como
  ponto de partida; esse dado é hoje presumido já presente (preenchido no commit da ingestão), **sem** origem
  no catálogo.
- Validações: `ValidationService.validate(tower)` devolve `ValidationResultDto[]` (`id`, `severity`,
  `message`, `elementId?`) e `assertEmissionAllowed()` lança quando há bloqueante — é o gate de emissão
  (V-016).
- Módulo: `foundation-design.module.ts` não importa o `TowerModule`. O `TowerModule` já **exporta**
  `FindTowerHeightSpecUseCase` e `CheckStubCompatibilityUseCase`.

Restrições do projeto: Clean Architecture/Hexagonal por contexto (ADR 0002); grandezas em `number` no domínio,
`Decimal`/`NUMERIC` na persistência (ADR 0003); ausência ≠ zero; catálogo por obra (RN-510).

## Goals / Non-Goals

**Goals:**

- Consumir o `tower-catalog` **apenas pelos use cases exportados** (`FindTowerHeightSpecUseCase`,
  `CheckStubCompatibilityUseCase`), sem acoplar o `foundation-design` a entidades/Prisma do catálogo.
- Expor a compatibilidade de stub como validação no mesmo `ValidationService` que já alimenta o gate de
  emissão, para reaproveitar `assertEmissionAllowed` (V-016).

**Non-Goals (design-level):**

- Não alterar o pipeline de correção de terreno do estai (`StayGeometryService.computeTerrainPipeline`); só
  garantir a **origem** do seed teórico.
- Não introduzir novo port de persistência no `foundation-design` (o consumo é inbound via use cases).

## Decisions

- **Consumo via `TowerModule` importado, não por novo port.** `foundation-design.module.ts` importa o
  `TowerModule` e injeta os dois use cases nos use cases consumidores. Alternativa (criar ports locais
  `StayLocationSeedPort`/`StubCompatibilityPort` + adapters que chamam o catálogo) foi descartada: os use
  cases do catálogo **já são** a porta de entrada (application-to-application); um port extra só duplicaria a
  abstração. Se no futuro o acoplamento de módulo incomodar, encapsula-se atrás de um port sem mudar o
  comportamento.
- **`workId` é entrada explícita dos use cases consumidores.** A `Tower` não carrega `workId` (relaciona-se à
  obra via `WorkTower`); as chaves do catálogo são por obra (RN-510). Em vez de resolver `WorkTower` dentro do
  domínio de cálculo, o `workId` é passado explicitamente pelo chamador (controller/contexto da obra) para
  `SelectFoundation*` e para o fluxo de locação. Alternativa (derivar `workId` de `tower.projectDocumentId`)
  é incorreta — `projectDocumentId` ≠ `workId`.
- **Compatibilidade de stub entra no `ValidationService` como validação BLOQUEANTE.** A seleção
  (`SelectFoundation*`) chama `CheckStubCompatibilityUseCase` e, em caso de `blocking: true`, **persiste o
  resultado** de forma que o `ValidationService.validate()` o reemita como `BLOCKING` (id V-106/V-208/V-504
  conforme o contexto), fazendo `assertEmissionAllowed` barrar a emissão. Assim o bloqueio não depende de
  lançar exceção na hora da seleção — ele fica **visível** na lista de validações (coerente com V-016).
  Alternativa (lançar `BadRequestException` só na seleção) foi descartada: perderia o bloqueio no gate de
  emissão e não apareceria na planilha de validações.
- **Mapeamento seção da fundação → `section`.** A "seção/diâmetro" comparada contra a faixa do stub é:
  caisson → `shaftDiameter`; sapata (footing) → menor dimensão de base (`min(length, width)`). A unidade
  segue a do catálogo do stub (a faixa e a seção devem estar na mesma unidade; a conversão, se necessária, é
  do mapper de fronteira). Decisão registrada aqui por não estar fixada na spec de negócio (ver Open
  Questions).

## Risks / Trade-offs

- **Acoplamento de módulo `foundation-design` → `TowerModule`.** → Mitigação: consumo restrito aos use cases
  exportados; nenhuma dependência de entidade/Prisma do catálogo; fácil de encapsular atrás de port depois.
- **Persistência do resultado de compatibilidade para reemissão pelo `ValidationService`.** O
  `ValidationService` é determinístico sobre o estado da torre; marcar a validação exige guardar um sinal no
  estado (ex.: flag/resultado no elemento) ou revalidar on-the-fly consultando o catálogo. → Mitigação:
  decidir no grupo de tasks entre (a) revalidar on-the-fly dentro de `validate()` consultando o catálogo, ou
  (b) persistir um resultado de compatibilidade no elemento. A spec só exige que a validação seja bloqueante e
  participe do gate; ambos atendem.
- **Seed teórico ausente bloqueia o cálculo.** → Mitigação: comportamento desejado (RN-006) — reportado como
  validação impeditiva, nunca zero silencioso.

## Open Questions

- Qual dimensão exata representa a "seção" para sapata quando a faixa do stub é por diâmetro — `min(length,
width)` é a hipótese; a confirmar com engenharia. Não altera o contrato das specs (cenário é "fora da faixa
  → bloqueante" independentemente do mapeamento), por isso é deferível.
- Unidade da `section`/faixa (mm vs mm²) — a spec de stub guarda a faixa "como declarada"; a normalização de
  unidade entre catálogo e fundação pode ser ajustada no mapper sem mudar specs nem tasks.
