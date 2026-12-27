import { groupWordsIntoRows } from "./ocr-grid";
import { OcrWord } from "../../application/ports/document-ai.port";

const word = (
  value: string,
  x: number,
  y: number,
  confidence = 0.9,
): OcrWord => ({ value, confidence, geometry: { x, y, w: 0.05, h: 0.02 } });

describe("groupWordsIntoRows (OCR grid)", () => {
  it("agrupa palavras próximas em y na mesma linha, ordenadas por x", () => {
    const rows = groupWordsIntoRows([
      word("B", 0.5, 0.1),
      word("A", 0.1, 0.105),
      word("C", 0.9, 0.095),
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].cells.map((c) => c.text)).toEqual(["A", "B", "C"]);
  });

  it("separa palavras distantes em y em linhas diferentes", () => {
    const rows = groupWordsIntoRows([
      word("linha1", 0.1, 0.1),
      word("linha2", 0.1, 0.5),
    ]);

    expect(rows).toHaveLength(2);
    expect(rows[0].cells[0].text).toBe("linha1");
    expect(rows[1].cells[0].text).toBe("linha2");
  });

  it("preserva a confiança de cada palavra", () => {
    const rows = groupWordsIntoRows([word("x", 0.1, 0.1, 0.42)]);
    expect(rows[0].cells[0].confidence).toBe(0.42);
  });

  it("devolve lista vazia para nenhuma palavra", () => {
    expect(groupWordsIntoRows([])).toEqual([]);
  });
});
