"""Render shared static fallbacks and the supplied home-page content."""
import re
from html import escape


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
    if config["mapLink"] not in ("", "TODO"):
        details.append(link(config["mapLink"], "Open in Google Maps"))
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


def add_page_features(document, file, config, photos, listing, rooms, pages):
    nav = "".join(f'<a href="{path}">{escape(labels[0] or "Stay")}</a>'
                  for path, labels in pages.items() if path != "404.html")
    document = fill(document, "fallback-nav", f'<noscript><nav class="wrap fallback-nav" aria-label="Main navigation">'
                    f'{nav}</nav></noscript>', '  <p class="wrap" id="load-error"')
    if file == "index.html":
        floor = min(room["sleeps"] for room in rooms)
        ceiling = max(room["sleeps"] for room in rooms)
        facts = (("Check in", config["checkIn"]), ("Check out", config["checkOut"]),
                 ("Guests", f"Sleeps {floor} to {ceiling} per room"))
        entries = "".join(f'<div><span>{label}</span><strong>{escape(value)}</strong></div>'
                          for label, value in facts if value not in ("TODO", ""))
        if config["bookingLink"] not in ("TODO", ""):
            entries += link(config["bookingLink"], "Check availability", "btn btn-book")
        document = fill(document, "hero-facts", entries)
        rating, count = listing["ratingValue"], listing["ratingCount"]
        document = fill(document, "review-summary", f'<span class="rating-number" aria-hidden="true">{rating}</span>'
                        f'<div>{stars(rating, "rating-stars")}<p>{rating} out of {listing["ratingScale"]} on Google, '
                        f'from {count:,} reviews</p></div><a href="#reviews-section">Read what guests say</a>')
        document = fill(document, "slider-rating",
                        f'<strong>{rating}</strong>{stars(rating, "rating-stars")}'
                        f'<span>out of {listing["ratingScale"]} on Google, from {count:,} reviews</span>' +
                        link(listing["listingUrl"], f"Read all {count:,} reviews"))
        document = fill(document, "review-cards", "".join(review_cards(listing["reviews"])))
        document = fill(document, "reel-cards", "".join(reel_cards(config)))
        document = fill(document, "fallback-film",
                        f'<noscript>{link("https://www.youtube.com/watch?v=" + config["film"]["id"], "Watch the film", "btn")}</noscript>',
                        '  </main>')
    if file in ("gallery.html", "property.html", "rooms.html"):
        selection = photos if file == "gallery.html" else [p for p in photos if p["section"] + ".html" == file]
        fallback = '<noscript><div class="wrap fallback-photos">' + "".join(map(image, selection)) + '</div></noscript>'
        document = fill(document, "fallback-main", fallback, '  </main>')
    if file == "contact.html":
        address = config["address"]
        content = (f'<address>{escape(address)}</address>' if address not in ("TODO", "") else "") + contacts(config)
        document = fill(document, "fallback-main", f'<noscript><div class="wrap">{content}</div></noscript>', '  </main>')
    footer = ('<noscript><div class="wrap fallback-footer"><h2>Contact us</h2>' + contacts(config) +
              f'<p class="kannada" lang="kn">{escape(config["kannadaName"])}</p><p>{escape(config["name"])}</p></div></noscript>')
    return fill(document, "fallback-footer", footer, '</footer>')
