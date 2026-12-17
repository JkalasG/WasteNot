"""
Arma los dos ZIP para Google Drive a partir de dataset/ y de ml/data/ (la partición con la que se entrenó v1):

  ml/wastenot_frescura_v2.zip   FRESH | AGING | SPOILED   (incluye el modelo v1 para compararlo)
  ml/wastenot_portero.zip       PRODUCE | PROTEIN | BAKERY | PACKAGED | NOT_FOOD

No vuelve a generar ml/data/: las fotos que v1 usó para entrenar siguen en train,
y las pruebas salen de fotos con las que v1 no entrenó.

Uso:  python ml/prepare_two_models.py
"""

from __future__ import annotations

import collections
import csv
import hashlib
import io
import json
import os
import random
import re
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

SEED = 42
SHORT_SIDE = 280
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

ROOT = Path(__file__).resolve().parent.parent
DATASET = ROOT / "dataset"
OLD = ROOT / "ml" / "data"
OUT = ROOT / "ml"

CHICKEN = DATASET / "Chicken Meat Freshness.v1i.multiclass"
FISH = DATASET / "Fish Freshness.v2-x2.multiclass"
FISH_EXTRA = DATASET / "pescado" / "Resized"
FOOD5K = DATASET / "comida o nocomida"
GROCERY = DATASET / "enlatados" / "GroceryStoreDataset-master" / "dataset"
BREAD = DATASET / "BreadDataset.v2i.multiclass"
OWN_BREAD = DATASET / "pan_fresco"  # opcional: panes frescos variados; todo lo que haya cuenta como FRESH
FRUTAS = DATASET / "frutas"

# Un item es (ruta de origen, split, clase, dominio)
Item = tuple[Path, str, str, str]


def images(folder: Path) -> list[Path]:
    if not folder.is_dir():
        raise SystemExit(f"Falta la carpeta: {folder}")
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_EXTS)


def split_groups(groups: list, rng: random.Random, ratios=(0.70, 0.15, 0.15)) -> dict:
    """Reparte grupos enteros (una foto y sus copias) en train / val / test."""
    keys = sorted(groups)
    rng.shuffle(keys)
    a = round(len(keys) * ratios[0])
    b = a + round(len(keys) * ratios[1])
    return {k: ("train" if i < a else "val" if i < b else "test") for i, k in enumerate(keys)}


def roboflow_rows(folder: Path):
    """(ruta, etiquetas marcadas) de un export 'multiclass CSV' de Roboflow."""
    for split in ("train", "valid", "test"):
        with (folder / split / "_classes.csv").open(encoding="utf-8") as f:
            reader = csv.reader(f)
            header = [h.strip() for h in next(reader)]
            for row in reader:
                path = folder / split / row[0].strip()
                if path.exists():
                    yield path, {header[i] for i in range(1, len(header)) if row[i].strip() == "1"}


# ---------------------------------------------------------------- frescura


def from_v1_split() -> list[Item]:
    """Carne, frutas y verduras: la misma partición de v1. Su 'val' se divide en val y test."""
    rng = random.Random(SEED)
    out: list[Item] = []
    for old_label, label in (("0_FRESH", "0_FRESH"), ("1_SPOILED", "2_SPOILED")):
        out += [(p, "train", label, p.name.split("_")[0]) for p in images(OLD / "train" / old_label)]
        by_domain = collections.defaultdict(list)
        for p in images(OLD / "val" / old_label):
            by_domain[p.name.split("_")[0]].append(p)
        for domain, paths in sorted(by_domain.items()):
            rng.shuffle(paths)
            half = len(paths) // 2
            out += [(p, "val", label, domain) for p in paths[:half]]
            out += [(p, "test", label, domain) for p in paths[half:]]
    # Carne 'Half-Fresh': v1 nunca la usó para entrenar; aquí es AGING.
    probe = images(OLD / "aging_probe")
    where = split_groups(probe, rng)
    out += [(p, where[p], "1_AGING", "meat") for p in probe]
    return out


def chicken() -> list[Item]:
    """Segar = fresco; Busuk = podrido; Busuk + Setengah ('a medias podrido') = AGING."""
    groups: dict[str, list[Path]] = collections.defaultdict(list)
    labels: dict[str, str] = {}
    for path, tags in roboflow_rows(CHICKEN):
        if "Setengah" in tags:
            label = "1_AGING"
        elif "Busuk" in tags:
            label = "2_SPOILED"
        elif "Segar" in tags:
            label = "0_FRESH"
        else:
            continue
        stem = path.name.split(".rf.")[0]
        groups[stem].append(path)
        labels[stem] = label

    rng = random.Random(SEED)
    out: list[Item] = []
    for label in ("0_FRESH", "1_AGING", "2_SPOILED"):
        where = split_groups([s for s in groups if labels[s] == label], rng)
        for stem, split in where.items():
            copies = sorted(groups[stem])
            out += [(p, split, label, "chicken") for p in (copies if split == "train" else copies[:1])]
    return out


def fish_label(tags: set[str]) -> str | None:
    """Ojo y piel frescos = FRESH; los dos no frescos = SPOILED; uno de cada = AGING."""
    parts = []
    for part in ("Eye", "Skin"):
        states = {t.split("-")[0] == "NonFresh" for t in tags if t.endswith("-" + part)}
        if len(states) != 1:  # sin anotar, o varios peces que se contradicen
            return None
        parts.append(states.pop())
    return "2_SPOILED" if all(parts) else "1_AGING" if any(parts) else "0_FRESH"


def fish() -> list[Item]:
    groups: dict[str, list[Path]] = collections.defaultdict(list)
    tags_of: dict[str, set[str]] = collections.defaultdict(set)
    for path, tags in roboflow_rows(FISH):
        stem = path.name.split(".rf.")[0]
        groups[stem].append(path)
        tags_of[stem] |= tags
    labels = {s: fish_label(tags_of[s]) for s in groups}

    # Fotos con número seguido suelen ser del mismo pez: se reparten por bloques de 25.
    def block(stem: str) -> str:
        match = re.search(r"(\d+)", stem)
        return str(int(match.group(1)) // 25) if match else stem

    rng = random.Random(SEED)
    where = split_groups(list({block(s) for s in groups if labels[s]}), rng)
    out: list[Item] = []
    for stem in sorted(groups):
        if labels[stem]:
            split = where[block(stem)]
            copies = sorted(groups[stem])
            out += [(p, split, labels[stem], "fish") for p in (copies if split == "train" else copies[:1])]
    return out


def bread() -> list[Item]:
    """Pan fresco o con moho. Las fotos de celular se agrupan por minuto (ráfagas del mismo pan)."""
    groups: dict[str, list[Path]] = collections.defaultdict(list)
    labels: dict[str, str] = {}
    for path, tags in roboflow_rows(BREAD):
        label = "0_FRESH" if "fresh_bread" in tags else "2_SPOILED" if "moldy_bread" in tags else None
        if label:
            stem = path.name.split(".rf.")[0]
            groups[stem].append(path)
            labels[stem] = label

    def shot(stem: str) -> str:
        match = re.match(r"IMG_(\d{8})_(\d{4})", stem)
        return "".join(match.groups()) if match else stem

    rng = random.Random(SEED)
    out: list[Item] = []
    for label in ("0_FRESH", "2_SPOILED"):
        where = split_groups(list({shot(s) for s in groups if labels[s] == label}), rng)
        for stem in sorted(s for s in groups if labels[s] == label):
            split = where[shot(stem)]
            copies = sorted(groups[stem])
            out += [(p, split, label, "bread") for p in (copies if split == "train" else copies[:1])]

    if OWN_BREAD.is_dir():
        # Admite subcarpetas (un export de Roboflow) y nombres más largos que el límite de Windows.
        root = str(OWN_BREAD.resolve())
        if os.name == "nt":
            root = "\\\\?\\" + root
        own: dict[str, list[Path]] = collections.defaultdict(list)
        for folder, _, files in os.walk(root):
            for name in sorted(files):
                if Path(name).suffix.lower() in IMAGE_EXTS:
                    own[name.split(".rf.")[0]].append(Path(folder) / name)
        where = split_groups(list(own), rng)
        for stem in sorted(own):
            copies = sorted(own[stem])
            out += [(p, where[stem], "0_FRESH", "bread") for p in (copies if where[stem] == "train" else copies[:1])]
    return out


def blind() -> list[Item]:
    """Productos que ningún modelo ha visto (okra, melón amargo, capsicum): prueba ciega."""
    rng = random.Random(SEED)
    out: list[Item] = []
    seen: set[str] = set()
    for state, label in (("Fresh", "0_FRESH"), ("Rotten", "2_SPOILED")):
        for folder in sorted((FRUTAS / state).iterdir()):
            if not re.search("okara|okra|bitter|capsicum|capciscum", folder.name, re.I):
                continue
            paths = images(folder)
            rng.shuffle(paths)
            taken = 0
            for p in paths:
                digest = hashlib.md5(p.read_bytes()).hexdigest()
                if digest not in seen:
                    seen.add(digest)
                    out.append((p, "blind", label, "otros"))
                    taken += 1
                if taken == 100:
                    break
    return out


# ---------------------------------------------------------------- portero


def sample(paths: list[Path], n: int, rng: random.Random) -> list[Path]:
    paths = sorted(paths)
    rng.shuffle(paths)
    return paths[:n]


def gatekeeper(freshness: list[Item]) -> list[Item]:
    rng = random.Random(SEED)
    out: list[Item] = []
    sizes = {"train": 1200, "val": 250, "test": 250}

    # Comida fresca y podrida juntas, con los mismos splits que el modelo de frescura.
    def reuse(label: str, domains: set[str], per_domain: dict[str, int]):
        for split, n in per_domain.items():
            for domain in sorted(domains):
                pool = {}
                for src, s, _, d in freshness:
                    if s == split and d == domain:
                        pool[src.name.split(".rf.")[0]] = src  # una copia por foto
                out.extend((p, split, label, domain) for p in sample(list(pool.values()), n, rng))

    reuse("0_PRODUCE", {"fruit", "veg"}, {k: v // 2 for k, v in sizes.items()})
    reuse("1_PROTEIN", {"meat", "chicken", "fish"}, {"train": 500, "val": 100, "test": 100})
    reuse("2_BAKERY", {"bread"}, {"train": 500, "val": 100, "test": 100})

    extra = images(FISH_EXTRA / "Fish_A") + images(FISH_EXTRA / "Fish_B")

    def block(p: Path) -> str:
        return f"{p.parent.name}:{int(re.sub(chr(92) + 'D', '', p.stem) or 0) // 25}"

    where = split_groups(list({block(p) for p in extra}), rng)
    for split, n in (("train", 500), ("val", 100), ("test", 100)):
        out += [(p, split, "1_PROTEIN", "fish") for p in sample([p for p in extra if where[block(p)] == split], n, rng)]

    # Grocery Store: respeta el reparto train/val/test de sus autores.
    for split in ("train", "val", "test"):
        rows = (GROCERY / f"{split}.txt").read_text(encoding="utf-8").split("\n")
        paths = [GROCERY / r.split(",")[0].strip() for r in rows if r.strip()]
        packaged = [p for p in paths if "Packages" in p.parts]
        produce = [p for p in paths if "Packages" not in p.parts]
        out += [(p, split, "3_PACKAGED", "grocery") for p in packaged]
        out += [(p, split, "0_PRODUCE", "grocery") for p in sample(produce, sizes[split], rng)]

    for folder, split, n in (("training", "train", 1500), ("validation", "val", 300), ("evaluation", "test", 500)):
        out += [(p, split, "4_NOT_FOOD", "f5k") for p in sample(images(FOOD5K / folder / "non_food"), n, rng)]

    # Los productos de la prueba ciega también sirven para ver que el portero no los rechace.
    out += [(p, "blind", "0_PRODUCE", d) for p, s, _, d in freshness if s == "blind"]
    return out


# ---------------------------------------------------------------- escritura


def encode(item: Item) -> tuple[Item, bytes | None]:
    try:
        with Image.open(item[0]) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA", "P"):
                rgba = img.convert("RGBA")
                img = Image.new("RGB", rgba.size, (255, 255, 255))
                img.paste(rgba, mask=rgba.split()[3])
            else:
                img = img.convert("RGB")
            short = min(img.size)
            if short > SHORT_SIDE:
                scale = SHORT_SIDE / short
                img = img.resize((round(img.width * scale), round(img.height * scale)), Image.Resampling.BILINEAR)
            buffer = io.BytesIO()
            img.save(buffer, format="JPEG", quality=90)
            return item, buffer.getvalue()
    except Exception as error:  # una foto dañada no detiene el resto
        print(f"  no se pudo leer {item[0].name}: {error}")
        return item, None


def write_zip(name: str, prefix: str, items: list[Item], extra: list[Path] = ()):
    splits_of: dict[Path, set[str]] = collections.defaultdict(set)
    for src, split, _, _ in items:
        splits_of[src].add(split)
    assert all(len(s) == 1 for s in splits_of.values()), "una misma foto quedó en dos splits"

    summary: dict = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
    target = OUT / name
    with zipfile.ZipFile(target, "w", zipfile.ZIP_STORED) as zf, ThreadPoolExecutor() as pool:
        for i, ((_, split, label, domain), data) in enumerate(pool.map(encode, items)):
            if data is None:
                continue
            zf.writestr(f"{prefix}/{split}/{label}/{domain}__{i:06d}.jpg", data)
            summary[split][label][domain] += 1
        for path in extra:
            zf.write(path, f"{prefix}/v1/{path.name}")
        zf.writestr(f"{prefix}/summary.json", json.dumps(summary, indent=2))

    print(f"\n=== {name} ({target.stat().st_size / 1e6:.0f} MB) ===")
    for split in ("train", "val", "test", "blind"):
        for label, counts in sorted(summary.get(split, {}).items()):
            print(f"  {split:5s} {label:11s} {sum(counts.values()):6d}  {dict(sorted(counts.items()))}")


def main() -> None:
    freshness = from_v1_split() + chicken() + fish() + bread() + blind()
    v1 = [ROOT / "models" / "freshness.onnx", ROOT / "models" / "freshness.json"]
    write_zip("wastenot_frescura_v2.zip", "frescura", freshness, v1)
    write_zip("wastenot_portero.zip", "portero", gatekeeper(freshness))


if __name__ == "__main__":
    main()
