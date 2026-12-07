# tower-height-spec Specification

## Purpose

Define a formação de alturas e as locações teóricas por altura de torre (composição do mastro e, em
estaiadas, A/B/C/D/H + comprimento teórico de estai), servindo de seed teórico (terreno plano) para a
locação antes do recálculo com dados de campo (destino de `HEIGHT_FORMATION` / ES-A1, RN-220; Tab. Alt.
Torres, RN-208).

## Requirements

### Requirement: Formação de alturas por altura de torre

O sistema SHALL representar, por **tipo de torre** e **altura total**, a composição do mastro/estrutura
(ex.: tronco superior, tronco inferior, extensões e seus comprimentos), conforme a prancha de Formação das
Alturas (ES-A1). Os comprimentos SHALL ser grandezas decimais e distinguir ausência de zero.

#### Scenario: Consulta da composição por altura

- **WHEN** um consumidor solicita a formação de alturas para `(tipoTorre, alturaTotal)` existente
- **THEN** o sistema retorna a composição (módulos e comprimentos) daquela altura

### Requirement: Locações teóricas por altura (estaiada)

Para torres **estaiadas**, o sistema SHALL fornecer, por altura de torre, as locações teóricas em terreno
plano: distâncias **A, B, C, D**, altura **H** e o **comprimento teórico de 1 estai (L)**, obtidos da Tab.
Alt. Torres (ES-A1). Esses valores SHALL ser tratados como **seed teórico**, não como locação final.

#### Scenario: Seed teórico de locação dos estais

- **WHEN** o cálculo de uma torre estaiada precisa da locação inicial dos estais
- **THEN** o sistema fornece A/B/C/D/H/L teóricos para a altura da torre, marcados como `THEORETICAL`

#### Scenario: Seed não substitui locação de campo

- **WHEN** há dados de campo disponíveis para a torre (RN-209/RN-212)
- **THEN** a locação teórica NÃO é usada como final; o sistema exige o recálculo (`RECALCULATED_WITH_FIELD`)
  antes da emissão

### Requirement: Origem e escopo por obra

A formação de alturas SHALL ser versionada e escopada **por obra** (RN-510), populada a partir de documento
`HEIGHT_FORMATION` (ES-A1) aprovado na validação humana (RN-207/RN-220) ou por cadastro manual autorizado.
Nenhum dado extraído automaticamente SHALL persistir sem aprovação humana.

#### Scenario: Persistência somente após aprovação

- **WHEN** um `HEIGHT_FORMATION` é processado pelo pipeline de ingestão
- **THEN** a formação de alturas só é registrada no catálogo da obra após a aprovação do `ReviewItem`
  correspondente

#### Scenario: Tabela de locação vazia

- **WHEN** a tabela de locação de estais/mastros extraída tem 0 linhas (V-214)
- **THEN** o sistema marca a extração como alerta e exige revisão humana antes de registrar
