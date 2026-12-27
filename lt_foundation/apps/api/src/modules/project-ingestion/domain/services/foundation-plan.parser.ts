import {
  ExtractedFoundationSheet,
  ExtractedFoundationRow,
  Measured,
} from "../../application/ports/extracted-sheet";
import {
  IngestionParsedRecord,
  ParsedField,
} from "../../application/ports/ingestion-parsed-record";
import { FoundationCatalogParsedData } from "../../application/ports/foundation-catalog-parsed-data";

// Erro de parse bloqueante (ex.: V-210). O orquestrador transiciona o documento
// para FAILED com esta mensagem.
export class FoundationPlanParseError extends Error {}

// Parser determinístico de FD (FOUNDATION_PLAN): a tabela de dimensões vira N
// ParsedRecord(FOUNDATION_CATALOG), um por variante de tamanho (RN-216). Campos do
// título são compartilhados (RN-215); nomenclatura de tipo por obra, sem enum fixo
// (RN-224); dimensão opcional ausente permanece ausente (nunca zero).
export class FoundationPlanParser {
  parse(sheet: ExtractedFoundationSheet): IngestionParsedRecord[] {
    // V-210 (bloqueante): tabela de dimensões sem linhas → nenhum registro.
    if (sheet.rows.length === 0) {
      throw new FoundationPlanParseError(
        "V-210: tabela de dimensões do FD sem linhas — nenhum registro gerado (bloqueante).",
      );
    }

    return sheet.rows.map((row, index) => this.toRecord(sheet, row, index));
  }

  private toRecord(
    sheet: ExtractedFoundationSheet,
    row: ExtractedFoundationRow,
    index: number,
  ): IngestionParsedRecord {
    const data: FoundationCatalogParsedData = {
      foundationCode: sheet.foundationCode,
      foundationTypeCode: sheet.foundationTypeCode,
      towerType: sheet.towerType,
      soilClass: sheet.soilClass,
      projectNumber: sheet.projectNumber,
      size: row.size,
      sourceRowIndex: index,
      H: row.H.value,
      dShaft: row.dShaft.value,
      dBase: row.dBase?.value,
      hBase: row.hBase?.value,
      hSkirt: row.hSkirt?.value,
      volExcavation: row.volExcavation?.value,
      volConcrete: row.volConcrete?.value,
    };

    const prefix = `rows[${index}]`;
    const fields: ParsedField[] = [];
    const add = (key: string, m: Measured | undefined) => {
      if (m) fields.push({ key: `${prefix}.${key}`, confidence: m.confidence });
    };
    add("H", row.H);
    add("dShaft", row.dShaft);
    add("dBase", row.dBase);
    add("hBase", row.hBase);
    add("hSkirt", row.hSkirt);
    add("volExcavation", row.volExcavation);
    add("volConcrete", row.volConcrete);

    return { entityType: "FOUNDATION_CATALOG", data, fields };
  }
}
