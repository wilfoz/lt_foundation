# Review do Grupo 2 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-06
**Status**: Aprovado com observações

## Resumo

O Grupo 2 (tasks 2.1–2.3) entrega o núcleo de domínio de `TowerHeightSpec` no bounded context
`tower-catalog`: o tipo `LocationStatus` (`THEORETICAL` | `RECALCULATED_WITH_FIELD`), o value object
`MastCompositionVO` (composição do mastro por altura, mapa aberto de módulos), o value object
`TheoreticalStayLocationVO` (seed A/B/C/D/H/L, sempre `THEORETICAL`) e a entidade `TowerHeightSpec`
(indexada por `workId/towerType/totalHeight`). Tudo acompanhado de testes Jest.

A qualidade é boa e consistente com o padrão aprovado no Grupo 1: domínio puro (sem framework/SDK/Prisma,
sem `any`), invariantes no construtor (`workId` obrigatório, `totalHeight > 0`), ausência tratada
explicitamente (`stayLocation` ausente lança via `theoreticalStayLocation()`, nunca vira locação válida),
VOs `readonly`, e idioma correto (código EN, comentários/testes pt-BR). As 3 suítes de `tower-catalog`
passam (18 testes verdes) e o Prettier está limpo nos 5 arquivos do grupo.

Não há problemas críticos nem violações de arquitetura. As ressalvas são de cobertura/invariantes de borda:
`towerType` não é validado contra string vazia (compõe a chave de negócio), e `TheoreticalStayLocationVO`
não guarda positividade de suas grandezas. Nada bloqueante.

## Arquivos Revisados

| Arquivo                                                | Status       | Problemas |
| ------------------------------------------------------ | ------------ | --------- |
| `domain/value-objects/location-status.ts`              | ✅ Ok        | 0         |
| `domain/value-objects/mast-composition.vo.ts`          | ✅ Ok        | 0         |
| `domain/value-objects/theoretical-stay-location.vo.ts` | ⚠️ Problemas | 1 minor   |
| `domain/entities/tower-height-spec.entity.ts`          | ⚠️ Problemas | 1 major   |
| `domain/entities/tower-height-spec.entity.spec.ts`     | ⚠️ Problemas | 1 minor   |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

- **`tower-height-spec.entity.ts:22-36` — `towerType` compõe a chave de negócio mas não é validado contra
  string vazia.** A entidade é indexada por `(workId, towerType, totalHeight)` (comentário na linha 13–14 e
  design.md — "Chave de indexação"). O construtor valida `workId` (RN-510) e `totalHeight > 0`, mas aceita
  `towerType: ""` silenciosamente, o que produziria uma chave de catálogo quebrada/ambígua por obra.
  Para coerência com o tratamento de `workId` (e com o padrão do Grupo 1, que trata ausência explicitamente),
  recomenda-se validar também o `towerType`:

  ```typescript
  if (!props.towerType) {
    throw new Error("TowerHeightSpec requer towerType (chave do catálogo)");
  }
  ```

  Classifiquei como major por afetar a integridade da chave de negócio, não só estética; não é bloqueante
  porque a unicidade/obrigatoriedade final da chave será reforçada no índice do Prisma (task 4.1) e no use
  case (grupo 3). Registrar aqui para não se perder.

### 🟢 Minor

- **`theoretical-stay-location.vo.ts:6-29` — VO sem invariante de positividade das grandezas (A/B/C/D/H/L).**
  A spec exige "comprimentos decimais" e "distinguir ausência de zero". Hoje o VO aceita qualquer `number`,
  inclusive `0`/negativo, para distâncias teóricas que são fisicamente positivas (terreno plano, Tab. Alt.
  Torres). A ausência total do seed já é bem modelada no nível da entidade (campo opcional +
  `theoreticalStayLocation()` que lança), então o risco de "zero silencioso" é baixo; ainda assim, um guarda
  no construtor fecharia a borda e documentaria a intenção:

  ```typescript
  const values = {
    a: params.a,
    b: params.b,
    c: params.c,
    d: params.d,
    h: params.h,
    stayLength: params.stayLength,
  };
  for (const [name, value] of Object.entries(values)) {
    if (value <= 0) {
      throw new Error(
        `TheoreticalStayLocationVO: ${name} deve ser > 0 (locação teórica)`,
      );
    }
  }
  ```

- **`tower-height-spec.entity.spec.ts` / unidades — inconsistência de unidade entre `totalHeight` e o seed.**
  No fixture, `totalHeight: 37.5` (metros) convive com `h: 39000` e demais distâncias em mm. A spec não fixa
  unidade, e os VOs/entidade não a documentam. Não é um bug no código do grupo, mas convém padronizar/anotar
  a unidade (ex.: comentário ou nome do campo) antes do adapter Prisma (grupo 4), para a conversão
  domínio↔persistência não herdar a ambiguidade.

- **Cobertura de borda do `MastCompositionVO` (task 2.1).** Os testes exercitam o caminho feliz
  (`quantityOf` presente) e a ausência (`EXTENSAO` → `undefined`), mas não há caso explícito de composição
  vazia (`new MastCompositionVO({})` → `quantityOf(...)` deve ser `undefined`), que é o comportamento do
  default `?? {}`. Teste rápido de regressão sugerido para blindar o default.

## ✅ Destaques Positivos

- **Ausência ≠ zero bem modelada.** `stayLocation` opcional na entidade + `theoreticalStayLocation()` que
  lança "não aplicável" (linha 44–51) e `hasStayLocation()` evitam o zero silencioso. `MastCompositionVO`
  retorna `undefined` para módulo ausente, nunca `0`. Coberto por testes (linhas 40–44, 57–61).
- **RN-208/RN-209/RN-212 codificadas de forma inequívoca.** `isUsableAsFinalLocation()` retorna sempre
  `false` e `status` do VO é fixo em `THEORETICAL` — o seed nunca é consumível como locação final. Coberto
  pelo teste "seed teórico nunca é a locação final" e pela asserção `status === "THEORETICAL"`.
- **Domínio puro.** Nenhum import de NestJS/Prisma/Roboflow/OCR, nenhum `any`. Invariantes no construtor,
  VOs `readonly`. Padrão idêntico ao Grupo 1 aprovado (entidade valida no construtor, método lança quando o
  dado está ausente).
- **Idioma correto.** Identificadores EN; comentários e `describe`/`it` em pt-BR; fixtures citam dados reais
  da prancha ES-A1 (N51CR) com rastro da fonte.

## Conformidade com Padrões

| Padrão                                                    | Status |
| --------------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)                      | ✅     |
| Idioma (código EN / texto pt-BR)                          | ✅     |
| Regras de domínio (ausência≠zero, RN-208/209/212, RN-510) | ✅     |
| Clean Code                                                | ✅     |
| Testes (TDD, cobertura, runners)                          | ⚠️     |

> Nota sobre Decimal (ADR 0003): o domínio deste contexto usa `number` para grandezas — convenção real já
> adotada e aprovada no Grupo 1 (ver `@lt/shared-dtos Point2D`, `StubGeometryVO`). A obrigação de
> `NUMERIC`/`Decimal` recai sobre a persistência (colunas `NUMERIC`, task 4.1) e os DTOs de fronteira, não
> sobre as entidades puras. Sem divergência a normalizar.

## Recomendações

1. (Major) Validar `towerType` não-vazio no construtor de `TowerHeightSpec` — integridade da chave de
   catálogo, coerente com a validação de `workId`.
2. (Minor) Adicionar guarda de positividade em `TheoreticalStayLocationVO` (A/B/C/D/H/L > 0).
3. (Minor) Padronizar/documentar a unidade das grandezas (metros vs mm) antes do mapper Prisma (grupo 4).
4. (Minor) Acrescentar teste de `MastCompositionVO` com composição vazia.

## Veredito

**Aprovado com observações.** O Grupo 2 cumpre o escopo da spec `tower-height-spec` (composição do mastro
por altura, seed estaiada A/B/C/D/H/L marcado `THEORETICAL`, seed não consumível como locação final, escopo
por obra com `workId` obrigatório, ausência ≠ zero) e mantém o domínio puro e bem testado, consistente com
o padrão do Grupo 1. As 3 suítes de `tower-catalog` passam (18 testes). Os achados major/minor são ajustes
de robustez da chave de negócio e de borda — devem ser resolvidos no mesmo PR, de preferência antes dos
grupos 3–4 que consumirão a chave e a persistência. Pode seguir para o Grupo 3.
