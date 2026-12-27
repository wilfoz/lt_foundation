import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { DocumentAiPort } from "../../application/ports/document-ai.port";
import {
  OcrSheetExtractionPort,
  ExtractSheetInput,
  ExtractedSheet,
  SheetMetadata,
} from "../../application/ports/ocr-sheet-extraction.port";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
  ExtractedFoundationSheet,
  ExtractedStubRow,
  ExtractedHeightRow,
  ExtractedFoundationRow,
  Measured,
} from "../../application/ports/extracted-sheet";
import {
  groupWordsIntoRows,
  OcrCell,
  OcrRow,
} from "../../domain/services/ocr-grid";

// Converte cada célula numérica em Measured, preservando a confiança do OCR.
// Célula não numérica → undefined (ausência preservada, nunca zero).
function toMeasured(cell: OcrCell | undefined): Measured | undefined {
  if (!cell) return undefined;
  const normalized = cell.text.replace(/\s/g, "").replace(",", ".");
  const value = Number(normalized);
  if (!Number.isFinite(value) || normalized === "") return undefined;
  return { value, confidence: cell.confidence };
}

// Células numéricas de uma linha, na ordem das colunas (x crescente).
function numericCells(row: OcrRow): OcrCell[] {
  return row.cells.filter((c) => toMeasured(c) !== undefined);
}

// Primeira célula puramente textual (rótulo) da linha, se houver.
function firstTextCell(row: OcrRow): OcrCell | undefined {
  return row.cells.find((c) => toMeasured(c) === undefined);
}

// Adapter de extração OCR→campos. Executa OCR no documento inteiro (sem Roboflow,
// fallback V-204), agrupa as palavras em linhas/colunas e mapeia para o contrato do
// parser conforme o documentType. A posição exata das colunas por tipo de documento
// é calibrada contra os PDFs reais na QA (ver design.md — Open Questions / tarefa
// de integração). Os invariantes garantidos aqui são: confiança por valor (RN-205)
// e ausência preservada (campo não lido ≠ zero).
@Injectable()
export class OcrSheetExtractionAdapter extends OcrSheetExtractionPort {
  constructor(private readonly ocr: DocumentAiPort) {
    super();
  }

  async extract(input: ExtractSheetInput): Promise<ExtractedSheet> {
    const rows = await this.ocrAllPages(input);

    switch (input.documentType) {
      case "STUB_DRAWING":
        return this.mapStub(rows, input.metadata);
      case "HEIGHT_FORMATION":
        return this.mapHeight(rows, input.metadata);
      case "FOUNDATION_PLAN":
        return this.mapFoundation(rows, input.metadata);
      default:
        throw new UnprocessableEntityException(
          `Extração não suportada para documentType ${input.documentType}.`,
        );
    }
  }

  // OCR de todas as páginas. Falha do serviço de OCR é propagada (o DoctrHttpAdapter
  // lança ServiceUnavailableException) — nunca devolvemos um resultado vazio como
  // sucesso (RN-212, tratado pelo orquestrador).
  private async ocrAllPages(input: ExtractSheetInput): Promise<OcrRow[]> {
    const first = await this.ocr.ocrPage(input.buffer, input.filename, 0);
    const words = [...first.words];
    for (let page = 1; page < first.totalPages; page++) {
      const next = await this.ocr.ocrPage(input.buffer, input.filename, page);
      words.push(...next.words);
    }
    return groupWordsIntoRows(words);
  }

  // ES-A0 (STUB_DRAWING): uma variante por linha com geometria topo/base.
  private mapStub(rows: OcrRow[], meta: SheetMetadata): ExtractedStubSheet {
    const dataRows = rows.filter((r) => numericCells(r).length >= 4);
    const stubRows: ExtractedStubRow[] = dataRows.map((row) => {
      const nums = numericCells(row);
      const label = firstTextCell(row)?.text ?? "";
      return {
        extension: label,
        leg: "",
        top: {
          x: toMeasured(nums[0])!,
          y: toMeasured(nums[1])!,
        },
        base: {
          x: toMeasured(nums[2])!,
          y: toMeasured(nums[3])!,
        },
      };
    });
    return { towerType: meta.towerType, rows: stubRows };
  }

  // ES-A1 (HEIGHT_FORMATION): uma variante por altura + contagem da tabela de
  // locação (V-214). Primeira passada: totalHeight = primeiro numérico da linha.
  private mapHeight(rows: OcrRow[], meta: SheetMetadata): ExtractedHeightSheet {
    const dataRows = rows.filter((r) => numericCells(r).length >= 1);
    const heightRows: ExtractedHeightRow[] = dataRows.map((row) => ({
      totalHeight: toMeasured(numericCells(row)[0])!,
    }));
    // Linhas de locação de estais/mastros: heurística = linhas com >= 4 numéricos
    // (A/B/C/D) — o consumidor usa a contagem para V-214.
    const locationTableRowCount = rows.filter(
      (r) => numericCells(r).length >= 4,
    ).length;
    return {
      towerType: meta.towerType,
      rows: heightRows,
      locationTableRowCount,
    };
  }

  // FD (FOUNDATION_PLAN): uma linha por variante de tamanho. size = rótulo textual
  // da linha; dimensões por posição de coluna. Colunas opcionais ausentes ficam
  // undefined (não viram zero).
  private mapFoundation(
    rows: OcrRow[],
    meta: SheetMetadata,
  ): ExtractedFoundationSheet {
    const f = meta.foundation;
    const dataRows = rows.filter((r) => numericCells(r).length >= 2);
    const foundationRows: ExtractedFoundationRow[] = dataRows.map((row) => {
      const nums = numericCells(row);
      return {
        size: firstTextCell(row)?.text ?? "",
        H: toMeasured(nums[0])!,
        dShaft: toMeasured(nums[1])!,
        dBase: toMeasured(nums[2]),
        hBase: toMeasured(nums[3]),
        hSkirt: toMeasured(nums[4]),
        volExcavation: toMeasured(nums[5]),
        volConcrete: toMeasured(nums[6]),
      };
    });
    return {
      foundationCode: f?.foundationCode ?? "",
      foundationTypeCode: f?.foundationTypeCode ?? "",
      towerType: meta.towerType,
      soilClass: f?.soilClass ?? "",
      projectNumber: f?.projectNumber ?? "",
      rows: foundationRows,
    };
  }
}
