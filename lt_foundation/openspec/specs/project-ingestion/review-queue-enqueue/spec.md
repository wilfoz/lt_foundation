# project-ingestion/review-queue-enqueue Specification

## Purpose

Define o enfileiramento de um `ParsedRecord` de ES-A0/ES-A1 na fila de validação humana: cria o `ReviewItem`
da obra (com `entityType`, `workId` e `data`) e os campos revisáveis, marcando `needsReview` por baixa
confiança (RN-205). Nada é persistido no domínio de destino antes da aprovação humana (RN-207); o registro no
`tower-catalog` permanece disparado pelo evento de aprovação já existente (RN-220).

## Requirements

### Requirement: Criação do ReviewItem a partir do ParsedRecord

O sistema SHALL criar um `ReviewItem` na fila de validação da obra a partir de um `ParsedRecord` de
`TOWER_STUB`/`TOWER_HEIGHT`, com `entityType` correspondente, `workId` informado explicitamente na ingestão,
`status = PENDING` e o `data` do `ParsedRecord` armazenado para consumo após a aprovação.

#### Scenario: Enfileira ReviewItem de TOWER_STUB

- **WHEN** um `ParsedRecord(TOWER_STUB)` é enfileirado para a obra `workId`
- **THEN** existe um `ReviewItem` com `entityType = TOWER_STUB`, `workId` igual ao informado, `status =
PENDING` e `data` igual ao `data` do `ParsedRecord`

#### Scenario: workId obrigatório

- **WHEN** o enfileiramento é solicitado sem `workId`
- **THEN** o sistema recusa criar o `ReviewItem` (o catálogo é por obra — RN-510)

### Requirement: Campos de baixa confiança marcados para revisão (RN-205)

Ao criar o `ReviewItem`, o sistema SHALL gerar os `ReviewField` correspondentes aos campos extraídos e marcar
`needsReview = true` naqueles com confiança abaixo do limite configurado; campos com confiança suficiente
SHALL ser criados sem `needsReview`.

#### Scenario: Campo abaixo do limite exige revisão

- **WHEN** um campo extraído tem confiança abaixo do limite (padrão 0,6)
- **THEN** o `ReviewField` correspondente é criado com `needsReview = true`

#### Scenario: Campo com confiança suficiente

- **WHEN** um campo extraído tem confiança igual ou acima do limite
- **THEN** o `ReviewField` correspondente é criado sem `needsReview`

### Requirement: Nenhuma persistência no destino antes da aprovação (RN-207)

O enfileiramento SHALL apenas criar o `ReviewItem` PENDING; NÃO SHALL registrar `StubSpec`/`TowerHeightSpec`
no `tower-catalog`. A persistência no destino continua a ocorrer somente após a aprovação humana, via o
evento de aprovação já existente.

#### Scenario: Enfileirar não registra no catálogo

- **WHEN** um `ParsedRecord` é enfileirado
- **THEN** nenhum dado é registrado no `tower-catalog`; apenas o `ReviewItem` PENDING passa a existir na fila
