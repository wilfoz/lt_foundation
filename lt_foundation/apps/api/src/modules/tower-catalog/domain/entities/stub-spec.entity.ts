import { StubGeometryVO } from "../value-objects/stub-geometry.vo";

// Faixa de compatibilidade do stub com a seção/diâmetro da fundação (apoio a
// V-106/V-208/V-504 e RN-406/RN-512).
export interface StubCompatibility {
  minSection: number;
  maxSection: number;
}

export interface StubSpecProps {
  workId: string;
  towerType: string;
  extension: string;
  leg: string;
  geometry: StubGeometryVO;
  // Opcional: a faixa pode ser desconhecida até ser extraída/cadastrada. Ausência ≠
  // seção 0 — nesse caso a compatibilidade não pode ser afirmada (ver isSectionCompatible).
  compatibility?: StubCompatibility;
}

// Geometria tipificada do stub, indexada por (obra, tipo de torre, extensão, pé).
// Catálogo por obra (RN-510): o workId é obrigatório.
export class StubSpec {
  readonly workId: string;
  readonly towerType: string;
  readonly extension: string;
  readonly leg: string;
  readonly geometry: StubGeometryVO;
  readonly compatibility?: StubCompatibility;

  constructor(props: StubSpecProps) {
    if (!props.workId) {
      throw new Error("StubSpec requer workId (catálogo por obra — RN-510)");
    }
    if (!props.towerType || !props.extension || !props.leg) {
      throw new Error(
        "StubSpec requer towerType, extension e leg (chave do catálogo)",
      );
    }
    if (props.compatibility) {
      const { minSection, maxSection } = props.compatibility;
      if (minSection <= 0 || maxSection <= 0) {
        throw new Error(
          "StubSpec: faixa de compatibilidade exige seções positivas",
        );
      }
      if (minSection > maxSection) {
        throw new Error(
          "StubSpec: faixa de compatibilidade inválida (minSection > maxSection)",
        );
      }
    }
    this.workId = props.workId;
    this.towerType = props.towerType;
    this.extension = props.extension;
    this.leg = props.leg;
    this.geometry = props.geometry;
    this.compatibility = props.compatibility;
  }

  // Indica se a faixa de compatibilidade é conhecida. Quando não é, a
  // compatibilidade não pode ser afirmada e exige revisão humana (RN-006).
  hasCompatibilityRange(): boolean {
    return this.compatibility !== undefined;
  }

  // Verdadeiro quando a seção da fundação está dentro da faixa de compatibilidade
  // do stub. Uma seção fora da faixa torna a validação de compatibilidade bloqueante.
  // Lança quando a faixa é desconhecida — a ausência nunca é tratada como "compatível".
  isSectionCompatible(section: number): boolean {
    if (!this.compatibility) {
      throw new Error(
        "StubSpec: faixa de compatibilidade desconhecida — não é possível validar a seção",
      );
    }
    return (
      section >= this.compatibility.minSection &&
      section <= this.compatibility.maxSection
    );
  }
}
