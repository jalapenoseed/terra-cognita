# Country readings

Selecting a place opens a locally bundled reference. Readers can follow the source for an individual place, including its edition. The printed dates inside a reading remain part of the reading. A January 2026 archive can, for example, contain a 2001 language census.

## Coverage

The imported atlas revision contains 264 mapped places. The geographic unit classification follows the existing world database. A cell counts places with at least one reading on the named subject.

| Atlas class | Places with a guide | Physical geography | Historical background | People and settlement | Economy and livelihoods | Government and institutions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Country | 194 / 194 | 194 | 194 | 194 | 194 | 194 |
| Territory | 50 / 50 | 50 | 43 | 43 | 37 | 45 |
| Disputed map unit | 19 / 19 | 16 | 14 | 10 | 7 | 9 |
| Region | 1 / 1 | 1 | 1 | 1 | 0 | 1 |
| **Total** | **264 / 264** | **261** | **252** | **248** | **238** | **249** |

There are 3,363 labeled readings. The country-class entries range from 202 to 950 words per country, with a median of 518. A place with territorial complexity can have a history or a geographic note without having an independent government or economy.

## Map-linked discovery readings

Forty dossiers also open with an illustrated or text discovery card about a particular place. Each card has an approximate map pin, a source link and a three-choice question. The same question appears in that country's passport run. These cards live in `content/discoveries.json`, separately from the archived regional reading packs.

The December expansion adds sixteen place readings. They include the Nam Khan and Mekong at Luang Prabang, the high ground beneath Djenné’s houses, Potosí’s water-powered silver mills and the artificial islets of Nan Madol. Each new card draws on the corresponding UNESCO World Heritage Centre property record. Pin locations follow the Centre’s published coordinates, rounded to four decimal places. For Djenné, the pin identifies the historic town component. The readings are original, source-checked summaries pending independent review. [World Heritage geographic data](https://whc.unesco.org/en/list/xml/)

## Editions and territorial scope

| Approach | Places | How the source is applied |
| --- | ---: | --- |
| Direct archived profile | 244 | The crosswalk maps each atlas ID to a particular publication file. The CIA's historical country codes differ from ISO codes, including for Austria, Australia and both Congos. |
| Multiple archived profiles | 3 | The West Bank and Gaza Strip have separately labeled readings under Palestine. Svalbard and Jan Mayen have separate articles. The United States Minor Outlying Islands combine the source's Pacific group, Wake Island and Navassa Island. Every reading identifies its component and source. |
| Named territory within a larger article | 5 | French Guiana, Guadeloupe, Martinique, Mayotte and Réunion use only the explicitly named location, terrain and climate passages from the France entry. Metropolitan France's national economy and political history are excluded from these local profiles. |
| Local reference note | 12 | Source-specific notes cover Åland, the Caribbean Netherlands, northern Cyprus, the Cyprus buffer zone, Guantánamo Bay, Somaliland, Bir Tawil, Siachen Glacier, the Southern Patagonian Ice Field, Scarborough Reef, Bajo Nuevo and Serranilla. Each links its source, such as the relevant UN mission, public agency, court decision or specialist study. |

The core archive is **CIA, The World Factbook**, mirrored by the open Factbook project at its [22 January 2026 data commit](https://github.com/factbook/factbook.json/tree/783ed27f7a1116663c10e7b39d162d0c4500505d). The mirror applies [CC0](https://github.com/factbook/factbook.json/blob/783ed27f7a1116663c10e7b39d162d0c4500505d/LICENSE.md). The application includes public-domain US government text and original, attributed summaries of the twelve local references. Each source URL points to the relevant publication file or official reference. The archive represents one publisher's historical wording and perspective and has not undergone comprehensive independent editorial review. Sensitive or fast-changing records retain that archival context.

The importer selects location, landforms, climate, resources, settlement patterns, language observations, etymology, historical background, independence, economic overview, industries, agricultural products, government type and legal system. It drops blank or unavailable values and percentage estimates lacking an associated year. It preserves paragraph boundaries, dates and qualifying notes for language and agricultural estimates. Dangling references to the source site's distribution map are removed. The transcription corrects the source's spelling of Kinshasa in its DRC settlement paragraph.

## Stable data contract

`packages/country-guide/index.ts` exports `loadCountryGuide(id)`. Supported atlas IDs resolve to a guide with the same stable ID. An unknown ID resolves to `null`. The regional index is bundled with the loader. The selected region's content is dynamically imported and parsed on first access. The PWA build also includes these static resources in its offline cache.

Each guide contains:

- `id` and a `coverage` enum identifying the territorial sourcing approach.
- `source.title`, `source.url`, `source.edition` and `source.revision`. For editorial notes revision records the compilation date. The publication period is carried separately in the edition.
- Optional `source.references[]` for articles composed of more than one published unit.
- Ordered `sections[]` with a stable subject ID, title and nonempty `entries[]`. Each entry has a label and plain text, with an optional source URL for component-level attribution.

The committed JSON occupies about 1.13 MB across the index and 26 content packs, approximately 344 KB when individually gzipped. The largest individual regional file is about 102 KB uncompressed.

## Rebuild and regression checks

Edit `tools/guide-sources/factbook-crosswalk.json` when a geographic ID or source path changes. Add a local summary and reference to `tools/guide-sources/local-readings.json` to cover a place independently of the archive. The generation step fails if an atlas record cannot be matched. All generated files live under `content/country-guides/`.

```sh
python3 tools/import-country-guides.py
npm test -- tests/country-readings.test.ts tests/world-source.test.ts
```

For a previously downloaded snapshot, pass `--archive-dir /path/to/factbook.json-783ed27f7a1116663c10e7b39d162d0c4500505d`. Regeneration requires Python's standard library. The regression checks run against the actual lazy loader, covering all 264 ID-to-region associations, required country subjects, territorial scoping, citations, plain text and confusingly similar country names.
