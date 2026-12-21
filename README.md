# WasteNot

*[Léelo en español](README.es.md)*

**A real-time B2B network that rescues food surplus.** A bakery, restaurant or hotel
posts a lot that will not be used today. Kitchens nearby see it on a map, reserve it,
and the handover is validated with a QR code. Two on-device AI models read the photo
of every lot: what the photo shows, and how fresh the food looks. Everything is
paperless and the interface is in English (default) and Spanish.

Built for **Arbiter Hacks V1, Theme Track "Rethinking Waste"**.

| Market (phone frame) | Web mode | Post a lot, with the AI result |
| --- | --- | --- |
| ![Market](screenshots/market.png) | ![Web mode](screenshots/web-mode.png) | ![Post a lot](screenshots/publish-ai.png) |

| Lot | Impact | AI results and photo lab |
| --- | --- | --- |
| ![Lot](screenshots/lot.png) | ![Impact](screenshots/impact.png) | ![AI lab](screenshots/ia-lab.png) |

## Contents

1. [The waste problem and how we measure it](#the-waste-problem-and-how-we-measure-it)
2. [Run it](#run-it)
3. [Try the whole flow](#try-the-whole-flow)
4. [Features](#features)
5. [The AI models](#the-ai-models)
6. [What we tested, and what we found](#what-we-tested-and-what-we-found)
7. [Automated tests](#automated-tests)
8. [Architecture](#architecture)
9. [Development](#development)
10. [Configuration](#configuration)
11. [Photo credits](#photo-credits)
12. [Before using real data](#before-using-real-data)

## The waste problem and how we measure it

Roughly a third of the food produced in the world is lost or wasted (FAO). A large
share of that surplus is perfectly good: bread from this morning, vegetables cut for
a lunch service that was quieter than planned, portioned meat from a banquet. It is
thrown away because the business that has it and the kitchen that needs it never
find each other before the food expires, and because nobody has time to organise it.

WasteNot closes that gap with a short, time-boxed market. The price of a lot falls as
its pickup window closes, a lot that does not sell becomes a free donation for
verified community kitchens, and every exchange is recorded, so the effect is
measured instead of estimated after the fact. For each completed exchange the app
stores:

| Measure | How it is computed |
| --- | --- |
| **Food rescued (kg)** | Weight of the lot at the moment of handover, split into sold and donated |
| **CO₂e avoided (kg)** | kg rescued × the emission factor of its category (`src/lib/impact.ts`): vegetables 0.53, poultry-based proteins 9.87, dairy 3.15, bakery 1.57, prepared bases 2.09 kg CO₂e per kg. From Poore & Nemecek (2018), Science, as published by [Our World in Data](https://ourworldindata.org/grapher/ghg-per-kg-poore). An estimate, not a measurement |
| **Meal equivalents** | kg rescued ÷ 0.42 kg per meal, the factor [WRAP](https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap) recommends for redistributed surplus |
| **Money recovered / saved** | What the seller recovers, and what the buyer saves against the reference price. Delivery fees are excluded: they pay for transport, not food |
| **Rescue rate** | Of the food published and already closed, the share (in kg) that was handed over instead of expiring |
| **Time to reservation** | Average time between publishing and the buyer's reservation |
| **Share of a seller's own waste** | Each seller can enter their weekly waste baseline; the profile shows what part of it was rescued in the last 30 days |

The **Impact** screen shows these for the whole network, for the signed-in business,
as a monthly CSV and PDF, and it cites the source of every factor. The demo
database ships with a history of 28 finished exchanges so these numbers are never empty.

## Run it

You need Docker.

```bash
cp .env.example .env     # on Windows: copy .env.example .env
docker compose up --build
```

Open <http://localhost:3000>. The app opens in **English** for everyone; the `ES | EN`
switch in the header changes the language and is remembered. Health check:
<http://localhost:3000/api/health>.

The first start creates demo data (only with `DEMO_MODE=true`, which `.env.example` sets):

- **30 fictional businesses** in La Paz (Bolivia) and Austin (Texas): bakeries,
  restaurants, hotels, caterers, dark kitchens, cafés, diners and community kitchens.
  Three of them are still unverified, so the administrator has something to approve.
- **About 30 lots on sale** with real photos (20 photos from Wikimedia Commons).
- **28 finished exchanges**, 8 of them donations, with receipts, ratings, impact
  records and 18 favourites, so the impact screen, receipts and reputation have content.

The interface is built to be used like a phone app. On a computer it is drawn inside a
phone frame; on a phone it fills the screen with a bottom tab bar. The button at the
top right of a computer screen switches between **Phone mode** (the frame) and
**Web mode** (a wide page with a side menu, the map next to the list). On a phone on the
same Wi-Fi, open `http://<computer IP>:3000`.

## Try the whole flow

The sign-in form already comes filled with a seller account (`espiga@`), and the demo
password is `demo1234`: press **Sign in**. Or enter with one tap on any demo account
listed below the form. Every email ends in `@demo.wastenot.test`.

| Role | Accounts |
| --- | --- |
| Seller | `espiga@`, `mesa-andina@`, `dulce-luna@`, `hotel-plaza@`, `altiplano@`, `wayra@`, `sabores-valle@`, `illimani-cafe@` (La Paz); `sunrise@`, `green-fork@`, `bluebonnet@`, `capitol-view@`, `lone-star@`, `hill-country@`, `barton@` (Austin) |
| Buyer | `sabor-de-casa@`, `los-pinos@`, `santa-rita@`, `dona-rosa@` (La Paz); `eastside@`, `southside@` (Austin) |
| Community kitchen | `manos-unidas@`, `alto-solidario@` (La Paz); `community-table@`, `hope-pantry@`, `mueller-kitchen@` (Austin) |
| Not yet verified | `cafe-nuevo@`, `nuevo-amanecer@`, `zilker-cafe@` |
| Administrator | `admin@demo.wastenot.test` |

Use two browsers (or a normal and a private window) to see both sides.

1. **Post a lot.** A seller lands straight on *Post a lot*. Upload an image (or drag
   one in, or use the camera), or tap one of the 13 test photos. The two models read it
   at once and the screen shows what the AI sees: what it is, how fresh it looks, and
   whether the photo would be **accepted or rejected**. The category, state and name
   are filled in from the photo, and the demo adds example amounts and prices so the
   form can be sent in a few taps.
2. **Reserve it.** A buyer finds the lot on the map (nearest first, the most urgent
   lot highlighted on the map) and reserves it.
3. **Pay.** The buyer uploads a payment proof (any image or PDF); the seller confirms it.
4. **Hand over.** The seller scans the buyer's QR with the camera from the app, or
   types the short code. The handover includes a temperature check and a reception check.
5. **Done.** Both get the digital purchase note and the impact counters move.
6. **See the AI.** The **AI model** tab shows every measurement, a photo lab, and a box
   to try any image against the live models.

The demo lots have short windows on purpose. A few minutes after loading them, a
promotion and a scheduled price change start, the seller is told that a lot is not
selling, and a lot becomes a donation. To start again:

```bash
docker compose exec app npm run demo:reset
```

The administrator has the same button on screen.

## Features

### Posting a lot

- **Photo first.** The photo is read by the models as soon as it is chosen (see
  [the AI models](#the-ai-models)) and fills in the category, item state, storage and name.
  What a photo cannot show (quantity, prices, allergens, times) is never guessed.
- Categories: fresh vegetables, proteins, dairy, bakery and prepared bases. Units in
  kg or lb, liters, or single units; storage type and temperature; allergens (the seller
  must tick "none" explicitly); item state (raw, pre-prepared, factory sealed); when it
  was prepared and the "consume within" limit.
- **Suggested price** from the category, the time left and what has sold before. The
  seller decides.
- **Price modes:** fixed, or falling on its own down to a floor the seller sets.
  Three price levels (normal, flash, last hour) follow the pickup window.
- **Scheduled changes and promotions**, and a **"not selling" alert** (at 50 % and 80 %
  of the window by default) with a one-tap lower price.
- Repeat an earlier lot with one tap.

### Market and reservations

- **Live map and list** (Leaflet + OpenStreetMap), updated by server-sent events.
  Filters: category, distance, maximum price, delivery only. Sorted **nearest first** by
  default, or most urgent first; the closest seller is ringed on the map and a card shows
  the **most urgent lot** (or the one you tapped).
- The mouse wheel scrolls the page; the map only zooms with **Ctrl + wheel**.
- A lot is **held for one buyer while they confirm**, so it can never be sold twice.
- Pickup or delivery (the seller sets a radius and a fee).
- **Donations:** unsold food goes, free, to verified community kitchens close to it.

### Handover, receipts and trust

- **QR voucher** read with the phone camera, or a short code. Safety sheet, temperature
  check and a reception check with photo; a reported problem stays open until the
  administrator settles it.
- **Purchase note** (not a tax invoice) as a PDF with a public verification link.
- **Registration with sanitary licence, administrator approval** and mutual ratings
  (weight accuracy, sanitary state, punctuality), shown as seller reputation.
- Payments happen outside the app: the buyer uploads the proof, the seller confirms it.

### Alerts

- Buyers hear about lots that match them (distance, kind of kitchen, what they buy),
  with the reason, and can follow sellers.
- Every alert can also reach the device with the app closed (**web push**).

### Impact

- Food rescued, CO₂e avoided, meals, money recovered and saved, rescue rate and time to
  reservation, for the network and for each business, with a monthly CSV and PDF.

### Interface

- English by default, Spanish one tap away (every text lives in `messages/en.json` and
  `messages/es.json`, and a test makes sure both have the same keys).
- Phone-first design with a desktop **web mode**; metric or imperial units; each
  business's own currency and time zone.
- Demo mode: one-tap accounts, a seed with a history, and a reset button.

### Administrator

- Approves or rejects registrations, settles disputes, resets the demo, tries photos
  against the models, and chooses what the models are allowed to do (below).

## The AI models

Both models run **inside the app's own server**, with ONNX Runtime on the CPU. No photo
leaves the machine and nothing is sent to an outside service. Together they take a
median of **45 ms per photo** (95 % under 131 ms).

| | Gatekeeper | Freshness |
| --- | --- | --- |
| File | `models/gatekeeper.onnx` + `.json` | `models/freshness.onnx` + `.json` |
| Version | `gatekeeper-mobilenetv3-2026-12-v1` | `mobilenetv3-small-2026-12-v2` |
| Question | What does the photo show? | How fresh does the food look? |
| Classes | `PRODUCE`, `PROTEIN`, `BAKERY`, `PACKAGED`, `NOT_FOOD` | `FRESH`, `AGING`, `SPOILED` |
| Network | MobileNetV3-small, 224 × 224, ImageNet mean/std | MobileNetV3-small, 224 × 224, ImageNet mean/std |
| Training | `ml/train_dos_modelos_colab.ipynb`: AdamW, lr 3e-4 with cosine decay, 12 epochs | Same notebook, plus a v1 to compare against |

**Training data** (all public, the dataset scripts drop near-duplicate photos): chicken,
fish, bread, meat and fruit/vegetable freshness sets with fresh and spoiled examples,
Food-5K (food / not food) and the Grocery Store Dataset (packaged goods). The scripts
that build the sets are `ml/prepare_dataset.py`, `ml/prepare_two_models.py` and
`ml/prepare_v3.py`. The training photos are not in the repository.

**How a photo is used** (`src/lib/freshness-model.ts`, `src/lib/freshness.ts`):

1. The **gatekeeper** looks first. If it is at least 85 % sure the photo is not food,
   the photo can be refused. If it is at least 70 % sure it is a sealed package, the
   freshness is *not* judged (the expiry date rules, not the look).
2. Only open food goes on to the **freshness model**, which gives a probability for
   fresh, ageing and spoiled.
3. If the gatekeeper is at least 60 % sure about a category, the form is filled in:
   category, item state, storage default and a name. Never allergens, quantities,
   prices or dates.
4. A model that fails never stops a seller: the lot is published without a reading.

**What the administrator controls** (all off by default, one panel):

| Setting | Effect |
| --- | --- |
| Advance urgency | An ageing or spoiled-looking lot moves to a lower price level sooner, and buyers get a "best used soon" alert |
| Block photos in bad condition | Refuses a photo of food that looks spoiled above a chosen certainty (50–99 %) |
| Reject photos that are not food | Refuses photos the gatekeeper is sure are not food |

The admin panel and the **AI model** tab both have a tester: pick or upload an image
and see every probability. In **demo mode** the blocks are turned on, so a spoiled or
non-food photo is visibly rejected; see the recommendation below for real use.

To use other models, put the `.onnx` and its `.json` (input size, mean/std, labels) in
`models/`, or point `FRESHNESS_MODEL` / `GATEKEEPER_MODEL` at them.

## What we tested, and what we found

Everything below is written up, with the per-photo CSVs and charts, in
[`ml/RESULTADOS.md`](ml/RESULTADOS.md) (Spanish) and shown in the app on the **AI model**
tab. The test ran the real app code (`src/lib/freshness-model.ts`) on **13,667 photos
and 41,001 inferences**, with 0 read errors.

### Where the test photos come from

| Set | Photos | How independent it is |
| --- | --- | --- |
| Held out from freshness | 2,285 | Not used for training; looks like the training photos |
| Held out from the gatekeeper | 2,202 | Same |
| Blind test | 600 | Products no model saw |
| Fruit and vegetables (separate folder) | 5,200 | Not used for training; same public sources, there can be near-identical photos |
| New products (okra, bitter melon, capsicum) | 1,000 | Products never seen |
| Prepared dishes (Food-5K) | 2,000 | Never seen |
| **Internet (Wikimedia Commons)** | **380** | **Completely unrelated.** Closest to what a real user will upload. Checked by eye, and 401 photos that did not fit their group (drawings, cooked dishes, maps) were removed |

### Freshness model: version 1 against version 2

Blocking at 90 % certainty. "Spoiled blocked" is good, "fresh blocked" is a mistake.

| Product | Photos | Accuracy v1 → v2 | Spoiled blocked v1 → v2 | Fresh blocked v1 → v2 |
| --- | --- | --- | --- | --- |
| Fruit | 599 | 98.7 → 98.8 % | 92.5 → 92.5 % | 0.0 → 0.3 % |
| Vegetable | 578 | 96.0 → 96.4 % | 89.9 → 93.5 % | 0.3 → 1.3 % |
| Meat | 268 | 56.3 → **100.0 %** | 100.0 → 100.0 % | 0.0 → 0.0 % |
| Chicken | 59 | 30.5 → **100.0 %** | 7.7 → **84.6 %** | 0.0 → 0.0 % |
| Fish | 719 | 46.0 → **83.4 %** | 60.0 → 76.8 % | **73.5 → 0.0 %** |
| Bread | 62 | 32.3 → **96.8 %** | 88.9 → 88.9 % | **35.8 → 0.0 %** |
| Fruit and vegetables (separate folder) | 5,200 | 76.3 → 78.8 % | 49.7 → 61.3 % | 5.1 → 7.6 % |
| New products | 1,600 | 63.3 → 72.1 % | 27.5 → 31.0 % | 3.6 → 4.1 % |

![Fresh food wrongly blocked](ml/resultados/fresco_bloqueado.png)
![Spoiled food blocked](ml/resultados/podrido_bloqueado.png)
![Freshness confusion matrix, v2](ml/resultados/matriz_frescura.png)

On the held-out set, version 2 also detects **ageing** in 77.7 % of the ageing photos
(version 1: 4.8 %), see [`models/comparacion_v1_v2.md`](models/comparacion_v1_v2.md).
In our spot checks with real-world photos it did not return `AGING`, so treat that
class with care.

### Gatekeeper

| Real class | Photos | Gets the class right | Rejected as not food | Treated as packaged |
| --- | --- | --- | --- | --- |
| Produce | 500 | 98.2 % | 0.0 % | 0.0 % |
| Protein | 359 | 100.0 % | 0.0 % | 0.0 % |
| Bakery | 62 | 96.8 % | 0.0 % | 0.0 % |
| Packaged | 781 | 100.0 % | 0.0 % | 100.0 % |
| Not food | 500 | 99.8 % | 97.6 % | 0.0 % |

![Gatekeeper confusion matrix](ml/resultados/matriz_portero.png)

### The whole app, per photo

With both blocks on. "Unchecked" means the gatekeeper took it for a package.

| Set | Kind | Photos | Published | Blocked as spoiled | Rejected: not food |
| --- | --- | --- | --- | --- | --- |
| Held out | fresh | 913 | 99.2 % | 0.5 % | 0.2 % |
| Held out | spoiled | 1,036 | 12.6 % | 87.2 % | 0.2 % |
| Fruit and vegetables (separate folder) | fresh | 2,600 | 90.6 % | 7.3 % | 2.1 % |
| Fruit and vegetables (separate folder) | spoiled | 2,600 | 36.6 % | 58.1 % | 5.3 % |
| New products | fresh | 500 | 95.4 % | 3.4 % | 1.2 % |
| New products | spoiled | 500 | 72.0 % | 24.6 % | 3.4 % |
| Prepared dishes (never seen) | food | 2,000 | 66.3 % | 17.0 % | 16.7 % |

### Blocking threshold

Over 7,149 fresh and spoiled photos:

| Threshold | Spoiled blocked | Fresh blocked |
| --- | --- | --- |
| 50 % | 80.7 % | 15.8 % |
| 70 % | 76.1 % | 11.5 % |
| 80 % | 72.6 % | 8.8 % |
| 85 % | 70.5 % | 7.3 % |
| 90 % | 66.4 % | 5.6 % |
| 95 % | 57.2 % | 3.1 % |

![Effect of the threshold](ml/resultados/umbral.png)

### Internet photos (the honest test)

| Group | Photos | The right answer | Accuracy | Published | Blocked | Not food |
| --- | --- | --- | --- | --- | --- | --- |
| Fresh fruit and vegetables | 83 | publish | 78.3 % | 65 | 3 | 15 |
| Fresh bread | 58 | publish | 86.2 % | 50 | 3 | 5 |
| Raw meat, chicken and fish | 53 | publish | 62.3 % | 33 | 2 | 18 |
| Spoiled fruit and vegetables | 23 | block | 69.6 % | 7 | 16 | 0 |
| Moldy bread | 13 | block | 38.5 % | 4 | 5 | 4 |
| Cans | 21 | not rejected, not judged | **0.0 %** | 5 | 3 | 13 |
| Boxes and packages | 30 | not rejected, not judged | **0.0 %** | 10 | 3 | 17 |
| Things that are not food | 99 | reject | 96.0 % | 4 | 0 | 95 |

![Accuracy on internet photos](ml/resultados/internet.png)
![Examples of failures](ml/resultados/fallos_internet.jpg)

### The photo lab in the app

The **AI model** tab has 13 real photos (Wikimedia Commons) with what both models
answered on those very files: 3 fresh (vegetables, bread, raw meat), 2 half spoiled (very
ripe bananas, stale bread), 3 spoiled (moldy clementine, rotten tomato, moldy bread), 4
not food (dog, laptop, bicycle, building) and 1 sealed can. Two of them are **marked as
known misses on purpose**: the stale bread (the model says fresh, 94 %) and the can (it is
taken for not food). Anyone can also upload any image to try it live. The readings
come from `ml/probe_samples.mjs`; the photos are in `public/samples/`.

### Verdict

**Version 2 is clearly better than version 1 and stays.** The automatic blocks are not
ready for photos unlike the training ones.

| Admin setting | Recommendation | Why |
| --- | --- | --- |
| Advance urgency | Safe to turn on | If it is wrong, it does not stop anyone from posting |
| Block photos in bad condition | Keep off until tested with real photos | On unused fruit and vegetables it blocks 7 % of fresh food by mistake and only catches 58 % of the spoiled |
| Reject photos that are not food | **Keep off** | It would reject many cans, packages and raw meat photos from the internet |

**What improved:** fresh fish wrongly blocked fell from 73.5 % to 0.0 %, fresh bread from
35.8 % to 0.0 %, and spoiled chicken caught rose from 7.7 % to 84.6 %.

**What fails:**

1. **Packaged goods.** The gatekeeper knows 100 % of the packages of its source set and
   *none* of the 51 from the internet (cans and boxes): it learned one source's photo
   style, not what a package is.
2. **Food rejected as "not food"** on internet photos: raw meat, chicken and fish 34 %,
   fresh fruit and vegetables 18 %, bread 9 %.
3. **Prepared dishes**, which it never saw: 17 % rejected as not food and 17 % blocked as spoiled.
4. **Spoiled food that slips through:** on new photos 30 % to 72 % get published.

Asking the gatekeeper for more certainty does not fix it: at 95 % it would still reject
38 % of the cans and 23 % of the raw meat, and catch fewer non-food photos (80 % instead of 96 %).

**What we would do next:** collect varied photos of cans and boxes from several sources and
retrain the gatekeeper; add market stalls, butcher displays and prepared dishes to training;
limit blocking to the categories the model knows (vegetables, proteins, bakery); and test
with phone photos taken in real businesses before turning any block on.

### Limits of these tests

- The held-out photos and the separate fruit and vegetable folder come from the same
  sources as the training, so their figures are optimistic.
- The internet labels come from the search and a check by eye, not from a specialist.
- A photo that "looks fresh" does not make the food safe: the app does not replace
  inspection or the expiry date.
- There are no tests with phone photos taken in real businesses.

## Automated tests

```bash
npm test                    # 75 unit tests
npm run test:integration    # needs the database and Redis
npm run typecheck
npm run lint
```

- **Unit tests** (`tests/`): price levels and suggested prices, scheduled changes and
  promotions, lot validation, market filters, buyer matching and alerts, QR vouchers,
  access rules, profile validation, impact and dashboards, formats and units,
  push and the service worker, image upload safety (type by content, size, paths),
  English/Spanish key parity, and the model readings (gatekeeper decisions, urgency,
  blocking).
- **Integration tests** (`tests/integration/`, real PostgreSQL and Redis): reservations
  and the "one lot, one buyer" race, payments, the full handover, donations, "not selling"
  alerts, schedules, buyer alerts, push and trust (registration papers, approval, ratings, and a reception problem staying open until the administrator settles it).

## Architecture

```mermaid
flowchart LR
  Browser -- pages and server actions --> App[Next.js app]
  App -- live events (SSE) --> Browser
  App --> DB[(PostgreSQL)]
  App <--> Redis[(Redis: sessions, locks, geo index, pub/sub)]
  App --> ONNX[ONNX Runtime: gatekeeper + freshness]
  Worker[Worker: time limits, prices, alerts, donations] --> DB
  Worker <--> Redis
```

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind 4, next-intl.
- **PostgreSQL 16** with Prisma 7 is the source of truth. **Redis 7** keeps what is
  short-lived or can be rebuilt (sessions, locks, the geo index, pub/sub).
- **ONNX Runtime (`onnxruntime-node`) and sharp** run the two models inside the app.
- A **worker** does what depends on the clock (expiring lots, price changes, alerts,
  automatic donations), so nothing waits for someone to open a screen.
- Identity always comes from the session. Every action checks role and ownership again,
  and state changes are conditional updates, so races have one winner.

| Folder | Contents |
| --- | --- |
| `src/app` | Screens, server actions and API routes |
| `src/components` | Shared UI: shell, tab bar, map, lot card, photo input and results |
| `src/lib` | Business rules, mostly testable without a browser |
| `src/worker` | The background process |
| `messages` | Every visible text, in English and Spanish |
| `models` | The two ONNX models and their descriptions, plus the v1/v2 comparison |
| `ml` | Dataset scripts, training notebooks, the test results and charts |
| `prisma` | Schema, migrations, demo seed and the seed photos |
| `public/samples` | The 13 test photos of the lab |
| `tests` | Unit and integration tests |

## Development

Node 22.9 or newer, and Docker.

```bash
docker compose up -d db redis   # PostgreSQL on 5440, Redis on 6390
cp .env.example .env            # first time only
npm install
npm run db:deploy
npm run db:seed
npm run dev                     # the app
npm run worker                  # in another terminal
```

If `docker compose up` was running, stop the app and the worker first:
`docker compose stop app worker`.

To rebuild the model results page after changing `ml/RESULTADOS.md`:
`python ml/make_results_data.py`. To read a folder of photos with both models:
`node ml/probe_samples.mjs <folder> <output.json>`.

## Configuration

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Connections (compose sets them for you) |
| `DEMO_MODE` | `true` seeds the fictional businesses and allows one-tap sign-in. Never with real data |
| `APP_URL` | Public address written inside QR codes and PDFs. Required in production |
| `FRESHNESS_MODEL`, `GATEKEEPER_MODEL` | Paths to other `.onnx` models (defaults in `models/`) |
| `UPLOADS_DIR` | Folder for uploaded photos (a volume in Docker) |
| `POSTGRES_PASSWORD`, `APP_PORT`, `DB_PORT`, `REDIS_PORT` | Compose settings |

## Photo credits

The 20 seed photos and the 13 lab photos come from Wikimedia Commons, under their own
licences. Author, licence and page of every one are in
[`prisma/demo-photos/CREDITS.md`](prisma/demo-photos/CREDITS.md). The internet test
photos are listed with their authors in `ml/RESULTADOS.md` and `ml/resultados/fuentes_web.csv`.

## Before using real data

- Keep `DEMO_MODE` off (docker compose does unless `.env` turns it on): demo accounts let anyone in.
- Keep the model blocks off until you have tested them with photos from your own
  businesses (see the verdict above).
- Serve it over HTTPS and set `APP_URL` to the public address. Push alerts only work
  over HTTPS or on `localhost`, so not from a phone on the Wi-Fi address.
- Set `POSTGRES_PASSWORD` in `.env` before the database is first created.
- Put the app behind a proxy that sets `x-forwarded-for`: the rate limits on sign-in and
  sign-up tell callers apart by it.
