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
  return whatsapp(label, 'class="btn btn-book"');
}

function call(label = config.phone) {
  return confirmed(config.phone) ? '<a href="tel:' + config.phone.replace(/[^+\d]/g, "") + '">' + esc(label) + '</a>' : "";
}

function whatsapp(label = "Ask on WhatsApp", attrs = "") {
  const number = confirmed(config.whatsapp) ? config.whatsapp.replace(/\D/g, "") : "";
  return number ? external("https://wa.me/" + number, label, attrs) : "";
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
  const standard = variants.find(v => v.width >= 1200) || variants[variants.length - 1];
  // Small card images use at most the 1200px candidate, including on high-DPR phones.
  const mobile = frame ? variants.filter(v => v.width <= 1200) : [];
  const mobileSources = mobile.length ? ["webp", "jpeg"].map(format =>
    '<source media="(max-width: 850px)" type="image/' + format + '" srcset="' +
    mobile.map(v => esc(v[format]) + " " + v.width + "w").join(", ") + '" sizes="' + sizes + '">').join("") : "";
  const ratio = Number(photo.width) + " / " + Number(photo.height);
  const focus = /^\d{1,3}% \d{1,3}%$/.test(photo.focus || "") ? ";--focus:" + photo.focus : "";
  return '<picture style="--photo-ratio:' + ratio + focus + '"' + (frame ? ' class="photo-frame"' : '') +
    '>' + mobileSources + '<source type="image/webp" srcset="' + srcset("webp") + '" sizes="' + sizes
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
    ["Gallery", "gallery.html", ""],
    ["Reviews", "index.html", "reviews-section"],
    ["Contact", "contact.html", "find-us-section"],
  ];
  const nav = links.map(([label, destination, section]) => {
    const isPage = !homePage && page === destination && label !== "Reviews";
    const href = homePage && section ? "#" + section : destination + (label === "Reviews" ? "#" + section : "");
    return '<a data-section="' + section + '" href="' + href + '"' + (isPage ? ' aria-current="page"' : '') + '>' + label + '</a>';
  }).join("");
  const [first, ...rest] = config.name.split(" ");
  const brand = '<a class="brand" href="index.html"><img src="assets/img/logo-mark.png" srcset="assets/img/logo-mark.png 1x, assets/img/logo-mark-2x.png 2x" width="36" height="36" alt="">' +
    '<span><strong>' + esc(first) + '</strong><small>' + esc(rest.join(" ")) + '</small></span></a>';
  const header = query("#site-header");
  header.innerHTML = '<div class="header-inner">' + brand + '<nav class="primary-nav" id="main-menu" aria-label="Main navigation">' +
    nav + '<div class="menu-actions">' + call("Call") + booking() + '</div></nav><div class="header-call">' + call("Call " + config.phone) +
    '</div><div class="header-book">' + booking() + '</div><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-menu">Menu</button></div>';
  const toggle = query(".menu-toggle");
  const menu = query("#main-menu");
  const setMenu = (open, restore = true) => {
    toggle.setAttribute("aria-expanded", open);
    toggle.textContent = open ? "Close" : "Menu";
    header.classList.toggle("menu-open", open);
    if (!open && restore) toggle.focus({preventScroll: true});
  };
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") === "false"));
  menu.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!header.classList.contains("menu-open") || !link) return;
    const target = link.getAttribute("href");
    if (target.startsWith("#")) {
      const section = document.getElementById(target.slice(1));
      if (section) {
        event.preventDefault();
        history.pushState(null, "", target);
        setMenu(false);
        section.scrollIntoView({block:"start"});
        return;
      }
    }
    setMenu(false);
  });
  document.addEventListener("click", event => {
    if (header.classList.contains("menu-open") && !menu.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
  });
  addEventListener("keydown", event => {
    if (event.key === "Escape" && header.classList.contains("menu-open")) setMenu(false);
  });
  matchMedia("(min-width: 851px)").addEventListener("change", () => setMenu(false, false));

  const mobile = query("#mobile-actions");
  mobile.innerHTML = call("Call") + whatsapp("WhatsApp") + booking();
  mobile.hidden = !mobile.firstElementChild;
  query("#site-footer").innerHTML = footerMarkup();
  initFooterMap();
}

function footerMarkup() {
  const icons = {
    Instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    YouTube: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
    Facebook: '<path d="M14 21v-8h3l.5-3H14V8c0-1 .5-2 2-2h2V3h-2c-3 0-5 2-5 5v2H8v3h3v8"/>',
  };
  const follow = config.socialLinks.filter(item => confirmed(item.url) && icons[item.label]).map(item =>
    '<a href="' + esc(item.url) + '" target="_blank" rel="noopener" aria-label="' + esc(item.label) +
    '"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    icons[item.label] + '</svg></a>').join("");
  const times = [["Check-in", config.checkIn], ["Check-out", config.checkOut]]
    .filter(([, time]) => confirmed(time)).map(([label, time]) => label + " " + time.replace(/:00(?=\s)/, "")).join(" &middot; ");
  const sections = [["Stay","index.html"],["Rooms","rooms.html"],["Property","property.html"],
    ["Gallery","gallery.html"],["Reviews","index.html#reviews-section"],["Nearby","nearby.html"],["Contact","contact.html"]];
  return '<div class="coastal-art coastal-art-footer" aria-hidden="true">' +
    '<img class="coastal-illustration decor-coastal-shoreline" src="/assets/decorations/webp/coastal-shoreline.webp" alt="" width="1280" height="404" loading="lazy" decoding="async">' +
    '<img class="coastal-illustration decor-coastal-seabed" src="/assets/decorations/webp/coastal-seabed.webp" alt="" width="420" height="157" loading="lazy" decoding="async"></div>' +
    '<svg class="footer-wave" viewBox="0 0 1600 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10Q100 25 200 10T400 10T600 10T800 10T1000 10T1200 10T1400 10T1600 10"/><path d="M0 17Q100 2 200 17T400 17T600 17T800 17T1000 17T1200 17T1400 17T1600 17"/></svg><div class="wrap footer-inner"><div class="footer-brand"><a class="footer-logo" href="index.html" aria-label="Amani home">' +
    '<img src="assets/img/logo-mark.png" srcset="assets/img/logo-mark.png 1x, assets/img/logo-mark-2x.png 2x" width="56" height="56" alt=""></a>' +
    '<div><strong>' + esc(config.name) + '</strong><p class="kannada" lang="kn">' + esc(config.kannadaName) + '</p>' +
    (confirmed(config.tagline) ? '<p>' + esc(config.tagline.replace(/\.?$/, ".")) + '</p>' : '') + '</div></div>' +
    '<nav class="footer-explore" aria-label="Explore"><h2 class="footer-title">Explore</h2><div>' +
    sections.map(([name, url]) => '<a href="' + url + '">' + name + '</a>').join("") + '</div></nav>' +
    '<div class="footer-follow"><h2 class="footer-title">Follow</h2><div class="footer-social">' + follow + '</div></div>' +
    '<div class="footer-map-column">' + footerMap() + '<p class="footer-address">' + esc(config.address) + '</p>' +
    external(config.map.directionsLink, "Get directions") + '</div>' +
    '<div class="footer-bottom"><span>&copy; 2026 ' + esc(config.name) +
    '</span><span>' + times + '</span><button class="link-button" type="button" data-privacy>Privacy</button></div></div>';

}

function footerMap() {
  return '<div class="footer-map"><div class="map-placeholder"><span class="map-pin" aria-hidden="true">&#9906;</span><p>' +
    esc(config.address) + '</p><button type="button" class="btn" data-load-map>Load map</button>' +
    external(config.map.placeLink, "Open in Google Maps", 'class="btn map-fallback" hidden') + '</div>' +
    '<iframe title="Map showing Amani Beach Home Stay, Naveen Beach Road, Murudeshwar" loading="lazy" referrerpolicy="no-referrer-when-downgrade" tabindex="-1"></iframe>' +
    '<button type="button" class="btn map-move" hidden>Tap to move the map</button></div>';
}

function initFooterMap() {
  const card = query(".footer-map");
  const frame = card.querySelector("iframe");
  const move = card.querySelector(".map-move");
  const loadButton = card.querySelector("[data-load-map]");
  const coarse = matchMedia("(pointer: coarse)");
  function setInteractive(active) {
    card.classList.toggle("map-interactive", active);
    frame.tabIndex = active ? 0 : -1;
    move.hidden = !coarse.matches || !card.classList.contains("map-loaded") || active;
  }
  function loadMap() {
    if (frame.hasAttribute("src")) return;
    const timer = setTimeout(() => { card.querySelector(".map-fallback").hidden = false; }, 8000);
    frame.addEventListener("load", () => {
      clearTimeout(timer);
      card.classList.add("map-loaded");
      setInteractive(!coarse.matches);
      if (document.activeElement === loadButton) (coarse.matches ? move : frame).focus();
    }, {once: true});
    frame.src = config.map.embed;
  }
  loadButton.addEventListener("click", loadMap);
  move.addEventListener("click", () => setInteractive(true));
  document.addEventListener("pointerdown", event => {
    if (coarse.matches && !card.contains(event.target)) setInteractive(false);
  }, {passive: true});
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadMap();
    }, {rootMargin: "300px"}).observe(card);
  }
}

function renderRooms() {
  const homeSizes = "(max-width: 650px) min(76vw, 320px), (max-width: 1023px) 44vw, (max-width: 1380px) 22vw, 295px";
  const roomTitle = homePage ? "h3" : "h2";
  const firstRowSize = matchMedia("(max-width: 650px)").matches ? 1 : 2;
  query("#room-tiles").innerHTML = roomData.rooms.map((room, roomIndex) => {
    const images = room.images.map(byStem).filter(Boolean);
    const caption = !room.photoConfirmed && images.length
      ? '<p class="room-caption">' + esc(roomData.captionWhenUnconfirmed) + '</p>' : "";
    const limits = !homePage
      ? '. <span>Up to ' + room.maxAdults + ' adults' + (room.maxChildren ? ' and ' + room.maxChildren + (room.maxChildren === 1 ? ' child' : ' children') : '') + '.</span>' : "";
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
        visual += '<div class="room-controls" role="group" aria-label="' + esc(room.name) + ' photo controls">' +
          '<button class="btn" type="button" data-room-step="-1"' + controls + ' aria-disabled="true">Previous</button>' +
          '<button class="btn" type="button" data-room-step="1"' + controls + ' aria-disabled="false">Next</button></div>';
      }
    }
    if (images.length > 1) {
      const hoverPhoto = picture(images[1], homePage ? homeSizes : roomSizes, {frame: true})
        .replace(/alt="[^"]*"/, 'alt=""');
      visual = '<div class="room-visual">' + visual + '<div class="room-crossfade" aria-hidden="true">' +
        hoverPhoto + '</div></div>';
    }
    return '<article class="room-card" id="' + esc(room.slug) + '">' + visual + caption +
      '<' + roomTitle + '>' + esc(room.name) + '</' + roomTitle + '><p class="room-capacity">Sleeps up to ' +
      room.sleeps + limits + '</p><div class="room-booking">' + booking() + '</div></article>';
  }).join("");

  for (const controls of document.querySelectorAll(".room-controls")) {
    const rail = controls.closest(".room-card").querySelector(".room-rail");
    const slideCount = rail.children.length;
    const previous = controls.querySelector('[data-room-step="-1"]');
    const next = controls.querySelector('[data-room-step="1"]');
    const current = () => Math.round(rail.scrollLeft / rail.clientWidth);
    const show = index => rail.scrollTo({left: Math.max(0, Math.min(index, slideCount - 1)) * rail.clientWidth});
    const sync = () => {
      const index = current();
      previous.setAttribute("aria-disabled", index === 0);
      next.setAttribute("aria-disabled", index === slideCount - 1);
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
      show(current() + Number(button.dataset.roomStep));
    });
    new ResizeObserver(sync).observe(rail);
  }
}

function contactDetails() {
  const phone = call();
  const address = confirmed(config.address) ? '<address>' + esc(config.address) + '</address>' : "";
  const email = confirmed(config.email) ? '<a href="mailto:' + esc(config.email) + '">' + esc(config.email) + '</a>' : "";
  const map = confirmed(config.map.placeLink) ? external(config.map.placeLink, "Open in Google Maps") : "";
  const callButton = call("Call now").replace("<a ", '<a class="btn" ');
  return '<div class="contact-info"><div class="contact-phone">' + phone + '</div>' + address + email + '</div>' +
    '<div class="contact-links"><div class="contact-actions">' + whatsapp("Ask on WhatsApp", 'class="btn"') + callButton +
    booking() + '</div><div class="contact-socials">' + external(config.map.directionsLink, "Get directions", homePage ? "" : 'class="btn"') + (homePage ? "" : map) + socials() + '</div></div>';
}

function home() {
  const hero = heroPhoto();
  if (hero) {
    const frame = query("#hero-photo");
    if (frame.dataset.heroFile !== hero.file) frame.innerHTML = picture(hero, "100vw", {eager: true});
    frame.hidden = false;
  }
  const storyPhoto = byStem("exterior-front-sunny-01") || exteriorPhotos()[0];
  if (storyPhoto) query("#story-photo").innerHTML = picture(storyPhoto, roomSizes, {frame: true});
  else query("#story-photo").hidden = true;
  renderRooms();
  const featured = ["exterior-aerial-property-01", "exterior-firepit-01", "exterior-aerial-night-01",
    "exterior-sign-01", "exterior-aerial-beach-01"];
  query("#property-preview-photo").innerHTML = featured.map((stem, i) => {
    const photo = byStem(stem);
    if (!photo) return "";
    const caption = stem === "exterior-firepit-01" ? '<figcaption>The courtyard fire pit at night</figcaption>' : "";
    const sizes = i === 0 ? "(max-width: 640px) 90vw, (max-width: 1380px) 45vw, 620px" :
      "(max-width: 640px) 45vw, (max-width: 1380px) 23vw, 310px";
    return '<figure>' + imageButton(photo, sizes) + caption + '</figure>';
  }).join("");
  query("#reels-follow").innerHTML = external(config.instagram.url, "Follow on Instagram");
  query("#find-us").innerHTML = contactDetails();

  reviewSlider();
  stripArrows(query("#reel-strip"), "reel");
  const nearby = query("#nearby-cards");
  stripArrows(nearby, "nearby place");
  enableMouseDrag(nearby);
}

function enableMouseDrag(track) {
  let gesture;
  let suppressClick = false;
  track.addEventListener("dragstart", event => event.preventDefault());
  track.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    gesture = {id: event.pointerId, start: event.clientX, left: track.scrollLeft};
  });
  track.addEventListener("pointermove", event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const delta = event.clientX - gesture.start;
    if (!suppressClick && Math.abs(delta) < 5) return;
    if (!suppressClick) {
      suppressClick = true;
      track.classList.add("is-dragging");
      track.setPointerCapture(event.pointerId);
    }
    track.scrollLeft = gesture.left - delta;
  });
  const end = () => {
    gesture = undefined;
    track.classList.remove("is-dragging");
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  track.addEventListener("pointerleave", () => { if (!suppressClick) end(); });
  track.addEventListener("click", event => {
    if (!suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, true);
}

function stripArrows(track, label) {
  const controls = document.createElement("div");
  controls.className = "review-controls strip-arrows";
  controls.innerHTML = [-1,1].map(direction => '<button class="btn" type="button" aria-label="' +
    (direction < 0 ? "Previous " : "Next ") + label + '" aria-controls="' + track.id + '">' +
    (direction < 0 ? "&#8592;" : "&#8594;") + '</button>').join("");
  track.after(controls);
  const [previous,next] = controls.children;
  const sync = () => {
    const end = track.scrollWidth - track.clientWidth;
    controls.hidden = end < 2;
    previous.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft > end - 2;
  };
  [previous,next].forEach((button,index) => button.addEventListener("click", () => {
    const [first,second] = track.children;
    const distance = second ? second.offsetLeft - first.offsetLeft : track.clientWidth;
    track.scrollBy({left: (index ? 1 : -1) * distance,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  }));
  track.addEventListener("scroll",sync,{passive:true});
  new ResizeObserver(sync).observe(track);
  sync();
}

function reviewSlider() {
  const track = query("#review-track");
  const cards = [...track.children];
  const controls = query(".review-controls");
  const previous = controls.querySelector('[data-review-step="-1"]');
  const next = controls.querySelector('[data-review-step="1"]');
  const counter = query(".review-counter");
  const dialog = query("#review-dialog");
  const nativeDialog = typeof HTMLDialogElement !== "undefined" && typeof dialog.showModal === "function";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = cards.map(card => card.querySelector("[data-review-more]"));
  let current = 0;
  let target = null;

  function syncPosition() {
    const step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
    const limit = track.scrollWidth - track.clientWidth;
    current = Math.min(cards.length - 1, Math.max(0, Math.floor((track.scrollLeft + step / 2) / step)));
    if (target !== null && Math.abs(track.scrollLeft - target) < 2) target = null;
    const text = (current + 1) + " of " + cards.length;
    if (counter.textContent !== text) counter.textContent = text;
    cards.forEach((card,i) => card.classList.toggle("review-current",i===current));
    const focused = document.activeElement;
    previous.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= limit - 1;
    if ((focused === previous || focused === next) && focused.disabled) {
      const alternate = focused === previous ? next : previous;
      (alternate.disabled ? track : alternate).focus({preventScroll: true});
    }
  }

  function move(direction) {
    const first = cards[0].offsetLeft;
    const step = cards[1] ? cards[1].offsetLeft - first : track.clientWidth;
    const index = target === null ? current : Math.round(target / step);
    const card = cards[Math.max(0, Math.min(cards.length - 1, index + direction))];
    target = Math.min(track.scrollWidth - track.clientWidth, card.offsetLeft - first);
    track.scrollTo({left: target, behavior: reduced.matches ? "auto" : "smooth"});
    syncPosition();
  }

  function syncClamping() {
    buttons.forEach(button => {
      const copy = button.closest(".review-card").querySelector("blockquote");
      button.hidden = !copy.classList.contains("expanded") && copy.scrollHeight <= copy.clientHeight + 1;
    });
  }

  track.classList.add("is-enhanced");
  controls.hidden = false;
  track.addEventListener("scroll", syncPosition, {passive: true});
  track.addEventListener("pointerdown", () => { target = null; }, {passive: true});
  track.addEventListener("keydown", event => {
    if (event.target !== track || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  buttons.forEach(button => {
    const copy = document.getElementById(button.getAttribute("aria-controls"));
    if (nativeDialog) {
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-controls", dialog.id);
    } else {
      button.setAttribute("aria-expanded", "false");
    }
    button.addEventListener("click", () => {
      if (nativeDialog) {
        dialog.querySelector("blockquote").textContent = copy.textContent;
        dialog.querySelector(".review-author").textContent = button.closest(".review-card").querySelector("footer").textContent;
        showDialog(dialog, button);
      } else {
        const expanded = copy.classList.toggle("expanded");
        button.setAttribute("aria-expanded", expanded);
        button.textContent = expanded ? "Read less" : "Read more";
        button.hidden = !expanded && copy.scrollHeight <= copy.clientHeight + 1;
      }
    });
  });
  const resize = () => {
    target = null;
    syncPosition();
    syncClamping();
  };
  new ResizeObserver(resize).observe(track);
  document.fonts.ready.then(syncClamping);
  resize();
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
    if (document.documentElement.classList.contains("fx") &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      grid.querySelectorAll("figure:not([hidden])").forEach(tile => {
        tile.animate([{opacity:.72,transform:"scale(.985)"},{opacity:1,transform:"scale(1)"}],{duration:160});
      });
    }
    query("#gallery-status").textContent = count + (count === 1 ? " photo" : " photos");
  });
}

function showDialog(dialog, trigger) {
  dialogTrigger = trigger;
  document.body.classList.add("modal-open");
  if (typeof dialog.showModal === "function") dialog.showModal();
  else {
    dialog.setAttribute("open", "");
    dialog.querySelector("[data-close]").focus();
  }
}

function dialogs() {
  const lightbox = query("#lightbox");
  for (const dialog of document.querySelectorAll("dialog")) {
    const restoreFocus = () => {
      document.body.classList.remove("modal-open");
      dialogTrigger?.focus({preventScroll: true});
    };
    const close = () => {
      if (typeof dialog.close === "function") dialog.close();
      else {
        dialog.removeAttribute("open");
        restoreFocus();
      }
    };
    dialog.querySelector("[data-close]").addEventListener("click", close);
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    dialog.addEventListener("close", restoreFocus);
    if (typeof dialog.close !== "function") dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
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
    imageButton(photo) + '<figcaption>' + esc(photo.caption || photo.alt) + '</figcaption></figure>').join("");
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
