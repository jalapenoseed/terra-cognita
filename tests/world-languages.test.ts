import { describe, it, expect } from "vitest";
import {
  codes,
  ui,
  packs,
  ids,
  choices,
  selectRound,
  keyFor,
  detect,
  direction,
} from "../packages/world-languages";
import { fresh, record } from "../packages/progression";
import { seeded } from "../packages/quiz-engine";
import { accepts } from "../packages/lingua";
describe("International atlas", () => {
  it("detects the first supported locale and respects script direction", () => {
    expect(detect(["xx", "pt-BR"])).toBe("pt");
    expect(detect(["es-MX"])).toBe("es");
    expect(detect([])).toBe("en");
    expect(codes.filter((c) => direction(c) === "rtl").sort()).toEqual([
      "ar",
      "fa",
      "he",
      "ur",
    ]);
  });
  it("all packs and menus cover the complete travel course", () => {
    expect(codes.length).toBeGreaterThanOrEqual(25);
    expect(ids).toHaveLength(50);
    for (const code of codes) {
      const p = packs[code];
      expect(Object.keys(ui[code]).sort()).toEqual(Object.keys(ui.en).sort());
      expect(
        Object.values(ui[code]).every((s) => s.trim().length),
      ).toBeTruthy();
      expect(p.locale.split("-")[0]).toBe(code);
      expect(Object.keys(p.phrases).sort()).toEqual([...ids].sort());
      for (const id of ids) {
        expect(p.phrases[id].trim()).toBeTruthy();
        expect(accepts(p, id, p.phrases[id])).toBe(true);
        expect(accepts(p, id, "")).toBe(false);
      }
    }
  });
  it("each direction offers three distinct choices for all 50 meanings", () => {
    let count = 0;
    const rng = seeded(42);
    for (const a of codes)
      for (const b of codes)
        if (a !== b)
          for (const id of ids) {
            const opts = choices(a, b, id, rng);
            if (
              !opts.includes(id) ||
              opts.length !== 3 ||
              [a, b].some(
                (c) => new Set(opts.map((k) => packs[c].phrases[k])).size !== 3,
              )
            )
              throw Error(a + " to " + b + " " + id);
            count++;
          }
    expect(count).toBe(codes.length * (codes.length - 1) * 50);
  }, 30000);
  it("shares review between home languages and separates target languages", () => {
    const p = record(fresh(), keyFor("ja", "water"), false, 0);
    expect(selectRound("ja", p, true, 61000)[0]).toBe("water");
    expect(p.recall[keyFor("fr", "water")]).toBeUndefined();
    expect(choices("ko", "es", "hello")).not.toContain("good-evening");
  });
});
import { localCourse } from "../packages/world-languages";
it("regional lessons accept local and original forms", () => {
  const mx = localCourse("es", "MX");
  expect(mx.phrases["one-ticket"]).toMatch(/boleto/);
  expect(accepts(mx, "one-ticket", packs.es.phrases["one-ticket"])).toBe(true);
  expect(localCourse("pt", "PT").phrases["train-station"]).toMatch(/comboios/);
  expect(localCourse("en", "GB").locale).toBe("en-GB");
});
