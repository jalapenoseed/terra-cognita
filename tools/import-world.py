#!/usr/bin/python3
"""Rebuild the starter world atlas with Python, GDAL, numpy and Pillow.

Run /usr/bin/python3 tools/import-world.py [--cache /path/to/downloads].
The cache holds upstream files outside the repository.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import unicodedata
import urllib.request
from zipfile import ZipFile

import numpy as np
from osgeo import ogr
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[1]
REVISION = "2026-11-29"
NE = "ca96624a56bd078437bca8184e78163e5039ad19"
META = "5d15c0ff8c87ef2f1f8e944093522d4b2de2dd5b"
BASE = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{NE}/geojson/"
URLS = {
    "units.json": BASE + "ne_10m_admin_0_map_units.geojson",
    "countries.json": BASE + "ne_50m_admin_0_countries.geojson",
    "places10.json": BASE + "ne_10m_populated_places_simple.geojson",
    "rivers.json": BASE + "ne_50m_rivers_lake_centerlines.geojson",
    "lakes.json": BASE + "ne_50m_lakes.geojson",
    "meta.json": f"https://raw.githubusercontent.com/mledoze/countries/{META}/countries.json",
    "relief.zip": "https://naturalearth.s3.amazonaws.com/50m_raster/NE2_50M_SR_W.zip",
}
SOURCES = {
    "ne": {"title":"Natural Earth • administrative units and populated places","url":"https://www.naturalearthdata.com/","license":"Public domain","revision":NE},
    "countries": {"title":"Countries, by mledoze and contributors","url":"https://github.com/mledoze/countries","license":"ODbL 1.0","revision":META},
    "aut": {"title": "Austrian Business Service Portal • Official language", "url": "https://www.usp.gv.at/en/services/suchen-und-finden/lexikon/amtssprache.html", "revision": "2026-03-31"},
    "esp": {"title":"Government of Spain • Constitution and regional language status","url":"https://www.lamoncloa.gob.es/lang/en/espana/Paginas/constitution.aspx","revision":REVISION},
    "ukr": {"title":"UN General Assembly • Resolution 68/262","url":"https://mandates.un.org/mandate/A/RES/68/262","revision":"2014-03-27"},
    "jerusalem": {"title":"UN General Assembly • Status of Jerusalem","url":"https://mandates.un.org/mandate/A/RES/ES-10/19","revision":"2017-12-21"},
    "lka": {"title":"PCGN • Sri Lanka toponymic factfile","url":"https://assets.publishing.service.gov.uk/media/6512a2ae3d371800146d0b60/Sri_Lanka_Toponymic__Factfile.pdf","revision":"2023"},
    "gnq": {"title":"Equatorial Guinea • Presidential Decree 1/2026","url":"https://www.guineaecuatorialpress.com/noticias/decreto_ley_por_el_que_se_declara_la_ciudad_de_la_paz_djibloho_capital_de_la_republica_de_guinea_ecuatorial","revision":"2026-01-02"},
    "zaf": {"title":"South African Government • South Africa at a glance","url":"https://www.gov.za/about-sa/south-africa-glance","revision":REVISION},
    "che": {"title":"Swiss Federal Department of Foreign Affairs • Languages and dialects","url":"https://www.aboutswitzerland.eda.admin.ch/en/languages-and-dialects","revision":"2024-06-26"},
}
# Primary-source corrections or geographic notes. Divided, transitional or
# contested seats of government are excluded from the single-answer quiz.
QUIZ_COUNTRIES = set("""ARG AUS AUT BEL BRA CAN CHL CHN COL CRI CZE DEU DNK DOM ECU EGY ESP EST ETH FIN FRA GBR GHA GRC HRV HUN IRL ISL ITA JPN KEN KOR LVA LTU MAR MEX MNG NOR NZL PER PHL POL PRT ROU RWA SEN SWE THA TUR URY USA VNM""".split())
NOTES = {
    "PSE":"Palestine claims East Jerusalem as its capital. Ramallah serves as an administrative centre. The status of Jerusalem is disputed.",
    "ISR":"Israel identifies Jerusalem as its capital. The city's final status is internationally disputed.",
    "TWN":"Taiwan is self-governing. The People's Republic of China claims it as part of its territory.",
    "ESH":"Sovereignty over Western Sahara is disputed. The map uses Natural Earth's geographic depiction.",
    "UNK":"Kosovo declared independence in 2008. Recognition varies and Serbia claims the territory.",
    "SOL":"Somaliland has its own administration. Its international status is disputed.",
    "KAS":"India and Pakistan dispute the Siachen Glacier region.",
    "CYN":"Northern Cyprus has a separate administration. Its international status is disputed.",
    "ATA":"Territorial claims are governed by the Antarctic Treaty framework.",
    "GNQ":"A January 2026 decree designated Ciudad de la Paz as the capital.",
    "ZAF":"South Africa divides capital functions among three cities.",
    "UKR":"Natural Earth depicts some boundaries by control on the ground. The UN General Assembly affirms Ukraine’s territorial integrity within its internationally recognized borders, including Crimea.",
    "RUS":"Natural Earth depicts some boundaries by control on the ground. The UN General Assembly recognizes Crimea as Ukrainian territory.",
    "AUT":"German is Austria’s nationwide official language. Croatian, Slovenian and Hungarian also have official status in parts of the country.",
    "ESP":"Spanish is official nationwide. Other languages hold co-official status in particular autonomous communities.",
    "CHE":"Bern is the federal city and seat of government.",
    "NLD":"Amsterdam is the capital. The Hague is the seat of government.",
    "BOL":"Sucre is the constitutional capital. La Paz is the seat of government.",
    "LKA":"Sri Jayawardenepura Kotte houses Parliament. Colombo is the commercial capital.",
    "SWZ":"Mbabane is the administrative capital. Lobamba is the royal and legislative capital.",
    "NRU":"Nauru has no officially designated capital. Government offices are in Yaren District.",
    "IOT":"The Chagos Archipelago's sovereignty and administration are subjects of international agreements. This boundary is the source edition's depiction.",
}
SPECIAL_CAPITALS = {"PSE":["East Jerusalem (claimed)"],"GNQ":["Ciudad de la Paz"],"LKA":["Sri Jayawardenepura Kotte"],"SWZ":["Mbabane","Lobamba"],"NRU":[]}
DATA_LICENSE = "https://opendatacommons.org/licenses/odbl/1-0/"

def read(path):
    with path.open() as stream:
        return json.load(stream)

def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",",":")))

def feature_geometry(parts):
    polys = ogr.Geometry(ogr.wkbMultiPolygon)
    for raw in parts:
        geom = ogr.CreateGeometryFromJson(json.dumps(raw))
        if geom.GetGeometryName() == "POLYGON":
            polys.AddGeometry(geom)
        else:
            for piece in geom:
                polys.AddGeometry(piece)
    # Union internal boundaries (e.g. the constituent parts of the UK).
    geom = polys.UnionCascaded() if len(parts) > 1 else polys
    geom = geom.SimplifyPreserveTopology(0.053)
    data = json.loads(geom.ExportToJson(options=["COORDINATE_PRECISION=5"]))
    rounded=ogr.CreateGeometryFromJson(json.dumps(data))
    if not rounded.IsValid():
        data=json.loads(rounded.MakeValid().ExportToJson(options=["COORDINATE_PRECISION=5"]))
    if data["type"] == "Polygon":
        data={"type":"MultiPolygon","coordinates":[data["coordinates"]]}
    # RFC 7946 ring orientation. A repaired archipelago can otherwise contain
    # islands with opposite winding and invert part of a spherical renderer.
    for polygon in data["coordinates"]:
        for i,ring in enumerate(polygon):
            signed=sum(v[0]*w[1]-w[0]*v[1] for v,w in zip(ring,ring[1:]))
            if (signed>0) != (i==0):
                ring.reverse()
    return data

def label(value):
    return "".join(c.lower() for c in unicodedata.normalize("NFKD",value) if c.isalnum())

def generate(cache):
    raw_meta = {x["cca3"]: x for x in read(cache/"meta.json")}
    main = {p["ADM0_A3"]:p for f in read(cache/"countries.json")["features"] for p in [f["properties"]]}
    pieces, props = defaultdict(list), {}
    for f in read(cache/"units.json")["features"]:
        p = f["properties"]
        if p["TYPE"] == "Overlay":
            continue
        code = {"KOS":"UNK","NJM":"SJM","PFA":"PFA"}.get(p["GU_A3"],p["ISO_A3_EH"])
        if p["ADM0_A3"] == "UMI":
            code = "UMI"
        if code == "-99":
            code = p["GU_A3"]
        pieces[code].append(f["geometry"])
        props[code] = main.get(code,main.get(p["ADM0_A3"],p)) if code in raw_meta else p
    cities = defaultdict(list)
    for f in read(cache/"places10.json")["features"]:
        p=f["properties"]
        country = {"KOS":"UNK","PSX":"PSE","SAH":"ESH","SDS":"SSD"}.get(p["adm0_a3"],p["adm0_a3"])
        # Overseas places use their own country/territory wherever an ISO key is provided.
        iso_country = next((k for k,v in raw_meta.items() if v["cca2"]==p.get("iso_a2")),None)
        country = iso_country or country
        cities[country].append((bool(p["adm0cap"]),p["pop_max"],p["name"],f["geometry"]["coordinates"],p["ne_id"]))
    lang_table = read(Path("/usr/share/iso-codes/json/iso_639-3.json"))["639-3"]
    iso_lang = {x["alpha_3"]: x.get("alpha_2",x["alpha_3"]) for x in lang_table}
    records = []
    for code in sorted(pieces):
        meta = raw_meta.get(code,{})
        p = props[code]
        geometry = feature_geometry(pieces[code])
        name = meta.get("name",{}).get("common") or p["NAME_LONG"]
        independent = meta.get("independent")
        disputed = code in ("ESH","UNK","TWN","CYN","KAS","SOL","PSE","IOT","FLK","PFA") or p["TYPE"] in ("Disputed","Indeterminate","Lease")
        kind = "region" if code=="ATA" else "disputed" if disputed else "country" if independent else "territory"
        if code=="ISR":kind="country"
        # Aggregate metrics are only imported for the same mapped jurisdiction.
        same_admin = code in main or code in ("PSE","ESH","SSD","UNK")
        pop = p.get("POP_EST")
        population = {"value":round(pop),"year":p["POP_YEAR"]} if same_admin and pop and pop>0 and p.get("POP_YEAR",0)>0 else None
        if code in ("SJM","UMI"):population=None
        region = meta.get("region") or p["CONTINENT"]
        if region=="Americas":region="South America" if meta["subregion"]=="South America" else "North America"
        if code=="ATA":region="Antarctica"
        # Natural Earth's country labels avoid water centroids for elongated territories.
        center=[p["LABEL_X"],p["LABEL_Y"]]
        if not same_admin and meta.get("latlng"):center=list(reversed(meta["latlng"]))
        languages = dict(meta.get("languages",{}))
        inside=ogr.CreateGeometryFromJson(json.dumps(geometry))
        hint=ogr.Geometry(ogr.wkbPoint)
        hint.AddPoint_2D(*center)
        if not inside.Contains(hint):
            primary=max(inside,key=lambda g:g.GetArea())
            interior=primary.PointOnSurface()
            center=[interior.GetX(), interior.GetY()]
        if code=="AUT":languages={"deu":"German",**languages,"hrv":"Croatian","slv":"Slovenian","hun":"Hungarian"}
        if code=="ESP":languages.update({"cat":"Catalan / Valencian","eus":"Basque","glg":"Galician","oc-aranes":"Aranese"})
        if code=="ZAF":languages["sfs"]="South African Sign Language"
        if code=="CHE":languages["deu"]="German"
        cap = SPECIAL_CAPITALS.get(code,meta.get("capital",[]))
        cap_labels={label(n) for n in cap}
        named_cities=sorted(cities[code],key=lambda x:(label(x[2]) not in cap_labels,-x[1],x[2]))[:8]
        sources=["ne"] + (["countries"] if meta else []) + ([code.lower()] if code.lower() in SOURCES else [])
        if code=="RUS":sources.append("ukr")
        if code in ("PSE","ISR"):sources.append("jerusalem")
        rec={"id":code,"name":name,"officialName":meta.get("name",{}).get("official") or p["FORMAL_EN"] or name,
           "nativeNames":{iso_lang.get(k,k):v["common"] for k,v in meta.get("name",{}).get("native",{}).items()},
           "iso2":meta.get("cca2"),"region":region,"subregion":meta.get("subregion") or p["SUBREGION"],
           "center":[round(x,6) for x in center],"capital":cap,"quizCapital":code in QUIZ_COUNTRIES and len(cap)==1,
           "cities":[{"id":f"ne-place-{place_id}","name":n,"center":[round(v,4) for v in coords]} for _,_,n,coords,place_id in named_cities],
           "languages":[iso_lang.get(k,k) for k in languages],"languageNames":list(languages.values()),
           "currencies":list(meta.get("currencies",{})),"neighbors":[n for n in meta.get("borders",[]) if n in pieces],
           "areaKm2":meta.get("area"),"population":population,"flag":meta.get("flag",""),"kind":kind,
           "note":NOTES.get(code,p.get("NOTE_BRK") or ""),"sources":sources,"verification":"source-reported","revision":"2026-11-30" if code=="AUT" else REVISION,
           "geometry":geometry}
        records.append(rec)
    actual = {r["id"] for r in records}
    assert actual >= set(raw_meta), set(raw_meta) - actual
    assert all(r["geometry"]["type"]=="MultiPolygon" for r in records)
    records.sort(key=lambda r:r["name"])
    dump(ROOT/"content/world.json",{"version":1,"revision":max(r["revision"] for r in records),"license":"ODbL-1.0","licenseUrl":DATA_LICENSE,"sources":SOURCES,"countries":records})
    hydro=[]
    for file,kind in [("rivers","river"),("lakes","lake")]:
        for i,f in enumerate(read(cache/(file+".json"))["features"]):
            p=f["properties"]
            if not p.get("name") or p["scalerank"]>3:continue
            g=ogr.CreateGeometryFromJson(json.dumps(f["geometry"])).SimplifyPreserveTopology(0.05)
            hydro.append({"id":f"{kind}-{i}","name":p.get("name_en") or p["name"],"kind":kind,"source":"ne","geometry":json.loads(g.ExportToJson(options=["COORDINATE_PRECISION=4"]))})
    dump(ROOT/"content/hydrography.json",{"version":1,"revision":REVISION,"source":"ne","features":hydro})
    print(f"{len(records)} map records; {sum(r['quizCapital'] for r in records)} quiz capitals; {len(hydro)} named hydrographic features")

def render_relief(cache):
    with ZipFile(cache/"relief.zip") as archive:
        path=cache/"map-relief.tif"
        if not path.exists():
            path.write_bytes(archive.read("NE2_50M_SR_W/NE2_50M_SR_W.tif"))
    im = Image.open(path).convert("RGB").resize((2560,1280), Image.Resampling.LANCZOS)
    a = np.asarray(im).astype(float)
    red,green,blue = a.transpose(2,0,1)
    ocean = np.clip((blue-red-8)/24,0,1)*np.clip((blue-green+2)/14,0,1)
    # Keep bathymetry and local terrain luminance. Tint the water ink blue
    # and land olive/parchment to match the studio's antique field atlas.
    depth = (red*0.26+green*0.52+blue*0.22-130)/90
    sea=np.stack([28+depth*22,58+depth*42,69+depth*44],axis=-1)
    land= np.stack([red*.93+4,green*.89+7,blue*.75+12],axis=-1)
    final = Image.fromarray(np.clip(land*(1-ocean[:,:,None])+sea*ocean[:,:,None],0,255).astype("uint8"))
    final=ImageEnhance.Sharpness(final).enhance(1.48)
    (ROOT/"assets").mkdir(exist_ok=True)
    final.save(ROOT/"assets/world-relief.webp",quality=83,method=5)
    print("2560 × 1280 Natural Earth II atlas relief")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--cache",type=Path,default=Path("/tmp/terra-world-sources"))
    args=parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    for key,url in URLS.items():
        if not (args.cache/key).exists():urllib.request.urlretrieve(url,args.cache/key)
    generate(args.cache)
    render_relief(args.cache)
