# My Scrapbook

A lightweight, framework-free personal scrapbook site. Pure HTML, CSS, and JS.

## File structure

```
index.html          — page structure
style.css           — all styling, colors, type, layout, dark mode
script.js           — gallery building, search/filters, lightbox, toggles
photos-data.js       — ⭐ the only file you need to edit to add memories
assets/
  photos/           — your images live here
  music/            — optional rain.mp3 / ambient.mp3 (see below)
  textures/         — the subtle paper grain texture
```

## Making uploads public (visible to every visitor, not just you)

By default, "Add a memory" only saves to *your own browser* — nobody else
visiting your live site sees it, since a plain HTML/CSS/JS site has no
server. If you want other visitors to actually add photos everyone can
see, open **`backend-config.js`** — it has full step-by-step instructions
for connecting a free Supabase project (a hosted database + file bucket,
no server code for you to write). Once you flip `enabled: true` in that
file, "Add a memory" starts uploading for everyone instead of just you.

This is genuinely optional — skip it and the site works exactly as
described below.

## Adding a memory online, right in the browser

Click **"+ Add a memory"** above the gallery. Pick a photo from your device,
add a caption, month, and year, and it appears in the gallery immediately.

A couple of honest notes about how this works, since there's no server:

- The photo is resized down and saved in **this browser's local storage**,
  so it's still there next time you open the site on the same device and
  browser — but it isn't uploaded anywhere, and other visitors (or you, on
  a different device) won't see it. This is best thought of as "my private
  copy on my laptop," not a shared album.
- Browsers cap local storage at a few megabytes per site, so this is meant
  for adding a handful of photos here and there, not hundreds. Each
  uploaded photo shows a small × in its corner (on hover) if you want to
  remove it later.
- If you want photos that are permanent, shared with everyone who visits
  the site, and not limited by browser storage, add them the file-based
  way below instead.

## Adding a new memory the file-based way (permanent, for everyone)

1. Drop your image into `assets/photos/`.
2. Open `photos-data.js` and duplicate one of the objects in the `PHOTOS`
   array, e.g.:

   ```js
   {
     src: "assets/photos/my-new-photo.jpg",
     caption: "the walk after the rain stopped",
     year: "2025",
     month: "April",
     favorite: false
   }
   ```

3. Save. The gallery, the search index, the year/month filters, and the
   Favorites section all rebuild themselves automatically — no other
   code needs to change.

The sample photos included (`memory-01.jpg` … `memory-08.jpg`) are
generated placeholder textures so the layout has something warm to show
out of the box. Swap them for your own photos whenever you're ready.

## Optional audio

The rain toggle and music button both look for files that aren't
included by default (audio is large and personal — better for you to
choose your own):

- `assets/music/rain.mp3` — a soft rain loop
- `assets/music/ambient.mp3` — background music

If those files aren't present, the buttons still work gracefully: the
visual rain animation plays with no sound, and the music button will
just let you know a file is missing. Add your own `.mp3` with those
exact filenames to enable sound.

## Customizing the look

Almost everything visual is controlled by CSS custom properties at the
top of `style.css` (`:root { ... }` and `html.dark { ... }`) — colors,
fonts, spacing, and radius all live there, so re-theming rarely means
touching more than a few lines.
