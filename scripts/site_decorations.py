"""Render the supplied coastal artwork into the existing page sections."""
import re

ASSET_SIZES = {
    "palm-frond": (360, 296),
    "seabirds": (300, 166),
    "conch-starfish": (300, 167),
    "tropical-fish": (240, 133),
    "turquoise-wave": (480, 180),
    "hibiscus-leaves": (300, 276),
    "orange-starfish": (180, 150),
    "seashell-trio": (240, 165),
    "seaweed-bubbles": (280, 133),
    "fishing-boat": (640, 124),
    "nautical-rope": (480, 68),
    "kelp-shells": (300, 186),
    "coastal-shoreline": (1280, 404),
    "coastal-seabed": (420, 157),
}

SECTIONS = {
    "story-section": ("palm-frond", "seabirds"),
    "temple-proximity-section": ("orange-starfish", "seashell-trio"),
    "rooms-preview": ("conch-starfish", "tropical-fish"),
    "film-section": ("turquoise-wave",),
    "property-preview": ("hibiscus-leaves",),
    "reels-section": ("orange-starfish",),
    "reviews-section": ("seashell-trio", "seaweed-bubbles"),
    "nearby-section": ("fishing-boat", "nautical-rope"),
    "find-us-section": ("kelp-shells",),
}

PAGES = {
    "rooms.html": ("palm-frond", "conch-starfish", "tropical-fish"),
    "property.html": ("hibiscus-leaves", "seabirds"),
    "gallery.html": ("palm-frond", "turquoise-wave"),
    "nearby.html": ("fishing-boat", "nautical-rope"),
    "contact.html": ("kelp-shells", "fishing-boat"),
    "404.html": ("seabirds", "turquoise-wave"),
}

# Each destination has a corner accent and a separate, compact stay-section accent.
DESTINATIONS = {
    "beach": ("palm-frond", "conch-starfish"),
    "karikal": ("seabirds", "turquoise-wave"),
    "gokarna": ("palm-frond", "seashell-trio"),
    "netrani": ("tropical-fish", "seaweed-bubbles"),
    "temple": ("palm-frond", "seabirds"),
    "idagunji": ("hibiscus-leaves", "seashell-trio"),
    "kollur": ("hibiscus-leaves", "seabirds"),
    "mirjan": ("hibiscus-leaves", "nautical-rope"),
    "apsarakonda": ("hibiscus-leaves", "seabirds"),
    "mangrove": ("kelp-shells", "seabirds"),
    "jog": ("seabirds", "turquoise-wave"),
}


def layer(names, footer=False):
    variant = " coastal-art-footer" if footer else ""
    images = []
    for name in names:
        width, height = ASSET_SIZES[name]
        images.append(
            f'<img class="coastal-illustration decor-{name}" '
            f'src="/assets/decorations/webp/{name}.webp" alt="" '
            f'width="{width}" height="{height}" loading="lazy" decoding="async">'
        )
    return ('<!-- coastal-art:start -->'
            f'<div class="coastal-art{variant}" aria-hidden="true">'
            + "".join(images) + '</div><!-- coastal-art:end -->')


def decorate(document, file):
    document = re.sub(r'<!-- coastal-art:start -->.*?<!-- coastal-art:end -->',
                      '', document, flags=re.S)
    document = re.sub(r' data-coastal="[^"]*"', '', document)
    destination = file.removeprefix("nearby-").removesuffix(".html")
    destination_art = DESTINATIONS.get(destination)

    def section(match):
        tag = match[0]
        ident = re.search(r'id="([^"]+)"', tag)
        key = ident[1] if ident else ""
        names = SECTIONS.get(key)
        if re.search(r'class="[^"]*\bpage-section\b', tag):
            key = "page-" + file.removesuffix(".html")
            if file.startswith("room-"):
                names = ("seabirds", "seashell-trio")
            else:
                names = PAGES.get(file, ("seabirds", "seashell-trio"))
        if re.search(r'class="[^"]*\broom-related-section\b', tag):
            key = "room-related"
            names = ("tropical-fish",)
        if destination_art and "destination-stay" in tag:
            key = "stay-" + destination
            names = (destination_art[1],)
        if not names:
            return tag
        return tag[:-1] + f' data-coastal="{key}">' + layer(names)

    document = re.sub(r'<section\b[^>]*>', section, document)
    if destination_art:
        document = re.sub(
            r'<main\b[^>]*>',
            lambda match: match[0][:-1] + f' data-coastal="destination-{destination}">'
            + layer((destination_art[0],)),
            document, count=1,
        )
    footer = '<footer class="site-footer dark" id="site-footer">'
    return document.replace(footer, footer + layer(("coastal-shoreline", "coastal-seabed"), footer=True), 1)
