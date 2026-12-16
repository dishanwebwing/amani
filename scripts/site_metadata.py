"""Refresh static SEO and the first hero image from the site configuration."""
import html
import json
import re
from pathlib import Path
from urllib.parse import urljoin
from build_nearby_pages import build_pages
from build_room_pages import build_room_pages
from site_fallbacks import add_page_features, save_text

PAGES = {
    "index.html": ("", "{name}, {locality}: nine room types for 2 to 10 guests, Arabian Sea views, near the beach and the Murudeshwar temple. {rating} on Google."),
    "rooms.html": ("Rooms", "Nine verified room types at {name}, {locality}, sleeping 2 to 10 guests. View room details, capacities and photos. Contact us on WhatsApp for availability."),
    "property.html": ("Property", "Photos of {name} in {locality}: the building, the courtyard and fire pit, the entrance sign and aerial views of the shore."),
    "gallery.html": ("Gallery", "Photos of the rooms, bathrooms, reception and Murudeshwar surroundings at {name}."),
    "contact.html": ("Contact and directions", "Call, WhatsApp or email {name} on Naveen Beach Road, {locality}. Find us on the map. Ask us about rates and availability on WhatsApp."),
    "nearby.html": ("Around Murudeshwar", "Murudeshwar Temple, the beach, Netrani Island, Idagunji, Gokarna, Kollur and Jog Falls: distances from {name}, with visiting tips."),
    "404.html": ("Page not found", "The requested page could not be found."),
}
FAVICONS = (
    '<link rel="icon" href="assets/img/favicon.ico" sizes="any">',
    '<link rel="icon" href="assets/img/favicon-32.png" type="image/png" sizes="32x32">',
    '<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png" sizes="180x180">',
    '<link rel="icon" href="assets/img/icon-192.png" type="image/png" sizes="192x192">',
)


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
    listing = json.loads((root / "assets" / "reviews.json").read_text(encoding="utf-8"))
    rooms = json.loads((root / "assets" / "rooms.json").read_text(encoding="utf-8"))["rooms"]
    name = config["name"]
    locality = config["location"]["addressLocality"]
    base = config["url"].rstrip("/") + "/"
    common = {"name": name, "locality": locality, "region": config["location"]["addressRegion"], "rating": listing["ratingValue"]}
    logo = "assets/img/logo-full.png"
    hero = get_hero(manifest)
    og_photo = next((p for p in manifest if p["group"] == "exterior" and "aerial-night" in p["file"]), hero)
    image, width, height, alt = (og_photo["file"], og_photo["width"], og_photo["height"], og_photo["alt"]) if og_photo else (logo, 499, 403, name)
    image_url = urljoin(base, image)
    hotel = {
        "@context": "https://schema.org", "@type": "Hotel", "name": name, "alternateName": [config["kannadaName"], name + " Murdeshwar"],
        "description": PAGES["index.html"][1].format(**common), "url": base,
        "image": image_url, "logo": urljoin(base, logo),
    }
    if config.get("address") not in (None, "", "TODO"):
        hotel["address"] = {
            "@type": "PostalAddress", "streetAddress": "Naveen Beach Road",
            "addressLocality": locality, "addressRegion": common["region"],
            "postalCode": "581350", "addressCountry": "IN",
        }
    if config.get("email") not in (None, "", "TODO"):
        hotel["email"] = config["email"]
    if config.get("checkIn") in ("12 noon", "12:00 noon"):
        hotel["checkinTime"] = "12:00"
    if config.get("checkOut") == "11:00 AM":
        hotel["checkoutTime"] = "11:00"
    hotel["aggregateRating"] = {
        "@type": "AggregateRating", "ratingValue": listing["ratingValue"],
        "ratingCount": listing["ratingCount"], "bestRating": listing["ratingScale"],
    }
    hotel["containsPlace"] = [
        {"@type": "HotelRoom", "name": room["name"],
         "occupancy": {"@type": "QuantitativeValue", "maxValue": room["sleeps"]}}
        for room in rooms
    ]
    phone = config.get("phone", "")
    if phone and phone != "TODO":
        digits = re.sub(r"\D", "", phone)
        hotel["telephone"] = "+91-" + digits[2:] if phone.startswith("+91") else phone
    profiles = [item["url"] for item in config.get("socialLinks", [])
                if isinstance(item, dict) and item.get("url", "").startswith("https://")
                and item.get("label") not in (None, "", "TODO")]
    if profiles:
        hotel["sameAs"] = profiles
    pin = config["map"]
    hotel["geo"] = {"@type": "GeoCoordinates", "latitude": pin["lat"], "longitude": pin["lng"]}
    hotel["hasMap"] = pin["placeLink"]
    places = json.loads((root / "assets" / "nearby-places.json").read_text(encoding="utf-8"))
    faq = json.loads((root / "assets" / "faq.json").read_text(encoding="utf-8"))
    nearby_images = json.loads((root / "assets" / "nearby-images.json").read_text(encoding="utf-8"))
    schema = json.dumps(hotel, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    public_urls = []
    for file, (label, summary) in PAGES.items():
        path = root / file
        document = path.read_text(encoding="utf-8")
        title = html.escape(f"{label + ' | ' if label else ''}{name} — {locality}")
        if file == "index.html":
            title = html.escape(f"{name}, {locality} | 9 Room Types for 2 to 10 Guests")
        elif file == "nearby.html":
            title = html.escape(f"Places near {locality} | {name}")
        elif file != "404.html":
            title = html.escape(f"{label} | {name} — {locality}")
        description = html.escape(summary.format(**common))
        if file == "404.html":
            description = re.search(r'<meta name="description" content="([^"]*)">', document)[1]
        canonical = urljoin(base, "" if file == "index.html" else file)
        if file != "404.html":
            public_urls.append(canonical)
        substitutions = {
            r"<title>[^<]*</title>": f"<title>{title}</title>",
            r'<meta name="description" content="[^"]*">': f'<meta name="description" content="{description}">',
            r'<meta property="og:title" content="[^"]*">': f'<meta property="og:title" content="{title}">',
            r'<meta property="og:description" content="[^"]*">': f'<meta property="og:description" content="{description}">',
            r'<body data-page="[^"]+"(?: data-title="[^"]*")?>': f'<body data-page="{file}" data-title="{label}">',
        }
        for pattern, value in substitutions.items():
            document = re.sub(pattern, lambda _: value, document, count=1)
        document = re.sub(r'  (?:<meta (?:property="og:(?:url|image[^"]*)"|name="twitter:card")[^>]*>|'
                          r'<link rel="(?:canonical|icon|apple-touch-icon)"[^>]*>|'
                          r'<script id="hotel-schema"[^>]*>[^<]*</script>)\n', "", document)
        tags = (
            f'<link rel="canonical" href="{html.escape(canonical)}">',
            f'<meta property="og:url" content="{html.escape(canonical)}">',
            f'<meta property="og:image" content="{html.escape(image_url)}">',
            f'<meta property="og:image:width" content="{width}">',
            f'<meta property="og:image:height" content="{height}">',
            f'<meta property="og:image:alt" content="{html.escape(alt)}">',
            '<meta name="twitter:card" content="summary_large_image">',
            *FAVICONS,
        )
        tags += (f'<script id="hotel-schema" type="application/ld+json">{schema}</script>',)
        document = document.replace("  <meta name=\"theme-color\"", "".join(f"  {tag}\n" for tag in tags) +
                                    '  <meta name="theme-color"', 1)
        experience = '  <script src="assets/experience.js" defer></script>\n'
        if experience not in document:
            document = document.replace('  <script src="assets/site.js" defer></script>\n',
                                        '  <script src="assets/site.js" defer></script>\n' + experience)
        if file == "index.html":
            words = config["heroHeadline"].split()
            half = len(words) // 2
            lead, rest = " ".join(words[:half]), " ".join(words[half:])
            heading = f'<h1 id="hero-heading">{html.escape(lead)} <em>{html.escape(rest)}</em></h1>'
            document = re.sub(r'<h1 id="hero-heading">.*?</h1>', lambda _: heading, document, count=1)
            subline = f"Coastal homestay on Naveen Beach Road, {locality}."
            document = re.sub(r'<p id="hero-subline">[^<]*</p>',
                              lambda _: f'<p id="hero-subline">{html.escape(subline)}</p>', document, count=1)
            location = (
                '<p class="hero-location" id="hero-location">'
                '<svg width="20" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
                'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
                '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/>'
                '<circle cx="12" cy="10" r="2.5"/></svg>'
                '<span><span class="hero-location-distance"><strong>500 M</strong> &bull; '
                '<strong>5 MIN WALK</strong></span> '
                '<span class="hero-location-temple">FROM MURUDESHWAR TEMPLE</span></span></p>'
            )
            document = re.sub(r'\n    <p class="hero-location" id="hero-location">.*?</p>', '',
                              document, count=1, flags=re.S)
            document = document.replace('</p>\n    <p class="kannada" id="hero-kannada"',
                                        '</p>\n    ' + location + '\n    <p class="kannada" id="hero-kannada"', 1)
            document = re.sub(r'(<p class="kannada" id="hero-kannada" lang="kn">)[^<]*</p>',
                              lambda match: match[1] + html.escape(config["kannadaName"]) + "</p>", document, count=1)
            markup, preload = hero_markup(hero) if hero else ('<div class="hero-photo" id="hero-photo" hidden></div>', "")
            poster_file = "assets/video/hero-poster.jpg"
            if config.get("heroVideo") and hero and (root / poster_file).is_file():
                variants = [w for w in (640, 1200, 1920) if (root / f"assets/img/hero-poster-{w}.webp").is_file()]
                srcset = ", ".join(f"assets/img/hero-poster-{w}.webp {w}w" for w in variants)
                sizes = "(max-width: 700px) max(100vw, 125svh), 100vw"
                source = (f'<source type="image/webp" srcset="{srcset}" sizes="{sizes}">' if variants else "")
                markup = (
                    f'<div class="hero-photo" id="hero-photo" data-hero-file="{html.escape(hero["file"])}">'
                    f'<picture style="--photo-ratio:1920 / 1080">{source}<img src="{poster_file}" width="1920" height="1080" '
                    'alt="Frame from the Amani aerial and beach film." fetchpriority="high" decoding="async"></picture></div>'
                )
                preload = (f'  <link data-hero-preload rel="preload" as="image" type="image/webp" imagesrcset="{srcset}" '
                           f'imagesizes="{sizes}" fetchpriority="high">\n' if variants else
                           f'  <link data-hero-preload rel="preload" as="image" href="{poster_file}" fetchpriority="high">\n')
            document = re.sub(r'<div class="hero-photo" id="hero-photo"[^>]*>.*?</div>',
                              lambda _: markup, document, count=1)
            document = re.sub(r'  <link data-hero-preload [^\n]+\n', "", document)
            document = document.replace("  <title>", preload + "  <title>", 1)
            document = re.sub(r'<section class="hero(?: has-photo)?" id="hero-layout">',
                              lambda _: '<section class="hero' + (' has-photo' if hero else '') + '" id="hero-layout">', document, count=1)
        save_text(path, add_page_features(document, file, config, manifest, listing, rooms, places, faq, nearby_images))

    def render_shell(document, file):
        return add_page_features(document, file, config, manifest, listing, rooms, places, faq, nearby_images)

    public_urls.extend(build_room_pages(root, rooms, manifest, config, image_url, FAVICONS, render_shell))
    public_urls.extend(build_pages(root, places, nearby_images, config, image_url, FAVICONS, render_shell))
    (root / "robots.txt").write_text(
        "User-agent: *\nAllow: /\nSitemap: " + urljoin(base, "sitemap.xml") + "\n", encoding="utf-8"
    )
    urls = "".join(f"  <url><loc>{html.escape(url)}</loc></url>\n" for url in public_urls)
    (root / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + urls + "</urlset>\n", encoding="utf-8"
    )


if __name__ == "__main__":
    sync(Path(__file__).resolve().parents[1])
