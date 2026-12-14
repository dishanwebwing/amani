(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const active = () => !reduce.matches;
  if (!active()) return;
  const seen = new WeakSet();
  const observes = "IntersectionObserver" in window;
  const observer = observes && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }
  }, {rootMargin:"0px 0px -8% 0px",threshold:.12});

  function bindReveals() {
    document.querySelectorAll("[data-reveal-stagger]").forEach(group => {
      [...group.children].forEach((child, i) => {
        if (seen.has(child)) return;
        child.style.setProperty("--i", Math.min(i, 6));
        if (!child.hasAttribute("data-reveal") && !child.querySelector("[data-reveal]")) child.dataset.reveal = "";
      });
    });
    document.querySelectorAll("[data-reveal]").forEach(node => {
      if (seen.has(node)) return;
      seen.add(node);
      if (!observer || node.getBoundingClientRect().top < innerHeight) node.classList.add("in");
      else observer.observe(node);
    });
    root.classList.add("motion-ready");
  }
  document.addEventListener("amani-ready", bindReveals, {once:true});
  if (root.dataset.ready === "true") bindReveals();
  document.addEventListener("focusin", event => {
    for (let box = event.target.closest("[data-reveal]"); box; box = box.parentElement.closest("[data-reveal]")) {
      box.classList.add("in");
    }
  });
  document.addEventListener("load", event => {
    if (event.target.matches?.(".photo-frame img,.story-photo img")) event.target.classList.add("photo-loaded");
  }, true);

  const marker = document.createElement("span");
  marker.className = "scroll-sentinel";
  marker.setAttribute("aria-hidden", "true");
  document.body.prepend(marker);
  const header = document.querySelector(".header");
  if (observes) {
    new IntersectionObserver(([entry]) => header.classList.toggle("is-scrolled", !entry.isIntersecting)).observe(marker);
    const loops = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle("loop-visible", entry.isIntersecting));
    });
    document.querySelectorAll("[data-loop],.film-stage,.scroll-cue").forEach(node => loops.observe(node));

    const counts = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target;
        counts.unobserve(node);
        if (!active() || navigator.connection?.saveData) continue;
        const start = performance.now();
        const total = Number(node.dataset.count);
        const finalText = node.textContent;
        const decimals = Number(node.dataset.decimals || 0);
        const format = new Intl.NumberFormat("en", {minimumFractionDigits:decimals,maximumFractionDigits:decimals});
        function tick(now) {
          const progress = Math.min(1, (now - start) / 1200);
          node.textContent = progress === 1 || !active() ? finalText :
            format.format(total * (1 - (1 - progress) ** 3));
          if (progress < 1 && active()) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
    });
    document.querySelectorAll("[data-count]").forEach(node => counts.observe(node));
  }

  const progress = document.createElement("span");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.prepend(progress);
  if (!CSS.supports("animation-timeline", "scroll(root)")) {
    let pending = false;
    const paint = () => {
      pending = false;
      progress.style.transform = "scaleX(" + Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight)) + ")";
    };
    addEventListener("scroll", () => {
      if (!pending && active()) { pending = true; requestAnimationFrame(paint); }
    }, {passive:true});
    paint();
  }
  reduce.addEventListener("change", () => {
    root.classList.toggle("motion", active());
    if (!active()) document.querySelectorAll("[data-reveal]").forEach(node => node.classList.add("in"));
  });
})();
