import type { PDFFont } from "pdf-lib";

/** The built-in fonts cover Western European text only: anything else becomes "?". */
export function printable(font: PDFFont, text: string) {
  return Array.from(text.replace(/\s/g, " "), (character) => {
    try {
      font.encodeText(character);
      return character;
    } catch {
      return "?";
    }
  }).join("");
}
