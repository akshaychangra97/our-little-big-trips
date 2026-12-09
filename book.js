/* Flipbook engine for Our Little Big Trips. Vanilla JS, no dependencies.
   Works for one album per page, or several on one page: each
   [data-flipbook] block is its own independent book. */
(function () {
  var STICKERS = ["✈️", "🍜", "🌺", "🐘", "🏰", "🌴", "📸", "🧋", "🌊", "🍦", "🎡", "💛"];
  var TILTS = ["-1.2deg", "1.1deg", "-0.6deg", "0.9deg"];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function initFlipbook(root, ALBUM) {
    var pages = [{ type: "cover" }];
    ALBUM.photos.forEach(function (p) { pages.push({ type: "photo", photo: p }); });
    pages.push({ type: "end" });

    var isSingle = function () { return window.matchMedia ? window.matchMedia("(max-width: 760px)").matches : false; };
    var perSpread = function () { return isSingle() ? 1 : 2; };
    var spreadCount = function () { return Math.ceil(pages.length / perSpread()); };
    var spread = 0;
    var animating = false;

    var book = root.querySelector(".js-book");
    var spreadEl = root.querySelector(".js-spread");
    var pageNoEl = root.querySelector(".js-page-no");
    var prevBtn = root.querySelector(".js-prev");
    var nextBtn = root.querySelector(".js-next");
    var dotsEl = root.querySelector(".js-dots");
    var grid = root.querySelector(".js-grid");
    var bookView = root.querySelector(".js-book-view");
    var gridBtn = root.querySelector(".js-grid-btn");
    var bookBtn = root.querySelector(".js-book-btn");
    var lb = root.querySelector(".js-lightbox");
    var lbImg = root.querySelector(".js-lb-img");
    var lbVideo = root.querySelector(".js-lb-video");
    var lbCap = root.querySelector(".js-lb-cap");
    var lbCount = root.querySelector(".js-lb-count");
    var lbIdx = 0;

    function pauseAllVideos() {
      root.querySelectorAll("video").forEach(function (v) { v.pause(); });
    }

    /* Smart video loader. Google's light 720p stream (=m22) is tried first;
       if it errors or stalls, the player quietly switches to the reliable
       download stream (=dv, original quality), then to 360p (=m18). */
    function setupVideo(el) {
      if (!el) return;
      if (el._videoCtl) { el._videoCtl.reset(el.getAttribute("data-video-base")); return; }
      var sources = [], idx = 0, timer = null, wantPlay = false, switching = false;
      function armTimer() {
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (wantPlay && idx < sources.length - 1 && (el.paused || el.readyState < 3)) trySource(idx + 1);
        }, 4000);
      }
      function trySource(i) {
        idx = i; switching = true;
        el.src = sources[i];
        el.load();
        if (wantPlay) {
          var p = el.play();
          if (p && p.catch) p.catch(function () {});
          armTimer();
        }
        setTimeout(function () { switching = false; }, 80);
      }
      el.addEventListener("error", function () {
        if (idx < sources.length - 1) trySource(idx + 1);
      });
      el.addEventListener("play", function () { wantPlay = true; armTimer(); });
      el.addEventListener("playing", function () { clearTimeout(timer); });
      el.addEventListener("waiting", function () { if (wantPlay) armTimer(); });
      el.addEventListener("pause", function () {
        if (!switching && !el.ended) { wantPlay = false; clearTimeout(timer); }
      });
      el._videoCtl = {
        reset: function (base) {
          if (!base) return;
          sources = [base + "=m22", base + "=dv", base + "=m18"];
          wantPlay = false; clearTimeout(timer);
          trySource(0);
        }
      };
      el._videoCtl.reset(el.getAttribute("data-video-base"));
    }

    /* Preload the neighbouring spreads' photos so page turns feel instant. */
    var preloaded = {};
    function preloadAround() {
      var n = perSpread();
      [spread - 1, spread + 1].forEach(function (s) {
        if (s < 0 || s >= spreadCount()) return;
        for (var k = 0; k < n; k++) {
          var page = pages[s * n + k];
          if (!page || !page.photo) continue;
          var url = page.photo.video ? (page.photo.poster || page.photo.src) : page.photo.src;
          if (url && !preloaded[url]) { preloaded[url] = true; new Image().src = url; }
        }
      });
    }

    function stickerFor(i) { return STICKERS[i % STICKERS.length]; }
    function tiltFor(i) { return TILTS[i % TILTS.length]; }

    function photoHTML(p, idx) {
      var vid = p.video ? '<span class="vid">▶ video</span>' : "";
      var media;
      if (p.video && p.videoSrc) {
        media =
          '<video controls preload="metadata" poster="' + esc(p.poster || p.src) + '" playsinline referrerpolicy="no-referrer" data-video-base="' + esc(p.videoSrc) + '"></video>';
      } else {
        media = '<img src="' + esc(p.src) + '" alt="' + esc(p.caption) + '" decoding="async">';
      }
      return (
        '<div class="photo-frame" style="--tilt:' + tiltFor(idx) + '">' +
          '<div class="tape"></div>' + vid + media +
          '<div class="cap">' + esc(p.caption) + '</div>' +
        '</div>' +
        '<div class="sticker" style="top:14px;right:16px">' + stickerFor(idx) + '</div>'
      );
    }
    function coverHTML() {
      return (
        '<div class="coverpage">' +
          '<div class="tape" style="position:relative;top:0;display:block;margin:0 auto 14px"></div>' +
          '<img src="' + esc(ALBUM.cover) + '" alt="' + esc(ALBUM.title) + ' cover">' +
          '<div class="big">' + esc(ALBUM.title) + '</div>' +
          '<div class="dates">' + esc(ALBUM.dates) + ' · ' + ALBUM.photos.length + ' photos &amp; clips</div>' +
          '<div class="caveat" style="font-size:26px;margin-top:10px">open me — flip the pages →</div>' +
        '</div>'
      );
    }
    function endHTML() {
      return (
        '<div class="endpage">' +
          '<div style="font-size:44px">💛</div>' +
          '<div class="big">That\'s all for now!</div>' +
          '<p class="caveat" style="font-size:26px;margin:8px 0">More trips, more pages — coming soon.</p>' +
          '<a class="btn teal" href="' + esc(ALBUM.homeHref || "index.html") + '">← Back to all trips</a>' +
        '</div>'
      );
    }
    function pageHTML(page, pageIdx) {
      if (page.type === "cover") return coverHTML();
      if (page.type === "end") return endHTML();
      return photoHTML(page.photo, pageIdx);
    }
    function pageShell(page, pageIdx, side) {
      return (
        '<div class="page ' + side + '" data-page="' + pageIdx + '">' +
          pageHTML(page, pageIdx) +
          '<div class="pageno">' + (pageIdx + 1) + ' / ' + pages.length + '</div>' +
        '</div>'
      );
    }

    function render() {
      var n = perSpread();
      var start = spread * n;
      var html = "";
      if (n === 1) {
        html = pageShell(pages[start], start, "left");
        book.classList.add("single");
      } else {
        book.classList.remove("single");
        html = pageShell(pages[start], start, "left");
        if (pages[start + 1]) html += pageShell(pages[start + 1], start + 1, "right");
        else html += '<div class="page right"></div>';
      }
      spreadEl.innerHTML = html;
      spreadEl.querySelectorAll("video").forEach(setupVideo);
      preloadAround();
      var total = spreadCount();
      pageNoEl.textContent = n === 1
        ? "Page " + (start + 1) + " of " + pages.length
        : "Spread " + (spread + 1) + " of " + total;
      prevBtn.disabled = spread === 0;
      nextBtn.disabled = spread >= total - 1;
      dotsEl.innerHTML = "";
      if (total <= 24) {
        for (var i = 0; i < total; i++) {
          (function (i) {
            var d = document.createElement("i");
            if (i === spread) d.className = "on";
            d.title = "Go to spread " + (i + 1);
            d.addEventListener("click", function () { goTo(i); });
            dotsEl.appendChild(d);
          })(i);
        }
      }
    }

    function leafEl(frontHTML, backHTML) {
      var leaf = document.createElement("div");
      leaf.className = "leaf";
      leaf.innerHTML =
        '<div class="face front">' + frontHTML + '</div>' +
        '<div class="face back">' + backHTML + '</div>';
      return leaf;
    }

    function flipNext() {
      if (animating || spread >= spreadCount() - 1) return;
      pauseAllVideos();
      if (isSingle()) { spread++; fadeTo(); return; }
      animating = true;
      var start = spread * 2;
      var leaf = leafEl(pageHTML(pages[start + 1], start + 1), pageHTML(pages[start + 2], start + 2));
      book.appendChild(leaf);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { leaf.classList.add("flip"); });
      });
      leaf.addEventListener("transitionend", function h() {
        leaf.removeEventListener("transitionend", h);
        spread++; render(); leaf.remove(); animating = false;
      });
    }
    function flipPrev() {
      if (animating || spread === 0) return;
      pauseAllVideos();
      if (isSingle()) { spread--; fadeTo(); return; }
      animating = true;
      var start = spread * 2;
      var leaf = leafEl(pageHTML(pages[start - 1], start - 1), pageHTML(pages[start], start));
      leaf.style.transition = "none";
      leaf.style.transform = "rotateY(-180deg)";
      book.appendChild(leaf);
      void leaf.offsetWidth;
      leaf.style.transition = "";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { leaf.style.transform = "rotateY(0deg)"; });
      });
      leaf.addEventListener("transitionend", function h() {
        leaf.removeEventListener("transitionend", h);
        spread--; render(); leaf.remove(); animating = false;
      });
    }
    function fadeTo() {
      spreadEl.style.animation = "none";
      void spreadEl.offsetWidth;
      spreadEl.style.animation = "pageIn .45s ease";
      render();
    }
    function goTo(i) {
      if (animating) return;
      pauseAllVideos();
      spread = Math.max(0, Math.min(spreadCount() - 1, i));
      fadeTo();
    }

    ALBUM.photos.forEach(function (p, i) {
      var f = document.createElement("figure");
      f.dataset.kind = p.video ? "video" : "photo";
      f.innerHTML =
        (p.video ? '<span class="vid">▶ video</span>' : "") +
        '<img src="' + esc(p.thumb || p.src) + '" alt="' + esc(p.caption) + '" loading="lazy" decoding="async">' +
        "<figcaption>" + esc(p.caption) + "</figcaption>";
      f.addEventListener("click", function () { openLightbox(i); });
      grid.appendChild(f);
    });
    /* grid filter: all / photos / videos */
    root.querySelectorAll(".js-filter").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showGrid(true);
        root.querySelectorAll(".js-filter").forEach(function (b) { b.classList.toggle("active", b === btn); });
        var kind = btn.dataset.filter;
        grid.querySelectorAll("figure").forEach(function (fig) {
          fig.style.display = (kind === "all" || fig.dataset.kind === kind) ? "" : "none";
        });
      });
    });
    function showGrid(on) {
      if (on) pauseAllVideos();
      grid.classList.toggle("on", on);
      bookView.style.display = on ? "none" : "flex";
      gridBtn.classList.toggle("active", on);
      bookBtn.classList.toggle("active", !on);
    }
    gridBtn.addEventListener("click", function () { showGrid(true); });
    bookBtn.addEventListener("click", function () { showGrid(false); });

    function openLightbox(i) { lbIdx = i; showLb(); lb.classList.add("on"); }
    function showLb() {
      var p = ALBUM.photos[lbIdx];
      if (p.video && p.videoSrc && lbVideo) {
        lbImg.style.display = "none";
        lbVideo.style.display = "block";
        lbVideo.poster = p.poster || p.src;
        lbVideo.setAttribute("data-video-base", p.videoSrc);
        setupVideo(lbVideo);
      } else {
        if (lbVideo) { lbVideo.pause(); lbVideo.style.display = "none"; }
        lbImg.style.display = "block";
        lbImg.src = p.src; lbImg.alt = p.caption;
      }
      lbCap.textContent = p.caption + (p.video ? "  ▶ video — tap to play" : "");
      lbCount.textContent = (lbIdx + 1) + " / " + ALBUM.photos.length;
    }
    function closeLb() { if (lbVideo) lbVideo.pause(); lb.classList.remove("on"); }
    function lbStep(d) {
      lbIdx = (lbIdx + d + ALBUM.photos.length) % ALBUM.photos.length; showLb();
    }
    root.querySelector(".js-lb-book").addEventListener("click", function () {
      var idx = lbIdx;
      closeLb();
      showGrid(false);
      goTo(Math.floor((idx + 1) / perSpread()));
    });
    root.querySelector(".js-lb-close").addEventListener("click", closeLb);
    root.querySelector(".js-lb-prev").addEventListener("click", function () { lbStep(-1); });
    root.querySelector(".js-lb-next").addEventListener("click", function () { lbStep(1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });

    nextBtn.addEventListener("click", flipNext);
    prevBtn.addEventListener("click", flipPrev);
    /* full screen: the button toggles the whole flipbook block. Browsers
       without element fullscreen (e.g. iPhone Safari) get a fixed overlay. */
    var fsBtn = root.querySelector(".js-fs-btn");
    function fsIsOn() {
      return document.fullscreenElement === root || root.classList.contains("fs-fallback");
    }
    function updateFsBtn() { if (fsBtn) fsBtn.textContent = fsIsOn() ? "✕ Exit full screen" : "⛶ Full screen"; }
    function toggleFs() {
      if (document.fullscreenElement) { document.exitFullscreen().catch(function () {}); }
      else if (root.classList.contains("fs-fallback")) { root.classList.remove("fs-fallback"); document.body.style.overflow = ""; }
      else if (root.requestFullscreen) {
        var pr = root.requestFullscreen();
        if (pr && pr.catch) pr.catch(function () { root.classList.add("fs-fallback"); document.body.style.overflow = "hidden"; });
      } else { root.classList.add("fs-fallback"); document.body.style.overflow = "hidden"; }
      updateFsBtn();
    }
    if (fsBtn) fsBtn.addEventListener("click", toggleFs);
    document.addEventListener("fullscreenchange", updateFsBtn);

    root.addEventListener("pointerdown", function () { window.__activeBook = api; });
    var api = { next: flipNext, prev: flipPrev, lb: lb, closeLb: closeLb, lbStep: lbStep, toggleFs: toggleFs };
    var touchX = null;
    book.addEventListener("touchstart", function (e) {
      /* a touch that starts on a video belongs to the video, not to page-flip */
      if (e.target.closest("video")) { touchX = null; return; }
      touchX = e.changedTouches[0].clientX;
    }, { passive: true });
    book.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (dx < -50) flipNext();
      if (dx > 50) flipPrev();
      touchX = null;
    }, { passive: true });
    spreadEl.addEventListener("click", function (e) {
      /* taps on a video (its controls included) must not turn the page */
      if (e.target.closest("video")) return;
      var r = book.getBoundingClientRect();
      var x = e.clientX - r.left;
      if (isSingle()) { if (x > r.width * 0.72) flipNext(); else if (x < r.width * 0.28) flipPrev(); return; }
      if (x > r.width * 0.82) flipNext();
      else if (x < r.width * 0.18) flipPrev();
    });
    var rT;
    window.addEventListener("resize", function () {
      clearTimeout(rT);
      rT = setTimeout(function () { spread = Math.min(spread, spreadCount() - 1); render(); }, 200);
    });

    render();
    return api;
  }

  /* one shared keyboard handler: arrows drive the last-touched book */
  document.addEventListener("keydown", function (e) {
    var active = window.__activeBook;
    if (!active) {
      var first = document.querySelector("[data-flipbook]");
      if (!first || !first.__book) return;
      active = first.__book;
    }
    if (active.lb.classList.contains("on")) {
      if (e.key === "Escape") active.closeLb();
      if (e.key === "ArrowRight") active.lbStep(1);
      if (e.key === "ArrowLeft") active.lbStep(-1);
      return;
    }
    if ((e.key === "f" || e.key === "F") && active.toggleFs) { active.toggleFs(); return; }
    if (e.key === "ArrowRight") active.next();
    if (e.key === "ArrowLeft") active.prev();
  });

  document.querySelectorAll("[data-flipbook]").forEach(function (root) {
    var dataEl = root.querySelector(".album-data");
    if (!dataEl) return;
    try {
      root.__book = initFlipbook(root, JSON.parse(dataEl.textContent));
    } catch (err) {
      /* leave the book empty rather than breaking the rest of the page */
      if (window.console) console.error("flipbook failed:", err);
    }
  });
})();
