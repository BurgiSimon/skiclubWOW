# Skiclub Kestenholz – Website

> **Mir fahre Ski. Meischtens.**

The website of the Skiclub Kestenholz: 18 friends from Chestehouz, founded 2023, more fun than ambition.
Built with Vue 3 + Vite + Bun, deployed to GitHub Pages.

**Live:** https://skiclubkestenholz.ch/

## «Die Abfahrt»

The page is one ski day and one descent: it starts on the summit at dawn (2255 m) and ends in Chestehouz
at night (450 m). A village without a single ski lift presents itself with everything a Swiss ski resort
has – trail map, piste signs, LED boards, day passes. The altimeter in the header counts down while you scroll.

| Section | Content |
| --- | --- |
| **Hero** | The summit at first light in 3D, «Mir fahre Ski. *meischtens.*», the next event on an LED board |
| **Pistenbericht** | Our banner from the sports ground as an LED ticker with today's snow report (0 cm) |
| **Über uns** | Who we are, the resort's operating data (incl. *0 ski lifts*) and our four «disciplines» |
| **Agenda** | A 3D trail map: every event is a run, rated by piste colour, with a day pass next to it. Filters, calendar subscription, `.ics` export, sharing. Past events move to «Rückblick» with an «entwertet» stamp |
| **Heimspiel** | «Kei Lift? Kei Problem.» – the powder day in Kestenholz (Jan 2026) and the «Halber Skilift» with a working control panel |
| **Gründer** | The founders' photo, a chairlift with all 18 members (one seat is free) and the chronicle |
| **Rennen** | «Die Talabfahrt» – a playable downhill run from 2255 m to the village, a new slope every day |
| **Galerie** | The photo wall, a lightbox (keyboard, swipe, pinch) and the «Diaabend», a slide show with projector |
| **Mitmachen** | Fill in your own ski pass for seat no. 19, save or share it, and send the application via Instagram |
| **Footer** | Chestehouz by night, with a snow groomer at work |

Hidden extras: the ❄ button in the header turns on the «Schneekanone» (the snow stays lying – plough it with
the pointer), and typing <kbd>s</kbd><kbd>k</kbd><kbd>i</kbd> (or clicking the boot in the footer) sends the boot down the page.

## Development

```sh
bun install        # install dependencies
bun dev            # dev server with hot reload
bun run build      # production build into dist/ (first run a few minutes: photos are converted)
bun preview        # serve the production build locally
bun test           # unit tests (dates, calendar, game, data, trail map)
bun lint           # oxlint + eslint, fixes what it can
bun format         # prettier
bun run check      # what CI runs: lint, tests, build, and a check of the finished dist/
```

## Editing content

Almost all texts and dates live in three small files – no component code needs to change.

| File | What |
| --- | --- |
| `src/data/club.js` | Club facts (members, founded, season …), **contact e-mail / Instagram** (`skiclub_kestenholz`), chronicle, polaroid captions |
| `src/data/events.js` | The agenda. Dates are `YYYY-MM-DD`. Everything else follows by itself: next event, countdown, trail map, calendar feed, search engine data, «entwertet» stamp |
| `src/data/photos.js` | The gallery (file, category, alt text, caption). The photo wall arranges itself |

Titles and descriptions for search engines and link previews are generated from the same data
(`build/meta.js`). `public/og-image.jpg` is the picture for link previews; its alt text is in `build/site.js`.

**After a GV:** update `events.js` and `season`/`members` in `club.js`. The trail map has room for seven
runs: upcoming events come first, past ones get what is left. The others still get a day pass, just no run.
Entries of the `chronicle` with a `date` count as done from that day on.

**Contact:** «Mitmachen» uses the first channel that is set in `contact`: e-mail (`mailto:` with the filled-in
text), then Instagram (the text is copied, then the profile opens), otherwise it only copies the text.

**Adding a photo:** put the `.jpg` into `src/assets/photos/` and add an entry to `gallery` in
`src/data/photos.js`. At build time [vite-imagetools](https://github.com/JonasKruckenberg/imagetools)
creates AVIF/WebP versions in five sizes plus a blurred placeholder, and strips EXIF/GPS data.
The order of the entries is the order of the «Diaabend» and decides how large a photo gets on the wall.

**Videos** live in `src/assets/media/` (MP4/H.264 + WebM/VP9 fallback, muted, without metadata;
the `*-poster.jpg` stills are converted to WebP at build time).
In `halber-skilift.mp4` the car's licence plate is blurred frame by frame – keep it that way if
the clip is ever re-cut from the original.
They were cut from the original clips with ffmpeg, e.g.:

```sh
ffmpeg -i input.mov -an -vf "fps=30,scale=540:-2" -c:v libx264 -crf 27 -movflags +faststart -map_metadata -1 out.mp4
```

**Time travel:** add `?heute=2027-03-07` to the URL to see the site as it would look on that day
(countdowns, next event, stamped past events, that day's race course).

## Deploying to GitHub Pages

The workflow `.github/workflows/deploy.yml` checks the site (lint, tests, build, `check:dist`) on every pull
request and publishes `dist/` on every push to `main`. It also runs every Monday morning, so past events leave the
search results and link previews by themselves. GitHub pauses that schedule after 60 days without a commit;
«Enable workflow» in the *Actions* tab turns it on again.

One-time setup in the repository: **Settings → Pages → Build and deployment → Source: «GitHub
Actions»**. After that, merge to `main` (or run the workflow manually under *Actions*).

The site runs on the custom domain **skiclubkestenholz.ch**, set under **Settings → Pages → Custom
domain**. Tick «Enforce HTTPS» there too, so `http://` is redirected to `https://`. The old address
`https://burgisimon.github.io/skiclubWOW/` redirects to it. With an Actions deployment the domain comes from
that setting – no `CNAME` file needed. Vite uses a relative `base` (`./`), so the build works on any domain or
sub-path. If the domain ever changes, update `SITE_URL` in `build/site.js`; canonical, `og:url`, sitemap,
calendar and structured data follow.

The workflow caches the converted photos (`node_modules/.cache/imagetools`): only the very first
build takes a few minutes, later ones convert just new or changed photos.

## Tech notes

- **Vue 3** (`<script setup>`), **Vite 7**, **Bun**; no router, no store, no runtime dependency besides Vue and
  three fonts – one page with anchor navigation.
- **Prerendered:** `bun run build` renders the whole page into `index.html`. Text and photos are there without
  JavaScript; the browser hydrates the first screen right away and every section below when it comes close.
- **3D mountain:** plain WebGL2 (`src/terrain/`, 9 kB gzip), no three.js. The terrain is generated offline
  (ridged noise, droplet erosion, baked light) by `node scripts/terrain/generate.mjs` into
  `src/assets/terrain/skigebiet.bin` (130 kB). It lowers its resolution on slow devices and falls back to a still
  picture without WebGL.
- **The race** (`src/game/`): canvas 2D, loaded only when the section comes close. The simulation is separate from
  the drawing, so tests play it with a bot.
- **Calendar:** `agenda.ics` is a feed people can subscribe to; `agenda/<id>.ics` exists for every event. Both are
  written at build time.
- **Privacy:** fonts are self-hosted, there are no requests to other servers, no cookies and no tracking. The ski pass
  photo never leaves the browser; the race keeps its best score in `localStorage`.
- Respects `prefers-reduced-motion`, works by keyboard; everything that moves for longer can be paused.
- Brand assets: the boot comes from `public/logo-skiclub.svg`, the lettering was traced from the original logo
  (`src/components/brand/`).
