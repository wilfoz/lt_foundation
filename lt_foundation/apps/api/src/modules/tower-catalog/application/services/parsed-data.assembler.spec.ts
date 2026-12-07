import { ParsedDataAssembler } from "./parsed-data.assembler";
import {
  HeightFormationParsedData,
  StubDrawingParsedData,
} from "../ports/parsed-data";

describe("ParsedDataAssembler", () => {
  const assembler = new ParsedDataAssembler();

  describe("assembleStub", () => {
    it("expande um documento em um StubSpecPayload por variante, injetando o workId", () => {
      const data: StubDrawingParsedData = {
        towerType: "N5SSL",
        variants: [
          {
            extension: "0",
            leg: "A",
            geometry: { top: { x: 1, y: 2 }, base: { x: 1, y: 2 } },
            compatibility: { minSection: 0.3, maxSection: 0.6 },
          },
          {
            extension: "0",
            leg: "B",
            geometry: { top: { x: 3, y: 4 }, base: { x: 3, y: 4 } },
          },
        ],
      };

      const payloads = assembler.assembleStub("work-1", data);

      expect(payloads).toHaveLength(2);
      expect(payloads[0]).toMatchObject({
        workId: "work-1",
        towerType: "N5SSL",
        extension: "0",
        leg: "A",
      });
      expect(payloads[1].leg).toBe("B");
      expect(payloads[1].compatibility).toBeUndefined();
    });
  });

  describe("assembleHeight", () => {
    const base: HeightFormationParsedData = {
      towerType: "N51CR",
      variants: [
        {
          totalHeight: 37.5,
          composition: { modules: { "TRONCO SUPERIOR": 1 } },
          stayLocation: { a: 12, b: 9, c: 6, d: 3, h: 39, stayLength: 41 },
        },
      ],
      locationTableRowCount: 5,
    };

    it("monta payloads preservando o seed teórico quando há tabela de locação", () => {
      const { payloads, alerts } = assembler.assembleHeight("work-1", base);

      expect(alerts).toHaveLength(0);
      expect(payloads[0].workId).toBe("work-1");
      expect(payloads[0].stayLocation).toEqual({
        a: 12,
        b: 9,
        c: 6,
        d: 3,
        h: 39,
        stayLength: 41,
      });
    });

    it("emite alerta V-214 e não fabrica seed quando a tabela de locação está vazia", () => {
      const { payloads, alerts } = assembler.assembleHeight("work-1", {
        ...base,
        locationTableRowCount: 0,
      });

      expect(alerts.some((a) => a.includes("V-214"))).toBe(true);
      // Ausência ≠ zero: sem linhas de locação, nenhum seed teórico é registrado.
      expect(payloads[0].stayLocation).toBeUndefined();
      // A composição de alturas continua sendo registrada.
      expect(payloads[0].composition.modules).toEqual({ "TRONCO SUPERIOR": 1 });
    });
  });
});
