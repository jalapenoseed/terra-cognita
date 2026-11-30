import { describe, expect, it } from "vitest";
import trips from "../content/fieldtrips.json";
import events from "../content/history.json";
import { readFileSync } from "node:fs";
const places = JSON.parse(
  readFileSync(new URL("../content/world.json", import.meta.url), "utf8"),
).countries as { iso2: string }[];
const byEvent = new Map(events.map((e) => [e.id, e]));
const countryCodes = new Set(places.map((p) => p.iso2));

describe("guided atlas itineraries", () => {
  it("connects three distinct sourced places in three countries for every trip", () => {
    expect(trips.length).toBe(3);
    expect(new Set(trips.map((t) => t.id)).size).toBe(trips.length);
    for (const trip of trips) {
      expect(trip.stops.length).toBe(3);
      const countries = new Set<string>();
      for (const stop of trip.stops) {
        const e = byEvent.get(stop.event)!;
        expect(e, stop.event).toBeTruthy();
        expect(countryCodes.has(e.country)).toBe(true);
        expect(e.place.length).toBeGreaterThan(0);
        expect(e.lat).toBeGreaterThanOrEqual(-90);
        expect(e.lat).toBeLessThanOrEqual(90);
        expect(e.lon).toBeGreaterThanOrEqual(-180);
        expect(e.lon).toBeLessThanOrEqual(180);
        expect(new URL(e.source).protocol).toBe("https:");
        countries.add(e.country);
      }
      expect(countries.size).toBe(3);
    }
  });
  it("provides one keyed answer and a corrective explanation at each stop", () => {
    for (const s of trips.flatMap((t) => t.stops)) {
      expect(s.question.endsWith("?")).toBe(true);
      expect(s.choices).toHaveLength(3);
      expect(new Set(s.choices).size).toBe(s.choices.length);
      expect(s.choices[s.answer]?.trim()).toBeTruthy();
      expect(s.feedback.length).toBeGreaterThan(25);
    }
  });
});
