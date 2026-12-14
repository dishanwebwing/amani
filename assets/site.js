const page = document.body.dataset.page;
const nav = [
  ["Home", "index.html"], ["Rooms", "rooms.html"], ["Property", "property.html"],
  ["Gallery", "gallery.html"], ["Contact Us", "contact.html"],
];
const confirmed = value => typeof value === "string" && value.trim() && value !== "TODO";
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
})[char]);
const query = selector => document.querySelector(selector);
const imageSizes = "(max-width: 560px) calc(50vw - 21px), (max-width: 850px) calc(50vw - 31px), (max-width: 1280px) calc(33.33vw - 28px), 400px";
const tileSizes = "(max-width: 560px) calc(100vw - 32px), (max-width: 1280px) calc(50vw - 31px), 610px";
const featureSizes = "(max-width: 560px) calc(100vw - 32px), (max-width: 1280px) calc(57.75vw - 24px), 715px";
const heroSizes = "(max-width: 560px) calc(100vw - 32px), (max-width: 700px) calc(100vw - 40px), (max-width: 1280px) calc(50.82vw - 22px), 629px";
let config;
let photos;
let roomGroups;
let lightboxState;
let dialogTrigger;

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path + " could not load");
  return response.json();
}

function groups(list) {
  const result = new Map();
  for (const photo of list) {
    if (!result.has(photo.group)) result.set(photo.group, []);
    result.get(photo.group).push(photo);
  }
  return result;
}

function slug(label) {
  return "room-" + label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
}

function brand() {
  const words = config.name.trim().split(/\s+/);
  return '<a class="brand" href="index.html"><strong>' + esc(words.shift()) + '</strong> <small>' + esc(words.join(" ")) + '</small></a>';
}

function availability(label = "Check Availability", room = "") {
  return '<a class="btn" data-book data-room="' + esc(room) + '" href="contact.html#enquiry">' + esc(label) + '</a>';
}

function picture(photo, sizes = imageSizes, { eager = false, frame = false } = {}) {
  const variants = photo.variants;
  const srcset = format => variants.map(v => esc(v[format]) + " " + v.width + "w").join(", ");
  const standard = variants.find(v => v.width >= 1200) || variants.at(-1);
  const ratio = Number(photo.width) + " / " + Number(photo.height);
  return '<picture style="--photo-ratio:' + ratio + '"' + (frame ? ' class="photo-frame"' : '') +
    '><source type="image/webp" srcset="' + srcset("webp") + '" sizes="' + sizes
    + '"><img src="' + esc(standard.jpeg) + '" srcset="' + srcset("jpeg") + '" sizes="' + sizes
    + '" width="' + photo.width + '" height="' + photo.height + '" alt="' + esc(photo.alt) + '" '
    + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></picture>';
}

function imageButton(photo) {
  return '<button type="button" data-photo="' + photos.indexOf(photo) + '" aria-label="View photo. ' + esc(photo.alt) + '">' + picture(photo, imageSizes, { frame: true }) + '</button>';
}

function placeholder(label) {
  return config.showTodos === true ? '<span class="todo">' + esc(label) + '</span>' : "";
}

function heroPhoto() {
  const propertyPhotos = photos.filter(photo => photo.section === "property");
  return propertyPhotos.find(photo => photo.hero_candidate)
    || propertyPhotos.find(photo => photo.width >= photo.height)
    || propertyPhotos[0]
    || photos.find(photo => photo.hero_candidate)
    || roomGroups.get("Double Room")?.[0];
}

function value(key, fallback) {
  return confirmed(config[key]) ? esc(config[key]) : placeholder(fallback);
}

function mapLink() {
  return confirmed(config.mapLink)
    ? '<a href="' + esc(config.mapLink) + '">Open in Google Maps</a>'
    : placeholder("Add Google Maps link");
}

function contactLink(key, fallback) {
  const entry = config[key];
  if (!confirmed(entry)) return placeholder(fallback);
  const target = key === "email" ? "mailto:" + entry : "tel:" + entry.replace(/[^+\d]/g, "");
  return '<a href="' + esc(target) + '">' + esc(entry) + '</a>';
}

function shell() {
  const links = nav.map(([label, file]) => '<a href="' + file + '"' +
    (file === page ? ' aria-current="page"' : "") + '>' + label + '</a>').join("");
  const header = query("#site-header");
  header.innerHTML = '<div class="wrap header-inner">' + brand() +
    '<button class="btn menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">Menu</button>' +
    '<nav class="nav" id="primary-nav" aria-label="Main navigation">' + links +
    '<a href="contact.html#enquiry" data-book hidden data-menu-book>Check Availability</a></nav>' + availability() + '</div>';
  const menu = header.querySelector(".menu-toggle");
  const primary = query("#primary-nav");
  function setMenu(open) {
    menu.setAttribute("aria-expanded", open);
    primary.classList.toggle("is-open", open);
    primary.querySelector("[data-menu-book]").hidden = !open;
    document.body.classList.toggle("menu-open", open);
  }
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") === "false"));
  header.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  primary.addEventListener("click", event => {
    if (event.target.closest("a") && menu.getAttribute("aria-expanded") === "true") {
      if (event.target.matches("[data-book]")) menu.focus();
      setMenu(false);
    }
  });
  matchMedia("(max-width: 850px)").addEventListener("change", () => setMenu(false));

  const roomLinks = [...roomGroups.keys()].map(label => '<li><a href="rooms.html#' + slug(label) + '">' + esc(label) + '</a></li>').join("");
  const social = Array.isArray(config.socialLinks)
    ? config.socialLinks.map(({label, url}) => '<li><a href="' + esc(url) + '">' + esc(label) + '</a></li>').join("") : "";
  const address = value("address", "Add resort address");
  const contacts = [contactLink("phone", "Add phone number"), contactLink("email", "Add email address")]
    .filter(Boolean).map(link => '<li>' + link + '</li>').join("") + social;
  query("#site-footer").innerHTML = '<div class="wrap"><div class="footer-grid"><div>' + brand() +
    (address ? '<p>' + address + '</p>' : '') + '</div>' +
    '<div><h3>Explore</h3><ul>' + nav.map(([label, file]) => '<li><a href="'+file+'">'+label+'</a></li>').join("") + '</ul></div>' +
    (roomLinks ? '<div><h3>Rooms</h3><ul>' + roomLinks + '</ul></div>' : "") +
    (contacts ? '<div><h3>Contact</h3><ul>' + contacts + '</ul></div>' : '') + '</div>' +
    '<div class="footer-tail"><button class="icon" type="button" data-privacy>Privacy</button>' +
    '<a href="gallery.html#photo-credits">Photo credits</a></div></div>';

  const floating = query("#floating");
  floating.innerHTML = availability(confirmed(config.bestPriceOffer) ? config.bestPriceOffer : "Book now") +
    '<button type="button" class="icon" aria-label="Hide booking tab" data-dismiss>×</button>';
  floating.querySelector("[data-dismiss]").addEventListener("click", () => {
    floating.hidden = true;
    header.querySelector("a").focus();
  });
}

function groupDescription(label, list) {
  const lines = {
    "Dormitory": "The photographs show curtained wooden bunks, ladders and an open floor between the beds.",
    "Double Room": "Browse views of double beds with white linen, windows and room interiors.",
  };
  return lines[label] || list[0].alt;
}

function feature(label, list, heading = "h3") {
  const price = config.roomPrices?.[label];
  return '<div class="feature" data-feature><button type="button" class="image-trigger" data-main-photo data-photo="' +
    photos.indexOf(list[0]) + '" aria-label="View photo. ' + esc(list[0].alt) + '">' + picture(list[0], featureSizes) +
    '</button><div><' + heading + '>' + esc(label) + '</' + heading + '><p>' + esc(groupDescription(label, list)) + '</p>' +
    '<div class="thumbs" aria-label="' + esc(label) + ' photos">' + list.map((photo, index) =>
      '<button type="button" data-thumb="' + photos.indexOf(photo) + '" aria-label="' + esc(photo.alt) +
      '" aria-pressed="' + (index === 0) + '">' + picture(photo, "68px", { frame: true }) + '</button>').join("") +
    '</div>' + (confirmed(price) ? '<p>' + esc(price) + '</p>' : '') + availability("Check Availability", label) + '</div></div>';
}

function rooms() {
  if (!roomGroups.size) return;
  const entries = [...roomGroups.entries()];
  if (page === "rooms.html") {
    query("#room-sections").hidden = false;
    query("#room-list").innerHTML = entries.map(([label, list]) => '<section class="room-section" id="' + slug(label) + '">' + feature(label, list, "h2") + '</section>').join("");
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    return;
  }
  query("#rooms-preview").hidden = false;
  query("#room-explorer").hidden = false;
  query("#room-tiles").innerHTML = entries.map(([label, list]) => '<article class="tile">' +
    picture(list[0], tileSizes, { frame: true }) + '<h3>' + esc(label) + '</h3><p>' + esc(groupDescription(label, list)) +
    '</p><a href="rooms.html#' + slug(label) + '">View ' + esc(label.toLowerCase()) + '</a></article>').join("");
  query("#room-tabs").innerHTML = entries.map(([label], index) => '<button type="button" role="tab" id="tab-' +
    index + '" aria-selected="' + (index === 0) + '" aria-controls="panel-' + index + '" tabindex="' +
    (index === 0 ? 0 : -1) + '">' + esc(label) + '</button>').join("");
  query("#room-panels").innerHTML = entries.map(([label, list], index) => '<div role="tabpanel" tabindex="0" id="panel-' +
    index + '" aria-labelledby="tab-' + index + '"' + (index ? " hidden" : "") + '>' + feature(label, list) + '</div>').join("");

  const tabs = [...query("#room-tabs").querySelectorAll("button")];
  function activate(index, focus) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute("aria-selected", selected);
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    });
    if (focus) tabs[index].focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(index, false));
    tab.addEventListener("keydown", event => {
      const moves = { ArrowRight:(index + 1) % tabs.length, ArrowLeft:(index + tabs.length - 1) % tabs.length, Home:0, End:tabs.length - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      activate(moves[event.key], true);
    });
  });
}

function home() {
  const hero = heroPhoto();
  if (hero) {
    query("#hero-photo").innerHTML = picture(hero, heroSizes, { eager: true });
    query("#hero-photo").hidden = false;
    query("#hero-layout").classList.add("has-photo");
  }
  if (confirmed(config.tagline)) {
    query("#tagline").textContent = config.tagline;
    query("#tagline").hidden = false;
  }
  const showStory = confirmed(config.story);
  query("#story-section").hidden = !showStory && config.showTodos !== true;
  query("#story-confirmation").hidden = !showStory && config.showTodos !== true;
  if (showStory) {
    query("#story-confirmation").textContent = config.story;
    query("#story-confirmation").classList.remove("todo");
  }
  const property = photos.find(photo => photo.section === "property");
  if (property) {
    query("#property-preview").hidden = false;
    query("#property-preview-photo").innerHTML = picture(property, featureSizes);
  }
  if (photos.length) {
    const picks = [...roomGroups.values()].map(list => list[0]);
    picks.push(...photos.filter(photo => photo.section !== "rooms").slice(0, 3));
    picks.push(...photos.filter(photo => !picks.includes(photo)));
    query("#home-gallery").innerHTML = picks.slice(0, 6).map(imageButton).join("");
    query("#home-gallery-section").hidden = false;
  }
  const directions = [value("address","Add resort address"), value("directions", "Add directions"), mapLink()].filter(Boolean);
  query("#find-us-section").hidden = !directions.length;
  query("#find-us").innerHTML = directions.map(detail => '<p>' + detail + '</p>').join("");
  rooms();
}

function photoGroups(list) {
  return [...groups(list)].map(([group, members]) => '<section class="gallery-group" data-group="' + esc(group) +
    '"><h2>' + esc(group) + '</h2><div class="photo-grid" data-photo-set>' +
    members.map(imageButton).join("") + '</div></section>').join("");
}

function gallery() {
  if (!photos.length) return;
  query("#gallery-section").hidden = false;
  query("#gallery-photos").innerHTML = photoGroups(photos);
  const names = ["All", ...groups(photos).keys()];
  const filters = query("#gallery-filters");
  filters.innerHTML = names.map((label, index) => '<button type="button" aria-pressed="' + (index === 0) +
    '" data-filter="' + esc(label) + '">' + esc(label) + '</button>').join("");
  filters.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    for (const filter of filters.children) filter.setAttribute("aria-pressed", filter === button);
    for (const section of query("#gallery-photos").querySelectorAll("[data-group]")) {
      section.hidden = button.dataset.filter !== "All" && section.dataset.group !== button.dataset.filter;
    }
    query("#gallery-status").textContent = "Showing " + (button.dataset.filter === "All" ? "all photos" : button.dataset.filter);
  });
}

function property() {
  const list = photos.filter(photo => photo.section === "property");
  if (!list.length) return;
  query("#property-gallery").hidden = false;
  query("#property-content").innerHTML = photoGroups(list);
}

function enquiryAvailable() {
  return (confirmed(config.whatsapp) && /\d/.test(config.whatsapp)) || confirmed(config.email);
}

function form(kind) {
  const today = new Date();
  const day = today.getFullYear() + "-" + String(today.getMonth()+1).padStart(2,"0") + "-" + String(today.getDate()).padStart(2,"0");
  const options = [...roomGroups.keys()].map(group => '<option>' + esc(group) + '</option>').join("");
  return '<form class="form" data-enquiry-form><div class="field-row"><label>Name<input name="name" autocomplete="name" maxlength="100" required></label>' +
    '<label>Phone<input name="phone" type="tel" autocomplete="tel" maxlength="35" required></label></div>' +
    '<div class="field-row"><label>Check-in<input type="date" name="arrival" min="' + day + '" required></label>' +
    '<label>Check-out<input type="date" name="departure" min="' + day + '" required></label></div>' +
    '<div class="field-row"><label>Guests<input type="number" name="guests" min="1" step="1" required></label>' +
    '<label>Room<select name="room"><option value="">Any room</option>' + options + '</select></label></div>' +
    (kind === "contact" ? '<label>Message<textarea name="message" rows="3" maxlength="1000"></textarea></label>' : "") +
    '<button class="btn" type="submit"' + (enquiryAvailable() ? '' : ' disabled') + '>Send enquiry</button><p role="status">' +
    (enquiryAvailable() ? "" : "Online enquiries are currently unavailable. " + placeholder("Add a WhatsApp number or email to enable enquiry delivery.")) +
    '</p></form>';
}

function contact() {
  const checkIn = value("checkIn","Add check-in time");
  const checkOut = value("checkOut","Add check-out time");
  const number = confirmed(config.whatsapp) ? config.whatsapp.replace(/\D/g,"") : "";
  const facts = [
    ["Address", value("address","Add resort address")],
    ["Phone", contactLink("phone","Add phone number")],
    ["WhatsApp", number ? '<a href="https://wa.me/' + number + '">Message on WhatsApp</a>' : placeholder("Add WhatsApp number")],
    ["Email", contactLink("email","Add email address")],
    ["Check-in", checkIn], ["Check-out", checkOut], ["Map", mapLink()],
  ].filter(([, detail]) => detail);
  query("#contact-details").hidden = !facts.length;
  query("#contact-facts").innerHTML = facts.map(([label, detail]) => '<dt>' + label + '</dt><dd>' + detail + '</dd>').join("");
  query("#contact-form").innerHTML = form("contact");
  query("#faq-times").parentElement.hidden = !checkIn && !checkOut;
  query("#faq-times").innerHTML = [checkIn && 'Check-in: ' + checkIn, checkOut && 'Check-out: ' + checkOut].filter(Boolean).join(' · ');
}

function showDialog(dialog, trigger) {
  dialogTrigger = trigger;
  document.body.classList.add("modal-open");
  dialog.showModal();
}

function dialogs() {
  const booking = query("#booking");
  booking.querySelector("[data-form]").innerHTML = form("booking");
  const privacyContact = value("privacyContact", "Add a privacy contact");
  query("#privacy-copy").innerHTML = "The enquiry form opens your WhatsApp or email app with the details you enter. The website does not store the enquiry." +
    (privacyContact ? " Privacy contact: " + privacyContact : "");
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      dialogTrigger?.focus();
    });
    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  });
  document.addEventListener("click", event => {
    const book = event.target.closest("[data-book]");
    const photo = event.target.closest("[data-photo]");
    const thumb = event.target.closest("[data-thumb]");
    const privacy = event.target.closest("[data-privacy]");
    if (book) {
      event.preventDefault();
      if (confirmed(config.bookingLink)) {
        location.assign(config.bookingLink);
        return;
      }
      booking.querySelector('select[name="room"]').value = book.dataset.room || "";
      showDialog(booking, book.hidden ? query(".menu-toggle") : book);
    }
    if (privacy) showDialog(query("#privacy"), privacy);
    if (thumb) {
      const feature = thumb.closest("[data-feature]");
      const main = feature.querySelector("[data-main-photo]");
      const selected = photos[Number(thumb.dataset.thumb)];
      feature.querySelectorAll("[data-thumb]").forEach(item => item.setAttribute("aria-pressed", item === thumb));
      main.dataset.photo = thumb.dataset.thumb;
      main.innerHTML = picture(selected, featureSizes);
      main.setAttribute("aria-label", "View photo. " + selected.alt);
    }
    if (photo) openLightbox(photo);
  });

  document.querySelectorAll("[data-enquiry-form]").forEach(enquiry => {
    const arrival = enquiry.elements.arrival;
    const departure = enquiry.elements.departure;
    function validateDates() {
      departure.setCustomValidity(departure.value && arrival.value && departure.value <= arrival.value
        ? "Choose a check-out date after check-in." : "");
    }
    arrival.addEventListener("change", validateDates);
    departure.addEventListener("change", validateDates);
    enquiry.addEventListener("submit", event => {
      event.preventDefault();
      validateDates();
      if (!enquiry.reportValidity()) return;
      const data = new FormData(enquiry);
      const message = [
        "Hello " + config.name + ", I would like to check availability.",
        "Name: " + data.get("name"), "Phone: " + data.get("phone"),
        "Check-in: " + data.get("arrival"), "Check-out: " + data.get("departure"),
        "Guests: " + data.get("guests"), "Room: " + (data.get("room") || "Any room"),
        data.get("message") ? "Message: " + data.get("message") : "",
      ].filter(Boolean).join("\n");
      const number = confirmed(config.whatsapp) ? config.whatsapp.replace(/\D/g,"") : "";
      if (number) location.assign("https://wa.me/" + number + "?text=" + encodeURIComponent(message));
      else if (confirmed(config.email)) location.assign("mailto:" + config.email + "?subject=Availability%20enquiry&body=" + encodeURIComponent(message));
      else enquiry.querySelector('[role="status"]').textContent = "Online enquiries are currently unavailable.";
    });
  });

  const lightbox = query("#lightbox");
  lightbox.querySelector("[data-prev]").addEventListener("click", () => stepPhoto(-1));
  lightbox.querySelector("[data-next]").addEventListener("click", () => stepPhoto(1));
  lightbox.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
}

function openLightbox(trigger) {
  const pool = trigger.closest("[data-feature], [data-photo-set]");
  const buttons = pool?.querySelectorAll("[data-thumb]").length ? pool.querySelectorAll("[data-thumb]")
    : page === "gallery.html" ? query("#gallery-photos").querySelectorAll("[data-group]:not([hidden]) [data-photo]")
    : pool?.querySelectorAll("[data-photo]") || [trigger];
  const ids = [...buttons].map(button => Number(button.dataset.thumb ?? button.dataset.photo));
  lightboxState = {ids, index: ids.indexOf(Number(trigger.dataset.photo))};
  stepPhoto(0);
  showDialog(query("#lightbox"), trigger);
}

function stepPhoto(delta) {
  const {ids, index} = lightboxState;
  lightboxState.index = (index + ids.length + delta) % ids.length;
  const photo = photos[ids[lightboxState.index]];
  const lightbox = query("#lightbox");
  const maxWidth = Math.ceil(600 * photo.width / photo.height);
  const viewportWidth = (57 * photo.width / photo.height).toFixed(2);
  const sizes = 'min(calc(100vw - 60px), 1045px, ' + viewportWidth + 'vh, ' + maxWidth + 'px)';
  lightbox.querySelector("[data-light-image]").innerHTML = picture(photo, sizes, { eager: true });
  lightbox.querySelector("figcaption").textContent = photo.alt;
  lightbox.querySelector("[data-count]").textContent = (lightboxState.index + 1) + " / " + ids.length;
  lightbox.querySelector("[data-prev]").disabled = ids.length < 2;
  lightbox.querySelector("[data-next]").disabled = ids.length < 2;
}

function metadata() {
  const data = {"@context":"https://schema.org","@type":"Hotel",name:config.name};
  for (const [key, schema] of [["address","address"],["phone","telephone"],["email","email"],["checkIn","checkinTime"],["checkOut","checkoutTime"],["url","url"]]) {
    if (confirmed(config[key])) data[schema] = config[key];
  }
  const hero = heroPhoto();
  if (hero && confirmed(config.url)) {
    data.image = new URL(hero.file, config.url).href;
    const meta = document.createElement("meta");
    meta.setAttribute("property","og:image");
    meta.content = data.image;
    document.head.append(meta);
  }
  query("#hotel-schema").textContent = JSON.stringify(data);
}

async function init() {
  [config, photos] = await Promise.all([loadJSON("site.config.json"), loadJSON("assets/images.json")]);
  roomGroups = groups(photos.filter(photo => photo.section === "rooms"));
  shell();
  ({ "index.html":home, "rooms.html":rooms, "property.html":property, "gallery.html":gallery, "contact.html":contact })[page]();
  dialogs();
  metadata();
  document.documentElement.dataset.ready = "true";
}

init().catch(error => {
  console.error(error);
  query("#load-error").hidden = false;
});
