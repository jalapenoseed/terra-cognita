import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CountryGuide from "../apps/web/CountryGuide";
import type { Country } from "../apps/web/types";
import fs from "node:fs";

const db = JSON.parse(
  fs.readFileSync(new URL("../content/world.json", import.meta.url), "utf8"),
);
const countries: Country[] = db.countries;
const render = (id: string) => {
  const country = countries.find((c) => c.id === id)!;
  return renderToStaticMarkup(
    React.createElement(CountryGuide, {
      country,
      countries,
      revision: db.revision,
      sources: db.sources,
      onPractice() {},
      onLanguage() {},
      onHistory() {},
      onLocate() {},
    }),
  );
};

describe("country field units", () => {
  it("offers local practice and places for every map record", () => {
    for (const c of countries) {
      const html = render(c.id);
      expect(html).toContain("Practice this place");
      expect(html).toContain("Locate on map");
      expect(html).toContain("Explore nearby");
      expect(html).not.toMatch(/undefined km|NaN°|src="[^"]*null\./);
    }
  }, 15000);
  it("shows the map classification and discloses claims on disputed units", () => {
    expect(render("NCL")).toContain("Territory field guide");
    expect(render("TWN")).toContain("Disputed map unit field guide");
    expect(render("TWN")).toContain("self-governing");
    expect(render("ATA")).toContain("Region field guide");
    expect(render("BRT")).not.toContain("Country field guide");
  });
  it("offers local curricula and event links where records exist", () => {
    const france = render("FRA");
    expect(france).toContain("French phrases");
    expect(france).toContain("Explore timeline");
    expect(render("ESP")).toContain("Spanish phrases");
  });
  it("distinguishes literal neighbours and proximity to atlas reference points", () => {
    expect(render("FRA")).toContain("Land neighbours in the atlas");
    expect(render("JPN")).toContain("Nearby atlas locations");
    expect(render("JPN")).toContain("map reference points");
  });
});
