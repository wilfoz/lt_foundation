import { EngineeringDocumentType } from "./document-classifier.service";

export interface FoundationFilenameMeta {
  foundationCode: string;
  foundationTypeCode: string;
  soilClass: string;
  projectNumber: string;
}

// Deriva metadados do nome do arquivo (RN-215/221). Convenção:
// `LT-L-GERAL-{TypeCode}-{SheetType}-{Number}_-_{suffix}`. O `suffix` traz o
// towerType e, para FD, o foundationCode `{typeCode}-{towerType}-{soilClass}`.
export class FilenameMetadataService {
  // Rótulo legível por documentType (RN-221).
  deriveLabel(documentType: EngineeringDocumentType, filename: string): string {
    const towerType = this.towerType(filename);
    switch (documentType) {
      case "FOUNDATION_PLAN":
        return `Fundação ${this.foundationCode(filename)}`;
      case "STUB_DRAWING":
        return `Projeto de Stub - ${towerType}`;
      case "HEIGHT_FORMATION":
        return `Composição de Altura - ${towerType}`;
      default:
        return "Documento não classificado";
    }
  }

  towerType(filename: string): string {
    const segments = this.segments(filename);
    // Para FD o suffix é o foundationCode (towerType no meio); senão é o towerType.
    const suffix = segments[1] ?? "";
    const firstToken = suffix.split(/[\s]/)[0] ?? "";
    if (firstToken.includes("-")) {
      // foundationCode "TBE-N51CR-I" → towerType é o token do meio.
      const parts = firstToken.split("-");
      return parts[1] ?? firstToken;
    }
    return firstToken;
  }

  foundationMeta(filename: string): FoundationFilenameMeta {
    const segments = this.segments(filename);
    const code = this.foundationCode(filename);
    const parts = code.split("-");
    return {
      foundationCode: code,
      foundationTypeCode: parts[0] ?? "",
      soilClass: parts[2] ?? "",
      projectNumber: segments[0] ?? "",
    };
  }

  private foundationCode(filename: string): string {
    const suffix = this.segments(filename)[1] ?? "";
    return suffix.split(/[\s]/)[0] ?? "";
  }

  private segments(filename: string): string[] {
    const base = filename.replace(/\.[^.]+$/, "");
    return base.split("_-_");
  }
}
