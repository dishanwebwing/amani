(() => {

  function localHero(motion, connection) {
    const video = document.querySelector("#hero-video");
    if (!video || !config.heroVideo) return;
    const wide = matchMedia("(min-width: 1100px)");
    const hero = video.closest(".hero");
    const webm = Boolean(video.canPlayType("video/webm"));
    let visible = !("IntersectionObserver" in window);
    let painted = false;
    let blocked = false;
    let source = "";
    video.muted = true;

    function update() {
      const restricted = motion.matches || connection?.saveData ||
        /^(slow-2g|2g|3g)$/.test(connection?.effectiveType || "");
      if (restricted || blocked) video.classList.remove("is-playing");
      if (restricted) {
        video.pause();
        if (video.hasAttribute("src")) {
          video.removeAttribute("src");
          video.load();
          source = "";
        }
        return;
      }
      if (blocked || !visible || document.hidden || document.querySelector("dialog[open], #film-inline:not([hidden])")) {
        video.pause();
        return;
      }
      if (!painted) return;
      const file = webm ? (wide.matches ? "hero-1080.webm" : "hero-720.webm") : "hero-720.mp4";
      if (file !== source) {
        video.classList.remove("is-playing");
        source = file;
        video.src = "assets/video/" + file;
      }
      if (video.paused) {
        const attempt = source;
        video.play().catch(error => {
          if (attempt !== source || error.name === "AbortError") return;
          blocked = true;
          video.classList.remove("is-playing");
        });
      }
    }

    video.addEventListener("playing", () => video.classList.add("is-playing"));
    video.addEventListener("error", () => { blocked = true; video.classList.remove("is-playing"); });
    function loopFade() {
      video.classList.toggle("is-playing", !video.paused && video.duration - video.currentTime > .4);
      if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(loopFade);
    }
    if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(loopFade);
    else video.addEventListener("timeupdate", loopFade);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
      }, { threshold: .12 }).observe(hero);
    }
    for (const signal of [motion, wide, connection]) signal?.addEventListener?.("change", update);
    document.addEventListener("visibilitychange", update);
    document.addEventListener("amani-film-state", update);
    document.querySelectorAll("dialog").forEach(dialog => dialog.addEventListener("close", update));
    document.addEventListener("click", () => requestAnimationFrame(update));
    const poster = hero.querySelector(".hero-photo img");
    Promise.resolve(poster?.decode()).catch(() => {}).finally(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        painted = true;
        update();
      }));
    });
  }

  function instagramReels(motion, connection) {
    const section = document.querySelector("#reels-section");
    const reels = (Array.isArray(config.reels) ? config.reels : []).filter(reel =>
      /^[A-Za-z0-9_-]+$/.test(reel.code) && /^https:\/\/www\.instagram\.com\/reel\//.test(reel.url));
    if (!section || !reels.length) return;
    const strip = section.querySelector(".reel-strip");
    const dots = section.querySelector(".reel-dots");
    const arrows = [...section.querySelectorAll("[data-reel-step]")];
    const profile = config.instagram;
    const slow = () => connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType || "");
    strip.innerHTML = reels.map((reel, index) => {
      const hasPoster = /^assets\/img\/(?:[\w-]+\/)*[\w-]+\.(webp|jpe?g|png)$/i.test(reel.poster || "");
      return '<article class="reel-card" data-reel-index="' + index + '"><div class="reel-media">' +
        (hasPoster ? '<img src="' + esc(reel.poster) + '" alt="Cover of Amani reel ' + (index + 1) +
          '" width="340" height="604" loading="lazy">' : '') +
        '<div class="reel-facade">' +
        (confirmed(profile?.handle) ? '<span class="reel-handle">@' + esc(profile.handle) + '</span>' : '') +
        '<button class="reel-load btn" type="button" data-reel-load aria-label="Play Instagram reel ' + (index + 1) + '"' +
        (!slow() && "IntersectionObserver" in window ? ' hidden' : '') + '><span class="reel-play" aria-hidden="true"></span>' +
        'Play reel</button><span class="reel-status" aria-live="polite">Instagram reel ' + (index + 1) + '</span></div>' +
        '</div><a class="reel-link" href="' + esc(reel.url) +
        '" target="_blank" rel="noopener noreferrer">Watch on Instagram<span class="sr-only">, reel ' +
        (index + 1) + '</span></a></article>';
    }).join("");
    dots.innerHTML = reels.map((_,i) => '<button type="button" aria-label="Go to reel ' + (i+1) +
      '" data-reel-dot="' + i + '"><span aria-hidden="true"></span></button>').join("");
    section.querySelector(".reels-follow").innerHTML =
      (confirmed(profile?.handle) && /^https:\/\/www\.instagram\.com\//.test(profile.url)
        ? '<a class="btn" href="' + esc(profile.url) + '" target="_blank" rel="noopener noreferrer">Follow @' + esc(profile.handle) + '</a>'
        : "") + socialButtons();
    const cards = [...strip.children];
    const dotButtons = [...dots.children];

    function load(card, clicked = false) {
      if (card.dataset.state || (!clicked && slow())) return;
      const media = card.querySelector(".reel-media");
      const play = card.querySelector("[data-reel-load]");
      const reel = reels[Number(card.dataset.reelIndex)];
      const frame = document.createElement("iframe");
      frame.title = "Amani Instagram reel " + (Number(card.dataset.reelIndex) + 1);
      frame.loading = "lazy";
      frame.allow = "autoplay; encrypted-media";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups");
      frame.src = "https://www.instagram.com/reel/" + reel.code + "/embed/";
      card.dataset.state = "loading";
      const status = card.querySelector(".reel-status");
      if (clicked) status.textContent = "Loading reel";
      function fail() {
        clearTimeout(expiry);
        frame.remove();
        card.dataset.state = "failed";
        status.textContent = "Watch this reel on Instagram";
        if (document.activeElement === play) card.querySelector(".reel-link").focus();
        play.hidden = true;
      }
      const expiry = setTimeout(fail, 12000);
      frame.addEventListener("error", fail, { once:true });
      frame.addEventListener("load", () => {
        clearTimeout(expiry);
        card.dataset.state = "ready";
        if (document.activeElement === play) frame.focus();
        card.querySelector(".reel-facade").hidden = true;
      }, { once:true });
      media.append(frame);
    }
    strip.addEventListener("click", event => {
      const play = event.target.closest("[data-reel-load]");
      if (play) load(play.closest(".reel-card"), true);
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && !slow()) {
            load(entry.target);
            observer.unobserve(entry.target);
          }
        }
      }, {rootMargin:"180px 60px", threshold:0});
      cards.forEach(card => observer.observe(card));
      connection?.addEventListener?.("change", () => {
        cards.filter(card => !card.dataset.state).forEach(card => {
          card.querySelector("[data-reel-load]").hidden = !slow();
          observer.unobserve(card);
          observer.observe(card);
        });
      });
    }

    function go(index) {
      const target = cards[Math.max(0, Math.min(cards.length - 1, index))];
      strip.scrollTo({left:target.offsetLeft, behavior:motion.matches ? "instant" : "smooth"});
    }
    let index = 0;
    function position() {
      const end = strip.scrollWidth - strip.clientWidth;
      const atEnd = end > 0 && strip.scrollLeft >= end - 2;
      index = atEnd ? cards.length - 1 : cards.reduce((nearer, card, i) =>
        Math.abs(card.offsetLeft - strip.scrollLeft) < Math.abs(cards[nearer].offsetLeft - strip.scrollLeft) ? i : nearer, 0);
      arrows[0].disabled = strip.scrollLeft <= 2;
      arrows[1].disabled = strip.scrollLeft >= end - 2;
      dotButtons.forEach((button, i) => button.setAttribute("aria-current", String(i === index)));
    }
    arrows.forEach(arrow => arrow.addEventListener("click", () => {
      const step = (cards[1]?.offsetLeft || cards[0].offsetWidth) - cards[0].offsetLeft;
      strip.scrollBy({left:step * Number(arrow.dataset.reelStep), behavior:motion.matches ? "instant" : "smooth"});
    }));
    dotButtons.forEach((dot,i) => dot.addEventListener("click", () => go(i)));
    strip.addEventListener("scroll", position, {passive:true});
    addEventListener("resize", position);
    section.hidden = false;
    position();
    let drag;
    strip.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button !== 0 || event.target.closest("a,button,iframe")) return;
      drag = {x:event.clientX,left:strip.scrollLeft};
      strip.setPointerCapture(event.pointerId);
      strip.classList.add("is-dragging");
    });
    strip.addEventListener("pointermove", event => {
      if (drag) strip.scrollLeft = drag.left + drag.x - event.clientX;
    });
    function endDrag() { drag = undefined; strip.classList.remove("is-dragging"); }
    strip.addEventListener("pointerup", endDrag);
    strip.addEventListener("pointercancel", endDrag);
  }

  function start() {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const mobileFilm = matchMedia("(max-width: 700px)");
    const connection = navigator.connection;
    const home = document.body.dataset.page === "index.html";
    const header = document.querySelector(".header");
    const shrink = () => header.classList.toggle("compact", scrollY > 64);
    addEventListener("scroll", shrink, {passive:true});
    shrink();

    const textureWidth = matchMedia("(max-width: 699px)");
    const textures = [...document.querySelectorAll("[data-texture][data-small]")];
    const artwork = document.querySelectorAll(".art-slot img[data-src]");
    const photos = document.querySelectorAll("picture img[data-src]");
    const paintTexture = node => {
      const source = new URL(node.dataset[textureWidth.matches ? "small" : "large"], document.baseURI);
      node.style.setProperty("--texture", 'url("' + source.href + '")');
      node.classList.add("texture-ready");
    };
    const revealImage = img => {
      const source = img.previousElementSibling;
      if (source?.dataset.srcset) source.srcset = source.dataset.srcset;
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
    };
    const observeAssets = (nodes, paint, rootMargin) => {
      if (!("IntersectionObserver" in window)) return nodes.forEach(paint);
      const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        paint(entry.target);
        watcher.unobserve(entry.target);
      }), {rootMargin});
      nodes.forEach(node => watcher.observe(node));
    };
    observeAssets(textures, paintTexture, "600px");
    observeAssets(artwork, revealImage, "600px");
    observeAssets(photos, revealImage, "160px");
    textureWidth.addEventListener("change", () => textures.filter(node => node.classList.contains("texture-ready")).forEach(paintTexture));
    const enquiry = document.querySelector("#enquiry");
    if (enquiry && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        document.body.classList.toggle("enquiry-visible", entry.isIntersecting);
      }, { threshold: .12 }).observe(enquiry);
    }

    if (home) {
      localHero(motion, connection);
      instagramReels(motion, connection);
      if (["#reels-section", "#nearby-section"].includes(location.hash)) {
        document.querySelector(location.hash)?.scrollIntoView();
      }
    }
    if (!home || !/^[A-Za-z0-9_-]{11}$/.test(config.film?.id || "")) return;
    const film = config.film;
    const section = document.querySelector("#film-section");
    const poster = document.querySelector(".film-poster");
    const inline = document.querySelector("#film-inline");
    const inlinePlayer = document.querySelector("#film-inline-player");
    const inlineClose = document.querySelector("#film-inline-close");
    const dialog = document.querySelector("#film-dialog");
    const dialogPlayer = document.querySelector("#film-dialog-player");
    const close = dialog.querySelector("[data-close]");

    const posterImage = document.querySelector("#film-poster");
    const posterFallback = exteriorPhotos().find(photo => photo.file.includes("night")) || heroPhoto();
    if (posterFallback) {
      posterImage.srcset = posterFallback.variants.map(variant => variant.webp + " " + variant.width + "w").join(", ");
      posterImage.sizes = "100vw";
      posterImage.src = posterFallback.variants[0].webp;
    }
    if (posterFallback) posterImage.alt = posterFallback.alt;
    document.querySelector("#film-duration").textContent = film.duration;
    poster.setAttribute("aria-label", "Watch the Amani film (" + film.duration + ")");
    section.hidden = false;
    document.querySelector('[data-film="dialog"]').disabled = false;

    function playerFrame(params, title) {
      const frame = document.createElement("iframe");
      frame.title = title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = "https://www.youtube-nocookie.com/embed/" + film.id + "?" +
        new URLSearchParams({autoplay: "1", rel: "0", mute: "1", playsinline: "1", ...params});
      return frame;
    }

    function stopInline(restoreFocus) {
      const wasOpen = !inline.hidden;
      inlinePlayer.replaceChildren();
      inline.hidden = true;
      poster.hidden = false;
      if (restoreFocus && wasOpen) poster.focus();
    }

    function openFilm(trigger) {
      if (trigger.dataset.film === "section" && mobileFilm.matches) {
        poster.hidden = true;
        inline.hidden = false;
        inlinePlayer.replaceChildren(playerFrame({}, "Amani aerial and beach film"));
        inlineClose.focus();
        document.dispatchEvent(new Event("amani-film-state"));
        return;
      }
      stopInline(false);
      dialogPlayer.replaceChildren(playerFrame({}, "Amani aerial and beach film"));
      showDialog(dialog, trigger);
      document.dispatchEvent(new Event("amani-film-state"));
    }

    document.querySelectorAll("[data-film]").forEach(button => button.addEventListener("click", () => openFilm(button)));
    dialog.addEventListener("close", () => {
      dialogPlayer.replaceChildren();
      document.dispatchEvent(new Event("amani-film-state"));
    });
    dialog.querySelector('[data-film-boundary="start"]').addEventListener("focus", () => dialogPlayer.querySelector("iframe")?.focus());
    dialog.querySelector('[data-film-boundary="end"]').addEventListener("focus", () => close.focus());
    dialog.addEventListener("keydown", event => {
      if (event.key === "Tab" && event.shiftKey && document.activeElement === close) {
        event.preventDefault();
        dialogPlayer.querySelector("iframe")?.focus();
      }
    });
    inlineClose.addEventListener("click", () => { stopInline(true); document.dispatchEvent(new Event("amani-film-state")); });
    inline.addEventListener("keydown", event => {
      if (event.key === "Escape") { stopInline(true); document.dispatchEvent(new Event("amani-film-state")); }
    });
    mobileFilm.addEventListener("change", () => stopInline(false));

  }

  if (document.documentElement.dataset.ready === "true") start();
  else document.addEventListener("amani-ready", start, { once: true });
})();
