import concepts from "../../content/lingua/concepts.json";
import situations from "../../content/lingua/situations.json";
import { chooseForStudy, type Journal } from "../progression";
import { shuffled } from "../quiz-engine";
import type { Pack } from "../../apps/web/types";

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
const codes = ["es", "fr", "de", "it", "pt"];

export function createLesson(
  code: string,
  scene: Scene,
  mode: Mode,
  journal: Journal,
  reviewIds?: string[],
): Lesson {
  const ordered = Object.keys(scene.prompts);
  const chosen =
    reviewIds ??
    chooseForStudy(ordered, journal, "lang:" + code + ":").slice(0, 5);
  const cards = ordered
    .filter((id) => chosen.includes(id))
    .map((id) => {
      const others = shuffled(ordered.filter((other) => other !== id)).slice(
        0,
        3,
      );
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
  return [pack.phrases[id], ...(pack.variants[id] ?? [])].some(
    (item) => normalize(item) === normalize(value),
  );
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
