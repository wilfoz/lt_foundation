/**
 * Multer/Busboy decodes the multipart "filename" field as latin1, so a UTF-8
 * filename (e.g. "Formação.pdf") arrives mojibaked ("FormaÃ§Ã£o.pdf").
 * Re-interpret the raw bytes as UTF-8 to restore the original name.
 */
export function decodeMultipartFilename(name: string): string {
  return Buffer.from(name, "latin1").toString("utf8");
}
