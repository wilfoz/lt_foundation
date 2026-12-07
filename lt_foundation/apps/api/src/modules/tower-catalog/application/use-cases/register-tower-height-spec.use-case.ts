import { BadRequestException, Injectable } from "@nestjs/common";
import { TowerHeightSpec } from "../../domain/entities/tower-height-spec.entity";
import { MastCompositionVO } from "../../domain/value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../../domain/value-objects/theoretical-stay-location.vo";
import { TowerHeightSpecRepository } from "../ports/tower-height-spec.repository";
import { ParsedRecord, TowerHeightSpecPayload } from "../ports/parsed-record";

// Registra a formação de alturas no catálogo da obra a partir de um ParsedRecord já
// aprovado na validação humana. Nenhum dado extraído por IA persiste sem aprovação
// (RN-207/ADR 0004); o seed A/B/C/D/H/L da prancha ES-A1 é THEORETICAL (RN-208/209).
@Injectable()
export class RegisterTowerHeightSpecUseCase {
  constructor(private readonly repository: TowerHeightSpecRepository) {}

  async execute(
    record: ParsedRecord<TowerHeightSpecPayload>,
  ): Promise<TowerHeightSpec> {
    if (record.status !== "APPROVED") {
      throw new BadRequestException(
        `Registro não aprovado (${record.status}): formação de alturas só persiste após aprovação humana (RN-207/ADR 0004).`,
      );
    }

    const { payload } = record;
    const spec = new TowerHeightSpec({
      workId: payload.workId,
      towerType: payload.towerType,
      totalHeight: payload.totalHeight,
      composition: new MastCompositionVO({
        modules: payload.composition.modules,
      }),
      stayLocation: payload.stayLocation
        ? new TheoreticalStayLocationVO(payload.stayLocation)
        : undefined,
    });

    return this.repository.save(spec);
  }
}
