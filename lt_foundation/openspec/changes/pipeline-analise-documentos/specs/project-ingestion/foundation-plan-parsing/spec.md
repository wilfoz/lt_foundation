# Spec Delta

## Purpose

Define o parse determinístico de uma prancha de fundação (`FOUNDATION_PLAN`, FD):
transforma os campos extraídos da tabela de dimensões em múltiplos
`ParsedRecord(FOUNDATION_CATALOG)`, um por variante de tamanho (RN-216),
preservando a nomenclatura de tipo de fundação por obra (RN-224) e a ausência de
dado.

## ADDED Requirements

### Requirement: Um ParsedRecord por linha da tabela de dimensões (RN-216)

A partir dos campos extraídos de uma prancha FD, o sistema SHALL produzir **N**
`ParsedRecord` com `entityType = FOUNDATION_CATALOG`, um por linha/variante de
tamanho da tabela de dimensões, cada qual diferenciado por `sourceRowIndex` e pelo
campo `size`.

#### Scenario: FD com 5 linhas gera 5 registros

- **WHEN** os campos de uma prancha FD cuja tabela de dimensões tem 5 linhas são
  parseados
- **THEN** o resultado é exatamente 5 `ParsedRecord(FOUNDATION_CATALOG)`, um por
  linha, distinguidos por `size`/`sourceRowIndex`

### Requirement: Campos do título compartilhados e geometria por linha (RN-215)

Cada `ParsedRecord(FOUNDATION_CATALOG)` SHALL conter os campos do `title_block`
idênticos entre os registros do mesmo documento — `foundationCode`,
`foundationTypeCode`, `towerType`, `soilClass`, `projectNumber` — e os campos de
geometria próprios da linha (`size`, `H`, `D_fuste` e demais dimensões presentes).
O `soilClass` romano SHALL vir do título (classe de solo), não do tamanho.

#### Scenario: Registro de FD contém título e geometria

- **WHEN** uma linha da tabela de dimensões de `LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I`
  é parseada
- **THEN** o `data` do registro contém `foundationTypeCode`, `towerType`,
  `soilClass`, `size`, `H` e `D_fuste`

### Requirement: Nomenclatura de tipo de fundação sem enum fixo (RN-224)

O parser SHALL registrar o `foundationTypeCode` exatamente como aparece no
documento, sem validá-lo contra um conjunto fixo global — a nomenclatura de tipos
de fundação é por obra.

#### Scenario: Prefixo de tipo registrado como lido

- **WHEN** o título traz um `foundationTypeCode` como `TBE` ou `TM`
- **THEN** o valor é registrado tal como lido, sem rejeição por não constar de um
  enum fixo

### Requirement: Ausência de dimensão preservada

Dimensões opcionais não presentes na linha (ex.: `D_base` em seção constante)
SHALL ficar ausentes no `data`, nunca preenchidas com zero.

#### Scenario: Base alargada ausente não vira zero

- **WHEN** uma linha de seção constante não traz `D_base`
- **THEN** o campo `D_base` fica ausente no `data`, distinto de zero

### Requirement: Tabela de dimensões vazia é bloqueante (V-210)

Quando a tabela de dimensões de uma prancha FD resulta em 0 linhas, o sistema SHALL
NÃO produzir nenhum `ParsedRecord` e SHALL sinalizar a condição bloqueante V-210.

#### Scenario: FD sem linhas sinaliza V-210

- **WHEN** a tabela de dimensões extraída de um FD tem 0 linhas
- **THEN** nenhum `ParsedRecord` é gerado e a condição bloqueante V-210 é
  sinalizada
