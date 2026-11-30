# Country guides edition · 30 November 2026

## What changed during playtesting

The first-edition inventory found 169 map entries without a field note, illustration, dated timeline or linked course. The new edition gives every map entry a local reading and an exercise. The guide shows the source and edition so readers can distinguish an archived description from recent conditions.

Playing from a phone-sized viewport also exposed controls competing with the map, a return action losing the country context, and map exercise pins that were only labels. The trip reader now keeps the active map in view, the guide and journal preserve a way back, and a player can select an exercise pin directly by touch or keyboard.

| Journey | Check |
| --- | --- |
| Open an unfamiliar country | Search for Namibia, open its field guide, read its archived geography and society, and complete its three-question field check. |
| Explore a smaller map unit | Open Åland on a phone in landscape and scroll its locally scoped reference. |
| Follow a historical trip | Play all three itineraries and nine stops, submit correct and incorrect answers, reopen the guide, reload partway through a trip and finish with the expected score. |
| Return to a language lesson | Start the hotel situation, practice writing, reload with an unfinished draft, finish the round, and revisit missed phrases. Test available-voice and missing-voice branches. |
| Study the featured country | Open Japan’s guide, select Japanese, read the native phrase and romanization and submit a written answer. |
| Use history from the map | Open Namibia’s historical background, then Egypt's dated locations. A unit with limited coverage links back to its guide. |
| Use a keyboard | Open search, navigate its results, enter the country guide and return with Escape. |
| Play offline | Verify the cached build loads and can open another course after disconnecting the origin. |

The release passed 37 automated tests in 11 files. The coverage validator reads 264 guide records and the local exercise generator yields 792 questions. The core automated playtests run 120 seeded quiz sessions and 100 strategy matches. The Chromium UI exercise plays an additional 100 complete sessions with 500 answer submissions. The test workflow also runs Firefox and WebKit. See [workflow runs](https://github.com/jalapenoseed/terra-cognita/actions) and the [coverage table](country-readings.md).

The recordings use actual browser gameplay. Mobile checks use touch emulation. Physical iPhone installation, VoiceOver, pronunciation quality on each supported device and independent language review are outstanding.

For the cold-start benchmark and map-picker byte comparison, see [startup cartography](map-surfaces.md).
