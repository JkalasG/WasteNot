/**
 * Demo content. The windows are short on purpose: a few minutes after loading,
 * a "no sales" alert, a scheduled change, a promotion and an automatic donation
 * happen by themselves. Only runs with DEMO_MODE on.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Business, LotCategory, Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import { demoPassword, isDemoMode } from "./demo";
import { demoBusinesses } from "./demo-accounts";
import { donate } from "./donations";
import { addToGeoIndex, removeFromGeoIndex } from "./geo-index";
import { verifyHandover } from "./handover";
import { publishEvent } from "./live-feed";
import { readPhoto } from "./freshness-model";
import { defaultFreshnessSettings } from "./freshness";
import { saveFreshnessSettings } from "./freshness-settings";
import { hashPassword } from "./password";
import { rateExchange } from "./ratings";
import { confirmReservation, startReservation } from "./reservations";
import { saveSchedule } from "./schedule";
import { deleteImage, deleteProof, saveImage } from "./uploads";

const minute = 60_000;
const emailOf = (slug: string) => `${slug}@demo.wastenot.test`;

/** With `restore`, whatever visitors edited in the demo profiles goes back. */
export async function saveDemoAccounts({ restore }: { restore: boolean }) {
  const db = getDb();
  const passwordHash = await hashPassword(demoPassword);
  const untouched = {
    phone: null,
    paymentInstructions: null,
    offersDelivery: false,
    deliveryRadiusKm: null,
    deliveryFee: null,
    noSaleAlertsEnabled: true,
    noSaleAlertPercents: [50, 80],
    wasteBaselineKgWeek: null,
  };
  for (const { slug, ...business } of demoBusinesses) {
    const tag = slug.toUpperCase();
    const data = {
      ...untouched,
      ...business,
      email: emailOf(slug),
      passwordHash,
      isDemo: true,
      taxId: `DEMO-${tag}`,
      sanitaryLicense: `DEMO-LIC-${tag}`,
    };
    await db.business.upsert({ where: { email: data.email }, update: restore ? data : {}, create: data });
  }
  return demoBusinesses.length;
}

/** Removes everything in which a demo account takes part. */
async function clearDemo() {
  const db = getDb();
  const demo = (await db.business.findMany({ where: { isDemo: true }, select: { id: true } })).map((each) => each.id);
  const lots = await db.flashLot.findMany({ where: { sellerId: { in: demo } }, select: { id: true, photoPath: true } });
  const lotIds = lots.map((lot) => lot.id);
  const involved: Prisma.ReservationWhereInput = { OR: [{ buyerId: { in: demo } }, { lotId: { in: lotIds } }] };
  const reservations = await db.reservation.findMany({
    where: involved,
    select: { lotId: true, paymentProofs: { select: { filePath: true } }, receptionCheck: { select: { photoPath: true } } },
  });

  await db.$transaction([
    db.receipt.deleteMany({ where: { reservation: involved } }),
    db.impactLog.deleteMany({ where: { reservation: involved } }),
    db.reservation.deleteMany({ where: involved }),
    db.flashLot.deleteMany({ where: { id: { in: lotIds } } }),
    // A registered business may lose a purchase from a demo buyer: its lot goes back on sale.
    db.flashLot.updateMany({
      where: { id: { in: reservations.map((each) => each.lotId) }, status: "RESERVED" },
      data: { status: "AVAILABLE" },
    }),
    db.flashLot.updateMany({
      where: { status: "LOCKED", lockedById: { in: demo } },
      data: { status: "AVAILABLE", lockedById: null, lockedUntil: null, lockedPrice: null },
    }),
    db.notification.deleteMany({ where: { OR: [{ businessId: { in: demo } }, { lotId: { in: lotIds } }] } }),
    db.favorite.deleteMany({ where: { OR: [{ buyerId: { in: demo } }, { sellerId: { in: demo } }] } }),
  ]);

  for (const lot of lots) {
    await removeFromGeoIndex(lot.id);
    await deleteImage(lot.photoPath);
    await publishEvent({ type: "LOT_REMOVED", lotId: lot.id });
  }
  for (const reservation of reservations) {
    const files = [...reservation.paymentProofs.map((proof) => proof.filePath), reservation.receptionCheck?.photoPath];
    for (const file of files) if (file) await deleteProof(file);
  }
}

type DemoLot = {
  title: string;
  category: LotCategory;
  kg: number;
  reference: number;
  price: number;
  /** Minutes since it was published, and until pickup closes. */
  age: number;
  left: number;
  extra?: Partial<Prisma.FlashLotUncheckedCreateInput>;
};

const storageFor = {
  BAKERY: { storage: "AMBIENT", storageTempC: 20, allergens: ["GLUTEN"] },
  PREPARED_BASES: { storage: "REFRIGERATED", storageTempC: 4, allergens: ["GLUTEN"] },
  VEGETABLES: { storage: "REFRIGERATED", storageTempC: 4, allergens: [] },
  PROTEINS: { storage: "REFRIGERATED", storageTempC: 3, allergens: [] },
  DAIRY: { storage: "REFRIGERATED", storageTempC: 4, allergens: ["MILK"] },
} as const;

const photoDir = path.join(/* turbopackIgnore: true */ process.cwd(), "prisma", "demo-photos");
const photoTurn = new Map<LotCategory, number>();

/** The real photos of a category, one after the other, so two lots rarely share a picture. */
async function nextPhoto(category: LotCategory) {
  const prefix = `${category.toLowerCase()}-`;
  const files = (await readdir(photoDir)).filter((file) => file.startsWith(prefix) && file.endsWith(".jpg")).sort();
  if (files.length === 0) throw new Error(`demo photos: nothing for ${category} in ${photoDir}`);
  const turn = photoTurn.get(category) ?? 0;
  photoTurn.set(category, turn + 1);
  return readFile(path.join(photoDir, files[turn % files.length]!));
}

/** The categories the models were trained on. For the rest, reading a photo would only show their blind spot. */
const modelled: ReadonlySet<LotCategory> = new Set(["VEGETABLES", "PROTEINS", "BAKERY"]);

/** What the freshness model says about a photo, as when a seller publishes it. Absent if it cannot run. */
async function readingOf(bytes: Uint8Array, category: LotCategory) {
  if (!modelled.has(category)) return null;
  try {
    return (await readPhoto(bytes, { sealed: false, settings: defaultFreshnessSettings })).reading;
  } catch {
    return null;
  }
}

async function newLot(seller: Business, { title, category, kg, reference, price, age, left, extra }: DemoLot) {
  const now = Date.now();
  const publishedAt = new Date(now - age * minute);
  const pickupEnd = new Date(now + left * minute);
  const bytes = await nextPhoto(category);
  const photoPath = await saveImage(new File([new Uint8Array(bytes)], "demo.jpg"));
  const reading = await readingOf(bytes, category);
  const { storage, storageTempC, allergens } = storageFor[category];

  const lot = await getDb().flashLot.create({
    data: {
      sellerId: seller.id,
      title,
      category,
      quantity: kg,
      unit: "KG",
      quantityKg: kg,
      currency: seller.currency,
      referencePrice: reference,
      basePrice: price,
      currentPrice: price,
      photoPath: photoPath!,
      itemState: "RAW",
      storage,
      storageTempC,
      allergens: [...allergens],
      offersDelivery: seller.offersDelivery,
      preparedAt: new Date(publishedAt.getTime() - 60 * minute),
      publishedAt,
      pickupStart: publishedAt,
      pickupEnd,
      expiresAt: new Date(pickupEnd.getTime() + 6 * 60 * minute),
      priceChanges: { create: { newPrice: price, source: "INITIAL", createdAt: publishedAt } },
      ...(reading && {
        freshness: reading.freshness,
        freshnessScore: reading.score,
        freshnessModel: reading.model,
      }),
      ...extra,
    },
  });
  await addToGeoIndex(lot.id, seller);
  await publishEvent({ type: "LOT_CREATED", lotId: lot.id });
  return lot;
}

/** A finished exchange, through the same steps a person takes. */
async function handOver(seller: Business, buyer: Business, lot: Omit<DemoLot, "age" | "left">, donation = false) {
  const created = await newLot(seller, { ...lot, age: 180, left: 60 });
  if (donation) await donate(seller.id, created.id);
  const started = await startReservation(buyer, created.id, donation ? 0 : lot.price);
  const confirmed = started.ok && (await confirmReservation(buyer, created.id, { method: "PICKUP", pickupAt: new Date() }));
  if (!confirmed || !confirmed.ok) throw new Error(`demo history: could not reserve ${lot.title}`);

  const db = getDb();
  const reservation = await db.reservation.update({
    where: { id: confirmed.reservationId },
    data: donation ? {} : { paymentStatus: "CONFIRMED" },
  });
  const handed = await verifyHandover(seller.id, { token: reservation.qrToken }, created.storageTempC.toNumber());
  if (!handed.ok) throw new Error(`demo history: ${handed.error} on ${lot.title}`);
  await rateExchange(buyer.id, reservation.id, { weightAccuracy: 5, sanitaryState: 5, punctuality: 4 });
  await rateExchange(seller.id, reservation.id, { weightAccuracy: null, sanitaryState: null, punctuality: 5 });
}

export async function loadDemoLots() {
  if (!isDemoMode()) throw new Error("Demo data needs DEMO_MODE=true");
  const db = getDb();
  // The demo shows the photo checks at work: a spoiled or non-food photo is turned down.
  // (ml/RESULTADOS.md advises keeping the blocks off with real data; the admin can switch them.)
  await saveFreshnessSettings(db, { blockSpoiled: true, blockThreshold: 0.9, urgency: true, blockNotFood: true });
  const accounts = await db.business.findMany({ where: { isDemo: true } });
  const by = (slug: string) => {
    const found = accounts.find((each) => each.email === emailOf(slug));
    if (!found) throw new Error(`demo data: no account "${slug}"`);
    return found;
  };

  // What already happened: it feeds the impact screen, the receipts and the reputation.
  // La Paz
  const history: [string, string, Omit<DemoLot, "age" | "left">, boolean?][] = [
    ["espiga", "sabor-de-casa", { title: "Pan del día anterior", category: "BAKERY", kg: 4, reference: 40, price: 16 }],
    ["mesa-andina", "sabor-de-casa", { title: "Verduras cortadas del almuerzo", category: "VEGETABLES", kg: 6, reference: 50, price: 22 }],
    ["mesa-andina", "sabor-de-casa", { title: "Zanahoria y zapallo picados", category: "VEGETABLES", kg: 5, reference: 45, price: 20 }],
    ["espiga", "manos-unidas", { title: "Pan integral de la tarde", category: "BAKERY", kg: 3, reference: 30, price: 12 }, true],
    ["dulce-luna", "los-pinos", { title: "Pasteles y tortas del día", category: "BAKERY", kg: 3.5, reference: 70, price: 28 }],
    ["dulce-luna", "dona-rosa", { title: "Empanadas de queso horneadas", category: "PREPARED_BASES", kg: 4, reference: 60, price: 24 }],
    ["hotel-plaza", "alto-solidario", { title: "Buffet de desayuno: panes y bollería", category: "BAKERY", kg: 9, reference: 120, price: 40 }, true],
    ["hotel-plaza", "santa-rita", { title: "Carne de res cocida porcionada", category: "PROTEINS", kg: 8, reference: 280, price: 120 }],
    ["hotel-plaza", "sabor-de-casa", { title: "Ensaladas y verduras del buffet", category: "VEGETABLES", kg: 7, reference: 90, price: 36 }],
    ["altiplano", "manos-unidas", { title: "Arroz y guarniciones de evento", category: "PREPARED_BASES", kg: 14, reference: 150, price: 60 }, true],
    ["altiplano", "los-pinos", { title: "Pollo al horno de un evento", category: "PROTEINS", kg: 10, reference: 300, price: 130 }],
    ["wayra", "dona-rosa", { title: "Salsas y bases de cocina", category: "PREPARED_BASES", kg: 5, reference: 75, price: 30 }],
    ["sabores-valle", "santa-rita", { title: "Papa, choclo y habas cocidas", category: "VEGETABLES", kg: 9, reference: 70, price: 28 }],
    ["sabores-valle", "alto-solidario", { title: "Sopa base de quinua", category: "PREPARED_BASES", kg: 12, reference: 100, price: 40 }, true],
    ["illimani-cafe", "dona-rosa", { title: "Medialunas del día", category: "BAKERY", kg: 2, reference: 36, price: 15 }],
    ["mesa-andina", "los-pinos", { title: "Pechuga de pollo marinada", category: "PROTEINS", kg: 6, reference: 180, price: 80 }],
    // Austin
    ["sunrise", "eastside", { title: "Yesterday's bagels", category: "BAKERY", kg: 3, reference: 24, price: 10 }],
    ["sunrise", "community-table", { title: "Assorted morning pastries", category: "BAKERY", kg: 4, reference: 40, price: 16 }, true],
    ["bluebonnet", "southside", { title: "Roasted vegetables from lunch service", category: "VEGETABLES", kg: 6, reference: 48, price: 20 }],
    ["bluebonnet", "eastside", { title: "Braised short rib, portioned", category: "PROTEINS", kg: 5, reference: 110, price: 45 }],
    ["capitol-view", "hope-pantry", { title: "Brunch buffet breads and rolls", category: "BAKERY", kg: 8, reference: 70, price: 28 }, true],
    ["capitol-view", "mueller-kitchen", { title: "Grilled chicken from a banquet", category: "PROTEINS", kg: 10, reference: 120, price: 50 }, true],
    ["capitol-view", "community-table", { title: "Salad greens and cut fruit", category: "VEGETABLES", kg: 7, reference: 55, price: 22 }],
    ["lone-star", "southside", { title: "Rice and beans from a catered event", category: "PREPARED_BASES", kg: 12, reference: 75, price: 30 }],
    ["lone-star", "hope-pantry", { title: "Pulled pork, event surplus", category: "PROTEINS", kg: 9, reference: 130, price: 52 }, true],
    ["hill-country", "eastside", { title: "Sauces and marinades", category: "PREPARED_BASES", kg: 4, reference: 40, price: 16 }],
    ["barton", "mueller-kitchen", { title: "Day-old baguettes", category: "BAKERY", kg: 5, reference: 35, price: 14 }],
    ["green-fork", "community-table", { title: "Yogurt and cheese cups", category: "DAIRY", kg: 3, reference: 36, price: 15 }],
  ];
  for (const [seller, buyer, lot, donation] of history) await handOver(by(seller), by(buyer), lot, donation);

  // Those steps produced alerts about the past: nobody needs them.
  await db.notification.deleteMany({ where: { businessId: { in: accounts.map((each) => each.id) } } });
  const likes: [string, string][] = [
    ["sabor-de-casa", "espiga"], ["sabor-de-casa", "mesa-andina"], ["sabor-de-casa", "hotel-plaza"],
    ["manos-unidas", "espiga"], ["manos-unidas", "altiplano"], ["manos-unidas", "sabores-valle"],
    ["los-pinos", "dulce-luna"], ["los-pinos", "mesa-andina"], ["dona-rosa", "illimani-cafe"],
    ["santa-rita", "hotel-plaza"], ["alto-solidario", "altiplano"],
    ["eastside", "sunrise"], ["eastside", "bluebonnet"], ["community-table", "sunrise"],
    ["community-table", "capitol-view"], ["southside", "lone-star"], ["hope-pantry", "capitol-view"],
    ["mueller-kitchen", "barton"],
  ];
  await db.favorite.createMany({
    data: likes.map(([buyer, seller]) => ({ buyerId: by(buyer).id, sellerId: by(seller).id })),
    skipDuplicates: true,
  });

  // On sale now. 88 minutes in and 92 left: the 50 % alert arrives in two minutes.
  const espiga = by("espiga");
  const andina = by("mesa-andina");
  await newLot(espiga, { title: "Marraquetas y pan integral", category: "BAKERY", kg: 6, reference: 60, price: 24, age: 88, left: 92 });
  const dough = await newLot(espiga, { title: "Masa madre para pizza", category: "PREPARED_BASES", kg: 4, reference: 80, price: 40, age: 15, left: 300 });
  await newLot(andina, {
    title: "Mix de verduras picadas", category: "VEGETABLES", kg: 8, reference: 70, price: 35, age: 45, left: 180,
    extra: { priceMode: "AUTO", minPrice: 14 },
  });
  const chicken = await newLot(andina, { title: "Pollo deshuesado porcionado", category: "PROTEINS", kg: 5, reference: 150, price: 75, age: 65, left: 240 });
  // Published 240 minutes ago with 64 left: it becomes a donation in about three.
  await newLot(andina, {
    title: "Queso fresco en bloques", category: "DAIRY", kg: 3, reference: 90, price: 45, age: 240, left: 64,
    extra: { donationAllowed: true },
  });

  const lots: [string, DemoLot][] = [
    // La Paz
    ["dulce-luna", { title: "Tortas y pasteles del día", category: "BAKERY", kg: 4, reference: 80, price: 32, age: 25, left: 210 }],
    ["dulce-luna", { title: "Masa de hojaldre y cremas", category: "PREPARED_BASES", kg: 3, reference: 66, price: 30, age: 70, left: 150 }],
    ["hotel-plaza", { title: "Panes y croissants del buffet", category: "BAKERY", kg: 10, reference: 140, price: 56, age: 35, left: 120, extra: { donationAllowed: true } }],
    ["hotel-plaza", { title: "Frutas y verduras de cocina fría", category: "VEGETABLES", kg: 12, reference: 110, price: 48, age: 50, left: 260 }],
    ["hotel-plaza", { title: "Medallones de res porcionados", category: "PROTEINS", kg: 7, reference: 240, price: 110, age: 20, left: 330 }],
    ["altiplano", { title: "Bandejas de arroz con pollo", category: "PREPARED_BASES", kg: 18, reference: 190, price: 85, age: 40, left: 200, extra: { offersDelivery: true } }],
    ["altiplano", { title: "Verduras salteadas de evento", category: "VEGETABLES", kg: 9, reference: 80, price: 34, age: 15, left: 280 }],
    ["wayra", { title: "Salsas, caldos y bases", category: "PREPARED_BASES", kg: 6, reference: 90, price: 42, age: 55, left: 360 }],
    ["wayra", { title: "Pollo marinado listo para cocinar", category: "PROTEINS", kg: 8, reference: 200, price: 95, age: 30, left: 240 }],
    ["sabores-valle", { title: "Verduras y tubérculos del día", category: "VEGETABLES", kg: 10, reference: 75, price: 30, age: 60, left: 200 }],
    ["sabores-valle", { title: "Queso y requesón frescos", category: "DAIRY", kg: 4, reference: 100, price: 48, age: 45, left: 300 }],
    ["illimani-cafe", { title: "Pan y bollería de la mañana", category: "BAKERY", kg: 3, reference: 54, price: 22, age: 100, left: 80 }],
    ["illimani-cafe", { title: "Yogur natural y mantequilla", category: "DAIRY", kg: 2.5, reference: 60, price: 26, age: 35, left: 400 }],
    // Austin
    ["sunrise", { title: "Day-old sourdough loaves", category: "BAKERY", kg: 5, reference: 45, price: 18, age: 20, left: 180 }],
    ["sunrise", { title: "Cinnamon rolls and croissants", category: "BAKERY", kg: 3, reference: 36, price: 15, age: 90, left: 70 }],
    ["green-fork", { title: "Chopped salad vegetables", category: "VEGETABLES", kg: 3.6, reference: 30, price: 12, age: 30, left: 200 }],
    ["green-fork", { title: "Greek yogurt and cream cheese", category: "DAIRY", kg: 3, reference: 40, price: 16, age: 55, left: 260 }],
    ["bluebonnet", { title: "Roasted seasonal vegetables", category: "VEGETABLES", kg: 6, reference: 50, price: 21, age: 25, left: 230 }],
    ["bluebonnet", { title: "Smoked brisket, portioned", category: "PROTEINS", kg: 6, reference: 140, price: 60, age: 40, left: 290 }],
    ["capitol-view", { title: "Banquet rolls and pastries", category: "BAKERY", kg: 9, reference: 75, price: 30, age: 30, left: 150, extra: { donationAllowed: true } }],
    ["capitol-view", { title: "Cooked chicken from a conference lunch", category: "PROTEINS", kg: 12, reference: 150, price: 62, age: 50, left: 210 }],
    ["lone-star", { title: "Rice, beans and sides from an event", category: "PREPARED_BASES", kg: 15, reference: 90, price: 38, age: 20, left: 300, extra: { offersDelivery: true } }],
    ["lone-star", { title: "Roasted vegetable trays", category: "VEGETABLES", kg: 8, reference: 56, price: 24, age: 65, left: 240 }],
    ["hill-country", { title: "House sauces and marinades", category: "PREPARED_BASES", kg: 5, reference: 48, price: 20, age: 35, left: 330 }],
    ["hill-country", { title: "Marinated chicken thighs", category: "PROTEINS", kg: 7, reference: 70, price: 30, age: 45, left: 250 }],
    ["barton", { title: "Baguettes and country loaves", category: "BAKERY", kg: 6, reference: 42, price: 17, age: 75, left: 110 }],
    ["barton", { title: "Pastry dough and fillings", category: "PREPARED_BASES", kg: 4, reference: 38, price: 16, age: 20, left: 270 }],
  ];
  for (const [slug, lot] of lots) await newLot(by(slug), lot);

  const soon = (minutes: number) => new Date(Date.now() + minutes * minute);
  await saveSchedule(espiga.id, dough.id, { kind: "CHANGE", price: 30, startsAt: soon(3), endsAt: null });
  await saveSchedule(andina.id, chicken.id, { kind: "PROMO", price: 55, startsAt: soon(2), endsAt: soon(32) });
}

export async function resetDemo() {
  if (!isDemoMode()) throw new Error("Demo data needs DEMO_MODE=true");
  await clearDemo();
  await saveDemoAccounts({ restore: true });
  await loadDemoLots();
}
