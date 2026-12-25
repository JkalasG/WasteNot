<p align="center">
  <img src="propuesta/seleccionado/banners/banner-02-dark-tech-logistica.png" alt="WasteNot: turn kitchen surplus into today's prep" width="100%">
</p>

# WasteNot

*[Léelo en español](README.es.md)*

**A market that lasts hours, not days.** A bakery, restaurant or hotel posts a lot of food
it will not use today. Kitchens nearby see it on a live map, reserve it, and the handover is
validated with a QR code. Two AI models read the photo of every lot, on our own server, and
every kilo rescued is counted at the handover.

Built for **Arbiter Hacks V1** (Theme Track "Rethinking Waste") and submitted to
**SLAY HACKS 2026**.

![Judge mode: three live phones and a guide that explains what each action does](screenshots/judge-mode.png)

| | |
| --- | --- |
| **13,667** photos and **41,001** model readings in the tests, 0 read errors | **45 ms** median to read one photo on the server's CPU (95 % under 131 ms) |
| **73.5 % → 0 %** fresh fish wrongly blocked, model v1 → v2 | **7.7 % → 84.6 %** spoiled chicken caught, model v1 → v2 |
| **99.2 %** of fresh test photos published, **87.2 %** of spoiled ones blocked | **96 %** of non-food internet photos rejected, and the **failures are published too** |
| **0** photos leave the server: both models run inside the app | **87** unit tests, plus integration tests |

## Try it in 60 seconds

You need Docker, and Chrome (Edge and other Chromium browsers should work too; judge mode was tested in Chrome).

```bash
cp .env.example .env     # on Windows: copy .env.example .env
docker compose up --build
```

Open <http://localhost:3000>. With `DEMO_MODE=true` (which `.env.example` sets) the front page
is **judge mode**: three phones side by side, already signed in as three different fictional
businesses, and a guide on the right.

| Phone | Business | What it shows |
| --- | --- | --- |
| Seller | Panadería La Espiga | Posting a lot from a photo |
| Buyer | Comedor Sabor de Casa | The live map and reservations |
| Community kitchen | Manos Unidas | The same market, from the kitchen that receives donations |

The guide says nothing until you act. Then it explains what just happened, what the other
phones see, and what to do next, and it lights up the phone where that happens:

1. **On the seller phone, tap a sample photo.** The two models read it and fill in the form.
   The guide shows what they saw: what it is, how fresh it looks, in how many milliseconds.
2. **Try the moldy bread and the dog, or upload your own photo.** Spoiled food and non-food are
   refused before anyone can buy.
3. **Publish the lot.** It appears on the buyer and kitchen maps, nearest first.
4. **Reserve it on the buyer phone.** The lot is held for that buyer, so it can never be sold twice.
5. **Pay, confirm and hand over.** The buyer uploads a payment proof, the seller confirms it
   and scans the buyer's QR. Both get a purchase note and the impact counters move.
6. **Wait a few minutes.** A lot that does not sell becomes a free donation for verified
   community kitchens.

"Enter the real app" (top right) opens the normal sign-in, and the green button at the top left
of the app comes back to judge mode. Each phone also has "Open full screen".

> Each phone keeps its own sign-in on its own `*.localhost` address, so judge mode works when
> you open `http://localhost:3000` in Chrome. On any other address the page falls back
> to a step-by-step tour with the same scenarios, one phone at a time. To start over:
> `docker compose exec app npm run demo:reset`.

The first start creates the demo data: **30 fictional businesses** in La Paz (Bolivia) and
Austin (Texas), about 30 lots on sale with real photos from Wikimedia Commons, and **28 finished
exchanges** (8 of them donations) so the impact screen is never empty. The interface is in
English by default and in Spanish with the `ES | EN` switch.

## The problem

Roughly a third of the food produced in the world is lost or wasted (FAO). A large share of
that surplus is perfectly good: this morning's bread, vegetables cut for a lunch service that
was quieter than planned, portioned meat from a banquet. It is thrown away because the business
that has it and the kitchen that needs it never find each other before the food expires, and
because nobody has time to organise it.

Consumer apps sell surplus bags to individuals. WasteNot is the other side: **business to
business, in hours instead of days**, with a free donation as the fallback, and with the effect
measured at each handover instead of estimated afterwards.

## What it does

- **Photo first.** The photo of a lot is read as soon as it is chosen and fills in the category,
  item state, storage and name. Quantity, prices, allergens and times are never guessed.
- **Falling prices.** The price drops as the pickup window closes. The seller can also set a
  floor, schedule changes, and gets a "not selling" alert with a one-tap lower price.
- **Live map.** Leaflet and OpenStreetMap, updated by server-sent events, nearest first or
  most urgent first, with filters by category, distance and price.
- **One lot, one buyer.** A lot is held for one buyer while they confirm. Reservations are
  conditional updates, so a race has exactly one winner (there is an integration test for it).
- **Donations.** A lot that does not sell becomes free for verified community kitchens nearby.
- **A handover you can audit.** QR voucher read with the phone camera (or a short code),
  temperature check, reception check with a photo, a digital purchase note with a public
  verification link, and mutual ratings. A reported problem stays open until the
  administrator settles it.
- **Alerts.** Buyers hear about lots that match them, with the reason, even with the app closed
  (web push).
- **Registration with a sanitary licence** and administrator approval.

## Impact, measured

For each completed exchange the app stores the weight at the moment of handover, and from it:

| Measure | How it is computed |
| --- | --- |
| **Food rescued (kg)** | Weight of the lot at handover, split into sold and donated |
| **CO₂e avoided (kg)** | kg rescued × the emission factor of its category (`src/lib/impact.ts`): vegetables 0.53, poultry-based proteins 9.87, dairy 3.15, bakery 1.57, prepared bases 2.09 kg CO₂e per kg. From Poore & Nemecek (2018), Science, as published by [Our World in Data](https://ourworldindata.org/grapher/ghg-per-kg-poore). An estimate, not a measurement |
| **Meal equivalents** | kg rescued ÷ 0.42 kg per meal, the factor [WRAP](https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap) recommends |
| **Money recovered / saved** | What the seller recovers and what the buyer saves against the reference price. Delivery fees are excluded: they pay for transport, not food |
| **Rescue rate** | Of the food published and already closed, the share (in kg) that was handed over instead of expiring |
| **Time to reservation** | Average time between publishing and the buyer's reservation |
| **Share of a seller's own waste** | Each seller can enter a weekly waste baseline; the profile shows what part of it was rescued in the last 30 days |

The **Impact** screen shows these for the whole network and for the signed-in business, with a
monthly CSV and PDF, and cites the source of every factor. The numbers in the demo come from
fictional businesses and a seeded history.

## The AI, and where it falls short

Two MobileNetV3-small classifiers run **inside the app's own server** with ONNX Runtime on the
CPU. No photo leaves the machine and nothing is sent to an outside service. Together they take
a median of **45 ms per photo** (95 % under 131 ms).

| | Gatekeeper | Freshness |
| --- | --- | --- |
| Question | What does the photo show? | How fresh does the food look? |
| Classes | `PRODUCE`, `PROTEIN`, `BAKERY`, `PACKAGED`, `NOT_FOOD` | `FRESH`, `AGING`, `SPOILED` |
| Files | `models/gatekeeper.onnx` + `.json` | `models/freshness.onnx` + `.json` |
| Training | `ml/train_dos_modelos_colab.ipynb` (PyTorch, Colab) | Same notebook, plus a v1 to compare against |

Training data is all public: chicken, fish, bread, meat and fruit/vegetable freshness sets,
Food-5K (food / not food) and the Grocery Store Dataset (packaged goods). The dataset scripts
are in `ml/`; the photos are not in the repository.

**How a photo is used** (`src/lib/freshness-model.ts`, `src/lib/freshness.ts`):

1. The gatekeeper looks first. If it is at least 85 % sure the photo is not food, the photo can
   be refused. If it is at least 70 % sure it is a sealed package, freshness is *not* judged:
   the expiry date rules, not the look.
2. Only open food goes on to the freshness model.
3. If the gatekeeper is at least 60 % sure about a category, the form is filled in. Never
   allergens, quantities, prices or dates.
4. A model that fails never stops a seller: the lot is published without a reading.

**The AI informs and people decide.** What the models may do is an administrator setting, and
the blocks are **off by default**:

| Setting | Effect | Recommendation |
| --- | --- | --- |
| Advance urgency | An ageing or spoiled-looking lot moves to a lower price level sooner | Safe to turn on: if it is wrong, it does not stop anyone from posting |
| Block photos in bad condition | Refuses a photo of food that looks spoiled | Keep off until tested with real photos |
| Reject photos that are not food | Refuses photos the gatekeeper is sure are not food | **Keep off** |

In demo mode the blocks are on, so a spoiled or non-food photo is visibly rejected.

### What the tests found

We ran the real app code on **13,667 photos and 41,001 inferences**, including 380 unrelated
photos from the internet, and published the result per photo (CSVs and charts in `ml/resultados/`).
**Version 2 is clearly better than version 1.**

**Version 1 → version 2** (blocking at 90 % certainty; "fresh blocked" is a mistake):

| Product | Photos | Accuracy | Spoiled blocked | Fresh blocked |
| --- | --- | --- | --- | --- |
| Meat | 268 | 56.3 → **100 %** | 100 → 100 % | 0 → 0 % |
| Chicken | 59 | 30.5 → **100 %** | 7.7 → **84.6 %** | 0 → 0 % |
| Fish | 719 | 46.0 → **83.4 %** | 60.0 → 76.8 % | **73.5 → 0 %** |
| Bread | 62 | 32.3 → **96.8 %** | 88.9 → 88.9 % | **35.8 → 0 %** |
| Fruit | 599 | 98.7 → 98.8 % | 92.5 → 92.5 % | 0 → 0.3 % |
| Vegetable | 578 | 96.0 → 96.4 % | 89.9 → 93.5 % | 0.3 → 1.3 % |

| Fresh food wrongly blocked | Spoiled food blocked |
| --- | --- |
| ![Fresh food wrongly blocked, v1 and v2](ml/resultados/fresco_bloqueado.png) | ![Spoiled food blocked, v1 and v2](ml/resultados/podrido_bloqueado.png) |

**The whole app, photo by photo** (both blocks on): on held-out photos, **99.2 %** of fresh food
is published and **87.2 %** of spoiled food is blocked. The gatekeeper recognises the right class
for 96.8 % to 100 % of produce, protein, bakery and packaged photos, and rejects **97.6 %** of
non-food photos.

**On unrelated internet photos** (the honest test, closest to what a real user uploads):

| Group | Photos | Right answer | Accuracy |
| --- | --- | --- | --- |
| Things that are not food | 99 | reject | **96.0 %** |
| Fresh bread | 58 | publish | 86.2 % |
| Fresh fruit and vegetables | 83 | publish | 78.3 % |
| Spoiled fruit and vegetables | 23 | block | 69.6 % |
| Raw meat, chicken and fish | 53 | publish | 62.3 % |
| Moldy bread | 13 | block | 38.5 % |
| Cans | 21 | do not judge | **0 %** |
| Boxes and packages | 30 | do not judge | **0 %** |

![Accuracy on internet photos](ml/resultados/internet.png)

**The blocking threshold is a trade-off.** At 90 % the app blocks 66.4 % of spoiled and 5.6 % of
fresh photos (7,149 photos). At 95 % it blocks only 57.2 % of spoiled food (3.1 % of fresh).
Version 2 also detects *ageing* in 77.7 % of the ageing photos (version 1: 4.8 %), but in our
spot checks with real-world photos it did not return that class, so we treat it with care.

### Try it yourself: the 13-photo lab

The **AI model** tab (and the seller form in judge mode) has 13 real photos from Wikimedia
Commons with what both models answered on those very files. With the blocks on, as in demo mode:

| Photo | What the models say | What WasteNot does |
| --- | --- | --- |
| Fresh vegetables | Produce 97.4 % · Fresh 99.7 % | Accepts, fills in the form |
| Fresh bread | Bakery 97.6 % · Fresh 99.9 % | Accepts |
| Raw meat | Protein 89.8 % · Fresh 98.9 % | Accepts |
| Very ripe bananas | Produce 90.7 % · Spoiled 80.6 % | Accepts, **price drops sooner** (under the 90 % block) |
| Stale bread | Bakery 97.9 % · Fresh 94.4 % | Accepts as fresh: **a known miss** |
| Moldy clementine | Produce 64.9 % · Spoiled 99.5 % | Refuses |
| Rotten tomato | Produce 81.0 % · Spoiled 97.7 % | Refuses |
| Moldy bread | Bakery 95.6 % · Spoiled 98.1 % | Refuses |
| Dog, laptop, bicycle, building | Not food 97.2 % to 99.2 % | Refuses |
| Sealed can | Not food 97.8 % | Refuses: **a known miss**, a sealed can should be judged by its expiry date |

The lab photos are the clear cases: moldy bread from random internet photos is caught only 38.5 %
of the time. You can also upload **any** image and see the live answer. A rotten apple that is not
part of the lab was read as *fruit or vegetables 98.4 %, spoiled 99.6 %* and refused in under
two seconds. The readings come from `ml/probe_samples.mjs`; the photos are in `public/samples/`.

**What fails, and we say it out loud:**

1. **Packaged goods.** The gatekeeper knows 100 % of the packages of its source set and *none*
   of the 51 cans and boxes from the internet: it learned one source's photo style, not what a
   package is.
2. **Food rejected as "not food"** on internet photos: raw meat, chicken and fish 34 %, fresh
   fruit and vegetables 18 %, bread 9 %.
3. **Prepared dishes**, which it never saw: 17 % rejected as not food and 17 % blocked as spoiled.
4. **Spoiled food that slips through:** on new photos 30 % to 72 % are still published. Moldy
   bread on internet photos is blocked only 38.5 % of the time.
5. **Optimistic numbers.** The held-out photos come from the same sources as the training, and
   the internet labels come from a search and a check by eye, not from a specialist.

That is why the blocks stay off. A photo that "looks fresh" does not make food safe: the app does
not replace inspection or the expiry date. There are no tests with phone photos taken in real
businesses yet.

The full write-up, with the per-photo CSVs, confusion matrices, the blocking-threshold curve and
the limits of these tests, is in [`ml/RESULTS.md`](ml/RESULTS.md) (English) and
[`ml/RESULTADOS.md`](ml/RESULTADOS.md) (Spanish).

**What we would do next:** collect varied photos of cans and boxes from several sources and
retrain the gatekeeper; add market stalls, butcher displays and prepared dishes to training;
limit blocking to the categories the model knows (vegetables, proteins, bakery); and test with
phone photos taken in real businesses before turning any block on.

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
- **PostgreSQL 16** with Prisma 7 is the source of truth. **Redis 7** keeps what is short-lived
  or can be rebuilt (sessions, locks, the geo index, pub/sub).
- **ONNX Runtime (`onnxruntime-node`) and sharp** run the two models inside the app.
- A **worker** does what depends on the clock (expiring lots, price changes, alerts, automatic
  donations), so nothing waits for someone to open a screen.
- Identity always comes from the session. Every action checks role and ownership again, and
  state changes are conditional updates, so races have one winner.

| Folder | Contents |
| --- | --- |
| `src/app` | Screens, server actions and API routes (`judge/` is judge mode) |
| `src/components` | Shared UI: shell, tab bar, map, lot card, photo input and results |
| `src/lib` | Business rules, mostly testable without a browser |
| `src/worker` | The background process |
| `messages` | Every visible text, in English and Spanish |
| `models` | The two ONNX models and their descriptions, plus the v1/v2 comparison |
| `ml` | Dataset scripts, training notebooks, the test results and charts |
| `prisma` | Schema, migrations, demo seed and the seed photos |
| `public/samples` | The 13 test photos of the lab |
| `tests` | Unit and integration tests |

## Demo accounts

Every email ends in `@demo.wastenot.test` and the password is `demo1234`. The sign-in form
already comes filled with a seller account, and every demo account is one tap on the login page.

| Role | Accounts |
| --- | --- |
| Seller | `espiga@`, `mesa-andina@`, `dulce-luna@`, `hotel-plaza@`, `altiplano@`, `wayra@`, `sabores-valle@`, `illimani-cafe@` (La Paz); `sunrise@`, `green-fork@`, `bluebonnet@`, `capitol-view@`, `lone-star@`, `hill-country@`, `barton@` (Austin) |
| Buyer | `sabor-de-casa@`, `los-pinos@`, `santa-rita@`, `dona-rosa@` (La Paz); `eastside@`, `southside@` (Austin) |
| Community kitchen | `manos-unidas@`, `alto-solidario@` (La Paz); `community-table@`, `hope-pantry@`, `mueller-kitchen@` (Austin) |
| Not yet verified | `cafe-nuevo@`, `nuevo-amanecer@`, `zilker-cafe@` |
| Administrator | `admin@demo.wastenot.test` |

On a phone on the same Wi-Fi, open `http://<computer IP>:3000` (judge mode needs `localhost`, so
you get the normal app there).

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

```bash
npm test                    # 87 unit tests
npm run test:integration    # needs the database and Redis
npm run typecheck
npm run lint
```

- **Unit tests** (`tests/`): price levels and suggested prices, scheduled changes and promotions,
  lot validation, market filters, buyer matching and alerts, QR vouchers, access rules, profile
  validation, impact and dashboards, formats and units, push and the service worker, image upload
  safety, English/Spanish key parity, the model readings (gatekeeper decisions, urgency,
  blocking) and the judge-mode guide.
- **Integration tests** (`tests/integration/`, real PostgreSQL and Redis): reservations and the
  "one lot, one buyer" race, payments, the full handover, donations, "not selling" alerts,
  schedules, buyer alerts, push and trust (registration papers, approval, ratings, and a
  reception problem staying open until the administrator settles it).

To rebuild the model results page after changing `ml/RESULTADOS.md`: `python ml/make_results_data.py`.
To read a folder of photos with both models: `node ml/probe_samples.mjs <folder> <output.json>`.

## Judge mode on a public server

The three phones need a host name each (cookies belong to a host), so on a server they are
subdomains of one domain. With `DEMO_MODE=true` and `APP_URL=https://demo.example.com`:

1. In DNS, point `demo.example.com` **and** `*.demo.example.com` (or just the three names `seller`,
   `buyer`, `kitchen`) at the server.
2. In the reverse proxy, send all of them to the app (port 3000), with HTTPS. A wildcard
   certificate (`*.demo.example.com`) covers the four with one entry; Let's Encrypt issues it with
   a DNS challenge.
3. Restart the app. Open `https://demo.example.com/judge`: the three phones appear. Use
   `JUDGE_DOMAIN` only if the phones should live under a domain other than `APP_URL`'s.

Without those subdomains the page shows the step-by-step tour. Use a server of its own for this:
`DEMO_MODE` gives every visitor one-tap sign-in to the fictional businesses.

## Configuration

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Connections (compose sets them for you) |
| `DEMO_MODE` | `true` seeds the fictional businesses, allows one-tap sign-in and turns the front page into judge mode. Never with real data |
| `APP_URL` | Public address written inside QR codes and PDFs. Required in production |
| `JUDGE_DOMAIN` | Domain whose subdomains host the three phones of judge mode on a public server. Defaults to the host of `APP_URL`. See below |
| `FRESHNESS_MODEL`, `GATEKEEPER_MODEL` | Paths to other `.onnx` models (defaults in `models/`). Put the `.onnx` and its `.json` (input size, mean/std, labels) in `models/` |
| `UPLOADS_DIR` | Folder for uploaded photos (a volume in Docker) |
| `POSTGRES_PASSWORD`, `APP_PORT`, `DB_PORT`, `REDIS_PORT` | Compose settings |

## Photo credits

The 20 seed photos and the 13 lab photos come from Wikimedia Commons, under their own licences.
Author, licence and page of every one are in [`prisma/demo-photos/CREDITS.md`](prisma/demo-photos/CREDITS.md).
The internet test photos are listed with their authors in `ml/RESULTADOS.md` and
`ml/resultados/fuentes_web.csv`.

## Before using real data

- Keep `DEMO_MODE` off (docker compose does unless `.env` turns it on): demo accounts let anyone in.
- Keep the model blocks off until you have tested them with photos from your own businesses.
- Serve it over HTTPS and set `APP_URL` to the public address. Push alerts only work over HTTPS
  or on `localhost`, so not from a phone on the Wi-Fi address.
- Set `POSTGRES_PASSWORD` in `.env` before the database is first created.
- Put the app behind a proxy that sets `x-forwarded-for`: the rate limits on sign-in and sign-up
  tell callers apart by it.
