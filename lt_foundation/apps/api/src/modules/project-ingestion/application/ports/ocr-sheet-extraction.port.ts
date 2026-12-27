import { EngineeringDocumentType } from "../../domain/services/document-classifier.service";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
  ExtractedFoundationSheet,
} from "./extracted-sheet";

export type ExtractedSheet =
  | ExtractedStubSheet
  | ExtractedHeightSheet
  | ExtractedFoundationSheet;

// Metadados do title_block derivados do filename (RN-215/221). Nas pranchas, o
// cabeçalho é majoritariamente vetorial/no nome do arquivo; a tabela é rasterizada
// e é o que o OCR extrai (RN-218/219).
export interface SheetMetadata {
  towerType: string;
  // Presente para FD (FOUNDATION_PLAN).
  foundation?: {
    foundationCode: string;
    foundationTypeCode: string;
    soilClass: string;
    projectNumber: string;
  };
}

export interface ExtractSheetInput {
  buffer: Buffer;
  filename: string;
  // Tipo já classificado (RN-214) — seleciona o mapeamento de campos.
  documentType: EngineeringDocumentType;
  metadata: SheetMetadata;
}

// Port inbound da extração: converte o OCR de uma prancha (documento inteiro, sem
// Roboflow — V-204) nos contratos de entrada do parser, com a confiança por valor
// preservada (RN-205). Falha de OCR é propagada (não devolve contrato vazio como
// sucesso — ver adapter).
export abstract class OcrSheetExtractionPort {
  abstract extract(input: ExtractSheetInput): Promise<ExtractedSheet>;
}
