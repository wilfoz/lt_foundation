import { OcrWord } from "../../application/ports/document-ai.port";

// Célula do grid: uma palavra do OCR com sua posição e confiança.
export interface OcrCell {
  text: string;
  confidence: number;
  x: number;
}

// Linha do grid: palavras agrupadas por proximidade vertical, ordenadas por x.
export interface OcrRow {
  y: number;
  cells: OcrCell[];
}

// Agrupa as palavras do OCR em linhas por proximidade vertical e, dentro de cada
// linha, ordena por x (colunas). Determinístico (sem relógio/aleatoriedade —
// motor de extração reprodutível). `rowTolerance` é a fração da altura média de
// palavra usada para considerar duas palavras na mesma linha.
export function groupWordsIntoRows(
  words: OcrWord[],
  rowTolerance = 0.6,
): OcrRow[] {
  if (words.length === 0) return [];

  const avgHeight =
    words.reduce((sum, w) => sum + w.geometry.h, 0) / words.length;
  const threshold = avgHeight * rowTolerance;

  const centerY = (w: OcrWord) => w.geometry.y + w.geometry.h / 2;
  const sorted = [...words].sort((a, b) => centerY(a) - centerY(b));

  const rows: OcrRow[] = [];
  for (const word of sorted) {
    const cy = centerY(word);
    const current = rows[rows.length - 1];
    if (current && Math.abs(cy - current.y) <= threshold) {
      current.cells.push({
        text: word.value,
        confidence: word.confidence,
        x: word.geometry.x,
      });
      // Média móvel do y da linha para absorver pequenas variações.
      current.y =
        (current.y * (current.cells.length - 1) + cy) / current.cells.length;
    } else {
      rows.push({
        y: cy,
        cells: [
          { text: word.value, confidence: word.confidence, x: word.geometry.x },
        ],
      });
    }
  }

  for (const row of rows) {
    row.cells.sort((a, b) => a.x - b.x);
  }
  return rows;
}
