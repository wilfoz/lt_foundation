# Proposal

## Why

O `tower-catalog` já expõe o seed teórico de locação (`TowerHeightSpec`, via `FindTowerHeightSpecUseCase`) e
a compatibilidade stub×fundação (`StubSpec`, via `CheckStubCompatibilityUseCase`), mas o `foundation-design`
ainda **não os consome**: a locação teórica estaiada é presumida já presente em `TowerElement.theoreticalData`
(hoje preenchida só pela ingestão/commit, sem fonte de catálogo — ver `recalculate-with-field-data.use-case.ts`),
e a seleção de fundação por perna/elemento (`select-foundation-for-leg|element.use-case.ts`) **não valida**
a compatibilidade com o stub. Com isso, duas regras de negócio ficam sem enforcement no cálculo:

- **RN-208/RN-224** — a locação teórica (A/B/C/D/H/L por altura de torre, Tab. Alt. Torres) é o ponto de
  partida da locação estaiada antes do recálculo com campo (`RECALCULATED_WITH_FIELD`, RN-209/RN-212).
- **V-106/V-208/V-504 + RN-406/RN-512** — seção/diâmetro da fundação fora da faixa de compatibilidade do
  stub (ou stub ausente / faixa desconhecida) deve marcar validação **BLOQUEANTE** e impedir a emissão
  (V-016).

Esta change fecha o consumo downstream previsto (e explicitamente deixado fora de escopo) pela change
`definir-stubspec-e-towerheightspec`.

## What Changes

- O `foundation-design` passa a obter o **seed teórico de locação estaiada** do `tower-catalog`
  (`FindTowerHeightSpecUseCase`) por `(workId, towerType, totalHeight)`, usando os valores A/B/C/D/H/L como
  `theoreticalData`/`distProj` de cada elemento estaiado **antes** do recálculo com campo. Ausência de seed
  (catálogo não populado) é sinalizada e bloqueia o cálculo que a exige (RN-006), nunca vira zero.
- A **seleção de fundação por perna/elemento** passa a validar a compatibilidade stub×seção via
  `CheckStubCompatibilityUseCase`. Resultado **bloqueante** (seção fora da faixa, stub ausente ou faixa
  desconhecida) é registrado como validação `BLOCKING` e impede a emissão (V-016/V-106/V-208/V-504).
- A validação de compatibilidade de stub é incorporada ao `ValidationService.validate()` para que
  `assertEmissionAllowed()` a trate como as demais validações bloqueantes.
- `foundation-design.module.ts` passa a importar o `TowerModule` (que já exporta os dois use cases); nenhum
  acesso direto a repositórios/entidades do `tower-catalog` — o consumo é só pelos use cases (ports de entrada).

## Capabilities

### New Capabilities

- `foundation-design/stay-location-seed`: obtenção do seed teórico de locação estaiada (A/B/C/D/H/L por altura
  de torre) a partir do `tower-catalog`, como ponto de partida da locação antes do recálculo com campo
  (RN-208/RN-224; não substitui locação de campo — RN-209/RN-212).
- `foundation-design/stub-foundation-compatibility`: validação bloqueante da compatibilidade entre a seção da
  fundação selecionada e a faixa do stub na seleção por perna/elemento (V-106/V-208/V-504, RN-406/RN-512).

### Modified Capabilities

- (nenhuma) — `foundation-design` ainda não possui capabilities em `openspec/specs/`; estas são as primeiras
  do contexto. As specs de negócio afetadas em `Docs/.specs/` (20, 30, 50, 55) são citadas como rastro.

## Impact

- **Bounded context**: `foundation-design` ganha o consumo do `tower-catalog` (import de `TowerModule`); use
  cases `SelectFoundationForLeg`/`SelectFoundationForElement`, `RecalculateWithFieldData`/fluxo de locação, e
  `ValidationService` são tocados.
- **Specs de negócio**: cita RN-006, RN-208, RN-209, RN-212, RN-224, RN-406, RN-512 e V-016, V-018, V-019,
  V-106, V-208, V-504 (`Docs/.specs/20_AUTOPORTANTES.md`, `30_ESTAIADAS.md`, `50_VALIDACOES_E_ALERTAS.md`,
  `55_CATALOGO_FUNDACOES.md`).
- **Dependências entre contextos**: `foundation-design` → `tower-catalog` (somente via use cases exportados;
  sem acoplamento a entidades/Prisma do catálogo).

## Fora de escopo (explícito)

- Pipeline de ingestão/parser que popula o `tower-catalog` (coberto por outra change).
- Correção de terreno do estai (pipeline Fundação SM-VPM / `StayGeometryService.computeTerrainPipeline`) — já
  existe; esta change só garante o **seed** teórico de origem, não altera o recálculo em si.
- Cadastro manual de `StubSpec`/`TowerHeightSpec` e UI de catálogo.
- Mudança no formato da planilha emitida (`spreadsheet-emission`).
