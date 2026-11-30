import { atlasGeometry, createSurface, renderSurface, renderPicking, W, H, type Layer, type Hydro } from "./surfaces";
import physicalURL from "../../assets/atlas-physical.webp?url";
import pickingURL from "../../assets/atlas-picking.webp?url";
export type { Layer } from "./surfaces";
import reliefURL from "../../assets/world-relief.webp?url";
import hydroURL from "../../content/hydrography.json?url";
import React, { useEffect, useRef, useMemo } from "react";
import type { Country, Pair } from "../../apps/web/types";
export type View = { lon: number; lat: number; zoom: number; globe: boolean };
export const homeView: View = { lon: 11, lat: 14, zoom: 1, globe: false };
type Props = {
  water: boolean;
  countries: Country[];
  selected: string;
  layer: Layer;
  view: View;
  setView: (v: View) => void;
  onSelect: (id: string) => void;
  onCity?:(country:Country,city:Country["cities"][number])=>void;
  mastered: Set<string>;
  hiddenLabels: boolean;
  colorblind: boolean;
  marker?: Pair;
  markerLabel?:string;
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
    cx = w / 2,
    cy = h / 2,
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
export function Atlas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    live = useRef(props);
  live.current = props;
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
  const scene = useRef<{
    base: HTMLImageElement | HTMLCanvasElement;
    pixels?: Uint8ClampedArray;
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
  const retentionKey =
    props.layer === "Mastery" ? [...props.mastered].sort().join(",") : "";
  useEffect(() => {
    let active = true;
    const standard =
      props.layer === "Physical" && !props.water && !props.colorblind;
    async function construct() {
      let base: HTMLImageElement | HTMLCanvasElement | undefined;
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
  }, [geometry, props.layer, retentionKey, props.colorblind, props.water]);
  useEffect(() => {
    schedule();
  }, [
    props.view,
    props.selected,
    props.hiddenLabels,
    props.marker,
    props.markerLabel,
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
    ctx.fillStyle = "#254b51";
    ctx.fillRect(0, 0, w, h);
    const proj = projection(w, h, v),
      s = proj.scale;
    if (!v.globe) {
      const width = 360 * s,
        height = 180 * s,
        x = w / 2 - (180 + v.lon) * s,
        y = h / 2 - (90 - v.lat) * s;
      for (let i = -1; i <= 1; i++) {
        ctx.drawImage(sc.base, x + i * width, y, width, height);
        const ix = p.countries.findIndex((c) => c.id === p.selected),
          path = geometry.path(ix);
        if (path && !p.hiddenLabels) {
          ctx.save();
          ctx.translate(x + i * width, y);
          ctx.scale(width / W, height / H);
          ctx.strokeStyle = "#ddab55";
          ctx.lineWidth = (2.2 * W) / width;
          ctx.stroke(path);
          ctx.fillStyle = "rgba(224,177,82,.22)";
          ctx.fill(path);
          ctx.restore();
        }
      }
    } else {
      if (!sc.pixels) {
        const ctx =
          sc.base instanceof HTMLCanvasElement
            ? sc.base.getContext("2d")!
            : createSurface();
        if (sc.base !== ctx.canvas) ctx.drawImage(sc.base, 0, 0);
        sc.pixels = ctx.getImageData(0, 0, W, H).data;
      }
      const r = s / rad,
        res = Math.min(660, Math.ceil(2 * r));
      const tex = document.createElement("canvas");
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
            shade = 0.68 + 0.32 * Z;
          for (let k = 0; k < 3; k++)
            buf.data[ii + k] = sc.pixels[ix + k] * shade;
          buf.data[ii + 3] = 255;
        }
      }
      tc.putImageData(buf, 0, 0);
      ctx.save();
      ctx.shadowColor = "#122e32";
      ctx.shadowBlur = 26;
      ctx.drawImage(tex, w / 2 - r, h / 2 - r, 2 * r, 2 * r);
      ctx.restore();
    }
    function label(
      str: string,
      lo: number,
      la: number,
      size: number,
      color: string,
      style = "",
      tracking = 0,
    ) {
      const q = proj.place([lo, la]);
      if (!q) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = style + " " + size + "px Georgia,serif";
      if ("letterSpacing" in ctx) ctx.letterSpacing = tracking + "px";
      ctx.fillStyle = color;
      ctx.fillText(str, q[0], q[1]);
      ctx.restore();
    }
    cityTargets.current = [];
    if (!p.hiddenLabels) {
      const tiny = w < 700;
      for (const [n, x, y] of oceans)
        label(n, x, y, tiny ? 13 : 17, "#c0d1c6", "italic", 1.3);
      if (v.zoom < 2.3)
        for (const [n, x, y] of continents)
          label(
            n,
            x,
            y,
            tiny ? 12 : Math.min(22, Math.max(15, w / 78)),
            "#304a41",
            "",
            tiny ? 2 : 3.8,
          );
      const occupied: Pair[] = [];
      for (const c of p.countries) {
        if (
          c.id === p.selected ||
          (!overviewIds.has(c.id) && v.zoom < 1.8) ||
          c.id === "ATA" ||
          (v.zoom < 1.8 && c.id === "AUS")
        )
          continue;
        const xy = proj.place(c.center);
        if (
          !xy ||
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
        label(
          c.name,
          c.center[0],
          c.center[1],
          v.zoom > 2 ? 12 : 10,
          "#344c42",
          "italic",
          0.3,
        );
      }
      const selected = p.countries.find((c) => c.id === p.selected);
      const point = p.marker || selected?.center;
      if (selected && v.zoom >= 2.5 && p.onCity) {
        ctx.save();
        ctx.font = "12px Georgia";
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
      if (selected && point) {
        const q = proj.place(point);
        if (q) {
          const [x, y] = q;
          ctx.save();
          ctx.fillStyle = "rgba(231,193,112,.24)";
          ctx.beginPath();
          ctx.arc(x, y, 13, 0, 2 * Math.PI);
          ctx.fill();
          ctx.fillStyle = "#e9c37b";
          ctx.strokeStyle = "#453e29";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, 2 * Math.PI);
          ctx.fill();
          ctx.stroke();
          ctx.font = "600 13px Georgia";
          const name = p.markerLabel || selected.name;
          const length = ctx.measureText(name).width + 17;
          const labelX = Math.max(
            5,
            Math.min(
              w - length - 5,
              x + length + 60 > w ? x - 9 - length : x + 9,
            ),
          );
          ctx.fillStyle = "#183638";
          ctx.fillRect(labelX, y - 12, length, 23);
          ctx.strokeStyle = "#b9a277";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(labelX, y - 12, length, 23);
          ctx.fillStyle = "#f2deb3";
          ctx.fillText(name, labelX + 8, y + 4);
          ctx.restore();
        }
      }
    }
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
            zoom: Math.min(8, Math.max(0.78, (v.zoom * d) / distance)),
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
        lat: Math.max(-78, Math.min(78, v.lat + (pt[1] - previous[1]) / s)),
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
      if (moved || e.type === "pointercancel") return;
      const city = cityTargets.current.find(
        (t) => Math.hypot(t.x - pt[0], t.y - pt[1]) < 12,
      );
      if (city && live.current.onCity) {
        live.current.onCity(city.country, city.city);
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
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = live.current.view;
      moveView({
        ...v,
        zoom: Math.min(
          8,
          Math.max(0.78, v.zoom * Math.exp(-e.deltaY * 0.0018)),
        ),
      });
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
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
            lat: Math.max(-78, Math.min(78, props.view.lat + delta[1] * d)),
          });
        } else if (e.key === "+" || e.key === "-" || e.key === "=") {
          e.preventDefault();
          props.setView({
            ...props.view,
            zoom: Math.max(
              0.78,
              Math.min(8, props.view.zoom * (e.key === "-" ? 1 / 1.35 : 1.35)),
            ),
          });
        }
      }}
      aria-label="Interactive world map. Search for a country or city for keyboard selection."
      role="img"
    />
  );
}
