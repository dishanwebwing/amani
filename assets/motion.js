(() => {
  function start() {
    const header = document.querySelector("#site-header");
    const home = document.body.dataset.page === "index.html";
    const nav = [...header.querySelectorAll("[data-section]:not([data-section=\x27\x27])")];
    let scheduled = false;
    const menu = header.querySelector(".primary-nav");
    const capsule = document.createElement("span");
    capsule.className = "nav-capsule";
    capsule.setAttribute("aria-hidden", "true");
    menu.append(capsule);
    function alignCapsule() {
      const link = menu.querySelector("[aria-current]");
      if (!link) return;
      capsule.style.setProperty("--nav-x", link.offsetLeft + "px");
      capsule.style.setProperty("--nav-width", link.offsetWidth + "px");
    }
    const watchSize = new ResizeObserver(alignCapsule);
    watchSize.observe(menu);
    menu.querySelectorAll("a").forEach(link => watchSize.observe(link));

    function update() {
      scheduled = false;
      header.classList.toggle("is-floating", scrollY >= 80);
      if (!home) { alignCapsule(); return; }
      const active = nav.slice().reverse().find(link => document.getElementById(link.dataset.section).getBoundingClientRect().top <= 180);
      for (const link of nav) {
        if (link === (active || nav[0])) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      alignCapsule();
    }

    addEventListener("scroll", () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(update);
      }
    }, {passive: true});
    update();
    fx();
  }

  function fx() {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    root.classList.add("fx");
    if (navigator.connection?.saveData || navigator.deviceMemory <= 2) root.classList.add("fx-light");
    media.addEventListener("change", event => {
      if (event.matches) root.classList.remove("fx");
    });
    const selectors = "#rating-section,#story-photo,.film-stage,.property-preview,#property-photos,#find-us-section .btn-book,#site-footer,.footer-map";
    const nodes = [...document.querySelectorAll(selectors)];
    let ratingStarted = false;
    const observer = new IntersectionObserver(entries => entries.forEach(({target,isIntersecting}) => {
      target.classList.toggle("fx-visible",isIntersecting);
      if (!isIntersecting) return;
      target.classList.add("fx-revealed");
      if (target.id === "rating-section" && !ratingStarted) {
        ratingStarted = true;
        const number = target.querySelector(".rating-number");
        const final = Number(number.textContent);
        const start = performance.now();
        function count(now) {
          const progress = Math.min(1,(now-start)/900);
          number.textContent = media.matches ? final.toFixed(1) : (progress*final).toFixed(1);
          if (progress < 1 && !media.matches) requestAnimationFrame(count);
        }
        requestAnimationFrame(count);
      }
      if (!target.matches("#site-footer,.film-stage")) observer.unobserve(target);
    }));
    nodes.forEach(node => observer.observe(node));
    setTimeout(() => nodes.forEach(node => node.classList.add("fx-revealed")),2500);
    document.querySelectorAll(".property-preview figure,#property-photos figure").forEach((tile,index) => {
      tile.style.setProperty("--tile-delay", index * 90 + "ms");
    });
    const rooms = document.querySelector("#rooms-preview .room-grid");
    if (rooms) {
      const syncRooms = () => {
        const rect = rooms.getBoundingClientRect();
        const center = (rect.left+rect.right)/2;
        const cards = [...rooms.children];
        const nearest = cards.reduce((a,b) => {
          const distance = card => {
            const box = card.getBoundingClientRect();
            return Math.abs(box.left+box.width/2-center);
          };
          return distance(a) <= distance(b) ? a : b;
        });
        cards.forEach(card => card.classList.toggle("room-centred",card===nearest));
      };
      let pending = false;
      const schedule = () => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; syncRooms(); });
      };
      rooms.addEventListener("scroll",schedule,{passive:true});
      new ResizeObserver(schedule).observe(rooms);
      syncRooms();
    }
    const reels = document.querySelector("#reel-strip");
    if (reels) {
      const progress = document.createElement("div");
      progress.className = "reel-progress";
      progress.setAttribute("aria-hidden","true");
      reels.after(progress);
      let pending = false;
      const sync = () => {
        const distance = reels.scrollWidth-reels.clientWidth;
        progress.style.setProperty("--reel-progress",distance>0 ? reels.scrollLeft/distance : 0);
      };
      reels.addEventListener("scroll",() => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; sync(); });
      },{passive:true});
    }
  }

  if (document.documentElement.dataset.ready === "true") start();
  else document.addEventListener("amani-ready", start, {once: true});
})();
