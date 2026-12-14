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

  function measureReels(strip) {
    if (!strip) return;
    let tallest = 0;
    window.addEventListener("message", event => {
      if (event.origin !== "https://www.instagram.com" || !event.source) return;
      let message = event.data;
      if (typeof message === "string") {
        try { message = JSON.parse(message); } catch { return; }
      }
      if (message?.type !== "MEASURE") return;
      const height = message.details?.height;
      if (!Number.isFinite(height) || height <= tallest) return;
      const frame = [...strip.querySelectorAll(".reel-media iframe")].find(
        iframe => iframe.contentWindow === event.source
      );
      if (!frame) return;
      tallest = height;
      strip.style.setProperty("--reel-h", tallest + "px");
    });
  }

  function start() {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const home = document.body.dataset.page === "index.html";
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
      measureReels(document.querySelector("#reel-strip"));
      observeAssets(document.querySelectorAll("#reels-section,#reviews-section"), () => {
        if (document.querySelector("script[data-strips]")) return;
        const script = document.createElement("script");
        script.src = "assets/strips.js";
        script.dataset.strips = "";
        document.head.append(script);
      }, "280px");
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
    function openFilm(event) {
      event.preventDefault();
      if (!inline.hidden) {
        section.scrollIntoView({behavior:motion.matches ? "instant" : "smooth"});
        inlinePlayer.firstElementChild?.focus({preventScroll:true});
        return;
      }
      const frame = document.createElement("iframe");
      frame.title = "Amani aerial and beach film";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = "https://www.youtube-nocookie.com/embed/" + film.id + "?autoplay=1&rel=0&mute=1&playsinline=1";
      poster.hidden = true;
      inline.hidden = false;
      inlineClose.hidden = false;
      inlinePlayer.append(frame);
      section.scrollIntoView({behavior:motion.matches ? "instant" : "smooth"});
      frame.focus({preventScroll:true});
      document.dispatchEvent(new Event("amani-film-state"));
    }
    function closeFilm() {
      inlinePlayer.replaceChildren();
      inline.hidden = true;
      inlineClose.hidden = true;
      poster.hidden = false;
      poster.focus({preventScroll:true});
      document.dispatchEvent(new Event("amani-film-state"));
    }
    document.querySelectorAll("[data-film]").forEach(control => control.addEventListener("click", openFilm));
    inlineClose.addEventListener("click", closeFilm);
    inline.addEventListener("keydown", event => { if (event.key === "Escape") closeFilm(); });

  }

  if (document.documentElement.dataset.ready === "true") start();
  else document.addEventListener("amani-ready", start, { once: true });
})();
