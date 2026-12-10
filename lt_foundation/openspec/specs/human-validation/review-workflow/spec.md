# human-validation/review-workflow Specification

## Purpose

Define o fluxo de revisão humana de `ReviewItem`: o revisor lista a fila da obra, abre e
inspeciona um item campo a campo, corrige valores com trilha de auditoria e decide aprovar
ou rejeitar — garantindo que nada persista no domínio sem aprovação (RN-207) e que item
aprovado é somente-leitura (RN-306).

## Requirements

### Requirement: Listagem da fila de revisão por obra

O sistema SHALL exibir, em `/obras/:id/validacao`, os `ReviewItem` da obra cujo status é
`PENDING` ou `IN_REVIEW`, mostrando por item o tipo de entidade, a quantidade de campos
que ainda precisam de revisão (`needsReview` não inspecionados) e a data de entrada na
fila. Deriva de spec 35 §9 e RN-310.

#### Scenario: Fila lista itens pendentes

- **WHEN** o revisor acessa `/obras/:id/validacao` de uma obra com itens `PENDING`
- **THEN** cada item aparece com seu tipo de entidade, contagem de campos `needsReview`
  não inspecionados e a data de criação, ordenados por entrada na fila

#### Scenario: Fila vazia

- **WHEN** a obra não tem nenhum `ReviewItem` em `PENDING` ou `IN_REVIEW`
- **THEN** o sistema exibe estado vazio informando que não há validações pendentes

#### Scenario: Contador de pendentes

- **WHEN** existem N itens em `PENDING`/`IN_REVIEW` na obra
- **THEN** o sistema exibe um contador com o total N de pendentes

### Requirement: Filtros da fila de revisão

O sistema SHALL permitir filtrar a fila por tipo de entidade e por itens com ao menos um
campo `needsReview` não inspecionado (`needsReview > 0`). Deriva de spec 35 §9.

#### Scenario: Filtro por tipo de entidade

- **WHEN** o revisor seleciona um tipo de entidade no filtro
- **THEN** a fila mostra apenas os itens daquele tipo

#### Scenario: Filtro por campos a revisar

- **WHEN** o revisor ativa o filtro "precisa revisão"
- **THEN** a fila mostra apenas itens com ao menos um campo `needsReview` não inspecionado

### Requirement: Detalhe do item com indicadores de confiança

O sistema SHALL exibir, ao abrir um `ReviewItem`, cada `ReviewField` com um indicador de
confiança — verde para `confidence >= 0.9`, amarelo para `0.6 <= confidence < 0.9`,
vermelho para `confidence < 0.6` — destacando campos `needsReview`, e SHALL distinguir
visualmente o valor da IA do valor corrigido pelo revisor (`overridden`). Deriva de spec
35 §9 (ConfidenceBadge), CA-351 e RN-305.

#### Scenario: Campo de baixa confiança destacado

- **WHEN** o revisor abre um item com um campo de `confidence < 0.6`
- **THEN** o campo aparece com indicador vermelho e marcado como `needsReview`

#### Scenario: Valor corrigido distinguível do valor da IA

- **WHEN** um campo tem `humanValue` informado (`overridden = true`)
- **THEN** o sistema sinaliza visualmente que o valor foi corrigido pelo revisor e mantém
  visível o valor extraído pela IA

#### Scenario: Valor final segue o override

- **WHEN** um campo tem `humanValue` presente
- **THEN** o valor final exibido e usado é o `humanValue`; na ausência dele, é o `parsedValue`

### Requirement: Correção de campo com trilha de auditoria

O sistema SHALL permitir ao revisor sobrescrever o valor de um `ReviewField` com uma
justificativa opcional, registrando o valor como `humanValue`, marcando o campo como
`overridden` e `inspected`, e criando um `AuditEntry` imutável com `userId`, ação,
`previousValue`, `newValue` e `timestamp`. Deriva de RN-304, RN-309 e CA-354.

#### Scenario: Override registra auditoria

- **WHEN** o revisor sobrescreve o valor de um campo
- **THEN** o sistema grava `humanValue`, marca o campo `overridden`/`inspected` e cria um
  `AuditEntry` com o valor anterior, o novo valor e o usuário autor

#### Scenario: Marcar campo como inspecionado sem alterar valor

- **WHEN** o revisor marca um campo como inspecionado sem alterar o valor
- **THEN** o campo fica `inspected` e o sistema registra um `AuditEntry` de inspeção
  (ação distinta de aprovação) com o usuário e o horário

### Requirement: Aprovação condicionada e persistência no domínio

O sistema SHALL habilitar a aprovação de um `ReviewItem` somente quando todos os campos
`needsReview` estiverem inspecionados, e ao aprovar SHALL persistir o `ParsedRecord` no
bounded context de destino e registrar a decisão em trilha de auditoria. Deriva de RN-301,
RN-302, RN-207, CA-350, CA-352 e CA-353.

#### Scenario: Botão aprovar habilitado só com RN-301 satisfeito

- **WHEN** o revisor abre um item com campos `needsReview` ainda não inspecionados
- **THEN** o controle de aprovação permanece desabilitado até todos serem inspecionados

#### Scenario: Aprovar item com campos não inspecionados é bloqueado

- **WHEN** uma aprovação é solicitada com ao menos um campo `needsReview` não inspecionado
- **THEN** o sistema recusa a aprovação com erro bloqueante V-301 e não persiste nada

#### Scenario: Aprovação persiste entidade de domínio

- **WHEN** o revisor aprova um item válido
- **THEN** o sistema persiste a entidade de domínio correspondente (ex.: `StubSpec` para
  `TOWER_STUB`, `TowerHeightSpec` para `TOWER_HEIGHT`) e marca o item `APPROVED`

#### Scenario: Decisão de aprovação é auditada

- **WHEN** um item é aprovado
- **THEN** o sistema registra em auditoria quem aprovou e quando, além de atualizar
  `reviewedBy`/`reviewedAt`

### Requirement: Rejeição com motivo obrigatório

O sistema SHALL permitir rejeitar um `ReviewItem` exigindo um motivo não vazio, descartando
o `ParsedRecord` sem persistir no domínio, mantendo o item revisável, e registrando a
decisão em trilha de auditoria. Deriva de RN-303, V-303 e CA-355.

#### Scenario: Rejeição sem motivo é bloqueada

- **WHEN** uma rejeição é solicitada sem motivo informado
- **THEN** o sistema recusa com erro bloqueante V-303

#### Scenario: Rejeição registra motivo e auditoria

- **WHEN** o revisor rejeita um item com um motivo válido
- **THEN** o item fica `REJECTED` com o motivo registrado, nenhuma entidade de domínio é
  criada, e a decisão é auditada com quem rejeitou e quando

### Requirement: Item aprovado é somente-leitura

O sistema SHALL recusar qualquer edição (override ou inspeção de campo) sobre um
`ReviewItem` com status `APPROVED` ou `REJECTED`, retornando erro bloqueante. Deriva de
RN-306, V-302 e CA-356.

#### Scenario: Editar campo de item aprovado é bloqueado

- **WHEN** o revisor tenta sobrescrever ou inspecionar um campo de um item `APPROVED`
- **THEN** o sistema recusa a operação com erro bloqueante V-302 e não altera o campo

#### Scenario: Editar campo de item rejeitado é bloqueado

- **WHEN** o revisor tenta editar um campo de um item `REJECTED`
- **THEN** o sistema recusa a operação com erro bloqueante V-302

### Requirement: Painel de trilha de auditoria do item

O sistema SHALL exibir, para o item em revisão, o histórico de ações em ordem cronológica,
mostrando usuário, ação, campo afetado, valor anterior → novo e justificativa. Deriva de
spec 35 §9 (AuditTrailPanel), RN-309 e CA-357.

#### Scenario: Histórico cronológico do item

- **WHEN** o revisor abre a trilha de auditoria de um item que teve campos editados
- **THEN** o sistema lista cada ação em ordem cronológica com usuário, ação, campo, valor
  anterior, valor novo e justificativa
