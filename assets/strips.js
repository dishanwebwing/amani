(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 700px)");
  const still = () => reduce.matches || navigator.connection?.saveData;
  function observe(node, callback, options) {
    if (!("IntersectionObserver" in window)) return callback({isIntersecting:true});
    new IntersectionObserver(([entry], observer) => callback(entry, observer), options).observe(node);
  }

  // Cards remain in their original document order, including any loaded frame.
  function ring(strip, direction, load = () => {}) {
    const cards = [...strip.children];
    if (!cards.length) return;
    let visible, hovering, touching, frameFocused, animation, last, offset = 0, step = 0;
    const mod = (value, length) => ((value % length) + length) % length;
    function measure() {
      step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : cards[0].offsetWidth;
      if (still() || step * cards.length <= strip.clientWidth) {
        strip.classList.remove("is-moving");
        cards.forEach(card => card.style.removeProperty("transform"));
      } else {
        strip.scrollLeft = 0;
        strip.classList.add("is-moving");
      }
      update();
    }
    function paint(time) {
      animation = undefined;
      const length = step * cards.length;
      if (last) offset = mod(offset + direction * (direction < 0 && !narrow.matches ? 40 : 30) *
        Math.min(.06, (time - last) / 1000), length);
      last = time;
      cards.forEach((card, index) => {
        const natural = index * step;
        const x = mod(natural + offset + step, length) - step;
        card.style.transform = "translate3d(" + (x - natural) + "px,0,0)";
        if (x > -innerWidth * 1.5 && x < strip.clientWidth + innerWidth * 1.5) load(card);
      });
      animation = requestAnimationFrame(paint);
    }
    function update() {
      const animate = visible && !document.hidden && !hovering && !touching && !frameFocused &&
        !strip.matches(":focus-within") && strip.classList.contains("is-moving");
      if (animate && animation === undefined) animation = requestAnimationFrame(paint);
      if (!animate && animation !== undefined) {
        cancelAnimationFrame(animation);
        animation = last = undefined;
      }
      if (visible && !animate) {
        const left = strip.getBoundingClientRect().left;
        cards.forEach(card => {
          const x = card.getBoundingClientRect().left - left;
          if (x > -innerWidth * 1.5 && x < strip.clientWidth + innerWidth * 1.5) load(card);
        });
      }
    }
    strip.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") { hovering = true; update(); } });
    strip.addEventListener("pointerleave", () => { hovering = false; update(); });
    strip.addEventListener("pointerdown", () => { touching = true; update(); });
    for (const type of ["pointerup","pointercancel"]) addEventListener(type, () => { touching = false; update(); }, {passive:true});
    strip.addEventListener("focusin", event => {
      if (strip.classList.contains("is-moving") && event.target !== strip) {
        const card = event.target.closest("article");
        if (card) {
          const left = card.getBoundingClientRect().left - strip.getBoundingClientRect().left;
          const shift = Math.max(16 - left, 0) || Math.min(strip.clientWidth - card.offsetWidth - 16 - left, 0);
          if (shift) {
            offset = mod(offset + shift, step * cards.length);
            cards.forEach((item, index) => {
              const natural = index * step;
              item.style.transform = "translate3d(" + (mod(natural + offset + step, step * cards.length) - step - natural) + "px,0,0)";
            });
          }
        }
      }
      update();
    });
    strip.addEventListener("focusout", () => queueMicrotask(update));
    strip.addEventListener("scroll", update, {passive:true});
    addEventListener("blur", () => setTimeout(() => {
      frameFocused = strip.contains(document.activeElement) && document.activeElement.tagName === "IFRAME";
      update();
    }, 0));
    document.addEventListener("pointerdown", event => {
      if (!strip.contains(event.target)) { frameFocused = false; update(); }
    });
    document.addEventListener("visibilitychange", update);
    reduce.addEventListener("change", measure);
    navigator.connection?.addEventListener?.("change", measure);
    if ("ResizeObserver" in window) new ResizeObserver(measure).observe(strip);
    else addEventListener("resize", measure, {passive:true});
    measure();
    observe(strip, entry => { visible = entry.isIntersecting; update(); });
  }

  const reels = document.querySelector("#reel-strip");
  if (reels) {
    const load = (card, selected = false) => {
      if (card.dataset.ready || (!selected && card.querySelector("[data-reel-load]"))) return;
      card.dataset.ready = "true";
      const frame = document.createElement("iframe");
      frame.title = "Amani Instagram reel " + (Number(card.dataset.reelIndex) + 1);
      frame.src = "https://www.instagram.com/reel/" + card.dataset.code + "/embed/";
      frame.loading = "lazy";
      frame.allow = "autoplay; encrypted-media";
      frame.setAttribute("scrolling","no");
      frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox");
      const media = card.querySelector(".reel-media");
      const fallback = media.firstElementChild;
      frame.addEventListener("load", () => {
        card.classList.add("embed-ready");
        if (selected) frame.focus({preventScroll:true});
        if (fallback) fallback.hidden = true;
      }, {once:true});
      media.append(frame);
    };
    reels.addEventListener("click", event => {
      if (event.target.closest("[data-reel-load]")) load(event.target.closest("article"), true);
    });
    ring(reels, -1, load);
  }

  const reviews = document.querySelector(".review-strip");
  if (reviews) observe(reviews, async (entry, observer) => {
    if (!entry.isIntersecting) return;
    observer?.disconnect();
    try {
      const response = await fetch("assets/reviews.json");
      if (!response.ok) return;
      const {reviews: selection} = await response.json();
      const star = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 1 2.7 5.6 6.2.9-4.5 4.4 1 6.2-5.4-2.9-5.4 2.9 1-6.2L1 7.5l6.3-.9Z"/></svg>';
      reviews.innerHTML = selection.map(review => '<article class="review-card"><div class="review-stars" role="img" aria-label="' +
        Number(review.stars) + ' out of 5">' + Array.from({length:5}, (_, i) => '<span class="' +
        (i < review.stars ? "filled" : "") + '">' + star + '</span>').join("") +
        '</div><blockquote>' + esc(review.text) + '</blockquote><p><strong>' + esc(review.name) +
        '</strong><br><small>Google review</small></p></article>').join("");
      ring(reviews, 1);
    } catch {
      // The generated rating and listing link remain available.
    }
  }, {rootMargin:"280px"});
})();
