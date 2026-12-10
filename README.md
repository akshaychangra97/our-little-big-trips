# Our Little Big Trips ✈️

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
