# Spec Delta

## MODIFIED Requirements

### Requirement: Criação do ReviewItem a partir do ParsedRecord

O sistema SHALL criar um `ReviewItem` na fila de validação da obra a partir de um
`ParsedRecord` de `TOWER_STUB`/`TOWER_HEIGHT`/`FOUNDATION_CATALOG`, com `entityType`
correspondente, `workId` informado explicitamente na ingestão, `status = PENDING` e
o `data` do `ParsedRecord` armazenado para consumo após a aprovação.

#### Scenario: Enfileira ReviewItem de TOWER_STUB

- **WHEN** um `ParsedRecord(TOWER_STUB)` é enfileirado para a obra `workId`
- **THEN** existe um `ReviewItem` com `entityType = TOWER_STUB`, `workId` igual ao informado, `status =
PENDING` e `data` igual ao `data` do `ParsedRecord`

#### Scenario: Enfileira ReviewItem de FOUNDATION_CATALOG

- **WHEN** um `ParsedRecord(FOUNDATION_CATALOG)` é enfileirado para a obra `workId`
- **THEN** existe um `ReviewItem` com `entityType = FOUNDATION_CATALOG`, `workId` igual ao informado,
  `status = PENDING` e `data` igual ao `data` do `ParsedRecord`

#### Scenario: workId obrigatório

- **WHEN** o enfileiramento é solicitado sem `workId`
- **THEN** o sistema recusa criar o `ReviewItem` (o catálogo é por obra — RN-510)

## ADDED Requirements

### Requirement: Enfileiramento de múltiplos ParsedRecord por documento (RN-216)

Quando um documento produz **N** `ParsedRecord` (caso típico do `FOUNDATION_PLAN`,
um por variante de tamanho), o sistema SHALL criar **um `ReviewItem` por
`ParsedRecord`**, todos vinculados à mesma obra e ao mesmo documento de origem, sem
fundir os registros num único item.

#### Scenario: FD com 5 registros gera 5 ReviewItems

- **WHEN** um documento `FOUNDATION_PLAN` que gerou 5 `ParsedRecord(FOUNDATION_CATALOG)`
  é enfileirado
- **THEN** são criados 5 `ReviewItem` PENDING, um por registro, todos com o mesmo
  `workId` e vínculo ao documento de origem

#### Scenario: Documento de registro único gera um ReviewItem

- **WHEN** um documento `HEIGHT_FORMATION` que gerou 1 `ParsedRecord(TOWER_HEIGHT)`
  é enfileirado
- **THEN** é criado exatamente 1 `ReviewItem` PENDING
