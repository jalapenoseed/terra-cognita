import { readFileSync } from "node:fs";
import { geoArea, geoContains } from "d3-geo";
import { describe, expect, it } from "vitest";
import type { MultiPolygon, Position } from "geojson";

type Record = {
  id: string;
  center: [number, number];
  geometry: MultiPolygon;
  sources: string[];
  languages: string[];
  languageNames: string[];
  neighbors: string[];
  capital: string[];
  quizCapital: boolean;
  population: { year: number; value: number } | null;
};
const world = JSON.parse(
  readFileSync(new URL("../content/world.json", import.meta.url), "utf8"),
) as {
  countries: Record[];
  sources: { [id: string]: { url: string } };
};
function signedArea(ring: Position[]) {
  return ring.slice(0, -1).reduce((sum, a, i) => {
    const b = ring[i + 1];
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0);
}

describe("published world database", () => {
  it("keeps islands, interior rings and selectable country anchors on the correct side of a globe", () => {
    for (const place of world.countries) {
      for (const polygon of place.geometry.coordinates) {
        polygon.forEach((ring, i) => {
          expect(signedArea(ring) > 0, place.id).toBe(i === 0);
        });
      }
      // Spherical D3 paths expect the opposite orientation to RFC 7946.
      const geometry: MultiPolygon = {
        type: "MultiPolygon",
        coordinates: place.geometry.coordinates.map((p) =>
          p.map((r) => [...r].reverse()),
        ),
      };
      expect(geoArea(geometry), place.id).toBeLessThan(2 * Math.PI);
      expect(geoContains(geometry, place.center), place.id).toBe(true);
    }
  });
  it("resolves neighboring records, factual attribution and language relationships", () => {
    const ids = new Set(world.countries.map((r) => r.id));
    expect(ids.size).toBe(world.countries.length);
    for (const place of world.countries) {
      expect(place.sources.length).toBeGreaterThan(0);
      for (const source of place.sources)
        expect(world.sources[source]?.url).toMatch(/^https:\/\//);
      for (const neighbor of place.neighbors)
        expect(ids.has(neighbor)).toBe(true);
      expect(place.languages.length).toBe(place.languageNames.length);
      if (place.population) expect(place.population.year).toBeGreaterThan(1900);
      if (place.quizCapital) expect(place.capital).toHaveLength(1);
    }
  });
});
