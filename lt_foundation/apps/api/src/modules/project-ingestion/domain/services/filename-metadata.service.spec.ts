import { FilenameMetadataService } from "./filename-metadata.service";

describe("FilenameMetadataService (RN-221/215)", () => {
  const svc = new FilenameMetadataService();

  it("deriva label de FOUNDATION_PLAN (CA-268)", () => {
    expect(
      svc.deriveLabel(
        "FOUNDATION_PLAN",
        "LT-L-GERAL-FD-A1-0101-00_-_TB-N51SL-II.pdf",
      ),
    ).toBe("Fundação TB-N51SL-II");
  });

  it("deriva label de STUB_DRAWING (CA-269)", () => {
    expect(
      svc.deriveLabel(
        "STUB_DRAWING",
        "LT-L-GERAL-ES-A0-3134-1_-_N51SL - Stub.PDF",
      ),
    ).toBe("Projeto de Stub - N51SL");
  });

  it("deriva label de HEIGHT_FORMATION (CA-270)", () => {
    expect(
      svc.deriveLabel(
        "HEIGHT_FORMATION",
        "LT-L-GERAL-ES-A1-3009-1_-_N51CR_-_Formação das Alturas e Locações.PDF",
      ),
    ).toBe("Composição de Altura - N51CR");
  });

  it("label fixo para UNKNOWN", () => {
    expect(svc.deriveLabel("UNKNOWN", "documento-qualquer.pdf")).toBe(
      "Documento não classificado",
    );
  });

  it("extrai os metadados do título de um FD (RN-215)", () => {
    const meta = svc.foundationMeta(
      "LT-L-GERAL-FD-A1-0057-00_-_TBE-N51CR-I.pdf",
    );
    expect(meta).toEqual({
      foundationCode: "TBE-N51CR-I",
      foundationTypeCode: "TBE",
      soilClass: "I",
      projectNumber: "LT-L-GERAL-FD-A1-0057-00",
    });
  });
});
