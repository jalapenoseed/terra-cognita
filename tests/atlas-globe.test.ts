import { describe, expect, it } from "vitest";
import { projection } from "../packages/map-engine/Atlas";
import type { Pair } from "../apps/web/types";

describe.each([
  [390, 844, 0.5, 0.42],
  [1440, 900, 0.6, 0.5],
  [844, 390, 0.5, 0.5],
  [768, 1024, 0.5, 0.5],
])("globe projection at %i × %i", (width, height, x, y) => {
  it("positions the facing point clear of the departure card", () => {
    const view = { lon: 119, lat: 25, zoom: 1.04, globe: true };
    const map = projection(width, height, view);
    expect(map.place([view.lon, view.lat])).toEqual([width * x, height * y]);
    expect(map.place([-61, -25])).toBeNull();
    expect(map.invert(0, 0)).toBeNull();
  });

  it("picks the displayed point at varied rotations and zoom levels, including across the date line", () => {
    for (const zoom of [0.78, 1.04, 3.4]) {
      for (const [lon, lat] of [
        [119, 25],
        [-175, -20],
        [163, 60],
      ]) {
        const map = projection(width, height, { lon, lat, zoom, globe: true });
        for (const [dx, dy] of [
          [0, 0],
          [13, 7],
          [-20, -6],
        ]) {
          const point: Pair = [((lon + dx + 540) % 360) - 180, lat + dy];
          const image = map.place(point);
          expect(image).toBeTruthy();
          const clicked = map.invert(...image!)!;
          expect(clicked[0]).toBeCloseTo(point[0], 7);
          expect(clicked[1]).toBeCloseTo(point[1], 7);
        }
      }
    }
  });
});
