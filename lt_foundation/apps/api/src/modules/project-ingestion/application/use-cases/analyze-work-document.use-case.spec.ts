import { AnalyzeWorkDocumentUseCase } from "./analyze-work-document.use-case";
import { EnqueueParsedRecordUseCase } from "./enqueue-parsed-record.use-case";
import { DocumentClassifierService } from "../../domain/services/document-classifier.service";
import { FilenameMetadataService } from "../../domain/services/filename-metadata.service";
import { EngineeringSheetParser } from "../../domain/services/engineering-sheet.parser";
import { FoundationPlanParser } from "../../domain/services/foundation-plan.parser";
import {
  WorkDocumentPipelinePort,
  WorkDocumentState,
} from "../ports/work-document-pipeline.port";
import {
  OcrSheetExtractionPort,
  ExtractedSheet,
} from "../ports/ocr-sheet-extraction.port";
import { ReviewQueuePort } from "../ports/review-queue.port";

// Pipeline em memória para observar as transições de status.
class FakePipeline extends WorkDocumentPipelinePort {
  constructor(private doc: WorkDocumentState | null) {
    super();
  }
  status = "";
  documentType = "";
  label = "";
  error: string | null = null;
  async load() {
    return this.doc;
  }
  async readFile() {
    return Buffer.from("");
  }
  async setClassification(_id: string, dt: string, label: string) {
    this.documentType = dt;
    this.label = label;
  }
  async markProcessing() {
    this.status = "PROCESSING";
  }
  async markPendingReview() {
    this.status = "PENDING_REVIEW";
  }
  async markFailed(_id: string, msg: string) {
    this.status = "FAILED";
    this.error = msg;
  }
  async markUnknownPending(_id: string, reason: string) {
    this.status = "UPLOADED";
    this.documentType = "UNKNOWN";
    this.error = reason;
  }
}

class FakeExtraction extends OcrSheetExtractionPort {
  constructor(private readonly result: ExtractedSheet | Error) {
    super();
  }
  async extract(): Promise<ExtractedSheet> {
    if (this.result instanceof Error) throw this.result;
    return this.result;
  }
}

const enqueueSpy = jest.fn().mockResolvedValue("ri-1");
const reviewQueue = { enqueue: enqueueSpy } as unknown as ReviewQueuePort;

const heightSheet: ExtractedSheet = {
  towerType: "N51CR",
  rows: [{ totalHeight: { value: 30, confidence: 0.9 } }],
  locationTableRowCount: 0,
};

const build = (doc: WorkDocumentState | null, extraction: FakeExtraction) => {
  const pipeline = new FakePipeline(doc);
  const useCase = new AnalyzeWorkDocumentUseCase(
    pipeline,
    new DocumentClassifierService(),
    new FilenameMetadataService(),
    extraction,
    new EngineeringSheetParser(),
    new FoundationPlanParser(),
    new EnqueueParsedRecordUseCase(reviewQueue),
  );
  return { pipeline, useCase };
};

const esA1Doc: WorkDocumentState = {
  id: "doc-1",
  workId: "work-1",
  fileName: "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas.PDF",
  storageKey: "doc-1.pdf",
  pipelineStatus: "UPLOADED",
};

describe("AnalyzeWorkDocumentUseCase", () => {
  beforeEach(() => jest.clearAllMocks());

  it("ES-A1: classifica, extrai, enfileira e avança para PENDING_REVIEW (RN-221)", async () => {
    const { pipeline, useCase } = build(
      esA1Doc,
      new FakeExtraction(heightSheet),
    );

    await useCase.execute("doc-1");

    expect(pipeline.label).toBe("Composição de Altura - N51CR");
    expect(pipeline.status).toBe("PENDING_REVIEW");
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
  });

  it("UNKNOWN: permanece UPLOADED e não extrai (RN-209/V-203)", async () => {
    const extraction = new FakeExtraction(heightSheet);
    const extractSpy = jest.spyOn(extraction, "extract");
    const { pipeline, useCase } = build(
      { ...esA1Doc, fileName: "documento-qualquer.pdf" },
      extraction,
    );

    await useCase.execute("doc-1");

    expect(pipeline.status).toBe("UPLOADED");
    expect(pipeline.documentType).toBe("UNKNOWN");
    expect(extractSpy).not.toHaveBeenCalled();
    expect(enqueueSpy).not.toHaveBeenCalled();
  });

  it("falha de OCR após 3 tentativas → FAILED com motivo (RN-212)", async () => {
    const { pipeline, useCase } = build(
      esA1Doc,
      new FakeExtraction(new Error("OCR fora do ar")),
    );

    await useCase.execute("doc-1");

    expect(pipeline.status).toBe("FAILED");
    expect(pipeline.error).toContain("OCR fora do ar");
  });

  it("reprocessar após falha transitória conclui em PENDING_REVIEW", async () => {
    // 1ª execução falha; troca-se a extração por uma que funciona e reexecuta-se.
    const failing = new FakeExtraction(new Error("timeout"));
    const { pipeline, useCase } = build(esA1Doc, failing);
    await useCase.execute("doc-1");
    expect(pipeline.status).toBe("FAILED");

    const { pipeline: p2, useCase: u2 } = build(
      esA1Doc,
      new FakeExtraction(heightSheet),
    );
    await u2.execute("doc-1");
    expect(p2.status).toBe("PENDING_REVIEW");
  });
});
