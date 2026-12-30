// Replaces the theme's file of the same name: header menu, color picker, pineapple sign and motion.
(function () {
  var root = document.documentElement;
  var byId = function (id) { return document.getElementById(id); };
  var save = function (key, value) { try { localStorage.setItem(key, value); } catch (e) {} };

  var menu = byId("menu-toggle"), nav = byId("site-nav");
  var paletteButton = byId("palette-button"), palette = byId("palette");

  function showMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
  }
  function showPalette(open) {
    palette.hidden = !open;
    paletteButton.setAttribute("aria-expanded", open);
  }
  function markPalette() {
    palette.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.dataset.palette === root.getAttribute("data-theme"));
    });
  }

  menu.addEventListener("click", function () { showPalette(false); showMenu(!nav.classList.contains("open")); });
  paletteButton.addEventListener("click", function () { showMenu(false); showPalette(palette.hidden); });
  palette.addEventListener("click", function (e) {
    var button = e.target.closest("button");
    if (!button) return;
    root.setAttribute("data-theme", button.dataset.palette);
    save("theme", button.dataset.palette);
    save("theme-picked", "1");
    markPalette();
    if (typeof updateMeta === "function") updateMeta();
  });
  document.addEventListener("click", function (e) {
    if (!palette.contains(e.target) && !paletteButton.contains(e.target)) showPalette(false);
    if (!nav.contains(e.target) && !menu.contains(e.target)) showMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!palette.hidden) { showPalette(false); paletteButton.focus(); }
    if (nav.classList.contains("open")) { showMenu(false); menu.focus(); }
  });
  markPalette();

  var sign = byId("sign"), switcher = byId("appearance-switcher");
  if (sign) sign.addEventListener("click", function () { switcher.click(); });

  new MutationObserver(function () {
    var dark = root.classList.contains("dark");
    if (sign && dark) {
      sign.classList.remove("starting");
      void sign.offsetWidth;
      sign.classList.add("starting");
    }
    var comments = document.querySelector("iframe.giscus-frame");
    if (comments) comments.contentWindow.postMessage(
      { giscus: { setConfig: { theme: dark ? "catppuccin_mocha" : "catppuccin_latte" } } }, "https://giscus.app");
  }).observe(root, { attributes: true, attributeFilter: ["class"] });

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Switch on headings and project pictures as they come into view
  var lights = document.querySelectorAll(".lights, .project");
  if ("IntersectionObserver" in window && !still) {
    var seen = new IntersectionObserver(function (entries) {
      entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, n) {
        e.target.style.setProperty("--n", n);
        e.target.classList.add("on");
        seen.unobserve(e.target);
      });
    }, { threshold: 0.2 });
    lights.forEach(function (el) { seen.observe(el); });
  } else {
    lights.forEach(function (el) { el.classList.add("on"); });
  }

  // Load the activity graph when it comes into view, so the PEME animation isn't missed
  document.querySelectorAll(".activity-graph").forEach(function (box) {
    function show(src) {
      var img = new Image();
      img.alt = box.dataset.alt;
      img.className = "nozoom";
      img.onerror = function () { box.style.aspectRatio = "auto"; box.textContent = "The graph didn't load. My activity is also on my GitHub profile."; };
      img.src = src;
      box.replaceChildren(img);
    }
    function load() {
      if (!still) return show(box.dataset.src);
      // Reduced motion: the same graph without its animation
      fetch(box.dataset.src + "?animate=0").then(function (r) { return r.text(); }).then(function (svg) {
        show(URL.createObjectURL(new Blob([svg.replace(/<animate[^>]*>/g, "")], { type: "image/svg+xml" })));
      }).catch(function () { show(box.dataset.src); });
    }
    if (!("IntersectionObserver" in window)) return load();
    new IntersectionObserver(function (entries, watcher) {
      if (entries.some(function (e) { return e.isIntersecting; })) { watcher.disconnect(); load(); }
    }, { threshold: 0.4 }).observe(box);
  });

  // The lattice glows under the pointer, and the pineapple and icons lean toward it
  var hero = document.querySelector(".hero");
  if (hero && !still) {
    var box = hero.querySelector(".hero-sign"), waiting = false, x, y, touch;
    var within = function (v) { return Math.max(-1, Math.min(1, v)); };
    window.addEventListener("pointermove", function (e) {
      x = e.clientX; y = e.clientY; touch = e.pointerType === "touch";
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(function () {
        waiting = false;
        var h = hero.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (y > h.bottom) return;
        // The lattice starts at the window's left edge, 7rem above the hero
        hero.style.setProperty("--mx", x + "px");
        hero.style.setProperty("--my", y - h.top + 7 * parseFloat(getComputedStyle(root).fontSize) + "px");
        if (touch) return;
        var px = within((x - b.left - b.width / 2) / (innerWidth / 2)), py = within((y - b.top - b.height / 2) / (innerHeight / 2));
        box.style.setProperty("--px", px);
        box.style.setProperty("--py", py);
        box.style.setProperty("--ry", px * 24 + "deg");
        box.style.setProperty("--rx", py * -16 + "deg");
      });
    }, { passive: true });
  }

  // "I make bots", "I make automations"... then the full list stays
  var typed = byId("typed");
  if (typed && !still) {
    var words = JSON.parse(typed.dataset.words).concat(typed.textContent);
    var word = 0, length = 0, deleting = false;
    typed.textContent = "";
    typed.classList.add("typing");
    (function step() {
      var text = words[word], last = word === words.length - 1;
      length += deleting ? -1 : 1;
      typed.textContent = text.slice(0, length);
      if (!deleting && length === text.length) {
        if (last) return setTimeout(function () { typed.classList.remove("typing"); }, 2400);
        deleting = true;
        return setTimeout(step, 1100);
      }
      if (deleting && length === 0) { deleting = false; word++; return setTimeout(step, 250); }
      setTimeout(step, deleting ? 32 : last ? 42 : 75);
    })();
  }
})();
