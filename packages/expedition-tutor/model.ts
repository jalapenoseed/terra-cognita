import { seeded, shuffled } from "../quiz-engine";
import { accepts, conceptMap, scenes } from "../lingua";
import type { Pack } from "../../apps/web/types";
import supplementalTravel from "../../content/lingua/tutor-travel.json";

export type Difficulty = "guided" | "recall";
export type TutorScene = "station" | "cafe" | "evening";
export type TutorStep = {
  id: string;
  conceptId: string;
  scene: TutorScene;
  kind: "teach" | "recall";
  prompt: string;
  context: string;
  npc: string;
  english: string;
  native: string;
  romanization?: string;
  accepted: string[];
  note?: string;
  code: string;
  locale: string;
  retry?: boolean;
};
export type TutorAnswer = {
  stepId: string;
  conceptId: string;
  correct: boolean;
  unaided: boolean;
  answer: string;
};
export type TutorSession = {
  version: 1;
  code: string;
  difficulty: Difficulty;
  steps: TutorStep[];
  index: number;
  hinted: boolean;
  feedback: { correct: boolean; unaided: boolean; answer: string } | null;
  answers: TutorAnswer[];
  complete: boolean;
};
export type TutorMastery = Record<string, number | { right: number; due?: number }>;

type SupplementalForm = { native: string; variants: string[]; note: string; romanization?: string; english?: string; prompt?: string };
type SupplementalConcept = { id: string; scene: TutorScene; english: string; prompt: string; forms: Record<string, SupplementalForm> };
const supplement = new Map((supplementalTravel.concepts as SupplementalConcept[]).map((concept) => [concept.id, concept]));

const route: {
  scene: TutorScene;
  curriculum: string;
  context: string;
  npc: string;
  preferred: string[];
}[] = [
  { scene: "station", curriculum: "station", context: "Your train is leaving soon. Find the station and speak to the ticket clerk.", npc: "Station guide", preferred: ["train-station", "one-ticket", "next-train", "platform", "return-ticket", "what-time", "left", "right", "bus-airport", "bathroom"] },
  { scene: "cafe", curriculum: "cafe", context: "You have time for a meal before continuing. Make yourself understood at a small café.", npc: "Café host", preferred: ["water", "bill", "coffee", "takeaway", "delicious", "table-two", "menu", "no-meat", "contains-milk"] },
  { scene: "evening", curriculum: "arrival", context: "Your host meets you as evening falls. Get acquainted before tomorrow's journey.", npc: "Evening host", preferred: ["good-evening", "see-you-tomorrow", "little-language", "not-understand", "meet-tomorrow", "my-name", "your-name", "nice-to-meet", "where-from", "hello", "goodbye"] },
];

function hasPhrase(pack: Pack, conceptId: string) {
  return !!(pack.phrases[conceptId] || supplement.get(conceptId)?.forms[pack.code]?.native);
}

function makeStep(pack: Pack, scene: TutorScene, conceptId: string, kind: TutorStep["kind"], retry = false): TutorStep {
  const place = route.find((r) => r.scene === scene)!;
  const curriculum = scenes.find((s) => s.id === place.curriculum)!;
  const extra = supplement.get(conceptId);
  const form = extra?.forms[pack.code];
  const native = form?.native ?? pack.phrases[conceptId];
  return {
    id: `${scene}:${conceptId}:${kind}${retry ? ":retry" : ""}`,
    conceptId, scene, kind, retry,
    prompt: form?.prompt ?? extra?.prompt ?? curriculum.prompts[conceptId],
    context: place.context, npc: place.npc,
    english: form?.english ?? extra?.english ?? conceptMap.get(conceptId)!.english,
    native,
    romanization: form?.romanization ?? pack.romanization?.[conceptId],
    accepted: [native, ...(form?.variants ?? pack.variants[conceptId] ?? [])],
    note: form?.note ?? pack.notes[conceptId], code: pack.code, locale: pack.locale,
  };
}

/** Mix one overdue review with new material; a review backlog cannot hide unseen phrases forever. */
export function buildJourney(pack: Pack, difficulty: Difficulty, mastery: TutorMastery = {}, now = Date.now()): TutorStep[] {
  return route.flatMap((place) => {
    const ranked = place.preferred.filter((id) => hasPhrase(pack, id)).map((id, order) => {
      const entry = mastery[id] ?? mastery[`lang:${pack.code}:${id}`];
      const right = typeof entry === "number" ? entry : entry?.right ?? 0;
      const due = typeof entry === "object" ? entry.due : undefined;
      return { id, order, right, priority: due !== undefined && due <= now ? 0 : entry === undefined ? 1 : 2, due: due ?? Infinity };
    }).sort((a, b) => a.priority - b.priority || (a.priority === 0 ? a.due - b.due : 0) || a.right - b.right || a.order - b.order);
    const due = ranked.filter((item) => item.priority === 0);
    const unseen = ranked.filter((item) => item.priority === 1);
    const selected = due.length && unseen.length
      ? [due[0], unseen[0]]
      : ranked.slice(0, 2);
    const teaching = difficulty === "guided" ? selected.map(({ id }) => makeStep(pack, place.scene, id, "teach")) : [];
    return [...teaching, ...selected.map(({ id }) => makeStep(pack, place.scene, id, "recall"))];
  });
}

export function gradeAnswer(input: string, step: TutorStep): boolean {
  if (!input.trim()) return false;
  return accepts({
    code: step.code, locale: step.locale,
    phrases: { [step.conceptId]: step.native },
    variants: { [step.conceptId]: step.accepted },
    romanization: step.romanization ? { [step.conceptId]: step.romanization } : undefined,
  } as Pack, step.conceptId, input);
}

export function replyChoices(pack: Pack, step: TutorStep, countryId: string) {
  const seed = Array.from(countryId + step.code + step.id).reduce((hash, char) => Math.imul(hash, 31) + char.charCodeAt(0), 7);
  const rng = seeded(seed);
  const place = route.find(item => item.scene === step.scene)!;
  const nearby = place.preferred.filter(id => id !== step.conceptId && hasPhrase(pack, id))
    .map(id => makeStep(pack, step.scene, id, "recall").native);
  const distractors = [...new Set(shuffled(nearby, rng))].filter(phrase => !gradeAnswer(phrase, step)).slice(0, 3);
  return shuffled([step.native, ...distractors], rng);
}

export function createTutorSession(pack: Pack, difficulty: Difficulty, mastery: TutorMastery = {}, now = Date.now()): TutorSession {
  return { version: 1, code: pack.code, difficulty, steps: buildJourney(pack, difficulty, mastery, now), index: 0, hinted: false, feedback: null, answers: [], complete: false };
}

export function hintTutor(state: TutorSession): TutorSession {
  if (state.complete || state.feedback || state.steps[state.index]?.kind !== "recall") return state;
  return { ...state, hinted: true };
}

/** A hint/recognition never proves recall. A failure gets teaching and one delayed retry. */
export function answerTutor(state: TutorSession, value: string): TutorSession {
  const step = state.steps[state.index];
  if (state.complete || state.feedback || step?.kind !== "recall" || !value.trim()) return state;
  const correct = gradeAnswer(value, step);
  const unaided = correct && !state.hinted;
  const feedback = { correct, unaided, answer: value.slice(0, 500) };
  const steps = [...state.steps];
  if (!unaided && !step.retry) {
    // Revisit after two other recall encounters where the route has room.
    let insertAt = state.index + 1;
    let intervening = 0;
    while (insertAt < steps.length && intervening < 2) {
      if (steps[insertAt].kind === "recall") intervening++;
      insertAt++;
    }
    steps.splice(insertAt, 0, { ...step, id: `${step.scene}:${step.conceptId}:recall:retry`, retry: true });
    if (!correct) steps.splice(state.index + 1, 0, { ...step, id: `${step.scene}:${step.conceptId}:teach:retry`, kind: "teach", retry: true });
  }
  return { ...state, steps, feedback, answers: [...state.answers, { ...feedback, stepId: step.id, conceptId: step.conceptId }] };
}

export function advanceTutor(state: TutorSession): TutorSession {
  if (state.complete || (state.steps[state.index]?.kind === "recall" && !state.feedback)) return state;
  if (state.index === state.steps.length - 1) return { ...state, complete: true, hinted: false };
  return { ...state, index: state.index + 1, hinted: false, feedback: null };
}

export function tutorSummary(state: TutorSession) {
  const ids = [...new Set(state.steps.filter((s) => s.kind === "recall").map((s) => s.conceptId))];
  const unaidedConceptIds = [...new Set(state.answers.filter((a) => a.unaided).map((a) => a.conceptId))];
  return { total: ids.length, answered: new Set(state.answers.map((a) => a.conceptId)).size, unaided: unaidedConceptIds.length, practiced: new Set(state.answers.filter((a) => a.correct).map((a) => a.conceptId)).size, missed: state.answers.filter((a) => !a.correct).length, unaidedConceptIds, complete: state.complete };
}

/** Restore only known curriculum steps; saved content can never rewrite the answer key. */
export function readTutorSession(raw: string | null, pack: Pack): TutorSession | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || data.version !== 1 || data.code !== pack.code || !["guided", "recall"].includes(data.difficulty) || !Array.isArray(data.steps) || data.steps.length < 6 || data.steps.length > 24 || !Number.isInteger(data.index) || data.index < 0 || data.index >= data.steps.length || typeof data.hinted !== "boolean" || typeof data.complete !== "boolean" || !Array.isArray(data.answers)) return null;
    const steps: TutorStep[] = [];
    for (const saved of data.steps) {
      const place = route.find((r) => r.scene === saved?.scene);
      if (!place || !place.preferred.includes(saved.conceptId) || !["teach", "recall"].includes(saved.kind) || !hasPhrase(pack, saved.conceptId) || (saved.retry !== undefined && typeof saved.retry !== "boolean")) return null;
      const step = makeStep(pack, place.scene, saved.conceptId, saved.kind, !!saved.retry);
      if (saved.id !== step.id || steps.some((s) => s.id === step.id)) return null;
      steps.push(step);
    }
    const initialRecalls = steps.filter((s) => s.kind === "recall" && !s.retry);
    if (initialRecalls.length !== 6 || route.some((r) => initialRecalls.filter((s) => s.scene === r.scene).length !== 2)) return null;
    const expectedBase = route.flatMap((r) => {
      const recalls = initialRecalls.filter((s) => s.scene === r.scene);
      return [
        ...(data.difficulty === "guided" ? recalls.map((s) => makeStep(pack, s.scene, s.conceptId, "teach").id) : []),
        ...recalls.map((s) => s.id),
      ];
    });
    if (steps.filter((s) => !s.retry).map((s) => s.id).join("|") !== expectedBase.join("|")) return null;
    if (steps.some((s, i) => s.retry && !steps.slice(0, i).some((prior) => !prior.retry && prior.kind === "recall" && prior.conceptId === s.conceptId && prior.scene === s.scene))) return null;
    if (data.complete && data.index !== steps.length - 1) return null;
    const feedback = data.feedback;
    if (feedback !== null && (!feedback || typeof feedback.correct !== "boolean" || typeof feedback.unaided !== "boolean" || typeof feedback.answer !== "string")) return null;
    const expected = steps.slice(0, data.index + Number(!!feedback)).filter((s) => s.kind === "recall");
    if (data.answers.length !== expected.length) return null;
    for (let i = 0; i < expected.length; i++) {
      const answer = data.answers[i];
      const step = expected[i];
      if (!answer || answer.stepId !== step.id || answer.conceptId !== step.conceptId || typeof answer.answer !== "string" || answer.answer.length > 500 || typeof answer.correct !== "boolean" || typeof answer.unaided !== "boolean" || answer.correct !== gradeAnswer(answer.answer, step) || (answer.unaided && !answer.correct)) return null;
    }
    if (feedback) {
      const latest = data.answers[data.answers.length - 1];
      if (steps[data.index].kind !== "recall" || !latest || latest.correct !== feedback.correct || latest.unaided !== feedback.unaided || latest.answer !== feedback.answer || (data.hinted && feedback.unaided)) return null;
    }
    if (data.complete && steps[data.index].kind === "recall" && !feedback) return null;
    return { version: 1, code: pack.code, difficulty: data.difficulty, steps, index: data.index, hinted: data.hinted, feedback, answers: data.answers, complete: data.complete };
  } catch { return null; }
}
