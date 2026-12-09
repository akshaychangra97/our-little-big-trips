/* Mobile side menu for Our Little Big Trips. Tiny, no dependencies. */
(function () {
  var btn = document.getElementById("menuBtn");
  var nav = document.getElementById("siteNav");
  var overlay = document.getElementById("navOverlay");
  var close = document.getElementById("menuClose");
  if (!btn || !nav) return;
  function open() {
    nav.classList.add("open");
    if (overlay) overlay.classList.add("on");
    btn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }
  function shut() {
    nav.classList.remove("open");
    if (overlay) overlay.classList.remove("on");
    btn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }
  btn.addEventListener("click", open);
  if (close) close.addEventListener("click", shut);
  if (overlay) overlay.addEventListener("click", shut);
  nav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", shut); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
})();
