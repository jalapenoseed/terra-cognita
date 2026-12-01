# Startup cartography

The default map loads a 2800 × 1400 equirectangular color plate (quality 93 WebP) and a separate lossless WebP carrying the original picker’s country IDs. The globe reads pixels on its first use. Country outlines are projected individually on demand. Alternate layers share the same projected geometry, unchanged high-resolution relief and original vector styling.

Both plates derive from the existing licensed atlas database and Natural Earth cartography. See [attribution and boundary conventions](world-sources.md). The ordered geometry and rendering inputs are fingerprinted in `assets/atlas-inputs.json`. Updating unrelated profile text leaves the fingerprint unchanged.

After geometry, draw order, rendering style, or source relief changes, run `node tools/render-atlas.mjs` from the repository root and commit the regenerated assets and manifest. Requires npm dependencies, Playwright Chromium, and ImageMagick’s `convert`. For a custom Chromium executable, set `CHROMIUM_BINARY`. The tool compares every RGBA byte of the generated picking image after a browser decode to protect boundary selection. Tests detect stale surfaces, and Vite asset fingerprints invalidate the old offline edition cache.

## Cold-start check

A fresh Chromium browser context at 390 × 844 and 4× CDP CPU throttling loaded the static production build over localhost. Each run started at navigation and waited for the selected-country card, the studio ident to disappear, and the first map-surface draw. Three runs of the former renderer took 11.25, 8.80, and 9.60 seconds. The release renderer took 1.62, 2.02, and 1.63 seconds. Median first map paint was 4.47 seconds before and 1.00 second after. These are CPU-throttled desktop measurements; network latency and physical iPhone hardware were not simulated.

The added color and hit surfaces total 618,656 bytes. The quality-93 color WebP measured 42.69 dB PSNR against the lossless rendering. The picking surface is independently lossless.

## Passport globe

The 0.3 edition adds a shaded orbital view with a WebGL globe and a Canvas fallback. Both share the same coordinates, destination labels and picking surface. The dusk color plate is 490,078 bytes. On three fresh 390 × 844 Chromium contexts with 4× CPU throttling, the median time to a labeled globe was 1.33 seconds and to a playable departure card was 1.64 seconds. These runs used a local production build.
