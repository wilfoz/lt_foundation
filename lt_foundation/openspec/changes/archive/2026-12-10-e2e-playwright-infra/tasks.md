# Tasks

## 1. Config base do Playwright e descoberta de specs

- [x] 1.1 Instalar os browsers do Playwright (`npx playwright install` / `--with-deps`) e
      confirmar que `@playwright/test` resolve no `@lt/web`.
- [x] 1.2 Criar `apps/web/playwright.config.ts` (`testDir: "e2e"`, `testMatch: **/*.e2e.ts`,
      `baseURL: http://localhost:4200`, projeto chromium headless, reporter `list` + `html` em
      `playwright-report/`, artefatos em `test-results/`, `trace: on-first-retry`,
      `screenshot: only-on-failure`, `video: retain-on-failure`). Estrutura de pastas
      `apps/web/e2e/{fixtures,support}` (D4).
- [x] 1.3 Escrever um **smoke spec** `apps/web/e2e/smoke.e2e.ts` que carrega uma página pública e
      prova a descoberta (deve falhar com "No tests found" antes da config e passar depois);
      verificar que `nx run @lt/web:e2e` descobre e executa a spec (Requirement "Suíte E2E
      executável e descoberta de specs").
- [x] 1.4 Confirmar que `npm run gate` continua verde **sem** a stack (o `e2e` não entra no gate)
      e adicionar o script de conveniência `e2e:web` (Requirement "E2E desacoplado do gate";
      D5).

## 2. Stack real e sessão autenticada

- [x] 2.1 Implementar `globalSetup` com health-check dos pré-requisitos (API `:3000` + banco):
      quando indisponível, abortar com mensagem clara orientando `npm run docker:up` + API +
      seed (Requirement "Execução contra a stack real…", cenário de pré-requisito ausente).
- [x] 2.2 No `globalSetup`, autenticar um usuário de teste via `POST /auth/login` e persistir o
      `storageState` (confirmar localStorage vs cookie — Q2); configurar os projetos para
      carregar esse estado. Validar acesso autenticado a `/obras/:id/validacao` sem login por
      cenário (cenário de acesso autenticado).

## 3. Dados determinísticos de validação

- [x] 3.1 Resolver Q1 (seed vs API-driven) inspecionando `apps/api/prisma/seed.ts`; implementar
      fixtures **idempotentes** de uma obra com `ReviewItem` `PENDING` e campos `needsReview`
      previsíveis (tipos de entidade e valores determinísticos), sem duplicar ao reexecutar
      (Requirement "Dados de teste determinísticos").
- [x] 3.2 Verificar que, após o setup, a obra conhecida e seus itens pendentes estão disponíveis
      para os cenários (consulta/estado previsível).

## 4. Fluxo E2E do painel de validação humana

- [x] 4.1 Escrever `apps/web/e2e/validacao-fluxo.e2e.ts` — cenário **abrir → corrigir →
      aprovar**: abrir um item da fila (`queue-row`), corrigir um campo `needsReview` com
      justificativa, inspecionar pendentes, aprovar; assertar valor corrigido distinto do da IA,
      item sai da fila e fica `APPROVED` (CA-350/CA-352..CA-354, RN-301/RN-305).
- [x] 4.2 Cenário **rejeitar com motivo**: abrir item, rejeitar com motivo não vazio → item
      `REJECTED` fora da fila; e rejeição sem motivo recusada (V-303) com item ainda revisável.
- [x] 4.3 Cenário **aprovação bloqueada** (V-301): tentar aprovar item com campo `needsReview`
      não inspecionado → controle indisponível/ação recusada, nada persiste (RN-301).
- [x] 4.4 Rodar `nx run @lt/web:e2e` com a stack de pé e confirmar os cenários verdes;
      confirmar geração de trace/screenshot ao forçar uma falha (Requirement "Artefatos de
      diagnóstico em falha").

## 5. Documentação e verificação final

- [x] 5.1 Documentar no AGENTS.md (e README do `@lt/web`) o passo a passo do E2E: pré-requisitos
      (`docker:up` + API + seed + `playwright install`), comando (`nx run @lt/web:e2e` /
      `npm run e2e:web`), onde ficam trace/relatório, e que o E2E não faz parte do gate.
- [x] 5.2 Verificação final: `npm run gate` verde (offline) e suíte E2E verde (com stack);
      registrar os comandos e evidências.

## Notas de implementação (desvios/descobertas)

- **2.2 — auth sem `storageState`**: o app não reidrata a sessão a partir do token
  (`AuthService._user` só é setado no `login()`), então injetar `storageState` não autentica.
  O E2E loga pela UI e navega por SPA (ver design D2/Q2). Melhoria de produto (reidratar sessão)
  registrada como follow-up fora desta change.
- **Bug corrigido (fora do escopo original, aprovado pelo usuário)**: o endpoint `override`
  retornava 400 ("property value should not exist") — `OverrideFieldDto.value` sem decorator sob
  `ValidationPipe({ forbidNonWhitelisted: true })`. Corrigido com `@Allow()` em
  `validation.controller.ts`. O cenário E2E de aprovação é a regressão (reproduz sem o fix).

## Workflow follow-up

- Executar `@task-reviewer` ao fim de cada grupo e registrar o veredito em `reviews/`.
- Rodar `/executar-qa --change e2e-playwright-infra` (agora com o E2E real disponível) antes de
  propor o archive.
- Sincronizar os specs delta e arquivar via `/openspec-archive-change` com o QA aprovado.
