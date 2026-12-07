# QA — definir-stubspec-e-towerheightspec

## Rodada QA — 2026-12-07 — definir-stubspec-e-towerheightspec

**Executor**: executar-qa
**Alvo**: change `definir-stubspec-e-towerheightspec`
**Resultado**: APROVADO
**Ambiente**: change **backend-only** (sem UI — proposal.md "Fora de escopo: Tela/UI"). API/Web **não
iniciadas** (a change não adiciona superfície HTTP própria). Postgres :5432 (dev, subido para a migration);
testes de integração usam **Postgres 16 efêmero via Testcontainers**, não o DB de dev.

### Checklist de cenários

Critério = cada `#### Scenario:` das specs delta em
`openspec/changes/.../specs/tower-catalog/{stub-spec,tower-height-spec}/spec.md`.

| Cenário (spec)                                                   | Tipo     | Resultado | Evidência                                                           |
| ---------------------------------------------------------------- | -------- | --------- | ------------------------------------------------------------------- |
| stub-spec › Consulta da geometria do stub                        | int/unit | ✅ PASSOU | qa-2026-12-07-api-integration.txt (`catalog-population`), -unit     |
| stub-spec › Combinação inexistente (ausência ≠ zero → null)      | unit/int | ✅ PASSOU | -unit (`find-stub-spec`), -integration (`catalog-population`)       |
| stub-spec › Locação consistente topo/base (diagonal √(x²+y²))    | unit     | ✅ PASSOU | qa-2026-12-07-api-unit-tower-catalog.txt (`stub-location.service`)  |
| stub-spec › Stub incompatível com a fundação → **bloqueante**    | unit     | ✅ PASSOU | -unit (`check-stub-compatibility`, `stub-spec.entity`)              |
| stub-spec › Persistência somente após aprovação (RN-207)         | int/unit | ✅ PASSOU | -integration (`approve-to-catalog`), -unit (`register-stub-spec`)   |
| tower-height-spec › Consulta da composição por altura            | int/unit | ✅ PASSOU | -integration (`catalog-population`), -unit (`find-tower-height`)    |
| tower-height-spec › Seed teórico dos estais (`THEORETICAL`)      | unit/int | ✅ PASSOU | -unit (`tower-height-spec.entity`, `register-tower-height`), -int   |
| tower-height-spec › Seed não substitui locação de campo          | unit/int | ✅ PASSOU | -unit (`isUsableAsFinalLocation`), -integration (`catalog-pop.`)    |
| tower-height-spec › Persistência somente após aprovação (RN-207) | int/unit | ✅ PASSOU | -integration (`approve-to-catalog`), -unit (`register-tower-...`)   |
| tower-height-spec › Tabela de locação vazia (V-214) → alerta     | unit/int | ✅ PASSOU | -unit (`parsed-data.assembler` V-214), -integration (`approve-...`) |

### Testes automatizados

| Comando                                                      | Resultado                    | Evidência                                |
| ------------------------------------------------------------ | ---------------------------- | ---------------------------------------- |
| `npx nx run @lt/api:test -- --testPathPattern=tower-catalog` | ✅ 10 suítes / 48 testes     | qa-2026-12-07-api-unit-tower-catalog.txt |
| `npx nx run @lt/api:test:int`                                | ✅ 4 suítes / 15 testes (TC) | qa-2026-12-07-api-integration.txt        |
| `npm run gate`                                               | ✅ lint+test+build (4 proj.) | qa-2026-12-07-gate.txt                   |

> Testes de integração rodam no alvo dedicado `test:int` (Testcontainers/Postgres 16), fora do `gate` — por
> isso o gate não exige Docker.

### Acessibilidade e responsividade

- **N/A** — change backend-only, sem telas. Nenhum componente Angular/rota web adicionada.

### Bugs encontrados e correções

Nenhum. Todos os cenários passaram na primeira rodada; nenhuma correção necessária.

### Gate da Definition of Done

- [x] `npm run db:generate` (via `gate`)
- [x] `npx nx format:check` (via `gate`)
- [x] `npx nx run-many -t lint test build` — 4 projetos verdes
- [x] Migration versionada aplicada: `20261207231608_add_tower_catalog_specs_and_review_entity_types`

### Observações / pendências

- As capabilities ainda vivem em `openspec/changes/.../specs/tower-catalog/`; serão promovidas para
  `openspec/specs/tower-catalog/` no `/openspec-archive-change` (ponteiro forward-looking já referenciado no
  rastro das specs de negócio — spec 00/10).
- `npm run docker:up` completo falha no build do `ocr-service` (`apps/ocr-service/main.py` ausente/vazio) —
  **alheio a esta change**; para o QA subiu-se apenas o serviço `postgres`.
- Ambiente: o Postgres :5432 foi iniciado na etapa de migration (fora desta execução de QA) e foi deixado
  ativo; os testes de integração não dependem dele (usam Testcontainers).
