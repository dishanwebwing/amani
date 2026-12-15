const page = document.body.dataset.page;
const homePage = page === "index.html";
const query = selector => document.querySelector(selector);
const confirmed = value => typeof value === "string" && value.trim() && value !== "TODO";
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const imageSizes = "(max-width: 550px) 90vw, (max-width: 900px) 43vw, (max-width: 1380px) 29vw, 400px";
const roomSizes = "(max-width: 650px) 90vw, (max-width: 1380px) 44vw, 600px";
let config;
let photos;
let roomData;
let lightboxState;
let dialogTrigger;

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(path + " could not load");
  return response.json();
}

function external(href, label, attrs = "") {
  return '<a href="' + esc(href) + '" target="_blank" rel="noopener" ' + attrs + '>' + esc(label) + '</a>';
}

function booking(label = "Check availability") {
  return confirmed(config.bookingLink) ? external(config.bookingLink, label, 'class="btn btn-book"') : "";
}

function call(label = config.phone) {
  return confirmed(config.phone) ? '<a href="tel:' + config.phone.replace(/[^+\d]/g, "") + '">' + esc(label) + '</a>' : "";
}

function whatsapp(label = "Ask on WhatsApp", attrs = "") {
  return confirmed(config.whatsapp) ? external("https://wa.me/" + config.whatsapp.replace(/\D/g, ""), label, attrs) : "";
}

function socials() {
  return config.socialLinks.filter(item => confirmed(item.url)).map(item => external(item.url, item.label)).join("");
}

function byStem(stem) {
  return photos.find(photo => photo.file.replace(/^.*\//, "").replace(/-\d+\.[^.]+$/, "") === stem);
}

/* preserved image and hero selection */
function picture(photo, sizes = imageSizes, { eager = false, frame = false } = {}) {
  const variants = photo.variants;
  const srcset = format => variants.map(v => esc(v[format]) + " " + v.width + "w").join(", ");
  const standard = variants.find(v => v.width >= 1200) || variants.at(-1);
  const ratio = Number(photo.width) + " / " + Number(photo.height);
  const focus = /^\d{1,3}% \d{1,3}%$/.test(photo.focus || "") ? ";--focus:" + photo.focus : "";
  return '<picture style="--photo-ratio:' + ratio + focus + '"' + (frame ? ' class="photo-frame"' : '') +
    '><source type="image/webp" srcset="' + srcset("webp") + '" sizes="' + sizes
    + '"><img src="' + esc(standard.jpeg) + '" srcset="' + srcset("jpeg") + '" sizes="' + sizes
    + '" width="' + photo.width + '" height="' + photo.height + '" alt="' + esc(photo.alt) + '" '
    + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></picture>';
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
    || photos.find(photo => photo.group === "Double Room")
    || photos.find(photo => photo.section === "rooms");
}



function imageButton(photo, sizes = imageSizes, {eager = false} = {}) {
  return '<button class="photo-button" type="button" data-photo="' + photos.indexOf(photo) + '" aria-label="View photo. ' +
    esc(photo.alt) + '">' + picture(photo, sizes, {frame: true, eager}) + '</button>';
}

function shell() {
  const links = [
    ["Stay", "index.html", "story-section"],
    ["Rooms", "rooms.html", "rooms-preview"],
    ["Property", "property.html", "property-preview"],
    ["Reviews", "index.html", "reviews-section"],
    ["Contact", "contact.html", "find-us-section"],
  ];
  const nav = links.map(([label, destination, section]) => {
    const isPage = !homePage && page === destination && label !== "Reviews";
    const href = homePage ? "#" + section : destination + (label === "Reviews" ? "#" + section : "");
    return '<a data-section="' + section + '" href="' + href + '"' + (isPage ? ' aria-current="page"' : '') + '>' + label + '</a>';
  }).join("");
  const [first, ...rest] = config.name.split(" ");
  const brand = '<a class="brand" href="index.html"><img src="assets/img/logo-mark.png" srcset="assets/img/logo-mark.png 1x, assets/img/logo-mark-2x.png 2x" width="36" height="36" alt="">' +
    '<span><strong>' + esc(first) + '</strong><small>' + esc(rest.join(" ")) + '</small></span></a>';
  const header = query("#site-header");
  header.innerHTML = '<div class="header-inner">' + brand + '<nav class="primary-nav" id="main-menu" aria-label="Main navigation">' +
    nav + '<a class="menu-gallery" href="gallery.html">Gallery</a></nav><div class="header-call">' + call("Call " + config.phone) +
    '</div><div class="header-book">' + booking() + '</div><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-menu">Menu</button></div>';
  const toggle = query(".menu-toggle");
  const closeMenu = () => toggle.setAttribute("aria-expanded", "false");
  toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") === "false"));
  query("#main-menu").addEventListener("click", event => { if (event.target.closest("a")) closeMenu(); });
  addEventListener("keydown", event => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") { closeMenu(); toggle.focus(); }
  });
  matchMedia("(min-width: 851px)").addEventListener("change", closeMenu);

  const mobile = query("#mobile-actions");
  mobile.innerHTML = call("Call") + whatsapp("WhatsApp") + booking();
  mobile.hidden = !mobile.firstElementChild;
  const footer = query("#site-footer");
  footer.innerHTML = '<div class="wrap footer-inner"><div><a class="footer-logo" href="index.html"><img src="assets/img/logo-full.png" width="499" height="403" alt="' +
    esc(config.name) + '"></a><p class="kannada" lang="kn">' + esc(config.kannadaName) + '</p>' +
    call() + (confirmed(config.email) ? '<br><a href="mailto:' + esc(config.email) + '">' + esc(config.email) + '</a>' : '') +
    '</div><nav aria-label="Footer navigation"><a href="index.html">Stay</a><a href="rooms.html">Rooms</a><a href="property.html">Property</a><a href="gallery.html">Gallery</a><a href="index.html#reviews-section">Reviews</a><a href="contact.html">Contact</a></nav>' +
    '<div class="footer-social">' + socials() + '<button class="link-button" type="button" data-privacy>Privacy</button></div></div>';
}

function renderRooms() {
  const homeSizes = "(max-width: 650px) min(76vw, 320px), (max-width: 1023px) 44vw, (max-width: 1380px) 22vw, 295px";
  const roomTitle = homePage ? "h3" : "h2";
  const firstRowSize = matchMedia("(max-width: 650px)").matches ? 1 : 2;
  query("#room-tiles").innerHTML = roomData.rooms.map((room, roomIndex) => {
    const images = room.images.map(byStem).filter(Boolean);
    const caption = !room.photoConfirmed && images.length
      ? '<p class="room-caption">' + esc(roomData.captionWhenUnconfirmed) + '</p>' : "";
    const limits = !homePage && room.maxChildren
      ? '<span>Up to ' + room.maxAdults + ' adults and ' + room.maxChildren + ' ' +
        (room.maxChildren === 1 ? "child" : "children") + '</span>' : "";
    let visual = "";
    if (homePage) {
      if (images.length) visual = imageButton(images[0], homeSizes);
    } else if (images.length) {
      const hasSlides = images.length > 1;
      const railId = "room-photos-" + room.slug;
      visual = '<div class="room-rail" id="' + esc(railId) + '" data-photo-set' +
        (hasSlides ? ' tabindex="0" role="region" aria-label="' + esc(room.name) + ' photos"' : '') + '>' +
        images.map((photo, index) => imageButton(photo, roomSizes, {eager: roomIndex < firstRowSize && index === 0})).join("") +
        '</div>';
      if (hasSlides) {
        const controls = ' aria-controls="' + esc(railId) + '"';
        const dots = images.map((_, index) => '<button type="button" data-slide="' + index + '"' + controls +
          ' aria-label="Show photo ' + (index + 1) + ' of ' + images.length + '" aria-pressed="' +
          (index === 0) + '"></button>').join("");
        visual += '<div class="room-controls" role="group" aria-label="' + esc(room.name) + ' photo controls">' +
          '<button class="btn" type="button" data-room-step="-1"' + controls + ' aria-disabled="true">Previous</button>' +
          '<div class="room-dots">' + dots + '</div>' +
          '<button class="btn" type="button" data-room-step="1"' + controls + ' aria-disabled="false">Next</button></div>';
      }
    }
    return '<article class="room-card" id="' + esc(room.slug) + '">' + visual + caption +
      '<' + roomTitle + '>' + esc(room.name) + '</' + roomTitle + '><p class="room-capacity">Sleeps up to ' +
      room.sleeps + limits + '</p><div class="room-booking">' + booking() + '</div></article>';
  }).join("");

  for (const controls of document.querySelectorAll(".room-controls")) {
    const rail = controls.previousElementSibling;
    const dots = [...controls.querySelectorAll("[data-slide]")];
    const previous = controls.querySelector('[data-room-step="-1"]');
    const next = controls.querySelector('[data-room-step="1"]');
    const current = () => Math.round(rail.scrollLeft / rail.clientWidth);
    const show = index => rail.scrollTo({left: Math.max(0, Math.min(index, dots.length - 1)) * rail.clientWidth});
    const sync = () => {
      const index = current();
      dots.forEach((dot, i) => dot.setAttribute("aria-pressed", i === index));
      previous.setAttribute("aria-disabled", index === 0);
      next.setAttribute("aria-disabled", index === dots.length - 1);
    };

    rail.addEventListener("scroll", sync, {passive: true});
    rail.addEventListener("keydown", event => {
      if (event.target !== rail || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      show(current() + (event.key === "ArrowLeft" ? -1 : 1));
    });
    controls.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button || button.getAttribute("aria-disabled") === "true") return;
      show(button.hasAttribute("data-slide") ? Number(button.dataset.slide) : current() + Number(button.dataset.roomStep));
    });
    new ResizeObserver(sync).observe(rail);
  }
}

function contactDetails() {
  const phone = call();
  const address = confirmed(config.address) ? '<address>' + esc(config.address) + '</address>' : "";
  const email = confirmed(config.email) ? '<a href="mailto:' + esc(config.email) + '">' + esc(config.email) + '</a>' : "";
  const map = confirmed(config.mapLink) ? external(config.mapLink, "Open in Google Maps") : "";
  const callButton = call("Call now").replace("<a ", '<a class="btn" ');
  return '<div class="contact-info"><div class="contact-phone">' + phone + '</div>' + address + email + '</div>' +
    '<div class="contact-links"><div class="contact-actions">' + whatsapp("Ask on WhatsApp", 'class="btn"') + callButton +
    booking() + '</div><div class="contact-socials">' + map + socials() + '</div></div>';
}

function home() {
  const hero = heroPhoto();
  if (hero) {
    const frame = query("#hero-photo");
    if (frame.dataset.heroFile !== hero.file) frame.innerHTML = picture(hero, "100vw", {eager: true});
    frame.hidden = false;
  }
  const story = confirmed(config.story) ? config.story : config.name + " is a beachfront stay in " +
    config.location.addressLocality + " with " + config.facts.view + ". The house is near the Murudeshwar Shiva statue and Rajagopuram.";
  query("#story-confirmation").textContent = story;
  const storyPhoto = byStem("exterior-front-sunny-01") || exteriorPhotos()[0];
  if (storyPhoto) query("#story-photo").innerHTML = picture(storyPhoto, roomSizes, {frame: true});
  else query("#story-photo").hidden = true;
  renderRooms();
  const featured = ["exterior-aerial-beach-01", "exterior-aerial-property-01", "exterior-sign-01"].map(byStem).filter(Boolean);
  query("#property-preview-photo").insertAdjacentHTML("afterbegin", featured.map(photo => '<figure>' +
    imageButton(photo, roomSizes) + '<figcaption>' + esc(photo.alt) + '</figcaption></figure>').join(""));
  query("#reels-follow").innerHTML = external(config.instagram.url, "Follow on Instagram");
  query("#find-us").innerHTML = contactDetails();

  const maps = "https://www.google.com/maps/search/?api=1&query=";
  query("#nearby-cards").innerHTML = config.nearby.map(place => '<li><h3>' + esc(place.name) + '</h3>' +
    (confirmed(place.distance) ? '<p>' + esc(place.distance) + '</p>' : '') +
    external(maps + encodeURIComponent(place.mapQuery), "Open in Google Maps", 'aria-label="Open ' + esc(place.name) + ' in Google Maps"') + '</li>').join("");
  query("#nearby-photos").innerHTML = ["nearby-hill-view-01", "nearby-temple-statue-02", "nearby-headland-aerial-01"]
    .map(byStem).filter(Boolean).map(photo => imageButton(photo, "(max-width: 850px) 45vw, 300px")).join("");

  for (const button of document.querySelectorAll("[data-review-more]")) {
    const copy = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", !expanded);
      copy.classList.toggle("expanded", !expanded);
      button.textContent = expanded ? "Read more" : "Read less";
    });
    const update = () => { button.hidden = !copy.classList.contains("expanded") && copy.scrollHeight <= copy.clientHeight + 1; };
    new ResizeObserver(update).observe(copy);
    document.fonts.ready.then(update);
    update();
  }
}

function category(photo) {
  const group = photo.group.toLowerCase();
  if (photo.section === "property") return "Property";
  if (photo.section === "nearby" || group === "murudeshwar") return "Murudeshwar";
  if (group === "bathroom") return "Bathrooms";
  if (group === "reception") return "Reception";
  if (photo.section === "rooms" || group === "rooms") return "Rooms";
  return "";
}

function gallery() {
  const labels = ["All", "Rooms", "Property", "Murudeshwar", "Bathrooms", "Reception"];
  const filters = query("#gallery-filters");
  filters.innerHTML = labels.map((name, i) => '<button class="btn" type="button" aria-pressed="' + (i === 0) + '">' + name + '</button>').join("");
  const grid = query("#gallery-photos");
  grid.innerHTML = photos.map(photo => '<figure data-group="' + category(photo) + '">' + imageButton(photo) + '</figure>').join("");
  filters.addEventListener("click", event => {
    const selected = event.target.closest("button");
    if (!selected) return;
    [...filters.children].forEach(chip => chip.setAttribute("aria-pressed", chip === selected));
    let count = 0;
    [...grid.children].forEach(item => {
      item.hidden = selected.textContent !== "All" && item.dataset.group !== selected.textContent;
      if (!item.hidden) count++;
    });
    query("#gallery-status").textContent = count + (count === 1 ? " photo" : " photos");
  });
}

function showDialog(dialog, trigger) {
  dialogTrigger = trigger;
  document.body.classList.add("modal-open");
  dialog.showModal();
}

function dialogs() {
  const lightbox = query("#lightbox");
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      dialogTrigger?.focus({preventScroll: true});
    });
  }
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-photo]");
    const privacy = event.target.closest("[data-privacy]");
    if (privacy) showDialog(query("#privacy"), privacy);
    if (!trigger) return;
    const pool = trigger.closest("[data-photo-set]")?.querySelectorAll("[data-photo]") ||
      (page === "gallery.html" ? query("#gallery-photos").querySelectorAll("[data-group]:not([hidden]) [data-photo]") : [trigger]);
    const ids = [...pool].map(button => Number(button.dataset.photo));
    lightboxState = {ids, index: ids.indexOf(Number(trigger.dataset.photo))};
    stepPhoto(0);
    showDialog(lightbox, trigger);
  });
  lightbox.querySelector("[data-prev]").addEventListener("click", () => stepPhoto(-1));
  lightbox.querySelector("[data-next]").addEventListener("click", () => stepPhoto(1));
  lightbox.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  let start;
  lightbox.addEventListener("touchstart", event => { start = event.changedTouches[0].clientX; }, {passive: true});
  lightbox.addEventListener("touchend", event => {
    const change = event.changedTouches[0].clientX - start;
    if (Math.abs(change) >= 45) stepPhoto(change > 0 ? -1 : 1);
  }, {passive: true});
}

function stepPhoto(delta) {
  const {ids, index} = lightboxState;
  lightboxState.index = (index + ids.length + delta) % ids.length;
  const photo = photos[ids[lightboxState.index]];
  const lightbox = query("#lightbox");
  lightbox.querySelector("[data-light-image]").innerHTML = picture(photo, "(max-width: 900px) 85vw, 850px", {eager: true});
  lightbox.querySelector("figcaption").textContent = photo.alt;
  lightbox.querySelector("[data-count]").textContent = (lightboxState.index + 1) + " / " + ids.length;
  lightbox.querySelector("[data-prev]").disabled = ids.length < 2;
  lightbox.querySelector("[data-next]").disabled = ids.length < 2;
}

async function init() {
  [config, photos, roomData] = await Promise.all([loadJSON("site.config.json"), loadJSON("assets/images.json"), loadJSON("assets/rooms.json")]);
  shell();
  if (homePage) home();
  if (page === "rooms.html") renderRooms();
  if (page === "gallery.html") gallery();
  if (page === "property.html") query("#property-photos").innerHTML = exteriorPhotos().map(photo => '<figure>' +
    imageButton(photo) + '<figcaption>' + esc(photo.alt) + '</figcaption></figure>').join("");
  if (page === "contact.html") {
    query("#find-us").innerHTML = contactDetails();
    const photo = byStem("interior-reception-01");
    if (photo) query("#contact-photo").innerHTML = imageButton(photo, roomSizes);
  }
  dialogs();
  document.documentElement.dataset.ready = "true";
  document.dispatchEvent(new Event("amani-ready"));
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

init().catch(error => {
  console.error(error);
  query("#load-error").hidden = false;
  document.documentElement.dataset.ready = "error";
});
