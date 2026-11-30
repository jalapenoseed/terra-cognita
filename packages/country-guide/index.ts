import regionByCountry from "../../content/country-guides/index.json";

export type GuideSectionId = "geography" | "history" | "society" | "economy" | "government";

export type CountryGuide = {
  id: string;
  coverage: "direct" | "multi-entry" | "named-territory-excerpt" | "editorial";
  source: {
    title: string;
    url: string;
    edition: string;
    revision: string;
    references?: { title: string; url: string }[];
  };
  sections: {
    id: GuideSectionId;
    title: string;
    entries: { label: string; text: string; sourceUrl?: string }[];
  }[];
};

const regions: Record<string, string> = regionByCountry;
const loaders = import.meta.glob<Record<string, CountryGuide>>(
  ["../../content/country-guides/*.json", "!../../content/country-guides/index.json"],
  { import: "default" },
);

export async function loadCountryGuide(countryId: string): Promise<CountryGuide | null> {
  const region = Object.hasOwn(regions, countryId) ? regions[countryId] : null;
  if (!region) return null;
  const pack = await loaders[`../../content/country-guides/${region}.json`]();
  return pack[countryId] ?? null;
}
