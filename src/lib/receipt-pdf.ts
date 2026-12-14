/** The purchase note as a one-page A4 PDF. */
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import type { ReceiptSection } from "./receipt";

type Content = {
  title: string;
  disclaimer: string;
  number: string;
  issued: string;
  sections: ReceiptSection[];
  verifyText: string;
  verifyUrl: string;
};

const page = { width: 595, height: 842, margin: 48 };
const forest = rgb(0.106, 0.263, 0.196);
const ink = rgb(0.12, 0.16, 0.2);

/** The built-in fonts cover Western European text only: anything else becomes "?". */
function printable(font: PDFFont, text: string) {
  return Array.from(text.replace(/\s/g, " "), (character) => {
    try {
      font.encodeText(character);
      return character;
    } catch {
      return "?";
    }
  }).join("");
}

function wrap(font: PDFFont, size: number, width: number, text: string) {
  const lines: string[] = [];
  let line = "";
  // A single word wider than the column is cut into pieces.
  const words = text.split(" ").flatMap((word) => word.match(/.{1,48}/g) ?? [""]);
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return [...lines, line];
}

export async function renderReceiptPdf(content: Content) {
  const document = await PDFDocument.create();
  document.setTitle(`${content.title} ${content.number}`);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  let sheet = document.addPage([page.width, page.height]);
  let y = page.height - page.margin;

  const write = (text: string, x: number, size = 10, font = regular, color = ink) =>
    sheet.drawText(printable(font, text), { x, y, size, font, color });
  const space = (needed: number) => {
    if (y - needed >= page.margin) return;
    sheet = document.addPage([page.width, page.height]);
    y = page.height - page.margin;
  };

  write("WasteNot", page.margin, 20, bold, forest);
  y -= 24;
  write(`${content.title} ${content.number}`, page.margin, 14, bold);
  y -= 16;
  write(content.issued, page.margin);
  y -= 16;
  write(content.disclaimer, page.margin, 10, bold);
  y -= 14;

  const labelWidth = 150;
  const valueX = page.margin + labelWidth;
  for (const section of content.sections) {
    space(48);
    y -= 14;
    write(section.heading, page.margin, 12, bold, forest);
    y -= 6;
    sheet.drawLine({ start: { x: page.margin, y }, end: { x: page.width - page.margin, y }, color: forest, thickness: 0.5 });
    y -= 14;
    for (const [label, value] of section.rows) {
      const lines = wrap(regular, 10, page.width - page.margin - valueX, printable(regular, value));
      space(lines.length * 14);
      write(label, page.margin, 10, bold);
      for (const line of lines) {
        write(line, valueX);
        y -= 14;
      }
    }
  }

  const qr = await document.embedPng(await QRCode.toDataURL(content.verifyUrl, { margin: 1, width: 300 }));
  space(130);
  y -= 110;
  sheet.drawImage(qr, { x: page.margin, y, width: 100, height: 100 });
  y += 56;
  write(content.verifyText, page.margin + 116, 10, bold);
  y -= 16;
  // Cut without adding spaces: whoever copies the address by hand needs it whole.
  for (const line of content.verifyUrl.match(/.{1,80}/g) ?? []) {
    write(line, page.margin + 116, 8);
    y -= 11;
  }

  return document.save();
}
