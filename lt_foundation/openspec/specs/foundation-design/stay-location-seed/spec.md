# foundation-design/stay-location-seed Specification

## Purpose

Define como o `foundation-design` obtém o seed teórico de locação de uma torre estaiada (distâncias A/B/C/D,
altura H e comprimento teórico de estai L por altura de torre) a partir do `tower-catalog`
(`TowerHeightSpec`), para servir de ponto de partida da locação antes do recálculo com dados de campo
(RN-208/RN-224; não substitui locação de campo — RN-209/RN-212).

## Requirements

### Requirement: Obtenção do seed teórico de locação estaiada do tower-catalog

O `foundation-design` SHALL obter a locação teórica dos estais de uma torre estaiada consultando o
`tower-catalog` por `(workId, towerType, totalHeight)`, usando os valores A/B/C/D/H/L do `TowerHeightSpec`
como `theoreticalData` de cada elemento estaiado. A consulta SHALL usar o use case existente
`FindTowerHeightSpecUseCase` (sem acesso direto a entidades/persistência do catálogo).

#### Scenario: Seed teórico disponível no catálogo

- **WHEN** o cálculo de uma torre estaiada precisa da locação inicial e existe `TowerHeightSpec` para
  `(workId, towerType, totalHeight)`
- **THEN** o `foundation-design` usa A/B/C/D/H/L teóricos como ponto de partida da locação dos estais,
  marcados como teóricos (não como locação final)

### Requirement: Ausência de seed bloqueia o cálculo que o exige

Quando não existe `TowerHeightSpec` para a chave da torre, o `foundation-design` SHALL sinalizar a ausência
explicitamente e NÃO prosseguir o cálculo estaiado que depende do seed, nunca tratando a ausência como zero
(RN-006). A ausência SHALL ser reportada como validação impeditiva do cálculo, não como locação `0`.

#### Scenario: Seed teórico ausente

- **WHEN** o cálculo estaiado precisa da locação inicial e não há `TowerHeightSpec` para
  `(workId, towerType, totalHeight)`
- **THEN** o sistema sinaliza a ausência do seed e bloqueia o cálculo que o exige, sem assumir distâncias zero

### Requirement: Seed teórico não substitui a locação de campo

O seed teórico obtido do catálogo SHALL ser tratado apenas como ponto de partida. Havendo dados de campo
para a torre, a locação final SHALL exigir o recálculo (`RECALCULATED_WITH_FIELD`) antes da emissão
(RN-209/RN-212, V-018/V-019); o seed teórico nunca é consumido como locação final.

#### Scenario: Campo disponível exige recálculo

- **WHEN** há dados de campo disponíveis para a torre estaiada
- **THEN** a locação teórica (seed) não é usada como final; o sistema exige o recálculo com campo antes de
  permitir a emissão
