# Terra Cognita — World Mastery

An interactive field atlas by Jalapeño Seed Productions. Find a place, open its field guide, practice a language and test what you remember. Play a twelve-turn trading rivalry or lead a regional renewable-energy transition.

**[Play the atlas](https://jalapenoseed.github.io/terra-cognita/) · [Jalapeño Seed Arcade](https://jalapenoseed.github.io/jalapeno-arcade/)**

Drag or pinch the map. Select a country or search for a city. Use the layer menu for waterways and political or mastery views. Open the field journal for your progress and the World Systems Lab. Answers earn XP when due. Demonstrating recall on a later day earns retention.

## Passport edition · 0.3.0

Tap a country on the globe or choose a destination from search. Each country has a three-stop passport run. Identify a flag or geographical fact, try a local phrase where a course is available, then answer a discovery question. Recall two of three without hints to earn the country stamp. The result offers a nearby country, a retry and a way back to the map. Stamps and long-term retention are tracked separately.

- [Play Japan](https://jalapenoseed.github.io/terra-cognita/#expedition/JPN), [play Kenya](https://jalapenoseed.github.io/terra-cognita/#expedition/KEN), or [play South Korea](https://jalapenoseed.github.io/terra-cognita/#expedition/KOR).
- Search for a country or city to preview its postcard. Dossier opens the illustrated country guide. The passport in the upper corner holds earned stamps. The menu opens languages, geography, history, games, trips and settings.
- All 264 map entries retain their sourced guides. The collection includes 24 individually authored discovery cards and 22 art or photographic plates. See [coverage and provenance](docs/country-readings.md).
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
