# Architecture and schema

The web client is React with strict TypeScript and Vite. The renderer uses D3 spherical geometry and Canvas 2D. A local relief raster, projected polygons and an offscreen country-ID surface provide panning, touch picking, a flat atlas and a rotatable globe without a map tile service or API keys. An inverse orthographic projection samples the same atlas and country pick surface in globe view. Search provides access to microstates below the pixel resolution of the overview map.

The client requests the versioned world database after startup, then loads language packs, the language interface, waterways and the campaign interface on demand. The generated service worker precaches the static edition so cold-started lessons work offline after installation. The browser may evict site data under storage pressure. Before expanding the datasets, split the geography by scale, offer regional downloads, and move larger stores into IndexedDB.

| Entity | Implemented contract |
| --- | --- |
| Country / territory / disputed unit | Stable ID, ISO association if available, classification, GeoJSON MultiPolygon, on-land focus, relation arrays, sources and record revision |
| Country guide | Stable atlas ID, source and edition, ordered local sections and labeled readings. The loader resolves the place to a regional content pack. |
| Field trip | Linked historical event IDs, ordered stops and validated recall questions. The client saves the stop, answer and score locally. |
| City | Stable source ID, name, parent country and longitude/latitude |
| Geographic feature | Stable ID, river/lake kind, name, GeoJSON geometry and source key |
| Language / lesson | BCP-47 locale, variety, categories, phrase IDs, source, revision and review status |
| Phrase translation | Language and stable concept ID, native text, optional romanization, alternatives, contextual notes |
| Historical event | Stable event ID, country code, signed year, display date, optional end year, date precision, place marker with stated precision, source and review status |
| Field note / plate | Country code, original note and source; image title, artist, crop and public-domain reference |
| Question | Deterministically generated or shuffled prompt, answer, kind, country ID, unique answer options, factual explanation |
| Player profile / mastery | Versioned local JSON, visits, XP, review keys and intervals, best score, activity dates, campaign achievements, accessibility preferences |
| Campaign / scenario | Serializable state independent of the country dataset; legal actions and deterministic transitions; injected RNG for repeatable independent tests |
| Source | Publisher or title, edition or revision, URL, license and provenance |

The small journal uses localStorage behind an explicit versioned decoder, with an in-memory fallback if storage fails. There is no server database, microphone upload, telemetry, account system or multiplayer transport in this edition. Future competitive state belongs on a server with validated commands, sequence numbers, rate limits and bounded room sizes; the present local state is user-controlled.

The sources directory metadata lives in content/world.json and each editorial pack. Imported instructional data, profile state, transient scenario state and published audiovisual assets have independent lifecycles. Historical polygons, biographies, administrative subdivisions, audio recordings and networked matches are future entities with their own provenance requirements.
