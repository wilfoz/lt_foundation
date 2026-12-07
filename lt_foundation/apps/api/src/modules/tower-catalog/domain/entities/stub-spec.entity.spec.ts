import { StubGeometryVO } from "../value-objects/stub-geometry.vo";
import { StubSpec, StubSpecProps } from "./stub-spec.entity";
import { StubLocationService } from "../services/stub-location.service";

describe("StubSpec", () => {
  const geometry = new StubGeometryVO({
    top: { x: 4.69, y: 3.143 },
    base: { x: 4.779, y: 3.202 },
    segments: { A: 5.584, B: 3.418 },
  });

  const make = (overrides: Partial<StubSpecProps> = {}) =>
    new StubSpec({
      workId: "work-1",
      towerType: "N5SSL",
      extension: "0",
      leg: "A",
      geometry,
      compatibility: { minSection: 0.3, maxSection: 0.6 },
      ...overrides,
    });

  it("exige workId (catálogo por obra — RN-510)", () => {
    expect(() => make({ workId: "" })).toThrow(/workId/);
  });

  it("exige towerType/extension/leg (chave do catálogo)", () => {
    expect(() => make({ towerType: "" })).toThrow(/towerType/);
    expect(() => make({ leg: "" })).toThrow(/leg/);
  });

  it("aceita seção dentro da faixa de compatibilidade (V-106)", () => {
    expect(make().isSectionCompatible(0.48)).toBe(true);
  });

  it("rejeita seção fora da faixa de compatibilidade (bloqueante)", () => {
    const spec = make();
    expect(spec.isSectionCompatible(0.8)).toBe(false);
    expect(spec.isSectionCompatible(0.2)).toBe(false);
  });

  it("distingue segmento ausente de zero (ausência ≠ zero)", () => {
    expect(geometry.segments.A).toBeCloseTo(5.584, 3);
    expect(geometry.segments.C).toBeUndefined();
  });

  it("rejeita faixa de compatibilidade inválida (minSection > maxSection)", () => {
    expect(() =>
      make({ compatibility: { minSection: 0.6, maxSection: 0.3 } }),
    ).toThrow(/minSection/);
  });

  it("rejeita faixa com seção não-positiva (ausência ≠ zero)", () => {
    expect(() =>
      make({ compatibility: { minSection: 0, maxSection: 0 } }),
    ).toThrow(/positiv/);
  });

  it("faixa desconhecida não é tratada como compatível (lança)", () => {
    const spec = make({ compatibility: undefined });
    expect(spec.hasCompatibilityRange()).toBe(false);
    expect(() => spec.isSectionCompatible(0.48)).toThrow(/desconhecida/);
  });

  it("locação derivada da geometria da entidade (fluxo entidade → serviço)", () => {
    const location = new StubLocationService().locate(make().geometry);
    expect(location.top.diagonal).toBeCloseTo(
      Math.sqrt(4.69 ** 2 + 3.143 ** 2),
      6,
    );
  });
});
