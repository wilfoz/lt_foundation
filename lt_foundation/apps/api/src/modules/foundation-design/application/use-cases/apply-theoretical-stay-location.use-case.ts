import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { TowerRepository } from "../ports/tower.repository";
import { Tower } from "../../domain/entities/tower.entity";
import { ElementId } from "../../domain/entities/tower-element.entity";
import { FindTowerHeightSpecUseCase } from "../../../tower-catalog/application/use-cases/find-tower-height-spec.use-case";

export interface ApplyTheoreticalStayLocationInput {
  // workId é entrada explícita: a Tower não carrega o escopo da obra (ver design.md).
  workId: string;
  towerId: string;
}

// Aplica o seed teórico de locação dos estais (A/B/C/D por altura de torre) obtido
// do tower-catalog (TowerHeightSpec) como ponto de partida da locação estaiada, antes
// do recálculo com campo (RN-208/RN-224). A ausência do seed bloqueia o cálculo que o
// exige — nunca é tratada como distância zero (RN-006). O seed fica marcado THEORETICAL
// e não substitui a locação de campo (RN-209/RN-212).
@Injectable()
export class ApplyTheoreticalStayLocationUseCase {
  constructor(
    private readonly towerRepository: TowerRepository,
    private readonly findTowerHeightSpec: FindTowerHeightSpecUseCase,
  ) {}

  async execute(input: ApplyTheoreticalStayLocationInput): Promise<Tower> {
    const tower = await this.towerRepository.findById(input.towerId);
    if (!tower) {
      throw new NotFoundException(`Tower ${input.towerId} not found`);
    }
    if (!tower.isGuyed()) {
      throw new BadRequestException(
        "Seed teórico de estai aplica-se apenas a torre estaiada.",
      );
    }

    const spec = await this.findTowerHeightSpec.execute({
      workId: input.workId,
      towerType: tower.type,
      totalHeight: tower.Hu,
    });

    if (!spec || !spec.hasStayLocation()) {
      // Ausência ≠ zero (RN-006): bloqueia o cálculo que exige o seed teórico.
      throw new BadRequestException(
        `Seed teórico de locação ausente para (${input.workId}, ${tower.type}, ${tower.Hu}). ` +
          "Cadastre a formação de alturas no catálogo da obra antes do cálculo. (RN-006/RN-208)",
      );
    }

    const seed = spec.theoreticalStayLocation();
    const distanceByElement: Partial<Record<ElementId, number>> = {
      A: seed.a,
      B: seed.b,
      C: seed.c,
      D: seed.d,
    };

    for (const [elementId, distance] of Object.entries(distanceByElement)) {
      const element = tower.getElement(elementId as ElementId);
      if (!element || distance == null) continue;
      // Semeia a distância teórica; o recálculo com campo (RECALCULATED_WITH_FIELD)
      // a substitui depois. dataSource permanece THEORETICAL até então.
      element.theoreticalData = {
        ...(element.theoreticalData ?? {}),
        distance,
      };
      element.dataSource = "THEORETICAL";
    }

    return this.towerRepository.update(tower);
  }
}
