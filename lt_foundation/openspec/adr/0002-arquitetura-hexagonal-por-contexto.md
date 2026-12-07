# 0002 — Clean Architecture + Hexagonal por bounded context

- **Status**: Aceita
- **Data**: 2026-12-06

## Contexto

O sistema integra serviços externos voláteis (Roboflow, Google Document AI, S3/MinIO, Prisma) e um motor de
cálculo que precisa ser determinístico e testável sem interface. Misturar regra de domínio com framework e
com clientes de API torna o núcleo difícil de testar e refém de decisões de infraestrutura ainda em aberto
(provider OCR, modelos Roboflow).

## Decisão

Cada bounded context é um módulo NestJS em `apps/api/src/modules/<context>/` com quatro camadas:

```
modules/<context>/
├── domain/          — entities, value-objects, services (zero deps de framework)
├── application/     — use-cases + ports (interfaces)
├── infrastructure/  — adapters (Prisma, Roboflow, Document AI, S3) + mappers
└── presentation/    — controllers NestJS, DTOs, mappers
```

- **Inbound ports**: interfaces de use case consumidas pelo presentation.
- **Outbound ports**: interfaces exigidas pela application/domain (`TowerRepository`, `RoboflowPort`,
  `DocumentAiPort`, `FileStoragePort`), implementadas por adapters na infrastructure.
- O domínio e os use cases **nunca** importam Roboflow, OCR, Prisma ou qualquer SDK externo diretamente.

## Consequências

- Serviços externos são trocáveis sem tocar no domínio; em teste, os ports são mockados (Testcontainers só
  para Postgres).
- Use cases são TypeScript puro registrado via DI — testáveis sem subir o NestJS.
- Na review, importar um SDK externo dentro de `domain/` ou `application/` é violação crítica.
- Sufixos canônicos: ports terminam em `Port`/`Repository`, adapters em `Adapter`, DTOs em `Dto`.
