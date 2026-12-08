import { Injectable } from "@nestjs/common";
import {
  CheckStubCompatibilityUseCase,
  StubCompatibilityResult,
} from "../../../tower-catalog/application/use-cases/check-stub-compatibility.use-case";
import { Foundation } from "../../domain/entities/foundation.entity";
import { CaissonFoundation } from "../../domain/entities/foundation.entity";
import { FootingFoundation } from "../../domain/entities/foundation.entity";
import { Tower } from "../../domain/entities/tower.entity";

// Verifica a compatibilidade da seção da fundação selecionada com a faixa do stub
// (tower-catalog), reutilizável na seleção (grupo 3) e no gate de emissão (grupo 4).
// Consome apenas o use case exportado do catálogo (ver design.md).
@Injectable()
export class StubCompatibilityChecker {
  constructor(
    private readonly checkStubCompatibility: CheckStubCompatibilityUseCase,
  ) {}

  // Seção comparada contra a faixa do stub: caisson → diâmetro do fuste; sapata →
  // menor dimensão de base (ver design.md — Open Questions). Mesma unidade da faixa.
  sectionOf(foundation: Foundation): number {
    if (foundation instanceof CaissonFoundation) {
      return foundation.geometry.shaftDiameter;
    }
    if (foundation instanceof FootingFoundation) {
      return Math.min(foundation.geometry.length, foundation.geometry.width);
    }
    return 0;
  }

  // Valida a compatibilidade para uma perna/elemento com fundação atribuída.
  check(
    workId: string,
    tower: Tower,
    legOrElementId: string,
    foundation: Foundation,
  ): Promise<StubCompatibilityResult> {
    return this.checkStubCompatibility.execute(
      {
        workId,
        towerType: tower.type,
        extension: String(tower.extension),
        leg: legOrElementId,
      },
      this.sectionOf(foundation),
    );
  }
}
