"""Render shared static fallbacks and the supplied home-page content."""
import re
from html import escape
from datetime import date
import json
from build_nearby_pages import card, index_groups, whatsapp_link
from site_decorations import decorate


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




def link(url, label, classes=""):
    style = f' class="{classes}"' if classes else ""
    return (f'<a href="{escape(url)}" target="_blank" rel="noopener"'
            f'{style}>{escape(label)}</a>')


def contacts(config):
    details = []
    if config["phone"] not in ("", "TODO"):
        number = re.sub(r"[^+\d]", "", config["phone"])
        details.append(f'<a href="tel:{number}">{escape(config["phone"])}</a>')
    chat = whatsapp_link(config, "Ask on WhatsApp", "")
    if chat:
        details.append(chat)
    if config["email"] not in ("", "TODO"):
        address = escape(config["email"])
        details.append(f'<a href="mailto:{address}">{address}</a>')
    if config["map"]["placeLink"] not in ("", "TODO"):
        details.append(link(config["map"]["placeLink"], "Open in Google Maps"))
    return " ".join(details)


def stars(rating, style):
    return (f'<span class="{style}" role="img" aria-label="{rating} out of 5 stars">'
            f'{"&#9733;" * int(rating)}{"&#9734;" * (5 - int(rating))}</span>')


def review_cards(reviews):
    for index, review in enumerate(reviews, 1):
        ident = f"review-copy-{index}"
        yield (f'<li class="review-card">{stars(review["stars"], "review-stars")}'
               f'<blockquote id="{ident}">{escape(review["text"])}</blockquote>'
               f'<div class="review-more"><button class="link-button" type="button" data-review-more '
               f'aria-controls="{ident}" hidden>Read more</button></div>'
               f'<footer>{escape(review["name"])}, Google review</footer></li>')


def reel_cards(config):
    for i, reel in enumerate(config["reels"]):
        poster = reel.get("poster")
        media = (f'<div class="reel-facade"><img src="{escape(poster)}" alt="" loading="lazy">'
                 '<button class="btn" data-reel-load type="button">Play reel</button></div>') if poster else ""
        yield (f'<article class="reel-card" data-reel-index="{i}" data-code="{escape(reel["code"])}">'
               f'<div class="reel-media">{media}</div><a class="reel-link" href="{escape(reel["url"])}" '
               f'target="_blank" rel="noopener">Watch on Instagram<span class="sr-only">, reel {i+1}</span></a></article>')


def structured_data(kind, items):
    value = {"@context": "https://schema.org", "@type": kind, "mainEntity": [
        {"@type": "Question", "name": question, "acceptedAnswer": {"@type": "Answer", "text": answer}}
        for question, answer in items]}
    encoded = json.dumps(value, ensure_ascii=False).replace("<", r"\u003c")
    return f'<script type="application/ld+json">{encoded}</script>'


def add_page_features(document, file, config, photos, listing, rooms, places, faq_data, nearby_images):
    paths = [("Stay","index.html"),("Rooms","rooms.html"),("Property","property.html"),
             ("Gallery","gallery.html"),("Reviews","index.html#reviews-section"),("Contact","contact.html")]
    nav = "".join(f'<a href="{path}">{label}</a>' for label, path in paths)
    document = fill(document, "fallback-nav", f'<noscript><nav class="wrap fallback-nav" aria-label="Main navigation">'
                    f'{nav}{whatsapp_link(config)}</nav></noscript>', '  <p class="wrap" id="load-error"')
    if file == "index.html":
        chosen = {re.sub(r"-\d+\.[^.]+$", "", p["file"].rsplit("/",1)[-1]):p for p in photos}
        def photo_grid(stems):
            return '<div class="fallback-photos">' + "".join(image(chosen[n]) for n in stems if n in chosen) + '</div>'
        def insert_noscript(doc,key,anchor,body):
            return fill(doc,key,'<noscript>' + body + '</noscript>',anchor)
        featured_rooms = [r for r in rooms if r.get("featured")] or rooms[:4]
        cards = "".join(f'<article><h3>{escape(r["name"])}</h3>{image(chosen[r["images"][0]])}'
                        f'<p>Sleeps {r["sleeps"]} &middot; {r["sizeSqFt"]} sq ft &middot; {escape(r["beds"])}</p>'
                        f'<a href="{escape(r["url"])}">View Room Details</a> '
                        f'{whatsapp_link(config, "Check Availability")}</article>'
                        for r in featured_rooms if r["images"][0] in chosen)
        for key,anchor,body in [
            ("home-story-photo", '<div class="story-visual" id="story-photo">', photo_grid(config.get("storyPhotos", ["exterior-front-sunny-01"]))),
            ("home-rooms", '<div class="room-grid" id="room-tiles"', '<div class="fallback-photos">' + cards + '</div>'),
            ("home-property", '<div class="property-preview" id="property-preview-photo"', photo_grid(["property-exterior-entrance-01","property-beach-view-01","property-courtyard-gate-01","property-firepit-night-01","property-outdoor-seating-01"])),
            ("home-reels", '<div id="reels-follow">', '<div>' + " ".join(link(r["url"], "Watch on Instagram") for r in config["reels"]) + '</div>'),
            ("home-contact", '<div class="split contact-layout" id="find-us">', contacts(config)),
        ]:
            document = insert_noscript(document,key,anchor,body)
        document = fill(document, "place-cards", "".join(card(place, nearby_images) for place in places))
        floor = min(room["sleeps"] for room in rooms)
        ceiling = max(room["sleeps"] for room in rooms)
        facts = (("Check in", config["checkIn"]), ("Check out", config["checkOut"]),
                 ("Guests", f"Sleeps {floor} to {ceiling} per room"))
        entries = "".join(f'<div><span>{label}</span><strong>{escape(value)}</strong></div>'
                          for label, value in facts if value not in ("TODO", ""))
        entries += whatsapp_link(config)
        document = fill(document, "hero-facts", entries)
        from_date = date.fromisoformat(listing["capturedOn"])
        checked = f"Google rating, checked {from_date.day} {from_date:%b %Y}"
        rating, count = listing["ratingValue"], listing["ratingCount"]
        paragraphs = [line for line in config["story"].splitlines() if line.strip()]
        story = "".join(f'<p{" class=lead" if i == 0 else ""}>{escape(p)}</p>' for i,p in enumerate(paragraphs))
        profiles = [
            ("Families", "Quadruple Family Room, 1BH & 2BH Homestays and Suite Room (4 to 5 guests)."),
            ("Friends and groups", f'Group Stay for up to {ceiling} guests.'),
            ("Couples", f'Compact Room, Deluxe Room 2nd Floor, AC Deluxe Room First Floor and AC Deluxe Room Sea Facing for {floor}.'),
            ("Pilgrims", "About 1 km from Murudeshwar Temple, a 13-minute walk."),
            ("On the coast road", "Murudeshwar is on the NH 66 coastal route between Mangaluru and Goa."),
        ]
        story += '<dl class="guest-types">' + "".join(f'<dt>{label}</dt><dd>{line}</dd>' for label,line in profiles) + '</dl>'
        document = fill(document, "story-copy", story)
        if config.get("map", {}).get("directionsLink"):
            document = fill(document, "temple-proximity-actions",
                            f'<a href="{escape(config["map"]["directionsLink"])}" target="_blank" rel="noopener" class="temple-directions-link">Get Directions</a>')
        document = fill(document, "review-summary", f'<span class="rating-number" aria-hidden="true">{rating}</span>'
                        f'<div>{stars(rating, "rating-stars")}<p>{rating} out of {listing["ratingScale"]} on Google, '
                        f'from {count:,} reviews</p><small>{checked}</small></div><a href="#reviews-section">Read what guests say</a>')
        document = fill(document, "slider-rating",
                        f'<strong>{rating}</strong>{stars(rating, "rating-stars")}'
                        f'<span>out of {listing["ratingScale"]} on Google, from {count:,} reviews</span>' +
                        link(listing["listingUrl"], f"Read all {count:,} reviews on Google"))
        document = fill(document, "review-cards", "".join(review_cards(listing["reviews"])))
        document = fill(document, "reel-cards", "".join(reel_cards(config)))
        film_copy = re.search(r'<h2 id="film-heading">[^<]+</h2><p class="lead">([^<]+)</p>', document)[1]
        document = fill(document, "fallback-film",
                        ('<noscript><section class="section dark"><div class="wrap">'
                         '<h2>A glimpse of Amani</h2>'
                         f'<p>{film_copy}</p>'
                         + link("https://www.youtube.com/watch?v=" + config["film"]["id"], "Play the Amani film", "btn")
                         + '</div></section></noscript>'),
                        '  </main>')
    if file in ("gallery.html", "property.html", "rooms.html"):
        selection = [p for p in photos if p.get("section") != "temple-proximity"] if file == "gallery.html" else [p for p in photos if p["section"] + ".html" == file]
        fallback = '<noscript><div class="wrap fallback-photos">' + "".join(map(image, selection)) + '</div></noscript>'
        document = fill(document, "fallback-main", fallback, '  </main>')
    time_line = f'Check in is at {config["checkIn"]} and check out is at {config["checkOut"].replace(":00 ", " ")}.'
    if file == "contact.html":
        address = config["address"]
        content = (f'<address>{escape(address)}</address>' if address not in ("TODO", "") else "") + contacts(config)
        document = fill(document, "fallback-main", f'<noscript><div class="wrap">{content}</div></noscript>', '  </main>')
        document = fill(document, "contact-times", f'<p class="lead">Call, message us on WhatsApp or email. {escape(time_line)}</p>')
        faq = [(question, time_line if index == 3 else answer) for index,(question,answer) in enumerate(faq_data)]
        details = "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q,a in faq)
        content = ('<section class="section wrap guide"><h2>How to reach us</h2><ul>'
                   '<li><strong>By road.</strong> Murudeshwar is on the NH 66 coastal route. It is about 165 km from Mangaluru and about 230 km from Panaji by road. Use “Get directions” for the exact route to Amani.</li>'
                   '<li><strong>By train.</strong> Murudeshwar has a railway station on the Konkan Railway line.</li>'
                   '<li><strong>By air.</strong> The nearest airport is Mangaluru.</li></ul>'
                   '<a class="btn" href="nearby.html">Places to visit near Murudeshwar</a>'
                   '<h2>Booking tips</h2><ul><li>Book early for weekends, long weekends, Diwali, Christmas and New Year.</li>'
                   '<li>Message us on WhatsApp if you have questions about a group stay.</li>'
                   '<li>Ask us about rates and availability on WhatsApp.</li></ul><h2>Questions guests ask</h2>' +
                   details + '</section>' + structured_data("FAQPage", faq))
        document = fill(document, "contact-guide", content)
    if file == "nearby.html":
        grids, item_list = index_groups(places, nearby_images, config["url"].rstrip("/") + "/")
        intro = ('<p class="lead">Amani Beach Home Stay is on Naveen Beach Road in Murudeshwar (also spelled Murdeshwar). Distances below are from Amani, taken from Google Maps on 15 December 2026. Travel times change with traffic and season, so check before you set out.</p>'
                 '<p>October to February is the pleasant season, with calmer seas. In the monsoon, from June to September, the sea is rough, and swimming and water sports are restricted.</p>')
        closing = '<p>Ask us about rates and availability on WhatsApp.</p>'
        document = fill(document, "local-guide", '<div class="guide">' + intro + grids + closing +
                        contacts(config) + whatsapp_link(config) +
                        '</div>' + item_list)
        document = re.sub(r'<!-- contact-(?:guide|times):start -->.*?<!-- contact-(?:guide|times):end -->', '', document, flags=re.S)
    footer = ('<noscript><div class="wrap fallback-footer"><p>' + escape(config["name"]) +
              '</p><div class="map-no-script"><p>' + escape(config["address"]) + '</p>' +
              link(config["map"]["directionsLink"], "Get directions", "btn") +
              '</div><a href="nearby.html">Nearby</a></div></noscript>')
    document = re.sub(r'<!-- fallback-footer:start -->.*?<!-- fallback-footer:end -->', '', document, flags=re.S)
    document = document.replace('<footer class="site-footer dark" id="site-footer">',
        '<footer class="site-footer dark" id="site-footer"><!-- fallback-footer:start -->' +
        footer + '<!-- fallback-footer:end -->', 1)
    return decorate(document, file)
