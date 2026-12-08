import type { Country, Pair } from "../../apps/web/types";
import { geoDistance } from "d3-geo";
import { shuffled } from "./index";

type Site = { name: string; point: Pair };
export type FieldCard = {
  kind: string;
  topic: string;
  prompt: string;
  fact: string;
  answer: string;
  options: string[];
  pins?: (Site & { label: string })[];
  evidence?: { label: string; value: string }[];
  sites?: Site[];
};

const km = (a: Pair, b: Pair) => 6371 * geoDistance(a, b);
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const longitude = (deg: number) => Math.abs(deg).toFixed(2) + "°" + (deg < 0 ? "W" : "E");
const coordinates = ([lon, lat]: Pair) =>
  Math.abs(lat).toFixed(2) + "°" + (lat < 0 ? "S" : "N") + ", " + longitude(lon);
const marker = (c: Country): Site => ({ name: c.name, point: c.center });
const direct = (a: Country, b: Country) => a.neighbors.includes(b.id) && b.neighbors.includes(a.id);
type Random = () => number;

function locator(place: Country, nearest: Country[], rng: Random): FieldCard {
  // Constrain the candidates to the surrounding region whenever the data permits.
  const nearby = shuffled(nearest.slice(0, 10), rng);
  const first = nearby.find(c => km(place.center, c.center) >= 180) ?? nearest[0];
  const gap = km(place.center, first.center);
  // Avoid two pins collapsing in a crop that also contains a much more distant third pin.
  const second = [...nearby, ...nearest].find(c => {
    if (c.id === first.id) return false;
    const sides = [gap, km(place.center, c.center), km(first.center, c.center)];
    return Math.min(...sides) >= Math.max(...sides) * 0.26;
  }) ?? nearest.find(c => c.id !== first.id)!;
  const pins = shuffled([place, first, second], rng).map((c, i) => ({
    ...marker(c), label: String.fromCharCode(65 + i),
  }));
  const answer = pins.find(p => p.name === place.name)!.label;
  return {
    kind: "locator", topic: "Regional position", prompt: "Which pin marks " + place.name + "?",
    fact: pins.map(p => p.label + " marks " + p.name + " (" + coordinates(p.point) + ")").join(". ") + ".",
    answer, options: pins.map(p => p.label), pins,
  };
}

function cityRoute(place: Country, rng: Random): FieldCard | undefined {
  const cities = shuffled(place.cities, rng);
  for (let i = 0; i < cities.length; i++) {
    for (let j = i + 1; j < cities.length; j++) {
      for (let k = j + 1; k < cities.length; k++) {
        const sites = [cities[i], cities[j], cities[k]].map(city => ({ name: city.name, point: city.center }));
        if (new Set(sites.map(s => s.name)).size !== 3) continue;
        const pairs = [[0, 1], [1, 2], [0, 2]].map(([a, b]) => ({
          label: sites[a].name + " ↔ " + sites[b].name,
          distance: km(sites[a].point, sites[b].point),
        })).sort((a, b) => b.distance - a.distance);
        if (pairs[2].distance < 20 || pairs[0].distance < pairs[1].distance * 1.18) continue;
        return {
          kind: "city-distance", topic: "Survey distances",
          prompt: "Three survey teams make direct trips between these sites. Which pair covers the greatest distance over Earth’s surface?",
          fact: pairs.map(p => p.label + " is about " + number.format(Math.round(p.distance)) + " km").join(". ") + ". These are great-circle distances. Road and rail routes can be longer.",
          answer: pairs[0].label, options: shuffled(pairs.map(p => p.label), rng), sites,
          evidence: sites.map(s => ({ label: s.name, value: coordinates(s.point) })),
        };
      }
    }
  }
}

function borderCorridor(place: Country, nearest: Country[], rng: Random): FieldCard | undefined {
  const neighbors = shuffled(nearest.filter(c => c.kind === "country" && direct(place, c)), rng);
  if (neighbors.length < 3) return;
  for (const destination of shuffled(nearest.slice(0, 30), rng)) {
    if (destination.kind !== "country" || place.neighbors.includes(destination.id) || destination.neighbors.includes(place.id)) continue;
    const bridge = neighbors.find(n => direct(n, destination));
    const wrong = neighbors.filter(n => n.id !== destination.id && !n.neighbors.includes(destination.id) && !destination.neighbors.includes(n.id));
    if (!bridge || wrong.length < 2) continue;
    return {
      kind: "border-corridor", topic: "Border networks",
      prompt: "Leave " + place.name + " and reach " + destination.name + " in exactly two land-border crossings. Which intermediate country links both ends on the atlas?",
      fact: place.name + " shares a boundary with " + bridge.name + ", which also borders " + destination.name + ". The other two choices border the starting place but do not share the second boundary in this atlas.",
      answer: bridge.name, options: shuffled([bridge.name, ...wrong.slice(0, 2).map(c => c.name)], rng),
      sites: [marker(place), marker(destination)],
    };
  }
}

function density(place: Country, nearest: Country[], rng: Random): FieldCard | undefined {
  if (!place.areaKm2 || !place.population?.value) return;
  const densityHere = place.population.value / place.areaKm2;
  const pool = nearest.filter(c => {
    if (!c.areaKm2 || !c.population?.value || c.population.year !== place.population!.year) return false;
    const ratio = densityHere / (c.population.value / c.areaKm2);
    return ratio > 0.08 && ratio < 12 && (ratio < 0.67 || ratio > 1.5 || (ratio >= 0.91 && ratio <= 1.1));
  });
  const peer = shuffled(pool.slice(0, 6), rng)[0];
  if (!peer) return;
  const densityThere = peer.population!.value / peer.areaKm2!;
  const denser = densityHere > densityThere ? place : peer;
  const other = denser === place ? peer : place;
  const ratio = Math.max(densityHere, densityThere) / Math.min(densityHere, densityThere);
  const similar = ratio <= 1.1;
  const multiple = number.format(similar ? 1.5 : ratio);
  const comparable = "Both within 20% of the same density";
  const denserClaim = denser.name + ", about " + multiple + "× as dense";
  const answer = similar ? comparable : denserClaim;
  return {
    kind: "density", topic: "Population and land area",
    prompt: "A planner compares the average number of people per square kilometre. Which comparison fits these " + place.population.year + " atlas estimates?",
    evidence: [place, peer].map(c => ({ label: c.name, value: number.format(c.population!.value) + " people / " + number.format(c.areaKm2!) + " km²" })),
    answer, options: shuffled([denserClaim, other.name + ", about " + multiple + "× as dense", comparable], rng),
    fact: "Divide population by area. " + place.name + " averages " + number.format(densityHere) + " people/km² and " + peer.name + " averages " + number.format(densityThere) + ". This national average can hide large differences in where people live.",
  };
}

function solarTime(place: Country, nearest: Country[], rng: Random): FieldCard | undefined {
  if (Math.abs(place.center[1]) > 85) return;
  const pool = nearest.filter(c => {
    const span = Math.abs(c.center[0] - place.center[0]);
    return Math.abs(c.center[1]) < 85 && span >= 10 && span <= 75;
  });
  const peer = shuffled(pool.slice(0, 8), rng)[0];
  if (!peer) return;
  // Use the same precision as the visible readings, including at rounding boundaries.
  const delta = (Math.round(peer.center[0] * 100) - Math.round(place.center[0] * 100)) / 100;
  const minutes = Math.round(Math.abs(delta) * 4 / 5) * 5;
  const format = (m: number) => Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  const after = delta > 0;
  const halfOffset = Math.round(minutes / 10) * 5;
  const answer = format(720 + (after ? minutes : -minutes));
  return {
    kind: "solar-time", topic: "Longitude and solar time",
    prompt: "It is local mean solar noon at the " + place.name + " marker. What is the approximate solar time at the " + peer.name + " marker, to the nearest five minutes?",
    evidence: [place, peer].map(c => ({ label: c.name, value: longitude(c.center[0]) })).concat({ label: "Earth’s rotation", value: "360° in 24 hours" }),
    answer, options: shuffled([answer, format(720 + (after ? -minutes : minutes)), format(720 + (after ? halfOffset : -halfOffset))], rng),
    fact: peer.name + " lies " + number.format(Math.abs(delta)) + "° " + (after ? "east" : "west") + " of the starting meridian. Each degree shifts mean solar time by four minutes. Here that puts solar time about " + minutes + " minutes " + (after ? "ahead" : "behind") + ". Official time zones are a separate convention.",
  };
}

function regionalDistance(place: Country, nearest: Country[], rng: Random): FieldCard {
  const candidates = nearest.filter(c => km(place.center, c.center) > 60);
  const sites = [shuffled(candidates.slice(0, 5), rng)[0]];
  for (const c of candidates) {
    const previous = km(place.center, sites[sites.length - 1].center);
    if (km(place.center, c.center) > previous * 1.35) sites.push(c);
    if (sites.length === 3) break;
  }
  const distances = sites.map(c => ({ label: c.name, value: Math.round(km(place.center, c.center)) }));
  const answer = sites[1].name;
  const display = [place, ...shuffled(sites, rng)];
  return {
    kind: "regional-distance", topic: "Regional scale",
    prompt: "Measure from the " + place.name + " marker to the three other atlas markers. Which destination is second closest by great-circle distance?",
    evidence: display.map(c => ({ label: c.name, value: coordinates(c.center) })),
    sites: display.map(marker),
    answer, options: shuffled(sites.map(s => s.name), rng),
    fact: "In order from closest to farthest: " + distances.map(d => d.label + " (" + number.format(d.value) + " km)").join(", ") + ". The distances run between the marked coordinates, not between the nearest borders.",
  };
}

export function fieldCards(place: Country, world: Country[], rng = Math.random): FieldCard[] {
  const nearest = world.filter(c => c.id !== place.id)
    .map(c => ({ c, distance: geoDistance(place.center, c.center) }))
    .sort((a, b) => a.distance - b.distance).map(item => item.c);
  const spatial = shuffled([cityRoute(place, rng), borderCorridor(place, nearest, rng)].filter((q): q is FieldCard => !!q), rng)[0]
    ?? regionalDistance(place, nearest, rng);
  const quantitative = shuffled([density(place, nearest, rng), solarTime(place, nearest, rng)].filter((q): q is FieldCard => !!q), rng)[0]
    ?? regionalDistance(place, nearest, rng);
  return [locator(place, nearest, rng), spatial, quantitative];
}
