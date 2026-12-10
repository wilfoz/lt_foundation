# Proposal

## Why

O monorepo declara o alvo `@lt/web:e2e` (`playwright test`) e já tem `@playwright/test`
como devDependency, mas **não existe infraestrutura de E2E**: sem `playwright.config`, sem
specs `*.e2e.ts` e sem browsers instalados, o alvo falha com "No tests found". Por isso o QA
da change `fluxo-validacao-humana-ui` não conseguiu exercitar o fluxo do painel de validação
em tela real (abrir → corrigir → aprovar/rejeitar) e registrou essa verificação como
**bloqueada**. Sem E2E, nenhum fluxo crítico da spec 35 §9 é validado ponta a ponta.

## What Changes

- **Infra de E2E Playwright para `@lt/web`**: `playwright.config.ts` (base URL, projeto(s) de
  browser, reporter, diretório de artefatos), estrutura de specs em `apps/web/e2e/` e
  fixtures compartilhadas.
- **Integração com a stack local**: o E2E roda contra a aplicação real (Postgres + MinIO via
  Docker, API `:3000`, Web `:4200`). A config sobe/espera a web (`webServer`) e os pré-requisitos
  (Docker + API + seed) são documentados e encapsulados em script.
- **Autenticação e dados de teste**: sessão autenticada via login pela UI (`POST /auth/login`;
  o app não reidrata a sessão do token, então `storageState` não se aplica — ver design) e
  preparação de uma obra com `ReviewItem` pendentes via fixture determinística no `globalSetup`.
- **Wiring Nx e scripts**: `@lt/web:e2e` passa a resolver a config e as specs; o alvo **não**
  entra no `gate` padrão (lint/test/build), pois exige a stack live — fica como alvo separado,
  com script de conveniência que valida pré-requisitos e orienta `npm run docker:up`.
- **Primeiro fluxo E2E — painel de validação humana**: abrir um item da fila
  (`/obras/:id/validacao`), corrigir um campo com justificativa, inspecionar, aprovar um item
  válido e rejeitar outro com motivo, cobrindo spec 35 §9 (RN-301..RN-306, V-301..V-303,
  CA-350, CA-352..CA-357).
- **Documentação**: como rodar o E2E localmente (pré-requisitos, comando, artefatos/trace) no
  AGENTS.md / README do web.

## Capabilities

### New Capabilities

- `quality/e2e-harness`: a capacidade de verificar fluxos críticos ponta a ponta no navegador
  contra a stack real — uma suíte Playwright executável, autenticada, com dados determinísticos
  e artefatos de diagnóstico (trace/screenshot/vídeo em falha), e um primeiro fluxo cobrindo o
  painel de validação humana da spec 35 §9.

### Modified Capabilities

<!-- Nenhuma capability de negócio muda de requisitos. O fluxo de validação humana
     (human-validation/review-workflow) permanece como está; esta change apenas o exercita
     ponta a ponta. -->

## Impact

- **`@lt/web`**: novo `playwright.config.ts`, pasta `apps/web/e2e/` (specs, fixtures,
  helpers de auth e de dados), possível ajuste do `e2e` script; `@playwright/test` já é
  devDependency (falta instalar browsers: `npx playwright install`).
- **Nx / scripts raiz**: alvo `@lt/web:e2e` fora do `gate`; script de conveniência para
  pré-requisitos (Docker + API + seed).
- **Backend / seed**: pode exigir um seed/fixture determinístico de obra + `ReviewItem`
  pendentes (via `apps/api/prisma/seed.ts` ou setup por API no `globalSetup`). Sem mudança de
  regra de domínio.
- **`.gitignore`**: `test-results/` e `playwright-report/` já ignorados (adicionados na change
  anterior).
- **Docs**: AGENTS.md / README com o passo a passo de E2E.

## Out of Scope

- **Pipeline de CI** (GitHub Actions rodando o E2E em container) — esta change entrega o E2E
  **local/executável**; a automação em CI fica para change posterior.
- **Cobertura E2E de outros módulos** além do primeiro fluxo de validação humana (ingestão,
  catálogo, cálculo) — ficam para changes seguintes, reutilizando esta infra.
- **Preview do PDF/Excel original** no painel (spec 35 §9 `@defer` do viewer) — permanece fora
  de escopo, como já declarado na change `fluxo-validacao-humana-ui`.
- **Testes de carga/performance e visual regression** — não fazem parte desta infra.
