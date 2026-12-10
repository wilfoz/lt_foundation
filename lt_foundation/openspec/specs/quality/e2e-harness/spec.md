# quality/e2e-harness Specification

## Purpose

Define a infraestrutura de testes E2E (Playwright) do `@lt/web`: uma suíte executável que
exercita fluxos críticos no navegador contra a stack real (Docker + API + Web), com sessão
autenticada, dados determinísticos e artefatos de diagnóstico, cobrindo como primeiro fluxo o
painel de validação humana da spec 35 §9.

## Requirements

### Requirement: Suíte E2E executável e descoberta de specs

O sistema SHALL prover uma suíte E2E Playwright para o `@lt/web` executável por
`nx run @lt/web:e2e`, que descobre as specs E2E do projeto e as executa em um navegador
headless por padrão. A execução SHALL falhar quando um cenário E2E falhar e NÃO SHALL
terminar com "No tests found" quando houver specs.

#### Scenario: Alvo e2e executa as specs

- **WHEN** `nx run @lt/web:e2e` é executado com a stack disponível
- **THEN** o Playwright descobre e roda as specs E2E do projeto, reportando passou/falhou por
  cenário — nunca "No tests found"

#### Scenario: Falha de cenário reprova a execução

- **WHEN** um cenário E2E termina com uma asserção não satisfeita
- **THEN** a execução do alvo termina com status de falha, identificando o cenário que falhou

### Requirement: Execução contra a stack real com sessão autenticada

A suíte E2E SHALL rodar contra a aplicação real (Web servido em `:4200`, API em `:3000`,
Postgres + MinIO via Docker) e SHALL estabelecer uma sessão autenticada (login via a API de
autenticação) antes de acessar rotas protegidas. Quando um pré-requisito da stack estiver
indisponível, a suíte SHALL falhar com uma mensagem clara orientando como subir a stack.

#### Scenario: Acesso autenticado a rota protegida

- **WHEN** a suíte autentica um usuário de teste (login pela UI, exercitando `POST
/auth/login`) e navega até a fila
- **THEN** os cenários alcançam `/obras/:id/validacao` (rota protegida) autenticados e operam a
  fila de revisão

#### Scenario: Pré-requisito da stack ausente

- **WHEN** a suíte é iniciada com a API ou o banco indisponíveis
- **THEN** a execução falha com uma mensagem clara indicando o pré-requisito faltante e como
  subir a stack (ex.: `npm run docker:up` + API + seed), em vez de um erro obscuro de conexão

### Requirement: Dados de teste determinísticos para os fluxos

A suíte E2E SHALL garantir dados determinísticos para os fluxos — ao menos uma obra com
`ReviewItem` em status `PENDING` contendo campos `needsReview` — via seed ou preparação no
setup global, de modo que os cenários sejam repetíveis e independentes da ordem de execução.

#### Scenario: Obra com itens pendentes disponível para o fluxo

- **WHEN** a suíte inicia
- **THEN** existe uma obra conhecida com `ReviewItem` `PENDING` previsíveis (tipo de entidade e
  campos determinísticos) que os cenários usam para abrir, corrigir e decidir

### Requirement: Artefatos de diagnóstico em falha

A suíte E2E SHALL produzir artefatos de diagnóstico (ao menos trace e screenshot; vídeo quando
aplicável) quando um cenário falhar, gravados em diretório de saída dedicado e ignorado pelo
versionamento, para apoiar a investigação da falha.

#### Scenario: Trace e screenshot em falha

- **WHEN** um cenário E2E falha
- **THEN** o trace e um screenshot do momento da falha são gravados no diretório de artefatos
  (ex.: `test-results/`), não versionados

### Requirement: E2E desacoplado do gate padrão

O alvo E2E SHALL permanecer fora do gate padrão (`lint`/`test`/`build`), que não SHALL depender
da stack live, para que a verificação offline continue executável sem Docker. O E2E é um alvo
separado, executado deliberadamente quando a stack está disponível.

#### Scenario: Gate offline permanece verde sem a stack

- **WHEN** `npm run gate` é executado sem Docker/stack live
- **THEN** o gate roda `lint`/`test`/`build` dos projetos e passa, sem tentar executar o E2E

### Requirement: Fluxo E2E do painel de validação humana

A suíte E2E SHALL cobrir o fluxo do painel de validação humana da spec 35 §9 ponta a ponta:
abrir um `ReviewItem` da fila, corrigir um campo com justificativa, inspecionar, aprovar um item
válido e rejeitar outro com motivo — observando o resultado no estado da aplicação. Cobre
RN-301..RN-306, V-301..V-303 e CA-350, CA-352..CA-357.

#### Scenario: Abrir, corrigir e aprovar um item

- **WHEN** o usuário abre um item da fila em `/obras/:id/validacao`, corrige um campo
  `needsReview` com justificativa, inspeciona os campos pendentes e confirma a aprovação
- **THEN** o campo passa a exibir o valor corrigido (distinto do valor da IA), o item sai da
  fila de pendentes e fica `APPROVED`

#### Scenario: Rejeitar um item com motivo

- **WHEN** o usuário abre um item e solicita a rejeição informando um motivo não vazio
- **THEN** o item fica `REJECTED` e sai da fila de pendentes; sem motivo, a ação é recusada
  (V-303) e o item permanece revisável

#### Scenario: Aprovação bloqueada com campo não inspecionado

- **WHEN** o usuário tenta aprovar um item que ainda tem campo `needsReview` não inspecionado
- **THEN** o controle de aprovação permanece indisponível (ou a ação é recusada com V-301) e
  nada é persistido no domínio
