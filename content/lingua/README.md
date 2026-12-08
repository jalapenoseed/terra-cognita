# Lingua starter packs

The stable key for a learning record is the language code plus the phrase concept ID. Country selection may suggest a course. Moving between countries should preserve the course’s learning history.

The eight curriculum categories have 8, 6, 6, 6, 6, 6, 6 and 6 concepts, respectively. Every initial pack covers the full sequence. The translations target the explicitly named variety. The geographic scope of a language exceeds the scope of its starter pack.

## Content and review

The English prompts, lesson ordering, translations, regional notes and sample hotel conversations are original educational content prepared for this project. The packs carry editorial draft status and a revision date. The listed European Union resource covers basic greetings and thanks. It does not validate the full curriculum. No native-speaker sign-off or recorded pronunciation review has taken place. The native browser voice, when present, is a synthesis aid.

For a new language, retain the stable IDs. Supply a BCP 47 locale compatible with the intended voice, identify the variety and record provenance. Include acceptable alternatives in the optional variants object. Use an English usage note when a standard answer depends on formality, regional usage or the speaker. Add sources for new claims and record speaker review separately from the structural content checks.

## Data shape

* `concepts.json` is the ordered list of IDs, English meanings and categories.
* A language pack stores primary native-script strings in `phrases`, keyed by concept ID.
* `variants` contains additional acceptable strings for selected concepts.
* `notes` contains targeted usage or register guidance for selected concepts.
* `dialogues` contains short bilingual exchanges and the IDs they revisit.
* `source`, `revision`, `reviewStatus` and `referenceNotes` record editorial provenance.

## Guided situations

`situations.json` defines eight settings, each with an opening scene and prompts keyed to existing concepts. Together they cover the 50 concepts. A session chooses up to five phrases using the journal’s review schedule, then places them in scene order. A learner can browse the complete phrasebook by curriculum category.

Read-and-say practice leads into recall through choice or writing. Listening exercises appear when the operating system provides a compatible voice. Text remains available on devices without one. Slow and normal playback use the selected local synthesis interface. No recordings of the learner are made.

An unfinished lesson is saved per language under `terra-cognita.lingua.sessions.v1` in browser storage. Pending choices, draft text and graded feedback survive closing the panel or refreshing. Resume buttons can reopen any unfinished lesson. Completed answers feed the shared journal, and learners can repeat only the phrases missed.

Run `npx vitest run tests/lingua-lessons.test.ts` to verify scenario coverage, choices, acceptable variants and restore behavior. After a production build, run `node tests/lingua-browser.mjs` for the 390 × 844 phone flow. Set `CHROMIUM_BINARY` to use an existing Chromium executable.

Japanese includes original native-script phrases and Hepburn-style romanization for each concept and dialogue line. The written exercise accepts the taught script or romaji, including common long-vowel keyboard spellings and optional macrons. The bundled Japanese font is a small Noto Serif CJK glyph subset for the course. Its notice is in `public/licenses/japanese-study.txt`. The Japan Foundation references listed in the pack supply beginner-usage context. Native-speaker review of the Japanese curriculum remains pending.

Swahili targets Tanzanian usage and uses the standard Latin script. Korean targets polite South Korean travel usage, with Hangul and learner-facing romanization; both are accepted in written recall. Korean uses the same polite greeting by day and in the evening. The pack declares that shared form, and lesson construction filters it out of competing answer choices. Each course has fifty practical concepts and eight bilingual dialogues, one for each setting. Fictional market prices appear as role-play examples. Editorial translations and device-voice pronunciations are awaiting native-speaker review.

## Local-story travel supplement

`tutor-travel.json` adds nine authored travel intents to the local-story tutor: three each at the station, café and evening meeting. Each intent has a prompt, an English meaning, and eight language forms with accepted alternatives and a short usage note. Japanese and Korean also include learner readings. The supplement is separate from the stable fifty-concept phrasebook; it does not change legacy lesson coverage or saved concept IDs. Its editorial translations, variants and readings retain draft status pending native-speaker review. Reference links provide beginner vocabulary or teaching context, not sentence-level certification.

The tutor now draws from thirty local-story concepts and still uses six per visit. When both are available at a stop, a visit combines the oldest overdue phrase with one unseen phrase. Otherwise it prioritizes unseen phrases, then the least-practiced material. Language-scoped journal keys continue to work, and version-one sessions restore their original selected concepts rather than rebuilding a different route. Written grading accepts complete taught phrases, listed variants, and Japanese/Korean learner readings; rehearsal and phrasebook use do not count as unaided recall.
