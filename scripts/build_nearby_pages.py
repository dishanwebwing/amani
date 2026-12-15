"""Generate static nearby destination pages from the shared place data."""
import json
import re
from html import escape
from urllib.parse import urlencode, urljoin

GROUPS = (
    ("Within walking distance", ("temple", "beach")),
    ("Within 25 km by road", ("idagunji", "karikal", "apsarakonda", "mangrove")),
    ("By boat", ("netrani",)),
    ("Day trips", ("mirjan", "kollur", "gokarna", "jog")),
)


def filename(place):
    return f'nearby-{place["key"]}.html'


def external(url, label, css=""):
    classes = f' class="{css}"' if css else ""
    return f'<a href="{escape(url)}" target="_blank" rel="noopener"{classes}>{escape(label)}</a>'


def whatsapp_link(config, label="Check availability", css="btn btn-book"):
    number = re.sub(r"\D", "", config.get("whatsapp") or "")
    return external(f"https://wa.me/{number}", label, css) if number else ""


def structured(data):
    encoded = json.dumps({"@context": "https://schema.org", **data}, ensure_ascii=False).replace("<", r"\u003c")
    return f'<script type="application/ld+json">{encoded}</script>'


def picture(photo):
    return (
        f'<picture><source type="image/webp" srcset="{escape(photo["file"])}">'
        f'<img src="{escape(photo["jpeg"])}" width="{photo["width"]}" height="{photo["height"]}" '
        f'alt="{escape(photo["alt"])}" loading="lazy" decoding="async"></picture>'
    )


def card(place, images):
    photo = images.get(place["key"])
    pin = ('<span class="place-pin" aria-hidden="true">'
           '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">'
           '<path d="M20 10c0 6-8 11-8 11s-8-5-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.4"/></svg></span>')
    visual = picture(photo) if photo else pin
    style = f' style="--place-focus:{escape(photo["focus"])}"' if photo else ""
    variant = "" if photo else " place-card-text"
    return (f'<a class="place-card{variant}" href="{filename(place)}"{style}>'
            f'{visual}<span class="place-card-name">{escape(place["cardName"])}</span></a>')


def index_groups(places, images, base):
    by_key = {place["key"]: place for place in places}
    sections = "".join(
        f'<section class="places-group"><h2>{heading}</h2><div class="places-grid">'
        + "".join(card(by_key[key], images) for key in keys) + "</div></section>"
        for heading, keys in GROUPS
    )
    items = [{"@type": "ListItem", "position": i, "name": place["name"], "url": urljoin(base, filename(place))}
             for i, place in enumerate(places, 1)]
    return sections, structured({"@type": "ItemList", "itemListElement": items})


def description(place):
    first = re.split(r"(?<=[.!?]) (?=[A-Z])", place["intro"], maxsplit=1)[0]
    text = place["distanceLine"] + " " + first
    return text if len(text) <= 155 else text[:152].rsplit(" ", 1)[0].rstrip(",;:") + "..."


def article(place, photo, previous, following, config):
    query = place["name"] + ", Karnataka"
    maps = "https://www.google.com/maps/search/?" + urlencode({"api": 1, "query": query})
    directions = "https://www.google.com/maps/dir/?" + urlencode(
        {"api": 1, "origin": "14.1007547,74.4874186", "destination": query})
    directions_link = external(directions, "Directions from Amani")
    booking = whatsapp_link(config)
    phone = escape(config["phone"])
    tel = re.sub(r"[^+\d]", "", config["phone"])
    name = escape(place["name"])
    facts = "".join(f"<dt>{escape(label)}</dt><dd>{escape(value)}</dd>" for label, value in place["facts"])
    figure = ""
    if photo:
        caption = "Photo: Amani Beach Home Stay" if place["key"] in {"temple", "beach"} else "Photo for illustration"
        figure = (f'<figure class="destination-photo" style="--source-width:{photo["width"]}px">'
                  f'{picture(photo)}<figcaption>{caption}</figcaption></figure>')
    crumbs = (f'<nav class="destination-crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a>'
              f'<a href="nearby.html">Nearby</a><span aria-current="page">{name}</span></nav>')
    sections = []
    directions_in_text = False
    for section in place["sections"]:
        if "items" in section:
            copy = "<ul>" + "".join(f"<li>{escape(item)}</li>" for item in section["items"]) + "</ul>"
        else:
            copy = f'<p>{escape(section["copy"])}</p>'
        if section["title"].startswith("Getting there"):
            copy += f"<p>{directions_link}</p>"
            directions_in_text = True
        sections.append(f'<section><h2>{escape(section["title"])}</h2>{copy}</section>')
    if not directions_in_text:
        sections.append(f"<p>{directions_link}</p>")
    adjacent = []
    if previous:
        adjacent.append(f'<a href="{filename(previous)}">Previous place</a>')
    if following:
        adjacent.append(f'<a href="{filename(following)}">Next place</a>')
    adjacent.append('<a href="nearby.html">All nearby places</a>')
    return (
        f'<article class="wrap destination-layout{" has-photo" if photo else ""}">{crumbs}'
        f'<header class="destination-title"><h1>{name}</h1><p class="place-distance">'
        f'<strong>{escape(place["distanceLine"])}</strong></p></header>'
        f'<aside class="destination-side">{figure}<div class="destination-facts"><h2>Quick facts</h2><dl>{facts}</dl></div>'
        f'<div class="destination-actions">{external(maps, "Open in Google Maps", "btn")}{booking}</div></aside>'
        f'<div class="destination-copy"><p>{escape(place["intro"])}</p>{"".join(sections)}</div></article>'
        '<section class="destination-stay glass"><div class="wrap"><h2>Stay at Amani</h2>'
        f'<p>Stay at Amani Beach Home Stay, on Naveen Beach Road in Murudeshwar.</p>{booking}'
        f'<a class="btn" href="tel:{tel}">Call {phone}</a></div></section>'
        f'<nav class="wrap destination-adjacent" aria-label="Nearby places">{"".join(adjacent)}</nav>'
    )


def build_pages(root, places, images, config, default_image, favicon_tags, render_shell):
    template = (root / "nearby.html").read_text(encoding="utf-8")
    tail = template[template.index("  </main>"):]
    base = config["url"].rstrip("/") + "/"
    public_urls = []
    for i, place in enumerate(places):
        file = filename(place)
        url = urljoin(base, file)
        photo = images.get(place["key"])
        image_url = urljoin(base, photo["file"]) if photo else default_image
        title = f'{place["short"]} near Murudeshwar | Amani Beach Home Stay'
        if len(title) > 60:
            title = f'{place["short"]} | Amani Beach Home Stay'
        summary = description(place)
        attraction = {"@type": "TouristAttraction", "name": place["name"], "description": place["intro"], "url": url}
        if photo:
            attraction["image"] = image_url
        crumbs = {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": pos, "name": name, "item": link}
            for pos, (name, link) in enumerate((("Home", base), ("Nearby", urljoin(base, "nearby.html")), (place["name"], url)), 1)
        ]}
        meta = {"og:type": "website", "og:title": title, "og:description": summary, "og:url": url, "og:image": image_url}
        if photo:
            meta.update({"og:image:alt": photo["alt"], "og:image:width": str(photo["width"]), "og:image:height": str(photo["height"])})
        tags = "\n".join(f'  <meta property="{name}" content="{escape(value)}">' for name, value in meta.items())
        head = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(summary)}">
  <link rel="canonical" href="{escape(url)}">
{tags}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{escape(title)}">
  <meta name="twitter:description" content="{escape(summary)}">
  <meta name="twitter:image" content="{escape(image_url)}">
  <meta name="theme-color" content="#0B1F33">
  <link rel="stylesheet" href="assets/site.css">
  <script src="assets/motion.js" defer></script>
  <script src="assets/site.js" defer></script>
  <script src="assets/experience.js" defer></script>
  {chr(10).join(favicon_tags)}
  {structured(crumbs)}
  {structured(attraction)}
</head>
<body data-page="{file}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="header" id="site-header"></header>
  <p class="wrap" id="load-error" role="alert" hidden>The site could not load. Please refresh and try again.</p>
  <main id="main" tabindex="-1">
'''
        content = article(place, photo, places[i - 1] if i else None,
                          places[i + 1] if i + 1 < len(places) else None, config)
        document = render_shell(head + content + "\n" + tail, file)
        (root / file).write_bytes(document.replace("\n", "\r\n").encode("utf-8"))
        public_urls.append(url)
    return public_urls


if __name__ == "__main__":
    from pathlib import Path
    from site_metadata import sync

    sync(Path(__file__).resolve().parents[1])
