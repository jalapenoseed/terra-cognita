import fs from "node:fs";
import { describe, expect, it } from "vitest";
import flags from "../content/flags.json";
import plates from "../content/plates.json";
import landmarks from "../content/country-landmarks.json";
import world from "../content/world.json";

const asset = (name: string) => fs.readFileSync(new URL("../public/" + name, import.meta.url));

describe("offline atlas art", () => {
  it("maps each coded atlas record to exactly one flag cell", () => {
    const expected = world.countries.map(c => c.iso2).filter(Boolean);
    expect([...new Set(flags.codes)].sort()).toEqual([...new Set(expected)].sort());
    expect(new Set(flags.codes).size).toBe(flags.codes.length);
    expect(flags.codes.length).toBeLessThanOrEqual(flags.rows * flags.columns);
  });

  it("ships a lossless sprite sheet matching its cell geometry and license", () => {
    const webp = asset("atlas-flags.webp");
    expect(webp.toString("ascii", 8, 12)).toBe("WEBP");
    const payload = webp.indexOf("VP8L") + 8;
    expect(webp[payload]).toBe(0x2f);
    const dimensions = webp.readUInt32LE(payload + 1);
    expect(1 + (dimensions & 0x3fff)).toBe(flags.columns * flags.width);
    expect(1 + ((dimensions >>> 14) & 0x3fff)).toBe(flags.rows * flags.height);
    expect(asset("licenses/flag-icons.txt").toString()).toContain("Panayiotis Lipiridis");
  });

  it("connects each landmark to the correct atlas ID and gallery plate", () => {
    expect(new Set(landmarks.map(l => l.id)).size).toBe(landmarks.length);
    for (const site of landmarks) {
      expect(world.countries.find(c => c.id === site.countryId)?.iso2).toBe(site.iso2);
      expect(Object.hasOwn(plates, site.iso2)).toBe(true);
      expect(Math.abs(site.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(site.lon)).toBeLessThanOrEqual(180);
      expect(site.source).toMatch(/^https:\/\//);
    }
  });

  it("includes an attributed WebP plate for each gallery entry", () => {
    for (const [iso2, plate] of Object.entries(plates)) {
      expect(flags.codes).toContain(iso2);
      expect(plate.source).toMatch(/^https:\/\//);
      expect(plate.artist.trim()).not.toBe("");
      expect(plate.adaptation.trim()).not.toBe("");
      if (plate.license === "KOGL Type 1") {
        expect(plate.licenseUrl).toBe("https://www.kogl.or.kr/info/licenseType1.do");
      } else if (plate.license === "CC BY-SA 3.0 Germany") {
        expect(plate.licenseUrl).toBe("https://creativecommons.org/licenses/by-sa/3.0/de/deed.de");
        expect(plate.artist).toContain("arne-mueseler.com");
      } else if (plate.license !== "Public domain") {
        const cc = /^CC (BY(?:-SA)?) ([2-4]\.0)$/.exec(plate.license);
        expect(cc).not.toBeNull();
        expect("licenseUrl" in plate && plate.licenseUrl).toBe(
          "https://creativecommons.org/licenses/" + cc![1].toLowerCase() + "/" + cc![2] + "/",
        );
      }
      expect(asset("plates/" + iso2 + ".webp").toString("ascii", 8, 12)).toBe("WEBP");
    }
  });
});
