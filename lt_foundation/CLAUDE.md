# LT Foundation — CLAUDE.md

> **Contrato de trabalho:** leia o [AGENTS.md](AGENTS.md) — onde está o quê, fluxo OpenSpec, Definition of
> Done, hooks e gotchas. Este arquivo é apenas o quick-reference de stack e comandos.

## Project

Sistema de cálculo, validação e emissão de planilhas de fundações de Torres de Linha de Transmissão (LT).

## Stack

- **Monorepo**: Nx sobre npm workspaces — projetos `@lt/api`, `@lt/web`, `@lt/shared-dtos`
- **Backend**: NestJS (apps/api) — Clean Architecture + DDD + Hexagonal (Ports & Adapters)
- **Frontend**: Angular v20+ (apps/web) — Standalone components, Signals, Tailwind CSS v3+
- **ORM**: Prisma + PostgreSQL 16
- **Tests**: Jest (unit + integration via Testcontainers), Karma/Jasmine (web), Playwright (e2e)
- **Container**: Docker Compose (`docker/docker-compose.yml`)

## Commands

```bash
# Start DB + services
npm run docker:up

# Dev (via Nx)
npm run start:api                 # nx run @lt/api:start:dev  (http://localhost:3000)
npm run start:web                 # nx run @lt/web:start      (http://localhost:4200)

# Qualidade / gate
npm run gate                      # db:generate + nx format:check + nx run-many -t lint test build
npx nx affected -t lint test build # só os projetos afetados (iteração rápida)
npm run test                      # nx run-many -t test

# Prisma
npm run db:migrate                # prisma migrate dev
npm run db:generate               # regenera o client
cd apps/api && npm run prisma:seed # seed catalog data

# Swagger UI
http://localhost:3000/api/docs
```

## Spec-driven workflow (OpenSpec)

```bash
/openspec-propose "<ideia>"      # cria a change (proposal/design/specs/tasks)
/openspec-apply-change <change>  # implementa as tasks, um grupo por vez
@task-reviewer                   # revisa cada grupo concluído
/executar-qa --change <change>   # QA contra os cenários dos specs
/openspec-archive-change <change># sincroniza specs e arquiva
npx openspec list                # changes ativas
```

## Architecture (per bounded context)

```
modules/<context>/
├── domain/       — entities, value objects, domain services (no framework deps)
├── application/  — use cases, ports (interfaces)
├── infrastructure/ — adapters (Prisma, ExcelJS)
└── presentation/ — NestJS controllers, DTOs, mappers
```

## Code language

- Source code (classes, methods, vars, DB tables): **English**
- UI labels and specs: **Portuguese (PT-BR)**

## Key domain rules

- Self-supporting tower: exactly 4 legs (A B C D)
- Guyed tower: exactly 1 MC + 4 stays (A B C D)
- Mixed foundation types per leg/element allowed (RN-103 / RN-203)
- Calculation blocked if any required input is missing (RN-006)
- Final spreadsheet emission blocked if any BLOCKING validation is active (V-016)

## Specs location

`Docs/.specs/` — all business rules, formulas and acceptance criteria

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## Trabalhando com Nx

- Monorepo Nx sobre npm workspaces. Projetos: `@lt/api`, `@lt/web`, `@lt/domain`, `@lt/shared-dtos` (ver `nx show projects`). Targets são inferidos dos scripts de cada `package.json`.
- Rode tarefas **sempre via `npx nx`** (`nx run <proj>:<target>`, `nx run-many -t ...`, `nx affected -t ...`) em vez da ferramenta subjacente — assim você ganha o grafo de dependências e o cache.
- `nx affected -t lint test build` para iterar; `nx run-many -t lint test build` antes da PR (`npm run gate`).
- Caches em `.nx/` (ignorado pelo git). Não há plugins Nx instalados nem Nx MCP; os builds continuam sendo `nest build` / `ng build` por trás dos scripts.
- `@lt/domain` (motor de cálculo / entidades puras) e `@lt/shared-dtos` são libs Nx com lint + test (Jest/ts-jest) + build próprios. Todos os 4 projetos entram no gate.
- NUNCA adivinhe flags — use `npx nx <comando> --help`.

<!-- nx configuration end-->
