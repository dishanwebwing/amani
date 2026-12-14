"""Review source photos, then export only images selected in a JSON manifest."""
import argparse
import csv
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps
from site_metadata import sync

ROOT = Path(__file__).resolve().parents[1]
EXTENSIONS = {".jpg", ".jpeg", ".heic", ".heif", ".png", ".webp"}
SECTIONS = {"rooms", "property", "gallery"}
EXTERIOR_WORDS = ("exterior", "aerial", "beach", "sunset")


def is_exterior(name):
    return any(word in Path(name).stem.casefold() for word in EXTERIOR_WORDS)


def exterior_entry(name, entries):
    stem = re.sub(r"[^a-z0-9]+", "-", Path(name).stem.lower()).strip("-")
    taken = {entry.get("slug") for entry in entries}
    slug = stem
    suffix = 2
    while slug in taken:
        slug = f"{stem}-{suffix}"
        suffix += 1
    return {
        "source": name, "slug": slug, "section": "property", "group": "exterior",
        "alt": "Exterior photograph from Amani's Murudeshwar collection.",
        "hero_candidate": True,
    }


def read_photo(path):
    if path.suffix.lower() in {".heic", ".heif"}:
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "photo.jpg"
            command = ["heif-convert", str(path), str(output)]
            subprocess.run(command, check=True, capture_output=True)
            if not output.exists():
                output = next(Path(temp).glob("*.jpg"))
            return read_photo(output)
    with Image.open(path) as original:
        oriented = ImageOps.exif_transpose(original).convert("RGB")
        clean = Image.new("RGB", oriented.size)
        clean.paste(oriented)
        return clean


def review(source, destination):
    destination.mkdir(parents=True, exist_ok=True)
    paths = sorted(p for p in source.rglob("*") if p.suffix.lower() in EXTENSIONS)
    inventory = []
    for offset in range(0, len(paths), 24):
        sheet = Image.new("RGB", (1200, 1008), "#eee8dd")
        draw = ImageDraw.Draw(sheet)
        for index, path in enumerate(paths[offset:offset + 24]):
            x, y = index % 4 * 300, index // 4 * 168
            record = {"id": offset + index + 1, "source": path.relative_to(source).as_posix()}
            try:
                photo = read_photo(path)
                record.update(width=photo.width, height=photo.height)
                photo.thumbnail((288, 138))
                sheet.paste(photo, (x + (300 - photo.width) // 2, y))
            except (OSError, StopIteration, subprocess.CalledProcessError) as error:
                record["error"] = str(error)
            inventory.append(record)
            label = f'{record["id"]} {path.parent.name[:18]} / {path.name[:22]}'
            draw.text((x + 5, y + 142), label, fill="#1e2523")
        sheet.save(destination / f"sheet-{offset // 24 + 1:02}.jpg", quality=86)
    (destination / "inventory.json").write_text(json.dumps(inventory, indent=2), encoding="utf-8")
    print(f"{len(inventory)} photos, {sum('error' in row for row in inventory)} decode errors")


def add_new_images(source, selections, entries):
    known = {entry["source"] for entry in entries}
    review_log = ROOT / "PHOTO_REVIEW.csv"
    if review_log.exists():
        with review_log.open(encoding="utf-8", newline="") as handle:
            known.update(row["File"] for row in csv.DictReader(handle))
    incoming = [path.relative_to(source).as_posix() for path in sorted(source.rglob("*"))
                if path.is_file() and path.suffix.lower() in EXTENSIONS
                and path.relative_to(source).as_posix() not in known]
    exterior = [name for name in incoming if is_exterior(name)]
    for name in exterior:
        entries.append(exterior_entry(name, entries))
    if exterior:
        selections.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    incoming = [name for name in incoming if not is_exterior(name)]
    if incoming and not sys.stdin.isatty():
        print(f"{len(incoming)} new images need review. Run this command in an interactive terminal to add them.")
        return
    for name in incoming:
        print(f"Review {source / name} for quality, duplicates and privacy before continuing.")
        while True:
            section = input("Section (rooms/property/gallery), skip, or leave blank to defer: ").strip().lower()
            if section in SECTIONS or section in {"skip", ""}:
                break
        if section == "skip":
            entries.append({"source": name, "skip": True})
        if section in SECTIONS:
            group = input("Visible room or photo group: ").strip()
            slug = input("Unique lowercase filename stem (for example dormitory-04): ").strip()
            alt = input("One sentence describing what the photo shows: ").strip()
            if not group or not alt or not slug or any(c not in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug) or any(e.get("slug") == slug for e in entries):
                print("This photo was deferred. Supply a unique filename stem, group and description on the next run.")
                continue
            hero = section == "property" and input("Use as the homepage hero if no hero is set? [y/N] ").strip().lower() == "y"
            entries.append(dict(source=name, slug=slug, section=section, group=group, alt=alt, hero_candidate=hero))
    if incoming:
        selections.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def export(source, selections):
    destination = ROOT / "assets" / "img"
    destination.mkdir(parents=True, exist_ok=True)
    manifest = []
    slugs = set()
    entries = json.loads(selections.read_text(encoding="utf-8-sig"))
    add_new_images(source, selections, entries)
    for entry in entries:
        if entry.get("skip"):
            continue
        if is_exterior(entry["source"]):
            entry = {**entry, "section": "property", "group": "exterior"}
        slug = entry["slug"]
        if not slug or slug in slugs or not all(c in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in slug):
            raise ValueError(f"Invalid or duplicate photo slug: {slug}")
        slugs.add(slug)
        if entry["section"] not in SECTIONS or not entry["group"].strip() or not entry["alt"].strip():
            raise ValueError(f"Invalid photo metadata: {slug}")
        path = (source / entry["source"]).resolve()
        if not path.is_relative_to(source.resolve()):
            raise ValueError(f"Source photo outside source folder: {path}")
        if path.suffix.lower() not in EXTENSIONS:
            raise ValueError(f"Unsupported photo type: {path}")
        photo = read_photo(path)
        for left, top, right, bottom in entry.get("redact", []):
            box = (round(left * photo.width), round(top * photo.height),
                   round(right * photo.width), round(bottom * photo.height))
            patch = photo.crop(box).resize((1, 1), Image.Resampling.BOX)
            photo.paste(patch.resize((box[2] - box[0], box[3] - box[1])), box)
        variants = []
        for width in sorted({min(photo.width, width) for width in (640, 1200, 2000)}):
            height = round(photo.height * width / photo.width)
            image = photo.resize((width, height), Image.Resampling.LANCZOS)
            webp = f"assets/img/{slug}-{width}.webp"
            jpeg = f"assets/img/{slug}-{width}.jpg"
            image.save(ROOT / webp, quality=78, method=5)
            image.save(ROOT / jpeg, quality=78, optimize=True, progressive=True)
            variants.append({"webp": webp, "jpeg": jpeg, "width": width, "height": height})
        top = variants[-1]
        manifest.append({
            "file": top["webp"], "alt": entry["alt"], "section": entry["section"],
            "group": entry["group"], "width": top["width"], "height": top["height"],
            "hero_candidate": entry.get("hero_candidate", False), "variants": variants,
        })
    (ROOT / "assets" / "images.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print({section: sum(p["section"] == section for p in manifest) for section in sorted(SECTIONS)})
    sync(ROOT)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="export", choices=("review", "export"))
    parser.add_argument("source", nargs="?", default=ROOT / "source-photos", type=Path)
    parser.add_argument("target", nargs="?", type=Path, help="Review folder or selection JSON")
    args = parser.parse_args()
    default_target = ROOT / ("photo-review" if args.action == "review" else "scripts/photo-selections.json")
    (review if args.action == "review" else export)(args.source, args.target or default_target)
