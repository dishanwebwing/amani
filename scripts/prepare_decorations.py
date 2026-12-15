"""Export the supplied coastal illustrations as transparent, cropped WebP files."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "assets" / "decorations"
OUTPUT = SOURCES / "webp"

# Sheet regions isolate the supplied artwork without altering its colours.
ASSETS = (
    ("Striped Tropical Fish Among Seaweed-2.png", "tropical-fish", 240, None),
    ("Watercolor Coastal Beach Footer.png", "coastal-shoreline", 1280, None),
    ("Watercolor Coastal Seabed Sticker.png", "coastal-seabed", 420, None),
    ("Watercolor Orange Starfish Illustration-3.png", "orange-starfish", 180, None),
    ("Watercolor Rowboat by Turquoise Waves-6.png", "fishing-boat", 640, None),
    ("Watercolor Seaweed and Seashell Bubbles-5.png", "seaweed-bubbles", 280, None),
    ("Watercolour Kelp and Seashell Cluster-1.png", "kelp-shells", 300, None),
    ("Watercolour Trio of Seashells-4.png", "seashell-trio", 240, None),
    ("Tropical Coastal Watercolor Elements.png", "palm-frond", 360, (0, 0, 620, 510)),
    ("Tropical Coastal Watercolor Elements.png", "seabirds", 300, (630, 110, 1040, 390)),
    ("Tropical Coastal Watercolor Elements.png", "hibiscus-leaves", 300, (1040, 0, 1536, 510)),
    ("Tropical Coastal Watercolor Elements.png", "nautical-rope", 480, (360, 490, 1200, 630)),
    ("Tropical Coastal Watercolor Elements.png", "conch-starfish", 300, (0, 640, 620, 1024)),
    ("Tropical Coastal Watercolor Elements.png", "turquoise-wave", 480, (640, 650, 1536, 1024)),
)


def export():
    OUTPUT.mkdir(exist_ok=True)
    for source, name, width, region in ASSETS:
        with Image.open(SOURCES / source) as original:
            image = original.convert("RGBA")
            if region:
                image = image.crop(region)
            alpha = image.getchannel("A")
            assert alpha.getextrema()[0] == 0, f"{source} needs a transparent background"
            image.putalpha(alpha.point(lambda value: 0 if value < 8 else value))
            # Ignore nearly invisible export noise when finding the artwork bounds.
            bounds = alpha.point(lambda value: 255 if value > 32 else 0).getbbox()
            assert bounds, f"{source} has no visible artwork"
            left, top, right, bottom = bounds
            image = image.crop((max(0, left - 6), max(0, top - 6),
                                min(image.width, right + 6), min(image.height, bottom + 6)))
            image.thumbnail((width, width * 2), Image.Resampling.LANCZOS)
            destination = OUTPUT / f"{name}.webp"
            image.save(destination, "WEBP", quality=84, method=6, exact=True)
            print(f"{destination.relative_to(ROOT)}  {image.width} x {image.height}  "
                  f"{destination.stat().st_size:,} bytes")


if __name__ == "__main__":
    export()
