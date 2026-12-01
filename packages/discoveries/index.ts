import cards from "../../content/discoveries.json";

export type Discovery = {
  id: string;
  iso2: string;
  title: string;
  location: string;
  /** Approximate atlas marker in longitude, latitude order. */
  center: [number, number];
  category: string;
  hook: string;
  prompt: string;
  choices: string[];
  /** Zero-based answer index. */
  answer: number;
  source: string;
  publisher: string;
  revision: string;
  status: string;
};

export const discoveries: Discovery[] = cards.map((card) => ({
  ...card,
  center: [card.center[0], card.center[1]],
}));

const byCountry = new Map(discoveries.map((card) => [card.iso2, card]));
export function discoveryFor(iso2: string): Discovery | undefined {
  return byCountry.get(iso2?.toUpperCase());
}
