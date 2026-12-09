# Tasks

## 1. Backend — guarda de somente-leitura (RN-306 / V-302)

- [x] 1.1 Escrever testes (Jest, ports/Prisma mockado) do `OverrideReviewFieldUseCase` e do
      `InspectReviewFieldUseCase`: override/inspect em item `PENDING`/`IN_REVIEW` grava
      normalmente; em item `APPROVED` ou `REJECTED` lança erro bloqueante V-302 e não altera o
      campo. Testes falham sem a implementação.
- [x] 1.2 Criar `ReviewItemRepositoryPort` em `validation/application/ports/` (métodos que os
      use cases precisam) e implementar `OverrideReviewFieldUseCase` + `InspectReviewFieldUseCase`
      aplicando a guarda de status; o adapter Prisma passa a buscar o status do item antes de
      editar. Verificar com 1.1 verde.
- [x] 1.3 Ligar o controller aos novos use cases nos endpoints `.../fields/:key/override` e
      `.../fields/:key/inspect`, traduzindo o erro de negócio para `BadRequestException` "V-302";
      verificar que `nx run @lt/api:build` compila e os providers resolvem (DI do módulo).

## 2. Backend — auditoria de decisão (RN-304) e ação de inspeção (D1/D5)

- [x] 2.1 Escrever testes (Jest) de que aprovar e rejeitar um `ReviewItem` registram auditoria
      de decisão no `SystemAuditLog` (`entityType="ReviewItem"`, `entityId`, `action` APPROVE/REJECT,
      `metadata` com motivo na rejeição e `userId`); e de que a inspeção sem edição grava
      `AuditEntry` com ação de inspeção (não `APPROVE`). Testes falham sem a implementação.
- [x] 2.2 Implementar `RejectReviewItemUseCase` (motivo obrigatório V-303 + auditoria de decisão),
      estender `ApproveReviewItemUseCase` para auditar a decisão de aprovação via porta de audit
      log, e corrigir a ação gravada por `inspect` para a ação de inspeção dedicada (D5);
      verificar com 2.1 verde.
- [x] 2.3 Ligar o endpoint `.../reject` ao `RejectReviewItemUseCase` no controller, preservando a
      recusa V-303 para motivo vazio; verificar com `nx run @lt/api:lint` e `nx run @lt/api:test`
      verdes para o módulo `validation`.

## 3. Frontend — serviço e detalhe do item

- [x] 3.1 Escrever testes (Karma/Jasmine) do `ReviewQueueService`: expõe fila por obra, detalhe
      de item, override, inspect, approve e reject chamando os endpoints corretos. Testes falham
      sem a implementação.
- [x] 3.2 Criar `ReviewQueueService` em `apps/web/src/app/core/services` com os métodos acima e
      tipos de `ReviewItem`/`ReviewField`/`AuditEntry`; verificar com 3.1 verde.
- [x] 3.3 Escrever teste de componente do `ReviewItemDetailComponent`: renderiza campos com
      indicador de confiança (verde ≥0.9 / amarelo 0.6–0.89 / vermelho <0.6), destaca `needsReview`
      e distingue valor da IA de `humanValue` (overridden). Teste falha sem a implementação.
- [x] 3.4 Implementar `ReviewItemDetailComponent` standalone (Signals) exibindo os campos, badges
      de confiança e o valor final (`humanValue ?? parsedValue`), aberto a partir da fila;
      verificar com 3.3 verde.

## 4. Frontend — edição, decisão e fila ampliada

- [x] 4.1 Escrever testes de componente: `canApprove` (computed) só é verdadeiro quando todos os
      campos `needsReview` estão inspecionados; override/inspect chamam o serviço; rejeição exige
      motivo (modal) antes de enviar. Testes falham sem a implementação.
- [x] 4.2 Implementar no detalhe a edição de campo (override + justificativa), marcação de
      inspecionado, botão "Aprovar" habilitado por `canApprove`, e modal de rejeição com motivo
      obrigatório; exibir o erro do backend (V-301/V-302/V-303) quando a ação for recusada.
      Verificar com 4.1 verde.
- [x] 4.3 Escrever teste de que a fila (`ObraValidacaoComponent`) filtra por tipo de entidade e
      por `needsReview > 0` e abre o detalhe de um item. Teste falha sem a implementação.
- [x] 4.4 Ampliar `ObraValidacaoComponent` com os filtros e a navegação para o detalhe,
      removendo a mensagem "Interface detalhada disponível em breve"; verificar com 4.3 verde e
      `nx run @lt/web:lint` verde.

## 5. Frontend — trilha de auditoria

- [x] 5.1 Escrever teste de componente do `AuditTrailComponent`: lista ações do item em ordem
      cronológica com usuário, ação, campo, valor anterior → novo e justificativa. Teste falha
      sem a implementação.
- [x] 5.2 Implementar `AuditTrailComponent` standalone consumindo as `auditEntries` do detalhe e
      integrá-lo ao `ReviewItemDetailComponent`; verificar com 5.1 verde.

## 6. Verificação de integração e rastro

- [x] 6.1 Rodar `npm run gate` (format + lint + test + build dos 4 projetos) verde, confirmando
      que os fluxos já existentes (enqueue → approve → persistência em `tower-catalog`) não
      regrediram.
- [x] 6.2 Atualizar o rastro na spec de negócio `Docs/.specs/35_VALIDATION_HUMANA.md` indicando
      que o fluxo de revisão (painel + RN-306/V-302 + auditoria de decisão RN-304) passou a estar
      implementado, referenciando a capability `openspec/specs/human-validation/review-workflow`.

## Workflow follow-up

- Executar `@task-reviewer` ao fim de cada grupo e registrar o veredito em `reviews/`.
- Rodar `/executar-qa --change fluxo-validacao-humana-ui` (inclui E2E Playwright do fluxo
  abrir → corrigir → aprovar/rejeitar) antes de propor o archive.
- Sincronizar os specs delta e arquivar via `/openspec-archive-change` com o QA aprovado.
