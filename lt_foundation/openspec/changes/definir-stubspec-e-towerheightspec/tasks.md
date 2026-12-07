# Tasks

> Contexto alvo: `apps/api/src/modules/tower-catalog` (Clean Architecture/Hexagonal — ADR 0002). Grandezas em
> `Decimal` (ADR 0003); ausência ≠ zero; persistência de dado extraído só após aprovação (ADR 0004).
> TDD: a task de teste antecede a de implementação (Red → Green → Refactor).

## 1. Domínio — StubSpec

- [x] 1.1 Escrever testes de unidade (Jest) de `StubSpec`/VOs cobrindo: cotas decimais, distinção
      ausente≠zero, distância diagonal `√(x²+y²)` topo e base, e exposição da faixa de compatibilidade de
      seção. Testes falham sem a implementação.
- [x] 1.2 Implementar a entidade `StubSpec` e value objects (segmentos A–I, topo/base, faixa de
      compatibilidade) em `domain/`, sem dependência de framework; verificar com 1.1 verde.
- [x] 1.3 Implementar o serviço de domínio de locação do stub (deriva topo/base + diagonal) com casos de
      borda (zero/negativo/ausente); verificar com testes do grupo.

## 2. Domínio — TowerHeightSpec

- [x] 2.1 Escrever testes de unidade de `TowerHeightSpec`/VOs cobrindo: composição do mastro por altura,
      seed estaiada A/B/C/D/H/L decimais, e `locationStatus = THEORETICAL`. Testes falham sem a implementação.
- [x] 2.2 Implementar a entidade `TowerHeightSpec` e VOs (composição de alturas; locações teóricas) em
      `domain/`; verificar com 2.1 verde.
- [x] 2.3 Garantir, por teste, que o seed teórico é marcado `THEORETICAL` e não é consumível como locação
      final (RN-208/RN-209); verificar com teste de regra.

## 3. Application — ports e casos de uso

- [x] 3.1 Escrever testes de use case (com ports mockados) para: registrar `StubSpec`/`TowerHeightSpec` a
      partir de um `ParsedRecord` **aprovado** (rejeitar não-aprovado — RN-207/ADR 0004) e consultar por
      chave `(workId, towerType, extensão|altura, pé?)`. Testes falham sem a implementação.
- [x] 3.2 Definir os outbound ports `StubSpecRepository` e `TowerHeightSpecRepository` em
      `application/ports/` e os use cases correspondentes em `application/use-cases/`; verificar com 3.1 verde.
- [x] 3.3 Testar o caso de rejeição: tentativa de registrar sem aprovação humana retorna erro e não persiste;
      verificar com teste de use case.

## 4. Infraestrutura — persistência (Prisma)

- [x] 4.1 Modelar as tabelas `stub_spec` e `tower_height_spec` no `schema.prisma` (colunas `NUMERIC` para
      grandezas; FK `workId`; índice único pela chave de negócio); rodar `npm run db:generate` sem erro.
- [x] 4.2 Escrever testes de integração (Jest + Testcontainers/Postgres) dos adapters de repositório
      cobrindo escrita/leitura por obra e unicidade da chave. Testes falham sem o adapter.
- [x] 4.3 Implementar `PostgresStubSpecRepositoryAdapter` e `PostgresTowerHeightSpecRepositoryAdapter` +
      mappers domínio↔Prisma; verificar com 4.2 verde.

## 5. Ingestão — contrato e persistência pós-aprovação

- [x] 5.1 Escrever testes de que, ao aprovar um `ReviewItem` de `STUB_DRAWING` (EntityType `TOWER_STUB`) e de
      `HEIGHT_FORMATION` (EntityType `TOWER_HEIGHT`), o dado é persistido no `tower-catalog` da obra; e que
      tabela de locação vazia gera alerta (V-214). Testes falham sem a ligação.
- [x] 5.2 Implementar o fluxo de persistência pós-aprovação (consumir o `ParsedRecord` aprovado → use case do
      grupo 3) no ponto de integração validação→tower-catalog; verificar com 5.1 verde.
- [x] 5.3 Expor a consulta de compatibilidade stub×fundação para a seleção de fundação (apoio a
      V-106/V-208/V-504); testar que seção fora da faixa marca validação bloqueante.

## 6. Verificação de integração

- [ ] 6.1 Teste de integração ponta a ponta: aprovar ES-A0 e ES-A1 (via fixtures de `ParsedRecord`) popula o
      catálogo da obra e a consulta por chave retorna os dados; rodar `npm run gate` verde.
- [ ] 6.2 Atualizar o rastro nas specs de negócio: marcar em `Docs/.specs/00_INDEX.md §7` e
      `10_DOMAIN_OVERVIEW.md §5` que `StubSpec`/`TowerHeightSpec` passaram a estar definidas (referência à
      capability em `openspec/specs/tower-catalog/`).

## Workflow follow-up

- Executar `@task-reviewer` ao fim de cada grupo e registrar o veredito em `reviews/`.
- Rodar `/executar-qa --change definir-stubspec-e-towerheightspec` antes de propor o archive.
- Sincronizar os specs delta e arquivar via `/openspec-archive-change` com o QA aprovado.
