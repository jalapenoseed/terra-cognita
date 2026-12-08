import {
  areas,
  regionSlug,
  type AtlasAddress,
} from "../../packages/map-engine/exploration";
import type { Pair } from "./types";
import type { View } from "../../packages/map-engine/Atlas";
export const screens = [
  "atlas",
  "expedition",
  "tutor",
  "dispatch",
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
  "simulations",
] as const;
export type Screen = (typeof screens)[number];
export type Destination = {
  address?: AtlasAddress;
  screen: Screen;
  id: string;
  lang?: string;
  historyCountry?: string;
  context?: string;
  campaign?: "Strategy" | "Renewable adoption";
};
export type AtlasLocation = {
  address?: AtlasAddress;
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
  if (screen === "world" || !screen)
    return { screen: "atlas", id: "JPN", address: { level: "world" } };
  if (screen === "simulations")
    return { screen, id: "JPN", address: { level: "world" } };
  if (screen === "region") {
    const region = areas.find((n) => regionSlug(n) === id);
    return {
      screen: "atlas",
      id: "JPN",
      address: region ? { level: "region", region } : { level: "world" },
    };
  }
  return {
    screen: screens.includes(screen as Screen) ? (screen as Screen) : "atlas",
    id: /^[A-Z0-9-]{2,10}$/.test(id || "") ? id : "JPN",
  };
}
export function linkTo(d: Destination) {
  if (d.screen === "atlas" && d.address?.level === "world") return "#world";
  if (d.screen === "atlas" && d.address?.level === "region")
    return "#region/" + regionSlug(d.address.region);
  if (d.screen === "simulations") return "#simulations";
  return "#" + d.screen + "/" + d.id;
}
export function pageLabel(d: Destination, country: string) {
  if (d.screen === "dispatch") return country + " map challenge";
  if (d.screen === "tutor") return country + " local story";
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
    campaigns: "Simulations",
    simulations: "Simulations",
  }[d.screen];
}
