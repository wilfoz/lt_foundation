# Template de Rodada de QA

> Copie o bloco abaixo e acrescente no **topo** de `openspec/changes/<change>/qa/qa.md` (rodada mais recente
> primeiro). Uma rodada por execução de QA.

```markdown
## Rodada QA — AAAA-MM-DD — <change>

**Executor**: executar-qa
**Alvo**: <change | capability>
**Resultado**: APROVADO | REPROVADO | BLOQUEADO
**Ambiente**: API :3000 · Web :4200 · Postgres :5432 · MinIO :9000 (portas efetivas)

### Checklist de cenários

| Cenário (spec)                   | Tipo         | Resultado                            | Evidência                   |
| -------------------------------- | ------------ | ------------------------------------ | --------------------------- |
| <## Requirement › #### Scenario> | unit/int/e2e | ✅ PASSOU / ❌ FALHOU / 🚫 BLOQUEADO | qa-AAAA-MM-DD-<assunto>.png |

### Testes automatizados

| Comando                   | Resultado | Evidência                  |
| ------------------------- | --------- | -------------------------- |
| `npx nx run @lt/api:test` | ✅/❌     | qa-AAAA-MM-DD-api-test.txt |
| `npx nx run @lt/web:test` | ✅/❌     | qa-AAAA-MM-DD-web-test.txt |
| `npx nx run @lt/web:e2e`  | ✅/❌     | qa-AAAA-MM-DD-e2e.txt      |

### Acessibilidade e responsividade

- [ ] Teclado · [ ] Rótulos · [ ] alt · [ ] Contraste (WCAG AA) · [ ] Formulários · [ ] Erros pt-BR
- Breakpoints capturados: mobile / tablet / desktop

### Bugs encontrados e correções

| #   | Descrição | Causa raiz | Correção        | Teste de regressão | Status                |
| --- | --------- | ---------- | --------------- | ------------------ | --------------------- |
| 1   |           |            | `arquivo:linha` | `*.spec.ts`        | corrigido / bloqueado |

### Gate da Definition of Done

- [ ] `npm run db:generate`
- [ ] `npx nx format:check`
- [ ] `npx nx run-many -t lint test build` (ou `npx nx affected -t lint test build`)

### Observações / pendências

- <itens que ficaram bloqueados por decisão do usuário ou dependências externas>
```
