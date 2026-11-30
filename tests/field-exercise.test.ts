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
  it("builds three sourced, answerable facts for every selectable unit", () => {
    let count = 0;
    for (const c of world) {
      const cards = fieldCards(c, world, seeded(++count));
      expect(
        cards.map((q) => q.kind),
        c.name,
      ).toHaveLength(3);
      expect(new Set(cards.map((q) => q.kind)).size, c.name).toBe(3);
      for (const card of cards) {
        expect(card.options.filter((x) => x === card.answer)).toHaveLength(1);
        expect(new Set(card.options).size).toBe(card.options.length);
        expect(card.options.length).toBeGreaterThanOrEqual(2);
        expect(card.fact.trim().length).toBeGreaterThan(5);
        if (card.kind === "capital")
          expect(c.quizCapital && c.capital.includes(card.answer)).toBe(true);
        if (card.kind === "neighbor") {
          const neighbors = world
            .filter((p) => c.neighbors.includes(p.id))
            .map((p) => p.name);
          expect(card.options.filter((x) => neighbors.includes(x))).toEqual([
            card.answer,
          ]);
        }
        if (card.kind === "currency") {
          const listed = card.options.filter((x) =>
            c.currencies.some((iso) => x.endsWith("(" + iso + ")")),
          );
          expect(listed).toEqual([card.answer]);
        }
        if (card.pins) {
          const pin = card.pins.find((p) => p.label === card.answer)!;
          expect(pin.point).toEqual(c.center);
          for (const p of card.pins.filter((p) => p.label !== card.answer))
            expect(geoDistance(p.point, c.center)).toBeGreaterThan(0.75);
        }
      }
    }
  });
  it("keeps balanced pin positions and repeatable draws with an injected seed", () => {
    const japan = world.find((c) => c.id === "JPN")!;
    const set = new Set(
      Array.from(
        { length: 24 },
        (_, i) => fieldCards(japan, world, seeded(i))[0].answer,
      ),
    );
    expect(set.size).toBe(3);
    expect(fieldCards(japan, world, seeded(42))).toEqual(
      fieldCards(japan, world, seeded(42)),
    );
  });
});
