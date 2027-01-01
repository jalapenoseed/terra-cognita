# World languages

From the English globe, use the language icon beside Where to? or choose World languages in the atlas menu. A first visit to the root in a supported non-English browser opens the multilingual globe automatically. The classic atlas remains available through English. Existing deep links keep their original screens.

Use `?world=es&learn=ja` for a Spanish interface with Japanese practice. Reverse the languages with the arrows. Pick a country for a matching local course, or select any learning language directly. If a place has no matching course the panel distinguishes the selected learning language from the local list. Mexico, Portugal and the United Kingdom have limited regional vocabulary and voice overrides. Both underlying and regional answers count.

The 25 menus and the basic travel course are drafts. The original eight packs and the shared English concept list remain the sources for their entries. The additional sixteen packs live in content/world-languages. Native speakers should check register, spelling, gender, regional variants and ambiguous situations before publication. English remains a literal subject in the question about speaking English. Japanese and Korean include romanization. Voice playback uses available device voices and six bundled Japanese recordings. In listening mode, press the speaker first. When playback fails the phrase is shown.

Six prompts per visit use due and unseen material. Unassisted first attempts feed the original target-language journal. Misses and revealed phrases return once, without repeat scoring. Immersion starts familiar phrases with audio. Review prefers due and previously seen phrases. Switching the interface preserves progress. Completed responses persist when browser storage works. An unfinished six-prompt session is ephemeral.

Capital practice uses eligible entries with a single capital. The history round asks where a dated site belongs on today's atlas. The year represents the start of the recorded period, with approximate markers for non-year-only entries. Source titles remain in English after answering. The detailed original readings, campaigns, guided stories and some names have not been translated. Geographic display names depend on browser locale support and fall back to the supplied names.

## Running and checking

Run npm ci, npm test and npm run build. Run `node tools/portable.mjs` to build a standalone multilingual HTML game with its own local journal. The hosted edition keeps the original app's service worker. The portable edition embeds its data, map graphics, notices and recorded clips and has no dependency on a server. Device speech can require connectivity.

## Translation contributions

1. Download the selected course using the JSON button. Choose the base variety before editing. Work on a copy, preserve the concept and interface keys, specify the locale, translate each phrase and all interface strings. Remove any unrelated romanization or supply a complete set.
2. Run `node tools/check-language.mjs path/to/translation.json`. Examine shared forms in context. The checker is structural and cannot establish translation quality.
3. For a new language, copy its interface object under its two- or three-letter language code in content/world-languages/interface.json. Add the locale, review status, phrases and optional romanization as content/world-languages/CODE.json. Set the region and writing direction in the language registry if needed. Check the country's language association with the world database. Add alternative answer checks for new romanizations. Keep independent review status and contributor provenance with the pack.
4. Run the full tests and try the new language in both directions on mobile. Confirm mixed-script input, playback fallback, screen reader direction, duplicate answers and the first completed round. Submit the changes for review. The game never uploads a player's local file or journal.
