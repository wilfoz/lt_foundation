# Proposal

## Why

As entidades `StubSpec` (destino de `STUB_DRAWING` / ES-A0) e `TowerHeightSpec` (destino de
`HEIGHT_FORMATION` / ES-A1) são referenciadas pelo pipeline de ingestão (RN-220) e pelo cálculo estaiada
(RN-208, Tab. Alt. Torres via HLOOKUP), mas **não estão definidas em nenhuma spec** (pendência registrada em
`00_INDEX.md §7` e `10_DOMAIN_OVERVIEW.md`). A validação de contexto (2026-12-06,
`Docs/VALIDACAO-CONTEXTO-TECNICA-V1.md`) obteve a estrutura real desses documentos — prancha de stub ES-A0
(cotas A–I por EXT/PÉS) e Formação das Alturas ES-A1 (A/B/C/D/H/L por altura de torre) — tornando possível
modelá-las agora com base factual, sem placeholders.

## What Changes

- Definir a capability **`tower-catalog/stub-spec`**: modelo das cotas do stub (topo e base, segmentos A–I)
  por tipo de torre, extensão e pé, incluindo a faixa de compatibilidade stub×seção de fundação (consumida
  por V-106/V-208/V-504 e RN-406/RN-512).
- Definir a capability **`tower-catalog/tower-height-spec`**: modelo da formação de alturas e locações
  teóricas por altura de torre (composição do mastro e, para estaiadas, A/B/C/D/H/L + comprimento teórico de
  estai), que serve de seed para a locação (RN-208/RN-224-ESTAIADA) antes do recálculo com campo.
- Registrar como esses modelos são populados pelo pipeline de ingestão a partir de ES-A0/ES-A1 (RN-214,
  RN-217/RN-219, RN-220) e persistidos sob a obra (versionados por obra, coerente com RN-510).
- Resolver as pendências de `00_INDEX.md §7` e `10_DOMAIN_OVERVIEW.md` que marcam essas entidades como
  indefinidas.

## Capabilities

### New Capabilities

- `tower-catalog/stub-spec`: geometria do stub (cotas topo/base, segmentos A–I) por tipo de torre × extensão
  × pé; base para locação do topo/base do stub e verificação de compatibilidade com a fundação.
- `tower-catalog/tower-height-spec`: formação de alturas e locações teóricas por altura de torre (mastro e
  estais); seed teórico de A/B/C/D/H/L e comprimento de estai para o cálculo.

### Modified Capabilities

- (nenhuma) — `openspec/specs/` ainda não possui capabilities; estas são as primeiras. As specs de negócio
  afetadas em `Docs/.specs/` (10, 25, 30) são atualizadas apenas como rastro, não como delta de capability.

## Impact

- **Specs de negócio**: resolve pendências em `Docs/.specs/00_INDEX.md §7` e `10_DOMAIN_OVERVIEW.md §5`
  (entidades do `tower-catalog`); cita RN-208, RN-214, RN-217, RN-219, RN-220, RN-510, V-106/V-208/V-213/
  V-214/V-504, CA-271/CA-272/CA-273/CA-274.
- **Bounded context**: `tower-catalog` (`TowerModule`) ganha dois agregados/entidades de referência.
- **Ingestão**: formaliza o contrato de saída do parser para `STUB_DRAWING` e `HEIGHT_FORMATION` (sem alterar
  o pipeline em si).
- **Downstream**: `foundation-design` (locação) e `survey` consomem esses dados como seed teórico — consumo
  fica fora desta change.

## Fora de escopo (explícito)

- Implementação de OCR/parser para ES-A0/ES-A1 (coberto pela spec 25 / pipeline de ingestão).
- População do catálogo com os dados de uma obra específica (ex.: 127.11 ou MCP-POT).
- Cálculo/locação que consome esses modelos (`foundation-design`) e o recálculo com dados de campo.
- Tela/UI de visualização.
- Definição da família canônica de tipos de torre da obra (depende da decisão por obra — ver D1 do relatório).
