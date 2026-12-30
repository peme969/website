// Replaces the theme's file of the same name: header menu, color picker and pineapple sign.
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
})();
