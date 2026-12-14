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
if (page === "404.html") {
  query(".skip").addEventListener("click", event => {
    event.preventDefault();
    query("#main").focus();
  });
}
const imageSizes = "(max-width: 420px) calc(50vw - 21px), (max-width: 560px) calc(50vw - 26px), (max-width: 850px) calc(50vw - 30px), (max-width: 1280px) calc(33.33vw - 26px), 401px";
const editorialSizes = "(max-width: 700px) calc(100vw - 32px), (max-width: 1280px) calc(61vw - 25px), 756px";
const featureSizes = "(max-width: 700px) calc(100vw - 32px), (max-width: 1280px) calc(57.75vw - 24px), 715px";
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
  return '<a class="brand" href="index.html"><img class="brand-mark" src="assets/img/logo-mark.png"' +
    ' srcset="assets/img/logo-mark.png 300w, assets/img/logo-mark-2x.png 600w" sizes="44px" width="44" height="44" alt="">' +
    '<span class="brand-name"><strong>' + esc(words.shift()) + '</strong> <small>' + esc(words.join(" ")) + '</small></span></a>';
}

function availability(label = "Check Availability", room = "") {
  return '<a class="btn" data-book data-room="' + esc(room) + '" href="contact.html#enquiry">' + esc(label) + '</a>';
}

function picture(photo, sizes = imageSizes, { eager = false, frame = false } = {}) {
  const variants = photo.variants;
  const srcset = format => variants.map(v => esc(v[format]) + " " + v.width + "w").join(", ");
  const standard = variants.find(v => v.width >= 1200) || variants.at(-1);
  const ratio = Number(photo.width) + " / " + Number(photo.height);
  const focus = /^\d{1,3}% \d{1,3}%$/.test(photo.focus || "") ? ";--focus:" + photo.focus : "";
  const prefix = page === "index.html" && !eager ? "data-" : "";
  return '<picture style="--photo-ratio:' + ratio + focus + '"' + (frame ? ' class="photo-frame"' : '') +
    '><source type="image/webp" ' + prefix + 'srcset="' + srcset("webp") + '" sizes="' + sizes
    + '"><img ' + prefix + 'src="' + esc(standard.jpeg) + '" ' + prefix + 'srcset="' + srcset("jpeg") + '" sizes="' + sizes
    + '" width="' + photo.width + '" height="' + photo.height + '" alt="' + esc(photo.alt) + '" '
    + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></picture>';
}

function imageButton(photo) {
  return '<button type="button" data-photo="' + photos.indexOf(photo) + '" aria-label="View photo. ' + esc(photo.alt) + '" data-reveal="curtain">' +
    picture(photo, imageSizes, { frame: true }) + '<span class="photo-caption" aria-hidden="true">' + esc(photo.alt) + '</span></button>';
}

function placeholder(label) {
  return config.showTodos === true ? '<span class="todo">' + esc(label) + '</span>' : "";
}

function exteriorPhotos() {
  return photos.filter(photo => photo.section === "property" && photo.group.toLowerCase() === "exterior");
}

function heroPhoto() {
  const exteriors = exteriorPhotos();
  return exteriors.find(photo => photo.hero_candidate && photo.width >= photo.height)
    || exteriors.find(photo => photo.hero_candidate)
    || exteriors.find(photo => photo.width >= photo.height)
    || exteriors[0]
    || photos.find(photo => photo.section === "rooms" && photo.hero_candidate)
    || roomGroups.get("Double Room")?.[0]
    || photos.find(photo => photo.section === "rooms");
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
  if (key === "whatsapp") {
    const number = entry.replace(/\D/g, "");
    return number ? '<a href="https://wa.me/' + number + '">Message on WhatsApp</a>' : placeholder(fallback);
  }
  const target = key === "email" ? "mailto:" + entry : "tel:" + entry.replace(/[^+\d]/g, "");
  return '<a href="' + esc(target) + '">' + esc(entry) + '</a>';
}

function directContact() {
  const phone = contactLink("phone", "").replace("<a ", '<a class="btn" ').replace(">" + esc(config.phone) + "<", ">Call " + esc(config.phone) + "<");
  const whatsapp = contactLink("whatsapp", "").replace("<a ", '<a class="btn" ').replace("Message on WhatsApp", "WhatsApp");
  return phone + whatsapp;
}

function socials() {
  return (Array.isArray(config.socialLinks) ? config.socialLinks : [])
    .filter(({url, label}) => confirmed(label) && /^https:\/\//.test(url));
}

function socialButtons() {
  const icons = {
    Instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    YouTube: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
    Facebook: '<path d="M14.5 21v-8h3l.5-3h-3.5V8.2c0-1 .3-1.7 1.7-1.7H18V3.8c-.7-.1-1.6-.3-2.7-.3-2.8 0-4.7 1.7-4.7 4.8V10H8v3h2.6v8"/>',
  };
  const links = socials().map(({label,url}) => {
    const icon = icons[label];
    return '<a class="social-button" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" aria-label="' +
      esc(label) + '">' + (icon ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' +
      icon + '</svg>' : esc(label)) + '</a>';
  }).join("");
  return links ? '<div class="social-buttons" aria-label="Social links">' + links + '</div>' : "";
}

function shell() {
  const links = nav.map(([label, file]) => '<a href="' + file + '"' +
    (file === page ? ' aria-current="page"' : "") + '>' + label + '</a>')
    .join("");
  const header = query("#site-header");
  header.innerHTML = '<div class="wrap header-inner">' + brand() +
    '<button class="btn menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">Menu</button>' +
    '<nav class="nav" id="primary-nav" aria-label="Main navigation">' + links +
    '<a href="contact.html#enquiry" data-book hidden data-menu-book>Check Availability</a></nav>' +
    (confirmed(config.phone) ? '<div class="header-call">Call ' + contactLink("phone", "") + '</div>' : '') +
    availability() + '</div>';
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

  const footer = query("#site-footer");
  function footerLinks(heading, items) {
    return '<div class="footer-links"><h3>' + heading + '</h3><ul>' +
      items.map(([label, href]) => '<li><a href="' + href + '">' + esc(label) + '</a></li>').join("") + '</ul></div>';
  }
  const stay = [...roomGroups.keys()].map(label => [label, "rooms.html#" + slug(label)]);
  stay.push(["Reels", "index.html#reels-section"], ["Nearby", "index.html#nearby-section"]);
  const details = [contactLink("phone", ""), contactLink("whatsapp", ""), value("address", "Add address"),
    mapLink(), contactLink("email", "Add email")].filter(Boolean);
  footer.insertAdjacentHTML("beforeend",
    '<div class="wrap"><div class="footer-plan"><h2>Plan your stay</h2><div class="contact-actions">' +
    availability() + directContact().replaceAll('class="btn"', 'class="btn ghost"') + '</div></div>' +
    '<div class="footer-grid"><div class="footer-identity"><span class="footer-mark" role="img" aria-label="' + esc(config.name) + '"></span>' +
    '<p class="kannada" lang="kn">' + esc(config.kannadaName) + '</p><h2>' + esc(config.name) + '</h2>' +
    '<p class="footer-motto">' + esc(config.heroHeadline) + '</p></div>' +
    footerLinks("Explore", nav.map(([label, href]) => [label === "Contact Us" ? "Contact" : label, href])) +
    footerLinks("Stay", stay) + '<div class="footer-contact"><h3>Contact</h3><ul>' +
    details.map(detail => '<li>' + detail + '</li>').join("") + '</ul>' + socialButtons() + '</div></div>' +
    '<div class="footer-tail"><p>&copy; ' + new Date().getFullYear() + ' ' + esc(config.name) +
    '</p><button class="icon" type="button" data-privacy>Privacy</button><a href="#site-header" data-back-top>Back to top</a></div></div>');
  footer.querySelector("[data-back-top]").addEventListener("click", event => {
    event.preventDefault();
    window.scrollTo({top:0, behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    header.querySelector("a").focus({preventScroll:true});
  });

  const floating = query("#floating");
  floating.innerHTML = availability(confirmed(config.bestPriceOffer) ? config.bestPriceOffer : "Book now") +
    '<button type="button" class="icon" aria-label="Hide booking tab" data-dismiss>×</button>';
  floating.querySelector("[data-dismiss]").addEventListener("click", () => {
    floating.hidden = true;
    header.querySelector("a").focus();
  });
  const mobileCall = confirmed(config.phone) && /\d/.test(config.phone)
    ? '<a href="tel:' + esc(config.phone.replace(/[^+\d]/g, "")) + '">Call</a>' : "";
  const mobileWhatsApp = contactLink("whatsapp", "").replace("Message on WhatsApp", "WhatsApp");
  const mobile = document.createElement("nav");
  mobile.className = "mobile-booking";
  mobile.setAttribute("aria-label", "Booking and contact");
  mobile.innerHTML = mobileCall + (confirmed(config.whatsapp) && /\d/.test(config.whatsapp) ? mobileWhatsApp : "") + availability();
  floating.after(mobile);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => floating.classList.toggle("footer-in-view", entry.isIntersecting)).observe(footer);
  }
}

function groupDescription(label, list) {
  const lines = {
    "Dormitory": "Curtained wooden bunks with ladders and an open floor between the beds.",
    "Double Room": "A double bed with white linen and windows.",
  };
  return lines[label] || list[0].alt;
}

function feature(label, list) {
  const price = config.roomPrices?.[label];
  return '<div class="feature" data-feature><button type="button" class="image-trigger" data-main-photo data-photo="' +
    photos.indexOf(list[0]) + '" aria-label="View photo. ' + esc(list[0].alt) + '">' + picture(list[0], featureSizes) +
    '</button><div><h2>' + esc(label) +
    '</h2><p>' + esc(groupDescription(label, list)) + '</p>' +
    '<div class="thumbs" aria-label="' + esc(label) + ' photos">' + list.map((photo, index) =>
      '<button type="button" data-thumb="' + photos.indexOf(photo) + '" aria-label="' + esc(photo.alt) +
      '" aria-pressed="' + (index === 0) + '">' + picture(photo, "68px", { frame: true }) + '</button>').join("") +
    '</div>' + (confirmed(price) ? '<p>' + esc(price) + '</p>' : '') + availability("Check Availability", label) + '</div></div>';
}

function rooms() {
  if (!roomGroups.size) return;
  const entries = [...roomGroups.entries()];
  query("#room-sections").hidden = false;
  query("#room-tabs").innerHTML = entries.map(([label], index) => '<button type="button" role="tab" id="tab-' +
    index + '" aria-selected="' + (index === 0) + '" aria-controls="' + slug(label) + '" tabindex="' +
    (index === 0 ? 0 : -1) + '">' + esc(label) + '</button>').join("");
  query("#room-panels").innerHTML = entries.map(([label, list], index) => '<div role="tabpanel" tabindex="0" id="' +
    slug(label) + '" aria-labelledby="tab-' + index + '"' + (index ? " hidden" : "") + '>' + feature(label, list) + '</div>').join("");

  const tabs = [...query("#room-tabs").querySelectorAll("button")];
  let roomTransition;
  function activate(index, focus, animate = true) {
    const update = () => {
      tabs.forEach((tab, position) => {
        const selected = position === index;
        tab.tabIndex = selected ? 0 : -1;
        tab.setAttribute("aria-selected", selected);
        document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
      });
      if (focus) tabs[index].focus();
    };
    if (!animate || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      update();
      return;
    }
    roomTransition?.skipTransition();
    const transition = document.startViewTransition(update);
    roomTransition = transition;
    transition.finished.finally(() => { if (roomTransition === transition) roomTransition = undefined; });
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
  function openLinkedRoom() {
    const index = entries.findIndex(([label]) => "#" + slug(label) === location.hash);
    if (index < 0) return;
    activate(index, false, false);
    query("#room-sections").scrollIntoView();
  }
  openLinkedRoom();
  window.addEventListener("hashchange", openLinkedRoom);
}

function home() {
  const hero = heroPhoto();
  if (hero) {
    const frame = query("#hero-photo");
    if (frame.dataset.heroFile !== hero.file) frame.innerHTML = picture(hero, "100vw", { eager: true });
    frame.hidden = false;
    query("#hero-layout").classList.add("has-photo");
  }
  const {handle, url} = config.instagram;
  query("#reels-follow").innerHTML = '<a class="btn" href="' + esc(url) +
    '" target="_blank" rel="noopener noreferrer">Follow @' + esc(handle) + '</a>' + socialButtons();
  const exteriors = exteriorPhotos();
  const storyPhoto = exteriors.find(photo => photo.file.includes("exterior-front")) || exteriors[0];
  const story = confirmed(config.story) ? config.story :
    config.name + " is a beachfront stay in " + config.location.addressLocality + " with " +
    config.facts.view + ". The house is " + config.facts.nearby + ".";
  query("#story-section").hidden = false;
  query("#story-confirmation").textContent = story;
  if (storyPhoto) {
    query("#story-photo").innerHTML = picture(storyPhoto, "(max-width: 700px) 90vw, (max-width: 1280px) 49vw, 600px");
    query("#story-photo").hidden = false;
  }

  if (roomGroups.size) {
    query("#rooms-preview").hidden = false;
    query("#room-tiles").innerHTML = [...roomGroups].map(([label, list]) => {
      const photo = list.find(item => item !== hero) || list[0];
      return '<article class="room-card"><figure class="editorial-photo" data-reveal="curtain">' + picture(photo, editorialSizes, { frame: true }) +
        '</figure><div class="editorial-copy" data-reveal><h3>' + esc(label) + '</h3><p>' + esc(groupDescription(label, list)) +
        '</p><a href="rooms.html#' + slug(label) + '">View ' + esc(label.toLowerCase()) + '</a></div></article>';
    }).join("");
  }

  if (exteriors.length) {
    const order = ["aerial-beach", "front", "aerial-night", "aerial-property", "temple", "sign"];
    const ordered = order.map(part => exteriors.find(photo => photo.file.includes(part))).filter(Boolean);
    ordered.push(...exteriors.filter(photo => !ordered.includes(photo)));
    query("#property-preview").hidden = false;
    query("#property-preview-photo").innerHTML = ordered.map(photo =>
      '<figure data-reveal="curtain">' + picture(photo, "(max-width: 700px) 45vw, 50vw", {frame:true}) +
      '<figcaption>' + esc(photo.alt) + '</figcaption></figure>').join("");
  }
  const directions = [value("address","Add address"), value("directions", "Add directions"), mapLink()].filter(Boolean);
  const quick = directContact();
  query("#find-us-section").hidden = !directions.length && !quick;
  query("#find-us").innerHTML = '<div>' + directions.map(detail => '<p>' + detail + '</p>').join("") +
    '<div class="contact-actions">' + quick + '</div></div><div class="find-us-direct">' +
    contactLink("phone", "") + socialButtons() + '</div>';

  if (config.nearby.length) {
    const maps = "https://www.google.com/maps/search/?api=1&query=";
    query("#nearby-section").hidden = false;
    query("#nearby-heading").textContent = "Nearby in " + config.location.addressLocality;
    query("#nearby-cards").innerHTML = config.nearby.map(place => {
      const photo = place.photo && photos.find(item => item.file.startsWith("assets/img/" + place.photo + "-"));
      const visual = photo ? picture(photo, "(max-width: 1099px) 45vw, 300px", { frame: true }) : "";
      return '<article class="nearby-card' + (visual ? ' has-visual' : '') + '">' + (visual ? '<div data-reveal="curtain">' + visual + '</div>' : '') + '<div class="nearby-copy"><h3>' +
        esc(place.name) + '</h3>' + (confirmed(place.distance) ? '<p>' + esc(place.distance) + '</p>' : '') +
        '<a href="' + maps + encodeURIComponent(place.mapQuery) + '">Google Maps<span class="sr-only"> for ' +
        esc(place.name) + '</span></a></div></article>';
    }).join("");
  }
}

function photoGroups(list) {
  return [...groups(list)].map(([group, members]) => '<section class="gallery-group" data-group="' + esc(group) +
    '"><h2>' + esc(group === "exterior" ? "Exterior" : group) + '</h2><div class="photo-grid masonry" data-photo-set data-reveal-stagger>' +
    members.map(imageButton).join("") + '</div></section>').join("");
}

function gallery() {
  const galleryPhotos = photos.filter(photo => photo.section !== "nearby");
  if (!galleryPhotos.length) return;
  query("#gallery-section").hidden = false;
  query("#gallery-photos").innerHTML = photoGroups(galleryPhotos);
  const names = ["All", ...groups(galleryPhotos).keys()];
  const filters = query("#gallery-filters");
  filters.innerHTML = names.map((label, index) => '<button type="button" aria-pressed="' + (index === 0) +
    '" data-filter="' + esc(label) + '">' + esc(label === "exterior" ? "Exterior" : label) + '</button>').join("");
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
  const exterior = exteriorPhotos();
  const list = [...exterior, ...photos.filter(photo => photo.section === "property" && !exterior.includes(photo))];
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
    '<label>Phone<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="35" required></label></div>' +
    '<div class="field-row"><label>Check-in<input type="date" name="arrival" min="' + day + '" required></label>' +
    '<label>Check-out<input type="date" name="departure" min="' + day + '" required></label></div>' +
    '<div class="field-row"><label>Guests<input type="number" name="guests" min="1" step="1" required></label>' +
    '<label>Room<select name="room"' + (kind === "contact" ? '' : ' enterkeyhint="send"') + '><option value="">Any room</option>' + options + '</select></label></div>' +
    (kind === "contact" ? '<label>Message<textarea name="message" rows="3" maxlength="1000" enterkeyhint="send"></textarea></label>' : "") +
    '<button class="btn" type="submit"' + (enquiryAvailable() ? '' : ' disabled') + '>Send enquiry</button><p role="status">' +
    (enquiryAvailable() ? "" : "Online enquiries are currently unavailable. " + placeholder("Add a WhatsApp number or email to enable enquiry delivery.")) +
    '</p></form>';
}

function contact() {
  const checkIn = value("checkIn","Add check-in time");
  const checkOut = value("checkOut","Add check-out time");
  const facts = [
    ["Address", value("address","Add address")],
    ["Phone", contactLink("phone","Add phone number")],
    ["WhatsApp", contactLink("whatsapp", "Add WhatsApp number")],
    ["Email", contactLink("email","Add email address")],
    ["Check-in", checkIn], ["Check-out", checkOut], ["Map", mapLink()],
  ].filter(([, detail]) => detail);
  query("#contact-details").hidden = !facts.length;
  query("#contact-facts").innerHTML = facts.map(([label, detail]) => '<dt>' + label + '</dt><dd>' + detail + '</dd>').join("");
  query("#contact-facts").insertAdjacentHTML("afterend", socialButtons());
  query("#contact-form").innerHTML = form("contact");
  const locality = config.location.addressLocality;
  const phone = contactLink("phone", "");
  const whatsapp = contactLink("whatsapp", "").replace(">Message on WhatsApp<", ">WhatsApp<");
  const enquiryOptions = [phone && "Call " + phone,
    whatsapp && (phone ? "message" : "Message") + " us on " + whatsapp].filter(Boolean);
  const enquiryAnswer = enquiryOptions.length
    ? enquiryOptions.join(" or ") + " with your dates and guest count."
    : "Send your dates and guest count using the stay enquiry form.";
  const faq = [
    ["Where is " + config.name + "?", "It is a beachfront stay in " + locality + ", " + config.location.addressRegion + ", near the temple, Shiva statue and Rajagopuram."],
    ["How do I enquire about a stay?", enquiryAnswer],
    ["What sea does the property overlook?", "The property has views of the Arabian Sea."],
    ["Which rooms are shown in the photos?", "The <a href=\"rooms.html\">Rooms page</a> shows the " + esc([...roomGroups.keys()].join(" and ")) + "."],
  ];
  query("#faq-items").innerHTML = faq.map(([question, answer]) =>
    "<details><summary>" + esc(question) + "</summary><p>" + answer + "</p></details>").join("");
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
  if (confirmed(config.phone)) {
    booking.querySelector("[data-form]").insertAdjacentHTML("beforebegin",
      '<p class="booking-direct">Call ' + contactLink("phone", "") + ' · ' + contactLink("whatsapp", "") + '</p>');
  }
  booking.querySelector("[data-form]").innerHTML = form("booking");
  const privacyContact = value("privacyContact", "Add a privacy contact");
  query("#privacy-copy").innerHTML = (confirmed(config.email)
    ? "The enquiry form opens your WhatsApp or email app with the details you enter."
    : "The enquiry form opens WhatsApp with the details you enter.") + " The website does not store the enquiry. Instagram reels load as you approach them or choose to play them. YouTube loads when you play the film. These services may set their own cookies." +
    (privacyContact ? " Privacy contact: " + privacyContact : "");
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      dialogTrigger?.focus();
    });
    function close() {
      if (dialog.id !== "lightbox" || !document.documentElement.classList.contains("motion")) {
        dialog.close();
      } else if (!dialog.classList.contains("closing")) {
        dialog.classList.add("closing");
        setTimeout(() => {
          dialog.classList.remove("closing");
          dialog.close();
        }, 250);
      }
    }
    dialog.querySelector("[data-close]").addEventListener("click", close);
    if (dialog.id === "lightbox") dialog.addEventListener("cancel", event => {
      event.preventDefault();
      close();
    });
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
  const swipeArea = lightbox.querySelector("[data-light-image]");
  let swipeStart;
  swipeArea.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    swipeStart = {x: event.clientX, y: event.clientY};
    swipeArea.setPointerCapture(event.pointerId);
  });
  swipeArea.addEventListener("pointercancel", () => { swipeStart = undefined; });
  swipeArea.addEventListener("pointerup", event => {
    if (!swipeStart) return;
    const x = event.clientX - swipeStart.x;
    const y = event.clientY - swipeStart.y;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.25) stepPhoto(x < 0 ? 1 : -1);
    swipeStart = undefined;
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

async function init() {
  [config, photos] = await Promise.all([loadJSON("site.config.json"), loadJSON("assets/images.json")]);
  roomGroups = groups(photos.filter(photo => photo.section === "rooms"));
  shell();
  ({ "index.html":home, "rooms.html":rooms, "property.html":property, "gallery.html":gallery, "contact.html":contact })[page]?.();
  dialogs();
  document.documentElement.dataset.ready = "true";
  document.dispatchEvent(new Event("amani-ready"));
}

init().catch(error => {
  console.error(error);
  query("#load-error").hidden = false;
  document.documentElement.dataset.ready = "error";
});
