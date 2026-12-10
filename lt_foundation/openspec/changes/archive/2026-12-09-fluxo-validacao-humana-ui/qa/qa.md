# QA — fluxo-validacao-humana-ui

## Rodada QA — 2026-12-09 — fluxo-validacao-humana-ui

**Executor**: executar-qa
**Alvo**: change `fluxo-validacao-humana-ui` (capability `human-validation/review-workflow`)
**Resultado**: APROVADO (com ressalva: verificação full-stack via navegador BLOQUEADA — ver Observações)
**Ambiente**: testes automatizados (Jest + Karma headless). Stack live (API :3000 · Web :4200 ·
Postgres :5432 · MinIO :9000) **não subiu** — Docker Desktop fora de execução.

### Checklist de cenários

Os 15 cenários dos 8 requisitos da spec delta foram verificados por testes automatizados
(unit/integração/componente). As 3 lacunas sem teste dedicado foram fechadas nesta rodada.

| Cenário (spec)                                                     | Tipo      | Resultado | Evidência / teste                                                                                                              |
| ------------------------------------------------------------------ | --------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Listagem da fila › Fila lista itens pendentes                      | comp/int  | ✅ PASSOU | obra-validacao.component.spec `lista os itens da fila` + controller `queue`                                                    |
| Listagem da fila › Fila vazia                                      | comp      | ✅ PASSOU | obra-validacao.component.spec `mostra estado vazio` _(novo)_                                                                   |
| Listagem da fila › Contador de pendentes                           | comp      | ✅ PASSOU | obra-validacao.component.spec `exibe o contador de pendentes` _(novo)_                                                         |
| Filtros › Filtro por tipo de entidade                              | comp      | ✅ PASSOU | obra-validacao.component.spec `filtra por tipo de entidade`                                                                    |
| Filtros › Filtro por campos a revisar (needsReview > 0)            | comp      | ✅ PASSOU | obra-validacao.component.spec `filtra por campos a revisar`                                                                    |
| Detalhe/confiança › Campo de baixa confiança destacado             | comp      | ✅ PASSOU | review-item-detail.component.spec `renderiza badges … destaca`                                                                 |
| Detalhe/confiança › Valor corrigido distinguível da IA             | comp      | ✅ PASSOU | review-item-detail.component.spec (badge overridden)                                                                           |
| Detalhe/confiança › Valor final segue o override                   | comp      | ✅ PASSOU | review-item-detail.component.spec (`humanValue ?? parsedValue`)                                                                |
| Correção/trilha › Override registra auditoria                      | unit/int  | ✅ PASSOU | override-review-field.use-case.spec + prisma-review.repository.spec `override` _(novo)_ + review-queue.service.spec `override` |
| Correção/trilha › Marcar inspecionado sem alterar valor            | unit/int  | ✅ PASSOU | prisma-review.repository.spec `INSPECT` + inspect use-case + service `inspect`                                                 |
| Aprovação › Botão aprovar habilitado só com RN-301                 | comp      | ✅ PASSOU | review-item-detail.component.spec `canApprove` (habilita/desabilita)                                                           |
| Aprovação › Aprovar com campos não inspecionados é bloqueado V-301 | unit      | ✅ PASSOU | prisma-review.repository.spec `recusa aprovar … V-301` _(novo)_                                                                |
| Aprovação › Aprovação persiste entidade de domínio                 | int       | ✅ PASSOU | tower-catalog review-item-approved.listener.spec (StubSpec/TowerHeightSpec)                                                    |
| Aprovação › Decisão de aprovação é auditada                        | unit      | ✅ PASSOU | review-decision-audit.spec `aprovar registra APPROVE`                                                                          |
| Rejeição › Rejeição sem motivo é bloqueada V-303                   | unit/comp | ✅ PASSOU | review-decision-audit.spec `V-303` + review-item-detail.spec `exige motivo`                                                    |
| Rejeição › Rejeição registra motivo e auditoria                    | unit/int  | ✅ PASSOU | review-decision-audit.spec `REJECT com motivo` + service `reject`                                                              |
| Somente-leitura › Editar campo de item APPROVED bloqueado V-302    | unit/comp | ✅ PASSOU | override-review-field.use-case.spec `APPROVED V-302` + detail `exibe erro V-302`                                               |
| Somente-leitura › Editar campo de item REJECTED bloqueado V-302    | unit      | ✅ PASSOU | override-review-field.use-case.spec `REJECTED V-302`                                                                           |
| Trilha de auditoria › Histórico cronológico do item                | comp      | ✅ PASSOU | audit-trail.component.spec `ordem cronológica` + `estado vazio`                                                                |

> Nota: a verificação acima é no nível de teste automatizado (lógica de UI exercitada via DOM do
> componente Angular + regras de negócio via Jest). A execução full-stack pela ferramenta de
> navegador (open → corrigir → aprovar/rejeitar contra API+DB reais) ficou **🚫 BLOQUEADA** —
> ver Observações.

### Testes automatizados

| Comando                   | Resultado                | Evidência              |
| ------------------------- | ------------------------ | ---------------------- |
| `npx nx run @lt/api:test` | ✅ 144 passed / 144      | qa-2026-12-09-gate.txt |
| `npx nx run @lt/web:test` | ✅ 20 SUCCESS            | qa-2026-12-09-gate.txt |
| `npx nx run @lt/web:e2e`  | 🚫 BLOQUEADO (sem infra) | qa-2026-12-09-gate.txt |

### Acessibilidade e responsividade

- 🚫 BLOQUEADO — não foi possível abrir a aplicação no navegador (stack live indisponível).
  Os componentes usam `data-testid`, `<label>` associados (`for`/conteúdo), controles nativos
  (`<select>`, `<input type=checkbox>`, `<button type=button>`) e mensagens de erro em pt-BR, mas
  a verificação de teclado/contraste/WCAG AA em tela real não pôde ser executada nesta rodada.
- Breakpoints capturados: nenhum (stack live indisponível).

### Bugs encontrados e correções

| #   | Descrição                                                                                | Causa raiz                                                                         | Correção                                                                    | Teste de regressão                                       | Status    |
| --- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------- | --------- |
| 1   | Trilha do 1º override gravava `previousValue=null` em vez do valor da IA (`parsedValue`) | `overrideField` usava `field.humanValue` (null no 1º override) como valor anterior | `prisma-review.repository.ts` → `previousValue = humanValue ?? parsedValue` | `prisma-review.repository.spec.ts` (2 casos de override) | corrigido |

> Observação: o item #1 foi apontado como _major_ no review (task-reviewer) e corrigido antes/durante
> o QA; ver `reviews/grupo-completo_task_review.md` (Addendum). Demais ressalvas do review
> (acoplamento do approve à porta, `as any` → `Prisma.InputJsonValue`, `catch` do controller)
> também foram tratadas e cobertas por teste/gate, sem bug funcional remanescente.

### Gate da Definition of Done

- [x] `npm run db:generate` — OK (Prisma Client v6.19.3)
- [x] `npx nx format:check` — OK (após `nx format:write`)
- [x] `npx nx run-many -t lint test build` — OK (4 projetos; lint 0 errors, 144 API + 20 web testes, build OK)

### Observações / pendências

- **Verificação full-stack via navegador BLOQUEADA**: o **Docker Desktop não está em execução**,
  então postgres + minio (e por consequência API/Web com dados reais) não puderam subir. O fluxo
  E2E pelo navegador (abrir → corrigir → aprovar/rejeitar), a acessibilidade em tela real e a
  responsividade não foram exercitados. Recomenda-se, quando o Docker estiver disponível, rodar o
  E2E manual pela skill `claude-in-chrome` (ou Playwright, se a infra for criada).
- **Não existe infraestrutura de E2E Playwright no repositório** (sem `playwright.config.*` nem
  `*.e2e.ts`); o alvo `@lt/web:e2e` falha com "No tests found". Criar a infra de E2E é uma pendência
  de projeto fora do escopo desta change — vale uma change dedicada.
- **Veredito**: todos os 15 cenários de aceitação têm cobertura automatizada verde (gaps fechados
  nesta rodada) e o gate está verde — por isso **APROVADO** no nível testável localmente, com a
  ressalva explícita de que a confirmação end-to-end em navegador ficou bloqueada por ambiente.
