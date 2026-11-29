# First field edition verification

## Automated results, 29 November 2026

| Check | Result |
| --- | --- |
| Strict TypeScript and Vite production build | Passed |
| Vitest | 12 tests passed across 3 files |
| Atlas data | 264 unique selectable records; anchors inside their spherical country geometry; source links and neighboring IDs resolve |
| Languages | 5 packs × 50 distinct primary translations; 8 required category totals |
| Historical content | 36 dated events; 18 country timelines; source, chronology, uncertainty and location checks pass |
| Seeded quiz games | 120 completed sessions, 600 questions across capital, region, map and chronology formats |
| Browser quiz exercise | 100 additional completed capital sessions, 500 answer submissions in Chromium through the live UI |
| Dominion | 100 complete 24-action matches: 47 wins for the first player, 40 for the second, 13 ties |
| Renewable adoption | 100 funded interventions reached the scenario target. None of 100 matching no-grant baselines reached it. |
| Browser engines | Chromium, Firefox and WebKit executed full navigation, learning, outcome, save/load and offline checks |
| Input and layout | 390×844 portrait, 844×390 landscape, 768×1024 tablet and 1440×900 desktop. Touch controls exercised at all four sizes. Chromium also received two-finger and pan input. |
| Gameplay capture | 1280×720 overview and 540×960 portrait, both H.264/MP4 with locally synthesized audio |

## Findings and limits

The initial 100 strategy matches gave the second player 61 wins versus 30 and 9 ties. A one-credit first-turn allowance reduced this bias in the recorded sample. The simulation's low-adoption-first grant policy wins consistently, so it presently serves well as an introductory scenario. Difficulty tuning for regular players is outstanding.

A map-surface rebuild on every answer was removed. The renderer now regenerates its mastery overlay when retained countries change. WebKit's browser-level simulated offline switch interrupted navigation in the test harness. Its final offline test disconnects the actual test origin at the socket level after service-worker activation and opens a previously unused language. Chromium and Firefox additionally disable network access at the browser context.

Tests used browser engines on Linux. Physical iPhone performance, home-screen installation, VoiceOver, device voice quality, independent translation review and human difficulty assessments remain unverified.
