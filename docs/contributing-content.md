# Contributing content

1. Choose a stable identifier. Use source-native identifiers where available. Geographic coordinates use longitude, latitude in decimal degrees.
2. Edit the appropriate data pack. Preserve missing facts as null or empty values. Include source publisher, URL, license, revision and review status. Population also requires a reference year.
3. To update the imported world database, use the pinned importer and documented mapping policy in world-sources.md. Keep the ODbL notice and geographically ambiguous seats out of the single-capital question pool.
4. Extend language entries through the shared concept list. Supply all 50 concepts, register and variety, and recheck unit tests. Record native-speaker and recording reviews separately. Browser synthesis depends on installed voices.
5. For history, provide a signed year, display date, optional interval end, place and uncertainty note. Record conflicting interpretations explicitly with source links. Periods belong on documented timelines. Historical border overlays need their own evidence and precision metadata.
6. Run npm test, npm run build and the browser checks. Open the changed entry using the regular map or lesson navigation on a small viewport. Capture the source edition and testing results in the pull request.
