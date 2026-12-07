import { Injectable } from "@nestjs/common";
import {
  StubSpecPayload,
  TowerHeightSpecPayload,
} from "../ports/parsed-record";
import {
  HeightFormationParsedData,
  StubDrawingParsedData,
} from "../ports/parsed-data";

export interface AssembledHeight {
  payloads: TowerHeightSpecPayload[];
  // Alertas não-bloqueantes acumulados na montagem (ex.: V-214).
  alerts: string[];
}

// Traduz o `ParsedRecord.data` aprovado (shape da ingestão) para os payloads de
// domínio do grupo 3, injetando o `workId` da obra. Mantém o contrato de ingestão
// isolado do domínio e concentra a expansão de variantes (um documento → N specs).
@Injectable()
export class ParsedDataAssembler {
  assembleStub(workId: string, data: StubDrawingParsedData): StubSpecPayload[] {
    return data.variants.map((v) => ({
      workId,
      towerType: data.towerType,
      extension: v.extension,
      leg: v.leg,
      geometry: v.geometry,
      compatibility: v.compatibility,
    }));
  }

  assembleHeight(
    workId: string,
    data: HeightFormationParsedData,
  ): AssembledHeight {
    const alerts: string[] = [];
    // V-214: tabela de locação vazia não vira seed teórico silencioso (ausência ≠ zero).
    const locationEmpty = data.locationTableRowCount === 0;
    if (locationEmpty) {
      alerts.push(
        "V-214: tabela de locação de estais/mastros vazia — exige revisão humana antes de registrar o seed",
      );
    }

    const payloads = data.variants.map((v) => ({
      workId,
      towerType: data.towerType,
      totalHeight: v.totalHeight,
      composition: v.composition,
      stayLocation: locationEmpty ? undefined : v.stayLocation,
    }));

    return { payloads, alerts };
  }
}
