import type {
  StubDrawingParsedData,
  HeightFormationParsedData,
} from "../../../tower-catalog/application/ports/parsed-data";
import {
  ExtractedStubSheet,
  ExtractedHeightSheet,
  Measured,
  StubSegmentLabel,
} from "../../application/ports/extracted-sheet";
import {
  IngestionParsedRecord,
  ParsedField,
} from "../../application/ports/ingestion-parsed-record";
import { EngineeringDocumentType } from "./document-classifier.service";

// Transforma campos extraídos de uma prancha em um ParsedRecord cujo `data` segue o
// contrato do tower-catalog (RN-204/RN-220). Determinístico: uma função pura dos
// campos extraídos. Preserva a confiança por campo (RN-205) em `fields` e a ausência
// de valores (campo não extraído ≠ zero).
export class EngineeringSheetParser {
  parse(
    documentType: EngineeringDocumentType,
    sheet: ExtractedStubSheet | ExtractedHeightSheet,
  ): IngestionParsedRecord {
    if (documentType === "STUB_DRAWING") {
      return this.parseStub(sheet as ExtractedStubSheet);
    }
    if (documentType === "HEIGHT_FORMATION") {
      return this.parseHeight(sheet as ExtractedHeightSheet);
    }
    throw new Error(
      `documentType não suportado por esta capability: ${documentType}`,
    );
  }

  parseStub(sheet: ExtractedStubSheet): IngestionParsedRecord {
    const fields: ParsedField[] = [];
    const variants = sheet.rows.map((row, i) => {
      const prefix = `variants[${i}]`;
      fields.push(
        { key: `${prefix}.geometry.top.x`, confidence: row.top.x.confidence },
        { key: `${prefix}.geometry.top.y`, confidence: row.top.y.confidence },
        { key: `${prefix}.geometry.base.x`, confidence: row.base.x.confidence },
        { key: `${prefix}.geometry.base.y`, confidence: row.base.y.confidence },
      );

      const segments = this.mapSegments(
        row.segments,
        `${prefix}.geometry.segments`,
        fields,
      );
      const compatibility = row.compatibility
        ? this.mapCompatibility(
            row.compatibility,
            `${prefix}.compatibility`,
            fields,
          )
        : undefined;

      return {
        extension: row.extension,
        leg: row.leg,
        geometry: {
          top: { x: row.top.x.value, y: row.top.y.value },
          base: { x: row.base.x.value, y: row.base.y.value },
          ...(segments ? { segments } : {}),
        },
        ...(compatibility ? { compatibility } : {}),
      };
    });

    const data: StubDrawingParsedData = {
      towerType: sheet.towerType,
      variants,
    };
    return { entityType: "TOWER_STUB", data, fields };
  }

  parseHeight(sheet: ExtractedHeightSheet): IngestionParsedRecord {
    const fields: ParsedField[] = [];
    const variants = sheet.rows.map((row, i) => {
      const prefix = `variants[${i}]`;
      fields.push({
        key: `${prefix}.totalHeight`,
        confidence: row.totalHeight.confidence,
      });

      const modules = this.mapModules(
        row.modules,
        `${prefix}.composition.modules`,
        fields,
      );
      const stayLocation = row.stayLocation
        ? this.mapStayLocation(
            row.stayLocation,
            `${prefix}.stayLocation`,
            fields,
          )
        : undefined;

      return {
        totalHeight: row.totalHeight.value,
        composition: modules ? { modules } : {},
        ...(stayLocation ? { stayLocation } : {}),
      };
    });

    const data: HeightFormationParsedData = {
      towerType: sheet.towerType,
      variants,
      locationTableRowCount: sheet.locationTableRowCount,
    };
    return { entityType: "TOWER_HEIGHT", data, fields };
  }

  // ── Private mapping helpers ──────────────────────────────────────────────────

  private mapSegments(
    segments: Partial<Record<StubSegmentLabel, Measured>> | undefined,
    keyPrefix: string,
    fields: ParsedField[],
  ): Partial<Record<StubSegmentLabel, number>> | undefined {
    if (!segments) return undefined;
    const out: Partial<Record<StubSegmentLabel, number>> = {};
    for (const [label, measured] of Object.entries(segments) as [
      StubSegmentLabel,
      Measured,
    ][]) {
      if (!measured) continue;
      out[label] = measured.value;
      fields.push({
        key: `${keyPrefix}.${label}`,
        confidence: measured.confidence,
      });
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }

  private mapCompatibility(
    compatibility: { minSection: Measured; maxSection: Measured },
    keyPrefix: string,
    fields: ParsedField[],
  ): { minSection: number; maxSection: number } {
    fields.push(
      {
        key: `${keyPrefix}.minSection`,
        confidence: compatibility.minSection.confidence,
      },
      {
        key: `${keyPrefix}.maxSection`,
        confidence: compatibility.maxSection.confidence,
      },
    );
    return {
      minSection: compatibility.minSection.value,
      maxSection: compatibility.maxSection.value,
    };
  }

  private mapModules(
    modules: Record<string, Measured> | undefined,
    keyPrefix: string,
    fields: ParsedField[],
  ): Record<string, number> | undefined {
    if (!modules) return undefined;
    const out: Record<string, number> = {};
    for (const [name, measured] of Object.entries(modules)) {
      out[name] = measured.value;
      fields.push({
        key: `${keyPrefix}.${name}`,
        confidence: measured.confidence,
      });
    }
    return out;
  }

  private mapStayLocation(
    stay: ExtractedHeightSheet["rows"][number]["stayLocation"] & object,
    keyPrefix: string,
    fields: ParsedField[],
  ): {
    a: number;
    b: number;
    c: number;
    d: number;
    h: number;
    stayLength: number;
  } {
    const entries = Object.entries(stay) as [string, Measured][];
    for (const [name, measured] of entries) {
      fields.push({
        key: `${keyPrefix}.${name}`,
        confidence: measured.confidence,
      });
    }
    return {
      a: stay.a.value,
      b: stay.b.value,
      c: stay.c.value,
      d: stay.d.value,
      h: stay.h.value,
      stayLength: stay.stayLength.value,
    };
  }
}
