# Spec Delta

## Purpose

Define a extração dos campos de uma prancha de engenharia a partir do OCR (docTR),
sem detecção de regiões (Roboflow), produzindo os contratos de entrada do parser
(`ExtractedStubSheet`/`ExtractedHeightSheet`/`ExtractedFoundationSheet`) com a
confiança de cada valor preservada para a marcação de revisão (RN-205).

## ADDED Requirements

### Requirement: OCR no documento inteiro, sem detecção de regiões (V-204)

O sistema SHALL extrair o texto executando OCR sobre o documento inteiro, sem
depender de regiões detectadas por Roboflow — o caminho de fallback previsto pela
V-204 ("0 regiões → OCR no doc inteiro"). A ausência de Roboflow SHALL NÃO impedir
a extração.

#### Scenario: Extração sem regiões Roboflow

- **WHEN** a extração é solicitada para um documento suportado sem nenhuma região
  pré-detectada
- **THEN** o OCR processa o documento inteiro e devolve os campos extraídos

### Requirement: Confiança preservada por valor extraído (RN-205)

Cada valor numérico extraído SHALL carregar sua confiança `[0,1]` conforme o
contrato `Measured { value, confidence }`, para que o enfileiramento marque
`needsReview` nos campos de baixa confiança.

#### Scenario: Valor extraído carrega confiança

- **WHEN** um valor é lido por OCR com confiança 0,42
- **THEN** o campo correspondente é entregue como `{ value, confidence: 0.42 }`

### Requirement: Ausência de dado preservada na extração

Quando um campo esperado não é lido pelo OCR, o sistema SHALL representá-lo como
ausente no contrato extraído, nunca preenchendo com zero ou valor arbitrário
(ausência é estado de primeira classe).

#### Scenario: Campo não lido fica ausente

- **WHEN** um segmento ou medida esperado não é reconhecido pelo OCR
- **THEN** o campo fica ausente no contrato extraído, distinto de um valor zero

### Requirement: Estratégia de camada de texto por documentType

A extração SHALL tratar a camada de texto conforme o `documentType`: `STUB_DRAWING`
(ES-A0) é inteiramente rasterizado e exige OCR completo (RN-217); `HEIGHT_FORMATION`
(ES-A1) e `FOUNDATION_PLAN` (FD) possuem camada de texto parcial e SHALL combinar o
texto vetorial disponível com OCR nas áreas rasterizadas (RN-218, RN-219).

#### Scenario: ES-A0 usa OCR completo

- **WHEN** um documento `STUB_DRAWING` é extraído
- **THEN** todo o conteúdo é obtido por OCR, sem depender de camada de texto

#### Scenario: FD combina texto e OCR

- **WHEN** um documento `FOUNDATION_PLAN` com rótulos vetoriais e tabela
  rasterizada é extraído
- **THEN** o texto vetorial disponível é aproveitado e as tabelas rasterizadas
  passam por OCR

### Requirement: Falha de OCR é sinalizada ao orquestrador

Quando o serviço de OCR está indisponível ou retorna erro, a extração SHALL
propagar a falha de forma que o orquestrador aplique a política de tentativas e
`FAILED` (RN-212); a extração SHALL NÃO devolver um resultado vazio como se fosse
sucesso.

#### Scenario: OCR indisponível propaga erro

- **WHEN** o serviço de OCR responde com erro ou está fora do ar
- **THEN** a extração sinaliza falha ao orquestrador, sem produzir um contrato
  extraído vazio tratado como sucesso
