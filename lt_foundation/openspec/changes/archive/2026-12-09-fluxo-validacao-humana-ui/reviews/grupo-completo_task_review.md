# Review da change `fluxo-validacao-humana-ui` (todos os grupos, Fases 1–6)

**Revisor**: task-reviewer
**Data**: 2026-12-09
**Status**: Aprovado com observações → **ressalvas tratadas em 2026-12-09 (ver Addendum)**

## Addendum — resolução das ressalvas (2026-12-09)

Os dois problemas _major_ apontados foram corrigidos antes do QA:

- **Major #1 (bug observável na trilha)** — `prisma-review.repository.ts` passou a gravar
  `previousValue = humanValue ?? parsedValue` no `OVERRIDE`, de modo que o 1º override
  registra o valor da IA (`parsedValue`) e não `null`. Coberto por 2 novos testes de adapter
  em `prisma-review.repository.spec.ts` (1º override → `parsedValue`; override subsequente →
  `humanValue` anterior).
- **Major #2 (acoplamento Clean Arch)** — `ApproveReviewItemUseCase` deixou de injetar o
  adapter concreto `PrismaReviewRepository` e passou a depender de `ReviewItemRepositoryPort`
  (token `REVIEW_ITEM_REPOSITORY`), com `approve()` agora declarado na porta
  (`ApprovedReviewItem`). Todo o módulo de use cases está sobre a porta.
- **Minors tratados** — `as any` dos campos JSON trocado por `Prisma.InputJsonValue`; o
  `catch (e: any)` do controller agora repassa `HttpException` (não rebaixa 500→400) e usa
  `unknown`.

Verificação: `nx run @lt/api:{test,build,lint}` verdes (11 testes do módulo validation, lint
0 errors). Majors/minors sem pendência; liberado para QA.

## Resumo

A change fecha o loop de validação humana da spec 35 §9: entrega o painel de revisão no
frontend (detalhe de item com badges de confiança, edição com justificativa, inspeção,
aprovação condicionada por `canApprove`, rejeição com modal de motivo e trilha de
auditoria), e cobre duas lacunas de regra no backend — guarda de somente-leitura em item
decidido (RN-306/V-302) e auditoria das decisões approve/reject (RN-304), além de corrigir
a ação de inspeção de `APPROVE` para `INSPECT` (D5).

A implementação está aderente aos specs da change e às decisões do `design.md` (D1–D5). As
camadas da Clean Architecture foram respeitadas nos use cases novos (dependem de porta, não
do adapter), e o frontend segue standalone + Signals + control flow. Os 9 testes do módulo
`validation` passam localmente e o `npm run gate` está verde. Não há problema crítico. Há um
ponto major de correção (`previousValue` do override) e observações menores que valem ajustar
antes do archive, mas nenhuma delas bloqueia o QA.

## Arquivos Revisados

| Arquivo                                                 | Status       | Problemas |
| ------------------------------------------------------- | ------------ | --------- |
| application/ports/review-item.repository.port.ts        | ✅ Ok        | 0         |
| application/use-cases/assert-item-editable.ts           | ✅ Ok        | 0         |
| application/use-cases/inspect-review-field.use-case.ts  | ✅ Ok        | 0         |
| application/use-cases/override-review-field.use-case.ts | ✅ Ok        | 0         |
| application/use-cases/reject-review-item.use-case.ts    | ✅ Ok        | 0         |
| application/use-cases/approve-review-item.use-case.ts   | ⚠️ Problemas | 2         |
| infrastructure/prisma-review.repository.ts              | ⚠️ Problemas | 2         |
| presentation/validation.controller.ts                   | ⚠️ Problemas | 1         |
| validation.module.ts                                    | ✅ Ok        | 0         |
| core/services/review-queue.service.ts                   | ✅ Ok        | 0         |
| features/obra/review-item-detail.component.ts           | ⚠️ Problemas | 1         |
| features/obra/audit-trail.component.ts                  | ✅ Ok        | 0         |
| features/obra/obra-validacao.component.ts               | ✅ Ok        | 0         |
| \*.spec.ts (API + web)                                  | ✅ Ok        | 1 (gap)   |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

- **`prisma-review.repository.ts:81` — `previousValue` do override registra o `humanValue`
  antigo, não o valor efetivamente substituído.** A spec (Requirement "Correção de campo com
  trilha de auditoria") pede `AuditEntry` com `previousValue`/`newValue`. No primeiro override
  de um campo, `field.humanValue` é `null`, então a trilha grava `null → novoValor`, perdendo
  o valor da IA/parser que o revisor de fato corrigiu. O valor anterior relevante é o
  `finalValue` corrente (`humanValue ?? parsedValue`). Correção sugerida:

  ```ts
  const field = await this.prisma.reviewField.findUniqueOrThrow({
    where: { reviewItemId_key: { reviewItemId, key } },
  });
  const previousValue = field.humanValue ?? field.parsedValue;
  // ...
  await this.prisma.reviewAuditEntry.create({
    data: {
      reviewFieldId: field.id,
      userId,
      action: "OVERRIDE",
      previousValue: previousValue as Prisma.InputJsonValue,
      newValue: humanValue as Prisma.InputJsonValue,
      justification,
    },
  });
  ```

  Observação: o teste `audit-trail.component.spec.ts` monta a entry já com `previousValue: 1`,
  então não cobre esse caminho — a fonte do bug fica invisível aos testes atuais (ver gap em
  Testes).

- **`approve-review-item.use-case.ts:18,20` — dependência direta do adapter concreto
  `PrismaReviewRepository`, divergente do padrão de porta adotado nos use cases desta change
  (D3).** `OverrideReviewFieldUseCase`/`InspectReviewFieldUseCase`/`RejectReviewItemUseCase`
  dependem de `ReviewItemRepositoryPort`; o approve continua acoplado à infraestrutura,
  violando o fluxo de dependência `application → domain`. O `design.md` (D3) admite não
  reescrever o que está verde, mas como este arquivo **foi** modificado nesta change (para a
  auditoria RN-304), a inconsistência é introduzida/perpetuada aqui. Recomenda-se estender o
  `ReviewItemRepositoryPort` com `approve(id, userId)` e injetar via `REVIEW_ITEM_REPOSITORY`,
  alinhando os quatro use cases. Mitigável como débito registrado se não for feito agora.

### 🟢 Minor

- **`prisma-review.repository.ts:70,80,82` e `:72` — uso de `as any`** em `humanValue`,
  `previousValue`, `newValue`. O CLAUDE/AGENTS proíbe `any`. O lint passou (provavelmente
  regra de `no-explicit-any` desligada ou `// eslint-disable` implícito no cast), mas o tipo
  correto é `Prisma.InputJsonValue` (ou `Prisma.JsonNull` para ausência). Trocar os `as any`
  por `Prisma.InputJsonValue` remove o escape de tipo sem mudar comportamento.

- **`approve-review-item.use-case.ts:29-34` — a auditoria da aprovação é gravada antes de
  `emitAsync` (persistência no domínio via listener).** Se o listener do `tower-catalog`
  falhar, o item já está `APPROVED` e auditado, mas o `StubSpec`/`TowerHeightSpec` não foi
  persistido — estado inconsistente. Não é regressão (o fluxo já emitia o evento assim), e a
  auditoria append-only é intencional, mas vale um comentário "por quê" explicitando que a
  auditoria registra a decisão independentemente do resultado da persistência downstream, ou
  mover o `create` para depois do `emitAsync` se a intenção for auditar só o sucesso.

- **`validation.controller.ts:102-107` — `catch (e: any)` no approve com
  `throw new BadRequestException(e.message)`.** Mascara qualquer erro (inclusive 500/infra)
  como 400 e usa `any`. Como a regra V-301 hoje é lançada como `Error` genérico pelo
  repositório, o catch é necessário, mas idealmente a guarda V-301 viraria uma exceção de
  domínio tipada (ex.: `BlockingValidationError`) filtrada por `instanceof`, deixando erros
  inesperados propagarem como 500. Alinha com a promoção a use case sugerida no major acima.

- **`validation.controller.ts` — override/inspect/reject não têm o mesmo `try/catch` do
  approve**, mas aqui está correto: os use cases já lançam `BadRequestException`/`NotFoundException`
  do Nest, que o framework traduz. Apenas registro para consistência: o approve é o único que
  precisa de tradução porque o erro V-301 nasce no repositório como `Error` cru.

- **`review-item-detail.component.ts:239-241` — `finalValue` usa `humanValue ?? parsedValue`.**
  Correto para `null`/`undefined` (o `??` preserva `0`/`""`/`false` como override válido,
  aderente à regra "ausência ≠ zero"). Só registro de que o teste cobre `humanValue: 9`;
  valeria um caso com `humanValue: 0` para blindar a regra contra uma futura troca para `||`.

## ✅ Destaques Positivos

- **Guarda de somente-leitura bem posicionada** (`assert-item-editable.ts`): função pura
  reutilizada pelos dois use cases de edição, com distinção correta entre `NotFound` (item
  inexistente) e `BadRequest` V-302 (item decidido). Cobre RN-306/V-302 e os dois cenários da
  spec (APPROVED e REJECTED).
- **Decisão D1 (SystemAuditLog) implementada fielmente**: `entityType="ReviewItem"`,
  `entityId`, `action` APPROVE/REJECT, `metadata.reason` na rejeição — exatamente como o
  design previu, sem migração de schema. `RejectReviewItemUseCase` valida V-303 (`reason.trim()`)
  antes de qualquer efeito e o teste confirma que nada é auditado nem persistido sem motivo.
- **D5 corrigido e testado**: `inspectField` grava `action: "INSPECT"`, com teste de unidade
  no adapter (`prisma-review.repository.spec.ts`) fixando o contrato.
- **Frontend idiomático Angular v20**: standalone, `signal`/`computed`/`input`/`output`,
  control flow `@if/@for`, `input.required` + `effect` para carregar por id. `canApprove` como
  `computed` espelhando RN-301 no cliente, com o backend mantido como autoridade (erro V-301/
  V-302/V-303 exibido via `messageOf`). `data-testid` consistente facilita o E2E do QA.
- **`AuditTrailComponent`** agrega as entries de todos os campos e ordena cronologicamente
  (`localeCompare` sobre timestamp ISO — estável para o formato usado), cobrindo o Requirement
  "Painel de trilha de auditoria".
- **Cobertura de testes alinhada aos cenários dos specs**: badges de confiança nos três
  limiares, `canApprove` on/off, exigência de motivo na rejeição, exibição do erro do backend,
  filtros da fila por tipo e por `needsReview`. Todos verdes.

## Conformidade com Padrões

| Padrão                                             | Status |
| -------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)               | ⚠️     |
| Idioma (código EN / texto pt-BR)                   | ✅     |
| Regras de domínio (Decimal, ausência≠zero, RN-207) | ✅     |
| Clean Code                                         | ⚠️     |
| Testes (TDD, cobertura, runners)                   | ⚠️     |

Notas:

- **Arquitetura ⚠️**: use cases novos corretos (porta); `ApproveReviewItemUseCase` ainda
  acopla o adapter concreto (major #2). Leitura pura (`findQueueByWork`/`findById`/`count`)
  segue direto do controller ao repositório — admitido pelo design para não inflar escopo.
- **Idioma ✅**: identificadores em inglês; mensagens de erro, comentários e `describe/it` em
  pt-BR. Rótulos de UI em pt-BR.
- **Regras de domínio ✅**: RN-207 preservado (persistência só na aprovação via evento);
  ausência ≠ zero respeitado no `finalValue` (`??`); não há `float` para grandeza — os valores
  trafegam como `unknown`/`Json` até o catálogo. Auditoria append-only via `SystemAuditLog`/
  `ReviewAuditEntry`.
- **Clean Code ⚠️**: funções curtas, verbos, early returns; mas há `as any` (minor) e
  `catch (e: any)` (minor) que ferem a proibição de `any`.
- **Testes ⚠️**: TDD seguido e runners corretos (Jest na API, Karma/Jasmine na web). Gap: o
  caminho de `previousValue` no primeiro override (major #1) não tem teste no adapter — por
  isso o bug não apareceu. Recomenda-se um `prisma-review.repository.spec` para `overrideField`
  cobrindo `humanValue` nulo → `previousValue = parsedValue`.

## Recomendações

Prioridade (antes do archive, idealmente antes do QA):

1. **Corrigir `previousValue` do override** (major #1) + adicionar teste de adapter cobrindo o
   primeiro override com `humanValue` nulo.
2. **Alinhar `ApproveReviewItemUseCase` ao `ReviewItemRepositoryPort`** (major #2) — ou
   registrar explicitamente como débito no `design.md`/follow-up se ficar para depois.
3. Trocar `as any` por `Prisma.InputJsonValue` no adapter (minor).
4. Tipar o erro V-301 como exceção de domínio e filtrar por `instanceof` no controller,
   removendo o `catch (e: any)` que mascara 500 como 400 (minor).
5. Documentar (comentário) a ordem auditoria↔persistência no approve ou mover o `create` para
   após `emitAsync` (minor).
6. Adicionar caso de teste `finalValue` com `humanValue: 0` (minor, blindagem).

## Veredito

**Aprovado com observações.** A change cumpre o escopo e os specs (RN-306/V-302, RN-304,
V-303, indicadores de confiança, `canApprove`, trilha de auditoria), com arquitetura e padrões
Angular corretos e testes verdes. Nenhum problema crítico impede o avanço. Recomenda-se tratar
o major #1 (`previousValue` do override — bug de auditoria observável pelo usuário no painel) e
decidir sobre o major #2 (porta no approve) antes do `/openspec-archive-change`. Liberado para
`/executar-qa --change fluxo-validacao-humana-ui`.
