# WasteNot

*[Léelo en español](README.es.md)*

A real-time B2B network that rescues food surplus. A bakery or restaurant
publishes a lot that will not be used today, kitchens nearby see it on a map,
reserve it, and the handover is validated with a QR code. Everything is
paperless, in English and Spanish.

| Market | Lot | Impact |
| --- | --- | --- |
| ![Market map](screenshots/market.png) | ![Lot detail](screenshots/lot.png) | ![Impact dashboard](screenshots/impact.png) |

## Run it

You need Docker.

```bash
cp .env.example .env     # on Windows: copy .env.example .env
docker compose up --build
```

Open <http://localhost:3000>. The first start creates fictional businesses in
La Paz and Austin and puts some lots on sale. Health check:
<http://localhost:3000/api/health>.

On a phone in the same Wi-Fi, open `http://<computer IP>:3000`.

## Try the whole flow

Enter with one tap at <http://localhost:3000/login>, or by email with the
password `demo1234`.

| Role | Account |
| --- | --- |
| Seller | `espiga@demo.wastenot.test`, `mesa-andina@demo.wastenot.test`, `sunrise@demo.wastenot.test` |
| Buyer | `sabor-de-casa@demo.wastenot.test`, `eastside@demo.wastenot.test` |
| Community kitchen | `manos-unidas@demo.wastenot.test` |
| Administrator | `admin@demo.wastenot.test` |

Use two browsers (or one normal and one private window) to see both sides.

1. As the seller, publish a lot with a photo: a price is suggested, you decide.
2. As the buyer, find it on the map and reserve it.
3. Upload a payment proof (any image or PDF); the seller confirms it.
4. The seller scans the buyer's QR with the camera from the app, or types the short
   code.
5. Both get the digital purchase note; the impact counters move.

The demo lots have short windows. A few minutes after loading them, a promotion
and a scheduled price change start, the seller is told that a lot is not selling,
and a lot becomes a donation. To start again:

```bash
docker compose exec app npm run demo:reset
```

The administrator has the same button on screen.

## What it does

- **Prices:** a suggested price from the category, the time left and what has
  sold; manual, or falling on its own down to a floor; scheduled changes and
  promotions; an alert with a one-tap lower price when nothing sells.
- **Market:** live map and list, with filters. A lot is held for one buyer while
  they confirm, so it cannot be sold twice.
- **Handover:** pickup or delivery, safety sheet, temperature check, QR voucher,
  reception check, purchase note with a public verification link and PDF. A
  reported problem stays open until the administrator settles it.
- **Donations:** unsold food goes to verified community kitchens, free.
- **Alerts:** buyers hear about lots that match them (distance, kind of kitchen,
  what they buy), with the reason, choose how far, and can follow sellers. Any
  alert can also reach the device with the app closed (web push).
- **Trust:** registration with sanitary licence, approval, mutual ratings.
- **Impact:** food rescued, CO₂e avoided, meals, money recovered and saved,
  monthly CSV and PDF, with the sources of every factor.

Payments happen outside the app: the buyer uploads the proof and the seller
confirms it. The purchase note is not a tax invoice.

## Architecture

```mermaid
flowchart LR
  Browser -- pages and server actions --> App[Next.js app]
  App -- live events (SSE) --> Browser
  App --> DB[(PostgreSQL)]
  App <--> Redis[(Redis: sessions, locks, geo index, pub/sub)]
  Worker[Worker: time limits, prices, alerts, donations] --> DB
  Worker <--> Redis
```

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind 4, next-intl.
- **PostgreSQL 16** with Prisma 7 is the source of truth. **Redis 7** keeps what
  is short-lived or can be rebuilt.
- A **worker** does what depends on the clock, so nothing waits for someone to
  open a screen.
- Identity always comes from the session. Every action checks role and ownership
  again, and state changes are conditional updates, so races have one winner.

| Folder | Contents |
| --- | --- |
| `src/app` | Screens, server actions and API routes |
| `src/lib` | Business rules, mostly testable without a browser |
| `src/worker` | The background process |
| `messages` | Every visible text, in English and Spanish |
| `prisma` | Schema, migrations and demo seed |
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

```bash
npm test                        # unit tests
npm run test:integration        # needs db and redis
npm run typecheck
npm run lint
```

## Photo classifier

Every lot photo goes through an ONNX model that reads it as `FRESH`, `AGING` or
`SPOILED`. The administrator chooses, in the admin panel, what that counts for:
advance the urgency of ageing lots (lower price level sooner, and a "best used
soon" alert to buyers) and block photos of spoiled food above a chosen
certainty. Both start off. If the model fails, lots are published without a reading.

The model is `models/freshness.onnx`, with `models/freshness.json` describing
its input size, normalisation and labels. **The one in the repository is a test
stand-in**: it only follows how bright the photo is (`models/make_placeholder.py`
builds it). To use a real one, put its `.onnx` and `.json` there, or point
`FRESHNESS_MODEL` at another path, and set `"placeholder": false`.

An optional first model, `models/gatekeeper.onnx` with its `.json` (or
`GATEKEEPER_MODEL`), looks first at what the photo shows. A photo that is not
food can be refused (off by default), a sealed package is not judged by its
looks, and only open food goes on to the freshness model. It is trained with
`ml/train_dos_modelos_colab.ipynb`; without the file, the app works as before.

## Before using real data

- Keep `DEMO_MODE` off (docker compose does unless `.env` turns it on): demo accounts let anyone in.
- Serve it over HTTPS and set `APP_URL` to the public address. Push alerts only
  work over HTTPS or on `localhost`, so not from a phone on the Wi-Fi address.
- Set `POSTGRES_PASSWORD` in `.env` before the database is first created.
- Put the app behind a proxy that sets `x-forwarded-for`: the rate limits on
  sign-in and sign-up tell callers apart by it.
