---
name: nestjs-clean-architecture
description: "Padrões de Clean Architecture + DDD + Hexagonal (Ports & Adapters) para o backend NestJS deste projeto, organizado por bounded context. Use ao criar/alterar módulos, use cases, entidades, ports ou adapters em apps/api, ao decidir onde um pedaço de código mora, ou ao revisar aderência de camadas."
---

# NestJS — Clean Architecture por bounded context

Regras de estrutura do backend (`apps/api`). **Leia o [AGENTS.md](../../../AGENTS.md) e a
[ADR 0002](../../../openspec/adr/0002-arquitetura-hexagonal-por-contexto.md)** — esta skill operacionaliza
aquela decisão.

## Estrutura de um módulo

Cada bounded context é um módulo NestJS em `apps/api/src/modules/<context>/`:

```
modules/<context>/
├── domain/              # núcleo — zero deps de framework/SDK externo
│   ├── entities/        # agregados e entidades (regras invariantes)
│   ├── value-objects/   # tipos imutáveis validados (Elevation, Decimal wrappers)
│   └── services/        # domain services (cálculo puro, determinístico)
├── application/
│   ├── ports/           # interfaces (outbound: *Repository/*Port; inbound: *UseCase)
│   └── use-cases/       # interactors — TypeScript puro, orquestram ports
├── infrastructure/
│   ├── adapters/        # implementam ports: Prisma, Roboflow, Document AI, S3
│   └── mappers/         # domínio <-> persistência/API externa
└── presentation/
    ├── controllers/     # HTTP → DTO → use case (controllers finos)
    ├── dtos/            # class-validator + @ApiProperty (Swagger)
    └── mappers/         # domínio <-> DTO
└── <context>.module.ts  # fachada: registra providers e faz o wiring dos ports
```

Contexts atuais: `auth`, `work` (obra — raiz), `tower-catalog`, `project-ingestion`, `validation`,
`foundation-design`, `survey`, `spreadsheet-emission`. Entidades/VOs verdadeiramente compartilhados ficam em
`libs/domain`; DTOs cross-app em `libs/shared-dtos`.

## Regra de ouro — direção de dependência

```
presentation ──▶ application ──▶ domain
                     ▲
infrastructure ──────┘  (implementa os ports declarados em application)
```

- `domain/` e `application/` **nunca** importam NestJS, Prisma, Roboflow, Document AI, HTTP clients ou
  qualquer SDK externo. Quem conhece o mundo externo é só `infrastructure/adapters/`.
- A dependência externa entra por **port** (interface em `application/ports/`), implementada por um
  **adapter** e injetada via DI no `*.module.ts`.

## Onde cada coisa mora (decisão rápida)

| Vou escrever…                                                 | Vai em…                                                     |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Regra de negócio invariante de uma entidade                   | `domain/entities`                                           |
| Cálculo determinístico (volume, cota, ângulo)                 | `domain/services` (usar `Decimal`)                          |
| Valor validado e imutável (ex.: cota, confiança)              | `domain/value-objects`                                      |
| Orquestração de um caso de uso (ex.: `UploadDocumentUseCase`) | `application/use-cases`                                     |
| Interface de repositório ou serviço externo                   | `application/ports` (`...Repository` / `...Port`)           |
| Implementação Prisma de um repositório                        | `infrastructure/adapters` (`Postgres...RepositoryAdapter`)  |
| Cliente Roboflow/Document AI/S3                               | `infrastructure/adapters` (`...Adapter implements ...Port`) |
| Controller REST                                               | `presentation/controllers`                                  |
| DTO de entrada/saída                                          | `presentation/dtos` (sufixo `Dto`)                          |

## Convenções

- **Nomes**: use cases verbais (`RunFoundationCalculationUseCase`); ports terminam em `Port`/`Repository`;
  adapters em `Adapter`; DTOs em `Dto`. Código em inglês; comentários e mensagens ao usuário em pt-BR.
- **Controllers finos**: só HTTP → DTO → use case. Zero regra de negócio.
- **Use cases sem NestJS**: TypeScript puro registrado por DI (token do port → adapter). Facilita teste sem
  subir o framework.
- **Validação de entrada** nos DTOs via `class-validator`; mensagens de erro em pt-BR (`exceptionFactory` em
  pipes quando o default do Nest responder em inglês).
- **Decimal nunca float** para grandeza/valor ([ADR 0003](../../../openspec/adr/0003-decimal-nunca-float.md)).
- **Ausência ≠ zero**: modele não-informado/não-aplicável explicitamente nos VOs.
- **Validação humana** antes de persistir dado extraído por IA
  ([ADR 0004](../../../openspec/adr/0004-validacao-humana-obrigatoria.md)); auditoria append-only.
- **Guards globais**: `JwtAuthGuard` cobre tudo exceto `/auth/*`; `RolesGuard` por endpoint.

## TDD (ordem por feature)

1. Teste de domínio (`*.spec.ts`, Jest) → implementar regra mínima → refactor.
2. Teste de use case com **ports mockados** → implementar.
3. Teste de integração do adapter real (Postgres via **Testcontainers**).
4. E2E do fluxo HTTP (Playwright).

Adapters externos (Roboflow/Document AI) sempre mockados em unit/integração — Testcontainers só para
Postgres. Não mocke entidades de domínio; teste-as diretamente.

## Checklist ao abrir/revisar um módulo

- [ ] Nenhum import de framework/SDK externo em `domain/` ou `application/`
- [ ] Toda integração externa passa por um port
- [ ] Controller fino; regra de negócio no domínio/use case
- [ ] `Decimal`/`NUMERIC` em grandezas; nenhum `float` de negócio
- [ ] DTOs com `class-validator` e `@ApiProperty`
- [ ] Testes nas camadas certas (unit de domínio, use case com mocks, integração com Testcontainers)
- [ ] Idioma: identificadores em inglês, textos/mensagens em pt-BR
