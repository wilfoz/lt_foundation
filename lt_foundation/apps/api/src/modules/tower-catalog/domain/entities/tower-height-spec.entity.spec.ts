import { MastCompositionVO } from "../value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../value-objects/theoretical-stay-location.vo";
import {
  TowerHeightSpec,
  TowerHeightSpecProps,
} from "./tower-height-spec.entity";

describe("TowerHeightSpec", () => {
  // Dados reais da prancha ES-A1 (N51CR, H=37,5 m), em mm.
  const stayLocation = new TheoreticalStayLocationVO({
    a: 49224,
    b: 37316,
    c: 17916,
    d: 9705,
    h: 39000,
    stayLength: 54783,
  });
  const composition = new MastCompositionVO({
    modules: { TRONCO_SUPERIOR: 1, TRONCO_INFERIOR: 1, EXTENSAO_4_5: 2 },
  });

  const make = (overrides: Partial<TowerHeightSpecProps> = {}) =>
    new TowerHeightSpec({
      workId: "work-1",
      towerType: "N5SEL",
      totalHeight: 37.5,
      composition,
      stayLocation,
      ...overrides,
    });

  it("exige workId (catálogo por obra — RN-510)", () => {
    expect(() => make({ workId: "" })).toThrow(/workId/);
  });

  it("rejeita altura total não-positiva", () => {
    expect(() => make({ totalHeight: 0 })).toThrow(/altura/);
  });

  it("rejeita towerType vazio (chave do catálogo)", () => {
    expect(() => make({ towerType: "" })).toThrow(/towerType/);
  });

  it("composição vazia é válida e não inventa módulos", () => {
    const spec = make({ composition: new MastCompositionVO({}) });
    expect(spec.composition.quantityOf("TRONCO_SUPERIOR")).toBeUndefined();
  });

  it("rejeita seed teórico com valor não-positivo", () => {
    expect(
      () =>
        new TheoreticalStayLocationVO({
          a: 0,
          b: 37316,
          c: 17916,
          d: 9705,
          h: 39000,
          stayLength: 54783,
        }),
    ).toThrow(/> 0/);
  });

  it("expõe a composição do mastro por módulo (ausência ≠ zero)", () => {
    const spec = make();
    expect(spec.composition.quantityOf("TRONCO_SUPERIOR")).toBe(1);
    expect(spec.composition.quantityOf("EXTENSAO")).toBeUndefined();
  });

  it("fornece o seed teórico A/B/C/D/H/L marcado THEORETICAL", () => {
    const loc = make().theoreticalStayLocation();
    expect(loc.a).toBeCloseTo(49224, 4);
    expect(loc.stayLength).toBeCloseTo(54783, 4);
    expect(loc.status).toBe("THEORETICAL");
  });

  it("seed teórico nunca é a locação final (exige recálculo com campo)", () => {
    expect(make().isUsableAsFinalLocation()).toBe(false);
  });

  it("torre sem estais não tem locação teórica (lança)", () => {
    const spec = make({ stayLocation: undefined });
    expect(spec.hasStayLocation()).toBe(false);
    expect(() => spec.theoreticalStayLocation()).toThrow(/não aplicável/);
  });
});
