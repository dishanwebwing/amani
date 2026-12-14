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
    const frames = new Map();
    const slow = () => connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType || "");
    strip.innerHTML = reels.map((reel, index) => {
      const hasPoster = /^assets\/img\/reels\/[A-Za-z0-9_./-]+\.(webp|jpe?g|png)$/i.test(reel.poster || "");
      return '<article class="reel-card" data-reel-index="' + index + '"><div class="reel-media">' +
        (hasPoster ? '<img src="' + esc(reel.poster) + '" alt="" width="340" height="604" loading="lazy">' : '') +
        '<button class="reel-load btn" type="button" data-reel-load aria-label="Play Instagram reel ' + (index + 1) + '">' +
        ornament("sun") + '<span>Play reel</span></button></div><a class="reel-link" href="' + esc(reel.url) +
        '" target="_blank" rel="noopener noreferrer">Watch on Instagram<span class="sr-only">, reel ' +
        (index + 1) + '</span></a></article>';
    }).join("");
    dots.innerHTML = reels.map((_,i) => '<button type="button" aria-label="Go to reel ' + (i+1) +
      '" data-reel-dot="' + i + '"><span aria-hidden="true"></span></button>').join("");
    const profile = config.instagram;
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
      media.append(frame);
      function fail() {
        clearTimeout(expiry);
        frames.delete(frame.contentWindow);
        frame.remove();
        card.dataset.state = "failed";
        if (document.activeElement === play) card.querySelector(".reel-link").focus();
        media.hidden = true;
      }
      const expiry = setTimeout(fail, 9000);
      frame.addEventListener("error", fail, { once:true });
      frames.set(frame.contentWindow, () => {
        clearTimeout(expiry);
        frames.delete(frame.contentWindow);
        card.dataset.state = "ready";
        if (document.activeElement === play) frame.focus();
        play.hidden = true;
      });
    }
    addEventListener("message", event => {
      if (event.origin !== "https://www.instagram.com") return;
      let data = event.data;
      if (typeof data === "string") {
        try { data = JSON.parse(data); } catch { return; }
      }
      if (data && /^(MEASURE|LOADED)$/i.test(data.type || data.event || "")) frames.get(event.source)?.();
    });
    strip.addEventListener("click", event => {
      const play = event.target.closest("[data-reel-load]");
      if (play) load(play.closest(".reel-card"), true);
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting) load(entry.target); });
      }, {root:strip, threshold:.45});
      new IntersectionObserver(([entry], watch) => {
        if (!entry.isIntersecting) return;
        cards.forEach(card => observer.observe(card));
        watch.disconnect();
      }, {rootMargin:"120px"}).observe(section);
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
    const path = document.querySelector(".header-tide path");
    const sun = document.querySelector(".header-tide circle");

    function moveSun() {
      if (!path || !sun || motion.matches) return;
      const extent = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const progress = Math.max(0, Math.min(1, scrollY / extent));
      const point = path.getPointAtLength(path.getTotalLength() * progress);
      sun.style.transform = "translate(" + point.x + "px," + point.y + "px)";
    }
    let tick;
    function queueSun() {
      if (tick !== undefined || motion.matches) return;
      tick = requestAnimationFrame(() => { tick = undefined; moveSun(); });
    }
    addEventListener("scroll", queueSun, { passive: true });
    addEventListener("resize", queueSun);
    motion.addEventListener("change", queueSun);
    queueSun();
    const enquiry = document.querySelector("#enquiry");
    if (enquiry && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        document.body.classList.toggle("enquiry-visible", entry.isIntersecting);
      }, { threshold: .12 }).observe(enquiry);
    }

    if (home) { localHero(motion, connection); instagramReels(motion, connection); }
    const sections = document.querySelectorAll("main > .section, main > .film-section");
    for (const section of sections) {
      if (section.hidden) continue;
      section.insertAdjacentHTML("afterbegin", '<div class="wave-divider" aria-hidden="true">' +
        '<svg viewBox="0 0 220 17" fill="none" focusable="false"><path d="M1 9q11-8 22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0t22 0"/></svg></div>');
    }
    const reveals = document.querySelectorAll(".wave-divider, .story-copy, .editorial-copy, .section-heading, .nearby-card");
    if (!CSS.supports("animation-timeline", "view()") && "IntersectionObserver" in window) {
      document.documentElement.classList.add("reveal-fallback");
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("entered");
          observer.unobserve(entry.target);
        }
      }, { threshold: .12 });
      reveals.forEach(node => observer.observe(node));
    }

    const strip = document.querySelector("#room-tiles");
    const controls = document.querySelector("#room-strip-controls");
    if (strip?.children.length > 1) {
      const [previous, next] = controls.querySelectorAll("button");
      controls.hidden = false;
      function syncButtons() {
        previous.disabled = strip.scrollLeft <= 2;
        next.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 2;
      }
      controls.addEventListener("click", event => {
        const direction = Number(event.target.closest("[data-room-step]")?.dataset.roomStep);
        if (!direction) return;
        const card = strip.firstElementChild;
        const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
        strip.scrollBy({left: direction * (card.offsetWidth + gap), behavior: motion.matches ? "instant" : "smooth"});
      });
      strip.addEventListener("scroll", syncButtons, {passive:true});
      addEventListener("resize", syncButtons);
      syncButtons();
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
    async function loadYouTubePoster() {
      const remote = new Image();
      remote.src = film.poster;
      try {
        await remote.decode();
        posterImage.removeAttribute("srcset");
        posterImage.src = remote.src;
      } catch {
        // The owner-supplied still remains in place when the thumbnail cannot load.
      }
    }
    if ("IntersectionObserver" in window) {
      const posterObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        posterObserver.disconnect();
        loadYouTubePoster();
      }, { rootMargin: "160px" });
      posterObserver.observe(section);
    } else loadYouTubePoster();
    document.querySelector("#film-duration").textContent = film.duration;
    poster.setAttribute("aria-label", "Watch the Amani film (" + film.duration + ")");
    poster.querySelector(".film-play").insertAdjacentHTML("afterbegin", ornament("sun"));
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
