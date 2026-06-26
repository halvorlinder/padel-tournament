# 🎾 Padel Tournament

A fast, mobile-first web app for setting up and running padel tournaments. Built for personal use,
optimized for iPhone (works great on a laptop too), and **free to host** — it's a static PWA with no
backend, no accounts, and no database. All data lives in your browser; move it between devices with
JSON export/import.

## Features

- **Formats:** Americano, Mexicano, round-robin Matches (win/loss), and single-elimination Knockouts.
- **Singles & doubles**, plus **mixed** doubles where every team is exactly one man + one woman.
- **Any number of players**, multiple courts.
- **Balanced schedules** — everyone plays *with* and *against* everyone as evenly as possible, rest
  shared fairly. Set the total length; the engine reports the feasible range.
- **Few-taps UX** — start a tournament in ~5 taps; tap-to-score; undo instead of confirm dialogs.
- **Installable PWA** — add to your home screen, works offline, auto-persists across reloads.

## The scheduling engine

The interesting part. A single optimizer (in `src/engine/`) produces balanced rounds for every
format, runs in a **Web Worker** so the UI never janks, and is deterministic (seeded) so schedules
reproduce and can be re-rolled.

- Singles round-robin uses the **circle method** (1-factorization of the complete graph).
- Doubles aims for **Whist-tournament** balance (each pair partners once, opposes evenly).
- Mixed doubles respects the **spouse-avoiding** 1M+1F team rule.
- For arbitrary player counts / custom lengths it falls back to a randomized-greedy optimizer that
  minimizes the spread of partnerships, oppositions, games-played, and rest.

Balance properties are covered by tests: `npm test`.

## Tech

Vite · React · TypeScript · Tailwind CSS v4 · Zustand (persisted to `localStorage`) ·
`vite-plugin-pwa` · Vitest.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine balance tests
npm run build      # production build to dist/
npm run gen:icons  # regenerate PWA icons from the SVG source
```

## Deploy (free, Cloudflare Pages)

This is a static build (`dist/`), so any static host works. Recommended: **Cloudflare Pages**.

### Option A — Git-connected (auto-deploy on push)

1. Push this repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Deploy. Every push redeploys. You get a free `https://<project>.pages.dev` URL.

### Option B — Direct upload with Wrangler

```bash
npm run build
npx wrangler login            # one-time, opens a browser
npx wrangler pages deploy dist --project-name padel-tournament
```

Open the `.pages.dev` URL on your iPhone and **Share → Add to Home Screen** to install it.
