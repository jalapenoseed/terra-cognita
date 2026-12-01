import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  areas,
  countryView,
  regionOf,
  regionalView,
  regionSlug,
} from "../packages/map-engine/exploration";
import { decodeLink, linkTo } from "../apps/web/navigation";
import type { Country } from "../apps/web/types";

const places: Country[] = JSON.parse(
  readFileSync("content/world.json", "utf8"),
).countries;
it("opens at world and round-trips each inhabited or uninhabited regional directory", () => {
  expect(decodeLink("").address).toEqual({ level: "world" });
  expect(new Set(places.map(regionOf))).toEqual(new Set(areas));
  for (const region of areas) {
    const hash = "#region/" + regionSlug(region);
    expect(decodeLink(hash).address).toEqual({ level: "region", region });
    expect(linkTo(decodeLink(hash))).toEqual(hash);
    expect(regionalView(region, 390, 340).globe).toBe(false);
  }
});
it("frames every country on both a phone and a desktop, including islands at the dateline", () => {
  for (const c of places)
    for (const [w, h] of [
      [390, 355],
      [900, 820],
    ]) {
      const v = countryView(c, w, h);
      expect(v.lon).toBeGreaterThanOrEqual(-180);
      expect(v.lon).toBeLessThan(180);
      expect(Math.abs(v.lat)).toBeLessThanOrEqual(90);
      expect(v.zoom).toBeGreaterThanOrEqual(0.78);
      expect(v.zoom).toBeLessThanOrEqual(100);
    }
  expect(
    Math.abs(countryView(places.find((c) => c.id === "FJI")!, 390, 355).lon),
  ).toBeGreaterThan(170);
});
