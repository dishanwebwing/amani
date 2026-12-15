(() => {
  function start() {
    const header = document.querySelector("#site-header");
    const home = document.body.dataset.page === "index.html";
    const nav = [...header.querySelectorAll("[data-section]")];
    let scheduled = false;

    function update() {
      scheduled = false;
      header.classList.toggle("is-floating", scrollY >= 80);
      if (!home) return;
      const active = nav.slice().reverse().find(link => document.getElementById(link.dataset.section).getBoundingClientRect().top <= 180);
      for (const link of nav) {
        if (link === (active || nav[0])) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }

    addEventListener("scroll", () => {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(update);
      }
    }, {passive: true});
    update();
  }

  if (document.documentElement.dataset.ready === "true") start();
  else document.addEventListener("amani-ready", start, {once: true});
})();
