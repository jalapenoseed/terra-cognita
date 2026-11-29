import type { Recall } from "../progression";
import type { Country, HistoryEvent } from "../../apps/web/types";
export function shuffled<T>(values: T[], rng = Math.random) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Question = {
  key: string;
  prompt: string;
  answer: string;
  options: string[];
  explanation: string;
  country: string;
  kind: "capital" | "map" | "region" | "chronology" | "phrase";
};
export function makeGeo(
  countries: Country[],
  mode: "capital" | "map" | "region",
  rng = Math.random,
  world = countries,
  recall?: Record<string, Recall>,
): Question[] {
  const pool = countries.filter((c) =>
    mode === "capital"
      ? c.quizCapital && c.capital?.length === 1
      : mode === "map"
        ? c.geometry && (c.areaKm2 ?? 0) > 200000 && c.region !== "Antarctica"
        : c.region && c.region !== "Antarctica",
  );
  const labels = (
    mode === "capital"
      ? world.filter((c) => c.quizCapital && c.capital.length === 1)
      : mode === "region"
        ? world.filter((c) => c.region && c.region !== "Antarctica")
        : pool
  ).map((c) =>
    mode === "capital" ? c.capital[0] : mode === "map" ? c.name : c.region,
  );
  const candidates = shuffled(pool, rng);
  if (recall) {
    const priority = (c: Country) => {
      const r = recall["geo:" + mode + ":" + c.id];
      return !r ? 1 : r.due <= Date.now() ? 0 : 2;
    };
    candidates.sort((a, b) => priority(a) - priority(b));
  }
  return candidates.slice(0, 5).map((c) => {
    const answer =
      mode === "capital" ? c.capital[0] : mode === "map" ? c.name : c.region;
    const options = shuffled(
      [
        answer,
        ...shuffled(
          [...new Set(labels.filter((x) => x !== answer))],
          rng,
        ).slice(0, 3),
      ],
      rng,
    );
    return {
      key: "geo:" + mode + ":" + c.id,
      country: c.id,
      kind: mode,
      prompt:
        mode === "capital"
          ? "What is the capital of " + c.name + "?"
          : mode === "map"
            ? "Find " + c.name + " on the map."
            : "Which region includes " + c.name + "?",
      answer,
      options,
      explanation:
        mode === "capital"
          ? answer + " is the capital of " + c.name + "."
          : c.name + " is in " + (c.subregion || c.region) + ".",
    };
  });
}
export function makeHistory(
  events: HistoryEvent[],
  rng = Math.random,
): Question[] {
  const picked = shuffled(events, rng).slice(0, 5);
  return picked.map((e) => {
    const others = shuffled(
      events.filter((x) => x.year !== e.year),
      rng,
    );
    const years = new Set([e.year]);
    const choices = [e];
    for (const x of others) {
      if (!years.has(x.year) && !choices.some((y) => y.title === x.title)) {
        choices.push(x);
        years.add(x.year);
      }
      if (choices.length === 4) break;
    }
    const first = [...choices].sort((a, b) => a.year - b.year)[0];
    const key =
      "history:" +
      choices
        .map((x) => x.id)
        .sort()
        .join("/");
    return {
      key,
      prompt: "Which event happened first?",
      answer: first.title,
      options: shuffled(
        choices.map((x) => x.title),
        rng,
      ),
      country: first.country,
      kind: "chronology",
      explanation: [...choices]
        .sort((a, b) => a.year - b.year)
        .map((x) => x.date + " · " + x.title)
        .join("  /  "),
    };
  });
}
