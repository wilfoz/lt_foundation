import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../../shared/prisma.service";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";
import {
  TowerHeightSpecKey,
  TowerHeightSpecRepository,
} from "../../application/ports/tower-height-spec.repository";
import { TowerHeightSpecMapper } from "./tower-height-spec.mapper";

// Adapter Prisma/Postgres do TowerHeightSpecRepository. `save` faz upsert pela
// chave de negócio (workId, towerType, totalHeight) — unicidade por obra (RN-510).
@Injectable()
export class PostgresTowerHeightSpecRepositoryAdapter extends TowerHeightSpecRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async save(spec: TowerHeightSpec): Promise<TowerHeightSpec> {
    const data = TowerHeightSpecMapper.toPersistence(spec);
    const row = await this.prisma.towerHeightSpec.upsert({
      where: {
        workId_towerType_totalHeight: {
          workId: spec.workId,
          towerType: spec.towerType,
          totalHeight: spec.totalHeight,
        },
      },
      create: data,
      update: {
        composition: data.composition,
        stayLocation: data.stayLocation,
      },
    });
    return TowerHeightSpecMapper.toDomain(row);
  }

  async findByKey(key: TowerHeightSpecKey): Promise<TowerHeightSpec | null> {
    const row = await this.prisma.towerHeightSpec.findUnique({
      where: {
        workId_towerType_totalHeight: {
          workId: key.workId,
          towerType: key.towerType,
          totalHeight: key.totalHeight,
        },
      },
    });
    return row ? TowerHeightSpecMapper.toDomain(row) : null;
  }

  async findByWork(workId: string): Promise<TowerHeightSpec[]> {
    const rows = await this.prisma.towerHeightSpec.findMany({
      where: { workId },
    });
    return rows.map((row) => TowerHeightSpecMapper.toDomain(row));
  }
}
