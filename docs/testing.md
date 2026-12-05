# Testing

Use Node 22+ and npm ci. The content and model suite runs with npm test. npm run build performs a strict TypeScript check and creates the offline production build.

Install browser engines with npx playwright install --with-deps chromium firefox webkit. Run npm run playtest after the build. The runner serves dist at a temporary loopback port, interacts through normal UI controls, and closes the server. Set FULL_QA=1 for the 100-session browser exercise; set BROWSER=firefox or BROWSER=webkit for the same feature smoke tests on those engines. CHROMIUM_BINARY can point to an available Chromium binary. No live services or credentials are required.

World-data tests validate spherical inclusion, ring orientation, stable IDs, country/language relationships and source references. Historical checks cover place and date metadata. Curriculum checks cover all translations and eight category counts. Deterministic runs exercise 120 five-question sessions, 100 complete strategy matches, and 100 intervention simulations paired with 100 passive baselines. Browser checks cover map hits, a linked lesson, offline loading, profile persistence, equal daily challenges and responsive touch controls.

The capture script tools/capture.mjs uses Playwright video and local FFmpeg to generate screenshots and both trailer orientations from actual gameplay. Browser touch emulation and headless WebKit are separate from physical iPhone/Safari testing.

The country guides edition also checks all 264 guides and 792 localized answers, archive crosswalks, flag assets, photo credits, search normalization, tour chronology and saved phrase lessons. Chromium's extended user journeys cover map-linked practice, missed-answer retries, three-stop field trips, returning to a saved lesson and opening guides on phone and desktop. Run the same production entry points using npm run playtest. Run `node tools/capture-field-edition.mjs` to capture the Namibia phone playthrough, the three-stop landscape Field Trips overview, and storefront images in `docs/media/v0.2/`. The script uses a temporary production build and records the app’s Web Audio output.


## Passport recording and audio checks

Run `node tests/audio-browser.mjs` to measure the five expedition cues through Chromium’s Web Audio engine. The test checks audible output, master reuse, autoplay, mute, touch repetition and ambient fade-out. An optional `CHROMIUM_BINARY` environment variable can point to an installed Chromium executable.

Run `node tools/capture-passport-edition.mjs` to build into a temporary directory, play Japan’s three challenges, earn its stamp and travel to the next country. It writes the portrait gameplay MP4, phone and desktop atlas screenshots, a phrase encounter and the stamp result to `docs/media/v0.3/`. The capture uses real pointer coordinates and routes the game's actual audio to the encoder.

The passport edition tests every map entry for a three-question route, simulates 120 stamp runs with a mix of independent, missed and assisted answers, and checks upgrades from pre-passport journals. The browser suite grades a visual flag, opens a phrase encounter and dossier, restores interrupted answers, checks stamp recovery, replays misses and travels to another country. It also plays a complete Swahili and Korean café lesson and samples all five game effects through Chromium's Web Audio graph.

## Local story learning loop

`node tests/world-tutor-browser.mjs` exercises the primary country action, guided teaching, target-language written recall, romanization, assisted review scheduling, delayed retries, reload recovery without duplicate journal grades, stable seeded scenery and new-phrase selection. It checks 320px and 390px phone layouts and a desktop viewport, saves screenshots under `test-results/<browser>/`, and runs on all three engines in `npm run playtest`. CI uploads those captures as `browser-playtests`. Physical iPhone keyboard, installed speech voices and native-speaker review are separate acceptance checks.
