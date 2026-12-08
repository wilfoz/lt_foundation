import { Injectable } from "@nestjs/common";
import { ValidationResultDto } from "@lt/shared-dtos";
import { Tower } from "../../domain/entities/tower.entity";
import { Foundation } from "../../domain/entities/foundation.entity";
import { StubCompatibilityChecker } from "./stub-compatibility.checker";

// Reúne as validações bloqueantes de compatibilidade stub×fundação de uma torre,
// para serem incorporadas ao gate de emissão (V-016). Reavaliadas on-the-fly a
// partir do estado da torre + catálogo (ver design.md — Risks), sem persistir
// resultado nem tornar o ValidationService de domínio assíncrono.
@Injectable()
export class StubCompatibilityValidationService {
  constructor(private readonly checker: StubCompatibilityChecker) {}

  async collect(workId: string, tower: Tower): Promise<ValidationResultDto[]> {
    const results: ValidationResultDto[] = [];

    const items: Array<{ id: string; foundation: Foundation; vid: string }> =
      [];
    if (tower.isSelfSupporting()) {
      for (const leg of tower.legs) {
        if (leg.foundation) {
          items.push({ id: leg.id, foundation: leg.foundation, vid: "V-106" });
        }
      }
    } else {
      for (const el of tower.guyedElements) {
        if (el.id !== "MC" && el.foundation) {
          items.push({ id: el.id, foundation: el.foundation, vid: "V-208" });
        }
      }
    }

    for (const item of items) {
      const compat = await this.checker.check(
        workId,
        tower,
        item.id,
        item.foundation,
      );
      if (compat.blocking) {
        results.push({
          id: item.vid,
          severity: "BLOCKING",
          message: `Perna/elemento ${item.id}: ${
            compat.reason ?? "stub incompatível com a fundação selecionada"
          } (V-504).`,
          elementId: item.id,
        });
      }
    }

    return results;
  }
}
