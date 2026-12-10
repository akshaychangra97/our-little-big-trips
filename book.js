/* Flipbook engine for Our Little Big Trips.
   Page turning uses StPageFlip (page-flip.browser.js, vendored) so pages
   bend and curl like real paper, with a hard cover. Each [data-flipbook]
   block is its own independent book; grid, lightbox, filters and
   full-screen live alongside it. */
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

    var book = root.querySelector(".js-book");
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

    var pageFlip = null;
    var currentIndex = 0;
    var expectedIndex = null, expectedAt = 0;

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
          /* only give up on a stream that has produced nothing at all;
             a slow start is still a start, and switching restarts buffering */
          if (wantPlay && idx < sources.length - 1 && el.currentTime === 0 && el.readyState < 2) trySource(idx + 1);
        }, 6000);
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
      el.addEventListener("waiting", function () { if (wantPlay && el.currentTime === 0) armTimer(); });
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

    function stickerFor(i) { return STICKERS[i % STICKERS.length]; }
    function tiltFor(i) { return TILTS[i % TILTS.length]; }

    function photoHTML(p, idx) {
      var vid = p.video ? '<span class="vid">▶ video</span>' : "";
      var media;
      if (p.video && p.videoSrc) {
        media =
          '<video controls preload="none" poster="' + esc(p.poster || p.src) + '" playsinline referrerpolicy="no-referrer" data-video-base="' + esc(p.videoSrc) + '"></video>';
      } else {
        media = '<img src="' + esc(p.src) + '" alt="' + esc(p.caption) + '" decoding="async">';
      }
      return (
        '<div class="photo-frame" style="--tilt:' + tiltFor(idx) + '">' +
          '<div class="tape"></div>' + vid + media +
          '<div class="cap">' + esc(p.caption) + '</div>' +
        '</div>' +
        '<div class="sticker" style="top:16px;right:18px">' + stickerFor(idx) + '</div>'
      );
    }
    function coverHTML() {
      return (
        '<div class="coverpage">' +
          '<img src="' + esc(ALBUM.cover) + '" alt="' + esc(ALBUM.title) + ' cover" decoding="async">' +
          '<div class="big">' + esc(ALBUM.title) + '</div>' +
          '<div class="dates">' + esc(ALBUM.dates) + ' · ' + ALBUM.photos.length + ' photos &amp; clips</div>' +
          '<div class="open">open me — flip the pages →</div>' +
        '</div>'
      );
    }
    function endHTML() {
      return (
        '<div class="endpage">' +
          '<div style="font-size:44px">💛</div>' +
          '<div class="big">That\'s all for now!</div>' +
          '<p class="caveat" style="font-size:27px;margin:10px 0 18px;color:var(--ink-soft)">More trips, more pages — coming soon.</p>' +
          '<a class="btn gold" href="' + esc(ALBUM.homeHref || "index.html") + '">← Back to all trips</a>' +
        '</div>'
      );
    }
    function pageContent(page, pageIdx) {
      if (page.type === "cover") return coverHTML();
      if (page.type === "end") return endHTML();
      return '<div class="page-inner">' + photoHTML(page.photo, pageIdx) +
        '<div class="pageno">' + (pageIdx + 1) + ' / ' + pages.length + '</div></div>';
    }

    /* Build one shell per page; fill content only near the current spread
       so 300 photos never load at once. */
    var pageEls = pages.map(function (page, i) {
      var el = document.createElement("div");
      el.className = "page";
      if (page.type === "cover" || page.type === "end") el.setAttribute("data-density", "hard");
      el.dataset.pageIdx = i;
      book.appendChild(el);
      return el;
    });
    function fillPage(i) {
      if (i < 0 || i >= pages.length) return;
      var el = pageEls[i];
      if (el.dataset.filled) return;
      el.dataset.filled = "1";
      el.innerHTML = pageContent(pages[i], i);
    }
    function fillWindow(center) {
      for (var i = center - 6; i <= center + 7; i++) fillPage(i);
    }

    function isPortrait() {
      if (pageFlip && pageFlip.getOrientation) {
        try { return pageFlip.getOrientation() === "portrait"; } catch (e) { /* fall through */ }
      }
      return window.matchMedia ? window.matchMedia("(max-width: 760px)").matches : false;
    }
    function visiblePages() {
      if (isPortrait() || currentIndex === 0 || currentIndex >= pages.length - 1) return [currentIndex];
      return [currentIndex, currentIndex + 1];
    }
    function activateVideos() {
      var vis = visiblePages();
      /* visible pages get a ready player; the next spread preloads metadata */
      var warm = vis.concat([currentIndex + 2, currentIndex + 3]);
      warm.forEach(function (i) {
        if (i < 0 || i >= pages.length) return;
        var v = pageEls[i].querySelector("video");
        if (v && !v._videoCtl) setupVideo(v);
      });
      root.querySelectorAll(".js-book video").forEach(function (v) {
        var holder = v.closest(".page");
        var idx = holder ? Number(holder.dataset.pageIdx) : -1;
        if (vis.indexOf(idx) === -1 && !v.paused) v.pause();
      });
    }
    function updateLabel() {
      var total = pages.length;
      if (isPortrait()) {
        pageNoEl.textContent = "Page " + (currentIndex + 1) + " of " + total;
      } else if (currentIndex === 0) {
        pageNoEl.textContent = "Cover";
      } else if (currentIndex >= total - 1) {
        pageNoEl.textContent = "The end";
      } else {
        pageNoEl.textContent = "Pages " + (currentIndex + 1) + "–" + Math.min(currentIndex + 2, total) + " of " + total;
      }
      prevBtn.disabled = currentIndex <= 0;
      nextBtn.disabled = currentIndex >= total - 1;
    }
    function syncState(e) {
      var libIdx = null;
      if (e && typeof e.data === "number") libIdx = e.data;
      else if (pageFlip && pageFlip.getCurrentPageIndex) {
        try { libIdx = pageFlip.getCurrentPageIndex(); } catch (err) { libIdx = null; }
      }
      if (libIdx !== null) {
        if (expectedIndex !== null && libIdx !== expectedIndex && Date.now() - expectedAt < 1400) {
          /* stale event from our own flip animation: keep the optimistic page */
        } else {
          currentIndex = libIdx;
          expectedIndex = null;
        }
      }
      fillWindow(currentIndex);
      activateVideos();
      updateLabel();
    }
    function expectPage(i) { expectedIndex = i; expectedAt = Date.now(); }
    function syncSoon() { setTimeout(syncState, 1250); }

    function flipNext() {
      pauseAllVideos();
      var step = (isPortrait() || currentIndex === 0) ? 1 : 2;
      currentIndex = Math.min(currentIndex + step, pages.length - 1);
      expectPage(currentIndex);
      fillWindow(currentIndex);
      activateVideos();
      updateLabel();
      if (pageFlip) pageFlip.flipNext();
      syncSoon();
    }
    function flipPrev() {
      pauseAllVideos();
      var step = (isPortrait() || currentIndex === 1) ? 1 : 2;
      currentIndex = Math.max(currentIndex - step, 0);
      expectPage(currentIndex);
      fillWindow(currentIndex);
      activateVideos();
      updateLabel();
      if (pageFlip) pageFlip.flipPrev();
      syncSoon();
    }
    function goToPage(i) {
      pauseAllVideos();
      currentIndex = Math.max(0, Math.min(pages.length - 1, i));
      expectPage(currentIndex);
      fillWindow(currentIndex);
      activateVideos();
      updateLabel();
      if (pageFlip) {
        try { pageFlip.flip(currentIndex); } catch (e) { /* state already set */ }
      }
      syncSoon();
    }

    /* grid */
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
      if (!on) {
        /* back to the book: reset the filter pill so it never lies */
        root.querySelectorAll(".js-filter").forEach(function (b) {
          b.classList.toggle("active", b.dataset.filter === "all");
        });
        grid.querySelectorAll("figure").forEach(function (fig) { fig.style.display = ""; });
      }
    }
    gridBtn.addEventListener("click", function () { showGrid(true); });
    bookBtn.addEventListener("click", function () { showGrid(false); });

    /* lightbox */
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
      goToPage(idx + 1); /* +1 for the cover page */
    });
    root.querySelector(".js-lb-close").addEventListener("click", closeLb);
    root.querySelector(".js-lb-prev").addEventListener("click", function () { lbStep(-1); });
    root.querySelector(".js-lb-next").addEventListener("click", function () { lbStep(1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });

    nextBtn.addEventListener("click", flipNext);
    prevBtn.addEventListener("click", flipPrev);
    /* tapping the page edges turns the page; taps on a video never do */
    book.addEventListener("click", function (e) {
      if (e.target.closest("video, button, a")) return;
      var r = book.getBoundingClientRect();
      if (!r.width) return;
      var x = e.clientX - r.left;
      if (x > r.width * 0.82) flipNext();
      else if (x < r.width * 0.18) flipPrev();
    });

    /* full screen: the button toggles the whole flipbook block. Browsers
       without element fullscreen (e.g. iPhone Safari) get a fixed overlay. */
    var fsBtn = root.querySelector(".js-fs-btn");
    function fsIsOn() {
      return document.fullscreenElement === root || root.classList.contains("fs-fallback");
    }
    function updateFsBtn() { if (fsBtn) fsBtn.textContent = fsIsOn() ? "✕ Exit full screen" : "⛶ Full screen"; }
    function refreshBook() {
      if (pageFlip && pageFlip.update) {
        setTimeout(function () { try { pageFlip.update(); } catch (e) {} syncState(); }, 80);
      }
    }
    function toggleFs() {
      if (document.fullscreenElement) { document.exitFullscreen().catch(function () {}); }
      else if (root.classList.contains("fs-fallback")) { root.classList.remove("fs-fallback"); document.body.style.overflow = ""; }
      else if (root.requestFullscreen) {
        var pr = root.requestFullscreen();
        if (pr && pr.catch) pr.catch(function () { root.classList.add("fs-fallback"); document.body.style.overflow = "hidden"; refreshBook(); });
      } else { root.classList.add("fs-fallback"); document.body.style.overflow = "hidden"; }
      updateFsBtn();
      refreshBook();
    }
    if (fsBtn) fsBtn.addEventListener("click", toggleFs);
    document.addEventListener("fullscreenchange", function () { updateFsBtn(); refreshBook(); });

    root.addEventListener("pointerdown", function () { window.__activeBook = api; });
    var api = { next: flipNext, prev: flipPrev, lb: lb, closeLb: closeLb, lbStep: lbStep, toggleFs: toggleFs };

    var rT;
    window.addEventListener("resize", function () {
      clearTimeout(rT);
      rT = setTimeout(refreshBook, 200);
    });

    /* start the real page-curl engine */
    fillWindow(0);
    updateLabel();
    try {
      if (window.St && window.St.PageFlip) {
        pageFlip = new window.St.PageFlip(book, {
          width: 490, height: 610, size: "stretch",
          minWidth: 300, maxWidth: 490, minHeight: 420, maxHeight: 610,
          showCover: true, usePortrait: true, flippingTime: 1100,
          maxShadowOpacity: 0.5, drawShadow: true,
          disableFlipByClick: true, mobileScrollSupport: true, swipeDistance: 30
        });
        pageFlip.loadFromHTML(pageEls);
        pageFlip.on("flip", syncState);
        pageFlip.on("changeOrientation", syncState);
        syncState();
      }
    } catch (err) {
      pageFlip = null;
      if (window.console) console.error("page-flip failed to start:", err);
    }
    if (dotsEl) dotsEl.innerHTML = "";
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
