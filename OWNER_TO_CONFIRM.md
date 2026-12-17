# Owner to confirm

- **Nine room types & reference photograph permissions (updated from `references/Amani Beach Homestay.html`):** Confirm that Amani Beach Home Stay holds permission to publish the 13 room photographs extracted from the Expedia listing (`references/Amani Beach Homestay_files/`) across the website (`Compact Room`, `2BH Homestay`, `Deluxe Room 2nd Floor`, `1BH Homestay`, `AC Deluxe Room First Floor`, `AC Deluxe Room Sea Facing`, `Quadruple Family Room`, `Group Stay`, `Suite Room`).
- **Missing Sea View & per-room photographs (target: 4 distinct photos per room):** Currently only `AC Deluxe Room Sea Facing` (4 photos) has four distinct verified photographs. Additional genuine photographs are needed via `assets/image/<room-folder>/` for the remaining rooms (`Compact Room`, `2BH Homestay`, `Deluxe Room 2nd Floor`, `1BH Homestay`, `AC Deluxe Room First Floor`, `Quadruple Family Room`, `Group Stay`, `Suite Room`). In addition, two `AC Deluxe Room Sea Facing` gallery IDs (`51193800` and `6a8cc0ef`) were missing from `references/Amani Beach Homestay_files/`.
- **Shared photo between Deluxe Room 2nd Floor and AC Deluxe Room First Floor:** In the Expedia reference HTML, `cd7f8967.jpg` appears as photo 2 of `Deluxe Room` (now `Deluxe Room 2nd Floor`) and photo 1 of `Deluxe Double Room` (now `AC Deluxe Room First Floor`). Confirm this mapping and supply distinct photographs in `assets/image/deluxe-room-2nd-floor/` and `assets/image/ac-deluxe-room-first-floor/`.
- **Group Stay guest capacity & bed configuration (10 vs 12 vs 14):** The Expedia listing (`Shared Dormitory`) states `Sleeps 10` and `12 Single Bunk Beds` for `Group Stay`, whereas the previous site listed `14` guests and a published Google review mentions `14 adults`. Confirm the exact maximum occupancy.
- **1BH Homestay vs 2BH Homestay capacities:** In the Expedia reference HTML, `2BH Homestay` (`Deluxe Apartment — 2 Bedrooms`, `430 sq ft`, `2 Queen Beds and 1 Single Sofa Bed`) lists `Sleeps 4`, while `1BH Homestay` (`Deluxe Apartment — 1 Bedroom`, `300 sq ft`, `1 Queen Bed and 2 Single Sofa Beds`) lists `Sleeps 5`. Confirm whether the 2BH Homestay capacity should be higher than 4.
- **Temple proximity discrepancy:** The homepage hero highlights **`500 M • 5 MIN WALK FROM MURUDESHWAR TEMPLE`**, and the **"Stay Close to the Divine"** homepage section (`assets/image/amani-temple-distance.png`) displays **`approx. 500 metres (5 min walk)`** with an indicative dotted line across the bay (not an actual walking route). By contrast, Google Maps distances in the story section, FAQ (`contact.html`), and `nearby-temple.html` state **`About 1 km, a 13-minute walk`**. Confirm the exact walking route and distance before public deployment.

- Fire pit: Confirm whether guests can use it and whether it is offered every evening. The site shows only a photo and a descriptive caption.
- Reception photo: A faint reflection of a person is visible in the glass. Confirm whether the photo can stay published.
- Check-in and check-out: Confirm 12 noon check-in and 11 AM check-out, as shown on the reception sign and in the footer.

- Check-in and check-out: Expedia reference HTML lists `Check-in start time: noon; check-in end time: 9:00 PM` and `Check-out before 11:00 AM`; reception sign and site footer show `12 noon` check-in and `11:00 AM` check-out; Google lists check-in at `2:00 PM`. Confirm which check-in time is current.
- Confirm the Arabian Sea views, proximity to the beach, its position relative to Amani, and the walking time.
- Confirm whether the nine verified room categories (replacing the earlier eight booking-engine categories) are the complete current room inventory, and confirm room-by-room amenities beyond `Free Wi-Fi` and `Parking included` (e.g., AC, TV, kettle, sea view).
- Confirm the Facebook profile is suitable for guests or provide a business Page.
- Confirm the pin shown in the footer map and refresh the 4.6 rating and 1,006 review count periodically.
- Confirm whether Amani serves meals or breakfast, whether guests need to order ahead, and whether fish curry is offered. Please share authentic reviews about food that we have permission to quote.
- Confirm room-by-room amenities and whether parking is available, including its capacity.
- Confirm the distance to the Murudeshwar railway station.
- Confirm whether Amani helps arrange cabs, temple timings or Netrani trips.
- Share a brief history of the home stay and confirm group rates, extra beds, breakfast inclusion and cancellation terms.

- Send your own photos of Netrani, Idagunji, Apsarakonda, Gokarna, Kollur, Jog Falls and the mangrove boardwalk, if you have them. Photos you took are better than anyone else's.

- The nine supplied nearby web photos have no known photographer or licence. Replace them with your own photos or photos you have permission to use before promoting the site. Each available photo can be swapped in assets/nearby-images.json.
- The supplied Mangrove Boardwalk photo shows a river with coconut palms and boats. Please send a boardwalk photo if available.
- The supplied Netrani photo is a general underwater scene. Please send your own if available.
- Confirm which beach appears in the supplied Gokarna photo and which Bhatkal beach should be listed. The supplied brief names Karikal Beach.
