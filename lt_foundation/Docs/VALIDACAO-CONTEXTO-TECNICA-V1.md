# Validação de Contexto — Specs × Artefatos Reais (TECNICA/V1)

**Data:** 2026-12-06
**Fontes validadas:** `C:\Users\wilwa\Desktop\TECNICA\V1`
**Specs validadas:** `Docs/.specs/` (15 arquivos)

Validação das regras das specs contra os artefatos-fonte reais: planilhas BD (motor de cálculo, regras e
reports) e projetos de engenharia (inputs: fundações, estrutura, listas).

---

## 1. Fontes analisadas

| Fonte                                       | Tipo                | Papel                                                                                                                                    |
| ------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `BD - AUTOPORTANTE - 127.11 - R2.xlsx`      | Planilha (16.6 MB)  | Motor de cálculo autoportante: abas `AUT`, `BD1` (stubs), `BD2` (catálogo+volumes), reports `ESC-NIV-TUB` (ENG-104), `ARM-TUB` (ENG-111) |
| `BD - ESTAIADA - 127.11 - R3.xlsx`          | Planilha (6 MB)     | Motor estaiada: `DADOS DE PROJETO` (catálogo mastro), `DADOS DE CONSTRUÇÃO` (geometria de estais), reports `Form.ENG-106/107`            |
| `Projetos/civil/*.pdf` (9)                  | Pranchas FD         | Catálogo físico: SLM, TBE, TE, VE, ARE, TM (mastros/estais N51CR) e TB, BA, SE (pernas N51SL)                                            |
| `Projetos/Estrutura/ES-A0 Stub`             | Prancha             | `STUB_DRAWING` — tabela de cotas do stub (A–I) por EXT/PÉS                                                                               |
| `Projetos/Estrutura/ES-A1 Formação Alturas` | Prancha             | `HEIGHT_FORMATION` — A/B/C/D/H/L por altura de torre                                                                                     |
| `Projetos/Lista de Informações Geotécnicas` | Tabela (678 torres) | `FIELD_SURVEY` — SPT, NA, coords UTM, solo, tipo de fundação por pé                                                                      |
| `Projetos/Lista de Construção`              | Tabela (678+2)      | `TOWER_LIST`/`FOUNDATION_PLAN` — locação, pé ref, ΔH, fundação mastro/estai                                                              |

> As planilhas BD são o **motor real** (VLOOKUP-driven, catálogo → cálculo → report). Os projetos são os
> **inputs de engenharia**. As duas camadas se cruzam exatamente como as specs preveem.

---

## 2. Confirmações (spec ✓ realidade)

| Regra da spec                                                                | Evidência na realidade                                                                                                            | Status                   |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| RN-001 Autoportante = 4 pernas A/B/C/D                                       | Aba `AUT` colunas F/G/H/I = fundação A/B/C/D; `ARM-TUB` "Pés A B C D" + "Pé Ref."                                                 | ✓                        |
| RN-201 Estaiada = 1 MC + 4 estais                                            | Named ranges `MastroCentral` + `EstaiA/B/C/D`; `DADOS DE CONSTRUÇÃO` (mastro + estais)                                            | ✓                        |
| RN-004/RN-114 Mistura de tipos por perna                                     | `AUT` permite fundação distinta por coluna A..D (VLOOKUP independente)                                                            | ✓                        |
| RN-501/RN-502 Catálogo-driven, sem parâmetro livre                           | `AUT`→`VLOOKUP('BD2'…)`; `DADOS DE CONSTRUÇÃO`→`VLOOKUP('DADOS DE PROJETO'…)`. Geometria vem do catálogo                          | ✓                        |
| RN-112/RN-215 Código `{Prefixo}-{TipoTorre}-{Classe}`                        | `TCB-N5SAT-II`, `TSBM-N5SEL-I`, `SM-N51CR-I`, `TBE-N51CR-I`; romano = **classe de solo** (PDFs: I–IV solo, V=rocha)               | ✓                        |
| RN-224 Nomenclatura de fundação **por obra**                                 | Conjunto real (TM/TE/TBE/TB/BA/SE/SLM/ARE/VE/SM/TSBM/TCBM/SPRM/TCB) excede o enum fixo da spec 10                                 | ✓ (confirma a decisão)   |
| RN-402/RN-412 Volumes (escavação, concreto, reaterro, superfície de formas)  | `BD2` e `DADOS DE PROJETO` têm exatamente estas colunas; `VT = Σ parcelas` (`N12=W12+AD12+…`)                                     | ✓                        |
| RN-213 Tangente de estai N5SEL=0.7647 / N5SEM=0.7383                         | `DADOS DE CONSTRUÇÃO`: `IF(B="N5SEL",0.7647,IF(B="N5SEM",0.7383,""))` — idêntico                                                  | ✓ (match exato)          |
| Pipeline de terreno (alfa, anchorOffset, realDistance, cotaPF, elevFixation) | `DADOS DE CONSTRUÇÃO`: Elevação Ponto Fixação, ∆H, `(H−cota)*tangente`, Deflexão. **Origem direta do `stay-geometry.service.ts`** | ✓                        |
| RN-217 Elevação Mastro = 100.200                                             | `G6=100.2` (Elevação Mastro)                                                                                                      | ✓                        |
| RN-218 Qtd armação `ROUND(((Prof−1.1)/0.2)+14,0)`                            | `BD2`: `ROUND(Y12+((D12+I12-0.08-1.1)/0.2),0)`, espaçamento 0.2                                                                   | ✓                        |
| RD-101 Cobrimento 0.08 m                                                     | `BD2` usa `-0.08` nas fórmulas de ferro/perímetro                                                                                 | ✓                        |
| RN-401 Tubulão locado pelo eixo                                              | `BD2` colunas "X-A / Y-B — Centro do Tubulão/Fuste"                                                                               | ✓                        |
| V-016 Emissão bloqueada por validação bloqueante                             | Reports (`ESC-NIV-TUB`, `ENG-106`) dependem de VLOOKUP válido na torre/fundação                                                   | ✓ (mecanismo compatível) |
| RN-214 Classificação por filename `LT-L-GERAL-{Type}-{Sheet}`                | ES-A0=Stub→STUB_DRAWING; ES-A1=Formação→HEIGHT_FORMATION; FD=civil→FOUNDATION_PLAN                                                | ✓ (match exato)          |
| RN-217/RN-219 ES-A0 sem camada de texto (OCR total)                          | Stub é prancha CAD plotada, tabela A–I só por OCR                                                                                 | ✓                        |
| Afloramento mínimo = `protrusion`                                            | `DADOS DE PROJETO` coluna "AFLORAMENTO MÍNIMO" (=0.2)                                                                             | ✓                        |

---

## 3. Divergências (ajustar specs ou confirmar com engenharia)

| #   | Divergência                                   | Spec diz                                                                                                                          | Realidade                                                                                                                                             | Recomendação                                                                                                                                                                                                                                                       |
| --- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | **Famílias de torre diferentes entre fontes** | RN-213 codifica `N5SEL`/`N5SEM`                                                                                                   | Planilhas BD usam `N5SAT/N5SSL/N5SSE` (aut.) e `N5SEL/N5SEM` (est.); **PDFs do projeto usam `N51CR/N51SL/N51AT/N51SP/N51SM/N51A1/N51A2/N51TR/N51TV`** | **Confirmar com você:** as planilhas BD (cabeçalho "127.11 AREIA-JOINVILLE", família N5xxx) e os PDFs `LT-L-MCP-POT` (família N51xx) parecem ser de **projetos/obras distintos**. Definir qual é o conjunto canônico de tipos de torre desta obra antes de modelar |
| D2  | **Enum fixo de fundação (spec 10)**           | `{TM,TBM,TE,TBE,TR,TB,S,BR,SM,SPM,VE,BST}`                                                                                        | Realidade inclui também `SLM, ARE, BA, SE, TSBM, TCBM, SPRM, TCBE`                                                                                    | Remover/deprecar o enum fixo da spec 10; manter apenas RN-224 (catálogo por obra). Já era TODO da spec                                                                                                                                                             |
| D3  | **Sinal do Afloramento**                      | Spec 20 §8: `Afl = Ncc − Nc`; Spec 40/41: `Afl = Nc − Ncc`                                                                        | "Afloramento mínimo" é grandeza positiva (0.2)                                                                                                        | Unificar a convenção de sinal numa única regra e citar o ID                                                                                                                                                                                                        |
| D4  | **Tipo físico VE**                            | Spec 42 (pendente) nomeia VE = "Viga Engastada" / `EmbeddedBeamFoundation`                                                        | Prancha `VE-N51CR-III` = **Viga Pré-Moldada** para estais (haste Incotep, tubo PVC Ø100)                                                              | Escrever a spec 42 a partir da prancha real (dimensões F1/F2/F3, H, X, comprimento de haste)                                                                                                                                                                       |
| D5  | **Nome do bounded context de emissão**        | Specs 05 `spreadsheet-emission`/`EmissionModule`; specs 00/10 `report-emission`/`ReportModule`; pasta real `spreadsheet-emission` | —                                                                                                                                                     | Padronizar para `spreadsheet-emission` (bate com a pasta)                                                                                                                                                                                                          |

---

## 4. Lacunas (realidade tem, specs não cobrem)

| #   | Lacuna                                      | Evidência                                                                                                                                                        | Ação sugerida                                                                             |
| --- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| L1  | **Templates de relatório ENG** não mapeados | Reports reais: **ENG-104** (Locação e Escavação), **ENG-106** (Locação Ponto de Fixação — estai), **ENG-107** (Fundação Estaiada), **ENG-111** (Armação Tubulão) | A spec de emissão deve mapear cada saída XLSX/PDF a um form ENG-### com layout de colunas |
| L2  | **Perfil SPT na sondagem**                  | Lista Geotécnica traz NSPT a cada metro (1.45…15.45), NA, IMP/ROCHA, coords UTM do furo, distância furo↔torre                                                    | Modelo de `survey`/geotécnico deve incluir o perfil SPT, não só cotas/locação             |
| L3  | **Tipos físicos ausentes na taxonomia**     | SLM (Sapata pré-moldada s/ laje — mastro), ARE (Atirantada em Rocha), SE (Sapata Especial), BA (Bloco Ancorado em Rocha)                                         | Incluir na taxonomia do catálogo (spec 55) como exemplos por obra                         |
| L3b | **Parâmetros geotécnicos por classe**       | PDFs trazem coesão, ângulo de atrito, peso específico, tensão admissível, fck por classe de solo (I–V)                                                           | Avaliar se o catálogo deve guardar os parâmetros de solo da prancha                       |
| L4  | **Classe de solo romana + variantes**       | Classes I–V + `IS, IVS, IA, IIA` nas pranchas; V = rocha, SPT-driven                                                                                             | Formalizar o domínio de `soilClass` (enum aberto por obra)                                |
| L5  | **Estrutura de Stub (A–I)**                 | `BD1` "LOCAÇÃO TOPO/BASE DOS STUBS" + prancha ES-A0 tabela A–I por EXT/PÉS                                                                                       | Permite finalmente **definir a entidade `StubSpec`** (hoje TODO)                          |
| L6  | **Formação de Alturas (A/B/C/D/H/L)**       | Prancha ES-A1 + `Form.ENG-106`                                                                                                                                   | Permite **definir `TowerHeightSpec`** (hoje TODO)                                         |

---

## 5. Unknowns das specs resolvidos pela realidade

| Unknown/TODO na spec                         | Valor/estrutura real encontrada                                                                                   |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Afl_min` por tipo (V-015/V-107/V-404/V-414) | "Afloramento mínimo" = **0.2 m** no catálogo do mastro (`DADOS DE PROJETO`); varia por item mas há valor concreto |
| stayTangent/ângulo N5SEL/N5SEM (RN-213)      | **0.7647** / **0.7383** confirmados na planilha (match com código)                                                |
| Catálogo de fundações a popular (TODO)       | FD civil + `BD2`/`DADOS DE PROJETO` trazem dimensões, volumes e armação reais por tipo×classe                     |
| `StubSpec` / `TowerHeightSpec` não definidas | Estruturas reais em `BD1`/ES-A0 (stub A–I) e ES-A1 (A/B/C/D/H/L)                                                  |
| Conjunto de tipos de torre do projeto        | Lista Geotécnica: N51CR/SL/AT/SP/SM/A1/A2/TR/TV (confirmar vs N5xxx — ver D1)                                     |
| Romano = tamanho vs classe (spec 10)         | **Classe de solo** (RN-215 correto); spec 10 trata como "tamanho" → corrigir                                      |
| Cota PC = 100.0 (RD-105)                     | Confirmado: piquete central cota 100.00 m; ΔH medido contra ela (Lista de Construção)                             |
| Espaçamento de espira do tubulão             | 0.20 m (confirmado em `BD2`)                                                                                      |

---

## 6. Ações recomendadas

**Antes de modelar qualquer change, resolver (decisão de engenharia/sua):**

1. **D1 — identidade de projeto/família de torre:** confirmar se as planilhas BD (N5xxx, "127.11") e os PDFs
   `LT-L-MCP-POT` (N51xx) são da mesma obra. Isso define o conjunto canônico de tipos de torre.

**Atualizações de spec (registrar como change de documentação):** 2. Remover o enum fixo de fundação da spec 10 em favor de RN-224 (D2). 3. Unificar a convenção de sinal do Afloramento (D3). 4. Padronizar o nome do contexto de emissão para `spreadsheet-emission` (D5). 5. Mapear os relatórios aos forms **ENG-104/106/107/111** na spec de emissão (L1).

**Changes OpenSpec candidatas (com base real agora disponível):** 6. `definir-stubspec-e-towerheightspec` — modelar as entidades a partir de ES-A0 (stub A–I) e ES-A1 (A/B/C/D/H/L) (L5/L6). 7. `spec-42-fundacao-viga-ve` — escrever a spec 42 a partir da prancha VE real (D4). 8. `survey-perfil-spt` — incluir o perfil SPT/NA/solo no contexto `survey` (L2). 9. `catalogo-fundacoes-por-obra` — popular `foundation-catalog` com os dados reais dos FD + `BD2`/`DADOS DE PROJETO`. 10. `reports-eng-forms` — gerar os XLSX/PDF nos layouts ENG-104/106/107/111.

> Recomendação de sequência: resolver D1 primeiro; depois a limpeza de specs (2–5); então abrir as changes
> 6–10 via `/openspec-propose`, uma por vez, cada uma citando os IDs RN/V/CA correspondentes.
