# Spec Delta

## MODIFIED Requirements

### Requirement: Classificação do documentType por filename

O sistema SHALL derivar o `documentType` semântico a partir do nome do arquivo
seguindo a convenção `LT-L-GERAL-{TypeCode}-{SheetType}-…` (RN-214): `ES`+`A0` →
`STUB_DRAWING`; `ES`+`A1`/`A2` → `HEIGHT_FORMATION`; `FD`+qualquer `SheetType` →
`FOUNDATION_PLAN`. Nomes fora da convenção reconhecida SHALL resultar em `UNKNOWN`
(sem classificação), nunca em um tipo arbitrário.

#### Scenario: Filename de prancha de stub (ES-A0)

- **WHEN** um documento com nome `LT-L-GERAL-ES-A0-3134-1_-_N51SL - Stub.PDF` é classificado
- **THEN** o `documentType` resultante é `STUB_DRAWING`

#### Scenario: Filename de formação de alturas (ES-A1)

- **WHEN** um documento com nome `LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas.PDF` é classificado
- **THEN** o `documentType` resultante é `HEIGHT_FORMATION`

#### Scenario: Filename de prancha de fundação (FD)

- **WHEN** um documento com nome `LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf` é classificado
- **THEN** o `documentType` resultante é `FOUNDATION_PLAN`

#### Scenario: Filename fora da convenção

- **WHEN** o nome do arquivo não casa com a convenção reconhecida
- **THEN** o `documentType` é `UNKNOWN` e o sistema não seleciona parser automaticamente
