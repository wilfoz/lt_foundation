# Review do Grupo 3 — definir-stubspec-e-towerheightspec

**Revisor**: task-reviewer
**Data**: 2026-12-07
**Status**: Aprovado

## Resumo

O Grupo 3 (tasks 3.1–3.3) entrega a camada de aplicação do bounded context `tower-catalog`: o contrato de
ingestão `ParsedRecord<TPayload>` (status de revisão humana + payloads tipados de stub/height e `entityType`
`TOWER_STUB`/`TOWER_HEIGHT`), os dois outbound ports (`StubSpecRepository`, `TowerHeightSpecRepository` como
`abstract class` + suas chaves de negócio) e os quatro use cases (`RegisterStubSpec`, `FindStubSpec`,
`RegisterTowerHeightSpec`, `FindTowerHeightSpec`), cada um com `*.spec.ts` sobre ports mockados.

A qualidade é alta e consistente com o padrão aprovado nos Grupos 1 e 2. A regra central da change — nada
persiste sem aprovação humana (RN-207/ADR 0004) — está codificada de forma inequívoca nos dois use cases de
registro (guard `status !== "APPROVED"` → `BadRequestException`, `save` nunca chamado) e coberta por testes
positivos e negativos. Os use cases de consulta propagam `null` (ausência ≠ zero, RN-006), também testado. Os
ports são `abstract class` (injetáveis como token NestJS) sem vazar framework para o domínio, e a direção de
dependência `application → domain` é respeitada. As 4 suítes passam (13 testes verdes), Prettier limpo, lint
sem erros.

Não há problemas críticos nem violações de arquitetura/idioma. As ressalvas são de cobertura de borda: o
cenário "tabela de locação vazia → alerta/V-214" (citado na task 5.1, não na 3.x) não é exercitado aqui, e os
use cases de registro não testam diretamente a propagação de erro de invariante da entidade. Nada bloqueante.

## Arquivos Revisados

| Arquivo                                                             | Status | Problemas |
| ------------------------------------------------------------------- | ------ | --------- |
| `application/ports/parsed-record.ts`                                | ✅ Ok  | 0         |
| `application/ports/stub-spec.repository.ts`                         | ✅ Ok  | 0         |
| `application/ports/tower-height-spec.repository.ts`                 | ✅ Ok  | 0         |
| `application/use-cases/register-stub-spec.use-case.ts`              | ✅ Ok  | 0         |
| `application/use-cases/register-stub-spec.use-case.spec.ts`         | ✅ Ok  | 0         |
| `application/use-cases/find-stub-spec.use-case.ts`                  | ✅ Ok  | 0         |
| `application/use-cases/find-stub-spec.use-case.spec.ts`             | ✅ Ok  | 0         |
| `application/use-cases/register-tower-height-spec.use-case.ts`      | ✅ Ok  | 0         |
| `application/use-cases/register-tower-height-spec.use-case.spec.ts` | ✅ Ok  | 0         |
| `application/use-cases/find-tower-height-spec.use-case.ts`          | ✅ Ok  | 0         |
| `application/use-cases/find-tower-height-spec.use-case.spec.ts`     | ✅ Ok  | 0         |

## Problemas Encontrados

### ⛔ Críticos

Nenhum.

### 🟡 Major

Nenhum.

### 🟢 Minor

- **`register-stub-spec.use-case.ts` / `register-tower-height-spec.use-case.ts` — invariantes da entidade não
  exercitadas no nível do use case.** Os use cases delegam a validação da chave e das faixas ao construtor da
  entidade (`StubSpec`/`TowerHeightSpec`, que lançam para `workId`/`towerType`/`extension`/`leg` vazios,
  `totalHeight <= 0` e faixa de compatibilidade inválida). O comportamento está correto e já coberto pelos
  specs de domínio dos Grupos 1–2, mas não há teste no Grupo 3 que confirme que um `ParsedRecord` **aprovado**
  com payload inválido (ex.: `workId: ""`) propaga o erro do domínio **sem** chamar `repository.save`. É um
  caso de borda relevante para a camada de aplicação (aprovado não implica payload íntegro). Teste rápido
  sugerido:

  ```typescript
  it("propaga erro de invariante do domínio sem persistir (payload aprovado mas inválido)", async () => {
    const record = makeRecord({ payload: makePayload({ workId: "" }) });

    await expect(useCase.execute(record)).rejects.toThrow(/RN-510/);
    expect(repo.save).not.toHaveBeenCalled();
  });
  ```

- **Cenário V-214 (tabela de locação vazia → alerta) ausente do grupo.** A spec `tower-height-spec` tem o
  Scenario "Tabela de locação vazia" (0 linhas → alerta, exige revisão antes de registrar). Ele está
  explicitamente alocado à task **5.1** (ingestão), não ao Grupo 3, então **não é uma lacuna deste grupo** —
  registro apenas para rastreabilidade, para que não se perca ao fechar a change. O contrato `ParsedRecord`
  já comporta o caminho (status `PENDING`/`IN_REVIEW` nunca persiste), o que é o suficiente nesta camada.

- **`find-stub-spec` / `find-tower-height-spec` — `findByWork` do port não tem use case nem teste.** Os ports
  expõem `findByWork(workId)` (sensato para o consumo por obra), mas nenhum use case o consome e nenhum teste
  o cobre no Grupo 3. Não é defeito — o método existe para os grupos 4–5 (persistência/ingestão) — mas vale
  confirmar que um `FindStubSpecsByWork`/consulta por obra entrará nos grupos seguintes para o port não ficar
  com superfície não exercitada. Puramente de rastreamento.

## ✅ Destaques Positivos

- **RN-207/ADR 0004 codificada de forma inequívoca e bem testada.** Ambos os use cases de registro barram
  qualquer `status !== "APPROVED"` antes de tocar o repositório, com mensagem pt-BR citando a regra. A
  cobertura é exemplar: `RegisterStubSpec` testa `PENDING` (tipo de erro) **e** `REJECTED` (mensagem via
  `/RN-207/`), ambos asseverando `repo.save` não chamado; `RegisterTowerHeightSpec` testa `IN_REVIEW`. Isso
  cobre o veredito da validação humana em múltiplos estados, exatamente o espírito da task 3.3.
- **Ports como `abstract class`, direção de dependência correta.** `StubSpecRepository`/
  `TowerHeightSpecRepository` são classes abstratas (token de DI NestJS idiomático) que dependem apenas das
  entidades de domínio. Os use cases injetam a abstração via construtor; nenhum import de Prisma/SDK/infra na
  camada de aplicação. Aderência total ao ADR 0002 (Hexagonal — a aplicação conhece só o port).
- **`ParsedRecord<TPayload>` desacopla sem reinterpretar.** O contrato espelha o `ReviewStatus` do contexto de
  validação e usa `entityType` `TOWER_STUB`/`TOWER_HEIGHT` da spec 25, com comentário deixando claro que a
  tradução para o enum físico do Prisma é responsabilidade da ingestão (tasks 5.x). Os payloads reaproveitam
  os tipos de domínio (`StubSegments`, `MastModules`, `StubCompatibility`) em vez de duplicá-los — coesão alta
  e `segments?`/`compatibility?`/`stayLocation?` opcionais preservam ausência ≠ zero no contrato de fronteira.
- **Ausência ≠ zero mantida ponta a ponta.** `FindStubSpec`/`FindTowerHeightSpec` propagam `null` do port sem
  convertê-lo, com teste explícito ("não retorna zero"). `RegisterStubSpec` tem teste dedicado preservando
  `segments.C === undefined` e aceitando `compatibility: undefined` (`hasCompatibilityRange() === false`);
  `RegisterTowerHeightSpec` aceita autoportante sem `stayLocation` (`hasStayLocation() === false`).
- **RN-208/RN-209 reafirmadas na aplicação.** O teste de `RegisterTowerHeightSpec` reexecuta as asserções do
  seed teórico (`status === "THEORETICAL"`, `isUsableAsFinalLocation() === false`) a partir do fluxo de
  registro — rastreabilidade do contrato de ingestão até a regra de domínio.
- **Consistência com Grupos 1–2 e observações incorporadas.** As ressalvas major dos reviews anteriores já
  estão no código consumido aqui: `compatibility` opcional com invariante `minSection ≤ maxSection` e
  positividade (`StubSpec`), `towerType` validado na chave (`TowerHeightSpec`). O Grupo 3 constrói sobre a
  base corrigida, e os fixtures citam dados reais das pranchas (`N5SSL` topo/base de ES-A0; `N51CR`
  A/B/C/D/H/L de ES-A1).
- **Idioma correto.** Identificadores EN; comentários e `describe`/`it` em pt-BR com IDs de regra (RN-220,
  RN-207, RN-208/209, RN-006, RN-510). Sem `any`, sem número mágico, use cases curtos e com verbo.

## Conformidade com Padrões

| Padrão                                                     | Status |
| ---------------------------------------------------------- | ------ |
| Arquitetura (camadas/ports/adapters)                       | ✅     |
| Idioma (código EN / texto pt-BR)                           | ✅     |
| Regras de domínio (ausência≠zero, RN-207/ADR 0004, RN-510) | ✅     |
| Clean Code                                                 | ✅     |
| Testes (TDD, cobertura, runners)                           | ✅     |

Notas:

- **Arquitetura ✅**: ports `abstract class` na `application/`, dependendo só do `domain/`; use cases
  `@Injectable()` injetam a abstração; zero acoplamento a infra/SDK. O único import de framework é
  `@nestjs/common` (`Injectable`, `BadRequestException`) — aceitável na camada de aplicação deste projeto, que
  usa o container do NestJS. A tradução do erro HTTP (`BadRequestException`) na aplicação é um detalhe
  discutível de pureza, mas está alinhada à convenção do codebase e é coberta por teste pelo tipo.
- **Testes ✅**: runner correto (Jest `*.spec.ts`), ports mockados (`jest.Mocked<...>`), sem adapter externo
  real. As 4 suítes passam (13 testes). Cobre registro a partir de aprovado, consulta por chave e rejeição em
  múltiplos estados não-aprovados — os três objetivos das tasks 3.1/3.2/3.3. Minor #1 (invariante via use
  case) é reforço, não lacuna da task.

## Recomendações

Opcional (débito baixo, pode ir no mesmo PR ou nos grupos seguintes):

1. (Minor) Adicionar, em cada use case de registro, um teste de payload aprovado porém inválido confirmando
   que o erro de invariante do domínio propaga e `save` não é chamado.
2. (Rastreamento) Garantir que o Scenario V-214 (tabela vazia) seja coberto na task 5.1 (ingestão) e que
   `findByWork` ganhe consumidor/teste nos grupos 4–5, para o port não ficar com superfície não exercitada.

## Veredito

**Aprovado.** O Grupo 3 cumpre integralmente o escopo das tasks 3.1–3.3: contrato `ParsedRecord` tipado,
ports outbound como `abstract class` e os quatro use cases, com a invariante central da change —
persistência somente após aprovação humana (RN-207/ADR 0004) — codificada e testada em estados positivos e
negativos, além de ausência ≠ zero nas consultas. A camada respeita Clean Architecture/Hexagonal, o idioma, e
é consistente com o padrão aprovado nos Grupos 1 e 2 (cujas ressalvas já foram incorporadas no domínio
consumido). Sem problemas críticos ou major; os achados são min+rastreamento. Pode seguir para o Grupo 4
(persistência Prisma), onde os ports ganham o adapter concreto e `findByWork` deve ser exercitado.
