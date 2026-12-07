# 0004 — Validação humana obrigatória de dados extraídos por IA

- **Status**: Aceita
- **Data**: 2026-12-06

## Contexto

Dados de fundação são extraídos de documentos de engenharia por um pipeline de IA (Roboflow + OCR). Modelos
erram, documentos têm ruído e campos vêm com confiança variável. Persistir dados extraídos direto no domínio
e calcular sobre eles propagaria erro silencioso para planilhas contratuais.

## Decisão

Nenhum dado extraído automaticamente persiste no domínio sem aprovação humana explícita (RN-207). O fluxo é:

```
extração → ReviewItem na fila de validação → revisão humana → aprovação → persistência no domínio
```

- Campos com `confidence < 0.6` são marcados `NEEDS_REVIEW` e destacados na UI.
- Toda edição humana é auditada: quem, quando, valor antes/depois (RN-304).
- Tabelas de auditoria (`system_audit_log`, `review_audit_entry`) são append-only — sem UPDATE/DELETE.

## Consequências

- O bounded context `validation` (fila de revisão) fica no caminho crítico entre ingestão e cálculo; nenhum
  use case de cálculo lê dados que não passaram por aprovação.
- Na review, um caminho que grava dado extraído direto numa entidade de domínio sem passar pela fila é
  violação crítica.
- A trilha de auditoria faz parte da Definition of Done de qualquer change que toque ingestão ou edição de
  dados — e aciona `/security-review`.
