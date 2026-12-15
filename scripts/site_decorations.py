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
    "rooms-preview": ("conch-starfish", "tropical-fish"),
    "film-section": ("turquoise-wave",),
    "property-preview": ("hibiscus-leaves",),
    "reels-section": ("orange-starfish",),
    "reviews-section": ("seashell-trio", "seaweed-bubbles"),
    "nearby-section": ("fishing-boat", "nautical-rope"),
    "find-us-section": ("kelp-shells",),
}

PAGES = {
    "rooms.html": "rooms-preview",
    "property.html": "property-preview",
    "gallery.html": "film-section",
    "nearby.html": "nearby-section",
    "contact.html": "find-us-section",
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

    def section(match):
        tag = match[0]
        ident = re.search(r'id="([^"]+)"', tag)
        key = ident[1] if ident else ""
        if file in PAGES and re.search(r'class="[^"]*\bpage-section\b', tag):
            key = PAGES[file]
        if key not in SECTIONS:
            return tag
        tag = re.sub(r' data-coastal="[^"]*"', '', tag)
        return tag[:-1] + f' data-coastal="{key}">' + layer(SECTIONS[key])

    document = re.sub(r'<section\b[^>]*>', section, document)
    footer = '<footer class="site-footer dark" id="site-footer">'
    return document.replace(footer, footer + layer(("coastal-shoreline", "coastal-seabed"), footer=True), 1)
