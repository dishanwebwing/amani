(() => {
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
    const cards = [...reels.children];
    if (!("IntersectionObserver" in window)) {
      cards.slice(0,3).forEach(card => load(card));
      reels.addEventListener("scroll", () => cards.forEach(card => {
        const bounds = card.getBoundingClientRect();
        if (bounds.right > 0 && bounds.left < innerWidth) load(card);
      }), {passive: true});
      return;
    }
    const watcher = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        load(entry.target);
      });
    }, {root: reels, rootMargin: "0px 220px"});
    cards.forEach(card => watcher.observe(card));
  }

})();
