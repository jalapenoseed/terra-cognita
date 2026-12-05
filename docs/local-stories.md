# Local stories: focused world tutor

The atlas chooses the place; the local story holds the learning loop. This edition limits the primary experience to a station, a café and an evening encounter. Six phrases are selected from the existing reviewed-status language packs, prioritizing overdue, unseen and less-practiced phrases. Both guided teaching and direct recall use the same written-answer rules. The full 50-concept phrasebooks remain available; the story currently draws from station, café and arrival situations.

The team discussion converged on contextual recall instead of adding more independent modules. The learning designer required hints and recognition to remain distinct from unaided recall. The visual designer proposed stable place identity as a memory cue. The interface integrates one task at a time, with the route visible around it. Browser QA covers the complete loop and failure paths.

Guided routes teach two phrases per location, then ask the player to produce them. A miss adds a teaching card and one retry after up to two intervening recall encounters. The final encounters can have a shorter gap. Hinted answers also receive a retry. No infinite retry queue is possible. A successful later unaided answer counts as recall in the journey summary, while the journal preserves the earlier miss and schedules review. This is travel-phrase practice, not a measured fluency score, a grammar course or an unrestricted conversation system. Translation packs still await native-speaker review.

Saved sessions rebuild answers and context from the current pack; stored text cannot replace the answer key. Journal recording occurs on submission, so resuming saved feedback does not record another attempt. Journey state and the journal remain device-local.

## Seeded visual research

- [Anthropic's algorithmic-art template](https://github.com/anthropics/skills/blob/main/skills/algorithmic-art/templates/generator_template.js): parameterized composition and explicit random/noise seeds.
- [p5 randomSeed](https://p5js.org/reference/p5/randomSeed/): repeatable random sequences with a fixed seed.
- [Rough.js](https://github.com/rough-stuff/rough/wiki): seeded Canvas/SVG rendering for sketch-like treatments.
- [simplex-noise.js](https://github.com/jwagner/simplex-noise.js): independent seeded noise for organic forms.
- [canvas-sketch-util random](https://github.com/mattdesl/canvas-sketch-util/blob/master/docs/random.md): independent random instances avoid global state interference.

The shipped renderer is original SVG with no new dependency. A country/location/art-version seed controls incidental roofs, palette and particles inside authored scene silhouettes. Stable DOM controls stay in place. No random process produces translations, geographic data or assessment rules. Motion uses a small CSS overlay; the static scene needs no animation loop. Scenery explicitly describes an imagined travel setting, rather than a reconstruction of an actual city.

Next useful increments are authored NPC responses and language-specific grammar contrasts, longer retrieval intervals across visits, and real-device/native-speaker review. Expanding unrelated simulation systems is outside this iteration.
