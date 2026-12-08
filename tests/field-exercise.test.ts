import { readFileSync } from "node:fs";
import { geoDistance } from "d3-geo";
import { describe, it, expect } from "vitest";
import type { Country } from "../apps/web/types";
import { fieldCards } from "../packages/quiz-engine/field";
import { seeded } from "../packages/quiz-engine";

const world: Country[] = JSON.parse(
  readFileSync(new URL("../content/world.json", import.meta.url), "utf8"),
).countries;
describe("localized field checks", () => {
  it("builds regional locators and two distinct reasoning tasks for every atlas unit", () => {
    for (const [index, country] of world.entries()) {
      const cards = fieldCards(country, world, seeded(index));
      expect(new Set(cards.map(c => c.kind)).size, country.id).toBe(3);
      const [locator, ...reasoning] = cards;
      expect(locator.kind).toBe("locator");
      expect(locator.pins?.find(p => p.label === locator.answer)?.point).toEqual(country.center);
      expect(reasoning.every(c => c.evidence?.length || c.sites?.length)).toBe(true);
      for (const card of cards) {
        expect(card.options.filter(x => x === card.answer)).toHaveLength(1);
        expect(new Set(card.options).size, card.kind + ":" + country.name).toBe(3);
        expect(card.fact.length).toBeGreaterThan(50);
        if (card.kind === "border-corridor") {
          const [start, end] = card.sites!.map(s => world.find(p => p.name === s.name)!);
          const routes = card.options.filter(name => {
            const via = world.find(p => p.name === name)!;
            return start.neighbors.includes(via.id) && end.neighbors.includes(via.id);
          });
          expect(routes).toEqual([card.answer]);
        }
        if (card.kind === "city-distance") {
          const [a, b, c] = card.sites!;
          const longest = [[a, b], [a, c], [b, c]].sort((x, y) =>
            geoDistance(y[0].point, y[1].point) - geoDistance(x[0].point, x[1].point))[0];
          expect(card.answer).toBe(longest.map(s => s.name).join(" ↔ "));
        }
        if (card.kind === "solar-time") {
          const [start, end] = card.evidence!.slice(0, 2).map(({ value }) =>
            parseFloat(value) * (value.endsWith("W") ? -1 : 1));
          const minutes = Math.round(Math.abs(end - start) * 4 / 5) * 5;
          const time = 720 + (end > start ? minutes : -minutes);
          expect(card.answer).toBe(Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0"));
        }
        if (card.kind === "density") {
          const [here, there] = card.evidence!.map(row => world.find(c => c.name === row.label)!);
          expect(here.population!.year).toBe(there.population!.year);
          const ratio = (here.population!.value / here.areaKm2!) / (there.population!.value / there.areaKm2!);
          if (ratio > 1.2) expect(card.answer.startsWith(here.name + ",")).toBe(true);
          else if (ratio < 1 / 1.2) expect(card.answer.startsWith(there.name + ",")).toBe(true);
          else expect(card.answer).toMatch(/^Both within 20%/);
        }
        if (card.kind === "regional-distance") {
          const ordered = card.sites!.slice(1).sort((a, b) =>
            geoDistance(country.center, a.point) - geoDistance(country.center, b.point));
          expect(card.answer).toBe(ordered[1].name);
        }
      }
    }
  });
  it("keeps draws repeatable while rotating task families, peers and pin positions", () => {
    const bolivia = world.find(c => c.id === "BOL")!;
    const draws = Array.from({ length: 36 }, (_, i) => fieldCards(bolivia, world, seeded(i)));
    expect(new Set(draws.map(round => round[0].answer)).size).toBe(3);
    expect(new Set(draws.flat().map(card => card.kind))).toEqual(new Set([
      "locator", "city-distance", "border-corridor", "density", "solar-time",
    ]));
    expect(fieldCards(bolivia, world, seeded(42))).toEqual(fieldCards(bolivia, world, seeded(42)));
  });
});
