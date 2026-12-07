import { StubGeometryVO } from "../value-objects/stub-geometry.vo";
import { StubLocationService } from "./stub-location.service";

describe("StubLocationService", () => {
  const svc = new StubLocationService();

  it("computa a diagonal do topo e da base = √(x² + y²)", () => {
    const geometry = new StubGeometryVO({
      top: { x: 3, y: 4 },
      base: { x: 6, y: 8 },
    });
    const location = svc.locate(geometry);
    expect(location.top.diagonal).toBeCloseTo(5, 6);
    expect(location.base.diagonal).toBeCloseTo(10, 6);
  });

  it("preserva as coordenadas de topo e base (dados reais BD1)", () => {
    const geometry = new StubGeometryVO({
      top: { x: 4.69, y: 3.143 },
      base: { x: 4.779, y: 3.202 },
    });
    const location = svc.locate(geometry);
    expect(location.top.x).toBeCloseTo(4.69, 4);
    expect(location.base.y).toBeCloseTo(3.202, 4);
    expect(location.top.diagonal).toBeCloseTo(
      Math.sqrt(4.69 ** 2 + 3.143 ** 2),
      6,
    );
  });

  it("diagonal de origem (0,0) é zero", () => {
    const location = svc.locate(
      new StubGeometryVO({ top: { x: 0, y: 0 }, base: { x: 0, y: 0 } }),
    );
    expect(location.top.diagonal).toBe(0);
    expect(location.base.diagonal).toBe(0);
  });

  it("coordenadas negativas produzem diagonal positiva", () => {
    const location = svc.locate(
      new StubGeometryVO({ top: { x: -3, y: -4 }, base: { x: -6, y: -8 } }),
    );
    expect(location.top.diagonal).toBeCloseTo(5, 6);
    expect(location.base.diagonal).toBeCloseTo(10, 6);
  });
});
