#!/usr/bin/env python3
"""Build Our Little Big Trips — generates index.html + 3 flipbook album pages.

LIGHT hosting: photos and videos are NOT bundled. Every image is hotlinked
from the family's Google Photos albums (lh3.googleusercontent.com) and every
video plays from Google's video streams (=m22 720p, =m18 fallback). The whole
site is just HTML/CSS/JS — a few hundred KB — so it stays fast on GitHub Pages.

To add photos later: add entries to albums_data.json (base pw URL, caption,
video true/false) and re-run this script. build_preview.py makes the
single-file preview from the same data.
"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "albums_data.json")

with open(DATA) as f:
    ALBUMS = json.load(f)

FONTS = ("<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">"
         "<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>"
         "<link rel=\"preconnect\" href=\"https://lh3.googleusercontent.com\">"
         "<link href=\"https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Nunito:wght@400;700;800&family=Playfair+Display:ital,wght@0,600;0,800;1,600&display=swap\" rel=\"stylesheet\">")

def topbar():
    links = "\n    ".join(
        f'<a href="{a["slug"]}.html">{a.get("flag","")} {a.get("nav",a["title"])}</a>' for a in ALBUMS)
    return f"""<header class="topbar">
  <a class="brand" href="index.html">✈️ Our Little <span>Big Trips</span></a>
  <button class="menu-btn" id="menuBtn" aria-label="Open menu" aria-expanded="false">☰</button>
  <nav id="siteNav" aria-label="Trips">
    <button class="menu-close" id="menuClose" aria-label="Close menu">✕</button>
    <a href="index.html">🏠 Home</a>
    {links}
  </nav>
  <div class="nav-overlay" id="navOverlay"></div>
</header>"""

TOPBAR = topbar()

def img(base, w):
    if base.startswith("media/") or base.startswith("cutouts/"):
        return base
    return f"{base}=w{w}"

def cover_of(a, w=700):
    if a.get("cover_file"):
        return a["cover_file"]
    return img(a["cover_base"], w)

def album_json(a, home_href="index.html"):
    photos = [{
        "src": p["file"] if p.get("file") else img(p["base"], 900),
        "thumb": p["thumb"] if p.get("thumb") else img(p["base"], 320),
        "poster": p["file"] if p.get("file") else img(p["base"], 700),
        "caption": p["caption"], "video": p["video"],
        "videoSrc": p["base"] if p["video"] and p.get("base") else None,
    } for p in a["photos"]]
    return json.dumps({
        "title": a["title"], "dates": a["dates"], "cover": cover_of(a, 900),
        "albumUrl": a["albumUrl"], "homeHref": home_href, "photos": photos,
    }, ensure_ascii=False)

def album_page(a):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{a['title']} · Our Little Big Trips · Akshay &amp; Swati</title>
{FONTS}
<link rel="stylesheet" href="style.css">
</head>
<body>
{TOPBAR}
<main class="wrap">
  <div data-flipbook>
  <div class="bookbar">
    <a class="btn ghost" href="index.html">← All trips</a>
    <h2>{a['title']}</h2>
    <span class="meta">{a['dates']} · {len(a['photos'])} photos &amp; clips</span>
    <span class="spacer"></span>
    <div class="toggle">
      <button class="js-book-btn active">📖 Flipbook</button>
      <button class="js-grid-btn">🖼️ All photos</button>
    </div>
    <button class="fs-btn js-fs-btn">⛶ Full screen</button>
  </div>
  <p style="color:var(--ink-soft);margin:4px 0 0">Tap the right edge (or → key) to turn the page, just like a real album. Videos play right here in the book — tap ▶ on any video to watch it.</p>

  <div class="filters">
    <button class="js-filter active" data-filter="all">All · {len(a['photos'])}</button>
    <button class="js-filter" data-filter="photo">📷 Photos · {sum(1 for p in a['photos'] if not p['video'])}</button>
    <button class="js-filter" data-filter="video">🎥 Videos · {sum(1 for p in a['photos'] if p['video'])}</button>
  </div>

  <div class="bookstage js-book-view">
    <div class="book js-book">
      
    </div>
    <div class="controls">
      <button class="ctrl-btn js-prev" aria-label="Previous page">←</button>
      <span class="js-page-no" style="font-weight:800;min-width:130px;text-align:center"></span>
      <button class="ctrl-btn js-next" aria-label="Next page">→</button>
      <span class="dots js-dots"></span>
    </div>
    <p class="hint">Tip: use ← → keys, swipe on your phone, or click the page edges to flip.</p>
  </div>

  <div class="grid js-grid"></div>

  <div class="lightbox js-lightbox">
    <button class="x js-lb-close" aria-label="Close">✕</button>
    <img class="js-lb-img" src="" alt="">
    <video class="js-lb-video" controls preload="metadata" playsinline referrerpolicy="no-referrer" style="display:none"></video>
    <div class="cap js-lb-cap"></div>
    <div class="nav">
      <button class="js-lb-prev">← Prev</button>
      <span class="js-lb-count"></span>
      <button class="js-lb-next">Next →</button>
      <button class="js-lb-book">📖 Open in book</button>
    </div>
  </div>
  <script class="album-data" type="application/json">{album_json(a)}</script>
  </div>
</main>
<footer><a href="{a['albumUrl']}" target="_blank" rel="noopener">{a.get('footer_label','Original album ↗')}</a></footer>
<script src="menu.js"></script>
<script src="page-flip.browser.js"></script>
<script src="book.js"></script>
</body>
</html>
"""

def index_page():
    cards = ""
    for a in ALBUMS:
        cards += f"""<article class="card">
  <div class="cover"><img src="{cover_of(a, 700)}" alt="{a['title']} cover" loading="lazy" decoding="async"><span class="badge">{a['dates']}</span></div>
  <div class="body">
    <h3>{a['title']}</h3>
    <div class="meta">{len(a['photos'])} photos &amp; clips</div>
    <p>{a['blurb']}</p>
    <a class="btn" href="{a['slug']}.html">Open the album →</a>
  </div>
</article>
"""
    total = sum(len(a["photos"]) for a in ALBUMS)
    by_slug = {a["slug"]: a for a in ALBUMS}
    def base(slug, idx):
        return by_slug[slug]["photos"][idx]["base"]
    # polaroids: malaysia #1 (index 1), vietnam #1 (index 1), gopro castle (index 8), malaysia drink (index 13)
    pol = {
        "m1": img(base("malaysia", 1), 500),
        "v2": img(base("vietnam", 1), 500),
        "g23": img(base("gopro", 23), 500),
        "m23": img(base("malaysia", 23), 500),
    }
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Our Little Big Trips · Akshay &amp; Swati</title>
{FONTS}
<link rel="stylesheet" href="style.css">
</head>
<body>
{TOPBAR}
<main>
  <section class="hero wrap">
    <img class="cutout cutout-swati" src="cutouts/swati.png" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <img class="cutout cutout-akshay" src="cutouts/akshay.png" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <img class="cutout cutout-couple" src="cutouts/couple.png" alt="Akshay and Swati cut out from their Malaysia photo" decoding="async">
    <img class="cutout cutout-giraffe" src="cutouts/giraffe-ig.png" alt="Swati feeding the giraffe in Vietnam, cut out" loading="lazy" decoding="async">
    <img class="cutout cutout-castle" src="cutouts/swati-castle.png" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <img class="cutout cutout-tiger" src="cutouts/tiger.png" alt="Swati with the tiger in Pattaya, cut out" loading="lazy" decoding="async">
    <img class="cutout cutout-elephant" src="cutouts/elephant.png" alt="Swati riding an elephant in Krabi, cut out" loading="lazy" decoding="async">
    <span class="kicker">✈️ a travelling memory book</span>
    <h1><span class="w1">Our Little</span><br><span class="w2">Big</span> <span class="w3">Trips</span></h1>
    <p class="sub">Travel memories of <b>Akshay &amp; Swati</b> — five countries, seven albums,
    one tiger, one elephant and one very tall giraffe. Click an album and flip through it like a real photo book.</p>
    <div>
      <a class="btn" href="singapore.html">Start from 2018 →</a>
      <a class="btn gold" href="rajasthan.html">Or the latest: Rajasthan →</a>
    </div>
    <div class="polaroids">
      <div class="polaroid"><div class="tape"></div><img src="{pol['m1']}" alt="Akshay and Swati in Malaysia"><div class="cap">we’re actually here!</div></div>
      <div class="polaroid"><div class="tape"></div><img src="{pol['v2']}" alt="Akshay and Swati in Vietnam"><div class="cap">yellow jacket era</div></div>
      <div class="polaroid"><div class="tape"></div><img src="{pol['g23']}" alt="Swati in front of the fairytale castle"><div class="cap">fairytale day 👑</div></div>
      <div class="polaroid"><div class="tape"></div><img src="{pol['m23']}" alt="Colourful drink at the night market"><div class="cap">tasted as good as it looks</div></div>
    </div>
    <div class="stats">
      <div class="stat"><b>{len(ALBUMS)}</b><span>albums</span></div>
      <div class="stat"><b>{total}</b><span>photos &amp; clips</span></div>
      <div class="stat"><b>5</b><span>countries</span></div>
      <div class="stat"><b>3</b><span>animal besties 🐅🐘🦒</span></div>
    </div>
  </section>

  <section class="section wrap">
    <h2>Pick a trip, flip the pages 📖</h2>
    <p class="lede">Every album opens like a real book — turn the pages, tap any photo to see it big, or switch to “All photos” for the full grid. Videos play right inside the book.</p>
    <div class="cards">
      {cards}
    </div>
  </section>

  <section class="section wrap">
    <div class="note">
      <b>🎥 About the videos:</b> Malaysia &amp; Vietnam clips play right here on the site, streamed from your Google Photos albums — keep those albums shared (“Anyone with the link can view”) and the site keeps working. Singapore, Thailand &amp; Rajasthan photos come from your Instagram posts.
    </div>
  </section>
</main>
<footer>
  <a href="https://www.instagram.com/akshay_changra/" target="_blank" rel="noopener">@akshay_changra ↗</a> ·
  <a href="https://www.instagram.com/swatipatnaik_changra/" target="_blank" rel="noopener">@swatipatnaik_changra ↗</a>
</footer>
<script src="menu.js"></script>
</body>
</html>
"""

def readme():
    return """# Our Little Big Trips ✈️

A fun, scrapbook-style travel memory website for Akshay & Swati —
Malaysia (Dec 3–7, 2025) and Vietnam (Jul 6–12 + GoPro Jun 7–13).

Each album opens as a **real flipbook**: turn the pages with the arrows,
your keyboard (← →), a swipe, or by clicking the page edges. Switch to
**All photos** for a grid view, and tap any photo for a big lightbox view.
Videos play right inside the book and the lightbox.

## How it stays light

Photos and videos are **not** stored in this project. They stream from the
family's Google Photos albums, so the whole website is just HTML, CSS and
JavaScript — a few hundred KB. Keep the three Google Photos albums shared
("Anyone with the link can view") and the pictures keep loading.

## What’s inside

```
index.html        — homepage with the three albums
malaysia.html     — Malaysia flipbook
vietnam.html      — Vietnam flipbook
gopro.html        — Vietnam GoPro flipbook
style.css         — all the luxury scrapbook styling
book.js           — flipbook, grid + lightbox + in-site video
page-flip.browser.js — StPageFlip: the real bending page-curl engine
cutouts/          — homepage die-cut sticker images of Akshay, Swati, giraffe
menu.js           — mobile side menu
build.py          — regenerates the pages from albums_data.json
albums_data.json  — every photo/video: Google Photos URL, caption, type
```

## Publish it free with GitHub Pages

1. On GitHub, create a new repository, e.g. `our-little-big-trips`. (It can be public.)
2. Upload everything in this folder to the repository (drag-and-drop the
   unzipped files on github.com, or `git push` from your computer).
3. Go to **Settings → Pages** → under “Build and deployment”, pick
   **Deploy from a branch**, branch `main`, folder `/ (root)`, and Save.
4. After a minute, your site is live at
   `https://<your-username>.github.io/our-little-big-trips/`

## Add more photos or a new country later

1. Share the new Google Photos album ("Anyone with the link can view").
2. Add the album and its items to `albums_data.json` — each item needs the
   photo's base URL (the `https://lh3.googleusercontent.com/pw/...` part,
   without any `=w...` size at the end), a caption, and `"video": true`
   for video clips.
3. Run `python3 build.py` to regenerate the pages, then commit + push —
   GitHub Pages updates automatically.

Video files never need to be uploaded: a video item plays from Google's
stream (`=m22` 720p with `=m18` fallback), using its poster frame as the
cover image.
"""

def main():
    for a in ALBUMS:
        with open(os.path.join(ROOT, f"{a['slug']}.html"), "w") as f:
            f.write(album_page(a))
        print("wrote", a["slug"] + ".html", "—", len(a["photos"]), "photos")
    with open(os.path.join(ROOT, "index.html"), "w") as f:
        f.write(index_page())
    print("wrote index.html")
    with open(os.path.join(ROOT, "README.md"), "w") as f:
        f.write(readme())
    print("wrote README.md")
    open(os.path.join(ROOT, ".nojekyll"), "w").close()
    print("wrote .nojekyll")

if __name__ == "__main__":
    main()
