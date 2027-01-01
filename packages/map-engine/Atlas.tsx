import {
  atlasGeometry,
  createSurface,
  renderSurface,
  renderPicking,
  W,
  H,
  type Layer,
  type Hydro,
} from "./surfaces";
import earthURL from "../../assets/earth-orbit.webp?url";
import terrainURL from "../../assets/earth-terrain.webp?url";
import { geoEquirectangular, geoPath, geoDistance } from "d3-geo";
import { maxZoom, regionOf, type AtlasAddress } from "./exploration";
import physicalURL from "../../assets/atlas-physical.webp?url";
import pickingURL from "../../assets/atlas-picking.webp?url";
import { globeCenter, globeRenderer, atmosphere, nightSky, rim } from "./globe";
import { destination, waypoint } from "./waypoints";
export type { Layer } from "./surfaces";
import reliefURL from "../../assets/world-relief.webp?url";
import hydroURL from "../../content/hydrography.json?url";
import React, { useEffect, useRef, useMemo } from "react";
import type { Country, Pair } from "../../apps/web/types";
export type View = { lon: number; lat: number; zoom: number; globe: boolean };
export const homeView: View = { lon: 11, lat: 14, zoom: 1, globe: false };
type Props = {
  label?: string;
  continentNames?: string[];
  scope?: AtlasAddress;
  water: boolean;
  countries: Country[];
  selected: string;
  layer: Layer;
  view: View;
  setView: (v: View) => void;
  onSelect: (id: string) => void;
  onCity?: (country: Country, city: Country["cities"][number]) => void;
  mastered: Set<string>;
  hiddenLabels: boolean;
  colorblind: boolean;
  stamped?: ReadonlySet<string>;
  destinations?: ReadonlySet<string>;
  reducedMotion?: boolean;
  marker?: Pair;
  markerLabel?: string;
  onReady?: () => void;
};
const rad = Math.PI / 180,
  wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
type Projection = {
  place: (p: Pair) => Pair | null;
  invert: (x: number, y: number) => Pair | null;
  scale: number;
};
export function projection(w: number, h: number, v: View): Projection {
  if (!v.globe) {
    const scale = Math.max(w / 369, h / (w < 650 ? 136 : 174)) * v.zoom;
    return {
      scale,
      place: ([lon, lat]) => [
        w / 2 + wrap(lon - v.lon) * scale,
        h / 2 - (lat - v.lat) * scale,
      ],
      invert: (x, y) => {
        const lat = v.lat - (y - h / 2) / scale;
        return Math.abs(lat) > 90
          ? null
          : [wrap(v.lon + (x - w / 2) / scale), lat];
      },
    };
  }
  const r = Math.min(w * 0.47, h * 0.455) * v.zoom,
    [cx, cy] = globeCenter(w, h),
    tilt = v.lat * rad,
    s = Math.sin(tilt),
    c = Math.cos(tilt);
  return {
    scale: r * rad,
    place: ([lo, la]) => {
      const a = (lo - v.lon) * rad,
        b = la * rad;
      if (s * Math.sin(b) + c * Math.cos(b) * Math.cos(a) < 0) return null;
      return [
        cx + r * Math.cos(b) * Math.sin(a),
        cy - r * (c * Math.sin(b) - s * Math.cos(b) * Math.cos(a)),
      ];
    },
    invert: (x, y) => {
      const X = (x - cx) / r,
        Y = (cy - y) / r,
        z = 1 - X * X - Y * Y;
      if (z < 0) return null;
      const Z = Math.sqrt(z);
      return [
        wrap(v.lon + Math.atan2(X, Z * c - Y * s) / rad),
        Math.asin(Math.max(-1, Math.min(1, Y * c + Z * s))) / rad,
      ];
    },
  };
}
const continents: [string, number, number][] = [
  ["NORTH AMERICA", -105, 46],
  ["SOUTH AMERICA", -59, -13],
  ["EUROPE", 20, 54],
  ["AFRICA", 20, 4],
  ["ASIA", 88, 48],
  ["AUSTRALIA", 134, -25],
];
const oceans: [string, number, number][] = [
  ["North Atlantic", -37, 32],
  ["South Atlantic", -26, -28],
  ["Pacific Ocean", -133, -3],
  ["Indian Ocean", 76, -23],
  ["Pacific Ocean", 165, 7],
  ["Arctic Ocean", 76, 78],
];
const overviewIds = new Set([
  "CAN",
  "MEX",
  "BRA",
  "ARG",
  "RUS",
  "CHN",
  "IND",
  "EGY",
  "DZA",
  "NGA",
  "ZAF",
  "SAU",
  "IRN",
  "KAZ",
  "MNG",
  "IDN",
  "PER",
  "GRL",
  "COD",
  "ESP",
  "JPN",
]);
const images = new Map<string, Promise<HTMLImageElement>>();
function loadImage(url: string) {
  let pending = images.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(url);
        reject(new Error("Map image could not load"));
      };
      img.src = url;
    });
    images.set(url, pending);
  }
  return pending;
}
let hydroData: Promise<Hydro> | undefined;
function loadHydro() {
  return (hydroData ??= fetch(hydroURL)
    .then((r) => {
      if (!r.ok) throw new Error("Waterways could not load");
      return r.json() as Promise<Hydro>;
    })
    .catch((e) => {
      hydroData = undefined;
      throw e;
    }));
}
let waterDrawing:
  | Promise<{ path: Path2D; lake: boolean; name: string; label: Pair }[]>
  | undefined;
function drawableHydro() {
  return (waterDrawing ??= loadHydro()
    .then((hydro) => {
      const shape = geoPath(
        geoEquirectangular()
          .translate([W / 2, H / 2])
          .scale(W / (2 * Math.PI)),
      );
      return hydro.features.map((f) => {
        const position = shape.centroid(f.geometry);
        return {
          path: new Path2D(shape(f.geometry) || ""),
          lake: f.kind === "lake",
          name: f.name,
          label: [
            (position[0] * 360) / W - 180,
            90 - (position[1] * 180) / H,
          ] as Pair,
        };
      });
    })
    .catch((e) => {
      waterDrawing = undefined;
      throw e;
    }));
}
export function Atlas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    live = useRef(props);
  live.current = props;
  const waypointTargets = useRef<{ id: string; xy: Pair }[]>([]);
  const cityTargets = useRef<
    {
      country: Country;
      city: Country["cities"][number];
      x: number;
      y: number;
    }[]
  >([]);
  const geometry = useMemo(
    () => atlasGeometry(props.countries),
    [props.countries],
  );
  const sky = useRef<HTMLCanvasElement | null>(null);
  const gpu = useRef<ReturnType<typeof globeRenderer> | undefined>(undefined);
  const moving = useRef(false);
  const pulse = useRef<HTMLSpanElement>(null);
  const pulseKey = useRef("");
  const scene = useRef<{
    base: HTMLImageElement | HTMLCanvasElement;
    terrain?: boolean;
    waterPaths?: { path: Path2D; lake: boolean; name: string; label: Pair }[];
    pixels?: Uint8ClampedArray;
    globe?: { key: string; tex: HTMLCanvasElement };
  } | null>(null);
  const picker = useRef<CanvasRenderingContext2D | null>(null);
  const draw = useRef(() => {}),
    raf = useRef(0);
  const schedule = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => draw.current());
  };
  useEffect(() => {
    let active = true;
    loadImage(pickingURL)
      .then((img) => {
        if (!active) return;
        const ctx = createSurface();
        ctx.drawImage(img, 0, 0);
        picker.current = ctx;
      })
      .catch(() => {
        if (active) picker.current = renderPicking(geometry).getContext("2d");
      });
    return () => {
      active = false;
      picker.current = null;
    };
  }, [geometry]);
  const earth =
    !!props.scope &&
    props.view.globe &&
    props.layer === "Physical" &&
    !props.colorblind &&
    (!props.water || props.scope.level !== "world");
  const detail =
    !!props.scope &&
    props.scope.level !== "world" &&
    !props.view.globe &&
    props.layer === "Physical" &&
    !props.colorblind;
  const retentionKey =
    props.layer === "Mastery" ? [...props.mastered].sort().join(",") : "";
  useEffect(() => {
    let active = true;
    const standard =
      props.layer === "Physical" && !props.water && !props.colorblind;
    async function construct() {
      let base: HTMLImageElement | HTMLCanvasElement | undefined;
      if (earth || detail) {
        try {
          const image = await loadImage(earth ? earthURL : terrainURL);
          const water =
            detail && props.water ? await drawableHydro() : undefined;
          if (active) {
            scene.current = { base: image, terrain: detail, waterPaths: water };
            schedule();
          }
          return;
        } catch {
          /* Use the bundled cartographic surface as a fallback. */
        }
      }
      if (standard) {
        try {
          base = await loadImage(physicalURL);
        } catch {
          /* Rebuild from the source geometry if needed. */
        }
      }
      if (!base) {
        const [relief, water] = await Promise.all([
          loadImage(reliefURL).catch(() => null),
          props.water ? loadHydro().catch(() => null) : null,
        ]);
        if (!active) return;
        base = renderSurface(
          props.countries,
          geometry,
          relief,
          props.layer,
          props.mastered,
          props.colorblind,
          water,
        );
      }
      if (active) {
        scene.current = { base };
        schedule();
      }
    }
    void construct();
    return () => {
      active = false;
    };
  }, [
    geometry,
    props.layer,
    retentionKey,
    props.colorblind,
    props.water,
    earth,
    detail,
  ]);
  useEffect(() => {
    schedule();
  }, [
    props.view,
    props.scope,
    props.selected,
    props.hiddenLabels,
    props.marker,
    props.markerLabel,
    props.stamped,
    props.destinations,
    props.reducedMotion,
  ]);
  draw.current = () => {
    const canvas = ref.current,
      sc = scene.current;
    if (!canvas || !sc) return;
    const p = live.current,
      { view: v } = p;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio || 1, 1.6);
    if (w < 1 || h < 1) return;
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (v.globe) {
      if (!sky.current || sky.current.width !== w || sky.current.height !== h)
        sky.current = nightSky(w, h);
      ctx.drawImage(sky.current, 0, 0);
    } else {
      ctx.fillStyle = "#193747";
      ctx.fillRect(0, 0, w, h);
    }
    const proj = projection(w, h, v),
      s = proj.scale;
    if (!v.globe) {
      const width = 360 * s,
        height = 180 * s,
        x = w / 2 - (180 + v.lon) * s,
        y = h / 2 - (90 - v.lat) * s;
      for (let i = -1; i <= 1; i++) {
        const left = x + i * width;
        if (left >= w || left + width <= 0) continue;
        ctx.drawImage(sc.base, left, y, width, height);
        if (sc.terrain) {
          ctx.save();
          ctx.translate(left, y);
          ctx.scale(width / W, height / H);
          ctx.lineJoin = "round";
          ctx.lineWidth = W / width;
          ctx.strokeStyle = "#4c504a8a";
          ctx.stroke(geometry.full().land);
          if (p.scope?.level === "region") {
            const region = p.scope.region;
            ctx.fillStyle = "#19324921";
            ctx.strokeStyle = "#504b38";
            p.countries.forEach((c, n) => {
              const shape = geometry.path(n);
              if (!shape) return;
              if (regionOf(c) === region) ctx.stroke(shape);
              else ctx.fill(shape);
            });
          }
          if (sc.waterPaths) {
            ctx.strokeStyle = "#498299";
            ctx.fillStyle = "#81adbd";
            ctx.lineWidth = (0.95 * W) / width;
            for (const f of sc.waterPaths) {
              if (f.lake) ctx.fill(f.path);
              else ctx.stroke(f.path);
            }
          }
          ctx.restore();
        }
        const ix = p.countries.findIndex((c) => c.id === p.selected),
          path = geometry.path(ix);
        if (path && !p.hiddenLabels) {
          ctx.save();
          ctx.translate(x + i * width, y);
          ctx.scale(width / W, height / H);
          ctx.strokeStyle = sc.terrain ? "#904b24" : "#ddab55";
          ctx.lineWidth = (2.2 * W) / width;
          ctx.stroke(path);
          ctx.fillStyle = sc.terrain
            ? "rgba(255,209,111,.08)"
            : "rgba(224,177,82,.22)";
          ctx.fill(path);
          ctx.restore();
        }
      }
    } else {
      const r = s / rad,
        [cx, cy] = globeCenter(w, h);
      atmosphere(ctx, cx, cy, r);
      if (gpu.current === undefined) gpu.current = globeRenderer();
      const size = Math.max(2, Math.min(1400, Math.ceil(2 * r * dpr)));
      let tex = gpu.current?.draw(sc.base, v.lon, v.lat, size);
      if (!tex) {
        const res = Math.max(
          2,
          Math.min(moving.current ? 160 : 660, Math.ceil(2 * r)),
        );
        const key = [res, v.lon, v.lat].join("/");
        if (sc.globe?.key === key) tex = sc.globe.tex;
        else {
          if (!sc.pixels) {
            const ctx =
              sc.base instanceof HTMLCanvasElement
                ? sc.base.getContext("2d")!
                : createSurface();
            if (sc.base !== ctx.canvas) ctx.drawImage(sc.base, 0, 0, W, H);
            sc.pixels = ctx.getImageData(0, 0, W, H).data;
          }
          tex = document.createElement("canvas");
          tex.width = tex.height = res;
          const tc = tex.getContext("2d")!,
            buf = tc.createImageData(res, res);
          const tilt = v.lat * rad,
            sn = Math.sin(tilt),
            cs = Math.cos(tilt);
          for (let yy = 0; yy < res; yy++) {
            const Y = 1 - (2 * (yy + 0.5)) / res;
            for (let xx = 0; xx < res; xx++) {
              const X = (2 * (xx + 0.5)) / res - 1,
                z = 1 - X * X - Y * Y;
              if (z < 0) continue;
              const Z = Math.sqrt(z),
                lon = wrap(v.lon + Math.atan2(X, Z * cs - Y * sn) / rad),
                lat = Math.asin(Y * cs + Z * sn) / rad,
                ix =
                  4 *
                  (Math.min(H - 1, Math.floor(((90 - lat) * W) / 360)) * W +
                    Math.min(W - 1, Math.floor(((lon + 180) * W) / 360))),
                ii = 4 * (yy * res + xx),
                shade = Math.max(
                  0.52,
                  Math.min(
                    1.04,
                    0.68 + 0.42 * (-0.47 * X + 0.57 * Y + 0.67 * Z),
                  ),
                );
              for (let k = 0; k < 3; k++)
                buf.data[ii + k] = sc.pixels[ix + k] * shade;
              buf.data[ii + 3] = 255;
            }
          }
          tc.putImageData(buf, 0, 0);
          sc.globe = { key, tex };
        }
      }
      ctx.drawImage(tex, cx - r, cy - r, 2 * r, 2 * r);
      rim(ctx, cx, cy, r);
    }
    function label(
      str: string,
      lo: number,
      la: number,
      size: number,
      color: string,
      style = "",
      tracking = 0,
      halo?: string,
    ) {
      const q = proj.place([lo, la]);
      if (!q || q[0] < -40 || q[1] < -16 || q[0] > w + 40 || q[1] > h + 16)
        return;
      if (v.globe) {
        const [cx, cy] = globeCenter(w, h);
        const halfWidth = str.length * (size * 0.28 + tracking / 2);
        // World labels wrap along the far limb; hide any that would float into space.
        if (
          Math.hypot(
            Math.abs(q[0] - cx) + halfWidth,
            Math.abs(q[1] - cy) + size * 0.55,
          ) >
          s / rad - 4
        )
          return;
      }
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = style + " " + size + "px Georgia,serif";
      if ("letterSpacing" in ctx) ctx.letterSpacing = tracking + "px";
      if (halo) {
        ctx.strokeStyle = halo;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = "round";
        ctx.strokeText(str, q[0], q[1]);
      }
      ctx.fillStyle = color;
      ctx.fillText(str, q[0], q[1]);
      ctx.restore();
    }
    cityTargets.current = [];
    waypointTargets.current = [];
    if (!p.hiddenLabels) {
      const tiny = w < 700;
      const selected = p.countries.find((c) => c.id === p.selected);
      const point =
        p.marker ||
        (p.scope?.level === "country" && selected?.geometry
          ? undefined
          : selected?.center);
      const pin = point ? proj.place(point) : null;
      const onScreen = (xy: Pair | null): xy is Pair =>
        !!xy && xy[0] >= 0 && xy[0] <= w && xy[1] >= 0 && xy[1] <= h;
      const occupied: Pair[] = [];
      if (onScreen(pin)) occupied.push(pin);
      if (p.destinations?.size || p.stamped?.size) {
        // Prioritize seals, then recommend visible destinations closest to the
        // current one. Keep the number and spacing workable on small screens.
        const places = p.countries
          .filter(
            (c) =>
              c.id !== p.selected &&
              (p.stamped?.has(c.id) || p.destinations?.has(c.id)),
          )
          .map((c) => ({
            id: c.id,
            stamped: !!p.stamped?.has(c.id),
            xy: proj.place(c.center),
          }))
          .filter((item): item is { id: string; stamped: boolean; xy: Pair } =>
            onScreen(item.xy),
          );
        const near = ([x, y]: Pair) =>
          Math.hypot(x - (pin?.[0] ?? w / 2), y - (pin?.[1] ?? h / 2));
        places.sort(
          (a, b) =>
            Number(b.stamped) - Number(a.stamped) || near(a.xy) - near(b.xy),
        );
        const pins: Pair[] = [];
        for (const { id, stamped, xy } of places) {
          if (pins.length >= (tiny ? 5 : 9)) break;
          if (
            occupied.some(
              ([x, y]) => Math.abs(x - xy[0]) < 54 && Math.abs(y - xy[1]) < 26,
            )
          )
            continue;
          waypoint(ctx, xy, stamped);
          waypointTargets.current.push({ id, xy });
          occupied.push(xy);
          pins.push(xy);
        }
      }
      if (!p.continentNames && (p.scope?.level !== "world" || !v.globe))
        for (const [n, x, y] of oceans)
          label(n, x, y, tiny ? 13 : 17, "#c0dadd", "italic", 1.3, "#173b50b5");
      if (
        v.zoom < 2.3 &&
        p.scope?.level !== "region" &&
        p.scope?.level !== "country"
      )
        for (const [i,[n, x, y]] of continents.entries())
          label(
            p.continentNames?.[i] || n,
            x,
            y,
            tiny ? 12 : Math.min(22, Math.max(15, w / 78)),
            earth ? "#fff5db" : "#304a41",
            "",
            p.continentNames ? 0 : tiny ? 2 : 3.8,
            earth ? "#142b35d9" : "#e9e3c190",
          );
      for (const c of p.countries) {
        if (p.scope?.level === "world" || (v.globe && moving.current)) break;
        if (p.scope?.level === "region" && regionOf(c) !== p.scope.region)
          continue;
        if (
          c.id === p.selected ||
          (!overviewIds.has(c.id) && v.zoom < 1.8) ||
          c.id === "ATA" ||
          (v.zoom < 1.8 && c.id === "AUS")
        )
          continue;
        const xy = proj.place(c.center);
        if (
          !onScreen(xy) ||
          occupied.some(
            (q) => Math.abs(q[0] - xy[0]) < 65 && Math.abs(q[1] - xy[1]) < 17,
          )
        )
          continue;
        if (
          v.zoom < 1.8 &&
          continents.some(([, x, y]) => {
            const q = proj.place([x, y]);
            return (
              q && Math.abs(q[0] - xy[0]) < 74 && Math.abs(q[1] - xy[1]) < 19
            );
          })
        )
          continue;
        occupied.push(xy);
        if (p.scope?.level === "region") {
          waypoint(ctx, [xy[0], xy[1] - 10], false);
          waypointTargets.current.push({ id: c.id, xy });
        }
        label(
          c.name,
          c.center[0],
          c.center[1],
          v.zoom > 2 ? 14 : 11,
          "#344c42",
          "italic",
          0.3,
          "#e3dec0b0",
        );
      }
      if (
        selected &&
        (p.scope?.level === "country" || v.zoom >= 2.5) &&
        p.onCity
      ) {
        ctx.save();
        ctx.font = "600 13px DM Sans, sans-serif";
        ctx.textBaseline = "middle";
        const pin = point ? proj.place(point) : null;
        for (const city of selected.cities) {
          const xy = proj.place(city.center);
          if (!xy) continue;
          const [x, y] = xy;
          if (
            x < 16 ||
            x > w - 20 ||
            y < 18 ||
            y > h - 30 ||
            (pin && Math.hypot(pin[0] - x, pin[1] - y) < 20)
          )
            continue;
          const width = ctx.measureText(city.name).width;
          if (
            cityTargets.current.some(
              (t) => Math.abs(t.x - x) < width + 18 && Math.abs(t.y - y) < 21,
            )
          )
            continue;
          cityTargets.current.push({ country: selected, city, x, y });
          ctx.strokeStyle = "#f5eed6";
          ctx.lineWidth = 2.8;
          ctx.fillStyle = "#23464b";
          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          let tx = x + 7;
          if (tx + width > w - 14) tx = x - 7 - width;
          ctx.strokeText(city.name, tx, y);
          ctx.fillText(city.name, tx, y);
        }
        ctx.restore();
      }
      if (sc.waterPaths && p.scope?.level === "country") {
        for (const feature of sc.waterPaths) {
          const q = proj.place(feature.label);
          if (
            !onScreen(q) ||
            occupied.some(
              ([x, y]) => Math.abs(x - q[0]) < 85 && Math.abs(y - q[1]) < 24,
            ) ||
            cityTargets.current.some(
              (t) => Math.abs(t.x - q[0]) < 80 && Math.abs(t.y - q[1]) < 28,
            )
          )
            continue;
          label(
            feature.name,
            ...feature.label,
            12,
            "#205d71",
            "italic",
            0.2,
            "#f2f0dc",
          );
          occupied.push(q);
        }
      }
      if (selected && onScreen(pin)) {
        destination(ctx, pin, p.markerLabel || selected.name, w);
        waypointTargets.current.push({ id: selected.id, xy: pin });
        const fx = pulse.current;
        if (fx) {
          fx.style.left = pin[0] + "px";
          fx.style.top = pin[1] + "px";
          fx.hidden = false;
          const key = [selected.id, p.markerLabel, point?.[0], point?.[1]].join(
            "/",
          );
          const quiet =
            p.reducedMotion ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if (quiet) fx.getAnimations?.().forEach((a) => a.cancel());
          if (!quiet && key !== pulseKey.current) {
            fx.getAnimations?.().forEach((a) => a.cancel());
            fx.animate?.(
              [
                { transform: "scale(.55)", opacity: 0.95 },
                { transform: "scale(2.0)", opacity: 0 },
              ],
              { duration: 900, easing: "ease-out" },
            );
          }
          pulseKey.current = key;
        }
      } else if (pulse.current) pulse.current.hidden = true;
    } else if (pulse.current) pulse.current.hidden = true;
    p.onReady?.();
  };
  useEffect(() => {
    const canvas = ref.current!;
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    const pointers = new Map<number, Pair>();
    let moved = false,
      start: Pair = [0, 0],
      previous: Pair = [0, 0],
      distance = 0;
    const xy = (e: PointerEvent): Pair => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const moveView = (v: View) => {
      if (pointers.size > 0) moving.current = true;
      live.current = { ...live.current, view: v };
      live.current.setView(v);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = xy(e);
      pointers.set(e.pointerId, pt);
      if (pointers.size === 1) {
        moved = false;
        start = previous = pt;
      } else {
        moved = true;
        const [a, b] = [...pointers.values()];
        distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      }
    };
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const pt = xy(e);
      pointers.set(e.pointerId, pt);
      const v = live.current.view;
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (distance)
          moveView({
            ...v,
            zoom: Math.min(
              maxZoom(v.globe),
              Math.max(0.78, (v.zoom * d) / distance),
            ),
          });
        distance = d;
        return;
      }
      if (!moved && Math.hypot(pt[0] - start[0], pt[1] - start[1]) < 5) return;
      moved = true;
      const s = projection(canvas.clientWidth, canvas.clientHeight, v).scale;
      moveView({
        ...v,
        lon: wrap(v.lon - (pt[0] - previous[0]) / s),
        lat: Math.max(-89, Math.min(89, v.lat + (pt[1] - previous[1]) / s)),
      });
      previous = pt;
    };
    const up = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const pt = xy(e);
      pointers.delete(e.pointerId);
      if (pointers.size) {
        previous = [...pointers.values()][0];
        return;
      }
      if (moving.current) {
        moving.current = false;
        schedule();
      }
      if (moved || e.type === "pointercancel") return;
      const city = cityTargets.current.find(
        (t) => Math.hypot(t.x - pt[0], t.y - pt[1]) < 12,
      );
      if (city && live.current.onCity) {
        live.current.onCity(city.country, city.city);
        return;
      }
      const waypoint = waypointTargets.current.find(
        ({ xy }) => Math.hypot(xy[0] - pt[0], xy[1] - pt[1]) <= 11,
      );
      if (waypoint) {
        live.current.onSelect(waypoint.id);
        return;
      }
      const pos = projection(
          canvas.clientWidth,
          canvas.clientHeight,
          live.current.view,
        ).invert(...pt),
        sc = scene.current;
      if (!pos || !sc) return;
      if (!picker.current)
        picker.current = renderPicking(geometry).getContext("2d");
      const x = Math.max(
        0,
        Math.min(W - 1, Math.floor(((pos[0] + 180) * W) / 360)),
      );
      const y = Math.max(
        0,
        Math.min(H - 1, Math.floor(((90 - pos[1]) * W) / 360)),
      );
      const hit = picker.current!.getImageData(x, y, 1, 1).data;
      const i = (hit[0] << 16) + (hit[1] << 8) + hit[2] - 1;
      const c = live.current.countries[i];
      if (c) live.current.onSelect(c.id);
      else if (live.current.scope?.level === "world") {
        // A tap on open water enters the closest mapped island or coastal region.
        const nearest = live.current.countries.reduce((best, item) =>
          geoDistance(pos, item.center) < geoDistance(pos, best.center)
            ? item
            : best,
        );
        live.current.onSelect(nearest.id);
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = live.current.view;
      moveView({
        ...v,
        zoom: Math.min(
          maxZoom(v.globe),
          Math.max(0.78, v.zoom * Math.exp(-e.deltaY * 0.0018)),
        ),
      });
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    preference.addEventListener("change", schedule);
    return () => {
      preference.removeEventListener("change", schedule);
      gpu.current?.dispose();
      gpu.current = undefined;
      observer.disconnect();
      cancelAnimationFrame(raf.current);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [geometry]);
  return (
    <>
      <canvas
        ref={ref}
        className="mapcanvas"
        tabIndex={0}
        onKeyDown={(e) => {
          const steps: Record<string, Pair> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, 1],
            ArrowDown: [0, -1],
          };
          const delta = steps[e.key];
          if (delta) {
            e.preventDefault();
            const d = 12 / props.view.zoom;
            props.setView({
              ...props.view,
              lon: wrap(props.view.lon + delta[0] * d),
              lat: Math.max(-89, Math.min(89, props.view.lat + delta[1] * d)),
            });
          } else if (e.key === "+" || e.key === "-" || e.key === "=") {
            e.preventDefault();
            props.setView({
              ...props.view,
              zoom: Math.max(
                0.78,
                Math.min(
                  maxZoom(props.view.globe),
                  props.view.zoom * (e.key === "-" ? 1 / 1.35 : 1.35),
                ),
              ),
            });
          }
        }}
        aria-label={props.label || "Interactive world map. Search for a country or city for keyboard selection."}
        role="img"
      />
      <span
        ref={pulse}
        aria-hidden="true"
        hidden
        style={{
          position: "absolute",
          pointerEvents: "none",
          width: 34,
          height: 34,
          margin: "-17px 0 0 -17px",
          borderRadius: "50%",
          border: "1.5px solid #ffe2a0",
          opacity: 0,
        }}
      />
    </>
  );
}
