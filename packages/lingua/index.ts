import concepts from "../../content/lingua/concepts.json";
import situations from "../../content/lingua/situations.json";
import { chooseForStudy, type Journal } from "../progression";
import { shuffled } from "../quiz-engine";
import { languageNames, type Pack } from "../../apps/web/types";

export type Scene = {
  id: string;
  name: string;
  setting: string;
  brief: string;
  prompts: Record<string, string>;
};
export const scenes: Scene[] = situations.map((scene) => ({
  ...scene,
  prompts: Object.fromEntries(
    Object.entries(scene.prompts).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  ),
}));
export const conceptMap = new Map(concepts.map((c) => [c.id, c]));
export const storageKey = "terra-cognita.lingua.sessions.v1";
export type Mode = "Recognition" | "Written answer" | "Listening";
export type Stage = "study" | "recall" | "feedback" | "complete";
export type Lesson = {
  scene: string;
  code: string;
  mode: Mode;
  stage: Stage;
  index: number;
  cards: { id: string; choices: string[] }[];
  answers: { value: string; correct: boolean }[];
  typed: string;
  touched: number;
};
export type Saved = Record<string, Lesson>;
const codes = Object.keys(languageNames);

export function createLesson(
  code: string,
  scene: Scene,
  mode: Mode,
  journal: Journal,
  reviewIds?: string[],
  translations?: Record<string, string>,
): Lesson {
  const ordered = Object.keys(scene.prompts);
  const chosen =
    reviewIds ??
    chooseForStudy(ordered, journal, "lang:" + code + ":").slice(0, 5);
  const cards = ordered
    .filter((id) => chosen.includes(id))
    .map((id) => {
      const forms = new Set([translations?.[id] ?? id]);
      const others = shuffled(ordered.filter((other) => other !== id))
        .filter((other) => {
          const form = translations?.[other] ?? other;
          if (forms.has(form)) return false;
          forms.add(form);
          return true;
        })
        .slice(0, 3);
      return { id, choices: shuffled([id, ...others]) };
    });
  return {
    code,
    scene: scene.id,
    mode,
    stage: "study",
    index: 0,
    cards,
    answers: [],
    typed: "",
    touched: Date.now(),
  };
}

export function accepts(pack: Pack, id: string, value: string) {
  const normalize = (text: string) =>
    text
      .normalize("NFC")
      .toLocaleLowerCase(pack.locale)
      .replace(/[’‘ʼ']/g, "")
      .replace(/\p{P}/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  const input = normalize(value);
  if (
    [pack.phrases[id], ...(pack.variants[id] ?? [])].some(
      (item) => normalize(item) === input,
    )
  )
    return true;
  const romanization = pack.romanization?.[id];
  if (!romanization) return false;
  if (pack.code === "ko")
    return (
      normalize(romanization).replace(/\s/g, "") === input.replace(/\s/g, "")
    );
  if (pack.code !== "ja") return false;
  // Accept common keyboard spellings of the taught long vowels, including
  // an unmarked vowel, without discarding unrelated letters in the answer.
  const latin = (text: string) =>
    normalize(text.normalize("NFKC")).replace(/\s/g, "");
  const vowels: Record<string, string> = {
    ā: "(?:ā|aa|a)",
    ī: "(?:ī|ii|i)",
    ū: "(?:ū|uu|u)",
    ē: "(?:ē|ee|ei|e)",
    ō: "(?:ō|oo|ou|o)",
  };
  const model = latin(romanization);
  if (!/^[a-zāīūēō]+$/.test(model)) return false;
  return new RegExp(
    "^" + Array.from(model, (c) => vowels[c] ?? c).join("") + "$",
  ).test(latin(value));
}

export function readSessions(raw: string | null): Saved {
  try {
    const data = JSON.parse(raw ?? "{}");
    const valid: Saved = {};
    for (const code of codes) {
      const s = data?.[code] as Lesson | undefined;
      if (
        !s ||
        s.code !== code ||
        !scenes.some((scene) => scene.id === s.scene) ||
        !["Recognition", "Written answer", "Listening"].includes(s.mode) ||
        !["study", "recall", "feedback", "complete"].includes(s.stage) ||
        !Array.isArray(s.cards) ||
        s.cards.length < 1 ||
        s.cards.length > 5 ||
        !Array.isArray(s.answers) ||
        !s.answers.every(
          (a) => typeof a?.correct === "boolean" && typeof a.value === "string",
        ) ||
        !Number.isInteger(s.index) ||
        s.index < 0 ||
        s.index >= s.cards.length ||
        typeof s.typed !== "string" ||
        !Number.isFinite(s.touched)
      )
        continue;
      const ids = scenes.find((scene) => scene.id === s.scene)!.prompts;
      if (
        new Set(s.cards.map((c) => c?.id)).size !== s.cards.length ||
        !s.cards.every(
          (c) =>
            c &&
            Object.hasOwn(ids, c.id) &&
            Array.isArray(c.choices) &&
            c.choices.length === 4 &&
            new Set(c.choices).size === 4 &&
            c.choices.includes(c.id) &&
            c.choices.every((id) => conceptMap.has(id)),
        )
      )
        continue;
      if (
        s.answers.length !==
          s.index + Number(s.stage === "feedback" || s.stage === "complete") ||
        (s.stage === "complete" && s.index !== s.cards.length - 1)
      )
        continue;
      valid[code] = s;
    }
    return valid;
  } catch {
    return {};
  }
}
