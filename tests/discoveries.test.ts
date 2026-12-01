import { describe, expect, it } from "vitest";
import { discoveries, discoveryFor } from "../packages/discoveries";
import world from "../content/world.json";

describe("discovery cards", () => {
  it("links a unique card to each covered country and its reviewed source", () => {
    const covered = new Set<string>();
    const ids = new Set<string>();
    for (const c of discoveries) {
      expect(world.countries.some((country) => country.iso2 === c.iso2)).toBe(
        true,
      );
      expect(covered.has(c.iso2) || ids.has(c.id)).toBe(false);
      covered.add(c.iso2);
      ids.add(c.id);
      expect(discoveryFor(c.iso2.toLowerCase())).toBe(c);
      expect(c.id).toMatch(/^discovery\.[a-z]{2}\.[a-z0-9-]+$/);
      expect(c.status).toContain("draft");
      expect(new URL(c.source).protocol).toBe("https:");
      expect(c.revision).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Math.abs(c.center[0])).toBeLessThanOrEqual(180);
      expect(Math.abs(c.center[1])).toBeLessThanOrEqual(90);
    }
    for (const iso of ["JP", "KR", "KE", "IT", "EG", "FR"])
      expect(covered.has(iso)).toBe(true);
    expect(discoveryFor("unknown")).toBeUndefined();
  });
  it("provides three distinct choices and an in-range answer for every recall", () => {
    for (const c of discoveries) {
      expect(c.choices.length).toBe(3);
      expect(new Set(c.choices).size).toBe(3);
      expect(Number.isInteger(c.answer) && !!c.choices[c.answer]).toBe(true);
      expect(c.hook.length).toBeGreaterThan(60);
      expect(c.prompt.endsWith("?")).toBe(true);
    }
  });
});
