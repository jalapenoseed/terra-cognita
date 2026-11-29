import { describe, expect, it } from "vitest";
import events from "../content/history.json";
import notes from "../content/fieldnotes.json";

describe("Chronos editorial content", () => {
  it("keeps stable event identifiers unique and linked to a country", () => {
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
    for (const event of events) {
      expect(event.country).toMatch(/^[A-Z]{2}$/);
      expect(
        event.id.startsWith(`history.${event.country.toLowerCase()}.`),
      ).toBe(true);
    }
  });

  it("sorts dates numerically across the BCE/CE boundary and preserves spans", () => {
    const years = events.map((event) => event.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    for (const event of events) {
      expect(Number.isInteger(event.year) && event.year !== 0).toBe(true);
      if (event.year < 0) expect(event.date).toContain("BCE");
      if (event.datePrecision === "period") {
        expect(event.endYear).toBeGreaterThanOrEqual(event.year);
      }
      expect(event.date.length).toBeGreaterThan(0);
    }
  });

  it("retains attribution, review status and map precision", () => {
    for (const event of events) {
      expect(event.lat).toBeGreaterThanOrEqual(-90);
      expect(event.lat).toBeLessThanOrEqual(90);
      expect(event.lon).toBeGreaterThanOrEqual(-180);
      expect(event.lon).toBeLessThanOrEqual(180);
      expect(event.place).toBeTruthy();
      expect(event.attribution).toBeTruthy();
      expect(event.locationPrecision).toBeTruthy();
    }
    for (const record of [...events, ...Object.values(notes)]) {
      expect(new URL(record.source).protocol).toBe("https:");
      expect(record.revisionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(record.verification).toBeTruthy();
    }
  });

  it("provides enough material for a chronology exercise in each starter country", () => {
    const starter = [
      "IT",
      "PT",
      "ES",
      "FR",
      "DE",
      "JP",
      "MX",
      "BR",
      "IN",
      "EG",
      "KE",
      "GR",
    ];
    for (const country of starter) {
      expect(
        new Set(
          events
            .filter((event) => event.country === country)
            .map((event) => event.year),
        ).size,
      ).toBeGreaterThanOrEqual(2);
    }
    for (const [country, note] of Object.entries(notes)) {
      expect(events.some((event) => event.country === country)).toBe(true);
      expect(note.title && note.text).toBeTruthy();
    }
  });
});
