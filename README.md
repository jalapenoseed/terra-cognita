# Terra Cognita — World Mastery

An interactive field atlas by Jalapeño Seed Productions. Find a place, open its field guide, practice a language and test what you remember. Play a twelve-turn trading rivalry or lead a regional renewable-energy transition.

**[Play the atlas](https://jalapenoseed.github.io/terra-cognita/) · [Jalapeño Seed Arcade](https://jalapenoseed.github.io/jalapeno-arcade/)**

[![Terra Cognita’s interactive globe on desktop](docs/media/v0.3/atlas-desktop.jpg)](https://jalapenoseed.github.io/terra-cognita/)

**First expedition:** [Land in Japan](https://jalapenoseed.github.io/terra-cognita/#atlas/JPN), explore its terrain and cities, then [try the passport run](https://jalapenoseed.github.io/terra-cognita/#expedition/JPN). [Watch a mobile playthrough](docs/media/v0.3/passport-gameplay.mp4).

Spin Earth and tap a place to fly into its region. Choose a country from the relief map or its directory. Country views show physical terrain, mapped settlements and local learning activities. The regional breadcrumb and **World** let you retrace the journey. Search jumps directly to a country or city.

## Country exploration

Each country has a dossier, geography practice and historical readings where available. Language opens a local phrase course when one is available, or shows the languages listed for the country. The three-stop passport run combines recall with a discovery question. Two unaided correct answers earn a stamp.

**Simulations** is a separate arcade for Dominion and Energy transition. Its records are kept apart from the learning passport.

- [Play Japan](https://jalapenoseed.github.io/terra-cognita/#expedition/JPN), [play Kenya](https://jalapenoseed.github.io/terra-cognita/#expedition/KEN), or [play South Korea](https://jalapenoseed.github.io/terra-cognita/#expedition/KOR).
- [Explore Eastern Asia](https://jalapenoseed.github.io/terra-cognita/#region/eastern-asia), [land in Japan](https://jalapenoseed.github.io/terra-cognita/#atlas/JPN), or [open Simulations](https://jalapenoseed.github.io/terra-cognita/#simulations).
- All 264 map entries retain their sourced guides. The collection includes 40 individually authored discovery cards and 22 art or photographic plates. See [coverage and provenance](docs/country-readings.md).
- Spanish, French, German, Italian, Portuguese, Japanese, Swahili and Korean each cover all 50 travel concepts. Korean and Japanese support native script and romanization. Native-speaker review is pending.
- The PWA stores learning, stamps and unfinished runs in this browser. Music, effects, motion and text size are configurable. No paid map or voice service is required.

## Game modes

- Atlas and rotatable globe with 264 selectable geographical units, 1,320 cities, 379 named water features and illustrated field guides. Some territories have separate records. Country profiles link their source metadata.
- Geography sessions include capital recall, map picking, region recognition, a UTC daily draw, optional timers and regional practice.
- Lingua has eight complete 50-concept packs, recognition and written practice, device voice playback, usage notes and bilingual hotel dialogues. Native-speaker review is pending.
- Chronos includes 36 sourced historical events across 18 countries, a chronological-order game, and geographic site markers.
- Dominion's first economic campaign has adjacent charters, upgrades, research, trade, two AI settings and scored matches. The first simulation models fictional renewable-energy adoption with grants, network effects, a deadline and a measurable target.
- Offline-capable PWA with one local journal, review dates, streaks, learning accuracy and earned mastery.
- Local music and cues, browser speech, accessibility preferences, and mobile portrait/landscape layouts.

## Run and verify

Use Node 22+ and npm. Run `npm ci`, then `npm run dev`. Use `npm test` for content and deterministic model checks. `npm run build` checks TypeScript and writes a self-contained site to `dist/`. Full browser instructions are in [Testing](docs/testing.md).

## Project documents

[Design and roadmap](docs/design.md) · [Architecture and schema](docs/architecture.md) · [Content contributions](docs/contributing-content.md) · [Asset register](docs/licenses.md) · [World data and boundary policy](docs/world-sources.md) · [Deployment](docs/deployment.md) · [Changelog](CHANGELOG.md)

Independent packs are credited separately. The machine-readable country database is distributed under ODbL 1.0. See the register before reusing assets or data.

## Gameplay and evidence

[Desktop globe](docs/media/v0.3/atlas-desktop.jpg) · [Phone globe](docs/media/v0.3/atlas-mobile.jpg) · [Japan phrase encounter](docs/media/v0.3/japan-phrase.jpg) · [Passport stamp](docs/media/v0.3/japan-passport-stamp.jpg) · [Mobile gameplay](docs/media/v0.3/passport-gameplay.mp4) · [Country guides edition verification](docs/field-edition-verification.md)
