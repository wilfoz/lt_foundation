# stub-spec Specification

## Purpose

Define a geometria do stub (perfil metálico de arranque chumbado na fundação) por tipo de torre, extensão e
pé, para que a locação do topo/base do stub e a verificação de compatibilidade stub×fundação tenham uma
fonte de verdade estruturada (destino de `STUB_DRAWING` / ES-A0, RN-220).

## Requirements

### Requirement: Representação da geometria do stub por tipo de torre, extensão e pé

O sistema SHALL representar a geometria do stub de forma tipificada, indexada por **tipo de torre**,
**extensão** e **pé/elemento de referência** (A/B/C/D em autoportante; mastro/estai em estaiada), contendo as
cotas de **topo** e de **base** do stub e os segmentos geométricos declarados na prancha (ES-A0: segmentos
A–I por EXT/PÉS). As cotas SHALL ser grandezas decimais (nunca float de negócio) e distinguir valor ausente
de zero.

#### Scenario: Consulta da geometria do stub

- **WHEN** um consumidor solicita a geometria do stub para um `(tipoTorre, extensão, pé)` existente
- **THEN** o sistema retorna as cotas de topo e base e os segmentos associados daquele stub

#### Scenario: Combinação inexistente

- **WHEN** a combinação `(tipoTorre, extensão, pé)` não existe no catálogo da obra
- **THEN** o sistema sinaliza ausência (não retorna zero) e não permite prosseguir o cálculo que a exige

### Requirement: Locação do topo e da base do stub

O sistema SHALL derivar as posições planimétricas de **topo** e **base** do stub (coordenadas e distância
diagonal) a partir da geometria armazenada, preservando a relação entre topo e base definida na prancha. A
distância diagonal SHALL ser `√(x² + y²)` sobre as coordenadas correspondentes.

#### Scenario: Locação consistente topo/base

- **WHEN** a geometria do stub de um `(tipoTorre, extensão, pé)` é fornecida
- **THEN** o sistema produz a locação de topo e de base com a distância diagonal coerente com as coordenadas

### Requirement: Compatibilidade entre stub e seção da fundação

O sistema SHALL expor a faixa de compatibilidade do stub com a seção/diâmetro da fundação, de modo que a
seleção de fundação por perna/elemento possa ser validada contra o stub (apoio a V-106/V-208/V-504 e
RN-406/RN-512).

#### Scenario: Stub incompatível com a fundação

- **WHEN** a seção/diâmetro da fundação selecionada está fora da faixa de compatibilidade do stub
- **THEN** o sistema marca a validação de compatibilidade de stub como **bloqueante** e impede a emissão

### Requirement: Origem e escopo por obra

O stub SHALL ser versionado e escopado **por obra** (RN-510), populado a partir de documento `STUB_DRAWING`
(ES-A0) aprovado na validação humana (RN-207/RN-220) ou por cadastro manual autorizado. Nenhum dado de stub
extraído automaticamente SHALL persistir sem aprovação humana.

#### Scenario: Persistência somente após aprovação

- **WHEN** um `STUB_DRAWING` é processado pelo pipeline de ingestão
- **THEN** a geometria do stub só é registrada no catálogo da obra após a aprovação do `ReviewItem`
  correspondente
