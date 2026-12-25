# Terra Cognita

A language, history and geography game by Jalapeño Seed Productions, rebuilt from scratch.

You walk through three countries, and everything in them starts as black ink on paper. When you understand a word and use it, the things it names fill with color. The people you meet only speak their own language, so you learn by looking, answering, buying, playing and asking.

<p>
<img src="docs/media/globe.jpg" width="24%" alt="An engraved globe with Brazil in color and a dotted route from Mexico">
<img src="docs/media/veracruz.jpg" width="24%" alt="Walking along the harbor in Veracruz, with a card reading el mar, the sea">
<img src="docs/media/salvador.jpg" width="24%" alt="Salvador half in ink and half in color, with a card reading o elevador, the elevator">
<img src="docs/media/nagasaki-shop.jpg" width="24%" alt="Ordering two castella cakes in Japanese at a shop in Nagasaki">
</p>

| Country | Language | Where you go | Words |
| --- | --- | --- | --- |
| Mexico | Spanish | Veracruz harbor, a relief map you climb, Xalapa market | 95 |
| Brazil | Portuguese | Salvador's lower city and the Pelourinho | 89 |
| Japan | Japanese, with the reading above each word | Nagasaki harbor and a castella shop | 82 |

- **History** is a place you visit. A telescope shows the same harbor in different years.
- **Geography** is done on the globe and the relief map, by finding places yourself.
- **Quizzes** come after each part. You pass or fail, and you can review what you missed.
- **Voices** cover every line, male and female to match each character. They are computer-generated.
- Progress saves in the browser, separately for each country.

This branch replaces the earlier version of the game, which is still on `main`.

## Run it

There is nothing to compile. The game needs a local web server and an internet connection, because Three.js and the fonts load from public CDNs.

```sh
npm start          # then open http://localhost:8080
```

`npm run build` writes the version to host into `dist/`. It packs the 3D data so any static host serves it. It needs GNU `sed`, so run it on Linux.

If this branch is merged into `main`, the workflow in `.github/workflows/pages.yml` publishes it to GitHub Pages in place of the current site.

## Test it

```sh
npm install && npx playwright install chromium
node tools/playtest.mjs jp 390 844
```

The playtest finishes a country with real taps and reports overlapping panels, targets a finger can't reach and errors. The options are at the top of the file. Use `mx`, `br` or `jp`.

## Where things are

- `game/js/` is the engine. `mx/`, `br/` and `jp/` hold one country each: its words, story, quizzes, translations and scenery.
- `game/people/`, `game/tex/`, `game/ao/` and `game/voice/` hold characters, textures, baked shading and recordings.
- `tools/` makes those files. Rebuilding the characters needs MPFB, and re-recording the voices needs the speech models. Both are linked in the credits.

See [adding a country](docs/adding-a-country.md) and [credits and licenses](docs/credits.md).

## Not done yet

- Native speakers have not reviewed the Spanish, Portuguese or Japanese.
- Pronunciation teaching is planned for later.
