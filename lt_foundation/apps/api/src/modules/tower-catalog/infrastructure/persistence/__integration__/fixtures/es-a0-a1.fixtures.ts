import { StubDrawingParsedData } from "../../../../application/ports/parsed-data";
import { HeightFormationParsedData } from "../../../../application/ports/parsed-data";

// Fixtures de `ParsedRecord.data` baseadas na estrutura real das pranchas
// (VALIDACAO-CONTEXTO-TECNICA-V1): ES-A0 (stub N51SL) e ES-A1 (alturas N51CR).
// Usadas no teste de integração ponta a ponta do catálogo (task 6.1).

// ES-A0 — STUB_DRAWING: geometria do stub por extensão/pé (cotas topo/base + A–I).
export const ES_A0_STUB: StubDrawingParsedData = {
  towerType: "N51SL",
  variants: [
    {
      extension: "0",
      leg: "A",
      geometry: {
        top: { x: 4.69, y: 3.143 },
        base: { x: 4.779, y: 3.202 },
        segments: { A: 5.584, B: 3.418 },
      },
      compatibility: { minSection: 0.3, maxSection: 0.6 },
    },
    {
      extension: "0",
      leg: "B",
      geometry: {
        top: { x: 4.69, y: 3.143 },
        base: { x: 4.779, y: 3.202 },
        segments: { A: 5.584 },
      },
      compatibility: { minSection: 0.3, maxSection: 0.6 },
    },
  ],
};

// ES-A1 — HEIGHT_FORMATION: formação de alturas + seed teórico A/B/C/D/H/L (mm).
export const ES_A1_HEIGHT: HeightFormationParsedData = {
  towerType: "N51CR",
  locationTableRowCount: 2,
  variants: [
    {
      totalHeight: 37.5,
      composition: { modules: { "TRONCO SUPERIOR": 1, "EXTENSAO 4,5m": 2 } },
      stayLocation: {
        a: 12000,
        b: 9000,
        c: 6000,
        d: 3000,
        h: 39000,
        stayLength: 41000,
      },
    },
    {
      totalHeight: 43.5,
      composition: { modules: { "TRONCO SUPERIOR": 1, "EXTENSAO 4,5m": 3 } },
      stayLocation: {
        a: 14000,
        b: 10500,
        c: 7000,
        d: 3500,
        h: 45000,
        stayLength: 47000,
      },
    },
  ],
};
