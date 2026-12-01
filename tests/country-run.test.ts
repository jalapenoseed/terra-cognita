import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import type { Country, Pack } from "../apps/web/types";
import {
  makeRun,
  earnedCount,
  practiceIndices,
  newRun,
  nextPlace,
  runLanguage,
} from "../packages/country-run";
import { discoveryFor } from "../packages/discoveries";
const load = (name: string) =>
  JSON.parse(
    readFileSync(new URL("../content/" + name, import.meta.url), "utf8"),
  );
const countries = load("world.json").countries as Country[];
const libraries = import.meta.glob<Pack>("../content/lingua/??.json", {
  eager: true,
  import: "default",
});
const packs = Object.fromEntries(
  Object.values(libraries).map((p) => [p.code, p]),
);
const available = Object.keys(packs);
describe("country passport runs", () => {
  it("delivers three distinct playable questions for every map unit, including units without flags or language packs", () => {
    for (const c of countries) {
      const lang = runLanguage(c, available, 181);
      const deck = makeRun(c, countries, 181, packs[lang]);
      expect(deck, c.name).toHaveLength(3);
      expect(new Set(deck.map((q) => q.key)).size, c.name).toBe(3);
      const d = discoveryFor(c.iso2);
      if (d) {
        expect(deck[2].key).toBe("culture:discovery:" + d.id);
        expect(deck[2].fact).toBe(d.hook);
      }
      for (const q of deck) {
        expect(q.fact, c.name).toBeTruthy();
        expect(q.source.title).toBeTruthy();
        expect(q.options.length).toBeGreaterThan(1);
        expect(new Set(q.options.map((o) => o.label)).size, c.name).toBe(
          q.options.length,
        );
        expect(q.options[q.answer]?.label, c.name).toBeTruthy();
      }
      expect(deck[1].category === "Phrase encounter").toBe(Boolean(lang));
      const destination = nextPlace(c, countries, 181);
      expect(destination.id).not.toBe(c.id);
      if (
        c.neighbors.some((id) =>
          countries.some((x) => x.id === id && x.kind === "country"),
        )
      )
        expect(c.neighbors).toContain(destination.id);
    }
  });
  it("preserves the exact deck on resumption and gives varied language encounters on replay", () => {
    const c = countries.find((x) => x.id === "JPN")!,
      s = 43;
    expect(makeRun(c, countries, s, packs.ja)).toEqual(
      makeRun(c, countries, s, packs.ja),
    );
    const phrases = new Set(
      Array.from(
        { length: 25 },
        (_, i) => makeRun(c, countries, i, packs.ja)[1].phrase?.native,
      ),
    );
    expect(phrases.size).toBeGreaterThan(5);
  });
  it("prioritizes new nearby stamps and preserves a route when every place is stamped", () => {
    const c = countries.find((x) => x.id === "DEU")!;
    const allBorders = countries.filter(
      (x) => c.neighbors.includes(x.id) && x.kind === "country",
    );
    const remaining = allBorders.at(-1)!;
    const visited = new Set(
      allBorders.filter((x) => x.id !== remaining.id).map((x) => x.id),
    );
    expect(nextPlace(c, countries, 99, visited).id).toBe(remaining.id);
    visited.add(remaining.id);
    expect(visited.has(nextPlace(c, countries, 99, visited).id)).toBe(false);
    const all = new Set(countries.map((x) => x.id));
    expect(c.neighbors).toContain(nextPlace(c, countries, 99, all).id);
  });
  it("keeps hints and incorrect answers out of earned stamps", () => {
    const c = countries.find((x) => x.id === "JPN")!,
      deck = makeRun(c, countries, 18, packs.ja);
    const state = newRun(18);
    state.picked = deck.map((q) => q.answer);
    state.hinted = [true, false, false];
    expect(earnedCount(state, deck)).toBe(2);
    state.picked[1] = (deck[1].answer + 1) % deck[1].options.length;
    expect(earnedCount(state, deck)).toBe(1);
    expect(practiceIndices(state, deck)).toEqual([0, 1]);
  });
});
