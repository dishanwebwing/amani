"""Generate dedicated static detail pages for all 9 verified room types."""
import json
import re
from html import escape
from urllib.parse import quote, urljoin


def _by_stem(photos):
    mapping = {}
    for photo in photos:
        stem = re.sub(r"-\d+\.[^.]+$", "", photo["file"].rsplit("/", 1)[-1])
        mapping[stem] = photo
    return mapping


def _picture(photo, sizes="(max-width: 850px) 94vw, 720px", eager=False):
    variants = photo["variants"]
    webp_srcset = ", ".join(f'{v["webp"]} {v["width"]}w' for v in variants)
    jpg_srcset = ", ".join(f'{v["jpeg"]} {v["width"]}w' for v in variants)
    fallback = next((v for v in variants if v["width"] >= 1200), variants[-1])
    loading = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (
        f'<picture class="photo-frame" style="--photo-ratio:{photo["width"]} / {photo["height"]}">'
        f'<source type="image/webp" srcset="{escape(webp_srcset)}" sizes="{escape(sizes)}">'
        f'<img src="{escape(fallback["jpeg"])}" srcset="{escape(jpg_srcset)}" sizes="{escape(sizes)}" '
        f'width="{photo["width"]}" height="{photo["height"]}" alt="{escape(photo["alt"])}" {loading} decoding="async">'
        "</picture>"
    )


def _whatsapp_room_link(config, room, label="Check Availability", css="btn btn-book"):
    number = re.sub(r"\D", "", config.get("whatsapp") or "")
    if not number:
        return ""
    msg = room.get("whatsappMessage") or (
        f"Hello {config['name']}, I would like to check the availability and rates for the {room['name']}. Please share the details."
    )
    href = f"https://wa.me/{number}?text={quote(msg, safe='')}"
    return f'<a href="{escape(href)}" target="_blank" rel="noopener" class="{css}">{escape(label)}</a>'


def _structured(data):
    encoded = json.dumps({"@context": "https://schema.org", **data}, ensure_ascii=False).replace("<", r"\u003c")
    return f'<script type="application/ld+json">{encoded}</script>'


def _room_gallery(room, photos_by_stem):
    stems = [s for s in room["images"] if s in photos_by_stem]
    if not stems:
        return ""
    main_stem = stems[0]
    main_photo = photos_by_stem[main_stem]
    main_btn = (
        f'<div class="room-gallery-main"><button class="photo-button" type="button" '
        f'data-photo-stem="{escape(main_stem)}" aria-label="View photo. {escape(main_photo["alt"])}">'
        f'{_picture(main_photo, "(max-width: 1023px) 94vw, 720px", eager=True)}</button></div>'
    )
    thumbs = ""
    if len(stems) > 1:
        thumb_items = []
        for stem in stems[1:]:
            photo = photos_by_stem[stem]
            thumb_items.append(
                f'<button class="photo-button" type="button" data-photo-stem="{escape(stem)}" '
                f'aria-label="View photo. {escape(photo["alt"])}">'
                f'{_picture(photo, "(max-width: 650px) 45vw, 230px", eager=False)}</button>'
            )
        thumbs = f'<div class="room-gallery-thumbs">{"".join(thumb_items)}</div>'
    return f'<div class="room-gallery" data-photo-set>{main_btn}{thumbs}</div>'


def _related_cards(room, rooms_by_slug, photos_by_stem, config):
    cards = []
    for slug in room.get("related", []):
        rel = rooms_by_slug.get(slug)
        if not rel:
            continue
        stem = next((s for s in rel["images"] if s in photos_by_stem), None)
        media = ""
        if stem:
            photo = photos_by_stem[stem]
            media = (
                f'<div class="room-card-media"><a href="{escape(rel["url"])}">'
                f'{_picture(photo, "(max-width: 650px) 92vw, 390px", eager=False)}</a></div>'
            )
        bedrooms_label = "1 bedroom" if rel["bedrooms"] == 1 else f'{rel["bedrooms"]} bedrooms'
        cards.append(
            f'<article class="room-card">{media}<div class="room-card-body">'
            f'<h3>{escape(rel["name"])}</h3>'
            f'<ul class="room-specs"><li>Sleeps {rel["sleeps"]}</li><li>{rel["sizeSqFt"]} sq ft</li><li>{bedrooms_label}</li></ul>'
            f'<p class="room-beds">{escape(rel["beds"])}</p>'
            f'<div class="room-actions"><a class="btn" href="{escape(rel["url"])}">View Room Details</a>'
            f'{_whatsapp_room_link(config, rel)}</div></div></article>'
        )
    return "".join(cards)


def build_room_pages(root, rooms, photos, config, default_image, favicon_tags, render_shell):
    template = (root / "rooms.html").read_text(encoding="utf-8")
    tail = template[template.index("  </main>"):]
    base = config["url"].rstrip("/") + "/"
    photos_by_stem = _by_stem(photos)
    rooms_by_slug = {r["slug"]: r for r in rooms}
    phone = escape(config["phone"])
    tel = re.sub(r"[^+\d]", "", config["phone"])
    rate_note = config.get("rateNote") or "Contact us for current rates and availability."
    public_urls = []

    for room in rooms:
        file = room["url"]
        url = urljoin(base, file)
        first_stem = next((s for s in room["images"] if s in photos_by_stem), None)
        lead_photo = photos_by_stem[first_stem] if first_stem else None
        image_url = urljoin(base, lead_photo["file"]) if lead_photo else default_image
        bedrooms_label = "1 bedroom" if room["bedrooms"] == 1 else f'{room["bedrooms"]} bedrooms'
        title = f'{room["name"]} | {config["name"]} — {config["location"]["addressLocality"]}'
        summary = (
            f'{room["name"]} at {config["name"]}, Murudeshwar: {room["sizeSqFt"]} sq ft, '
            f'{bedrooms_label}, sleeps up to {room["sleeps"]}, {room["beds"]}. {rate_note}'
        )
        if len(summary) > 160:
            summary = summary[:157].rsplit(" ", 1)[0].rstrip(",;:") + "..."

        crumbs_ld = {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": base},
                {"@type": "ListItem", "position": 2, "name": "Rooms", "item": urljoin(base, "rooms.html")},
                {"@type": "ListItem", "position": 3, "name": room["name"], "item": url},
            ],
        }
        room_ld = {
            "@type": "HotelRoom",
            "name": room["name"],
            "description": room["description"],
            "url": url,
            "occupancy": {"@type": "QuantitativeValue", "maxValue": room["sleeps"]},
            "floorSize": {"@type": "QuantitativeValue", "value": room["sizeSqFt"], "unitCode": "FTK"},
            "numberOfRooms": room["bedrooms"],
            "amenityFeature": [
                {"@type": "LocationFeatureSpecification", "name": a, "value": True}
                for a in room["amenities"]
            ],
        }
        if lead_photo:
            room_ld["image"] = image_url

        meta = {
            "og:type": "website",
            "og:title": title,
            "og:description": summary,
            "og:url": url,
            "og:image": image_url,
        }
        if lead_photo:
            meta.update({
                "og:image:alt": lead_photo["alt"],
                "og:image:width": str(lead_photo["width"]),
                "og:image:height": str(lead_photo["height"]),
            })
        og_tags = "\n".join(f'  <meta property="{k}" content="{escape(v)}">' for k, v in meta.items())

        head = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(summary)}">
  <link rel="canonical" href="{escape(url)}">
{og_tags}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{escape(title)}">
  <meta name="twitter:description" content="{escape(summary)}">
  <meta name="twitter:image" content="{escape(image_url)}">
  <meta name="theme-color" content="#0B1F33">
  <link rel="stylesheet" href="assets/site.css">
  <script src="assets/motion.js" defer></script>
  <script src="assets/site.js" defer></script>
  <script src="assets/experience.js" defer></script>
  {chr(10).join(f"  {tag}" for tag in favicon_tags)}
  {_structured(crumbs_ld)}
  {_structured(room_ld)}
</head>
<body data-page="{escape(file)}" data-title="{escape(room["name"])}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="header" id="site-header"></header>
  <p class="wrap" id="load-error" role="alert" hidden>The site could not load. Please refresh and try again.</p>
  <main id="main" tabindex="-1">
'''

        amenities_html = "".join(f'<li>{escape(a)}</li>' for a in room["amenities"])
        checkin_text = f'Check-in {config["checkIn"]} · Check-out {config["checkOut"]}'
        body = (
            f'<section class="section page-section room-detail-section">'
            f'<div class="wrap">'
            f'<nav class="destination-crumbs" aria-label="Breadcrumb">'
            f'<a href="index.html">Home</a><a href="rooms.html">Rooms</a>'
            f'<span aria-current="page">{escape(room["name"])}</span></nav>'
            f'<header class="room-detail-header">'
            f'<h1>{escape(room["name"])}</h1>'
            f'<p class="room-detail-subtitle">Sleeps up to {room["sleeps"]} &middot; {room["sizeSqFt"]} sq ft &middot; {bedrooms_label} &middot; {escape(room["beds"])}</p>'
            f'</header>'
            f'<div class="room-detail-grid">'
            f'{_room_gallery(room, photos_by_stem)}'
            f'<aside class="room-detail-card">'
            f'<h2>Room Details</h2>'
            f'<dl class="room-facts-list">'
            f'<dt>Maximum occupancy</dt><dd>Sleeps {room["sleeps"]}</dd>'
            f'<dt>Room size</dt><dd>{room["sizeSqFt"]} sq ft</dd>'
            f'<dt>Bedrooms</dt><dd>{bedrooms_label}</dd>'
            f'<dt>Bed configuration</dt><dd>{escape(room["beds"])}</dd>'
            f'<dt>Timings</dt><dd>{escape(checkin_text)}</dd>'
            f'<dt>Rates</dt><dd>{escape(rate_note)}</dd>'
            f'</dl>'
            f'<p class="room-detail-description">{escape(room["description"])}</p>'
            f'<div class="room-detail-amenities"><h3>Included Amenities</h3>'
            f'<ul class="room-amenities">{amenities_html}</ul></div>'
            f'<div class="room-detail-cta">'
            f'{_whatsapp_room_link(config, room)}'
            f'<a class="btn" href="tel:{tel}">Call {phone}</a>'
            f'</div>'
            f'<p class="room-rate-note"><a href="rooms.html">&larr; Back to All Rooms</a></p>'
            f'</aside>'
            f'</div>'
            f'</div></section>'
            f'<section class="section room-related-section"><div class="wrap">'
            f'<h2>Other Rooms at Amani</h2>'
            f'<div class="room-related-grid">{_related_cards(room, rooms_by_slug, photos_by_stem, config)}</div>'
            f'<div class="rooms-explore-wrap"><a class="btn btn-explore-rooms" href="rooms.html">Back to All Rooms</a></div>'
            f'</div></section>'
        )

        document = render_shell(head + body + "\n" + tail, file)
        (root / file).write_bytes(document.replace("\n", "\r\n").encode("utf-8"))
        public_urls.append(url)

    return public_urls
