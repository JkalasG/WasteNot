/**
 * Demo content. The windows are short on purpose: a few minutes after loading,
 * a "no sales" alert, a scheduled change, a promotion and an automatic donation
 * happen by themselves. Only runs with DEMO_MODE on.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Business, LotCategory, Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import { demoPassword, isDemoMode } from "./demo";
import { demoBusinesses } from "./demo-accounts";
import { donate } from "./donations";
import { addToGeoIndex, removeFromGeoIndex } from "./geo-index";
import { verifyHandover } from "./handover";
import { publishEvent } from "./live-feed";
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

async function newLot(seller: Business, { title, category, kg, reference, price, age, left, extra }: DemoLot) {
  const now = Date.now();
  const publishedAt = new Date(now - age * minute);
  const pickupEnd = new Date(now + left * minute);
  const bytes = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "prisma", "demo-photos", `${category.toLowerCase()}.jpg`));
  const photoPath = await saveImage(new File([new Uint8Array(bytes)], "demo.jpg"));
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
  const accounts = await db.business.findMany({ where: { isDemo: true } });
  const by = (slug: string) => accounts.find((each) => each.email === emailOf(slug))!;
  const [espiga, andina, sunrise, fork] = [by("espiga"), by("mesa-andina"), by("sunrise"), by("green-fork")];
  const [sabor, manos, eastside] = [by("sabor-de-casa"), by("manos-unidas"), by("eastside")];

  // What already happened: it feeds the impact screen, the receipts and the reputation.
  await handOver(espiga, sabor, { title: "Pan del día anterior", category: "BAKERY", kg: 4, reference: 40, price: 16 });
  await handOver(andina, sabor, { title: "Verduras cortadas del almuerzo", category: "VEGETABLES", kg: 6, reference: 50, price: 22 });
  await handOver(andina, sabor, { title: "Zanahoria y zapallo picados", category: "VEGETABLES", kg: 5, reference: 45, price: 20 });
  await handOver(espiga, manos, { title: "Pan integral de la tarde", category: "BAKERY", kg: 3, reference: 30, price: 12 }, true);
  await handOver(sunrise, eastside, { title: "Yesterday's bagels", category: "BAKERY", kg: 3, reference: 24, price: 10 });
  // Those steps produced alerts about the past: nobody needs them.
  await db.notification.deleteMany({ where: { businessId: { in: accounts.map((each) => each.id) } } });
  await db.favorite.createMany({ data: [{ buyerId: sabor.id, sellerId: espiga.id }], skipDuplicates: true });

  // On sale now. 88 minutes in and 92 left: the 50 % alert arrives in two minutes.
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
  await newLot(sunrise, { title: "Day-old sourdough loaves", category: "BAKERY", kg: 5, reference: 45, price: 18, age: 20, left: 180 });
  await newLot(fork, { title: "Chopped salad vegetables", category: "VEGETABLES", kg: 3.6, reference: 30, price: 12, age: 30, left: 200 });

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
