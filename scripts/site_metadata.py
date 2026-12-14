"""Refresh static SEO and the first hero image from the site configuration."""
import html
import json
import re
from pathlib import Path

PAGES = {
    "index.html": "",
    "rooms.html": "Rooms",
    "property.html": "Property",
    "gallery.html": "Gallery",
    "contact.html": "Contact Us",
}


def get_hero(photos):
    exterior = [p for p in photos if p["section"] == "property" and p["group"].casefold() == "exterior"]
    rooms = [p for p in photos if p["section"] == "rooms"]
    for candidates in (
        [p for p in exterior if p["hero_candidate"] and p["width"] >= p["height"]],
        [p for p in exterior if p["hero_candidate"]],
        [p for p in exterior if p["width"] >= p["height"]],
        exterior,
        [p for p in rooms if p["hero_candidate"]],
        [p for p in rooms if p["group"] == "Double Room"],
        rooms,
    ):
        if candidates:
            return candidates[0]
    return None


def hero_markup(hero):
    srcsets = {
        ext: ", ".join(f'{p[ext]} {p["width"]}w' for p in hero["variants"])
        for ext in ("webp", "jpeg")
    }
    fallback = next((p for p in hero["variants"] if p["width"] >= 1200), hero["variants"][-1])
    markup = (
        f'<div class="hero-photo" id="hero-photo" data-hero-file="{html.escape(hero["file"])}">'
        f'<picture style="--photo-ratio:{hero["width"]} / {hero["height"]}">'
        f'<source type="image/webp" srcset="{html.escape(srcsets["webp"])}" sizes="100vw">'
        f'<img src="{html.escape(fallback["jpeg"])}" srcset="{html.escape(srcsets["jpeg"])}" sizes="100vw" '
        f'width="{hero["width"]}" height="{hero["height"]}" alt="{html.escape(hero["alt"])}" '
        'fetchpriority="high" decoding="async"></picture></div>'
    )
    preload = ('  <link data-hero-preload rel="preload" as="image" type="image/webp" '
               f'imagesrcset="{html.escape(srcsets["webp"])}" imagesizes="100vw" fetchpriority="high">\n')
    return markup, preload


def sync(root):
    config = json.loads((root / "site.config.json").read_text(encoding="utf-8"))
    manifest = json.loads((root / "assets" / "images.json").read_text(encoding="utf-8"))
    name = config["name"]
    locality = config["location"]["addressLocality"]
    facts = config["facts"]
    description = (f'{name} is a {facts["stay"].lower()} in {locality}, '
                   f'{config["location"]["addressRegion"]}, with {facts["view"]} and '
                   f'{facts["rooms"].lower()}, near the temple, Shiva statue and Rajagopuram.')
    hotel = {
        "@context": "https://schema.org", "@type": "Hotel", "name": name,
        "description": description, "address": {"@type": "PostalAddress", **config["location"]},
    }
    phone = config.get("phone")
    if phone and phone != "TODO":
        hotel["telephone"] = phone
    profiles = [item["url"] for item in config.get("socialLinks", [])
                if isinstance(item, dict) and item.get("url", "").startswith("https://")
                and item.get("label") not in (None, "", "TODO")]
    if profiles:
        hotel["sameAs"] = profiles
    schema = json.dumps(hotel, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    hero = get_hero(manifest)
    og_photo = next((p for p in manifest if p["group"] == "exterior" and "aerial-night" in p["file"]), hero)
    for file, label in PAGES.items():
        path = root / file
        document = path.read_text(encoding="utf-8")
        title = html.escape(f"{label + ' | ' if label else ''}{name} · {locality}")
        substitutions = {
            r"<title>[^<]*</title>": f"<title>{title}</title>",
            r'<meta name="description" content="[^"]*">': f'<meta name="description" content="{html.escape(description)}">',
            r'<meta property="og:title" content="[^"]*">': f'<meta property="og:title" content="{title}">',
            r'<meta property="og:description" content="[^"]*">': f'<meta property="og:description" content="{html.escape(description)}">',
            r'(<script id="hotel-schema" type="application/ld\+json">).*?(</script>)':
                f'<script id="hotel-schema" type="application/ld+json">{schema}</script>',
            r'<body data-page="[^"]+"(?: data-title="[^"]*")?>': f'<body data-page="{file}" data-title="{label}">',
        }
        for pattern, value in substitutions.items():
            document = re.sub(pattern, lambda _: value, document, count=1)
        document = re.sub(r'  <meta property="og:image" content="[^"]*">\n', "", document)
        if og_photo and config.get("url", "").startswith("https://"):
            image_url = html.escape(config["url"].rstrip("/") + "/" + og_photo["file"])
            document = document.replace("  <meta name=\"theme-color\"", f'  <meta property="og:image" content="{image_url}">\n  <meta name="theme-color"', 1)
        experience = '  <script src="assets/experience.js" defer></script>\n'
        if experience not in document:
            document = document.replace('  <script src="assets/site.js" defer></script>\n',
                                        '  <script src="assets/site.js" defer></script>\n' + experience)
        if file == "index.html":
            lead, _, rest = name.partition(" ")
            heading = (f'<h1 id="hero-heading"><span class="hero-line"><span>{html.escape(lead)}</span></span> '
                       f'<span class="hero-line"><span>{html.escape(rest)}</span></span></h1>')
            document = re.sub(r'<h1 id="hero-heading">.*?</h1>', lambda _: heading, document, count=1)
            location_text = html.escape(f'{facts["stay"]} in {locality}')
            document = re.sub(r'<p class="hero-location" id="hero-location">[^<]*</p>',
                              lambda _: f'<p class="hero-location" id="hero-location">{location_text}</p>', document, count=1)
            tagline = config.get("tagline")
            tagline_html = (f'<p id="tagline">{html.escape(tagline)}</p>' if tagline and tagline != "TODO"
                            else '<p id="tagline" hidden></p>')
            document = re.sub(r'<p id="tagline"(?: hidden)?>[^<]*</p>', lambda _: tagline_html, document, count=1)
            markup, preload = hero_markup(hero) if hero else ('<div class="hero-photo" id="hero-photo" hidden></div>', "")
            poster_file = "assets/video/hero-poster.jpg"
            if config.get("heroVideo") and hero and (root / poster_file).is_file():
                markup = (
                    f'<div class="hero-photo" id="hero-photo" data-hero-file="{html.escape(hero["file"])}">'
                    f'<picture style="--photo-ratio:1920 / 1080"><img src="{poster_file}" width="1920" height="1080" '
                    'alt="Frame from the Amani aerial and beach film." fetchpriority="high" decoding="async"></picture></div>'
                )
                preload = f'  <link data-hero-preload rel="preload" as="image" href="{poster_file}" fetchpriority="high">\n'
            document = re.sub(r'<div class="hero-photo" id="hero-photo"[^>]*>.*?</div>',
                              lambda _: markup, document, count=1)
            document = re.sub(r'  <link data-hero-preload [^\n]+\n', "", document)
            document = document.replace("  <title>", preload + "  <title>", 1)
            document = re.sub(r'<section class="hero(?: has-photo)?" id="hero-layout">',
                              lambda _: '<section class="hero' + (' has-photo' if hero else '') + '" id="hero-layout">', document, count=1)
        path.write_text(document, encoding="utf-8")


if __name__ == "__main__":
    sync(Path(__file__).resolve().parents[1])
