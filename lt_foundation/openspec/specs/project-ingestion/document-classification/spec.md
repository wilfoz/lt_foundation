# project-ingestion/document-classification Specification

## Purpose

Define a classificação do `documentType` semântico de um documento de engenharia a partir da convenção de
nome de arquivo (RN-214), identificando pranchas `STUB_DRAWING` (ES-A0) e `HEIGHT_FORMATION` (ES-A1) e
permitindo override manual, para selecionar o parser correto a montante da fila de validação.

## Requirements

### Requirement: Classificação do documentType por filename

O sistema SHALL derivar o `documentType` semântico a partir do nome do arquivo seguindo a convenção
`LT-L-GERAL-{TypeCode}-{SheetType}-…` (RN-214): `ES`+`A0` → `STUB_DRAWING`; `ES`+`A1`/`A2` →
`HEIGHT_FORMATION`. Nomes fora da convenção reconhecida SHALL resultar em `UNKNOWN` (sem classificação),
nunca em um tipo arbitrário.

#### Scenario: Filename de prancha de stub (ES-A0)

- **WHEN** um documento com nome `LT-L-GERAL-ES-A0-3134-1_-_N51SL - Stub.PDF` é classificado
- **THEN** o `documentType` resultante é `STUB_DRAWING`

#### Scenario: Filename de formação de alturas (ES-A1)

- **WHEN** um documento com nome `LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas.PDF` é classificado
- **THEN** o `documentType` resultante é `HEIGHT_FORMATION`

#### Scenario: Filename fora da convenção

- **WHEN** o nome do arquivo não casa com a convenção reconhecida
- **THEN** o `documentType` é `UNKNOWN` e o sistema não seleciona parser automaticamente

### Requirement: Override manual da classificação

O sistema SHALL permitir que o `documentType` informado manualmente prevaleça sobre o hint derivado do
filename, de modo que uma classificação automática incorreta possa ser corrigida antes do parse.

#### Scenario: Override manual prevalece

- **WHEN** o hint por filename é `UNKNOWN` (ou divergente) e o usuário informa `documentType = STUB_DRAWING`
- **THEN** a classificação efetiva é `STUB_DRAWING`

### Requirement: Sinalização de ausência de camada de texto (V-213)

Ao classificar um `STUB_DRAWING` (ES-A0, inteiramente rasterizado — RN-217), o sistema SHALL sinalizar
V-213 como alerta **informativo** (OCR total necessário), sem bloquear o fluxo.

#### Scenario: ES-A0 marca V-213 informativo

- **WHEN** um documento é classificado como `STUB_DRAWING`
- **THEN** o sistema registra o alerta informativo V-213 e prossegue
