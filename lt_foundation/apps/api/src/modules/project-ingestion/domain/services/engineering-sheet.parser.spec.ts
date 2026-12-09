import { EngineeringSheetParser } from "./engineering-sheet.parser";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
} from "../../application/ports/extracted-sheet";
import {
  StubDrawingParsedData,
  HeightFormationParsedData,
} from "../../../tower-catalog/application/ports/parsed-data";

const parser = new EngineeringSheetParser();

const m = (value: number, confidence = 0.95) => ({ value, confidence });

describe("EngineeringSheetParser — ES-A0 (STUB_DRAWING)", () => {
  const sheet: ExtractedStubSheet = {
    towerType: "N51SL",
    rows: [
      {
        extension: "0",
        leg: "A",
        top: { x: m(4.69), y: m(3.143) },
        base: { x: m(4.779), y: m(3.202) },
        segments: { A: m(5.584), B: m(3.418) },
        compatibility: { minSection: m(0.3), maxSection: m(0.6) },
      },
      {
        extension: "0",
        leg: "B",
        top: { x: m(4.69), y: m(3.143) },
        base: { x: m(4.779), y: m(3.202) },
        segments: { A: m(5.584) },
      },
    ],
  };

  it("gera um ParsedRecord(TOWER_STUB) com uma variante por (extensão, pé)", () => {
    const record = parser.parseStub(sheet);
    const data = record.data as StubDrawingParsedData;

    expect(record.entityType).toBe("TOWER_STUB");
    expect(data.towerType).toBe("N51SL");
    expect(data.variants).toHaveLength(2);
    expect(data.variants[0]).toMatchObject({ extension: "0", leg: "A" });
    expect(data.variants[0].geometry.top).toEqual({ x: 4.69, y: 3.143 });
    expect(data.variants[0].geometry.segments!.A).toBeCloseTo(5.584, 3);
    expect(data.variants[0].compatibility).toEqual({
      minSection: 0.3,
      maxSection: 0.6,
    });
  });

  it("segmento ausente não vira zero", () => {
    const data = parser.parseStub(sheet).data as StubDrawingParsedData;
    expect(data.variants[1].geometry.segments!.B).toBeUndefined();
    expect(data.variants[1].compatibility).toBeUndefined();
  });

  it("emite confiança por campo (fields) para marcação de needsReview", () => {
    const record = parser.parseStub(sheet);
    const topX = record.fields.find(
      (f) => f.key === "variants[0].geometry.top.x",
    );
    expect(topX?.confidence).toBeCloseTo(0.95, 2);
  });
});

describe("EngineeringSheetParser — ES-A1 (HEIGHT_FORMATION)", () => {
  const sheet: ExtractedHeightSheet = {
    towerType: "N51CR",
    locationTableRowCount: 2,
    rows: [
      {
        totalHeight: m(37.5),
        modules: { "TRONCO SUPERIOR": m(1), "EXTENSAO 4,5m": m(2) },
        stayLocation: {
          a: m(12),
          b: m(9),
          c: m(6),
          d: m(3),
          h: m(39),
          stayLength: m(41),
        },
      },
    ],
  };

  it("gera um ParsedRecord(TOWER_HEIGHT) com uma variante por altura e locationTableRowCount", () => {
    const record = parser.parseHeight(sheet);
    const data = record.data as HeightFormationParsedData;

    expect(record.entityType).toBe("TOWER_HEIGHT");
    expect(data.variants).toHaveLength(1);
    expect(data.variants[0].totalHeight).toBe(37.5);
    expect(data.variants[0].composition.modules).toEqual({
      "TRONCO SUPERIOR": 1,
      "EXTENSAO 4,5m": 2,
    });
    expect(data.variants[0].stayLocation!.a).toBe(12);
    expect(data.locationTableRowCount).toBe(2);
  });

  it("tabela de locação vazia → locationTableRowCount 0 sem fabricar seed (V-214)", () => {
    const empty: ExtractedHeightSheet = {
      towerType: "N51CR",
      locationTableRowCount: 0,
      rows: [{ totalHeight: m(30), modules: { "TRONCO SUPERIOR": m(1) } }],
    };
    const data = parser.parseHeight(empty).data as HeightFormationParsedData;
    expect(data.locationTableRowCount).toBe(0);
    expect(data.variants[0].stayLocation).toBeUndefined();
  });
});

describe("EngineeringSheetParser — seleção por documentType", () => {
  it("recusa documentType não suportado", () => {
    expect(() => parser.parse("UNKNOWN" as never, {} as never)).toThrow(
      /não suportado|not supported/i,
    );
  });
});
