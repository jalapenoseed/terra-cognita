import type { MultiPolygon, Polygon } from "geojson";
export type Pair = [number, number];
export type Country = {
  id: string;
  iso2: string;
  name: string;
  officialName: string;
  nativeNames?: Record<string,string>;
  region: string;
  subregion: string;
  center: Pair;
  capital: string[];
  cities: { name: string; center: Pair }[];
  languages: string[];
  languageNames: string[];
  currencies: string[];
  neighbors: string[];
  areaKm2: number | null;
  population: { value: number; year: number } | null;
  flag: string;
  kind: string;
  note: string;
  sources: string[];
  geometry: MultiPolygon | Polygon | null;
  quizCapital: boolean;
};
export type HistoryEvent = {
  id: string;
  country: string;
  year: number;
  date: string;
  title: string;
  summary: string;
  source: string;
  attribution: string;
  lat: number;
  lon: number;
  place: string;
};
export type Concept = { id: string; category: string; english: string };
export type Pack = {
  code: string;
  name: string;
  locale: string;
  variety: string;
  phrases: Record<string, string>;
  romanization?: Record<string, string>;
  sharedForms?: string[][];
  review: string;
  notes: Record<string, string>;
  variants: Record<string, string[]>;
  dialogues: {
    situation?: string;
    title: string;
    lines: { role: string; text: string; english: string; romanization?: string }[];
  }[];
};
export const languageNames: Record<string, string> = {
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ja: "Japanese",
  sw: "Swahili",
  ko: "Korean",
};
export const flag = (iso: string) =>
  /^[A-Z]{2}$/.test(iso)
    ? Array.from(iso, (c) =>
        String.fromCodePoint(c.charCodeAt(0) + 127397),
      ).join("")
    : "";
