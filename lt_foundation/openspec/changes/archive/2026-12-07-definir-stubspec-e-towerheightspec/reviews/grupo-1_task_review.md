# Review do Grupo 1 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-06
**Status**: Aprovado com observações

## Resumo

O Grupo 1 (tasks 1.1–1.3) entrega o núcleo de domínio de `StubSpec` no bounded context
`tower-catalog`: o value object `StubGeometryVO` (segmentos A–I + topo/base), a entidade `StubSpec`
(indexada por `workId/towerType/extension/leg`, com faixa de compatibilidade) e o serviço de domínio
`StubLocationService` (deriva topo/base + diagonal `√(x²+y²)`). Tudo acompanhado de testes Jest.

A qualidade geral é boa: o domínio está limpo de dependências de framework/SDK (só importa `Point2D`
de `@lt/shared-dtos`), a nomenclatura segue a convenção EN-código / pt-BR-comentários, e os testes
passam (2 suítes, 6 testes verdes). Não há problemas críticos nem violações de arquitetura. A ressalva
principal é cobertura de testes incompleta frente aos cenários da spec (locação não exercitada via
entidade, compatibilidade não testada diretamente no serviço) e uma falha de formatação Prettier que
reprova o gate local. Nada bloqueante; ajustes antes do commit/PR.

## Arquivos Revisados

| Arquivo                                         | Status       | Problemas            |
| ----------------------------------------------- | ------------ | -------------------- |
| `domain/value-objects/stub-geometry.vo.ts`      | ⚠️ Problemas | 1 minor (formatação) |
| `domain/services/stub-location.service.ts`      | ✅ Ok        | 0                    |
| `domain/services/stub-location.service.spec.ts` | ✅ Ok        | 0                    |
| `domain/entities/stub-spec.entity.ts`           | ⚠️ Problemas | 2 major              |
| `domain/entities/stub-spec.entity.spec.ts`      | ✅ Ok        | 0                    |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

- **`stub-spec.entity.ts:5-8` — `StubCompatibility` sem semântica de "ausência ≠ zero" nem invariante
  min ≤ max.** A faixa de compatibilidade é `{ minSection: number; maxSection: number }`, ambos
  obrigatórios e não validados. Dois riscos:
  1. A spec exige distinguir ausência de zero (Requirement "Representação da geometria…" e
     "Compatibilidade…"). Hoje, se a faixa não for conhecida, o único valor representável é `0`/`0` —
     o que `isSectionCompatible` trataria como "só a seção 0 é compatível", um zero silencioso. Para um
     stub sem faixa declarada, `isSectionCompatible` deveria sinalizar ausência (ex.: lançar ou retornar
     um estado "desconhecido"), não aprovar/reprovar silenciosamente.
  2. Nenhuma guarda impede `minSection > maxSection`, que tornaria toda seção incompatível sem erro.
     Correção sugerida — validar a invariante no construtor e tornar a faixa opcional quando legítima:

  ```typescript
  export interface StubCompatibility {
    minSection: number;
    maxSection: number;
  }

  constructor(props: StubSpecProps) {
    if (!props.workId) {
      throw new Error("StubSpec requer workId (catálogo por obra — RN-510)");
    }
    const { minSection, maxSection } = props.compatibility;
    if (minSection > maxSection) {
      throw new Error(
        "StubSpec: minSection não pode ser maior que maxSection",
      );
    }
    // ...
  }
  ```

  Se a faixa puder ser desconhecida no momento da criação (dado ES-A0 pendente de aprovação),
  modele-a como opcional (`compatibility?: StubCompatibility`) e faça `isSectionCompatible` recusar-se a
  decidir sem faixa (ex.: `throw` ou retorno tristate), em vez de usar `0/0`.

- **Cobertura de cenários da spec incompleta (task 1.1 / TDD).** Os cenários normativos das specs delta
  não estão todos exercitados:
  - `stub-location.service.spec.ts` cobre a diagonal (feliz + dados reais BD1), mas **não cobre os casos
    de borda citados na task 1.3**: `x`/`y` zero, negativos e ausentes. A implementação com `** 2` trata
    negativos corretamente (ao quadrado), mas isso precisa de teste de regressão explícito, pois a task
    1.3 pede "casos de borda (zero/negativo/ausente)".
  - A entidade não tem teste que percorra o fluxo "geometria → locação" end-to-end (Scenario "Locação
    consistente topo/base" da spec). Hoje `StubSpec` guarda a `geometry` mas nunca é passada ao
    `StubLocationService` num teste.
  - O Scenario "Combinação inexistente → sinaliza ausência (não zero)" não tem representação no domínio
    nem teste (é, em parte, responsabilidade do repositório/use case dos grupos 3–4, mas o comportamento
    "ausência ≠ zero" na compatibilidade deveria ser testado já aqui).
    Correção sugerida — adicionar ao `stub-location.service.spec.ts`:
  ```typescript
  it("trata coordenadas negativas elevando ao quadrado (√ sempre ≥ 0)", () => {
    const geometry = new StubGeometryVO({
      top: { x: -3, y: -4 },
      base: { x: 0, y: 0 },
    });
    const location = svc.locate(geometry);
    expect(location.top.diagonal).toBeCloseTo(5, 6);
    expect(location.base.diagonal).toBe(0);
  });
  ```

### 🟢 Minor

- **`stub-geometry.vo.ts:24` — formatação Prettier reprova o gate.** `npx nx format:check` acusa este
  arquivo; a assinatura inline do construtor excede o print width e o Prettier a quebraria em várias
  linhas. O `pre-commit` (Prettier `--check`) falharia. Rodar `npx nx format:write` (ou
  `npx prettier --write` no arquivo) antes do commit. É o único arquivo do grupo fora de formatação.

- **`stub-location.service.ts:25` — parâmetro `{ x: number; y: number }` duplica a forma de `Point2D`.**
  `withDiagonal` recebe um literal estrutural em vez de reaproveitar `Point2D` de `@lt/shared-dtos`
  (já importado no VO). Usar `Point2D` como tipo do parâmetro aumenta a coesão semântica e evita
  divergência caso `Point2D` ganhe campos. Puramente cosmético.

- **`stub-spec.entity.ts:30` / `stub-geometry.vo.ts` — campos imutáveis mas objetos internos mutáveis.**
  `readonly` protege a reatribuição das referências, mas `segments`, `geometry.top/base` e
  `compatibility` continuam mutáveis por dentro (ex.: `spec.compatibility.minSection = 9`). Para um VO
  de domínio, considerar `Object.freeze` ou cópia defensiva nos construtores reforçaria a imutabilidade.
  Opcional — não há consumidor mutando hoje.

## ✅ Destaques Positivos

- **Separação de responsabilidades limpa**: VO (dados geométricos) × entidade (identidade + regra de
  compatibilidade) × serviço de domínio (cálculo de locação) bem delimitados, coerentes com a decisão do
  `design.md` de expor a compatibilidade como faixa consultável e desacoplada do cálculo.
- **Domínio puro**: nenhum import de NestJS/Prisma/Roboflow; a única dependência externa é `Point2D` de
  `@lt/shared-dtos`, exatamente o permitido. Aderência total ao ADR 0002.
- **`ausência ≠ zero` no VO**: `StubSegments = Partial<Record<...>>` com teste explícito
  (`segments.C` → `undefined`, não `0`) é a modelagem correta do princípio e está bem comentada ligando
  à Open Question do `design.md` sobre a semântica A–I.
- **Diagonal fiel à spec**: `Math.sqrt(x ** 2 + y ** 2)` é exatamente `√(x²+y²)`, com teste do triângulo
  3-4-5 e teste com os dados reais da aba BD1 — rastreabilidade à fonte ES-A0.
- **Comentários explicam o "porquê"** (rastreio a RN-510, V-106/V-208/V-504, aba BD1, Open Questions),
  não o "o quê". Mensagem de erro em pt-BR com o ID da regra. Descrições de teste em pt-BR citando IDs.
- **`number` no domínio**: coerente com a convenção real do codebase (Decimal só na persistência Prisma),
  correto para um grupo exclusivamente de domínio.

## Conformidade com Padrões

| Padrão                                                               | Status |
| -------------------------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)                                 | ✅     |
| Idioma (código EN / texto pt-BR)                                     | ✅     |
| Regras de domínio (Decimal→number no domínio, ausência≠zero, RN-510) | ⚠️     |
| Clean Code                                                           | ✅     |
| Testes (TDD, cobertura, runners)                                     | ⚠️     |

Notas:

- **Regras de domínio ⚠️**: `number` no domínio está correto; `ausência ≠ zero` está íntegro nos
  segmentos (VO) mas **não** na `StubCompatibility`, onde `0/0` vira um zero silencioso (Major #1).
  RN-510 (`workId` obrigatório) corretamente validado.
- **Testes ⚠️**: runners corretos (Jest `*.spec.ts`), suites passam, mas faltam os casos de borda
  zero/negativo/ausente da task 1.3 e o fluxo geometria→locação via entidade (Major #2).

## Recomendações

Prioridade (resolver antes do commit/PR do grupo):

1. **[Minor, mas bloqueia o gate]** Rodar `npx nx format:write` para formatar `stub-geometry.vo.ts`.
2. **[Major]** Validar a invariante `minSection ≤ maxSection` no construtor de `StubSpec` e decidir a
   modelagem de faixa ausente (opcional + `isSectionCompatible` tristate/throw) para não cair em `0/0`
   silencioso.
3. **[Major]** Acrescentar testes dos casos de borda da locação (zero/negativo/ausente) e um teste que
   percorra `geometry → StubLocationService.locate` partindo de um `StubSpec`.

Opcional (débito baixo): 4. Tipar o parâmetro de `withDiagonal` como `Point2D`. 5. Considerar `Object.freeze`/cópia defensiva nos VOs para imutabilidade real.

## Veredito

**Aprovado com observações.** O domínio de `StubSpec` está arquiteturalmente correto, limpo, bem
nomeado e com testes verdes — sem problemas críticos nem violação de camada/ADR/idioma. Antes de fechar
o grupo (commit por grupo), corrigir: (1) a formatação que reprova o gate local, (2) a invariante/ausência
da faixa de compatibilidade e (3) a cobertura dos casos de borda da locação exigidos pela task 1.3. Com
esses ajustes, o grupo fica pronto para seguir ao Grupo 2 (TowerHeightSpec).
