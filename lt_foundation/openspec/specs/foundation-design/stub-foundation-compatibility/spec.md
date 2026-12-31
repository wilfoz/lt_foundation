# foundation-design/stub-foundation-compatibility Specification

## Purpose

Define a validação de compatibilidade entre a seção/diâmetro da fundação selecionada e a faixa de
compatibilidade do stub (do `tower-catalog`), aplicada na seleção de fundação por perna/elemento, marcando
validação **bloqueante** quando incompatível (V-106/V-208/V-504, RN-406/RN-512) e impedindo a emissão
(V-016).

## Requirements

### Requirement: Validação de compatibilidade stub×fundação na seleção

Ao selecionar a fundação de uma perna (autoportante) ou elemento (estaiada), o `foundation-design` SHALL
verificar a compatibilidade da seção/diâmetro da fundação escolhida com a faixa do stub, consultando o
`tower-catalog` via `CheckStubCompatibilityUseCase` por `(workId, towerType, pé/elemento)` e a seção da
fundação. A verificação SHALL usar o use case existente (sem acesso direto a entidades/persistência do
catálogo).

#### Scenario: Seção dentro da faixa

- **WHEN** a seção/diâmetro da fundação selecionada está dentro da faixa de compatibilidade do stub
- **THEN** a seleção é aceita e nenhuma validação de compatibilidade de stub é marcada

#### Scenario: Seção fora da faixa

- **WHEN** a seção/diâmetro da fundação selecionada está fora da faixa de compatibilidade do stub
- **THEN** o sistema marca a validação de compatibilidade de stub como **BLOQUEANTE** (V-106/V-208/V-504) e
  impede a emissão enquanto ela estiver ativa (V-016)

### Requirement: Stub ausente ou faixa desconhecida é bloqueante

Quando não existe `StubSpec` para a chave informada, ou a faixa de compatibilidade é desconhecida, o
`foundation-design` SHALL marcar a compatibilidade como **BLOQUEANTE** (RN-406/RN-512) — a ausência nunca é
tratada como compatível (RN-006).

#### Scenario: Stub não encontrado no catálogo

- **WHEN** não há `StubSpec` para `(workId, towerType, pé/elemento)` ao validar a fundação selecionada
- **THEN** o sistema marca a compatibilidade como bloqueante, informando a ausência, e impede a emissão

#### Scenario: Faixa de compatibilidade desconhecida

- **WHEN** o `StubSpec` existe mas não tem faixa de compatibilidade definida
- **THEN** o sistema marca a compatibilidade como bloqueante (exige revisão), sem assumir compatibilidade

### Requirement: Validação de stub participa do gate de emissão

A validação de compatibilidade de stub SHALL ser exposta junto às demais validações do cálculo, de modo que
o gate de emissão (`assertEmissionAllowed`/V-016) a trate como qualquer outra validação **BLOQUEANTE**.

#### Scenario: Emissão bloqueada por incompatibilidade de stub

- **WHEN** há uma validação de compatibilidade de stub bloqueante ativa para a torre
- **THEN** a emissão da planilha é impedida até que a incompatibilidade seja resolvida (V-016)
