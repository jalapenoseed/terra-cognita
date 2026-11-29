#!/usr/bin/python3
"""Geometry and provenance checks for the shipped world data. Requires GDAL."""
from pathlib import Path
import json
from osgeo import ogr

root = Path(__file__).resolve().parents[1]
db = json.loads((root / "content/world.json").read_text())
records = db["countries"]
ids = {r["id"] for r in records}
assert len(ids) == len(records) >= 250
assert {r["iso2"] for r in records} >= {"FR","ZA","TV","VA","MC","KI","AQ","NZ","US","GN"}
place_ids = [c["id"] for r in records for c in r["cities"]]
assert len(place_ids) == len(set(place_ids))
for r in records:
    assert r["verification"] == "source-reported" and r["revision"]
    assert r["sources"] and set(r["sources"]) <= db["sources"].keys()
    assert r["id"] not in r["neighbors"] and set(r["neighbors"]) <= ids
    assert len(r["languages"]) == len(r["languageNames"])
    assert len(set(r["languages"])) == len(r["languages"])
    assert r["population"] is None or 1900 <= r["population"]["year"] <= int(db["revision"][:4])
    assert not r["quizCapital"] or (len(r["capital"]) == 1 and r["kind"] == "country")
    g = ogr.CreateGeometryFromJson(json.dumps(r["geometry"]))
    assert g.GetGeometryName() == "MULTIPOLYGON" and not g.IsEmpty() and g.IsValid(), r["id"]
    pt = ogr.Geometry(ogr.wkbPoint)
    pt.AddPoint_2D(*r["center"])
    assert g.Contains(pt), r["id"]
    for city in r["cities"]:
        lon, lat = city["center"]
        assert city["name"] and -180 <= lon <= 180 and -90 <= lat <= 90
features = json.loads((root / "content/hydrography.json").read_text())["features"]
assert len({f["id"] for f in features}) == len(features)
assert all(f["source"] in db["sources"] and f["name"] and f["kind"] in {"river","lake"} for f in features)
print(f"Validated {len(records)} unique polygons/label anchors, {sum(len(r['cities']) for r in records)} city locations, {len(features)} hydrographic features and {sum(r['quizCapital'] for r in records)} eligible quiz targets.")
