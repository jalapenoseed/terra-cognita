import { geoDistance } from "d3-geo";
import type { Country, Pack } from "../../apps/web/types";
import flagDescriptions from "../../content/run-flags.json";
import concepts from "../../content/lingua/concepts.json";
import { discoveryFor } from "../discoveries";
import { fieldCards } from "../quiz-engine/field";
import { seeded, shuffled } from "../quiz-engine";

export type Choice = { label: string; flagId?: string };
export type RunCard = {
  key: string;
  category: "Geography" | "Flag match" | "Phrase encounter" | "Discovery";
  prompt: string;
  options: Choice[];
  answer: number;
  fact: string;
  source: { title: string; url?: string };
  phrase?: {
    native: string;
    language: string;
    locale: string;
    romanization?: string;
  };
  location?: string;
};
export type RunState = {
  version: 1;
  seed: number;
  index: number;
  order: number[];
  picked: (number | null)[];
  hinted: boolean[];
  review: boolean;
  reviewPick: number | null;
  done: boolean;
  firstStamp?: boolean;
};
const descriptors: Record<string, string> = flagDescriptions;
const sourceGeo = {
  title: "Natural Earth · map data",
  url: "https://www.naturalearthdata.com/",
};
const sourceCountry = {
  title: "Countries · source data",
  url: "https://github.com/mledoze/countries",
};
const sourceFlag = {
  title: "Flag artwork · flag-icons",
  url: "https://flagicons.lipis.dev/",
};
const playableConcepts = [
  "hello",
  "thank-you",
  "train-station",
  "water",
  "bill",
  "price",
  "one-ticket",
  "room",
  "good-evening",
  "right",
  "receipt",
  "reservation",
  "left",
  "checkout",
  "bus-airport",
  "table-two",
  "one-night",
  "bathroom",
  "what-time",
  "see-you-tomorrow",
];
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\s\p{P}\p{S}]/gu, "")
    .toLocaleLowerCase();

function question(
  key: string,
  category: RunCard["category"],
  prompt: string,
  right: string,
  others: string[],
  fact: string,
  source: RunCard["source"],
  rng: () => number,
): RunCard {
  const wrong = shuffled(
    [...new Set(others.filter((x) => x && x !== right))],
    rng,
  ).slice(0, 2);
  const options = shuffled([right, ...wrong], rng);
  return {
    key,
    category,
    prompt,
    options: options.map((label) => ({ label })),
    answer: options.indexOf(right),
    fact,
    source,
  };
}
function flagChallenge(
  c: Country,
  world: Country[],
  rng: () => number,
): RunCard | undefined {
  if (!descriptors[c.iso2]) return;
  const others = shuffled(
    world.filter((x) => x.id !== c.id && descriptors[x.iso2]),
    rng,
  ).slice(0, 2);
  if (others.length !== 2) return;
  const cards = shuffled([c, ...others], rng);
  return {
    key: "geo:flag:" + c.id,
    category: "Flag match",
    prompt: "Which flag belongs to " + c.name + "?",
    options: cards.map((x) => ({ label: descriptors[x.iso2], flagId: x.id })),
    answer: cards.indexOf(c),
    fact:
      c.name +
      "’s flag: " +
      descriptors[c.iso2].replace(/^./, (s) => s.toLowerCase()) +
      ".",
    source: sourceFlag,
  };
}
function phraseChallenge(pack: Pack, rng: () => number): RunCard {
  const pool = shuffled(
    concepts.filter(
      (c) => playableConcepts.includes(c.id) && pack.phrases[c.id],
    ),
    rng,
  );
  const c = pool[0],
    native = pack.phrases[c.id];
  const same = new Set(
    concepts
      .filter(
        (x) =>
          pack.phrases[x.id] &&
          normalize(pack.phrases[x.id]) === normalize(native),
      )
      .map((x) => x.english),
  );
  const q = question(
    "lang:" + pack.code + ":" + c.id,
    "Phrase encounter",
    "What does this mean?",
    c.english,
    pool.filter((x) => !same.has(x.english)).map((x) => x.english),
    native + " — " + c.english,
    { title: pack.name + " travel phrasebook · " + pack.review },
    rng,
  );
  return {
    ...q,
    phrase: {
      native,
      language: pack.name,
      locale: pack.locale,
      romanization: pack.romanization?.[c.id],
    },
  };
}
function fallbackFact(
  c: Country,
  world: Country[],
  rng: () => number,
): RunCard {
  const others = shuffled(
    world.filter((w) => w.id !== c.id),
    rng,
  );
  if (c.cities.length && world.some((w) => w.cities.length)) {
    const ownNames = new Set(c.cities.map((city) => city.name));
    const city = shuffled(c.cities, rng)[0];
    const wrong = others
      .filter((w) => w.region !== c.region && w.kind === "country")
      .flatMap((w) => w.cities.slice(0, 1).map((x) => x.name))
      .filter((n) => !ownNames.has(n));
    if (wrong.length >= 2)
      return question(
        "geo:city:" + c.id + ":" + city.name,
        "Discovery",
        "Which place appears in the " + c.name + " atlas record?",
        city.name,
        wrong,
        city.name + " is a mapped place in " + c.name + ".",
        sourceGeo,
        rng,
      );
  }
  if (c.languageNames.length) {
    const chosen = shuffled(c.languageNames, rng)[0];
    const wrong = others
      .flatMap((w) => w.languageNames)
      .filter((n) => !c.languageNames.includes(n));
    if (wrong.length >= 2)
      return question(
        "geo:language:" + c.id + ":" + chosen,
        "Discovery",
        "Which language is listed for " + c.name + "?",
        chosen,
        wrong,
        "The atlas lists " + chosen + " for " + c.name + ".",
        sourceCountry,
        rng,
      );
  }
  const lon = c.center[0],
    side = lon >= 0 ? "East" : "West";
  return question(
    "geo:longitude:" + c.id,
    "Discovery",
    "On which side of the prime meridian is the marker?",
    side,
    ["East", "West"],
    c.name +
      "’s marker lies at " +
      Math.abs(lon).toFixed(1) +
      "° " +
      side.toLowerCase() +
      " longitude.",
    sourceGeo,
    rng,
  );
}
export function makeRun(
  c: Country,
  world: Country[],
  seed: number,
  pack?: Pack,
): RunCard[] {
  const rng = seeded(seed),
    geos = fieldCards(c, world, rng).filter((card) => card.kind !== "locator");
  const geo = (ix: number): RunCard => {
    const q = geos[ix];
    return {
      key: "geo:" + q.kind + ":" + c.id,
      category: "Geography",
      prompt: q.prompt,
      options: q.options.map((label) => ({ label })),
      answer: q.options.indexOf(q.answer),
      fact: q.fact,
      source: ["currency", "capital", "neighbor"].includes(q.kind)
        ? sourceCountry
        : sourceGeo,
    };
  };
  const first = flagChallenge(c, world, rng) ?? geo(0);
  const second = pack
    ? phraseChallenge(pack, rng)
    : geo(first.category === "Flag match" ? 0 : Math.min(1, geos.length - 1));
  const d = discoveryFor(c.iso2);
  const last: RunCard = d
    ? {
        ...question(
          "culture:discovery:" + d.id,
          "Discovery",
          d.prompt,
          d.choices[d.answer],
          d.choices.filter((_, i) => i !== d.answer),
          d.hook,
          { title: d.publisher, url: d.source },
          rng,
        ),
        location: d.location,
      }
    : fallbackFact(c, world, rng);
  return [first, second, last];
}
export function runLanguage(c: Country, available: string[], seed: number) {
  return shuffled(
    c.languages.filter((x) => available.includes(x)),
    seeded(seed),
  )[0];
}
export function nextPlace(
  c: Country,
  world: Country[],
  seed: number,
  stampIds?: ReadonlySet<string>,
) {
  const nearby = world
    .filter((x) => x.kind === "country" && x.id !== c.id)
    .sort(
      (a, b) =>
        geoDistance(c.center, a.center) - geoDistance(c.center, b.center),
    );
  const bordering = nearby.filter((x) => c.neighbors.includes(x.id));
  const local = nearby.slice(0, 8);
  const freshBorders = bordering.filter((x) => !stampIds?.has(x.id));
  const freshNearby = local.filter((x) => !stampIds?.has(x.id));
  const pool = freshBorders.length
    ? freshBorders
    : freshNearby.length
      ? freshNearby
      : bordering.length
        ? bordering
        : local;
  return shuffled(pool.slice(0, 3), seeded(seed))[0];
}
export function newRun(seed: number): RunState {
  return {
    version: 1,
    seed,
    index: 0,
    order: [0, 1, 2],
    picked: [null, null, null],
    hinted: [false, false, false],
    review: false,
    reviewPick: null,
    done: false,
  };
}
export function earnedCount(s: RunState, deck: RunCard[]) {
  return deck.filter((q, i) => s.picked[i] === q.answer && !s.hinted[i]).length;
}
export function practiceIndices(s: RunState, deck: RunCard[]) {
  return deck.flatMap((q, i) =>
    s.picked[i] !== q.answer || s.hinted[i] ? [i] : [],
  );
}
export const runStorageKey = (id: string) =>
  "terra-cognita.country-run.v1." + id;
