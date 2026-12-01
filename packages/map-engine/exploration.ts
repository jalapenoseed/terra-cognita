import type { Country, Pair } from "../../apps/web/types";
import type { View } from "./Atlas";

export type AtlasAddress =
  | { level: "world" }
  | { level: "region"; region: string }
  | { level: "country" };
export const wholeEarth: AtlasAddress = { level: "world" };
export const arrivalGlobe: View = { lon: 17, lat: 16, zoom: 0.94, globe: true };
export const maxZoom = (globe: boolean) => (globe ? 8 : 100);
export const wrap = (n: number) => (((n % 360) + 540) % 360) - 180;

// A regional opening frame can emphasize the mainland while its directory
// still reaches every outlying island and dependent territory.
const frames: Record<string, [number, number, number, number]> = {
  "Northern Africa": [15, 28, 60, 30],
  "Western Africa": [-3, 12, 34, 19],
  "Middle Africa": [19, 0, 31, 27],
  "Eastern Africa": [39, -2, 37, 43],
  "Southern Africa": [24, -26, 28, 19],
  "Northern Europe": [10, 60, 55, 24],
  "Western Europe": [3, 48, 17, 15],
  "Central Europe": [13, 49, 21, 13],
  "Southern Europe": [10, 41, 44, 17],
  "Southeast Europe": [21, 43, 17, 13],
  "Eastern Europe": [39, 53, 47, 27],
  "Western Asia": [43, 31, 42, 31],
  "Central Asia": [67, 44, 38, 25],
  "Southern Asia": [77, 24, 51, 36],
  "Eastern Asia": [116, 36, 64, 36],
  "South-Eastern Asia": [111, 8, 53, 35],
  "North America": [-103, 49, 110, 63],
  "Central America": [-87, 13, 22, 15],
  Caribbean: [-73, 18, 29, 17],
  "South America": [-62, -18, 62, 70],
  "Australia and New Zealand": [151, -30, 63, 38],
  Melanesia: [160, -11, 51, 24],
  Micronesia: [158, 10, 62, 20],
  Polynesia: [-157, -14, 78, 34],
  Antarctica: [8, -76, 175, 30],
  "Southern Ocean islands": [33, -52, 145, 23],
};
export const areas = Object.keys(frames);
export const regionSlug = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export function regionOf(c: Country) {
  if (c.region === "Antarctic" || c.subregion === "Seven seas (open ocean)")
    return "Southern Ocean islands";
  return c.subregion;
}
export function fitView(center: Pair, span: Pair, w: number, h: number): View {
  const base = Math.max(w / 369, h / (w < 650 ? 136 : 174));
  const scale = Math.min(
    (w * 0.84) / Math.max(span[0], 1),
    (h * 0.73) / Math.max(span[1], 1),
  );
  return {
    lon: wrap(center[0]),
    lat: center[1],
    zoom: Math.max(0.78, Math.min(maxZoom(false), scale / base)),
    globe: false,
  };
}
export function regionalView(region: string, w: number, h: number): View {
  const [lon, lat, dx, dy] = frames[region] || [0, 0, 360, 180];
  return fitView([lon, lat], [dx, dy], w, h);
}
export function countryView(c: Country, w: number, h: number): View {
  const [lon, lat] = c.center;
  const limit = Math.max(3, Math.min(100, Math.sqrt(c.areaKm2 || 900) / 45));
  let west = 0,
    east = 0,
    south = 0,
    north = 0;
  const polygons =
    c.geometry?.type === "Polygon"
      ? [c.geometry.coordinates]
      : c.geometry?.coordinates || [];
  for (const ring of polygons.map((p) => p[0])) {
    // Skip distant possessions when framing the principal part of the country.
    if (
      !ring.some(
        ([x, y]) =>
          Math.abs(wrap(x - lon)) < limit && Math.abs(y - lat) < limit,
      )
    )
      continue;
    for (const [x, y] of ring) {
      const dx = wrap(x - lon);
      west = Math.min(west, dx);
      east = Math.max(east, dx);
      south = Math.min(south, y - lat);
      north = Math.max(north, y - lat);
    }
  }
  if (!polygons.length) {
    for (const city of c.cities) {
      const dx = wrap(city.center[0] - lon),
        dy = city.center[1] - lat;
      west = Math.min(west, dx);
      east = Math.max(east, dx);
      south = Math.min(south, dy);
      north = Math.max(north, dy);
    }
  }
  return fitView(
    [lon + (west + east) / 2, lat + (south + north) / 2],
    [Math.max(2.4, east - west), Math.max(2.4, north - south)],
    w,
    h,
  );
}
