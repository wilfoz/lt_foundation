import {
  FoundationPlanParser,
  FoundationPlanParseError,
} from "./foundation-plan.parser";
import { ExtractedFoundationSheet } from "../../application/ports/extracted-sheet";
import { FoundationCatalogParsedData as FCData } from "../../application/ports/foundation-catalog-parsed-data";

const m = (value: number, confidence = 0.9) => ({ value, confidence });

const sheet = (nRows: number): ExtractedFoundationSheet => ({
  foundationCode: "TBE-N51CR-I",
  foundationTypeCode: "TBE",
  towerType: "N51CR",
  soilClass: "I",
  projectNumber: "LT-L-GERAL-FD-A1-0057-00",
  rows: Array.from({ length: nRows }, (_, i) => ({
    size: String(i + 1),
    H: m(2.5 + i),
    dShaft: m(0.8),
    // dBase presente só na 2ª linha em diante, para testar ausência.
    dBase: i === 0 ? undefined : m(1.2),
  })),
});

describe("FoundationPlanParser (RN-215/216/224)", () => {
  const parser = new FoundationPlanParser();

  it("gera um ParsedRecord(FOUNDATION_CATALOG) por linha (RN-216)", () => {
    const records = parser.parse(sheet(5));
    expect(records).toHaveLength(5);
    expect(records.every((r) => r.entityType === "FOUNDATION_CATALOG")).toBe(
      true,
    );
    expect(records.map((r) => (r.data as FCData).sourceRowIndex)).toEqual([
      0, 1, 2, 3, 4,
    ]);
  });

  it("compartilha os campos do título e preenche a geometria da linha (RN-215)", () => {
    const data = parser.parse(sheet(2))[0].data as FCData;
    expect(data.foundationTypeCode).toBe("TBE");
    expect(data.towerType).toBe("N51CR");
    expect(data.soilClass).toBe("I");
    expect(data.size).toBe("1");
    expect(data.H).toBe(2.5);
    expect(data.dShaft).toBe(0.8);
  });

  it("preserva dimensão ausente (dBase ausente ≠ zero)", () => {
    const records = parser.parse(sheet(2));
    expect((records[0].data as FCData).dBase).toBeUndefined();
    expect((records[1].data as FCData).dBase).toBe(1.2);
  });

  it("tabela sem linhas sinaliza V-210 e não gera registro", () => {
    expect(() => parser.parse(sheet(0))).toThrow(FoundationPlanParseError);
  });
});
