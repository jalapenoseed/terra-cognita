import { geoArea } from "d3-geo";
import type { Polygon, MultiPolygon } from "geojson";
export function sphericalGeometry(
  g: Polygon | MultiPolygon,
): Polygon | MultiPolygon {
  if (geoArea(g) <= 2 * Math.PI) return g;
  return g.type === "MultiPolygon"
    ? {
        type: "MultiPolygon",
        coordinates: g.coordinates.map((p) => p.map((r) => [...r].reverse())),
      }
    : {
        type: "Polygon",
        coordinates: g.coordinates.map((r) => [...r].reverse()),
      };
}
