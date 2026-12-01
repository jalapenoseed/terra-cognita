import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Country, Pack } from "../apps/web/types";
import { fresh, read, record } from "../packages/progression";
import {
  earnedCount,
  makeRun,
  newRun,
  nextPlace,
  practiceIndices,
  runLanguage,
} from "../packages/country-run";

it("opens an earlier journal without awarding a passport stamp for old visits", () => {
  const old = record(fresh(), "geo:capital:JPN", true, 1700000000000);
  const payload = JSON.stringify({
    ...old,
    visits: ["JPN"],
    stamps: undefined,
  });
  const restored = read(payload);
  expect(restored.stamps).toEqual([]);
  expect(restored.visits).toEqual(["JPN"]);
  expect(restored.recall).toEqual(old.recall);
  expect(restored.xp).toBe(10);
  expect(
    read(JSON.stringify({ ...restored, stamps: ["JPN", null, "JPN"] })).stamps,
  ).toEqual(["JPN"]);
});

it("completes 120 passport runs with distinct first-pass, assisted, and missed outcomes", () => {
  const world: Country[] = JSON.parse(
    readFileSync(new URL("../content/world.json", import.meta.url), "utf8"),
  ).countries;
  const modules = import.meta.glob<Pack>("../content/lingua/??.json", {
    eager: true,
    import: "default",
  });
  const packs = Object.fromEntries(
    Object.values(modules).map((p) => [p.code, p]),
  );
  const stamps = new Set<string>();
  let place = world.find((p) => p.id === "JPN")!;
  for (let seed = 0; seed < 120; seed++) {
    const deck = makeRun(
      place,
      world,
      seed,
      packs[runLanguage(place, Object.keys(packs), seed)],
    );
    const state = newRun(seed);
    const pattern = seed % 3;
    state.picked = deck.map((card, i) =>
      pattern === 1 && i < 2
        ? (card.answer + 1) % card.options.length
        : card.answer,
    );
    state.hinted = deck.map(() => pattern === 2);
    const score = earnedCount(state, deck);
    expect(score).toBe([3, 1, 0][pattern]);
    expect(practiceIndices(state, deck)).toHaveLength([0, 2, 3][pattern]);
    if (score >= 2) stamps.add(place.id);
    const next = nextPlace(place, world, seed, stamps);
    expect(next).toBeDefined();
    expect(next!.id).not.toBe(place.id);
    place = next!;
  }
  expect(stamps.size).toBeGreaterThan(1);
});
