#!/usr/bin/env python3
"""Compile country readings from a pinned archive and small territory references."""

import argparse
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
import io
import json
import re
import tarfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "tools/guide-sources"
OUTPUT = ROOT / "content/country-guides"
REV = "783ed27f7a1116663c10e7b39d162d0c4500505d"
SOURCE = "https://github.com/factbook/factbook.json/blob/" + REV + "/"
EDITION = "22 January 2026 archive"
SECTIONS = dict(geography="Physical geography", history="Historical background",
                society="People and settlement", economy="Economy and livelihoods",
                government="Government and institutions")
FIELDS = {
    "geography": [("Geography", "Location"), ("Geography", "Terrain"), ("Geography", "Climate"),
                  ("Geography", "Natural resources")],
    "history": [("Introduction", "Background"), ("Government", "Independence")],
    "society": [("People and Society", "Population distribution"), ("People and Society", "Languages"),
                ("Government", "Country name", "etymology")],
    "economy": [("Economy", "Economic overview"), ("Economy", "Industries"),
                ("Economy", "Agricultural products")],
    "government": [("Government", "Government type"), ("Government", "Legal system")],
}
LABELS = {"Population distribution": "Settlement patterns", "etymology": "Origin of the name",
          "Background": "Historical background", "Government type": "Form of government"}
FR_AREAS = dict(GUF="French Guiana", GLP="Guadeloupe", MTQ="Martinique",
                MYT="Mayotte", REU="Reunion")
# These names apply to the source fields below, including records whose map
# unit has a broader scope than a single archived Factbook entry.
SCOPES = {"we": "West Bank", "gz": "Gaza Strip", "sv": "Svalbard", "jn": "Jan Mayen",
          "um": "Pacific island group", "wq": "Wake Island", "bq": "Navassa Island"}


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.chunks = []

    def handle_starttag(self, tag, _attrs):
        if tag in ("br", "p", "ul", "li"):
            self.chunks.append("\n\n")

    def handle_endtag(self, tag):
        if tag in ("p", "li"):
            self.chunks.append("\n\n")

    def handle_data(self, data):
        self.chunks.append(data)


def clean(raw):
    parser = PlainText()
    parser.feed(raw)
    text = "".join(parser.chunks)
    paragraphs = [" ".join(p.split()) for p in re.split(r"(?:\s*\n){2,}", text)]
    return "\n\n".join(p for p in paragraphs if p)


def read(path):
    return json.loads(path.read_text())


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n")


def load_archive(directory):
    if directory:
        return {p.relative_to(directory).as_posix(): read(p) for p in directory.glob("*/*.json")}
    url = "https://codeload.github.com/factbook/factbook.json/tar.gz/" + REV
    with urlopen(url, timeout=60) as response:
        raw = response.read()
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tar:
        items = {}
        for i in tar:
            path = Path(i.name)
            if i.isfile() and len(path.parts) == 3 and path.suffix == ".json":
                items["/".join(path.parts[1:])] = json.load(tar.extractfile(i))
        return items


def french_region(node, area):
    # Source labels each territory explicitly. Extract only its own clause.
    joined = "\n\n".join(clean(v) for v in node.values() if isinstance(v, str))
    for line in joined.split("\n\n"):
        key, sep, value = line.partition(":")
        if sep and (area == key.strip() or (area in ("Guadeloupe", "Martinique")
                                           and key.strip() == "Guadeloupe and Martinique")):
            return value.strip()
    return ""


def extract(raw, path, french=None):
    node = raw
    for key in path:
        node = node.get(key, {}) if isinstance(node, dict) else {}
    if french:
        return french_region(node, french)
    text = clean(node.get("text", "")) if isinstance(node,dict) else ""
    # Some editions use an inner Languages field with the source's note outside.
    if not text and path[-1] == "Languages" and isinstance(node,dict):
        text = clean(node.get("Languages", {}).get("text", "")) if isinstance(node.get("Languages"),dict) else ""
    if text.strip(" .").lower() in ("", "na", "n/a", "none", "not applicable", "no data"):
        return ""
    # Avoid presenting estimates without a reference period. Where the source
    # supplies a numeric date in a note, retain it with the statement.
    note = clean(node.get("note","")) if isinstance(node.get("note"), str) else ""
    if path[-1] in ("Languages", "Agricultural products") and note:
        text += "\n\n" + note
    if "%" in text and not re.search(r"\b(?:18|19|20)\d\d\b", text):
        return ""
    return text


def section_list(entries):
    return [dict(id=key, title=title, entries=entries[key]) for key, title in SECTIONS.items() if entries[key]]


def archive_guide(code, filenames, docs, french=None):
    entries = defaultdict(list)
    for file in filenames:
        scope = SCOPES[Path(file).stem] if len(filenames)>1 else ""
        for section, fields in FIELDS.items():
            if french and section != "geography":
                continue
            for field in fields:
                text = extract(docs[file],field,french)
                if not text:
                    continue
                # The linked distribution image lives on the original site.
                text=text.replace(", as shown in this population distribution map", "")
                if code=="COD" and field[-1]=="Population distribution":
                    text=text.replace("Kinshasha", "Kinshasa")
                label = LABELS.get(field[-1], field[-1])
                e = dict(label=f"{scope} · {label}" if scope else label, text=text)
                if scope: e["sourceUrl"] = SOURCE + file
                entries[section].append(e)
    source = dict(title="CIA · The World Factbook", url=SOURCE+filenames[0],
                  edition=EDITION, revision="2026-01-22")
    if len(filenames)>1:
        source["references"] = [{"title":SCOPES[Path(f).stem],"url":SOURCE+f} for f in filenames]
    return dict(id=code,source=source,sections=section_list(entries))


def build(docs):
    mapping=read(INPUT/"factbook-crosswalk.json")
    local=read(INPUT/"local-readings.json")
    world=read(ROOT/"content/world.json")["countries"]
    OUTPUT.mkdir(exist_ok=True)
    regions=defaultdict(dict)
    stats=defaultdict(Counter)
    index={}
    for r in world:
        code=r["id"]
        if code in local:
            info=local[code]
            entries=defaultdict(list)
            for key,label,text in info["entries"]:
                entries[key].append(dict(label=label,text=text))
            guide=dict(id=code,source=dict(title=info["title"],url=info["url"],edition=info["edition"],
                                            revision="2026-11-30"),sections=section_list(entries))
            coverage="editorial"
        elif code in FR_AREAS:
            guide=archive_guide(code,["europe/fr.json"],docs,FR_AREAS[code])
            coverage="named-territory-excerpt"
        else:
            files=mapping[code]  # Fail on an unmatched identifier.
            guide=archive_guide(code,files,docs)
            coverage="multi-entry" if len(files)>1 else "direct"
        if not guide["sections"]:
            raise ValueError(f"No readable facts for {code}")
        guide["coverage"]=coverage
        region=re.sub("[^a-z0-9]+","-",r["subregion"].casefold()).strip("-") or "polar"
        regions[region][code]=guide
        index[code]=region
        for s in guide["sections"]:
            stats[r["kind"]][s["id"]]+=1
        stats["coverage"][coverage]+=1
    save(OUTPUT/"index.json",index)
    for region,records in sorted(regions.items()):
        save(OUTPUT/(region+".json"),records)
    for stale in OUTPUT.glob("*.json"):
        if stale.stem not in set(regions)|{"index"}:
            stale.unlink()
    print(json.dumps({**stats,"records":len(index),"regionalPacks":len(regions)},indent=2))


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive-dir",type=Path,help="Local checkout of the pinned snapshot")
    args=parser.parse_args()
    build(load_archive(args.archive_dir))
