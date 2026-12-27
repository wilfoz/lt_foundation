// documentType semântico das pranchas de engenharia tratadas por esta capability.
// Mantido em nível de aplicação (sem enum no Prisma — ver design.md). Outros tipos
// da spec 25 (CALC_MEMORY, FIELD_SURVEY…) ficam fora do escopo desta change.
export type EngineeringDocumentType =
  | "STUB_DRAWING"
  | "HEIGHT_FORMATION"
  | "FOUNDATION_PLAN"
  | "UNKNOWN";

export interface ClassificationResult {
  documentType: EngineeringDocumentType;
  // Alertas informativos acumulados (ex.: V-213). Não bloqueiam o fluxo.
  alerts: string[];
}

// Convenção de nome: LT-L-GERAL-{TypeCode}-{SheetType}-{Number}... (RN-214).
const FILENAME_PATTERN = /^LT-L-GERAL-([A-Za-z]+)-([A-Za-z]\d+)/i;

// Classifica o documentType semântico a partir do nome do arquivo (RN-214), com
// override manual que prevalece sobre o hint. ES-A0 → STUB_DRAWING; ES-A1/A2 →
// HEIGHT_FORMATION; FD-qualquer → FOUNDATION_PLAN; demais → UNKNOWN.
export class DocumentClassifierService {
  classify(
    filename: string,
    override?: EngineeringDocumentType,
  ): ClassificationResult {
    const documentType = override ?? this.hintFromFilename(filename);
    const alerts: string[] = [];

    if (documentType === "STUB_DRAWING") {
      // ES-A0 é inteiramente rasterizado (RN-217) — OCR total necessário.
      alerts.push(
        "V-213: STUB_DRAWING sem camada de texto — OCR completo necessário (informativo).",
      );
    }

    return { documentType, alerts };
  }

  private hintFromFilename(filename: string): EngineeringDocumentType {
    const match = FILENAME_PATTERN.exec(filename);
    if (!match) return "UNKNOWN";

    const typeCode = match[1].toUpperCase();
    const sheetType = match[2].toUpperCase();

    // FD (prancha de fundação) → FOUNDATION_PLAN, qualquer SheetType (RN-214).
    if (typeCode === "FD") return "FOUNDATION_PLAN";

    if (typeCode !== "ES") return "UNKNOWN";

    if (sheetType === "A0") return "STUB_DRAWING";
    if (sheetType === "A1" || sheetType === "A2") return "HEIGHT_FORMATION";
    return "UNKNOWN";
  }
}
