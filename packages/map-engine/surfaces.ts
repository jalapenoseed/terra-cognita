import { geoEquirectangular, geoPath } from "d3-geo";
import type { Geometry } from "geojson";
import type { Country } from "../../apps/web/types";
import { sphericalGeometry } from "./geometry";

export type Layer = "Physical" | "Political" | "Mastery";
export type Hydro = {
  features: { name: string; kind: string; geometry: Geometry }[];
};
export const W = 2800,
  H = W / 2;
const hue = [
  "#b7b899",
  "#c5b79a",
  "#9da991",
  "#d1bf9c",
  "#a7b39a",
  "#b9b095",
  "#b0bca5",
];

const projector = geoPath(
  geoEquirectangular()
    .translate([W / 2, H / 2])
    .scale(W / (2 * Math.PI)),
);
export function atlasGeometry(countries: Country[]) {
  const paths = new Map<number, Path2D | null>();
  function path(index: number) {
    if (!paths.has(index)) {
      const g = countries[index]?.geometry;
      paths.set(
        index,
        g ? new Path2D(projector(sphericalGeometry(g)) || "") : null,
      );
    }
    return paths.get(index) ?? null;
  }
  let complete: ReturnType<typeof prepare> | undefined;
  function prepare() {
    const all = countries.map((_, i) => path(i));
    const land = new Path2D();
    for (const p of all) if (p) land.addPath(p);
    return { all, land };
  }
  return { path, full: () => (complete ??= prepare()) };
}

export function createSurface() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}
export function renderPicking(geometry: ReturnType<typeof atlasGeometry>) {
  const pick = createSurface();
  geometry.full().all.forEach((p, i) => {
    if (!p) return;
    const id = i + 1;
    pick.fillStyle =
      "rgb(" +
      ((id >> 16) & 255) +
      "," +
      ((id >> 8) & 255) +
      "," +
      (id & 255) +
      ")";
    pick.fill(p);
  });
  // The picker uses RGB only. Freeze those exact bytes as opaque pixels so image
  // codecs cannot alter country IDs by unpremultiplying translucent edge pixels.
  const image = pick.getImageData(0, 0, W, H);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
  pick.putImageData(image, 0, 0);
  return pick.canvas;
}

export function renderSurface(
  countries: Country[],
  geometry: ReturnType<typeof atlasGeometry>,
  relief: HTMLImageElement | null,
  layer: Layer,
  mastered: Set<string>,
  accessible: boolean,
  hydro: Hydro | null,
) {
  const ctx = createSurface();
  const { all: paths, land } = geometry.full();
  const ocean = ctx.createLinearGradient(0, 0, 0, H);
  ocean.addColorStop(0, "#234b65");
  ocean.addColorStop(0.45, "#174457");
  ocean.addColorStop(1, "#102d46");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, W, H);
  if (relief) {
    ctx.globalAlpha = 0.18;
    ctx.drawImage(relief, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [lineWidth, alpha] of [
    [13, 0.045],
    [7, 0.085],
    [3, 0.15],
  ]) {
    ctx.strokeStyle = "rgba(161,192,180," + alpha + ")";
    ctx.lineWidth = lineWidth;
    for (const p of paths) if (p) ctx.stroke(p);
  }
  paths.forEach((p, i) => {
    if (!p) return;
    const c = countries[i];
    ctx.fillStyle =
      layer === "Mastery"
        ? mastered.has(c.id)
          ? "#efcc75"
          : "#708d88"
        : layer === "Political"
          ? hue[i % hue.length]
          : "#b7baa2";
    ctx.fill(p);
  });
  if (relief) {
    ctx.save();
    ctx.clip(land);
    ctx.globalAlpha =
      layer === "Physical" ? 0.96 : layer === "Political" ? 0.36 : 0.19;
    ctx.drawImage(relief, 0, 0, W, H);
    ctx.restore();
  }
  for (const p of paths)
    if (p) {
      ctx.lineWidth = layer === "Political" ? 1.85 : 1.12;
      ctx.strokeStyle = accessible ? "#152f39" : "#697969";
      ctx.stroke(p);
    }
  if (hydro) {
    for (const f of hydro.features) {
      const shape = new Path2D(projector(f.geometry) || "");
      ctx.strokeStyle = "#407b85";
      ctx.lineWidth = 1.9;
      if (f.kind === "lake") {
        ctx.fillStyle = "#638e94";
        ctx.fill(shape);
      } else ctx.stroke(shape);
    }
  }
  ctx.strokeStyle = "rgba(200,213,189,.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < W; x += W / 24) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y < H; y += W / 24) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  return ctx.canvas;
}
