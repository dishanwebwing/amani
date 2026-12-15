"""Render shared static fallbacks and the supplied home-page content."""
import re
from html import escape
from datetime import date
from urllib.parse import quote
import json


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
    if config["whatsapp"] not in ("", "TODO"):
        details.append(link("https://wa.me/" + re.sub(r"\D", "", config["whatsapp"]), "Ask on WhatsApp"))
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
    if kind == "FAQPage":
        value = {"@context": "https://schema.org", "@type": kind, "mainEntity": [
            {"@type": "Question", "name": question, "acceptedAnswer": {"@type": "Answer", "text": answer}}
            for question, answer in items]}
    else:
        value = {"@context": "https://schema.org", "@type": kind, "itemListElement": [
            {"@type": "ListItem", "position": index, "item": {"@type": "TouristAttraction", "name": spot[1], "description": spot[3]}}
            for index, spot in enumerate(items, 1)]}
    encoded = json.dumps(value, ensure_ascii=False).replace("<", r"\u003c")
    return f'<script type="application/ld+json">{encoded}</script>'


def distance_line(distance):
    return f'<p class="place-distance"><strong>{escape(distance)}</strong></p>' if distance else ""


def place_photo(photo):
    if not photo:
        return ""
    variants = photo.get("variants", [])
    if variants:
        base = variants[0]
        webp = ", ".join(f'{v["webp"]} {v["width"]}w' for v in variants)
        jpeg = ", ".join(f'{v["jpeg"]} {v["width"]}w' for v in variants)
        markup = (f'<picture><source type="image/webp" srcset="{escape(webp)}" sizes="300px">'
                  f'<img src="{escape(base["jpeg"])}" srcset="{escape(jpeg)}" sizes="300px" '
                  f'width="{base["width"]}" height="{base["height"]}" alt="{escape(photo["alt"])}" loading="lazy"></picture>')
    else:
        markup = (f'<img src="{escape(photo["file"])}" width="{photo["width"]}" height="{photo["height"]}" '
                  f'alt="{escape(photo["alt"])}" loading="lazy">')
    return (f'<figure class="place-photo">{markup}<figcaption>Photo: {escape(photo["credit"])}, '
            f'{escape(photo["licence"])}</figcaption></figure>')


def place_cards(guide, nearby_images):
    return "".join(f'<li class="place-card">{place_photo(nearby_images.get(slug))}<h3>{escape(name)}</h3>'
                   f'{distance_line(distance)}<p>{escape(copy)}</p>'
                   f'<a href="nearby.html#{escape(slug)}">Visit details</a></li>'
                   for slug, name, distance, copy in guide["spots"])


def add_page_features(document, file, config, photos, listing, rooms, guide, pages, nearby_images):
    paths = [("Stay","index.html"),("Rooms","rooms.html"),("Property","property.html"),
             ("Gallery","gallery.html"),("Reviews","index.html#reviews-section"),("Contact","contact.html")]
    nav = "".join(f'<a href="{path}">{label}</a>' for label, path in paths)
    document = fill(document, "fallback-nav", f'<noscript><nav class="wrap fallback-nav" aria-label="Main navigation">'
                    f'{nav}</nav></noscript>', '  <p class="wrap" id="load-error"')
    if file == "index.html":
        chosen = {re.sub(r"-\d+\.[^.]+$", "", p["file"].rsplit("/",1)[-1]):p for p in photos}
        def photo_grid(stems):
            return '<div class="fallback-photos">' + "".join(image(chosen[n]) for n in stems if n in chosen) + '</div>'
        def insert_noscript(doc,key,anchor,body):
            return fill(doc,key,'<noscript>' + body + '</noscript>',anchor)
        cards = "".join(f'<article><h3>{escape(r["name"])}</h3>{image(chosen[r["images"][0]])}'
                        f'<p>Sleeps up to {r["sleeps"]}. {escape("Representative photo" if not r["photoConfirmed"] else "")}</p>'
                        f'{link(config["bookingLink"], "Check availability", "btn btn-book")}</article>'
                        for r in rooms if r["images"][0] in chosen)
        for key,anchor,body in [
            ("home-story-photo", '<div class="story-visual" id="story-photo">', photo_grid(["exterior-front-sunny-01"])),
            ("home-rooms", '<div class="room-grid" id="room-tiles"', '<div class="fallback-photos">' + cards + '</div>'),
            ("home-property", '<div class="property-preview" id="property-preview-photo"', photo_grid(["exterior-aerial-property-01","exterior-firepit-01","exterior-aerial-night-01","exterior-sign-01","exterior-aerial-beach-01"])),
            ("home-reels", '<div id="reels-follow">', '<div>' + " ".join(link(r["url"], "Watch on Instagram") for r in config["reels"]) + '</div>'),
            ("home-contact", '<div class="split contact-layout" id="find-us">', contacts(config)),
        ]:
            document = insert_noscript(document,key,anchor,body)
        document = fill(document, "place-cards", place_cards(guide, nearby_images))
        floor = min(room["sleeps"] for room in rooms)
        ceiling = max(room["sleeps"] for room in rooms)
        facts = (("Check in", config["checkIn"]), ("Check out", config["checkOut"]),
                 ("Guests", f"Sleeps {floor} to {ceiling} per room"))
        entries = "".join(f'<div><span>{label}</span><strong>{escape(value)}</strong></div>'
                          for label, value in facts if value not in ("TODO", ""))
        if config["bookingLink"] not in ("TODO", ""):
            entries += link(config["bookingLink"], "Check availability", "btn btn-book")
        document = fill(document, "hero-facts", entries)
        from_date = date.fromisoformat(listing["capturedOn"])
        checked = f"Google rating, checked {from_date.day} {from_date:%b %Y}"
        rating, count = listing["ratingValue"], listing["ratingCount"]
        paragraphs = [line for line in config["story"].splitlines() if line.strip()]
        story = "".join(f'<p{" class=lead" if i == 0 else ""}>{escape(p)}</p>' for i,p in enumerate(paragraphs))
        profiles = [
            ("Families","Room types for 3, 5, 6 and 9 guests."),
            ("Friends and groups", f'A group stay for up to {ceiling} guests.'),
            ("Couples", f'A compact room for {floor}.'),
            ("Pilgrims","About 1 km from Murudeshwar Temple, a 13-minute walk."),
            ("On the coast road","Murudeshwar is on the NH 66 coastal route between Mangaluru and Goa."),
        ]
        story += '<dl class="guest-types">' + "".join(f'<dt>{label}</dt><dd>{line}</dd>' for label,line in profiles) + '</dl>'
        document = fill(document, "story-copy", story)
        excerpt = next((r["text"].split("the beach is opposite",1)[1] for r in listing["reviews"]
                        if "the beach is opposite" in r["text"]), "")
        property_quote = ('<blockquote class="property-pull">“&hellip;the beach is opposite' +
                          escape(excerpt) + '”<footer>Yumna K., Google review</footer></blockquote>') if excerpt else ""
        document = fill(document, "property-quote", property_quote)
        document = fill(document, "review-summary", f'<span class="rating-number" aria-hidden="true">{rating}</span>'
                        f'<div>{stars(rating, "rating-stars")}<p>{rating} out of {listing["ratingScale"]} on Google, '
                        f'from {count:,} reviews</p><small>{checked}</small></div><a href="#reviews-section">Read what guests say</a>')
        document = fill(document, "slider-rating",
                        f'<strong>{rating}</strong>{stars(rating, "rating-stars")}'
                        f'<span>out of {listing["ratingScale"]} on Google, from {count:,} reviews</span>' +
                        link(listing["listingUrl"], f"Read all {count:,} reviews on Google"))
        document = fill(document, "review-cards", "".join(review_cards(listing["reviews"])))
        document = fill(document, "reel-cards", "".join(reel_cards(config)))
        document = fill(document, "fallback-film",
                        f'<noscript>{link("https://www.youtube.com/watch?v=" + config["film"]["id"], "Play the Amani film", "btn")}</noscript>',
                        '  </main>')
    if file in ("gallery.html", "property.html", "rooms.html"):
        selection = photos if file == "gallery.html" else [p for p in photos if p["section"] + ".html" == file]
        fallback = '<noscript><div class="wrap fallback-photos">' + "".join(map(image, selection)) + '</div></noscript>'
        document = fill(document, "fallback-main", fallback, '  </main>')
    time_line = f'Check in is at {config["checkIn"]} and check out is at {config["checkOut"].replace(":00 ", " ")}.'
    if file == "contact.html":
        address = config["address"]
        content = (f'<address>{escape(address)}</address>' if address not in ("TODO", "") else "") + contacts(config)
        document = fill(document, "fallback-main", f'<noscript><div class="wrap">{content}</div></noscript>', '  </main>')
        document = fill(document, "contact-times", f'<p class="lead">Call, message us on WhatsApp or email. {escape(time_line)}</p>')
        faq = [(question, time_line if index == 3 else answer) for index,(question,answer) in enumerate(guide["faq"])]
        details = "".join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q,a in faq)
        content = ('<section class="section wrap guide"><h2>How to reach us</h2><ul>'
                   '<li><strong>By road.</strong> Murudeshwar is on the NH 66 coastal route. It is about 165 km from Mangaluru and about 230 km from Panaji by road. Use “Get directions” for the exact route to Amani.</li>'
                   '<li><strong>By train.</strong> Murudeshwar has a railway station on the Konkan Railway line.</li>'
                   '<li><strong>By air.</strong> The nearest airport is Mangaluru.</li></ul>'
                   '<a class="btn" href="nearby.html">Places to visit near Murudeshwar</a>'
                   '<h2>Booking tips</h2><ul><li>Book early for weekends, long weekends, Diwali, Christmas and New Year.</li>'
                   '<li>Call or WhatsApp if you have questions about a group stay.</li>'
                   '<li>Prices and live availability are on our booking page.</li></ul><h2>Questions guests ask</h2>' +
                   details + '</section>' + structured_data("FAQPage", faq))
        document = fill(document, "contact-guide", content)
    if file == "nearby.html":
        pin = config["map"]
        route = f'https://www.google.com/maps/dir/?api=1&origin={pin["lat"]},{pin["lng"]}&destination='
        spots = ''.join(f'<section class="guide-stop" id="{slug}"><h2>{escape(name)}</h2>'
                        f'{distance_line(distance)}{place_photo(nearby_images.get(slug))}'
                        f'<p>{escape(copy)}</p>{link(route + quote(name), "Open in Google Maps", "btn")}'
                        '<a class="btn" href="rooms.html">See rooms</a></section>' for slug,name,distance,copy in guide["spots"])
        intro = ('<p class="lead">Amani Beach Home Stay is on Naveen Beach Road in Murudeshwar (also spelled Murdeshwar). Distances below are from Amani, taken from Google Maps on 15 December 2026. Travel times change with traffic and season, so check before you set out.</p>'
                 '<p>October to February is the pleasant season, with calmer seas. In the monsoon, from June to September, the sea is rough, and swimming and water sports are restricted.</p>')
        closing = '<p>Planning your trip? Call or WhatsApp us, or check availability online.</p>'
        document = fill(document, "local-guide", '<div class="guide">' + intro + spots + closing +
                        contacts(config) + link(config["bookingLink"], "Check availability", "btn btn-book") +
                        '</div>' + structured_data("ItemList", guide["spots"]))
        document = re.sub(r'<!-- contact-(?:guide|times):start -->.*?<!-- contact-(?:guide|times):end -->', '', document, flags=re.S)
    footer = ('<noscript><div class="wrap fallback-footer"><p>' + escape(config["name"]) +
              '</p><div class="map-no-script"><p>' + escape(config["address"]) + '</p>' +
              link(config["map"]["directionsLink"], "Get directions", "btn") +
              '</div><a href="nearby.html">Nearby</a></div></noscript>')
    document = re.sub(r'<!-- fallback-footer:start -->.*?<!-- fallback-footer:end -->', '', document, flags=re.S)
    return document.replace('<footer class="site-footer dark" id="site-footer">',
        '<footer class="site-footer dark" id="site-footer"><!-- fallback-footer:start -->' +
        footer + '<!-- fallback-footer:end -->', 1)
