import type { Pair } from "./types";
import type { View } from "../../packages/map-engine/Atlas";
export const screens = [
  "atlas",
  "expedition",
  "country",
  "practice",
  "trips",
  "languages",
  "geography",
  "history",
  "journal",
  "settings",
  "challenges",
  "campaigns",
] as const;
export type Screen = (typeof screens)[number];
export type Destination = {
  screen: Screen;
  id: string;
  lang?: string;
  historyCountry?: string;
  context?: string;
  campaign?: "Strategy" | "Renewable adoption";
};
export type AtlasLocation = {
  id: string;
  view: View;
  point?: Pair;
  label?: string;
};
export type NavEntry = {
  destination: Destination;
  back?: string;
  location?: AtlasLocation;
};
export function decodeLink(hash: string): Destination {
  const [screen, id] = hash.slice(1).split("/");
  return {
    screen: screens.includes(screen as Screen) ? (screen as Screen) : "atlas",
    id: /^[A-Z0-9-]{2,10}$/.test(id || "") ? id : "JPN",
  };
}
export function linkTo(d: Destination) {
  return "#" + d.screen + "/" + d.id;
}
export function pageLabel(d: Destination, country: string) {
  if (d.screen === "expedition") return country + " expedition";
  if (d.screen === "country") return country + " guide";
  return {
    atlas: "Atlas",
    practice: "Field check",
    trips: "Field trips",
    languages: "Languages",
    geography: "Map room",
    history: "History",
    journal: "Field journal",
    settings: "Settings",
    challenges: "Play",
    campaigns: "World systems lab",
  }[d.screen];
}
const atlasMemory = "terra-cognita.atlas.last.v1";
export function recallAtlas(): AtlasLocation | undefined {
  try {
    const p = JSON.parse(localStorage.getItem(atlasMemory) || "null");
    if (
      !p ||
      typeof p.id !== "string" ||
      !p.view ||
      !Number.isFinite(p.view.lon) ||
      !Number.isFinite(p.view.lat) ||
      !Number.isFinite(p.view.zoom) ||
      p.view.zoom < 0.78 ||
      p.view.zoom > 8 ||
      typeof p.view.globe !== "boolean"
    )
      return;
    if (
      p.point &&
      (!Array.isArray(p.point) ||
        p.point.length !== 2 ||
        !p.point.every(Number.isFinite))
    )
      return;
    return {
      id: p.id,
      view: p.view,
      point: p.point,
      label: typeof p.label === "string" ? p.label : "",
    };
  } catch {
    return;
  }
}
export function rememberAtlas(location: AtlasLocation) {
  try {
    localStorage.setItem(atlasMemory, JSON.stringify(location));
  } catch {
    /* Access to transient map history is optional. */
  }
}
