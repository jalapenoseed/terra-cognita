# Adding a country

Each country is a folder in `game/js/`. `br/` is the best one to copy.

1. **`words.js`** lists every word the country teaches. Each entry has the word, its English meaning, and `p`, the paint keys that fill with color once the word is learned. It also holds the history notes and their sources.
2. **The scenery file** (`salvador.js`) builds the place. Give each material a paint key, and register anything a player can touch in `P.things`. If two objects share a word, mark both `same: 1` so either one counts as right.
3. **`story.js`** is the list of beats, in order.
4. **`quiz.js`** holds the questions for each quiz. If a "find it" target is off screen at the start, give the question its own `view`.
5. **`en.js`** holds the English for every line.
6. **`pack.js`** ties it together: names, voices, greetings, interface words and the order of the places.

Then add the country to `game/js/countries.js`, and its route to `game/js/globe.js`.

## Finishing touches

- Bake the soft shading with `node tools/bake.mjs br/salvador:porto`. It needs `gcc`. Run it again whenever the scenery's shape changes, or the shading is skipped.
- Record the lines with the scripts in `tools/voice/`. The line lists for all three countries are there. A line with no recording falls back to the phone's own voice.
- Play it through with `tools/playtest.mjs`.

## Japanese text

Words are separated by spaces, and particles join the word before them with an underscore: `ふね_は どこ です_か。` The game removes the underscore and draws the reading above each word.
