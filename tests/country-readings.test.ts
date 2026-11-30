import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadCountryGuide } from "../packages/country-guide";

const world = JSON.parse(readFileSync(new URL("../content/world.json", import.meta.url), "utf8"));
const records: { id: string; kind: string; languages: string[]; sources: string[] }[] = world.countries;
const allTopics = ["geography", "history", "society", "economy", "government"];

describe("source-backed country readings", () => {
  it("loads every atlas ID and checks completeness by place type", async () => {
    let completeCountries = 0;
    let entries = 0;
    for (const record of records) {
      const guide = await loadCountryGuide(record.id);
      expect(guide?.id, record.id).toBe(record.id);
      expect(guide?.source.url).toMatch(/^https:\/\//);
      expect(guide?.source.revision).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(guide!.sections.length).toBeGreaterThan(0);
      if (record.kind === "country") {
        expect(guide!.sections.map(s => s.id)).toEqual(allTopics);
        completeCountries++;
      }
      for (const s of guide!.sections) {
        expect(s.entries.length).toBeGreaterThan(0);
        for (const entry of s.entries) {
          expect(entry.text.trim()).toBeTruthy();
          expect(entry.text).not.toMatch(/<\/?[a-zA-Z]+[\s>]|&(?:nbsp|amp|lt|gt);/);
          expect(entry.label.trim()).toBeTruthy();
          entries++;
        }
      }
    }
    expect(completeCountries).toBeGreaterThanOrEqual(194);
    expect(entries).toBeGreaterThan(3000);
  });
  it("keeps overseas place readings scoped to the named territory", async () => {
    const guiana = await loadCountryGuide("GUF");
    expect(guiana?.coverage).toBe("named-territory-excerpt");
    expect(guiana?.sections.map(s => s.id)).toEqual(["geography"]);
    const text = guiana!.sections[0].entries.map(e => e.text).join(" ");
    expect(text).toMatch(/Brazil and Suriname/i);
    expect(text).not.toMatch(/metropolitan France|Pyrenees|Mayotte|Martinique/i);

    const palestine = await loadCountryGuide("PSE");
    expect(palestine?.source.references?.map(x => x.title)).toEqual(["West Bank", "Gaza Strip"]);
    for (const e of palestine!.sections.flatMap(s => s.entries)) {
      expect(e.label).toMatch(/^(West Bank|Gaza Strip) · /);
      expect(e.sourceUrl).toMatch(/middle-east\/(?:we|gz)\.json$/);
    }
    const arctic = await loadCountryGuide("SJM");
    expect(arctic?.source.references?.map(x => x.title)).toEqual(["Svalbard", "Jan Mayen"]);
    expect((await loadCountryGuide("BRT"))?.source.title).toMatch(/Durham/);
    expect(await loadCountryGuide("NO_SUCH_PLACE")).toBeNull();
    expect(await loadCountryGuide("toString")).toBeNull();
  });
  it("keeps similarly named countries and their source codes distinct", async () => {
    const cases = {
      COD: ["africa/cg.json", "Kinshasa"],
      COG: ["africa/cf.json", "Brazzaville"],
      DOM: ["central-america-n-caribbean/dr.json", "Hispaniola"],
      DMA: ["central-america-n-caribbean/do.json", "Caribbean"],
      AUT: ["europe/au.json", "German"],
      AUS: ["australia-oceania/as.json", "Tasmania"],
    };
    for (const [id, [file, term]] of Object.entries(cases)) {
      const guide = await loadCountryGuide(id);
      expect(guide?.source.url.endsWith(file)).toBe(true);
      expect(JSON.stringify(guide?.sections).toLowerCase()).toContain(term.toLowerCase());
    }
    const austria = records.find(r => r.id === "AUT");
    expect(austria?.languages).toContain("de");
    expect(austria?.sources).toContain("aut");
  });
});
