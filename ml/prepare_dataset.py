"""
Prepara y limpia los datasets locales (carne + Fruits_Vegetables_Dataset(12000))
para entrenamiento binario (0_FRESH vs 1_SPOILED) + sonda de calibración (aging_probe)
sin fuga de datos entre train y val, listo para subir a Google Colab.
"""

from __future__ import annotations

import collections
import csv
import hashlib
import json
import os
import random
import shutil
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

SEED = 42
VAL_RATIO = 0.20
TARGET_SHORT_SIDE = 280  # > 224 para permitir RandomResizedCrop con buena calidad
JPEG_QUALITY = 90
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

ROOT = Path(__file__).resolve().parent.parent
DATASET_DIR = ROOT / "dataset"
CARNE_DIR = DATASET_DIR / "carne"
FV_DIR = DATASET_DIR / "Fruits_Vegetables_Dataset(12000)"

OUT_DIR = ROOT / "ml" / "data"
ZIP_PATH = ROOT / "ml" / "wastenot_dataset.zip"


def md5_file(path: Path) -> str:
    h = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_carne() -> tuple[list[tuple[Path, str, str]], list[tuple[Path, str, str]], list[Path]]:
    """
    Agrupa dataset/carne por foto base (antes de '.rf.') para eliminar por completo
    la fuga de datos entre train/valid/test originales de Roboflow.
    Devuelve: (train_items, val_items, aging_probe_paths)
      donde cada item es (path, label_dir, domain_tag)
    """
    groups_by_label: dict[str, dict[str, list[Path]]] = {
        "0_FRESH": collections.defaultdict(list),
        "1_SPOILED": collections.defaultdict(list),
        "AGING_PROBE": collections.defaultdict(list),
    }

    for split in ("train", "valid", "test"):
        csv_path = CARNE_DIR / split / "_classes.csv"
        if not csv_path.exists():
            continue
        with csv_path.open(encoding="utf-8") as f:
            reader = csv.reader(f)
            header = [h.strip() for h in next(reader)]
            idx_fresh = header.index("Fresh")
            idx_half = header.index("Half-Fresh")
            idx_spoiled = header.index("Spoiled")

            for row in reader:
                if len(row) < 4:
                    continue
                fn = row[0].strip()
                img_path = CARNE_DIR / split / fn
                if not img_path.exists():
                    continue
                is_fresh = int(row[idx_fresh].strip())
                is_half = int(row[idx_half].strip())
                is_spoiled = int(row[idx_spoiled].strip())
                if is_fresh + is_half + is_spoiled != 1:
                    continue

                stem = fn.split(".rf.")[0]
                if is_fresh:
                    groups_by_label["0_FRESH"][stem].append(img_path)
                elif is_spoiled:
                    groups_by_label["1_SPOILED"][stem].append(img_path)
                elif is_half:
                    groups_by_label["AGING_PROBE"][stem].append(img_path)

    rng = random.Random(SEED)
    train_items: list[tuple[Path, str, str]] = []
    val_items: list[tuple[Path, str, str]] = []

    for label in ("0_FRESH", "1_SPOILED"):
        stems = sorted(groups_by_label[label].keys())
        rng.shuffle(stems)
        val_n = max(1, int(round(len(stems) * VAL_RATIO)))
        val_stems = set(stems[:val_n])

        for stem in stems:
            paths = sorted(groups_by_label[label][stem])
            if stem in val_stems:
                # En validación guardamos solo 1 copia por foto base original
                val_items.append((paths[0], label, "meat"))
            else:
                # En train hasta 2 copias por foto base para evitar memorizar clones
                for p in paths[:2]:
                    train_items.append((p, label, "meat"))

    # Para aging_probe (Half-Fresh de carne): 1 copia por foto base única
    aging_probe = [
        sorted(paths)[0]
        for _, paths in sorted(groups_by_label["AGING_PROBE"].items())
    ]

    print(
        f"[carne] stems únicos -> FRESH={len(groups_by_label['0_FRESH'])}, "
        f"SPOILED={len(groups_by_label['1_SPOILED'])}, "
        f"HALF-FRESH(probe)={len(aging_probe)}"
    )
    return train_items, val_items, aging_probe


def collect_fruits_vegetables() -> tuple[list[tuple[Path, str, str]], list[tuple[Path, str, str]]]:
    """
    Recolecta Fruits_Vegetables_Dataset(12000) estratificado por cada uno de los 20
    productos, eliminando duplicados exactos (MD5) para que no se compartan entre train y val.
    """
    rng = random.Random(SEED)
    train_items: list[tuple[Path, str, str]] = []
    val_items: list[tuple[Path, str, str]] = []
    seen_hashes: set[str] = set()
    dup_count = 0

    for group_name, domain_tag in (("Fruits", "fruit"), ("Vegetables", "veg")):
        gdir = FV_DIR / group_name
        if not gdir.exists():
            continue
        for cls_dir in sorted(p for p in gdir.iterdir() if p.is_dir()):
            name_low = cls_dir.name.lower()
            if name_low.startswith("fresh"):
                label = "0_FRESH"
            elif name_low.startswith("rotten"):
                label = "1_SPOILED"
            else:
                continue

            unique_paths: list[Path] = []
            for img_path in sorted(cls_dir.iterdir()):
                if not img_path.is_file() or img_path.suffix.lower() not in IMAGE_EXTS:
                    continue
                digest = md5_file(img_path)
                if digest in seen_hashes:
                    dup_count += 1
                    continue
                seen_hashes.add(digest)
                unique_paths.append(img_path)

            rng.shuffle(unique_paths)
            val_n = max(1, int(round(len(unique_paths) * VAL_RATIO)))
            for p in unique_paths[:val_n]:
                val_items.append((p, label, f"{domain_tag}_{cls_dir.name.lower()}"))
            for p in unique_paths[val_n:]:
                train_items.append((p, label, f"{domain_tag}_{cls_dir.name.lower()}"))

    print(
        f"[fruits_veg] train={len(train_items)}, val={len(val_items)}, "
        f"duplicados_exactos_omitidos={dup_count}"
    )
    return train_items, val_items


def convert_and_save(task: tuple[Path, Path]) -> bool:
    src, dst = task
    try:
        with Image.open(src) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
                rgba = img.convert("RGBA")
                bg = Image.new("RGB", rgba.size, (255, 255, 255))
                bg.paste(rgba, mask=rgba.split()[3])
                img = bg
            else:
                img = img.convert("RGB")

            w, h = img.size
            short = min(w, h)
            if short > TARGET_SHORT_SIDE:
                scale = TARGET_SHORT_SIDE / short
                new_size = (max(1, int(round(w * scale))), max(1, int(round(h * scale))))
                img = img.resize(new_size, Image.Resampling.BILINEAR)

            img.save(dst, format="JPEG", quality=JPEG_QUALITY, optimize=True)
        return True
    except Exception:
        return False


def main() -> None:
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    for sub in ("train/0_FRESH", "train/1_SPOILED", "val/0_FRESH", "val/1_SPOILED", "aging_probe"):
        (OUT_DIR / sub).mkdir(parents=True, exist_ok=True)

    c_train, c_val, aging_probe = collect_carne()
    fv_train, fv_val = collect_fruits_vegetables()

    tasks: list[tuple[Path, Path]] = []

    def queue(split: str, items: list[tuple[Path, str, str]]) -> None:
        for i, (src, label, tag) in enumerate(items):
            dst = OUT_DIR / split / label / f"{tag}__{i:05d}.jpg"
            tasks.append((src, dst))

    queue("train", c_train + fv_train)
    queue("val", c_val + fv_val)
    for i, src in enumerate(aging_probe):
        tasks.append((src, OUT_DIR / "aging_probe" / f"meat_half_fresh__{i:05d}.jpg"))

    print(f"Procesando y convirtiendo {len(tasks)} imágenes a JPEG RGB (lado corto <= {TARGET_SHORT_SIDE}px)...")
    ok = 0
    failed = 0
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as ex:
        for res in ex.map(convert_and_save, tasks):
            if res:
                ok += 1
            else:
                failed += 1

    # Conteo final real en disco
    summary: dict[str, dict[str, int]] = {}
    for split in ("train", "val"):
        summary[split] = {}
        for label in ("0_FRESH", "1_SPOILED"):
            files = list((OUT_DIR / split / label).glob("*.jpg"))
            summary[split][label] = len(files)
            by_dom = collections.Counter(f.name.split("_")[0] for f in files)
            summary[split][f"{label}_domains"] = dict(by_dom)
    summary["aging_probe"] = {"meat_half_fresh": len(list((OUT_DIR / "aging_probe").glob("*.jpg")))}
    summary["stats"] = {"converted_ok": ok, "failed_corrupt": failed, "short_side_max": TARGET_SHORT_SIDE}

    (OUT_DIR / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")

    print("Empaquetando ZIP para Google Colab...")
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_STORED) as zf:
        for file_path in sorted(OUT_DIR.rglob("*")):
            if file_path.is_file():
                arcname = Path("data") / file_path.relative_to(OUT_DIR)
                zf.write(file_path, arcname.as_posix())

    zip_mb = ZIP_PATH.stat().st_size / (1024 * 1024)
    print("\n=== RESUMEN FINAL ===")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    print(f"\nZIP generado: {ZIP_PATH} ({zip_mb:.1f} MB)")


if __name__ == "__main__":
    main()
