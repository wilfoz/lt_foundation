# Design

## Context

Ver `proposal.md` — Why. O backend de validação (bounded context `validation`) já existe
e funciona: `ValidationController` expõe fila, detalhe, override, inspect, approve e reject;
`PrismaReviewRepository` concentra a lógica; `ApproveReviewItemUseCase` emite
`ReviewItemApprovedEvent`, consumido por `ReviewItemApprovedListener` no `tower-catalog`
que registra `StubSpec`/`TowerHeightSpec`. O frontend `ObraValidacaoComponent` só lista a
fila e instrui o uso manual da API.

Restrições relevantes:

- **Prisma**: `ReviewAuditEntry.reviewFieldId` é **obrigatório** (FK para `ReviewField`),
  logo a tabela só modela auditoria **por campo**. Decisões de item (approve/reject) não
  têm campo associado. Existe `SystemAuditLog` genérico
  (`userId`/`action`/`entityType`/`entityId`/`metadata`/`timestamp`), já usado como padrão
  de auditoria append-only do projeto (RN-304).
- **Layering** (CLAUDE.md / skill `nestjs-clean-architecture`): lógica de negócio pertence
  a use cases em `application/`, com o adapter Prisma atrás de um port. Hoje
  `PrismaReviewRepository` é injetado direto no controller e contém regras (V-301) —
  dívida que esta change encosta ao tocar override/inspect/approve/reject.
- **Frontend**: Angular v20+, standalone, Signals, control flow `@if/@for`, Tailwind.
  Padrão de serviços em `apps/web/src/app/core/services`.

## Goals / Non-Goals

**Goals:**

- Entregar o painel de revisão completo (detalhe + edição + decisão + auditoria) ligado
  aos endpoints existentes, cobrindo spec 35 §9.
- Garantir RN-306/V-302 (item aprovado/rejeitado é somente-leitura) e RN-304 para decisões
  (approve/reject auditados), sem regressão nos fluxos já verdes.
- Alinhar a ação de auditoria de `inspect` ao enum da spec 35 (hoje gravada como `APPROVE`).

**Non-Goals:**

- Preview do PDF/Excel original no painel (viewer `unknown` na spec 35 §12) — placeholder
  com `@defer` deixado para change futura.
- RN-307 (origem teórica vs campo), RN-308 (separação de funções), V-304/V-305/V-306
  (alertas não-bloqueantes e SLA) — fora de escopo confirmado.
- Refatoração ampla do bounded context `validation` para domínio rico — só promover a use
  cases o que esta change toca; não reescrever o que já está verde.

## Decisions

### D1 — Auditar decisões de item via `SystemAuditLog`, não estender `ReviewAuditEntry`

Approve/reject são decisões **de item**, não de campo; `ReviewAuditEntry.reviewFieldId` é
obrigatório. Em vez de migrar a tabela (tornar FK anulável + relação opcional a
`ReviewItem`), usamos o `SystemAuditLog` já existente — projetado para auditoria genérica
por entidade. Grava-se `entityType = "ReviewItem"`, `entityId = reviewItem.id`,
`action = "APPROVE" | "REJECT"`, `metadata` com motivo/decisão.

- **Alternativa considerada**: tornar `ReviewAuditEntry.reviewFieldId` anulável e adicionar
  `reviewItemId`. Rejeitada nesta change: exige migração de schema e mistura dois níveis de
  auditoria numa tabela hoje coesa (por campo). Fica registrada como evolução possível se
  a UI precisar exibir decisões junto com edições na mesma trilha.
- **Consequência**: a trilha exibida no `AuditTrailComponent` (edições de campo) vem de
  `ReviewAuditEntry`; a auditoria de decisão fica no log de sistema. Aceitável — a spec 35
  §9 pede histórico de edições de campo no painel; a decisão final já é visível pelo
  status/`reviewedBy`.

### D2 — Guarda de somente-leitura (RN-306/V-302) na camada de aplicação

A verificação de status `APPROVED`/`REJECTED` antes de override/inspect vai no use case
(ou no método do repositório, enquanto a lógica não for promovida), lançando erro
bloqueante traduzido pelo controller como `BadRequestException` "V-302". Centralizar na
aplicação garante que qualquer caminho (REST atual ou futuro) respeite a regra.

- **Alternativa**: validar só no controller. Rejeitada — a regra é de negócio (spec 35
  RN-306), não de transporte.

### D3 — Promover a use cases o que a change toca

Criar `OverrideReviewFieldUseCase`, `InspectReviewFieldUseCase` e `RejectReviewItemUseCase`
em `validation/application/use-cases/`, consumindo um port de repositório, espelhando o
`ApproveReviewItemUseCase` existente. A guarda D2 e a auditoria D1 moram neles. O controller
passa a injetar use cases em vez de chamar o repositório direto para essas ações. Leitura
pura (fila, detalhe, count) pode seguir via repositório para não inflar o escopo.

- **Alternativa**: manter tudo no `PrismaReviewRepository`. Rejeitada — adiciona regra nova
  (V-302, auditoria de decisão) a uma classe de infraestrutura, contrariando o layering.

### D4 — Frontend: componentes standalone + Signals

- `ReviewItemDetailComponent` (abre por rota/estado a partir da fila), `AuditTrailComponent`,
  e um `ReviewQueueService` (`core/services`) encapsulando as chamadas HTTP.
- `canApprove` como `computed()` sobre os campos (`todos needsReview inspecionados`),
  espelhando RN-301 no cliente — o backend continua sendo a autoridade (V-301).
- Rejeição abre modal com motivo obrigatório (validação client-side + V-303 no backend).
- Estado por Signals; recarregar a fila após decisão. `@defer` reservado para o viewer
  (placeholder) para não bloquear o painel.

### D5 — Corrigir a ação de auditoria de `inspect`

`inspectField` grava `action: "APPROVE"`; o enum da spec 35 prevê
`OVERRIDE | REVERT | APPROVE | REJECT`. Como inspeção-sem-edição não é override nem decisão,
usar uma ação dedicada (ex.: `"INSPECT"`) e refletir isso no `AuditTrailComponent`. Pequena
divergência spec↔código corrigida aqui; não há dado histórico a migrar (feature nova).

## Risks / Trade-offs

- **Auditoria em duas tabelas (D1)** → trilha de edições (`ReviewAuditEntry`) e de decisões
  (`SystemAuditLog`) ficam separadas. Mitigação: o painel foca em edições de campo (spec 35);
  documentar onde cada auditoria vive; evolução para unificação registrada em D1.
- **Promoção parcial a use cases (D3)** deixa o bounded context meio-domínio, meio-repo →
  risco de inconsistência de padrão. Mitigação: manter os novos use cases simétricos ao
  `ApproveReviewItemUseCase` já existente; não tocar o que está verde.
- **`canApprove` duplicado no cliente (D4)** pode divergir da regra do servidor. Mitigação:
  servidor é autoridade (V-301); o cliente apenas melhora UX, e o erro do backend é exibido
  se a aprovação for recusada.
- **Mudança de comportamento de `override`/`inspect`** (passam a recusar item aprovado) →
  qualquer cliente que dependa do comportamento antigo quebra. Mitigação: comportamento
  antigo era um gap (violava RN-306); cobrir com testes de use case e E2E.

## Open Questions

- Rótulo exato da ação de inspeção no enum de auditoria (`INSPECT` vs manter `APPROVE`): a
  spec 35 §4 lista `OVERRIDE | REVERT | APPROVE | REJECT`. Adotado `INSPECT` como extensão
  pragmática; confirmar na revisão se a spec deve ser ampliada ou se inspeção não gera
  `AuditEntry`. Não altera a abordagem nem o quebra-cabeça de tasks.
