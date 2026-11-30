import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import inputs from "../assets/atlas-inputs.json";
import type { Country } from "../apps/web/types";
const read = (file: string) =>
  readFileSync(new URL("../" + file, import.meta.url));
const sha = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
it("ships startup surfaces matching this geometry, draw order, relief and renderer", () => {
  const { countries } = JSON.parse(read("content/world.json").toString()) as {
    countries: Country[];
  };
  expect(sha(JSON.stringify(countries.map((c) => [c.id, c.geometry])))).toBe(
    inputs.geometry,
  );
  for (const [file, digest] of Object.entries(inputs))
    if (file.includes("/")) expect(sha(read(file)), file).toBe(digest);
  const pick = read("assets/atlas-picking.webp");
  expect(pick.subarray(12, 16).toString()).toBe("VP8L");
  expect(inputs.pickRGBA).toMatch(/^[0-9a-f]{64}$/);
});
