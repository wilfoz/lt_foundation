import { decodeMultipartFilename } from "./decode-multipart-filename";

describe("decodeMultipartFilename", () => {
  it("restores a UTF-8 filename that Busboy delivered as latin1", () => {
    const original = "Formação.pdf";
    // Simulate what multer/Busboy hands over: UTF-8 bytes read as latin1.
    const mojibake = Buffer.from(original, "utf8").toString("latin1");

    expect(mojibake).not.toBe(original);
    expect(decodeMultipartFilename(mojibake)).toBe(original);
  });

  it("handles accents, cedilla and tilde (PT-BR)", () => {
    const original = "ES-A1 Locação e Fundações (ção, ã, é).PDF";
    const mojibake = Buffer.from(original, "utf8").toString("latin1");

    expect(decodeMultipartFilename(mojibake)).toBe(original);
  });

  it("leaves pure ASCII filenames unchanged", () => {
    expect(decodeMultipartFilename("stub-N51SL.pdf")).toBe("stub-N51SL.pdf");
  });
});
