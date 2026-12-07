import { Point2D } from "@lt/shared-dtos";
import { StubGeometryVO } from "../value-objects/stub-geometry.vo";

export interface StubPointLocation {
  x: number;
  y: number;
  diagonal: number;
}

export interface StubLocation {
  top: StubPointLocation;
  base: StubPointLocation;
}

// Deriva a locação planimétrica do topo e da base do stub a partir da geometria
// armazenada. A distância diagonal é `√(x² + y²)` (mesma convenção da aba BD1
// "LOCAÇÃO TOPO/BASE DOS STUBS").
export class StubLocationService {
  locate(geometry: StubGeometryVO): StubLocation {
    return {
      top: this.withDiagonal(geometry.top),
      base: this.withDiagonal(geometry.base),
    };
  }

  private withDiagonal(point: Point2D): StubPointLocation {
    return {
      x: point.x,
      y: point.y,
      diagonal: Math.sqrt(point.x ** 2 + point.y ** 2),
    };
  }
}
