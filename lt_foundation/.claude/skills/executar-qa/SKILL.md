---
name: executar-qa
description: "QA — valide e estabilize uma change (ou capability) já implementada contra os specs e seus cenários de aceitação: testes de unidade, integração e E2E com a ferramenta de navegador disponível, acessibilidade, responsividade, correção dos bugs na causa raiz e um relatório com evidências. Use quando o usuário pedir para executar QA. Não use para implementar tasks novas (/openspec-apply-change) nem para revisar código (@task-reviewer)."
argument-hint: "--change <change> | --capability <caminho>"
---

# Executar QA

Valida uma change ou capability **já implementada**, do checklist de cenários de aceitação ao relatório com
evidências. **Leia primeiro o [AGENTS.md](../../../AGENTS.md)** — caminhos, Definition of Done e gotchas.

## Escopo

- `--change <change>` → a change em `openspec/changes/<change>/` (specs delta em `specs/`, mais as
  capabilities que ela toca em `openspec/specs/`) e as tasks que a implementaram;
- `--capability <caminho>` → a spec consolidada em `openspec/specs/<caminho>/spec.md`.

Sem argumento, pergunte qual change/capability validar. **Rode QA por change/capability, não por task
isolada.**

## Onde o resultado mora

| Artefato                                  | Caminho                                          |
| ----------------------------------------- | ------------------------------------------------ |
| Relatório (append da rodada nova no topo) | `openspec/changes/<change>/qa/qa.md`             |
| Evidências (saídas de teste, capturas)    | `openspec/changes/<change>/qa/evidencias/`       |
| Template da rodada                        | [references/TEMPLATE.md](references/TEMPLATE.md) |

Nomeie cada evidência como `qa-AAAA-MM-DD-<assunto>.{txt,png}`. A pasta `qa/` é arquivada junto com a change.

## Critério de aprovação

Os critérios de aceitação são os **cenários dos specs** (`#### Scenario:` em cada `## Requirement`) e os
`CA-###` das specs de negócio em `Docs/.specs/`. O QA só está **APROVADO** quando todo cenário foi verificado
e atendido. Bugs encontrados são corrigidos na causa raiz, ganham teste de regressão e a validação é
repetida. Um cenário que **não pôde** ser verificado nunca é PASSOU: marque `🚫 BLOQUEADO` com o motivo.

## Fluxo

1. **Analisar** — leia o `AGENTS.md`, o `proposal.md`/`design.md` da change, os specs envolvidos
   (`openspec/changes/<change>/specs/` e `openspec/specs/`) e as specs de negócio em `Docs/.specs/` quando
   citarem IDs RN/V/CA; monte um checklist com um item por cenário e associe os casos de teste (unit,
   integração, E2E).
   **Conclua quando:** houver um item de verificação e ≥1 teste associado a cada cenário.

2. **Preparar o ambiente** — suba os serviços localmente (monorepo Nx):

   ```bash
   npm run docker:up                        # postgres + minio
   npm run db:generate && npm run db:migrate # prisma
   npx nx run @lt/api:start:dev              # API em http://localhost:3000 (Swagger /api/docs)
   npx nx run @lt/web:start                  # web em http://localhost:4200
   ```

   **Verifique as portas antes de subir**; se ocupadas, escolha outra e registre. Abra a aplicação pela
   ferramenta de navegador (skill `claude-in-chrome` ou Playwright).
   **Conclua quando:** os serviços responderem, a página inicial carregar e portas/processos registrados.

3. **Testar cada fluxo (E2E)** — para cada cenário com interface, execute o caso pela ferramenta de
   navegador e verifique o resultado no estado da aplicação. Diante de comportamento inesperado, investigue
   antes de registrar: estado da UI, console do navegador, requisições/respostas da API e logs do backend
   (Pino). Capture evidência visual em `qa/evidencias/`, marque PASSOU / FALHOU / BLOQUEADO.
   **Conclua quando:** todo cenário com interface tiver resultado e evidência.

4. **Executar os testes automatizados** — rode as suítes que cobrem os cenários:

   ```bash
   npx nx run @lt/api:test                  # Jest (unit + integração via Testcontainers)
   npx nx run @lt/web:test                   # Karma/Jasmine (ng test --no-watch)
   npx nx run @lt/web:e2e                     # Playwright
   npx nx affected -t test --base=origin/main # ou só os projetos afetados pela change
   ```

   Registre comando, resultado e evidência de cada suíte.
   **Conclua quando:** todos os testes associados tiverem rodado ou estiverem explicitamente bloqueados.

5. **Verificar acessibilidade** — em cada tela, pela ferramenta de navegador:
   - [ ] Navegação por teclado (Tab, Enter, Esc)
   - [ ] Elementos interativos com rótulos descritivos
   - [ ] Imagens com `alt` apropriado
   - [ ] Contraste de cores adequado (WCAG 2.1 AA)
   - [ ] Formulários com rótulos associados aos campos
   - [ ] Mensagens de erro claras, acessíveis e em pt-BR

   **Conclua quando:** cada item verificado em cada tela.

6. **Verificar visual e responsividade** — capture as telas principais nos estados vazio, com dados e erro,
   e nos principais breakpoints; salve em `qa/evidencias/` e documente inconsistências (layout Tailwind,
   design tokens).
   **Conclua quando:** estados e breakpoints principais capturados.

7. **Corrigir os bugs encontrados** — para cada bug:
   - localize e corrija a **causa raiz**, sem mascarar o sintoma;
   - crie um teste de regressão que **falhe sem a correção**;
   - registre no `qa.md` o status, a correção e o teste criado;
   - se a correção exigir mudar spec, `design.md` ou escopo, **pare e peça decisão ao usuário**.

   **Conclua quando:** cada bug tiver correção e teste de regressão, ou estiver bloqueado por decisão.

8. **Revalidar** — repita os fluxos que falharam, rode os testes de regressão e o gate da Definition of Done
   do `AGENTS.md` (`npm run gate`, ou `npm run db:generate` + `npx nx format:check` +
   `npx nx run-many -t lint test build`). Se algo falhar, volte ao passo 7.
   **Conclua quando:** todos os cenários PASSOU ou BLOQUEADO, sem bug não resolvido.

9. **Reportar** — acrescente a rodada no topo de `openspec/changes/<change>/qa/qa.md` seguindo
   [references/TEMPLATE.md](references/TEMPLATE.md), com bugs corrigidos, testes de regressão e evidências.
   **Conclua quando:** a rodada estiver escrita conforme o template.

10. **Encerrar o ambiente** — desligue os serviços que **esta execução** subiu (`npm run docker:down` e os
    processos de dev), de forma graciosa, e confirme que portas, bancos temporários e containers foram
    liberados. Não encerre processos de outra worktree nem do usuário. Faça essa limpeza também se o QA for
    interrompido, bloqueado ou reprovado.
