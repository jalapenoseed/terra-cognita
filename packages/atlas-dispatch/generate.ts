import type { Country, Pair } from "../../apps/web/types";
import type { DispatchClue, DispatchPack, DispatchSite } from "./model";

const MIN_SEPARATION_DEGREES = .36; // About 40 km on a great circle.
const MIN_ANSWER_GAP = .35;
const SOURCE = "https://www.naturalearthdata.com/";

type CityPoint = { id: string; name: string; coordinates: Pair };
type Trio = { cities: CityPoint[]; spacing: number; key: string };
// Atlas country records are immutable during play. Weak keys release cached work
// when a caller releases a record; cached trios contain no copied world geometry.
const trioCache = new WeakMap<Country, Trio[]>();

function hash(value: string) {
  let result = 2166136261;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return (result >>> 0).toString(36);
}

function cleanCities(country: Country): CityPoint[] {
  const names = new Set<string>();
  return country.cities.flatMap((city) => {
    const name = city.name.trim().replace(/\s+/g, " ");
    const normalized = name.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en");
    const coordinates = city.center;
    if (!name || names.has(normalized) || !Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite) || Math.abs(coordinates[0]) > 180 || Math.abs(coordinates[1]) >= 85) return [];
    names.add(normalized);
    return [{ id: `city-${hash(`${normalized}|${coordinates.join(",")}`)}`, name, coordinates: [...coordinates] as Pair }];
  }).sort((a, b) => a.id.localeCompare(b.id));
}

function angularDistance(a: Pair, b: Pair) {
  const radians = Math.PI / 180;
  const dlat = (b[1] - a[1]) * radians;
  const dlon = (b[0] - a[0]) * radians;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[1] * radians) * Math.cos(b[1] * radians) * Math.sin(dlon / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h)))) / radians;
}

function latitude(value: number) { return `${Math.abs(value).toFixed(1)}° ${value < 0 ? "S" : "N"}`; }
function longitude(value: number) { return `${Math.abs(value).toFixed(1)}° ${value < 0 ? "W" : "E"}`; }

function clueForCity(country: Country, cities: CityPoint[], target: CityPoint, key: string): DispatchClue | null {
  const choices: { gap: number; axis: number; order: number; clue: DispatchClue }[] = [];
  for (const axis of [1, 0]) {
    const ordered = [...cities].sort((a, b) => a.coordinates[axis] - b.coordinates[axis]);
    const index = ordered.findIndex((city) => city.id === target.id);
    const gaps = [index > 0 ? target.coordinates[axis] - ordered[index - 1].coordinates[axis] : Infinity,
      index < 2 ? ordered[index + 1].coordinates[axis] - target.coordinates[axis] : Infinity];
    const gap = Math.min(...gaps);
    if (gap + 1e-9 < MIN_ANSWER_GAP) continue;
    const dimension = axis === 1 ? "latitude" : "longitude";
    const format = axis === 1 ? latitude : longitude;
    const direction = axis === 1 ? "south to north" : "west to east";
    const rank = index === 0 ? (axis === 1 ? "south" : "west") : index === 2 ? (axis === 1 ? "north" : "east") : "middle";
    const prompt = index === 1
      ? `Of these three cities, which lies between the other two from ${direction}?`
      : `Of these three cities, which lies furthest ${rank}?`;
    const explanation = index === 1
      ? `From ${direction}: ${ordered.map((city) => `${city.name} (${format(city.coordinates[axis])})`).join(" → ")}. ${target.name} is the middle of these three cities.`
      : `${target.name} is furthest ${rank} among these three city points, at ${format(target.coordinates[axis])}. This comparison concerns the three shown cities, rather than all cities in ${country.name}.`;
    choices.push({ gap, axis, order: index, clue: {
      id: `cities-${country.id}-${key}-${target.id}-${dimension}`,
      targetId: target.id,
      title: index === 1 ? "Between two destinations" : `Find the ${rank}ern city`,
      prompt,
      direction: axis === 1
        ? "Compare signed latitudes: a larger value is farther north, even south of the equator."
        : "Compare signed longitudes: a larger value is farther east for these points, which do not cross the antimeridian.",
      explanation,
    } });
  }
  // Favor a clearly visible difference. Equal gaps prefer the familiar north/south axis.
  choices.sort((a, b) => b.gap - a.gap || b.axis - a.axis || a.order - b.order);
  return choices[0]?.clue ?? null;
}

function hasClearComparison(cities: CityPoint[], target: CityPoint) {
  return [0, 1].some((axis) => cities.every((city) => city.id === target.id || Math.abs(city.coordinates[axis] - target.coordinates[axis]) + 1e-9 >= MIN_ANSWER_GAP));
}

function computeCityTrios(country: Country): Trio[] {
  if (!country.geometry) return [];
  const cities = cleanCities(country);
  const trios: Trio[] = [];
  for (let a = 0; a < cities.length - 2; a++) for (let b = a + 1; b < cities.length - 1; b++) for (let c = b + 1; c < cities.length; c++) {
    const trio = [cities[a], cities[b], cities[c]];
    const longs = trio.map((city) => city.coordinates[0]);
    // The current north-up map does not unwrap a dateline-spanning city group.
    // Decline it instead of teaching an ambiguous or visually split east/west comparison.
    if (Math.max(...longs) - Math.min(...longs) > 180) continue;
    const distances = [angularDistance(trio[0].coordinates, trio[1].coordinates), angularDistance(trio[0].coordinates, trio[2].coordinates), angularDistance(trio[1].coordinates, trio[2].coordinates)];
    const spacing = Math.min(...distances);
    if (spacing < MIN_SEPARATION_DEGREES) continue;
    const latitudes = trio.map((city) => city.coordinates[1]);
    const latSpan = Math.max(...latitudes) - Math.min(...latitudes);
    const lonSpan = Math.max(...longs) - Math.min(...longs);
    const cosLatitude = Math.cos((Math.max(...latitudes) + Math.min(...latitudes)) / 2 * Math.PI / 180);
    const diagramSpan = Math.max(latSpan, lonSpan * cosLatitude);
    // Prevent two points collapsing together when the third point is much farther away.
    const diagramGaps = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => Math.hypot((trio[i].coordinates[0] - trio[j].coordinates[0]) * cosLatitude, trio[i].coordinates[1] - trio[j].coordinates[1]));
    if (Math.min(...diagramGaps) / diagramSpan < .18) continue;
    const key = hash(trio.map((city) => city.id).join("|"));
    if (!trio.every((city) => hasClearComparison(trio, city))) continue;
    trios.push({ cities: trio, spacing, key });
  }
  return trios.sort((a, b) => b.spacing - a.spacing || a.key.localeCompare(b.key));
}

function cityTrios(country: Country): Trio[] {
  const cached = trioCache.get(country);
  if (cached) return cached;
  const trios = computeCityTrios(country);
  trioCache.set(country, trios);
  return trios;
}

/** Count reproducible three-city sessions, excluding ambiguous or cramped comparisons. */
export function cityDispatchVariantCount(country: Country): number { return cityTrios(country).length; }

/** Uses only the supplied atlas record; no global world dataset is imported here. */
export function generateCityDispatch(country: Country, variant = 0): DispatchPack | null {
  const trios = cityTrios(country);
  if (!trios.length) return null;
  const normalized = Number.isFinite(variant) ? Math.trunc(variant) : 0;
  const trio = trios[((normalized % trios.length) + trios.length) % trios.length];
  const sites: DispatchSite[] = trio.cities.map((city) => ({
    ...city,
    coordinates: [...city.coordinates] as Pair,
    sourceUrl: SOURCE,
    coordinateNote: "Representative city point from the bundled atlas populated places; not a municipal boundary.",
  }));
  return { countryId: country.id, name: country.name, kind: "cities", sourceUrl: SOURCE,
    sourceLabel: "Natural Earth populated places · bundled atlas", sites,
    clues: trio.cities.map((city) => clueForCity(country, trio.cities, city, trio.key)!) };
}
