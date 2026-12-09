# Proposal

## Why

A change `parser-ingestao-es-a0-a1` abriu o loop da ingestão: documentos ES-A0/ES-A1
viram `ReviewItem` + `ReviewField` enfileirados (status `PENDING`) e o backend de
validação já lista, edita campo a campo, aprova/rejeita e persiste no `tower-catalog`
(`StubSpec`/`TowerHeightSpec`). Falta **fechar o loop pela interface**: hoje a tela
`/obras/:id/validacao` só mostra a lista e orienta o usuário a chamar a API na mão
("Interface detalhada disponível em breve"). Sem painel de revisão, nenhum revisor
consegue inspecionar, corrigir e decidir um item sem ferramentas externas — exatamente
a etapa que a spec 35 define como obrigatória antes de qualquer persistência (RN-207).

Além da UI, dois requisitos de negócio da spec 35 ainda não são garantidos pelo backend:
um item `APPROVED` não é tratado como somente-leitura (RN-306/V-302) e as decisões de
aprovação/rejeição não geram trilha de auditoria (RN-304), apenas atualizam
`reviewedBy`/`reviewedAt`.

## What Changes

- **Painel de revisão (frontend)** em `/obras/:id/validacao`: substituir o componente de
  lista "read-only" por um fluxo completo de revisão, cobrindo a spec 35 §9:
  - `ReviewItemDetailComponent`: abre um item, exibe campos com `ConfidenceBadge`
    (verde ≥0.9 / amarelo 0.6–0.89 / vermelho <0.6), destaca campos `needsReview`,
    permite editar (`override` + justificativa) e marcar como inspecionado.
  - Botão "Aprovar" habilitado só quando RN-301 satisfeito (computed signal `canApprove`);
    botão "Rejeitar" com modal de motivo obrigatório (V-303).
  - `AuditTrailComponent`: histórico cronológico do item (usuário, ação, campo,
    valor anterior → novo, justificativa).
  - Filtros da fila por tipo de entidade e por `needsReview > 0`; contador de pendentes.
- **Fechar lacunas de regra no backend de validação**:
  - **RN-306 / V-302**: bloquear `override` e `inspect` em itens `APPROVED` (e `REJECTED`),
    retornando erro bloqueante — hoje não há verificação de status.
  - **RN-304 (decisões)**: registrar trilha de auditoria também para `approve` e `reject`
    (quem, quando, decisão, motivo), não só para edições de campo.
  - Corrigir a ação de auditoria de `inspectField` (hoje gravada como `"APPROVE"`) para
    refletir a inspeção, alinhando ao enum de `AuditEntry.action` da spec 35.
- **Fora de escopo** (declarado): preview do PDF/Excel original no painel (spec 35 §9
  `@defer` do PDF viewer — fica como pendência, a integração do viewer é `unknown` na
  spec 35 §12); RN-307 (indicação de origem teórica vs campo) e RN-308 (separação de
  funções upload ≠ revisão, marcada `unknown` na spec); V-304/V-305/V-306
  (ranges numéricos, alerta de override sem justificativa em alta confiança, SLA de 7
  dias) — alertas não-bloqueantes que ficam para change posterior.

## Capabilities

### New Capabilities

- `human-validation/review-workflow`: o fluxo de revisão humana de `ReviewItem` —
  listar a fila por obra, abrir e inspecionar um item campo a campo, editar valores com
  trilha de auditoria, aprovar (com guarda RN-301 e persistência no domínio) e rejeitar
  com motivo, garantindo que item aprovado é somente-leitura e que toda decisão e edição
  é auditada. Cobre spec 35 (RN-301..RN-306, RN-309..RN-310, V-301..V-303, CA-350,
  CA-352..CA-358) e os requisitos de UI/UX da spec 35 §9.

### Modified Capabilities

<!-- Nenhuma capability existente muda de requisitos. O enfileiramento
     (project-ingestion/review-queue-enqueue) e a persistência no catálogo
     (tower-catalog/stub-spec, tower-height-spec) permanecem como estão. -->

## Impact

- **Frontend (`@lt/web`)**: `apps/web/src/app/features/obra/obra-validacao.component.ts`
  reescrito/ampliado; novos componentes standalone `ReviewItemDetailComponent` e
  `AuditTrailComponent`; possível serviço `ReviewQueueService` em `core/services`;
  rota/estado para abrir um item da fila.
- **Backend (`@lt/api`)**, bounded context `validation`:
  - `application/use-cases/` — `OverrideReviewFieldUseCase`, `InspectReviewFieldUseCase`,
    `RejectReviewItemUseCase` (promover a lógica hoje embutida em
    `PrismaReviewRepository`) e ajuste de `ApproveReviewItemUseCase` para a trilha de decisão.
  - `infrastructure/prisma-review.repository.ts` — guarda de status `APPROVED`/`REJECTED`
    (RN-306/V-302); auditoria de decisão em `approve`/`reject`; correção da ação de `inspect`.
  - `presentation/validation.controller.ts` — tratamento do novo erro V-302.
- **Prisma**: auditar decisões de item usa o `SystemAuditLog` genérico já existente
  (`entityType`/`entityId`/`action`/`metadata`) — avaliar no design se evita migração do
  `ReviewAuditEntry` (cujo `reviewFieldId` é obrigatório). Decisão registrada no design.md.
- **Contratos de API**: nenhum endpoint novo obrigatório; comportamento dos endpoints
  `override`/`inspect` muda (passam a rejeitar item aprovado). Sem breaking change de rota.
- **Testes**: specs de use case (Jest) para as guardas e auditoria; teste de componente
  (Karma/Jasmine) do painel de revisão; cenários E2E (Playwright) do fluxo
  abrir → corrigir → aprovar/rejeitar, conforme a fase de QA.
