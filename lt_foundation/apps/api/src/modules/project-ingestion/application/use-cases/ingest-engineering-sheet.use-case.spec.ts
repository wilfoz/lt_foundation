import { BadRequestException } from "@nestjs/common";
import { IngestEngineeringSheetUseCase } from "./ingest-engineering-sheet.use-case";
import { DocumentClassifierService } from "../../domain/services/document-classifier.service";
import { EngineeringSheetParser } from "../../domain/services/engineering-sheet.parser";
import { EnqueueParsedRecordUseCase } from "./enqueue-parsed-record.use-case";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
} from "../ports/extracted-sheet";

const enqueue = {
  execute: jest.fn(),
} as unknown as jest.Mocked<EnqueueParsedRecordUseCase>;

const m = (value: number) => ({ value, confidence: 0.95 });

const stubSheet: ExtractedStubSheet = {
  towerType: "N51SL",
  rows: [
    {
      extension: "0",
      leg: "A",
      top: { x: m(4.69), y: m(3.143) },
      base: { x: m(4.779), y: m(3.202) },
      segments: { A: m(5.584) },
    },
  ],
};

const heightSheet: ExtractedHeightSheet = {
  towerType: "N51CR",
  locationTableRowCount: 1,
  rows: [{ totalHeight: m(37.5), modules: { "TRONCO SUPERIOR": m(1) } }],
};

describe("IngestEngineeringSheetUseCase", () => {
  // Classificador e parser reais; apenas o enfileiramento é mockado.
  const useCase = new IngestEngineeringSheetUseCase(
    new DocumentClassifierService(),
    new EngineeringSheetParser(),
    enqueue,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    enqueue.execute.mockResolvedValue("ri-1");
  });

  it("classifica ES-A0, parseia e enfileira TOWER_STUB", async () => {
    const result = await useCase.execute({
      workId: "work-1",
      filename: "LT-L-GERAL-ES-A0-3134-1_-_N51SL - Stub.PDF",
      sheet: stubSheet,
    });

    expect(result.documentType).toBe("STUB_DRAWING");
    expect(result.reviewItemId).toBe("ri-1");
    const arg = enqueue.execute.mock.calls[0][0];
    expect(arg.workId).toBe("work-1");
    expect(arg.record.entityType).toBe("TOWER_STUB");
  });

  it("classifica ES-A1, parseia e enfileira TOWER_HEIGHT", async () => {
    const result = await useCase.execute({
      workId: "work-1",
      filename: "LT-L-GERAL-ES-A1-3009-1.PDF",
      sheet: heightSheet,
    });

    expect(result.documentType).toBe("HEIGHT_FORMATION");
    expect(enqueue.execute.mock.calls[0][0].record.entityType).toBe(
      "TOWER_HEIGHT",
    );
  });

  it("aplica override manual quando o filename não classifica", async () => {
    const result = await useCase.execute({
      workId: "work-1",
      filename: "documento.pdf",
      documentTypeOverride: "STUB_DRAWING",
      sheet: stubSheet,
    });
    expect(result.documentType).toBe("STUB_DRAWING");
  });

  it("recusa documento não classificado sem override (RN-214)", async () => {
    await expect(
      useCase.execute({
        workId: "work-1",
        filename: "documento.pdf",
        sheet: stubSheet,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(enqueue.execute).not.toHaveBeenCalled();
  });
});
