# Design

## Context

Ver `proposal.md — Why`. As entidades existem conceitualmente (referenciadas por RN-208/RN-220 e pelas specs
10/25/30), mas nunca foram modeladas. A estrutura real foi obtida na validação de contexto
(`Docs/VALIDACAO-CONTEXTO-TECNICA-V1.md`): ES-A0 (stub, cotas A–I por EXT/PÉS; aba `BD1` "LOCAÇÃO TOPO/BASE
DOS STUBS") e ES-A1 (Formação das Alturas; Tab. Alt. Torres com A/B/C/D/H/L por altura). Restrições do
projeto: Clean Architecture/Hexagonal por contexto (ADR 0002), `Decimal` nunca float (ADR 0003), validação
humana obrigatória (ADR 0004), catálogo por obra (RN-510).

## Goals / Non-Goals

**Goals:**

- Modelar `StubSpec` e `TowerHeightSpec` como entidades de referência do `tower-catalog`, escopadas por obra.
- Fixar o contrato de dados que o parser de `STUB_DRAWING`/`HEIGHT_FORMATION` deve produzir e que a
  locação/compatibilidade consome.

**Non-Goals (design-level):**

- Não definir o esquema físico de tabelas Prisma (fica para a implementação/tasks).
- Não acoplar a uma família fixa de tipos de torre (N5xxx vs N51xx é por obra — ver D1 do relatório).

## Decisions

- **Duas entidades separadas, não uma genérica.** `StubSpec` (fonte ES-A0) e `TowerHeightSpec` (fonte ES-A1)
  têm ciclos de vida e fontes distintas. Alternativa (uma entidade "TowerGeometry" genérica) foi descartada:
  acoplaria dois documentos independentes e dificultaria a validação tipada.
- **Chave de indexação `(workId, towerType, extensão|altura, pé?)`.** Stub indexa por tipo×extensão×pé;
  height por tipo×altura. Alternativa (chave global sem `workId`) descartada por violar RN-510 (catálogo por
  obra) — reforçado pela validação (obras têm famílias de torre distintas).
- **Cotas/segmentos como campos decimais tipados**, não key-value livre. Permite as validações (distância
  diagonal `√(x²+y²)`, compatibilidade de seção) e respeita ADR 0003. Segmentos A–I do stub guardados como
  conjunto nomeado; topo/base derivam deles.
- **Compatibilidade stub×fundação exposta como faixa** (min/max de seção/diâmetro) consultável pela seleção
  de fundação, em vez de regra embutida no cálculo — mantém o domínio desacoplado e testável.
- **Populados via ingestão com `EntityType` dedicado** (`TOWER_STUB`, `TOWER_HEIGHT` — já previstos na spec 25) e persistência somente após aprovação humana (ADR 0004). Cadastro manual autorizado também permitido.
- **`locationStatus = THEORETICAL`** no seed de height; o recálculo com campo (RN-209/RN-212) é de outra
  change (`foundation-design`).

## Integração validação→tower-catalog (grupo 5)

Decisões tomadas na implementação do fluxo pós-aprovação (RN-220):

- **Orquestração por evento de domínio (desacoplado).** Ao aprovar um `ReviewItem` cujo
  `entityType ∈ {TOWER_STUB, TOWER_HEIGHT}`, o contexto `validation` emite
  `ReviewItemApprovedEvent` (via `@nestjs/event-emitter`). Um listener no `tower-catalog`
  consome o evento e chama os use cases de registro do grupo 3. Alternativa (use case da
  validação chamando o do catálogo diretamente) descartada para não acoplar os contextos.
- **Fonte do payload: `data` do ParsedRecord carregado no `ReviewItem`.** O `ReviewItem`
  ganha uma coluna `data Json?` que guarda o payload parseado sob revisão (o que a spec 25
  chama `ParsedRecord.data`, coerente com o campo `parsedRecordId` já existente). A pipeline
  de ingestão (fora do escopo desta change) popula esse campo; o evento o transporta. O
  listener traduz `data` → payloads do grupo 3 via um _assembler_ por `entityType`,
  expandindo variantes (um `StubSpec` por `stubVariant`; um `TowerHeightSpec` por extensão).
- **Contrato do `data` = contrato do grupo 3, não o schema da spec 25 §9.2/§9.3.** O schema
  de stub da spec 25 (`topHeight/baseDepth/section`) precede e diverge do modelo de domínio
  desta change (cotas topo/base `Point2D` + segmentos A–I), obtido da validação de contexto
  `VALIDACAO-CONTEXTO-TECNICA-V1` (2026-12-06). As specs delta desta capability
  (`openspec/specs/tower-catalog/`) são a fonte de verdade; a spec 25 é atualizada só como
  rastro. O assembler consome a estrutura nova, não a antiga.
- **V-214 (tabela de locação vazia) é alerta, não persistência silenciosa.** Quando o
  payload de `TOWER_HEIGHT` traz a tabela de locação com 0 linhas, o assembler sinaliza
  alerta e não registra o seed teórico sem revisão — ausência nunca vira zero.
- **Enum `ReviewEntityType` ganha `TOWER_STUB` e `TOWER_HEIGHT`** (migração aditiva), já
  previstos na spec 25 (`EntityType`).

## Risks / Trade-offs

- **ES-A0 sem camada de texto (OCR total), baixa confiança (RN-217/V-213).** → Mitigação: campos entram como
  `NEEDS_REVIEW`; nada persiste sem aprovação (ADR 0004).
- **Significado geométrico exato dos segmentos A–I do stub não 100% confirmado.** → Mitigação: armazenar os
  segmentos como declarados na prancha (A–I) sem reinterpretar; a semântica fina não altera o contrato de
  comportamento das specs.
- **Ambiguidade de família de torre (N5xxx vs N51xx, D1).** → Mitigação: escopo por obra e sem enum fixo de
  tipo de torre; a família canônica é decidida por obra.

## Migration Plan

Aditivo: novas entidades/tabelas no `tower-catalog`, sem alterar dados existentes (catálogo ainda vazio).
Sem breaking change. Rollback = remover as entidades novas (nenhum consumidor em produção ainda).

## Open Questions

- Semântica individual de cada segmento A–I do stub (qual ponto geométrico cada letra representa) — a
  confirmar com engenharia; não altera specs nem tasks (armazenamos como declarado).
- Se a compatibilidade stub×fundação é por diâmetro único ou por tabela de pares — deferível; a spec só exige
  "faixa de compatibilidade consultável".
