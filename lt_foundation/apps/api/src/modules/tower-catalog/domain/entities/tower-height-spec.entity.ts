import { MastCompositionVO } from "../value-objects/mast-composition.vo";
import { TheoreticalStayLocationVO } from "../value-objects/theoretical-stay-location.vo";

export interface TowerHeightSpecProps {
  workId: string;
  towerType: string;
  totalHeight: number;
  composition: MastCompositionVO;
  // Somente estaiada: seed teórico A/B/C/D/H/L. Ausente em autoportante.
  stayLocation?: TheoreticalStayLocationVO;
}

// Formação de alturas e locações teóricas por altura de torre, indexada por
// (obra, tipo de torre, altura total). Catálogo por obra (RN-510).
export class TowerHeightSpec {
  readonly workId: string;
  readonly towerType: string;
  readonly totalHeight: number;
  readonly composition: MastCompositionVO;
  readonly stayLocation?: TheoreticalStayLocationVO;

  constructor(props: TowerHeightSpecProps) {
    if (!props.workId) {
      throw new Error(
        "TowerHeightSpec requer workId (catálogo por obra — RN-510)",
      );
    }
    if (!props.towerType) {
      throw new Error("TowerHeightSpec requer towerType (chave do catálogo)");
    }
    if (props.totalHeight <= 0) {
      throw new Error("TowerHeightSpec: altura total deve ser > 0");
    }
    this.workId = props.workId;
    this.towerType = props.towerType;
    this.totalHeight = props.totalHeight;
    this.composition = props.composition;
    this.stayLocation = props.stayLocation;
  }

  hasStayLocation(): boolean {
    return this.stayLocation !== undefined;
  }

  // Seed teórico dos estais (status THEORETICAL). Lança quando ausente (ex.:
  // autoportante) — a ausência nunca é tratada como locação válida (RN-006).
  theoreticalStayLocation(): TheoreticalStayLocationVO {
    if (!this.stayLocation) {
      throw new Error(
        "TowerHeightSpec: sem locação teórica de estais (não aplicável a esta torre)",
      );
    }
    return this.stayLocation;
  }

  // O seed teórico nunca é a locação final: havendo dados de campo, exige-se o
  // recálculo (RECALCULATED_WITH_FIELD) antes da emissão (RN-209/RN-212).
  isUsableAsFinalLocation(): boolean {
    return false;
  }
}
