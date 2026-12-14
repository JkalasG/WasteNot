/** The month of one business (or of the network, for the admin) as CSV or PDF. */
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { LotCategory } from "@/generated/prisma/enums";
import type { Scope } from "./dashboard";
import { getDb } from "./db";
import { printable } from "./pdf-text";
import { fromZonedInput } from "./time";

/** `2026-12` in the given time zone, from its first instant to the next month's. */
export function monthRange(month: string, timeZone: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const next = Number(match[2]) === 12 ? `${year + 1}-01` : `${year}-${String(Number(match[2]) + 1).padStart(2, "0")}`;
  const from = fromZonedInput(`${month}-01T00:00`, timeZone);
  const to = fromZonedInput(`${next}-01T00:00`, timeZone);
  return from && to ? { from, to } : null;
}

export async function listExchanges(scope: Scope, range: { from: Date; to: Date }) {
  const rows = await getDb().impactLog.findMany({
    where: {
      recordedAt: { gte: range.from, lt: range.to },
      reservation: !scope ? {} : "sellerId" in scope ? { lot: { sellerId: scope.sellerId } } : { buyerId: scope.buyerId },
    },
    include: { reservation: { select: { lot: { select: { title: true, category: true } } } } },
    orderBy: { recordedAt: "asc" },
  });
  return rows.map((row) => ({
    date: row.recordedAt,
    title: row.reservation.lot.title,
    category: row.reservation.lot.category as LotCategory,
    donated: row.donated,
    kg: row.foodSavedKg.toNumber(),
    co2Kg: row.co2AvoidedKg.toNumber(),
    currency: row.currency,
    sellerRecovered: row.sellerRecovered.toNumber(),
    buyerSaved: row.buyerSaved.toNumber(),
  }));
}

export type Table = { headers: string[]; rows: (string | number)[][] };

/**
 * Spreadsheets in Spanish expect `;` and a decimal comma. A text that starts
 * like a formula is quoted so that opening the file does not run it.
 */
export function toCsv({ headers, rows }: Table, locale: string) {
  const spanish = locale === "es";
  const separator = spanish ? ";" : ",";
  const cell = (value: string | number) => {
    if (typeof value === "number") return spanish ? String(value).replace(".", ",") : String(value);
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  // The byte order mark makes Excel read the accents.
  return "﻿" + [headers, ...rows].map((row) => row.map(cell).join(separator)).join("\r\n") + "\r\n";
}

type Report = { title: string; subtitle: string; totals: [string, string][]; table: Table; widths: number[] };

/** Landscape A4: one line per exchange, the header repeated on every page. */
export async function renderImpactPdf({ title, subtitle, totals, table, widths }: Report) {
  const document = await PDFDocument.create();
  document.setTitle(title);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const size = { width: 842, height: 595, margin: 36 };
  const forest = rgb(0.106, 0.263, 0.196);
  let sheet = document.addPage([size.width, size.height]);
  let y = size.height - size.margin;

  const write = (text: string, x: number, font = regular, points = 9, color = rgb(0.12, 0.16, 0.2)) =>
    sheet.drawText(printable(font, text), { x, y, size: points, font, color });
  // Cut to the column: a long title must not run over the next one.
  const fit = (text: string, width: number) => {
    let cut = printable(regular, text);
    while (cut.length > 1 && regular.widthOfTextAtSize(cut, 9) > width - 6) cut = cut.slice(0, -1);
    return cut;
  };
  const row = (cells: (string | number)[], font = regular) => {
    let x = size.margin;
    cells.forEach((value, index) => {
      write(fit(String(value), widths[index]!), x, font);
      x += widths[index]!;
    });
    y -= 14;
  };

  write(title, size.margin, bold, 16, forest);
  y -= 18;
  write(subtitle, size.margin);
  y -= 22;
  for (const [label, value] of totals) {
    write(label, size.margin, bold);
    write(value, size.margin + 200);
    y -= 14;
  }
  y -= 10;
  row(table.headers, bold);
  for (const cells of table.rows) {
    if (y < size.margin) {
      sheet = document.addPage([size.width, size.height]);
      y = size.height - size.margin;
      row(table.headers, bold);
    }
    row(cells);
  }

  return document.save();
}
