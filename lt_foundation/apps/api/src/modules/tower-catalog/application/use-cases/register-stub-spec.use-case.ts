import { BadRequestException, Injectable } from "@nestjs/common";
import { StubSpec } from "../../domain/entities/stub-spec.entity";
import { StubGeometryVO } from "../../domain/value-objects/stub-geometry.vo";
import { StubSpecRepository } from "../ports/stub-spec.repository";
import { ParsedRecord, StubSpecPayload } from "../ports/parsed-record";

// Registra a geometria do stub no catálogo da obra a partir de um ParsedRecord já
// aprovado na validação humana. Nenhum dado extraído por IA persiste sem aprovação
// (RN-207/ADR 0004); o seed teórico vem da prancha ES-A0 (RN-220).
@Injectable()
export class RegisterStubSpecUseCase {
  constructor(private readonly repository: StubSpecRepository) {}

  async execute(record: ParsedRecord<StubSpecPayload>): Promise<StubSpec> {
    if (record.status !== "APPROVED") {
      throw new BadRequestException(
        `Registro não aprovado (${record.status}): dado de stub só persiste após aprovação humana (RN-207/ADR 0004).`,
      );
    }

    const { payload } = record;
    const spec = new StubSpec({
      workId: payload.workId,
      towerType: payload.towerType,
      extension: payload.extension,
      leg: payload.leg,
      geometry: new StubGeometryVO({
        top: payload.geometry.top,
        base: payload.geometry.base,
        segments: payload.geometry.segments,
      }),
      compatibility: payload.compatibility,
    });

    return this.repository.save(spec);
  }
}
