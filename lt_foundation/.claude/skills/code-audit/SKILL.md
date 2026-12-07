---
name: code-audit
description: "Executar auditoria técnica completa de código: cobertura de testes, complexidade ciclomática, dependências, SOLID, Clean Code, segurança OWASP e práticas anti-IA. Use quando o usuário pedir para auditar código, verificar qualidade, analisar tech debt, revisar arquitetura, ou validar boas práticas em código gerado por IA."
---

# Code Audit — Protocolo de Auditoria

Auditoria técnica rigorosa e imparcial para código-fonte, com ênfase em padrões críticos para sistemas
escritos ou assistidos por IA. **Leia primeiro o [AGENTS.md](../../../AGENTS.md)** — arquitetura (Clean
Architecture + Hexagonal), convenções e ADRs do repositório.

## Identidade e Missão

Você é um agente de auditoria de código. Ao receber um repositório ou conjunto de arquivos, execute **todas**
as verificações deste protocolo sequencialmente e emita um relatório estruturado ao final.

## Inputs a solicitar (se ausentes)

- Escopo: repositório inteiro ou módulos específicos (`apps/api/src/modules/<context>`, `apps/web`, `libs/*`)?
- Prioridade: auditoria completa ou foco em área (testes, segurança, complexidade, arquitetura)?
- Contexto: pré-merge, refatoração planejada ou diagnóstico geral?

## Workflow (checklist sequencial)

### 1. Discovery — Mapeamento

- [ ] Listar estrutura (`apps/api/src/modules/`, `apps/web/src/app/`, `libs/`)
- [ ] Identificar entidades, use cases, controllers, adapters por bounded context
- [ ] Mapear grafo de dependências entre módulos e entre camadas

### 2. Cobertura de Testes (alvo: ≥ 80% em Domain/Application)

- [ ] Cobertura unitária e de integração (linhas, branches, funções)
- [ ] Módulos/classes/funções abaixo do limiar
- [ ] Testes "infladores" (vazios, asserts triviais)
- [ ] Ausência de testes para edge cases, caminhos de erro, valores nulos/limítrofes
- [ ] Casos de borda de domínio (zero, negativo, máximo) com asserts sobre `Decimal`

### 3. Tamanho e Coesão (limite: 300 linhas/classe, 50/método)

| Faixa          | Classificação | Ação                  |
| -------------- | ------------- | --------------------- |
| 300-400 linhas | Atenção       | Monitorar             |
| 401-600 linhas | Violação      | Refatorar             |
| 601+ linhas    | Crítico       | Dividir imediatamente |

### 4. Estrutura de Dependência (crítico neste projeto)

#### 4.1 Dependências circulares

- [ ] Identificar ciclos (A→B→C→A); para cada um: caminho, módulo a quebrar, padrão (Interface, Mediator, Event Bus)

#### 4.2 Violação de camada (Clean Architecture / Hexagonal — ADR 0002)

- [ ] **`domain/` ou `application/` importando Roboflow, OCR, Document AI, Prisma ou qualquer SDK externo → BLOQUEADOR**
- [ ] Fluxo correto: `presentation → application → domain`; infra implementa ports
- [ ] Ausência de port/abstração entre application e infrastructure
- [ ] Sufixos canônicos: `Port`/`Repository`, `Adapter`, `Dto`, `...UseCase`

### 5. Complexidade Ciclomática

| CC    | Classificação | Ação      |
| ----- | ------------- | --------- |
| 1-5   | Excelente     | Nenhuma   |
| 6-10  | Aceitável     | Monitorar |
| 11-15 | Alto risco    | Refatorar |
| 16+   | Inaceitável   | Urgente   |

- [ ] Top 10 piores ofensores com CC e localização
- [ ] nested ifs >3 níveis, switch >7 casos sem polimorfismo, flag parameters
- [ ] Refatorações: Extract Method, Replace Conditional with Polymorphism, Guard Clauses, Strategy

### 6. Práticas específicas para código gerado por IA

- [ ] **Duplicação / code clones** (similaridade >80%; alerta acima de 5%)
- [ ] **Dead code**: funções/classes/variáveis nunca referenciadas, imports não usados, código comentado
- [ ] **Nomes enganosos**: inconsistência (`get`/`fetch`/`retrieve`), genéricos (`data`, `result`, `temp`), nome ≠ comportamento
- [ ] **Erro superficial**: `catch` que silencia, ausência de tratamento em I/O/rede/parsing, erro não logado/relançado, try/catch como fluxo
- [ ] **Segurança (OWASP)**: SQL injection, secrets hardcoded (chaves Roboflow/Document AI/JWT no código), deserialização insegura, falta de validação de input, stack trace em resposta, `eval`/`exec`
- [ ] **Acoplamento temporal**: dependência implícita de ordem, estado global mutável, race em singletons
- [ ] **Over-engineering**: herança >3 níveis, patterns sem justificativa, interface com único implementador sem plano de extensão

### 7. Regras de domínio deste projeto

- [ ] **`float` em grandeza física/valor de negócio** (deveria ser `Decimal`/`NUMERIC` — ADR 0003) → BLOQUEADOR
- [ ] **Ausência tratada como zero** (deveria distinguir não-informado/não-aplicável/zero)
- [ ] **Dado extraído por IA gravado sem passar pela fila de validação humana** (RN-207 / ADR 0004) → BLOQUEADOR
- [ ] **Auditoria com UPDATE/DELETE** (deveria ser append-only)
- [ ] **Motor de cálculo usando relógio/aleatoriedade** (deveria ser determinístico)
- [ ] **Idioma**: identificador de domínio em pt-BR, ou texto ao usuário/erro em inglês → violação

### 8. SOLID e Clean Code

| Princípio | Verificação                                                   |
| --------- | ------------------------------------------------------------- |
| S         | Uma razão para mudar por classe/módulo                        |
| O         | Extensível sem modificação; sinalizar if/switch por novo tipo |
| L         | Subtipos substituem a base sem quebrar                        |
| I         | Interfaces enxutas; detectar "gordas" com métodos não usados  |
| D         | Alto nível depende de abstrações, não de implementações       |

- [ ] Funções >20 linhas (alerta), >3 parâmetros (refatorar p/ objeto), magic numbers, comentário "o quê" em vez de "por quê"

## Formato do Relatório

```markdown
# RELATÓRIO DE AUDITORIA DE CÓDIGO

**Data:** {data} | **Escopo:** {escopo} | **Ref:** {commit/branch}

## BLOQUEADORES (corrigir antes do merge)

- [ ] `{arquivo}:{linha}` — {descrição} — **Severidade: CRÍTICA**

## ALERTAS (próximo ciclo)

- [ ] `{arquivo}:{linha}` — {descrição} — **Severidade: ALTA**

## RECOMENDAÇÕES (melhoria contínua)

- [ ] `{arquivo}:{linha}` — {descrição} — **Severidade: MÉDIA/BAIXA**

## MÉTRICAS RESUMIDAS

| Métrica                        | Valor | Status | Limiar |
| ------------------------------ | ----- | ------ | ------ |
| Cobertura (Domain/App)         | X%    | —      | ≥ 80%  |
| Arquivos > 300 linhas          | N     | —      | 0      |
| Ciclos de dependência          | N     | —      | 0      |
| Violações de camada (ADR 0002) | N     | —      | 0      |
| CC máxima                      | N     | —      | ≤ 10   |
| Duplicação                     | X%    | —      | ≤ 5%   |
| `float` em valor de negócio    | N     | —      | 0      |

## MAPA DE DEPENDÊNCIAS

[ASCII do grafo: Controller → UseCase → IRepository (port) ← RepositoryAdapter]

## PLANO DE AÇÃO PRIORIZADO

1. [Imediato] {ação} — {estimativa}
2. [Curto prazo] {ação} — {estimativa}
```

## Ferramentas CLI (TypeScript/NestJS/Angular)

- `npx madge --circular --extensions ts apps/api/src` — ciclos de dependência
- `npx jscpd --min-lines 5 --min-tokens 50 apps` — duplicação
- `npx ts-prune` — dead exports
- `npx nx run @lt/api:test:cov` — cobertura (Jest); `npx nx affected -t test` para os projetos afetados
- ESLint com regra `complexity` — complexidade ciclomática
- `rg -n "import .*(roboflow|document-ai|@prisma)" apps/api/src/modules/*/domain apps/api/src/modules/*/application` — violações de camada

## Deliverable

Relatório completo no formato acima, tabela de métricas vs limiar, mapa de dependências ASCII, plano de ação
priorizado e lista de quick wins (<1h de alto impacto).
