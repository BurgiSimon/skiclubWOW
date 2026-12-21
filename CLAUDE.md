# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
bun install       # Install dependencies
bun dev           # Start dev server with HMR
bun run build     # Production build (client bundle, then prerendering)
bun preview       # Preview production build locally
bun test          # Unit tests (tests/ and src/game/game.test.js)
bun lint          # Run oxlint then eslint (both with --fix)
bun format        # Format src/, build/, scripts/, tests/ with prettier
bun run check     # What CI runs: lint:ci, test, build, check:dist
```

## Stack

- **Vue 3** with `<script setup>` (Composition API)
- **Vite** as the build tool, with `vite-plugin-vue-devtools` enabled in dev
- **Bun** as the package manager (use `bun` not `npm`/`pnpm`)

## Architecture

Single-page website of the Skiclub Kestenholz (German / Swiss German copy), deployed to GitHub
Pages (custom domain skiclubkestenholz.ch) by `.github/workflows/deploy.yml`. No router, no store – sections with anchor navigation.

Design concept «Die Abfahrt»: the page is one descent from the summit at dawn (2255 m) to the village at night (450 m),
and a village without a ski lift presents itself with everything a ski resort has. Keep new parts inside that idea.

- `src/app.js` — creates the app (shared by browser and prerender), registers `v-reveal`; `src/main.js` — imports fonts +
  `styles/main.css`, hydrates; adds `html.is-ready` after load, which turns on smooth anchor scrolling (deep links like
  `/#agenda` jump instantly); `src/entry-server.js` — entry of the prerender build
- `src/App.vue` — header, altimeter rail, the page sections in order, footer and global overlays (toasts, snow, easter egg).
  Everything below the first screen is a lazy component that hydrates when it is one screen away; the lightbox comes with the gallery
- `src/sections/` — one component per page section: Hero, About, Events (agenda), PowderDay (Heimspiel), Founders, Race, Gallery, Join
- `src/components/` — shared UI and the larger parts of sections; `brand/` holds the boot and traced wordmark as SVG paths
  (`BootIcon` needs `BootSymbol` on the page), `heimspiel/`, `footer/`, `snow/`, `egg/` belong to one feature each
- `src/data/` — all content: `club.js` (facts, contact, nav), `events.js` (agenda), `photos.js` (gallery)
- `src/terrain/` — the 3D mountain (plain WebGL2): `engine.js` draws a `view`, `resort.js` places runs, lift and village,
  `skigebiet.bin` comes from `scripts/terrain/generate.mjs`. Components use it through `composables/useTerrain.js`
- `src/game/` — the race: `sim.js`/`course.js` (pure, seeded by date, tested with `bot.js`), `renderer.js` + friends (canvas 2D), `engine.js` (loop, input)
- `src/pass/` — the ski pass: `layout.js` describes it once, `SkiPass.vue` (SVG) and `render.js` (PNG export) both draw that
- `src/composables/` — `useUi.js` (lightbox/toasts/snow), `useNow` (today; supports `?heute=YYYY-MM-DD`), `useDescent` (scroll → altitude, clock), reduced motion
- `src/directives/reveal.js` — the `v-reveal` scroll-in directive (`v-reveal`, `v-reveal="ms"`, `v-reveal:title`; styles in `main.css`)
- `src/utils/` — date helpers, `.ics` calendar, places, barcode, LED digits, photo wall layout
- `src/styles/main.css` — design tokens (colours, type, spacing), buttons, LED/hand/display type, section scaffolding, reveal animation
- `build/` — Vite plugins: prerendering, meta tags/JSON-LD from `src/data`, `agenda.ics`, sitemap, manifest. `SITE_URL` lives in `build/site.js`;
  don't write titles or descriptions into `index.html`
- Photos in `src/assets/photos/` are imported via `vite-imagetools` (`?…&as=picture`) → AVIF/WebP srcsets
- `vite.config.js` uses `base: './'` (works on any domain/sub-path)
- `@` alias resolves to `src/` (configured in both `vite.config.js` and `jsconfig.json`)

### Rules that keep prerendering and hydration working

- No `window`, `document`, `matchMedia`, random numbers or dates during setup or render – only in `onMounted` and handlers.
  The build fails with the component's name otherwise.
- «Today» always comes from `useNow()`. The first client render must equal the prerendered one.
- `HYDRATION_CHECK=1 bun run build && bun preview` lists hydration mismatches in the console; `BUILD_DATE=2027-03-07` prerenders another day.
- No requests to other servers and no new runtime dependencies without a good reason (`check:dist` enforces the first and a size budget).
- No ancestor of the race stage or the sticky ski pass may get `transform`, `filter`, `contain` or `overflow: hidden`.

## Linting

Two linters run in sequence via `lint:oxlint` then `lint:eslint`:
- **oxlint** — fast Rust-based linter, configured via `.oxlintrc.json`
- **ESLint** — uses `eslint-plugin-vue` (flat/essential rules) + `eslint-config-prettier` (disables formatting rules that conflict with Prettier)

Formatting is handled separately by **Prettier** (`bun format`).
