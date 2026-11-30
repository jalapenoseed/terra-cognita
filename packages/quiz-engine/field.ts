import type { Country, Pair } from "../../apps/web/types";
import { geoDistance } from "d3-geo";
import { shuffled } from "./index";

export type FieldCard = {
  kind: string;
  topic: string;
  prompt: string;
  fact: string;
  answer: string;
  options: string[];
  pins?: { point: Pair; label: string; name: string }[];
};

const region = (c: Country) =>
  /^Antarctic/.test(c.region) ? "Antarctic region" : c.region;
const hemispheres = (lat: number) =>
  lat >= 0 ? "Northern Hemisphere" : "Southern Hemisphere";

export function fieldCards(
  place: Country,
  world: Country[],
  rng = Math.random,
): FieldCard[] {
  const cards: FieldCard[] = [];
  const others = shuffled(
    world.filter((c) => c.id !== place.id),
    rng,
  );
  function add(
    kind: string,
    topic: string,
    prompt: string,
    fact: string,
    answer: string,
    pool: string[],
    exclude: string[] = [],
  ) {
    if (!answer) return false;
    const wrong = [
      ...new Set(pool.filter((x) => x && x !== answer && !exclude.includes(x))),
    ];
    if (!wrong.length) return false;
    cards.push({
      kind,
      topic,
      prompt,
      fact,
      answer,
      options: shuffled([answer, ...shuffled(wrong, rng).slice(0, 2)], rng),
    });
    return true;
  }

  // Distinct, widely separated locations keep labels and answer targets apart even on a phone.
  const sites = [place];
  for (const candidate of others) {
    if (
      sites.every(
        (c) =>
          geoDistance(c.center, candidate.center) > 0.75 &&
          Math.hypot(
            (c.center[0] - candidate.center[0]) * 0.8,
            c.center[1] - candidate.center[1],
          ) > 38,
      )
    )
      sites.push(candidate);
    if (sites.length === 3) break;
  }
  if (sites.length === 3) {
    const pins = shuffled(sites, rng).map((s, i) => ({
      point: s.center,
      name: s.name,
      label: String.fromCharCode(65 + i),
    }));
    const correct = pins.find((p) => p.name === place.name)!;
    cards.push({
      kind: "locator",
      topic: "Position",
      prompt: "Which pin marks " + place.name + "?",
      fact: place.name + " is in " + (place.subregion || region(place)) + ".",
      answer: correct.label,
      options: pins.map((p) => p.label),
      pins,
    });
  }

  if (place.quizCapital && place.capital.length === 1) {
    add(
      "capital",
      "Capital",
      "What is the capital of " + place.name + "?",
      place.capital[0] + " is the capital of " + place.name + ".",
      place.capital[0],
      others.flatMap((c) => (c.quizCapital ? c.capital : [])),
    );
  } else {
    const target = region(place);
    add(
      "region",
      "Region",
      "Which region contains the atlas marker for " + place.name + "?",
      "This atlas places " + place.name + " in " + target + ".",
      target,
      others.map(region),
    );
  }

  const nearby = world.filter((c) => place.neighbors.includes(c.id));
  if (nearby.length) {
    const neighbor = shuffled(nearby, rng)[0];
    // Exclude the entire region so a disputed or unlisted near-border territory cannot be a false negative.
    const distant = others.filter(
      (c) =>
        c.kind === "country" &&
        c.region !== place.region &&
        geoDistance(place.center, c.center) > 1.7 &&
        !c.neighbors.includes(place.id),
    );
    add(
      "neighbor",
      "Land border",
      "Which of these shares a land border with " + place.name + "?",
      place.name + " and " + neighbor.name + " share a land border.",
      neighbor.name,
      distant.map((c) => c.name),
      nearby.map((c) => c.name),
    );
  } else if (place.currencies.length) {
    const code = place.currencies[0];
    const currencies = new Intl.DisplayNames(["en"], { type: "currency" });
    const display = (iso: string) =>
      (currencies.of(iso) || iso) + " (" + iso + ")";
    add(
      "currency",
      "Currency",
      "Which currency does the atlas list for " + place.name + "?",
      place.name + " lists " + display(code) + " in its field guide.",
      display(code),
      others.flatMap((c) => c.currencies.map(display)),
      place.currencies.map(display),
    );
  }
  if (cards.length < 3 && Math.abs(place.center[1]) > 0.1) {
    const hemisphere = hemispheres(place.center[1]);
    add(
      "latitude",
      "Latitude",
      "Which hemisphere holds this atlas marker?",
      "The marker for " +
        place.name +
        " is " +
        Math.abs(place.center[1]).toFixed(1) +
        "° " +
        (place.center[1] > 0 ? "north" : "south") +
        " of the equator.",
      hemisphere,
      ["Northern Hemisphere", "Southern Hemisphere"],
    );
  }
  return cards.slice(0, 3);
}
