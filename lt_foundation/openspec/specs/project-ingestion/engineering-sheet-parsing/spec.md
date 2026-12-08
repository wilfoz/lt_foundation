# project-ingestion/engineering-sheet-parsing Specification

## Purpose

Define o parse determinístico das pranchas ES-A0 (`STUB_DRAWING`) e ES-A1 (`HEIGHT_FORMATION`): transforma os
campos/linhas de tabela já extraídos em `ParsedRecord` cujo `data` obedece ao contrato consumido pelo
`tower-catalog` (`StubDrawingParsedData`/`HeightFormationParsedData`), gerando um registro por documento
(RN-204/RN-220). A extração OCR/Roboflow é externa (atrás do port) e não faz parte desta capability.

## Requirements

### Requirement: Parse de STUB_DRAWING (ES-A0) para ParsedRecord(TOWER_STUB)

A partir dos campos extraídos de uma prancha ES-A0, o sistema SHALL produzir **um** `ParsedRecord` com
`entityType = TOWER_STUB` cujo `data` é um `StubDrawingParsedData`: `towerType` e uma variante por
`(extensão, pé)` com a geometria de topo/base, os segmentos declarados (A–I) e, quando presente, a faixa de
compatibilidade de seção. Valores decimais SHALL preservar a ausência (campo não extraído ≠ zero).

#### Scenario: ES-A0 gera um ParsedRecord(TOWER_STUB) com as variantes

- **WHEN** os campos de uma prancha ES-A0 com N linhas de dimensão (por extensão/pé) são parseados
- **THEN** o resultado é um único `ParsedRecord(TOWER_STUB)` com uma variante por linha, cada uma com
  geometria topo/base e os segmentos declarados

#### Scenario: Segmento ausente não vira zero

- **WHEN** uma linha de dimensão não traz um dos segmentos A–I
- **THEN** o segmento correspondente fica ausente no `data` (não é preenchido com zero)

### Requirement: Parse de HEIGHT_FORMATION (ES-A1) para ParsedRecord(TOWER_HEIGHT)

A partir dos campos extraídos de uma prancha ES-A1, o sistema SHALL produzir **um** `ParsedRecord` com
`entityType = TOWER_HEIGHT` cujo `data` é um `HeightFormationParsedData`: `towerType`, uma variante por
altura (composição do mastro e, quando estaiada, seed teórico A/B/C/D/H/L) e o `locationTableRowCount`
(número de linhas da tabela de locação extraída).

#### Scenario: ES-A1 gera um ParsedRecord(TOWER_HEIGHT) com as alturas

- **WHEN** os campos de uma prancha ES-A1 com as alturas e a tabela de locação são parseados
- **THEN** o resultado é um único `ParsedRecord(TOWER_HEIGHT)` com uma variante por altura e o
  `locationTableRowCount` refletindo as linhas da tabela de locação

#### Scenario: Tabela de locação vazia preserva a contagem (V-214)

- **WHEN** a tabela de locação de estais/mastros extraída tem 0 linhas
- **THEN** o `data` registra `locationTableRowCount = 0` (para o consumidor marcar V-214), sem fabricar seed
  teórico

### Requirement: Rastreio de confiança por campo

O parser SHALL preservar, por campo extraído, a informação de confiança recebida, de modo que o
enfileiramento possa marcar `needsReview` nos campos de baixa confiança (RN-205). O parser SHALL rejeitar
produzir um `ParsedRecord` para um `documentType` que não seja `STUB_DRAWING`/`HEIGHT_FORMATION`.

#### Scenario: documentType não suportado

- **WHEN** o parse é solicitado para um `documentType` diferente de `STUB_DRAWING`/`HEIGHT_FORMATION`
- **THEN** o sistema não produz `ParsedRecord` e sinaliza que o tipo não é suportado por esta capability
