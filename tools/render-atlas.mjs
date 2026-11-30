// Regenerate the identical initial map and ID surface after changing map geometry,
// relief, or the default style. Requires Playwright Chromium and ImageMagick.
import { chromium } from "playwright";
import { createServer } from "vite";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  plugins: [
    {
      name: "render-atlas",
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url !== "/bake-map") return next();
          res.setHeader("Content-Type", "text/html");
          res.end("<title>Bake map</title>");
        });
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch(
  process.env.CHROMIUM_BINARY
    ? {
        executablePath: process.env.CHROMIUM_BINARY,
        args: ["--no-sandbox", "--disable-gpu"],
      }
    : {},
);
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "bake-map");
  const rasters = await page.evaluate(async () => {
    const renderer = await import("/packages/map-engine/surfaces.ts");
    const { countries } = await fetch("/content/world.json").then((r) =>
      r.json(),
    );
    const relief = new Image();
    relief.src = "/assets/world-relief.webp";
    await relief.decode();
    const geometry = renderer.atlasGeometry(countries);
    return [
      renderer.renderSurface(
        countries,
        geometry,
        relief,
        "Physical",
        new Set(),
        false,
        null,
      ),
      renderer.renderPicking(geometry),
    ].map((c) => c.toDataURL("image/png").split(",")[1]);
  });
  const jobs = [
    [rasters[0], ["-quality", "93"], "assets/atlas-physical.webp"],
    [
      rasters[1],
      ["-define", "webp:lossless=true", "-quality", "100"],
      "assets/atlas-picking.webp",
    ],
  ];
  for (const [data, options, dest] of jobs) {
    const result = spawnSync("convert", ["png:-", ...options, dest], {
      input: Buffer.from(data, "base64"),
    });
    if (result.status !== 0) throw Error("Encoding failed: " + dest);
  }
  const identity = await page.evaluate(async (original) => {
    async function digest(src) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const sha = await crypto.subtle.digest(
        "SHA-256",
        ctx.getImageData(0, 0, img.width, img.height).data,
      );
      return [...new Uint8Array(sha)]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
    }
    return Promise.all([
      digest("data:image/png;base64," + original),
      digest("/assets/atlas-picking.webp?t=" + Date.now()),
    ]);
  }, rasters[1]);
  if (identity[0] !== identity[1])
    throw Error("WebP changed a pick-surface pixel");
  const sha = (input) => createHash("sha256").update(input).digest("hex");
  const world = JSON.parse(readFileSync("content/world.json", "utf8"));
  const fingerprints = {
    geometry: sha(
      JSON.stringify(world.countries.map((c) => [c.id, c.geometry])),
    ),
    pickRGBA: identity[0],
  };
  for (const p of [
    "assets/world-relief.webp",
    "packages/map-engine/geometry.ts",
    "packages/map-engine/surfaces.ts",
    "assets/atlas-physical.webp",
    "assets/atlas-picking.webp",
  ]) {
    fingerprints[p] = sha(readFileSync(p));
  }
  writeFileSync(
    "assets/atlas-inputs.json",
    JSON.stringify(fingerprints, null, 2) + "\n",
  );
} finally {
  await browser.close();
  await server.close();
}
