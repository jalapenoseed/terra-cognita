import type { Pack } from "../../apps/web/types";
import type { Journal } from "../progression";
import concepts from "../../content/lingua/concepts.json";
import labels from "../../content/world-languages/interface.json";
import { shuffled } from "../quiz-engine";

export type Labels = typeof labels.en;
export const ui: Record<string, Labels> = labels;
export const codes = Object.keys(ui);
export const ids = concepts.map((c) => c.id);
export const direction = (code: string) =>
  ["he", "ar", "ur", "fa"].includes(code) ? "rtl" : "ltr";
export function detect(locales: readonly string[]) {
  for (const locale of locales) {
    const base = locale.split(/[-_]/)[0].toLowerCase();
    if (codes.includes(base)) return base;
  }
  return "en";
}
const originals = import.meta.glob<Pack>("../../content/lingua/??.json", {
  eager: true,
  import: "default",
});
const drafts = import.meta.glob<Pick<Pack, "phrases" | "locale" | "review">>(
  [
    "../../content/world-languages/??.json",
    "../../content/world-languages/???.json",
  ],
  { eager: true, import: "default" },
);
export const packs: Record<string, Pack> = Object.fromEntries(
  codes.map((code) => {
    const original = originals["../../content/lingua/" + code + ".json"];
    const data =
      code === "en"
        ? {
            locale: "en-US",
            review: "Draft",
            phrases: Object.fromEntries(concepts.map((c) => [c.id, c.english])),
          }
        : drafts["../../content/world-languages/" + code + ".json"];
    return [
      code,
      original ?? {
        ...data,
        code,
        name: ui[code].name,
        variety: data.locale,
        notes: {},
        variants: {},
        dialogues: [],
      },
    ];
  }),
);
export const keyFor = (code: string, id: string) => "lang:" + code + ":" + id;
export function selectRound(
  target: string,
  profile: Journal,
  review: boolean,
  now = Date.now(),
) {
  const rank = (id: string) => {
    const r = profile.recall[keyFor(target, id)];
    if (!r) return review ? 3 : 1;
    return r.due <= now ? 0 : 2;
  };
  return shuffled(ids)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 6);
}
// Distinct concept IDs may share an utterance on either side, e.g. Korean greetings.
export function choices(
  from: string,
  to: string,
  id: string,
  rng = Math.random,
) {
  const taken = [new Set<string>(), new Set<string>()],
    result: string[] = [];
  const group = concepts.find((c) => c.id === id)?.category;
  const pool = shuffled(concepts, rng).sort(
    (a, b) => Number(b.category === group) - Number(a.category === group),
  );
  for (const candidate of [id, ...pool.map((c) => c.id)]) {
    const forms = [from, to].map((code) =>
      packs[code].phrases[candidate]
        .normalize("NFC")
        .toLocaleLowerCase(packs[code].locale)
        .replace(/[\p{P}\s]/gu, ""),
    );
    if (forms.some((f, i) => taken[i].has(f))) continue;
    forms.forEach((f, i) => taken[i].add(f));
    result.push(candidate);
    if (result.length === 3) break;
  }
  return shuffled(result, rng);
}

// Regional overrides keep the same recall keys. Both spellings count when typing.
const varieties: Record<string, Record<string, string>> = {
  "es-MX": {
    "one-ticket": "Un boleto, por favor.",
    menu: "¿Podría ver el menú?",
    "bus-airport": "¿Este camión va al aeropuerto?",
    "contains-milk": "¿Esto tiene leche?",
    room: "¿Tiene un cuarto disponible?",
  },
  "pt-PT": {
    "train-station": "Onde fica a estação de comboios?",
    bathroom: "Onde fica a casa de banho?",
    "bus-airport": "Este autocarro vai para o aeroporto?",
    "one-ticket": "Um bilhete, por favor.",
    menu: "Posso ver a ementa?",
    checkout: "A que horas tenho de sair do quarto?",
  },
  "en-GB": {
    bathroom: "Where is the toilet?",
    "train-station": "Where is the railway station?",
    "one-ticket": "One ticket, please.",
  },
};
export function localCourse(code: string, country: string) {
  const p = packs[code],
    locale = code + "-" + country,
    overlay = varieties[locale];
  if (!overlay) return p;
  const variants = { ...p.variants };
  for (const id of Object.keys(overlay))
    variants[id] = [p.phrases[id], ...(variants[id] || [])];
  return { ...p, locale, phrases: { ...p.phrases, ...overlay }, variants };
}
