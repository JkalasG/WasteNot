# Model test results

*[Léelo en español](RESULTADOS.md)*

Full write-up of how the two photo models were tested, with the per-photo CSVs and charts
in [`resultados/`](resultados/). It moved here from the main README to keep that one short.
The summary and the verdict are in the [README](../README.md#the-ai-and-where-it-falls-short).

## What we tested, and what we found

Everything below is written up, with the per-photo CSVs and charts, in
[`ml/RESULTADOS.md`](RESULTADOS.md) (Spanish) and shown in the app on the **AI model**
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

![Fresh food wrongly blocked](resultados/fresco_bloqueado.png)
![Spoiled food blocked](resultados/podrido_bloqueado.png)
![Freshness confusion matrix, v2](resultados/matriz_frescura.png)

On the held-out set, version 2 also detects **ageing** in 77.7 % of the ageing photos
(version 1: 4.8 %), see [`models/comparacion_v1_v2.md`](../models/comparacion_v1_v2.md).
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

![Gatekeeper confusion matrix](resultados/matriz_portero.png)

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

![Effect of the threshold](resultados/umbral.png)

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

![Accuracy on internet photos](resultados/internet.png)
![Examples of failures](resultados/fallos_internet.jpg)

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
