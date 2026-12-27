import { DocumentClassifierService } from "./document-classifier.service";

describe("DocumentClassifierService (RN-214)", () => {
  const classifier = new DocumentClassifierService();

  it("classifica ES-A0 como STUB_DRAWING", () => {
    const result = classifier.classify(
      "LT-L-GERAL-ES-A0-3134-1_-_N51SL - Stub.PDF",
    );
    expect(result.documentType).toBe("STUB_DRAWING");
  });

  it("classifica ES-A1 como HEIGHT_FORMATION", () => {
    const result = classifier.classify(
      "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas.PDF",
    );
    expect(result.documentType).toBe("HEIGHT_FORMATION");
  });

  it("classifica ES-A2 como HEIGHT_FORMATION", () => {
    expect(
      classifier.classify("LT-L-GERAL-ES-A2-3009-2.PDF").documentType,
    ).toBe("HEIGHT_FORMATION");
  });

  it("classifica FD como FOUNDATION_PLAN", () => {
    const result = classifier.classify(
      "LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf",
    );
    expect(result.documentType).toBe("FOUNDATION_PLAN");
  });

  it("retorna UNKNOWN para filename fora da convenção", () => {
    expect(classifier.classify("documento-qualquer.pdf").documentType).toBe(
      "UNKNOWN",
    );
  });

  it("override manual prevalece sobre o hint do filename", () => {
    const result = classifier.classify(
      "documento-qualquer.pdf",
      "STUB_DRAWING",
    );
    expect(result.documentType).toBe("STUB_DRAWING");
  });

  it("sinaliza V-213 informativo para STUB_DRAWING", () => {
    const result = classifier.classify("LT-L-GERAL-ES-A0-3134-1.PDF");
    expect(result.alerts.some((a) => a.includes("V-213"))).toBe(true);
  });

  it("não sinaliza V-213 para HEIGHT_FORMATION", () => {
    const result = classifier.classify("LT-L-GERAL-ES-A1-3009-1.PDF");
    expect(result.alerts.some((a) => a.includes("V-213"))).toBe(false);
  });
});
