import { Prisma, StubSpec as StubSpecRow } from "@prisma/client";
import { Point2D } from "@lt/shared-dtos";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import {
  StubGeometryVO,
  StubSegments,
} from "../../domain/value-objects/stub-geometry.vo";

// Forma do payload JSONB da geometria persistida (coluna `geometry`). Reflete o
// StubGeometryVO sem reinterpretar os segmentos A–I declarados na prancha (ES-A0).
interface StubGeometryJson {
  top: Point2D;
  base: Point2D;
  segments: StubSegments;
}

// Mapa domínio↔Prisma do StubSpec. A chave de negócio vive em colunas; a geometria
// e a faixa de compatibilidade ficam em JSONB (decisão de modelagem — payload JSONB).
export class StubSpecMapper {
  static toDomain(row: StubSpecRow): StubSpec {
    const geometry = row.geometry as unknown as StubGeometryJson;
    const compatibility = row.compatibility as unknown as {
      minSection: number;
      maxSection: number;
    } | null;

    return new StubSpec({
      workId: row.workId,
      towerType: row.towerType,
      extension: row.extension,
      leg: row.leg,
      geometry: new StubGeometryVO({
        top: geometry.top,
        base: geometry.base,
        segments: geometry.segments,
      }),
      compatibility: compatibility ?? undefined,
    });
  }

  static toPersistence(spec: StubSpec): Prisma.StubSpecUncheckedCreateInput {
    const geometry: StubGeometryJson = {
      top: spec.geometry.top,
      base: spec.geometry.base,
      segments: spec.geometry.segments,
    };

    return {
      workId: spec.workId,
      towerType: spec.towerType,
      extension: spec.extension,
      leg: spec.leg,
      geometry: geometry as unknown as Prisma.InputJsonValue,
      compatibility: spec.compatibility
        ? (spec.compatibility as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    };
  }
}
