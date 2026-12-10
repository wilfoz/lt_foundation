# E2E (Playwright) — `@lt/web`

Testes ponta a ponta que exercitam fluxos críticos no navegador contra a **stack real**
(Web `:4200`, API `:3000`, Postgres + MinIO via Docker). Não fazem parte do `gate`
(lint/test/build), que roda offline — o E2E é executado deliberadamente, com a stack de pé.

## Pré-requisitos

```bash
npm run docker:up                              # Postgres + MinIO
cd apps/api && npm run prisma:seed && cd ../..  # usuário de teste + catálogo
npx nx run @lt/api:start:dev                    # API em http://localhost:3000 (deixe rodando)
npx playwright install chromium                 # browsers (1ª vez)
```

## Rodar

```bash
npm run e2e:web            # = nx run @lt/web:e2e; o webServer sobe a Web automaticamente
# direto no projeto:
cd apps/web && npx playwright test
cd apps/web && npx playwright test --ui         # modo interativo
```

- **Relatório HTML**: `apps/web/playwright-report/`
- **Trace / screenshot / vídeo** (apenas em falha): `apps/web/test-results/`

Ambos são ignorados pelo versionamento.

## Como funciona

- `playwright.config.ts` — `testDir: e2e`, `testMatch: **/*.e2e.ts`, projeto chromium headless,
  `webServer` que sobe/reaproveita o `ng serve` (proxy `/api` → `:3000`). Execução serial
  (`workers: 1`), pois os cenários mutam fixtures compartilhadas.
- `e2e/global-setup.ts` — valida os pré-requisitos (falha com instruções claras se a stack
  estiver indisponível) e **recria fixtures determinísticas** (uma obra com `ReviewItem`
  `PENDING`) via Prisma, de forma idempotente a cada execução.
- **Autenticação**: os cenários **logam pela UI** (`/login`) e navegam por roteamento SPA até a
  fila. O app não reidrata a sessão a partir do token em `localStorage`, então injetar
  `storageState` não autentica — ver `design.md` (D2) da change `e2e-playwright-infra`.
- `e2e/support/constants.ts` — bases (sobrescrevíveis por `E2E_WEB_BASE`/`E2E_API_BASE`),
  credenciais do seed e ids das fixtures.

## Specs

- `e2e/smoke.e2e.ts` — smoke público (prova a descoberta da suíte).
- `e2e/validacao-fluxo.e2e.ts` — painel de validação humana (spec 35 §9): abrir → corrigir →
  aprovar; rejeitar com motivo (V-303); aprovação bloqueada sem inspeção (RN-301/V-301).

## Windows

Pare o `nx run @lt/api:start:dev` antes de rodar o `gate` — o watch do Nest mantém o client
Prisma carregado e trava o `prisma generate` com `EPERM` (rename do `query_engine-windows.dll`).
