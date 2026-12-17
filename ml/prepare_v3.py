"""
Junta todo dataset/, quita repetidos entre todos los conjuntos y arma los ZIP de la siguiente versión:

  ml/wastenot_frescura_v3.zip   FRESH | AGING | SPOILED
  ml/wastenot_portero_v2.zip    PRODUCE | PROTEIN | BAKERY | PREPARED | PACKAGED | NOT_FOOD

Parte de los ZIP de la versión anterior (mismos val y test) y añade a train lo que no se había usado.
Las fotos de las pruebas de ml/resultados/ quedan fuera del entrenamiento, para comparar antes y después.

Uso:  python ml/prepare_v3.py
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

from PIL import Image

from prepare_two_models import (DATASET, FISH_EXTRA, FOOD5K, FRUTAS, GROCERY, IMAGE_EXTS, OUT, ROOT, encode, images)

SEED = 7
MAX_PER_PRODUCT = 900  # fotos de 'frutas' por producto y estado: que el tomate no tape a la okra
MAX_DISTANCE = 2  # bits distintos (de 64) para considerar que dos fotos son la misma
AUGMENTED = re.compile(r"^(rotated_by|saltandpepper|translation|vertical_flip|horizontal_flip)", re.I)
GATE = ["PRODUCE", "PROTEIN", "BAKERY", "PREPARED", "PACKAGED", "NOT_FOOD"]


class Seen:
    """Huellas visuales ya vistas. Con 3 bandas, dos fotos a <= 2 bits comparten al menos una."""

    def __init__(self):
        self.md5: dict[str, str] = {}
        self.bands: dict[tuple[int, int], list[tuple[int, str]]] = collections.defaultdict(list)

    @staticmethod
    def keys(h: int):
        return ((0, h & 0x3FFFFF), (1, (h >> 22) & 0x1FFFFF), (2, h >> 43))

    def find(self, digest: str, h: int | None) -> str | None:
        if digest in self.md5:
            return self.md5[digest]
        if h is not None:
            for key in self.keys(h):
                for other, label in self.bands[key]:
                    if bin(h ^ other).count("1") <= MAX_DISTANCE:
                        return label
        return None

    def add(self, digest: str, h: int | None, label: str):
        self.md5[digest] = label
        if h is not None:
            for key in self.keys(h):
                self.bands[key].append((h, label))


def fingerprint(data: bytes) -> tuple[str, int | None]:
    digest = hashlib.md5(data).hexdigest()
    with Image.open(io.BytesIO(data)) as img:
        img.draft("L", (64, 64))
        px = img.convert("L").resize((9, 8)).tobytes()
    bits = 0
    for y in range(8):
        for x in range(8):
            bits = bits << 1 | (px[y * 9 + x] > px[y * 9 + x + 1])
    # Una huella casi vacía (fondo liso) chocaría con fotos distintas: ahí solo cuenta el MD5.
    return digest, bits if 6 <= bin(bits).count("1") <= 58 else None


def fingerprint_file(path: Path):
    try:
        return fingerprint(path.read_bytes())
    except Exception:
        return None


class Builder:
    def __init__(self, target: str, prefix: str):
        self.zf = zipfile.ZipFile(OUT / target, "w", zipfile.ZIP_STORED)
        self.target, self.prefix = target, prefix
        self.seen = Seen()
        self.counts: dict = collections.defaultdict(collections.Counter)
        self.dropped = collections.Counter()
        self.n = 0

    def write(self, split: str, label: str, domain: str, data: bytes):
        self.n += 1
        self.zf.writestr(f"{self.prefix}/{split}/{label}/{domain}__{self.n:06d}.jpg", data)
        self.counts[split, label][domain] += 1

    def keep(self, fp, label: str, why: str) -> bool:
        """True si la foto es nueva; si ya estaba (en train, val o test) se descarta."""
        previous = self.seen.find(*fp)
        if previous is None:
            self.seen.add(*fp, label)
            return True
        self.dropped[why + (" con otra etiqueta" if previous not in (label, "prueba") else "")] += 1
        return False

    def reserve(self, fps):
        for fp in fps:
            if fp:
                self.seen.add(*fp, "prueba")

    def add_old(self, zip_path: Path, rename=lambda label: label):
        """Primero lo que sirve para medir (test, blind, val) y luego train, ya sin repetidos."""
        with zipfile.ZipFile(zip_path) as zf:
            names = [n for n in zf.namelist() if len(n.split("/")) == 4 and n.endswith(".jpg")]
            for split in ("test", "blind", "val", "train"):
                for name in sorted(n for n in names if n.split("/")[1] == split):
                    label, data = rename(name.split("/")[2]), zf.read(name)
                    domain = name.split("/")[3].split("__")[0]
                    if split in ("test", "blind"):
                        self.seen.add(*fingerprint(data), "prueba")
                        self.write(split, label, domain, data)
                    elif self.keep(fingerprint(data), label, f"repetida en {split}"):
                        self.write(split, label, domain, data)

    def add_new(self, items: list[tuple[Path, str, str]], split: str | None = None):
        """(ruta, clase, dominio). Sin split, 9 de cada 10 van a train y 1 a val."""
        rng = random.Random(SEED)
        items = sorted(items, key=lambda item: str(item[0]))
        rng.shuffle(items)
        with ThreadPoolExecutor(8) as pool:
            encoded = pool.map(lambda it: encode((it[0], split or "train", it[1], it[2])), items)
            for (_, _, label, domain), data in encoded:
                if data is None:
                    continue
                if self.keep(fingerprint(data), label, f"repetida de {domain}"):
                    self.write(split or ("val" if rng.random() < 0.1 else "train"), label, domain, data)

    def close(self, extra: list[Path] = ()):
        for path in extra:
            self.zf.write(path, f"{self.prefix}/anterior/{path.name}")
        summary = {f"{split}/{label}": dict(c) for (split, label), c in sorted(self.counts.items())}
        self.zf.writestr(f"{self.prefix}/summary.json", json.dumps({"fotos": summary, "descartadas": self.dropped}, indent=2))
        self.zf.close()
        print(f"\n=== {self.target} ({(OUT / self.target).stat().st_size / 1e6:.0f} MB) ===")
        for (split, label), c in sorted(self.counts.items()):
            print(f"  {split:6s} {label:11s} {sum(c.values()):6d}  {dict(sorted(c.items()))}")
        print("  descartadas por repetidas:", dict(self.dropped))


def tested_photos() -> dict[str, list[Path]]:
    """Las fotos de dataset/ que se usaron en las pruebas, según el CSV de resultados."""
    out = collections.defaultdict(list)
    with (ROOT / "ml" / "resultados" / "resultados_frescura_v2.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["conjunto"] in ("frutas", "frutas_nuevas"):
                out["frutas"].append(DATASET / row["foto"])
    with (ROOT / "ml" / "resultados" / "resultados_portero.csv").open(encoding="utf-8") as f:
        dishes = sorted(row["foto"] for row in csv.DictReader(f) if row["conjunto"] == "platos")
    # 800 platos siguen sirviendo de prueba; el resto puede entrenar.
    out["platos"] = [DATASET / p for p in random.Random(SEED).sample(dishes, 800)]
    return out


def frutas_pool(forbidden: set[Path]) -> list[tuple[Path, str, str]]:
    """'frutas' sin copias aumentadas, con un tope por producto y estado."""
    rng = random.Random(SEED)
    out = []
    for state, label in (("Fresh", "0_FRESH"), ("Rotten", "2_SPOILED")):
        for folder in sorted((FRUTAS / state).iterdir()):
            paths = [p for p in images(folder) if not AUGMENTED.match(p.name) and p.resolve() not in forbidden]
            rng.shuffle(paths)
            out += [(p, label, "frutas") for p in paths[:MAX_PER_PRODUCT]]
    return out


def grocery_produce() -> list[tuple[Path, str, str]]:
    rows = []
    for split in ("train", "val", "test"):
        rows += (GROCERY / f"{split}.txt").read_text(encoding="utf-8").split("\n")
    paths = [GROCERY / r.split(",")[0].strip() for r in rows if r.strip()]
    return [(p, "0_FRESH", "tienda") for p in paths if "Packages" not in p.parts]


def main() -> None:
    tested = tested_photos()
    forbidden = {p.resolve() for p in tested["frutas"] + tested["platos"]}
    print("Calculando huellas de las fotos de prueba...", flush=True)
    with ThreadPoolExecutor(8) as pool:
        frutas_fp = list(pool.map(fingerprint_file, tested["frutas"]))
        dishes_fp = list(pool.map(fingerprint_file, tested["platos"]))

    # ---------------- frescura
    fresh = Builder("wastenot_frescura_v3.zip", "frescura")
    fresh.reserve(frutas_fp)
    fresh.add_old(OUT / "wastenot_frescura_v2.zip")
    for path, fp in zip(tested["frutas"], frutas_fp):  # prueba: fruta y verdura que la versión anterior no vio
        _, data = encode((path, "frutas", "", ""))
        if data:
            label = "0_FRESH" if "Fresh" in path.parts else "2_SPOILED"
            fresh.write("frutas", label, "frutas", data)
    print("Añadiendo fruta y verdura nueva...", flush=True)
    pool_frutas = frutas_pool(forbidden)
    fresh.add_new(pool_frutas)
    fresh.add_new(grocery_produce())
    fresh.close([ROOT / "models" / "freshness.onnx", ROOT / "models" / "freshness.json"])

    # ---------------- portero: entra PREPARED entre BAKERY y PACKAGED
    renumber = {"3_PACKAGED": "4_PACKAGED", "4_NOT_FOOD": "5_NOT_FOOD"}
    gate = Builder("wastenot_portero_v2.zip", "portero")
    gate.reserve(dishes_fp)
    gate.add_old(OUT / "wastenot_portero.zip", lambda label: renumber.get(label, label))
    for path in tested["platos"]:
        _, data = encode((path, "platos", "", ""))
        if data:
            gate.write("platos", "3_PREPARED", "platos", data)

    print("Añadiendo al portero...", flush=True)
    rng = random.Random(SEED)
    dishes = [p for p in sorted(FOOD5K.glob("*/food/*.jpg")) if p.resolve() not in forbidden]
    gate.add_new([(p, "3_PREPARED", "platos") for p in dishes])
    gate.add_new([(p, "0_PRODUCE", d) for p, _, d in rng.sample(pool_frutas, 2500)])
    gate.add_new([(p, "0_PRODUCE", "tienda") for p, _, _ in grocery_produce()])
    fish = images(FISH_EXTRA / "Fish_A") + images(FISH_EXTRA / "Fish_B")
    gate.add_new([(p, "1_PROTEIN", "pescado") for p in rng.sample(fish, 2000)])
    gate.add_new([(p, "5_NOT_FOOD", "f5k") for p in images(FOOD5K / "validation" / "non_food")])
    gate.close()


if __name__ == "__main__":
    main()
