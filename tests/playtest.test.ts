import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { fresh, read, record, chooseForStudy } from "../packages/progression";
import { makeGeo, makeHistory, seeded } from "../packages/quiz-engine";
import { newBoard, ai, play, points, moves } from "../packages/dominion";
import { energy, tick, invest } from "../packages/contagion";
import type { Country, HistoryEvent, Pack, Concept } from "../apps/web/types";
const json = (p: string) =>
  JSON.parse(readFileSync(new URL("../content/" + p, import.meta.url), "utf8"));
const countries: Country[] = json("world.json").countries,
  events: HistoryEvent[] = json("history.json");
describe("field edition", () => {
  it("contains eight complete, independently keyed 50-phrase books", () => {
    const concepts = json("lingua/concepts.json") as Concept[];
    expect(new Set(concepts.map((c) => c.id)).size).toBe(50);
    const counts = new Map<string, number>();
    concepts.forEach((c) =>
      counts.set(c.category, (counts.get(c.category) || 0) + 1),
    );
    expect([...counts.values()]).toEqual([8, 6, 6, 6, 6, 6, 6, 6]);
    for (const iso of ["es", "it", "de", "fr", "pt", "ja", "sw", "ko"]) {
      const p = json("lingua/" + iso + ".json") as Pack;
      expect(Object.keys(p.phrases).sort()).toEqual(
        concepts.map((c) => c.id).sort(),
      );
      const aliases = (p.sharedForms ?? []).flatMap((group) => {
        expect(new Set(group.map((id) => p.phrases[id])).size).toBe(1);
        return group.slice(1);
      });
      expect(
        new Set(
          Object.entries(p.phrases)
            .filter(([id]) => !aliases.includes(id))
            .map(([, text]) => text),
        ).size,
      ).toBe(50 - aliases.length);
      expect(p.review).toMatch(/pending/);
      expect(countries.some((c) => c.languages.includes(iso))).toBe(true);
    }
  });
  it("runs 120 complete geography and chronology sessions with unambiguous answers", () => {
    const qtypes = ["capital", "map", "region", "chronology"] as const;
    let tally = 0;
    for (let i = 0; i < 120; i++) {
      const rng = seeded(i + 42),
        mode = qtypes[i % 4];
      const qs =
        mode === "chronology"
          ? makeHistory(events, rng)
          : makeGeo(countries, mode, rng);
      expect(qs).toHaveLength(5);
      for (const q of qs) {
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        if (q.kind === "chronology") {
          const ys = q.options.map((n) => events.find((e) => e.title === n)!);
          expect(ys.find((e) => e.title === q.answer)!.year).toBe(
            Math.min(...ys.map((e) => e.year)),
          );
        } else {
          const c = countries.find((x) => x.id === q.country)!;
          expect(q.answer).toBe(
            q.kind === "map"
              ? c.name
              : q.kind === "capital"
                ? c.capital[0]
                : c.region,
          );
        }
        tally++;
      }
    }
    expect(tally).toBe(600);
  });
  it("keeps the daily draw reproducible and regional distractors distinct", () => {
    expect(makeGeo(countries, "capital", seeded(213))).toEqual(
      makeGeo(countries, "capital", seeded(213)),
    );
    for (const c of makeGeo(
      countries.filter((c) => c.region === "Oceania"),
      "capital",
      seeded(1),
      countries,
    ))
      expect(new Set(c.options).size).toBe(4);
  });
  it("earns retention only across due dates and reschedules a missed item", () => {
    const t = 1000000000,
      k = "lang:es:hello";
    let p = record(fresh(), k, true, t);
    p = record(p, k, true, t + 10);
    expect(p.xp).toBe(10);
    expect(p.recall[k].interval).toBe(1);
    p = record(p, k, true, t + 86400001);
    expect(p.recall[k].interval).toBe(2);
    p = record(p, k, false, t + 86400002);
    expect(p.recall[k].interval).toBe(0);
    expect(
      chooseForStudy(["other", "hello"], p, "lang:es:", t + 86500000)[0],
    ).toBe("hello");
    expect(read(JSON.stringify(p))).toEqual(p);
    expect(read("corrupt")).toEqual(fresh());
    expect(read(null)).toEqual(fresh());
  });
  it("finishes 100 autonomous strategy matches with legal actions and conserved ownership", () => {
    const tally = [0, 0, 0];
    for (let i = 1; i <= 100; i++) {
      const rng = seeded(i);
      let b = newBoard(countries, rng);
      let plies = 0;
      while (!b.ended && plies < 25) {
        const a = ai(b, rng, "Scholar");
        expect(moves(b)).toContainEqual(a);
        b = play(b, a);
        expect(Math.min(...b.cash)).toBeGreaterThanOrEqual(0);
        expect(b.owner.every((x) => [-1, 0, 1].includes(x))).toBe(true);
        plies++;
      }
      expect(plies).toBe(24);
      expect(b.ended).toBe(true);
      const diff = points(b, 0) - points(b, 1);
      tally[diff > 0 ? 0 : diff < 0 ? 1 : 2]++;
    }
    console.log("100 strategy matches: first, second, tied", tally);
    expect(tally[0]).toBeGreaterThan(0);
    expect(tally[1]).toBeGreaterThan(0);
  });
  it("finishes 100 energy scenarios and measures intervention against no grants", () => {
    let wins = 0,
      baseline = 0;
    for (let i = 0; i < 100; i++) {
      const b = newBoard(countries, seeded(i));
      let s = energy(b, i),
        passive = structuredClone(s);
      while (!s.end) {
        const low = s.levels.indexOf(Math.min(...s.levels));
        s = tick(invest(s, low));
        expect(
          s.levels.every((x) => Number.isFinite(x) && x >= 0 && x <= 100),
        ).toBe(true);
        expect(s.funds).toBeGreaterThanOrEqual(0);
      }
      while (!passive.end) passive = tick(passive);
      wins += Number(s.win);
      baseline += Number(passive.win);
      expect(s.month).toBeLessThanOrEqual(24);
    }
    console.log("Energy targets with grants vs no grants", wins, baseline);
    expect(wins).toBeGreaterThan(baseline);
  });
});
