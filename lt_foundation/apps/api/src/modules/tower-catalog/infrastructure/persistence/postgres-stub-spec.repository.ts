import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../../../shared/prisma.service";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import {
  StubSpecKey,
  StubSpecRepository,
} from "../../application/ports/stub-spec.repository";
import { StubSpecMapper } from "./stub-spec.mapper";

// Adapter Prisma/Postgres do StubSpecRepository. `save` faz upsert pela chave de
// negócio (workId, towerType, extension, leg) — registrar de novo a mesma
// combinação atualiza, respeitando a unicidade por obra (RN-510).
@Injectable()
export class PostgresStubSpecRepositoryAdapter extends StubSpecRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async save(spec: StubSpec): Promise<StubSpec> {
    const data = StubSpecMapper.toPersistence(spec);
    const row = await this.prisma.stubSpec.upsert({
      where: {
        workId_towerType_extension_leg: {
          workId: spec.workId,
          towerType: spec.towerType,
          extension: spec.extension,
          leg: spec.leg,
        },
      },
      create: data,
      update: {
        geometry: data.geometry,
        compatibility: data.compatibility,
      },
    });
    return StubSpecMapper.toDomain(row);
  }

  async findByKey(key: StubSpecKey): Promise<StubSpec | null> {
    const row = await this.prisma.stubSpec.findUnique({
      where: {
        workId_towerType_extension_leg: {
          workId: key.workId,
          towerType: key.towerType,
          extension: key.extension,
          leg: key.leg,
        },
      },
    });
    return row ? StubSpecMapper.toDomain(row) : null;
  }

  async findByWork(workId: string): Promise<StubSpec[]> {
    const rows = await this.prisma.stubSpec.findMany({ where: { workId } });
    return rows.map((row) => StubSpecMapper.toDomain(row));
  }
}
