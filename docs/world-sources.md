# World atlas data and licenses

## Attribution

The Terra Cognita world database is adapted from **Countries by mledoze and contributors** and **Natural Earth**. Download the complete machine-readable database from [content/world.json](../content/world.json). Terra Cognita makes this adapted database available under the [Open Database License 1.0](world-database-license.txt). The project code and separately produced editorial packs have their own licensing terms.

| Material | Edition and origin | Treatment |
| --- | --- | --- |
| Country and territory names, selected languages, capitals, ISO codes, currency codes, area and land neighbors | [mledoze/countries at 5d15c0f](https://github.com/mledoze/countries/tree/5d15c0ff8c87ef2f1f8e944093522d4b2de2dd5b), ODbL 1.0 | Linked to mapped records by alpha-3 code. World database carries the same license. The importer retains multiple capitals and languages. |
| Map units, populated places, label anchors, source-edition population estimates | [Natural Earth vector at ca96624](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19), [public domain](https://www.naturalearthdata.com/about/terms-of-use/) | 1:10m administrative map units and settlements, 1:50m country facts. Dissolved constituent units, preserved dependencies, simplified polygons, and selected up to eight cities per record. |
| Lakes and rivers | [Natural Earth 1:50m physical vectors](https://www.naturalearthdata.com/downloads/50m-physical-vectors/), public domain, same vector edition | Named water features with source scalerank of three or better. Rivers may include multiple connected segments with the same name. The GeoJSON coordinates are suitable for web display. |
| Shaded relief bitmap | [Natural Earth II with Shaded Relief and Water](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/), public domain | Resampled to 2560 × 1280, recolored, sharpened, and encoded as WebP. Latitude/longitude equirectangular projection, west edge at 180°W and north edge at 90°N. |
| Language identifiers | [ISO 639 identifiers from iso-codes](https://salsa.debian.org/iso-codes-team/iso-codes) | Shortest available ISO language code for each upstream identifier, preserving distinctions without an ISO 639-1 code. |
| Corrections and territorial context | Primary source links under `sources` in the world database | Corrections include Austria’s German and regional official-language associations, Equatorial Guinea's capital, South African Sign Language, Swiss German/German distinctions, Spain's regional languages, the legislative capital of Sri Lanka, the status of Jerusalem and internationally recognized Ukrainian territory. |

## Interpreting the records

The 264 selectable records include states, dependent territories, leased areas and disputed geographical units. Each has a stable ID, one or more polygons, a focus point on land, a record classification, and provenance. Most IDs are ISO alpha-3. Where ISO has no code, the source's stable key identifies the feature. Kosovo retains the Countries dataset's `UNK` key. The classifications organize map records and convey no determination of sovereignty.

Natural Earth depicts de facto control in a specific source edition. Its polygon boundaries show generalized geography for a world atlas and can differ from internationally recognized boundaries. Some claims overlap or extend beyond the mapped area. In particular, the source depiction of Crimea differs from Ukraine's internationally recognized borders. Record notes identify selected disputes. Point-on-surface anchors are for navigation, and do not represent capitals or geographic centroids.

The record's revision is the import or editorial revision date. Each population estimate includes its own historical reference year. A missing date or absent population omits the statistic. `areaKm2` stores reported **total area**. The geometry and the area estimate can describe different territorial extents, especially for territories administered overseas. The language list contains source-listed languages and is an incomplete sample of living language communities. Country-level language association does not imply exclusive, uniform or national official status.

The starter capital quiz allows 52 curated single-answer targets. Multiple seats of government, disputed capitals, transitional jurisdictions and territories are excluded from this question type. Source-reported facts remain labeled accordingly pending an independent educational review.

## Rebuild and validate

The importer uses Python 3, GDAL Python bindings with GEOS, NumPy, Pillow with WebP support and the Debian `iso-codes` data files. Regeneration downloads the two pinned repositories and the Natural Earth raster. Dependencies are authoring tools only. Players download the generated local files.

```sh
/usr/bin/python3 tools/import-world.py --cache /tmp/terra-world-sources
/usr/bin/python3 tools/validate-world.py
```

The first command regenerates the world database, the hydrographic pack and the styled relief. The second checks every polygon and interior focus point, factual provenance, city coordinates, country and language references, and source timestamps.
