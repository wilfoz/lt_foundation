import { OcrSheetExtractionAdapter } from "./ocr-sheet-extraction.adapter";
import {
  DocumentAiPort,
  OcrPageResult,
  OcrWord,
} from "../../application/ports/document-ai.port";
import { ExtractedFoundationSheet } from "../../application/ports/extracted-sheet";
import { SheetMetadata } from "../../application/ports/ocr-sheet-extraction.port";

const word = (
  value: string,
  x: number,
  y: number,
  confidence = 0.9,
): OcrWord => ({ value, confidence, geometry: { x, y, w: 0.05, h: 0.02 } });

class FakeOcr extends DocumentAiPort {
  constructor(private readonly page: OcrPageResult | Error) {
    super();
  }
  async ocrPage(): Promise<OcrPageResult> {
    if (this.page instanceof Error) throw this.page;
    return this.page;
  }
  async ocrRegion(): Promise<never> {
    throw new Error("não usado");
  }
}

const fdMeta: SheetMetadata = {
  towerType: "N51CR",
  foundation: {
    foundationCode: "TBE-N51CR-I",
    foundationTypeCode: "TBE",
    soilClass: "I",
    projectNumber: "LT-L-GERAL-FD-A1-0057-00",
  },
};

describe("OcrSheetExtractionAdapter (FOUNDATION_PLAN)", () => {
  it("mapeia linhas da tabela preservando confiança e metadados do título", async () => {
    const page: OcrPageResult = {
      page: 0,
      totalPages: 1,
      words: [
        // Linha 1 (y≈0.3): size "I", H=2,5 (conf 0.42), dShaft=0,80
        word("I", 0.1, 0.3),
        word("2,5", 0.3, 0.3, 0.42),
        word("0,80", 0.5, 0.3),
        // Linha 2 (y≈0.4): size "II", H=3,0, dShaft=0,90, dBase=1,20
        word("II", 0.1, 0.4),
        word("3,0", 0.3, 0.4),
        word("0,90", 0.5, 0.4),
        word("1,20", 0.7, 0.4),
      ],
    };
    const adapter = new OcrSheetExtractionAdapter(new FakeOcr(page));

    const sheet = (await adapter.extract({
      buffer: Buffer.from(""),
      filename: "LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf",
      documentType: "FOUNDATION_PLAN",
      metadata: fdMeta,
    })) as ExtractedFoundationSheet;

    expect(sheet.foundationTypeCode).toBe("TBE");
    expect(sheet.soilClass).toBe("I");
    expect(sheet.rows).toHaveLength(2);

    // Confiança do OCR preservada por valor (RN-205).
    expect(sheet.rows[0].H).toEqual({ value: 2.5, confidence: 0.42 });

    // Ausência preservada: linha 1 só tem 2 numéricos → dBase ausente (≠ zero).
    expect(sheet.rows[0].dBase).toBeUndefined();
    // Linha 2 tem o 3º numérico → dBase presente.
    expect(sheet.rows[1].dBase).toEqual({ value: 1.2, confidence: 0.9 });
  });

  it("propaga falha do OCR em vez de devolver contrato vazio (RN-212)", async () => {
    const adapter = new OcrSheetExtractionAdapter(
      new FakeOcr(new Error("OCR fora do ar")),
    );

    await expect(
      adapter.extract({
        buffer: Buffer.from(""),
        filename: "LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf",
        documentType: "FOUNDATION_PLAN",
        metadata: fdMeta,
      }),
    ).rejects.toThrow("OCR fora do ar");
  });
});
