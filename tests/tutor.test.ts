import { describe, expect, it } from "vitest";
import spanish from "../content/lingua/es.json";
import japanese from "../content/lingua/ja.json";
import korean from "../content/lingua/ko.json";
import french from "../content/lingua/fr.json";
import german from "../content/lingua/de.json";
import italian from "../content/lingua/it.json";
import portuguese from "../content/lingua/pt.json";
import swahili from "../content/lingua/sw.json";
import { advanceTutor, answerTutor, buildJourney, createTutorSession, gradeAnswer, hintTutor, readTutorSession, tutorSummary } from "../packages/expedition-tutor/model";
import type { Pack } from "../apps/web/types";

describe("world tutor learning route", () => {
  const pack: Pack = spanish;
  it("links six usable phrases to three places and lets experienced players attempt recall directly", () => {
    const guided = buildJourney(pack, "guided");
    expect(guided).toHaveLength(12);
    expect(new Set(guided.map((s) => s.conceptId)).size).toBe(6);
    expect(guided.filter((s) => s.kind === "recall").map((s) => s.scene)).toEqual(["station", "station", "cafe", "cafe", "evening", "evening"]);
    expect(buildJourney(pack, "recall").every((s) => s.kind === "recall")).toBe(true);
  });
  it.each([spanish, french, german, italian, portuguese, japanese, korean, swahili])("runs every supported language pack ($code) with valid answer forms", (language) => {
    const steps = buildJourney(language as Pack, "recall");
    expect(steps).toHaveLength(6);
    for (const step of steps) {
      expect(step.native).toBeTruthy();
      expect(step.prompt).toBeTruthy();
      expect(gradeAnswer(step.native, step)).toBe(true);
    }
  });
  it("brings back overdue phrases before new ones and moves to fresh content next route", () => {
    const baseline = buildJourney(pack, "recall");
    const progress = Object.fromEntries(baseline.map((s) => [s.conceptId, 2]));
    const next = buildJourney(pack, "recall", progress);
    expect(next.every((s) => !(s.conceptId in progress))).toBe(true);
    const due = buildJourney(pack, "recall", { ...progress, "one-ticket": { right: 5, due: 100 }, "train-station": { right: 2, due: 3000 } }, 2000);
    expect(due[0].conceptId).toBe("one-ticket");
  });
  it("uses approved variants and keyboard romanization without accepting partial or unrelated replies", () => {
    const step = buildJourney(pack, "recall")[0];
    expect(gradeAnswer(`  ${step.native.toUpperCase()}! `, step)).toBe(true);
    expect(gradeAnswer(step.native.slice(0, 5), step)).toBe(false);
    expect(gradeAnswer("London", step)).toBe(false);
    for (const target of [japanese, korean]) {
      const card = buildJourney(target as Pack, "recall")[0];
      expect(gradeAnswer(card.romanization!, card)).toBe(true);
      expect(gradeAnswer("", card)).toBe(false);
    }
  });
  it("records assistance honestly, delays retry, and prevents duplicate answer credit", () => {
    let state = createTutorSession(pack, "recall");
    const first = state.steps[0];
    state = answerTutor(hintTutor(state), first.native);
    expect(state.feedback).toMatchObject({ correct: true, unaided: false });
    expect(tutorSummary(state).unaided).toBe(0);
    expect(answerTutor(state, first.native)).toBe(state);
    const retryIndex = state.steps.findIndex((s) => s.conceptId === first.conceptId && s.retry);
    expect(state.steps.slice(1, retryIndex).filter((s) => s.kind === "recall")).toHaveLength(2);
    state = advanceTutor(state);
    expect(state.hinted).toBe(false);
  });
  it("teaches after a miss, never traps a player in endless retries, and permits learning by retry", () => {
    let state = answerTutor(createTutorSession(pack, "recall"), "incorrect");
    expect(state.steps[1]).toMatchObject({ kind: "teach", retry: true });
    expect(tutorSummary(state).unaided).toBe(0);
    state = advanceTutor(state);
    expect(state.feedback).toBeNull();
    let iterations = 0;
    while (!state.complete && iterations++ < 100) {
      if (state.steps[state.index].kind === "recall") state = answerTutor(state, "incorrect");
      state = advanceTutor(state);
    }
    expect(state.complete).toBe(true);
    expect(state.steps.length).toBeLessThanOrEqual(24);
    expect(tutorSummary(state).unaided).toBe(0);
    let learned = createTutorSession(pack, "recall");
    learned = answerTutor(hintTutor(learned), learned.steps[0].native);
    learned = advanceTutor(learned);
    while (!learned.complete) {
      learned = answerTutor(learned, learned.steps[learned.index].native);
      learned = advanceTutor(learned);
    }
    expect(tutorSummary(learned).unaided).toBe(6);
  });
  it("restores active hints and feedback, rederives answers, and rejects impossible progression", () => {
    const session = createTutorSession(pack, "recall");
    const hinted = hintTutor(session);
    expect(readTutorSession(JSON.stringify(hinted), pack)).toEqual(hinted);
    const graded = answerTutor(hinted, hinted.steps[0].native);
    expect(readTutorSession(JSON.stringify(graded), pack)).toEqual(graded);
    expect(readTutorSession(JSON.stringify({ ...session, index: 3 }), pack)).toBeNull();
    expect(readTutorSession(JSON.stringify({ ...session, complete: true }), pack)).toBeNull();
    const corrupt = JSON.parse(JSON.stringify(session));
    corrupt.steps[0].native = "fake answer";
    corrupt.steps[0].accepted = ["fake answer"];
    expect(readTutorSession(JSON.stringify(corrupt), pack)?.steps[0].native).toBe(session.steps[0].native);
    expect(readTutorSession(JSON.stringify({ ...graded, feedback: { ...graded.feedback, unaided: true } }), pack)).toBeNull();
    expect(readTutorSession("broken", pack)).toBeNull();
    expect(readTutorSession(JSON.stringify(session), japanese as Pack)).toBeNull();
  });
  it("restores a fully completed route with finite mistakes", () => {
    let state = createTutorSession(pack, "guided");
    while (!state.complete) {
      if (state.steps[state.index].kind === "recall") state = answerTutor(state, state.steps[state.index].native);
      state = advanceTutor(state);
    }
    expect(tutorSummary(state)).toMatchObject({ total: 6, answered: 6, unaided: 6, complete: true });
    expect(readTutorSession(JSON.stringify(state), pack)).toEqual(state);
  });
});
