# QA — e2e-playwright-infra

## Rodada QA — 2026-12-10 — e2e-playwright-infra

**Executor**: executar-qa
**Alvo**: change `e2e-playwright-infra` (capability `quality/e2e-harness`)
**Resultado**: APROVADO
**Ambiente**: Web :4200 (webServer) · API :3000 (`nx run @lt/api:start`) · Postgres+MinIO via Docker. Gate offline sem stack.

### Checklist de cenários

| Cenário (spec quality/e2e-harness)                          | Tipo | Resultado | Evidência                                                          |
| ----------------------------------------------------------- | ---- | --------- | ------------------------------------------------------------------ |
| Suíte executável › Alvo e2e executa as specs                | e2e  | ✅ PASSOU | 4 passed; sem "No tests found" (qa-2026-12-10-e2e-gate.txt)        |
| Suíte executável › Falha de cenário reprova a execução      | e2e  | ✅ PASSOU | rodadas de desenvolvimento retornaram exit≠0 ao falhar             |
| Stack real › Acesso autenticado a rota protegida            | e2e  | ✅ PASSOU | login pela UI → `/obras/:id/validacao` (smoke + fluxo)             |
| Stack real › Pré-requisito da stack ausente                 | e2e  | ✅ PASSOU | com API fora: "E2E: API indisponível … npm run docker:up …"        |
| Dados determinísticos › Obra com itens pendentes disponível | e2e  | ✅ PASSOU | globalSetup recria fixtures; 2 rodadas verdes repetíveis           |
| Artefatos em falha › Trace e screenshot em falha            | e2e  | ✅ PASSOU | `test-results/.../{trace,test-failed-1.png,video.webm}` nas falhas |
| E2E desacoplado do gate › Gate offline permanece verde      | gate | ✅ PASSOU | `npm run gate` EXIT=0 sem Docker/API                               |
| Fluxo validação › Abrir, corrigir e aprovar                 | e2e  | ✅ PASSOU | validacao-fluxo.e2e.ts (aprovar)                                   |
| Fluxo validação › Rejeitar com motivo (V-303)               | e2e  | ✅ PASSOU | validacao-fluxo.e2e.ts (rejeitar)                                  |
| Fluxo validação › Aprovação bloqueada sem inspeção (V-301)  | e2e  | ✅ PASSOU | validacao-fluxo.e2e.ts (bloqueado)                                 |

### Testes automatizados

| Comando               | Resultado           | Evidência                  |
| --------------------- | ------------------- | -------------------------- |
| `nx run @lt/web:e2e`  | ✅ 4 passed         | qa-2026-12-10-e2e-gate.txt |
| `nx run @lt/api:test` | ✅ 147 passed / 147 | qa-2026-12-10-e2e-gate.txt |
| `nx run @lt/web:test` | ✅ 20 SUCCESS       | qa-2026-12-10-e2e-gate.txt |

### Acessibilidade e responsividade

- Não é foco desta change (infra de E2E). O smoke e o fluxo exercitam a app real; `data-testid`,
  `<label>` e mensagens pt-BR já cobertos no QA da change `fluxo-validacao-humana-ui`.

### Bugs encontrados e correções

| #   | Descrição                                                           | Causa raiz                                                                                  | Correção                                 | Teste de regressão                                                         | Status    |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------- | --------- |
| 1   | Endpoint `override` retornava 400 "property value should not exist" | `OverrideFieldDto.value` sem decorator sob `ValidationPipe({ forbidNonWhitelisted: true })` | `@Allow()` em `validation.controller.ts` | `validation.dto.spec.ts` (falha sem o `@Allow()`) + fluxo E2E de aprovação | corrigido |

> O bug é real e afetava produção (o override nunca funcionou pela API). Descoberto pelo primeiro
> E2E — exatamente o valor que a infra entrega. Correção aprovada pelo usuário; cobertura dupla
> (regressão de backend no gate + E2E).

### Gate da Definition of Done

- [x] `npm run db:generate` — OK (Prisma Client v6.19.3)
- [x] `npx nx format:check` — OK
- [x] `npx nx run-many -t lint test build` — OK (4 projetos; lint 0 errors, 147 API + 20 web, build OK)

### Observações / pendências

- **Desvio de auth (registrado no design D2)**: o app não reidrata sessão a partir do token, então
  `storageState` não autentica; o E2E loga pela UI e navega por SPA. Melhoria de produto (reidratar
  sessão em refresh/deep-link) fica como **follow-up** fora desta change.
- **Windows**: o `nest start --watch` trava o `prisma generate` do gate — pare o `start:dev` antes do
  gate (documentado no AGENTS.md e no e2e/README.md).
- **Fora de escopo** (como declarado): CI rodando E2E, cobertura E2E de outros módulos, preview do PDF.
