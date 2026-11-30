# Terra Cognita — World Mastery

An interactive field atlas by Jalapeño Seed Productions. Find a place, open its field guide, practice a language and test what you remember. Play a twelve-turn trading rivalry or lead a regional renewable-energy transition.

**[Play the atlas](https://jalapenoseed.github.io/terra-cognita/) · [Jalapeño Seed Arcade](https://jalapenoseed.github.io/jalapeno-arcade/)**

Drag or pinch the map. Select a country or search for a city. Use the layer menu for waterways and political or mastery views. Open the field journal for your progress and the World Systems Lab. Answers earn XP when due. Demonstrating recall on a later day earns retention.

## Country guides edition · 0.2.1

Start with [Namibia](https://jalapenoseed.github.io/terra-cognita/#country/NAM). Read the terrain entry, then try the three-question field check, including tapping the pin that marks Namibia on the map. Missed questions can be tried again. For a guided introduction, open [Field trips](https://jalapenoseed.github.io/terra-cognita/#trips/JPN) and follow a three-stop itinerary.

- Every one of the 264 mapped places has a local field guide. All 194 records classified as countries cover land, people, history, economy and government. Source editions and territorial coverage vary. See [reading coverage and provenance](docs/country-readings.md).
- Each of the six language courses groups 50 phrases into eight situations. Study and listen before trying a recognition or written answer. Japan’s field guide opens a Japanese course with native script and romanization. The journal and lesson screen resume unfinished practice.
- Search for countries or cities, including native names and names with or without diacritics. Share a country link, explore its history, or pick a neighboring place from the same guide.
- The atlas carries 250 flags, 13 photographic or historical plates and geographical outline illustrations. Reading packs and media ship with the offline edition.

## Game modes

- Atlas and rotatable globe with 264 selectable geographical units, 1,320 cities, 379 named water features and illustrated field guides. Some territories have separate records. Country profiles link their source metadata.
- Geography sessions include capital recall, map picking, region recognition, a UTC daily draw, optional timers and regional practice.
- Lingua has six complete 50-concept packs, recognition and written practice, device voice playback, usage notes and bilingual hotel dialogues. Native-speaker review is pending.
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

[Desktop atlas](docs/media/v0.2/desktop-atlas.jpg) · [Phone atlas](docs/media/v0.2/phone-atlas.jpg) · [Namibia field guide](docs/media/v0.2/namibia-field-guide.jpg) · [Japanese lesson](docs/media/v0.2/japanese-study-phone.jpg) · [Watch a guided field trip](docs/media/v0.2/field-trips-overview.mp4) · [Watch the mobile playthrough](docs/media/v0.2/namibia-gameplay.mp4) · [Country guides verification](docs/field-edition-verification.md) · [First-edition verification](docs/verification.md)
