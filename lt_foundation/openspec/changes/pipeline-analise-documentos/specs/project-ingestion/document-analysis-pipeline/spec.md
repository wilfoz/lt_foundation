# Spec Delta

## Purpose

Define a orquestração assíncrona que, a partir do upload de um documento de obra
(`WorkDocument`), executa classificação → extração por OCR → parse → enfileiramento
na fila de validação humana, governando as transições de `pipelineStatus` até
`PENDING_REVIEW` ou `FAILED`, sem jamais persistir dados no domínio sem aprovação
humana (RN-207).

## ADDED Requirements

### Requirement: Disparo automático da análise após o upload

Concluído o upload de um `WorkDocument`, o sistema SHALL iniciar a análise em
segundo plano (sem bloquear a resposta do upload) e transicionar o
`pipelineStatus` de `UPLOADED` para `PROCESSING` (RN-201). A resposta do upload
SHALL retornar o documento com `pipelineStatus = PROCESSING` ou `UPLOADED` sem
depender da conclusão da análise.

#### Scenario: Upload dispara a análise em background

- **WHEN** um `WorkDocument` em `UPLOADED` tem seu upload concluído
- **THEN** a análise é iniciada em segundo plano e o `pipelineStatus` passa a
  `PROCESSING` sem que a resposta do upload aguarde o fim do processamento

### Requirement: Transição até Aguardando Revisão

Ao concluir com sucesso classificação, extração, parse e enfileiramento, o sistema
SHALL transicionar o `pipelineStatus` para `PENDING_REVIEW` e vincular o(s)
`ReviewItem` gerado(s) ao `WorkDocument`. Nenhum `StubSpec`/`TowerHeightSpec`/
`FoundationCatalogItem` SHALL ser persistido no domínio de destino nesta etapa
(RN-207).

#### Scenario: Pipeline conclui e aguarda revisão humana

- **WHEN** a análise de um documento classificado gera ao menos um `ParsedRecord`
  enfileirado com sucesso
- **THEN** o `pipelineStatus` fica `PENDING_REVIEW` e nenhum dado é registrado no
  catálogo de destino antes da aprovação humana

### Requirement: Falha irrecuperável transiciona para FAILED com motivo

O sistema SHALL tentar a análise até 3 vezes em caso de erro de extração/parse e,
persistindo a falha, SHALL transicionar o `pipelineStatus` para `FAILED` e
registrar `errorMessage` legível (RN-212). Um documento `FAILED` SHALL poder ser
reprocessado por ação explícita.

#### Scenario: OCR indisponível após 3 tentativas

- **WHEN** a extração falha repetidamente (ex.: serviço de OCR indisponível) e
  esgota as 3 tentativas
- **THEN** o `pipelineStatus` fica `FAILED` e o `errorMessage` descreve a causa

#### Scenario: Reprocessar documento com falha

- **WHEN** o usuário reprocessa um documento em `FAILED`
- **THEN** a análise recomeça a partir de `PROCESSING`

### Requirement: documentType UNKNOWN bloqueia a análise (RN-209)

Quando a classificação resulta em `UNKNOWN`, o sistema SHALL NÃO enviar o documento
à extração; o `pipelineStatus` SHALL permanecer em `UPLOADED` (aguardando
classificação manual) com motivo registrado (V-203), nunca transitando para
`PENDING_REVIEW` nem para `FAILED`. Após override manual do `documentType`, o
documento SHALL poder ser reprocessado.

#### Scenario: Documento não classificado não prossegue

- **WHEN** um documento é classificado como `UNKNOWN`
- **THEN** o `pipelineStatus` permanece `UPLOADED`, registra-se o motivo (V-203) e
  a extração não é executada

#### Scenario: Classificação manual destrava a análise

- **WHEN** o usuário informa manualmente um `documentType` suportado para um
  documento `UNKNOWN` e solicita o reprocessamento
- **THEN** a análise prossegue normalmente a partir de `PROCESSING`

### Requirement: Rótulo legível derivado na classificação (RN-221)

Imediatamente após a classificação (antes da extração), o sistema SHALL derivar e
gravar no `WorkDocument` um `documentLabel` legível a partir do `documentType` e
dos metadados do nome do arquivo, para exibição no lugar do nome bruto.

#### Scenario: Label de fundação derivado do filename

- **WHEN** um documento `LT-L-GERAL-FD-A1-0101-00_-_TB-N51SL-II.pdf` é classificado
  como `FOUNDATION_PLAN`
- **THEN** o `documentLabel` gravado é `"Fundação TB-N51SL-II"`, disponível antes
  de o OCR terminar
