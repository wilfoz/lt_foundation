# Review — e2e-playwright-infra (todos os grupos 1–5)

**Revisor**: task-reviewer
**Data**: 2026-12-10
**Status**: Aprovado com observações

## Resumo

A change entrega a infraestrutura de E2E Playwright que faltava ao `@lt/web` (não existia
`playwright.config`, nem specs `*.e2e.ts`) e um primeiro fluxo ponta a ponta do painel de
validação humana (spec 35 §9): abrir → corrigir → aprovar, rejeitar com motivo (V-303) e
aprovação bloqueada sem inspeção (RN-301/V-301). A infra é executável contra a stack real, com
sessão autenticada via UI, dados determinísticos recriados no `globalSetup`, artefatos de
diagnóstico em falha e o alvo fora do gate — exatamente o que os specs pedem. O código de teste
é limpo: seletores por `data-testid`, execução serial justificada, uso correto do auto-waiting
do Playwright (sem `sleep`/waits frágeis). A correção do bug no `validation.controller.ts`
(`@Allow()` no `OverrideFieldDto.value`) é correta, mínima e bem documentada.

A única ressalva relevante é de **cobertura de regressão em nível de backend** (o bug só é
protegido pelo E2E, que exige a stack completa) e um **acoplamento de dependência**: o
`global-setup.ts` importa `@prisma/client`, que não é dependência declarada do `@lt/web`.
Nenhum problema crítico. O conjunto está apto a seguir para QA e archive após os ajustes.

## Arquivos Revisados

| Arquivo                                                  | Status       | Problemas                 |
| -------------------------------------------------------- | ------------ | ------------------------- |
| apps/web/playwright.config.ts                            | ✅ Ok        | 0                         |
| apps/web/e2e/global-setup.ts                             | ⚠️ Problemas | 2 (major/minor)           |
| apps/web/e2e/support/constants.ts                        | ✅ Ok        | 0                         |
| apps/web/e2e/smoke.e2e.ts                                | ✅ Ok        | 0                         |
| apps/web/e2e/validacao-fluxo.e2e.ts                      | ✅ Ok        | 1 (minor)                 |
| apps/web/e2e/README.md                                   | ✅ Ok        | 0                         |
| apps/api/.../presentation/validation.controller.ts (fix) | ⚠️ Problemas | 1 (major — teste ausente) |
| package.json / .gitignore / AGENTS.md                    | ✅ Ok        | 0                         |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

1. **Regressão do bug `@Allow()` só existe em E2E — falta teste de backend.**
   `validation.controller.ts:27`. O bug real (endpoint `override` retornava HTTP 400
   "property value should not exist" sob o `ValidationPipe` global de `main.ts:10-12`
   — `whitelist: true, forbidNonWhitelisted: true`) só é reproduzido pelo cenário E2E
   "abrir, corrigir e aprovar". O spec do use case
   (`override-review-field.use-case.spec.ts`) instancia o use case direto e **não** passa pelo
   DTO nem pelo pipe, logo não protege contra remoção acidental do `@Allow()`. Um `git revert`
   do decorator deixaria todo o gate verde e o defeito reapareceria — a proteção depende de
   rodar o E2E com a stack de pé.

   Correção sugerida: adicionar um teste de controller/integração que exercite o DTO através do
   `ValidationPipe` global. `supertest@^7` já é devDependency de `apps/api`, então é barato:

   ```ts
   // validation.controller.spec.ts (nível presentation)
   const moduleRef = await Test.createTestingModule({ ... }).compile();
   const app = moduleRef.createNestApplication();
   app.useGlobalPipes(
     new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
   );
   await app.init();

   await request(app.getHttpServer())
     .put("/api/v1/review-items/ri-1/fields/towerType/override")
     .send({ value: "N52SL", justification: "ok" })
     .expect(200); // sem @Allow(), isto retornaria 400 — regressão travada
   ```

   Observação: o Q3 do `design.md` já registra esse follow-up ("teste de controller via
   ValidationPipe"), mas ele **não foi implementado** nesta change. Como a correção é parte do
   escopo entregue (bug fix aprovado), o teste de regressão deveria acompanhá-la (TDD / DoD:
   "todo bug corrigido tem teste de regressão que falha sem a correção").

2. **`@prisma/client` é dependência não declarada do `@lt/web`.**
   `global-setup.ts:2`. O setup importa `PrismaClient`, mas `@prisma/client` só está declarado
   em `apps/api/package.json` (`^6.0.0`); não está no `apps/web/package.json` nem na raiz.
   Resolve hoje apenas por hoisting do npm workspaces a partir de `apps/api`. Isso é frágil:
   (a) quebra se o hoisting mudar (instalação limpa, versões divergentes, `nohoist`); (b) o
   client Prisma é **gerado** relativo ao schema de `apps/api`, então a web passa a depender do
   artefato de build de outro projeto sem o grafo Nx enxergar essa aresta.

   Correção sugerida: declarar `@prisma/client` (e o seu peer de geração) como devDependency do
   `@lt/web`, **ou** mover a preparação de fixtures para uma rota/seed exposta pela API e
   consumi-la via `fetch` no `globalSetup` (como já é feito no health-check), eliminando o
   import direto do ORM no projeto web. A segunda opção também remove o vazamento de camada
   descrito no item minor 3.

### 🟢 Minor

3. **Leve vazamento de camada: o E2E da web fala direto com o banco.**
   `global-setup.ts` monta `Work` + `ReviewItem` + `ReviewField` via Prisma, duplicando regras
   de montagem que pertencem ao backend (ex.: o par `needsReview/confidence`, formato de
   `parsedValue`). Não é uma violação de Clean Architecture do produto (é código de teste), mas
   acopla a suíte E2E ao schema do Prisma e ao significado dos campos. Preferir preparar o
   estado via API (endpoint de ingestão/seed de teste) manteria o teste "de fora", como um E2E
   de caixa-preta deve ser. Aceitável para o primeiro fluxo; registrar como dívida se mais
   fluxos forem acrescentados reaproveitando esse padrão.

4. **`row(page, label)` usa `hasText` (substring).**
   `validacao-fluxo.e2e.ts:5-7`. Correto hoje (os rótulos "Stub", "Composição de Altura",
   "Fundação" são inequívocos entre os 3 itens de fixture), mas `hasText` casa por substring —
   se no futuro surgir um rótulo que contenha outro, o seletor passa a casar múltiplas linhas.
   Sugestão de robustez: casar o rótulo exato (`hasText: new RegExp("^" + label + "$")`) ou
   adicionar um `data-testid`/atributo com o `entityType` na `queue-row` e selecionar por ele.

5. **Smoke depende do texto "Entrar" como heading.**
   `smoke.e2e.ts:9`. Há um `<h2>Entrar</h2>` e um `<button>Entrar</button>`; o teste usa
   `getByRole("heading", ...)`, o que desambigua corretamente. Apenas registrando que o smoke
   está acoplado a um rótulo pt-BR de UI — se o texto do heading mudar, o smoke quebra. Aceitável.

## ✅ Destaques Positivos

- **Correção do bug minimal e bem escolhida.** `@Allow()` é o decorator correto do
  class-validator para liberar uma propriedade sob `forbidNonWhitelisted` sem impor tipo — a
  alternativa (tipar/validar `value: unknown`) seria incorreta, pois o valor humano é JSON
  arbitrário por design. Diff de 1 linha + comentário explicando o "porquê". Exemplar.
- **Config Playwright coerente com o design D4/D5.** `fullyParallel: false` + `workers: 1` com
  justificativa no comentário (cenários mutam fixtures compartilhadas); `trace: on-first-retry`,
  `screenshot: only-on-failure`, `video: retain-on-failure`; `outputDir: test-results` e reporter
  `html` em `playwright-report/` — ambos no `.gitignore`. Alvo fora do gate, como a spec exige.
- **Health-check com mensagem acionável (D1).** `assertApiReady()` faz login do usuário de teste
  e, em falha de conexão ou HTTP não-ok, lança erro com `SETUP_HINT` orientando `docker:up` +
  API + seed — atende diretamente o cenário "Pré-requisito da stack ausente" do spec.
- **Determinismo real (D3).** ids fixos (`FIXTURE`), `deleteMany` + `upsert`/`create`
  idempotente no `globalSetup`; reexecutar não acumula itens. `databaseUrl()` lê de env ou de
  `apps/api/.env` sem depender do shell — robusto no Windows.
- **Desvio D2 (login pela UI em vez de `storageState`) corretamente diagnosticado e
  documentado** no design, no README e no comentário de `signInAndOpenQueue`, com o follow-up
  (reidratar sessão do token no `AuthService`) explicitamente fora de escopo. Navegação por
  roteamento SPA (sem `page.goto` no deep link) preserva o `_user` em memória — entendimento
  correto da causa raiz.
- **Seletores estáveis e sem waits frágeis.** Todos os `data-testid` usados
  (`queue-row`, `approve`, `input-/save-/final-<key>`, `overridden-mark`, `open-reject`,
  `reject-modal`, `reject-reason`, `confirm-reject`) foram confirmados nos componentes. As
  asserções usam auto-waiting (`toBeVisible`, `toBeDisabled/Enabled`, `toHaveCount(0)`) e
  `waitForURL` — nenhum `waitForTimeout`/`sleep`.
- **Cobertura de spec fiel.** Os 3 cenários cobrem RN-301/RN-305, V-301/V-303 e
  CA-350/CA-352..354 conforme as tasks 4.1–4.3; a asserção "valor final distinto do da IA"
  (`final-towerType` = N52SL + `overridden-mark`) materializa RN-305/validação humana.

## Conformidade com Padrões

| Padrão                                             | Status |
| -------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)               | ⚠️     |
| Idioma (código EN / texto pt-BR)                   | ✅     |
| Regras de domínio (Decimal, ausência≠zero, RN-207) | ✅     |
| Clean Code                                         | ✅     |
| Testes (TDD, cobertura, runners)                   | ⚠️     |

Notas:

- **Arquitetura ⚠️**: o código de produto não viola camadas; a ressalva é só o E2E acessar o
  banco diretamente (minor 3) e o import de ORM não declarado na web (major 2). `parsedValue` é
  `Json?` no schema (não `Decimal`), então os literais `51`/`12.5` da fixture não ferem a regra
  ADR-0003; `confidence` é `Float` por decisão pré-existente do schema, não introduzida aqui.
- **Testes ⚠️**: cobertura E2E conforme spec, runners corretos, sem `storageState` justificado.
  A lacuna é a regressão do bug não ter teste de backend (major 1).

## Recomendações

1. (Major) Adicionar teste de regressão de backend para o override via `ValidationPipe`
   (`supertest` já disponível) — reproduz o 400 sem o `@Allow()`. Fecha o Q3 do design.
2. (Major) Declarar `@prisma/client` como devDependency do `@lt/web` **ou** preparar fixtures via
   API no `globalSetup` (preferível — remove import de ORM e o vazamento do minor 3).
3. (Minor) Tornar o `row()` resiliente a rótulos-substring (match exato ou `data-testid` com o
   `entityType`).
4. (Minor) Considerar mover a montagem de fixtures para a API conforme cresce a suíte E2E.

## Veredito

**APROVADO COM OBSERVAÇÕES.** A infra E2E e o fluxo de validação atendem integralmente aos
requisitos do spec (`quality/e2e-harness`) e ao design (D1–D5), com código de teste de boa
qualidade e a correção do bug feita de forma correta e mínima. Não há bloqueadores. Antes do
archive, recomendo implementar o teste de regressão de backend (major 1) para que o defeito
corrigido deixe de depender exclusivamente da stack live, e resolver a dependência não declarada
`@prisma/client` no `@lt/web` (major 2). Os itens minor podem ser tratados como dívida.
Próximo passo: `/executar-qa --change e2e-playwright-infra` com a stack de pé.
