import { Prisma, TowerHeightSpec as TowerHeightSpecRow } from "@prisma/client";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";
import {
  MastModules,
  MastCompositionVO,
} from "../../domain/value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../../domain/value-objects/theoretical-stay-location.vo";

// Forma dos payloads JSONB (colunas `composition` e `stayLocation`).
interface CompositionJson {
  modules: MastModules;
}

interface StayLocationJson {
  a: number;
  b: number;
  c: number;
  d: number;
  h: number;
  stayLength: number;
}

// Mapa domínio↔Prisma do TowerHeightSpec. `totalHeight` é coluna NUMERIC (Decimal);
// composição do mastro e seed teórico A/B/C/D/H/L ficam em JSONB.
export class TowerHeightSpecMapper {
  static toDomain(row: TowerHeightSpecRow): TowerHeightSpec {
    const composition = row.composition as unknown as CompositionJson;
    const stay = row.stayLocation as unknown as StayLocationJson | null;

    return new TowerHeightSpec({
      workId: row.workId,
      towerType: row.towerType,
      // Decimal → number na fronteira do domínio (o domínio modela grandezas como number).
      totalHeight: row.totalHeight.toNumber(),
      composition: new MastCompositionVO({ modules: composition.modules }),
      stayLocation: stay ? new TheoreticalStayLocationVO(stay) : undefined,
    });
  }

  static toPersistence(
    spec: TowerHeightSpec,
  ): Prisma.TowerHeightSpecUncheckedCreateInput {
    const composition: CompositionJson = {
      modules: spec.composition.modules,
    };

    let stayLocation: Prisma.InputJsonValue | typeof Prisma.JsonNull =
      Prisma.JsonNull;
    if (spec.hasStayLocation()) {
      const stay = spec.theoreticalStayLocation();
      // Persistimos apenas as grandezas; `status` é sempre derivado como THEORETICAL.
      const stayJson: StayLocationJson = {
        a: stay.a,
        b: stay.b,
        c: stay.c,
        d: stay.d,
        h: stay.h,
        stayLength: stay.stayLength,
      };
      stayLocation = stayJson as unknown as Prisma.InputJsonValue;
    }

    return {
      workId: spec.workId,
      towerType: spec.towerType,
      totalHeight: spec.totalHeight,
      composition: composition as unknown as Prisma.InputJsonValue,
      stayLocation,
    };
  }
}
