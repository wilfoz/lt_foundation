# Design

## Context

Ver `proposal.md` — Why. Estado atual relevante:

- `apps/web/package.json` já declara `@playwright/test@^1.40.0` (devDependency) e o script
  `e2e: "playwright test"`; o alvo Nx `@lt/web:e2e` é inferido desse script. Faltam
  `playwright.config.ts`, specs E2E e os browsers instalados.
- Stack local: `npm run docker:up` (Postgres + MinIO via `docker/docker-compose.yml`), API em
  `http://localhost:3000` (`nx run @lt/api:start:dev`), Web em `http://localhost:4200`
  (`nx run @lt/web:start`). Seed em `apps/api/prisma/seed.ts` (`npm run prisma:seed`).
- Autenticação: `POST /auth/login` (`LoginUseCase` + `LoginDto`) retorna token JWT; as rotas de
  validação são protegidas por `JwtAuthGuard`.
- Rota alvo do primeiro fluxo: `/obras/:id/validacao` (`ObraValidacaoComponent`), com
  `data-testid` já presentes (`queue-row`, `filter-entity`, `filter-needs-review`) e o detalhe
  `lt-review-item-detail`.
- `test-results/` e `playwright-report/` já estão no `.gitignore`.

## Goals / Non-Goals

**Goals**

- E2E Playwright executável localmente via `nx run @lt/web:e2e`, contra a stack real.
- Sessão autenticada reutilizável e dados determinísticos para os fluxos.
- Primeiro fluxo cobrindo o painel de validação humana ponta a ponta.
- E2E fora do gate padrão (sem quebrar a verificação offline).

**Non-Goals**

- CI (GitHub Actions) rodando o E2E — fora de escopo (ver proposal).
- Cobertura E2E de outros módulos, visual regression e performance.

## Decisions

### D1 — Stack: `webServer` para a Web, Docker+API como pré-requisito externo

O `playwright.config.ts` usa `webServer` para subir/aguardar a **Web** (`nx run @lt/web:start`,
`url: http://localhost:4200`, `reuseExistingServer: true` em dev). Postgres+MinIO (Docker) e a
**API** são tratados como pré-requisitos externos: um `globalSetup` faz um health-check
(ex.: `GET /` da API / login de teste) e, se indisponível, aborta com mensagem orientando
`npm run docker:up` + `nx run @lt/api:start:dev` + seed.

Alternativa descartada: orquestrar Docker+API dentro do `webServer`/`globalSetup` — acopla o
E2E ao ciclo de vida da infra, deixa a execução lenta e frágil em dev, e dificulta reaproveitar
uma stack já de pé. Pré-requisito explícito + health-check com erro claro é mais previsível.

### D2 — Autenticação: login pela UI + navegação SPA (storageState não se aplica)

**Constatação durante a implementação:** o front **não reidrata a sessão a partir do token**
em `localStorage` — `AuthService.isAuthenticated` depende do signal `_user`, populado apenas
em `login()`. Em todo carregamento de página o `authGuard` redireciona para `/login`. Logo, o
padrão recomendado do Playwright (injetar `storageState` com o token) **não** autentica a app:
Q2 fica resolvida (token em `localStorage`, chave `lt_access_token`), mas é inócua aqui.

Decisão: cada cenário **loga pela UI** (preenche `/login` e submete, exercitando `POST
/auth/login`) e então **navega por roteamento SPA** (clicar na obra → aba "Validação") até a
fila. Isso preserva o `_user` em memória — um `page.goto` para o deep link recarregaria a
página e perderia a sessão. O login é encapsulado num helper chamado no `beforeEach`.

Alternativa descartada: alterar o `AuthService` para reidratar a sessão do token (deep-link e
refresh funcionariam, e o `storageState` voltaria a valer). É uma melhoria real do produto, mas
fora do escopo desta change (toca o módulo de auth) — fica registrada como follow-up.

### D3 — Dados determinísticos: seed dedicado de obra + ReviewItem pendentes

Garantir uma obra conhecida com `ReviewItem` `PENDING` (campos `needsReview` previsíveis) para o
fluxo. Preferência: estender o seed (`apps/api/prisma/seed.ts`) com um bloco idempotente de
fixtures de validação **ou** preparar via chamadas de API no `globalSetup`. A decisão fina (seed
vs API-driven) fica como Open Question Q1, resolvida na task de dados antes de escrever o fluxo.

Requisito de determinismo: ids/entidades estáveis e reset previsível (reexecutar não acumula
itens duplicados — upsert/limpeza no setup).

### D4 — Estrutura e localização das specs

Specs e apoio em `apps/web/e2e/`: `apps/web/e2e/*.e2e.ts` (cenários), `apps/web/e2e/fixtures/`
(auth/storageState, dados), `apps/web/e2e/support/` (helpers, seletores por `data-testid`). A
config fica em `apps/web/playwright.config.ts` com `testDir: "e2e"` e `testMatch: **/*.e2e.ts`.
Reporter `list` + `html` (saída em `playwright-report/`), artefatos em `test-results/`,
`trace: "on-first-retry"`, `screenshot: "only-on-failure"`, `video: "retain-on-failure"`.

### D5 — Gate e Nx

Manter o `gate` como está (`lint`/`test`/`build`), **sem** incluir `e2e`. Adicionar um script de
conveniência (ex.: `npm run e2e:web`) que verifica pré-requisitos e delega ao alvo. Documentar no
AGENTS.md. O alvo `@lt/web:e2e` continua inferido do script `e2e` do `@lt/web`.

## Risks / Trade-offs

- **Flakiness** por timing/estado da stack → mitigar com health-check (D1), `data-testid`
  estáveis, auto-waiting do Playwright e dados idempotentes (D3); `retries` só em CI futuro.
- **Browsers não instalados** (`npx playwright install`) → documentar como passo de setup e
  deixar o health-check/erro do Playwright explícito.
- **Acoplamento ao seed** → isolar as fixtures de validação em bloco idempotente próprio para não
  interferir no seed de catálogo existente.

## Open Questions

- **Q1 (dados):** fixtures de validação via **seed** (`prisma:seed`) ou via **API no
  globalSetup**? Resolver na task de dados (grupo 3) antes de escrever o fluxo — preferência por
  seed idempotente se já cobrir o cenário; API-driven se precisar de controle fino por cenário.
- **Q2 (storageState):** ~~localStorage ou cookie?~~ **Resolvida**: `localStorage`
  (`lt_access_token`), mas inócua — o app não reidrata a sessão do token, então o E2E loga pela
  UI (ver D2).
- **Q3 (bug descoberto):** o endpoint de override retornava 400 ("property value should not
  exist") porque `OverrideFieldDto.value` não tinha decorator e o `ValidationPipe` global usa
  `forbidNonWhitelisted`. Corrigido nesta change com `@Allow()` (decisão do usuário). O E2E de
  aprovação é a regressão. Follow-up sugerido: teste de controller via `ValidationPipe`.
