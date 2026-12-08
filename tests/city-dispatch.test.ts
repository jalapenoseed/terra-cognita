import { describe, expect, it } from "vitest";
import world from "../content/world.json";
import type { Country, Pair } from "../apps/web/types";
import { cityDispatchVariantCount, generateCityDispatch } from "../packages/atlas-dispatch/generate";

function country(points: { name: string; center: Pair }[]): Country {
  return {
    id: "TEST", iso2: "TT", name: "Test territory", officialName: "Test territory", region: "", subregion: "",
    center: [0, 0], capital: [], cities: points, languages: [], languageNames: [], currencies: [], neighbors: [],
    areaKm2: null, population: null, flag: "", kind: "test", note: "", sources: ["ne"], quizCapital: false,
    geometry: { type: "Polygon", coordinates: [[[-20, -20], [20, -20], [20, 20], [-20, 20], [-20, -20]]] },
  };
}
const northSouth = country([{ name: "South", center: [1, -15] }, { name: "Middle", center: [1, -10] }, { name: "North", center: [1, -5] }]);

describe("atlas city dispatch generator", () => {
  it("creates a real three-city comparison with one clue for each marker", () => {
    const result = generateCityDispatch(northSouth)!;
    expect(result.kind).toBe("cities");
    expect(result.sites).toHaveLength(3);
    expect(result.clues).toHaveLength(3);
    expect(new Set(result.clues.map((c) => c.targetId))).toEqual(new Set(result.sites.map((s) => s.id)));
    expect(result.clues.every((c) => c.prompt.startsWith("Of these three cities"))).toBe(true);
    expect(result.clues.find((c) => c.prompt.includes("furthest north"))?.targetId).toBe(result.sites.find((s) => s.name === "North")?.id);
    expect(result.clues.find((c) => c.prompt.includes("between"))?.targetId).toBe(result.sites.find((s) => s.name === "Middle")?.id);
    expect(result.clues.every((c) => !c.prompt.includes("mainland"))).toBe(true);
    expect(result.sourceUrl).toBe("https://www.naturalearthdata.com/");
    expect(result.sites.every((s) => !s.sourceId && s.sourceUrl === result.sourceUrl)).toBe(true);
  });
  it("uses signed longitude correctly west of Greenwich and skips tied latitude questions", () => {
    const result = generateCityDispatch(country([{ name: "West", center: [-120, 25] }, { name: "Middle", center: [-110, 25] }, { name: "East", center: [-100, 25] }]))!;
    expect(result.clues.every((c) => !c.prompt.includes("north") && !c.prompt.includes("south"))).toBe(true);
    expect(result.clues.find((c) => c.prompt.includes("furthest east"))?.targetId).toBe(result.sites.find((s) => s.name === "East")?.id);
    expect(result.clues.find((c) => c.prompt.includes("furthest west"))?.targetId).toBe(result.sites.find((s) => s.name === "West")?.id);
  });
  it("declines missing, invalid, duplicate, cramped and dateline-split marker groups", () => {
    expect(generateCityDispatch({ ...northSouth, geometry: null })).toBeNull();
    expect(generateCityDispatch(country([]))).toBeNull();
    expect(generateCityDispatch(country([{ name: "A", center: [0, 0] }, { name: "B", center: [.1, .1] }, { name: "C", center: [.2, .2] }]))).toBeNull();
    expect(generateCityDispatch(country([{ name: "A", center: [0, 0] }, { name: "B", center: [.5, .5] }, { name: "C", center: [50, 50] }]))).toBeNull();
    expect(generateCityDispatch(country([{ name: "São  Town", center: [1, 1] }, { name: "Sao Town", center: [5, 5] }, { name: "Elsewhere", center: [10, 10] }]))).toBeNull();
    expect(generateCityDispatch(country([{ name: "A", center: [179, 0] }, { name: "B", center: [-179, 2] }, { name: "C", center: [-177, 4] }]))).toBeNull();
    for (const value of [NaN, Infinity, 181]) expect(generateCityDispatch(country([{ name: "A", center: [value, 0] }, { name: "B", center: [1, 2] }, { name: "C", center: [3, 4] }]))).toBeNull();
  });
  it("handles islands as points without inventing coastal or mainland claims", () => {
    const islands = country([{ name: "Island A", center: [175, -20] }, { name: "Island B", center: [176, -17] }, { name: "Island C", center: [178, -15] }]);
    const result = generateCityDispatch(islands)!;
    expect(result).toBeTruthy();
    expect(result.clues.every((clue) => !/mainland|inland|coast|island/i.test(clue.prompt + clue.direction))).toBe(true);
  });
  it("supports reproducible bounded variants without mutating the source record", () => {
    const source = country([...northSouth.cities, { name: "Fourth", center: [5, 0] }, { name: "Fifth", center: [-6, 10] }]);
    const before = JSON.stringify(source);
    const count = cityDispatchVariantCount(source);
    expect(count).toBeGreaterThan(1);
    expect(generateCityDispatch(source, count)).toEqual(generateCityDispatch(source, 0));
    expect(generateCityDispatch(source, -1)).toEqual(generateCityDispatch(source, count - 1));
    expect(generateCityDispatch(source, NaN)).toEqual(generateCityDispatch(source, 0));
    expect(JSON.stringify(source)).toBe(before);
    const unique = new Set(Array.from({ length: count }, (_, i) => generateCityDispatch(source, i)!.sites.map((s) => s.id).sort().join("|")));
    expect(unique.size).toBe(count);
    const output = generateCityDispatch(source)!;
    const originalLongitude = output.sites[0].coordinates[0];
    output.sites[0].coordinates[0] = 179;
    expect(generateCityDispatch(source)!.sites[0].coordinates[0]).toBe(originalLongitude);
  });
  it("produces truthful comparisons throughout the existing atlas and measures playable coverage", () => {
    let eligible = 0, variants = 0;
    for (const record of world.countries) {
      const input = record as Country;
      const count = cityDispatchVariantCount(input);
      if (!count) continue;
      eligible++;
      variants += count;
      for (const index of new Set([0, count - 1])) {
        const result = generateCityDispatch(input, index)!;
        expect(result.countryId).toBe(record.id);
        for (const clue of result.clues) {
          const axis = clue.id.endsWith("-latitude") ? 1 : 0;
          const sorted = [...result.sites].sort((a, b) => a.coordinates[axis] - b.coordinates[axis]);
          const correctRank = clue.prompt.includes("between") ? 1 : /furthest (north|east)/.test(clue.prompt) ? 2 : 0;
          expect(clue.targetId).toBe(sorted[correctRank].id);
          const target = sorted[correctRank].coordinates[axis];
          const adjacentGaps = sorted.filter((_, i) => i !== correctRank).map((site) => Math.abs(site.coordinates[axis] - target));
          expect(Math.min(...adjacentGaps)).toBeGreaterThanOrEqual(.35 - 1e-9);
        }
      }
    }
    console.info(`City dispatch coverage: ${eligible} atlas records, ${variants} distinct three-city sessions, ${variants * 3} authored-rule comparison turns.`);
    expect(eligible).toBeGreaterThan(100);
    expect(variants).toBeGreaterThan(1000);
  });
});
