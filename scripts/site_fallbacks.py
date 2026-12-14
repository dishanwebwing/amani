"""Render shared static fallbacks and the supplied home-page content."""
import re
from html import escape
from pathlib import Path
from urllib.parse import quote


def save_text(path, text):
    separator = "\r\n" if b"\r\n" in path.read_bytes() else "\n"
    path.write_bytes(text.replace("\n", separator).encode("utf-8"))


def fill(document, key, content, anchor=""):
    start, end = f"<!-- {key}:start -->", f"<!-- {key}:end -->"
    block = start + content + end
    if start in document:
        return re.sub(re.escape(start) + r".*?" + re.escape(end), lambda _: block,
                      document, count=1, flags=re.S)
    return document.replace(anchor, block + "\n" + anchor, 1)


def image(photo):
    return (f'<img src="{escape(photo["variants"][0]["webp"])}" alt="{escape(photo["alt"])}" '
            f'width="{photo["width"]}" height="{photo["height"]}" loading="lazy">')


def band(title, content, identifier=""):
    return (f'<section class="section fallback-section" {identifier}><div class="wrap">'
            f'<div class="section-heading"><h2>{title}</h2></div>{content}</div></section>')


def plain_links(links):
    return "".join(f'<a href="{escape(url)}">{escape(label)}</a>' for label, url in links)


def contacts(config):
    phone = config.get("phone") or ""
    number = re.sub(r"[^+\d]", "", phone)
    chat = re.sub(r"\D", "", config.get("whatsapp") or "")
    call = f'<a class="btn" href="tel:{number}">Call {escape(phone)}</a>' if number else ""
    return call + (f'<a class="btn" href="https://wa.me/{chat}">WhatsApp</a>' if chat else "")


def fallback_home(config, photos, listing):
    story = config.get("story") or "TODO"
    if story == "TODO":
        story = (f'{config["name"]} is a beachfront stay in {config["location"]["addressLocality"]} '
                 f'with {config["facts"]["view"]}. The house is {config["facts"]["nearby"]}.')
    front = next((p for p in photos if "exterior-front-01" in p["file"]), None)
    rooms = {}
    for photo in photos:
        if photo["section"] == "rooms":
            rooms.setdefault(photo["group"], photo)
    room_cards = "".join(f'<article><h3>{escape(group)}</h3>{image(photo)}<a href="rooms.html">'
                         f'View {escape(group.lower())}</a></article>' for group, photo in rooms.items())
    nearby = []
    for place in config["nearby"]:
        stem = place.get("photo")
        photo = next((p for p in photos if stem and Path(p["file"]).name.startswith(stem + "-")), None)
        url = "https://www.google.com/maps/search/?api=1&query=" + quote(place["mapQuery"])
        nearby.append(f'<article><h3>{escape(place["name"])}</h3>{image(photo) if photo else ""}'
                      f'<a href="{escape(url)}">Google Maps</a></article>')
    quotes = "".join(f'<article class="review-card"><p>{review["stars"]} out of 5</p>'
                     f'<blockquote>{escape(review["text"])}</blockquote><p>{escape(review["name"])}'
                     '<br>Google review</p></article>' for review in listing["reviews"])
    reels = ((f"Watch on Instagram {i+1}", reel["url"]) for i, reel in enumerate(config["reels"]))
    film_url = "https://www.youtube.com/watch?v=" + config["film"]["id"]
    return (
        band("By the Arabian Sea", f'<p>{escape(story)}</p>{image(front) if front else ""}', 'id="story-fallback"') +
        band("Rooms at Amani", f'<div class="fallback-photos">{room_cards}</div>') +
        band("Amani from above", f'<a class="btn" href="{escape(film_url)}">Watch the film</a>', 'id="film-fallback"') +
        band("The Property", '<div class="fallback-photos">' +
             "".join(image(p) for p in photos if p["section"] == "property") + "</div>") +
        band("Life at Amani", f'<div class="fallback-links">{plain_links(reels)}</div>') +
        band("What guests say", review_summary(listing) + '<p>A selection of 4 and 5 star reviews.</p>'
             f'<div class="media-strip review-strip" tabindex="0" role="region" aria-label="Selected Google reviews">{quotes}</div>') +
        band("Nearby in Murudeshwar", '<div class="fallback-photos">' + "".join(nearby) + "</div>") +
        band("Contact us", contacts(config))
    )


def review_cards(listing):
    star = ('<svg viewBox="0 0 20 20" aria-hidden="true">'
            '<path d="m10 1 2.7 5.6 6.2.9-4.5 4.4 1 6.2-5.4-2.9-5.4 2.9 1-6.2L1 7.5l6.3-.9Z"/></svg>')
    for review in listing["reviews"]:
        rating = review["stars"]
        stars = "".join(f'<span class="{ "filled" if i < rating else "" }">{star}</span>' for i in range(5))
        yield (f'<article class="review-card"><div class="review-stars" role="img" aria-label="{rating} out of 5">'
               f'{stars}</div><blockquote>{escape(review["text"])}</blockquote><p><strong>{escape(review["name"])}'
               '</strong><br><small>Google review</small></p></article>')


def review_summary(listing):
    rating, count = listing["ratingValue"], listing["ratingCount"]
    return (f'<p class="review-summary"><span data-count="{rating}" data-decimals="1">{rating}</span> '
            f'out of {listing["ratingScale"]} on Google, from <span data-count="{count}">{count:,}</span> reviews</p>'
            f'<a class="review-link" href="{escape(listing["listingUrl"])}" target="_blank" rel="noopener noreferrer">'
            'Read all reviews on Google</a>')


def reel_cards(config):
    for i, reel in enumerate(config["reels"]):
        poster = reel.get("poster")
        media = (f'<div class="reel-facade"><img src="{escape(poster)}" alt="" loading="lazy">'
                 '<button class="btn" data-reel-load type="button">Play reel</button></div>') if poster else ""
        yield (f'<article class="reel-card" data-reel-index="{i}" data-code="{escape(reel["code"])}">'
               f'<div class="reel-media">{media}</div><a class="reel-link" href="{escape(reel["url"])}" '
               f'target="_blank" rel="noopener noreferrer">Watch on Instagram<span class="sr-only">, reel {i+1}</span></a></article>')


def add_page_features(document, file, config, photos, listing, pages):
    if "data-motion-boot" not in document:
        css = '  <link rel="stylesheet" href="assets/site.css">\n'
        boot = ('  <script data-motion-boot>var d=document.documentElement;d.classList.add("js");'
                'if(!matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.add("motion");'
                'if(navigator.connection?.saveData)d.classList.add("save-data")</script>\n')
        motion = '  <script src="assets/motion.js" defer></script>\n'
        document = document.replace(css, boot + css + motion, 1)
    nav = plain_links((desc[0] or "Home", path) for path, desc in pages.items() if path != "404.html")
    document = fill(document, "fallback-nav", f'<noscript><nav class="wrap fallback-nav" aria-label="Main navigation">'
                    f'{nav}</nav></noscript>', '  <p class="wrap" id="load-error"')
    if file == "index.html":
        document = fill(document, "review-summary", review_summary(listing))
        strip_end = '<div class="review-strip media-strip" tabindex="0" role="region" aria-label="Selected Google reviews">'
        document = document.replace(strip_end + '</div>',
                                    strip_end + '<!-- review-cards:start --><!-- review-cards:end --></div>', 1)
        document = fill(document, "review-cards", "".join(review_cards(listing)))
        document = re.sub(r'(<div id="reel-strip"[^>]*>).*?(?=</div>\n  <div id="reels-follow")',
                          lambda match: match[1] + "".join(reel_cards(config)), document, count=1, flags=re.S)
        content = fallback_home(config, photos, listing)
    elif file == "contact.html":
        content = band("Contact details", contacts(config), 'id="enquiry-fallback"')
    elif file == "404.html":
        content = ""
    else:
        selected = [p for p in photos if p["section"] != "nearby" and
                    (file == "gallery.html" or p["section"] + ".html" == file)]
        content = band("Photos", '<div class="fallback-photos">' + "".join(map(image, selected)) + '</div>')
    document = fill(document, "fallback-main", f'<noscript>{content}</noscript>', '  </main>')
    footer = ('<noscript><div class="wrap fallback-footer"><h2>Plan your stay</h2>' + contacts(config) +
              f'<p class="kannada" lang="kn">{escape(config["kannadaName"])}</p><p>{escape(config["name"])}</p>'
              f'<p>{escape(config["heroHeadline"])}</p></div></noscript>')
    return fill(document, "fallback-footer", footer, '</footer>')
