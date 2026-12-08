# Tasks

> Contexto alvo: `apps/api/src/modules/foundation-design` consumindo o `tower-catalog` **apenas** pelos use
> cases exportados (`FindTowerHeightSpecUseCase`, `CheckStubCompatibilityUseCase`). Grandezas em `number` no
> domínio (ADR 0003); ausência ≠ zero (RN-006); compatibilidade bloqueante participa do gate V-016.
> TDD: a task de teste antecede a de implementação (Red → Green → Refactor).

## 1. Wiring — consumo do tower-catalog

- [ ] 1.1 Importar o `TowerModule` em `foundation-design.module.ts` e disponibilizar
      `FindTowerHeightSpecUseCase`/`CheckStubCompatibilityUseCase` para injeção nos use cases consumidores;
      verificar que a aplicação Nest compila e os providers resolvem (teste de módulo / `nx build`).

## 2. Seed teórico de locação estaiada (capability `stay-location-seed`)

- [ ] 2.1 Escrever testes (ports/use cases do catálogo mockados) do serviço/use case de seed: mapeia
      A/B/C/D/H/L do `TowerHeightSpec` para o `theoreticalData` dos elementos estaiados por
      `(workId, towerType, totalHeight)`; ausência de `TowerHeightSpec` sinaliza bloqueio (nunca zero —
      RN-006). Testes falham sem a implementação.
- [ ] 2.2 Implementar a obtenção do seed teórico via `FindTowerHeightSpecUseCase` e sua aplicação como ponto
      de partida da locação estaiada (`workId` recebido explicitamente do chamador); verificar com 2.1 verde.
- [ ] 2.3 Garantir, por teste, que havendo dados de campo o seed teórico NÃO é usado como locação final
      (exige `RECALCULATED_WITH_FIELD` — RN-209/RN-212, V-018/V-019); verificar com teste de regra.

## 3. Compatibilidade stub×fundação na seleção (capability `stub-foundation-compatibility`)

- [ ] 3.1 Escrever testes de `SelectFoundationForLeg`/`SelectFoundationForElement` (`CheckStubCompatibilityUseCase`
      mockado): seção dentro da faixa é aceita; fora da faixa / stub ausente / faixa desconhecida produz
      resultado **bloqueante**; cobrir o mapeamento da seção da fundação (caisson `shaftDiameter`; footing
      `min(length,width)`). Testes falham sem a implementação.
- [ ] 3.2 Implementar a verificação de compatibilidade na seleção (ambos use cases), computando a seção da
      fundação e registrando o resultado bloqueante (V-106/V-208/V-504, RN-406/RN-512); verificar com 3.1 verde.

## 4. Gate de emissão

- [ ] 4.1 Escrever testes do `ValidationService`: a compatibilidade de stub aparece como validação `BLOCKING`
      e `assertEmissionAllowed` barra a emissão (V-016). Testes falham sem a ligação.
- [ ] 4.2 Incorporar a validação de compatibilidade de stub ao `ValidationService.validate()` (decidir, no
      grupo, entre revalidar on-the-fly consultando o catálogo ou persistir o resultado no elemento — ver
      design.md — Risks); verificar com 4.1 verde.

## 5. Verificação de integração

- [ ] 5.1 Teste de integração ponta a ponta: com o `tower-catalog` populado (`StubSpec`/`TowerHeightSpec`) e
      uma torre estaiada, o seed teórico é aplicado e a seleção com seção fora da faixa gera validação
      bloqueante que barra a emissão; rodar `npm run gate` verde.
- [ ] 5.2 Atualizar o rastro nas specs de negócio (`Docs/.specs/30_ESTAIADAS.md`,
      `50_VALIDACOES_E_ALERTAS.md`, `55_CATALOGO_FUNDACOES.md`) indicando que o consumo do `tower-catalog`
      pelo `foundation-design` (seed teórico + compatibilidade bloqueante) passou a estar definido.

## Workflow follow-up

- Executar `@task-reviewer` ao fim de cada grupo e registrar o veredito em `reviews/`.
- Rodar `/executar-qa --change foundation-design-consome-tower-catalog` antes de propor o archive.
- Sincronizar os specs delta e arquivar via `/openspec-archive-change` com o QA aprovado.
