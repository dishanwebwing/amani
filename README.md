# Amani Beach Home Stay

This static site includes Home, Rooms, Property, Gallery and Contact Us. It handles availability enquiries on WhatsApp and includes a photo gallery with keyboard controls.

## Run locally

From the project folder, run `python -m http.server 8000`, then open [http://localhost:8000](http://localhost:8000). The site reads its photo catalogue and editable details over HTTP.

## Edit property details and colours

- Edit `site.config.json` for the confirmed URL, tagline, story, address, directions, map link, contacts, check-in and check-out times, social links and booking settings.
- Set WhatsApp to an international number with the country code. All Check availability buttons open a chat with that number. After changing it, run `python scripts/site_metadata.py` to refresh links in the static HTML.
- Optional room prices use an object whose keys match the room group names and whose values are strings. Set `bestPriceOffer` only after the owner confirms the wording.
- Flag an approved exterior photo as a hero in the photo catalogue to change the fallback still when the local montage is disabled.
- Change the public name in `site.config.json`. Run `python scripts/site_metadata.py` to refresh page metadata, Hotel JSON-LD, the homepage hero preload, robots.txt and the sitemap before deployment.
- The current name is "Amani Beach Home Stay", as written in the owner's hero copy. The owner must choose between that name and "Amani Beach Resort". Update the single `name` setting and refresh the static metadata after the decision.
- The supplied local montage is enabled by `heroVideo`. Set it to `false` to stop background playback. The separate YouTube film loads after a visitor clicks.
- The Facebook link currently points to a personal profile. Replace it with the official business Page when available. Reels and profile links are editable in `site.config.json`.
- The Instagram bio lists AC, sea view, BBQ and scuba. The owner must confirm each item and clarify whether BBQ and scuba are on-site or arranged separately before publishing this information as amenities.
- Decorative artwork and texture sizes are recorded in `assets/img/art-manifest.json`. Run `python scripts/site_metadata.py` after editing an artwork placement or changing its supplied variants.
- The site uses the supplied owner logo. Request a vector or larger original for future use.
- Edit static page copy in the HTML files. Colours and font stacks live in the `:root` block of `assets/site.css`.

## Add photos

1. Drop originals into `source-photos/` and review them for sharpness, orientation, duplicates and identifiable guests.
2. Run `python scripts/photos.py` from an interactive terminal. For each new image, choose a section and group, give it a unique filename stem, and enter one sentence describing what it shows. Choose `skip` to record an exclusion, or press Enter to defer. The gallery and room tabs read the resulting catalogue automatically.

Install Pillow if needed with `python -m pip install Pillow`. HEIC/HEIF conversion uses `heif-convert` from libheif. Each selected image is exported at up to 640, 1200 and 2000 pixels wide as WebP and progressive JPEG, with image metadata removed. The script preserves the original files.

Owner-approved stills with `exterior`, `aerial`, `beach` or `sunset` in their filename are added automatically to the exterior group, including PNG and JPG files. The home and Property pages read that group, and the photo script refreshes the static hero preload. Set `skip` in the photo selections to withhold a still from publication.

To review a folder as contact sheets, run `python scripts/photos.py review`. For unattended export, update `scripts/photo-selections.json` first and run the default command. Keep original photos and review files private when deploying.

## Deploy

Deploy the five public HTML files, `404.html`, `robots.txt`, `sitemap.xml`, `site.config.json` and the published `assets/` folder. The configured URL is currently `https://amanibeachhomestay.vercel.app`. The Instagram bio lists `www.amanibeachhomestay.in`. When the custom domain is connected, update `url` in the config and rerun the metadata script.

See `MISSING_PHOTOS.md`, `PHOTO_REVIEW.csv`, `IMAGE_CREDITS.md` and `CLEANUP_LOG.md` for this build’s photo records.
