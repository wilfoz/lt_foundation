# AGENTS.md — contrato de trabalho neste repositório

Ponto de entrada único para agentes de IA (Claude Code, Copilot, Codex) e para quem está chegando agora.
Este arquivo define o **contrato**: onde está o quê, o que é fonte de verdade e quando uma task está pronta.
Detalhes de stack e comandos rápidos ficam no [CLAUDE.md](CLAUDE.md); as regras de negócio ficam nas specs.

## Projeto

Sistema de cálculo, validação e emissão de planilhas de fundações de Torres de Linha de Transmissão (LT).
Pipeline híbrido de IA (Roboflow + OCR/Document AI) extrai dados de documentos de engenharia; **nenhum dado
extraído automaticamente persiste no domínio sem aprovação humana (RN-207)**.

## Onde está o quê

| Preciso de…                                        | Vá para                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Stack, comandos rápidos, arquitetura resumida      | [CLAUDE.md](CLAUDE.md)                                                                      |
| Stack completa, camadas, pipeline de IA, TDD       | [Docs/.specs/05_ARCHITECTURE_AND_STACK.md](Docs/.specs/05_ARCHITECTURE_AND_STACK.md)        |
| Mapa de nomenclatura pt-BR → inglês                | [Docs/.specs/05_ARCHITECTURE_AND_STACK.md](Docs/.specs/05_ARCHITECTURE_AND_STACK.md) (§6.1) |
| **Regras de negócio (RN/V/CA) — fonte de verdade** | `Docs/.specs/NN_<DOMINIO>.md` (índice em [00_INDEX.md](Docs/.specs/00_INDEX.md))            |
| Planejamento de uma mudança                        | `openspec/changes/<change>/` (`proposal.md`, `design.md`, `specs/`, `tasks.md`)             |
| Reviews e QA de uma mudança                        | `openspec/changes/<change>/reviews/` e `.../qa/`                                            |
| Mudanças já concluídas                             | `openspec/changes/archive/<AAAA-MM-DD-change>/`                                             |
| Specs consolidadas por capability (delta aplicado) | `openspec/specs/<capability>/spec.md`                                                       |
| Decisões arquiteturais                             | [openspec/adr/](openspec/adr/)                                                              |
| Contexto do projeto p/ artefatos OpenSpec          | [openspec/config.yaml](openspec/config.yaml)                                                |

**Regra de precedência:** `Docs/.specs/` (requisitos de negócio) > `design.md` da change >
`openspec/specs/<capability>/spec.md`. Quando specs divergirem, a regra de negócio em `Docs/.specs/` vence e
a divergência é **registrada na change**. Quando o **código e a spec** divergirem, **pare e pergunte** — não
normalize a divergência em silêncio.

> **Change que muda o gate, a estrutura de pastas ou um bounded context atualiza este `AGENTS.md` e o
> `CLAUDE.md` no mesmo PR.** É o que impede o contrato de voltar a divergir do repositório.

## Fluxo (OpenSpec — spec-driven)

Os comandos abaixo são **skills** instaladas pelo OpenSpec (`npx openspec init`). Invoque com `/<skill>`.

| Passo              | Comando / agente             | Quando                                         |
| ------------------ | ---------------------------- | ---------------------------------------------- |
| Explorar (opc.)    | `/openspec-explore`          | Pensar o problema antes de propor              |
| Propor             | `/openspec-propose`          | Criar a change com proposal/design/specs/tasks |
| Implementar        | `/openspec-apply-change`     | Executar as tasks, um grupo por vez            |
| Revisar cada grupo | `@task-reviewer`             | Ao fechar cada grupo; veredito em `reviews/`   |
| QA                 | `/executar-qa --change <ch>` | Validar a change contra os cenários dos specs  |
| Sincronizar specs  | `/openspec-sync-specs`       | Aplicar os specs delta nas specs consolidadas  |
| Arquivar           | `/openspec-archive-change`   | Sincroniza e move a change para `archive/`     |

> Estado da change a qualquer momento: `npx openspec list` e `npx openspec show <change>`.

## Definition of Done

Uma task/change só está concluída quando **todos** os itens abaixo são verdadeiros.

1. **Escopo conferido** — a spec de negócio em `Docs/.specs/` (e os specs delta da change) foi lida e o que
   foi implementado corresponde a ela, citando os IDs (`RN-xxx`, `V-xxx`, `CA-xxx`). Desvios são registrados
   na change, não escondidos.
2. **Implementação sem gambiarra** — causa raiz, não sintoma. Código em inglês; comentários, textos ao
   usuário e descrições de teste em pt-BR. Grandezas físicas/monetárias em **`Decimal`/`NUMERIC`, nunca
   `float`**. **Ausência ≠ zero**: distinga não-informado, não-aplicável e zero. Domínio **nunca** importa
   Roboflow/OCR/Prisma direto — só via ports (hexagonal). Ver [openspec/adr/](openspec/adr/).
3. **Testes (TDD)** — Red → Green → Refactor. Todo comportamento novo tem teste; todo bug corrigido tem um
   teste de regressão que **falha sem a correção**. Alvo de cobertura: ≥ 80% em Domain/Application. Runners:
   **Jest** em `apps/api` e nas `libs/*`; **Karma/Jasmine** (`ng test`) em `apps/web`; **Playwright** para
   E2E. Motor de cálculo determinístico — sem relógio nem aleatoriedade.
4. **Gate local verde** — rodado da raiz antes do push (espelha os hooks):

   ```bash
   npm run db:generate                      # prisma generate (após install ou mudança de schema)
   npx nx format:check                       # formatação (Prettier via Nx)
   npx nx run-many -t lint test build        # lint + test (Jest/Karma) + build de todos os projetos
   # alternativa incremental, só o que mudou:  npx nx affected -t lint test build
   ```

   > `npm run gate` encadeia tudo acima. Use `nx affected` para iterar rápido; `run-many` antes da PR.

   E, quando a mudança tocou o schema Prisma ou migrations, contra o Postgres local:

   ```bash
   npm run db:migrate                       # prisma migrate dev
   ```

   **E2E (Playwright, `@lt/web`)** — alvo separado, **não** faz parte do `gate` (exige a stack
   live). Rode com a stack de pé:

   ```bash
   npm run docker:up                         # Postgres + MinIO
   cd apps/api && npm run prisma:seed && cd ../..   # usuário de teste + catálogo
   npx nx run @lt/api:start:dev              # API :3000 (deixe rodando)
   npx playwright install chromium           # 1ª vez
   npm run e2e:web                           # sobe a Web (webServer) e roda o Playwright
   ```

   O `globalSetup` valida os pré-requisitos (falha com instruções se a stack estiver fora),
   loga pela UI e recria fixtures determinísticas. Relatório em `apps/web/playwright-report/`,
   trace/screenshot/vídeo (em falha) em `apps/web/test-results/`. Detalhes: `apps/web/e2e/README.md`.
   No Windows, pare o `start:dev` antes do `gate` — o watch do Nest trava o `prisma generate`.

5. **Review em camadas**, achados resolvidos **no mesmo PR**, veredito registrado em
   `openspec/changes/<change>/reviews/grupo-<n>_task_review.md`:
   - `/code-review` — corretude e bugs no diff (sempre);
   - `@task-reviewer` — padrões, arquitetura, testes e aderência à spec; produz o veredito (sempre);
   - `/security-review` — **obrigatório** se a mudança tocou autenticação/autorização, rota nova, upload,
     signed URL, credenciais de Roboflow/Document AI, ou trilha de auditoria.
6. **Rastro atualizado** — `tasks.md` da change com os grupos marcados e desvios registrados.
7. **Commit + PR** — Conventional Commits, branch por change (`feat/<change>`, ou `fix/`, `chore/`,
   `refactor/`). Um commit por grupo de tasks concluído.

## Hooks locais

Instalados pelo script `prepare` em `npm install`. Como a raiz do git é a pasta pai (`foundation/`) e este
projeto é um subdiretório, o `prepare` resolve o prefixo e aponta `core.hooksPath` para
`lt_foundation/.githooks`. Para ligar sem reinstalar, da pasta do projeto: `npm run prepare`. Os hooks se
auto-localizam e rodam a partir da pasta do projeto, filtrando apenas os arquivos staged dela.

| Hook         | O que roda                                                               | Custo               |
| ------------ | ------------------------------------------------------------------------ | ------------------- |
| `pre-commit` | Prettier `--check` nos arquivos **staged**                               | segundos            |
| `pre-push`   | `nx format:check --base` + `nx affected -t lint --base` (vs origin/main) | dezenas de segundos |

O `pre-commit` **só verifica**: não corrige nem re-adiciona (um `--fix` + `git add` sobrescreveria um
staging parcial de `git add -p`). Em falha, imprime o comando de correção. Os hooks são uma rede de
segurança rápida — teste e build ficam fora de propósito, para não travar o push por minutos; rode a
Definition of Done completa antes da PR.

Escape pontual: `git commit --no-verify` / `git push --no-verify`. Use com parcimônia e diga na PR.

## Convenções

- **Idioma**: código, identificadores, rotas, tabelas/colunas e campos JSON em **inglês** (mapa canônico em
  [05_ARCHITECTURE_AND_STACK.md §6.1](Docs/.specs/05_ARCHITECTURE_AND_STACK.md)); comentários, mensagens ao
  usuário, descrições de teste (`describe`/`it`), specs, artefatos OpenSpec e mensagens de commit em
  **pt-BR**. Siglas do setor (LT, OPGW, UTS, stub) não se traduzem.
- **Monorepo Nx** sobre npm workspaces. Projetos: `@lt/api`, `@lt/web`, `@lt/domain`, `@lt/shared-dtos`;
  targets inferidos dos scripts de cada `package.json`. Rode tarefas via `npx nx`
  (`run`/`run-many`/`affected`), nunca a ferramenta direto — é o que dá grafo de dependências e cache.
  todos os 4 projetos têm lint + test (Jest/ts-jest) + build — `@lt/domain` (motor de cálculo / entidades
  puras) e `@lt/shared-dtos` são libs Nx com `tsconfig.json` + `jest.config.js` próprios.
- **Clean Architecture + Hexagonal por bounded context**:
  `apps/api/src/modules/<context>/{domain,application,infrastructure,presentation}`. Domínio sem dependência
  de framework. Ports em `application/ports/`, adapters em `infrastructure/adapters/`. Ver ADR
  [0002](openspec/adr/0002-arquitetura-hexagonal-por-contexto.md).
- **`Decimal` nunca `float`** para grandeza física ou valor de negócio. Ver ADR
  [0003](openspec/adr/0003-decimal-nunca-float.md).
- **Validação humana obrigatória**: dado extraído por IA só persiste no domínio após aprovação humana
  (RN-207); toda edição é auditada (RN-304). Ver ADR [0004](openspec/adr/0004-validacao-humana-obrigatoria.md).
- **Tabelas de auditoria** (`system_audit_log`, `review_audit_entry`) são append-only — sem UPDATE/DELETE.

## Gotchas que já custaram tempo

- **Depois de `npm install` ou de mudar o schema, rode `npm run db:generate`** (`prisma generate`) — senão o
  `tsc` quebra com erros fantasma do client Prisma.
- **PowerShell 5.1 corrompe UTF-8**: `Get-Content`/`Set-Content`/`Out-File -Encoding utf8` gravam BOM e
  mojibake. Edite fonte só com ferramentas que preservam UTF-8 sem BOM.
- **Guards NestJS globais deny-by-default**: `JwtAuthGuard` cobre tudo exceto `/auth/*`; `RolesGuard` por
  endpoint. Rota nova sem decorator de rota pública fica 401 — confira antes de debugar o front.
- **Mensagens de pipes/validação padrão do NestJS vêm em inglês** — viola a convenção de idioma; use
  `exceptionFactory`/mensagens pt-BR em DTOs e pipes.
- **Baseline de ESLint (`eslint.config.mjs`)**: regras de correção são `error`; débito legado (`any`, vars
  não usadas, acessibilidade de template WCAG) é `warn` para o gate ficar verde hoje. **Código novo não deve
  introduzir warnings** — e as regras de acessibilidade devem subir para `error` conforme os templates forem
  saneados. `nx run-many -t lint` só reprova em `error`.

## Divergências conhecidas (não normalizar em silêncio)

- **Nomes de módulos**: specs usam `obra`/`document-ingestion`/`human-validation`/`foundation-catalog`/
  `report-emission`; as pastas em `apps/api/src/modules/` são `work`/`project-ingestion`/`validation`/
  `tower-catalog`/`spreadsheet-emission`. Ao tocar um módulo, confirme o mapeamento antes de renomear.
- **Raiz do git**: o repositório git está em `foundation/` (pasta pai), não em `lt_foundation/`. Caminhos de
  commit vêm prefixados com `lt_foundation/`. Os hooks e o `prepare` já lidam com isso; se decidirem tornar
  `lt_foundation` um repositório próprio, revejam o `core.hooksPath` e o `prepare`.
