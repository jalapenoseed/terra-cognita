import { describe, expect, it } from "vitest";
import {
  accepts,
  conceptMap,
  createLesson,
  readSessions,
  scenes,
} from "../packages/lingua";
import { fresh, record } from "../packages/progression";
import french from "../content/lingua/fr.json";
import portuguese from "../content/lingua/pt.json";
import type { Pack } from "../apps/web/types";

describe("Lingua situational lessons", () => {
  it("uses all 50 curriculum concepts across eight real-life situations", () => {
    expect(scenes).toHaveLength(8);
    expect(new Set(scenes.flatMap((s) => Object.keys(s.prompts)))).toEqual(
      new Set(conceptMap.keys()),
    );
  });
  it("builds five unique prompts in scene order with four unambiguous choices", () => {
    for (const scene of scenes)
      for (let i = 0; i < 10; i++) {
        const lesson = createLesson("fr", scene, "Recognition", fresh());
        expect(lesson.cards).toHaveLength(5);
        const order = Object.keys(scene.prompts);
        const actual = lesson.cards.map((c) => order.indexOf(c.id));
        expect(actual).toEqual([...new Set(actual)].sort((a, b) => a - b));
        for (const c of lesson.cards) {
          expect(new Set(c.choices).size).toBe(4);
          expect(c.choices).toContain(c.id);
          expect(c.choices.every((id) => id in scene.prompts)).toBe(true);
        }
      }
  });
  it("prioritizes due cards within the chosen scene and isolates language progress", () => {
    const scene = scenes[0],
      key = Object.keys(scene.prompts)[4];
    const progress = record(fresh(), "lang:fr:" + key, false, 1);
    expect(
      createLesson("fr", scene, "Recognition", progress).cards.map((c) => c.id),
    ).toContain(key);
    expect(progress.recall["lang:es:" + key]).toBeUndefined();
  });
  it("accepts legitimate variants and normalizes case, quotes and punctuation", () => {
    expect(accepts(french as Pack, "my-name", " JE M'APPELLE ALEX! ")).toBe(
      true,
    );
    expect(
      accepts(french as Pack, "your-name", "Comment t'appelles-tu ?"),
    ).toBe(true);
    expect(accepts(portuguese as Pack, "thank-you", "Obrigada!")).toBe(true);
    expect(accepts(portuguese as Pack, "thank-you", "Obrig")).toBe(false);
  });
  it("restores recall, drafts and already-graded feedback independently across languages", () => {
    const es = {
      ...createLesson("es", scenes[2], "Written answer", fresh()),
      stage: "recall",
      typed: "La cu",
    };
    const fr = {
      ...createLesson("fr", scenes[1], "Recognition", fresh()),
      stage: "feedback",
      answers: [{ value: "Bonjour.", correct: false }],
    };
    expect(readSessions(JSON.stringify({ es, fr }))).toEqual({ es, fr });
    expect(
      readSessions(JSON.stringify({ es, fr: { ...fr, answers: [] } })),
    ).toEqual({ es });
    expect(readSessions("bad")).toEqual({});
  });
  it("reviews only missed cards and rejects a corrupted scene or option", () => {
    const s = scenes[3],
      missed = Object.keys(s.prompts).slice(1, 3);
    const lesson = createLesson("fr", s, "Written answer", fresh(), missed);
    expect(lesson.cards.map((c) => c.id)).toEqual(missed);
    lesson.cards[0].choices[0] = "unknown-id";
    expect(readSessions(JSON.stringify({ fr: lesson }))).toEqual({});
  });
});

import japanese from "../content/lingua/ja.json";
describe("Japanese course", () => {
  const pack: Pack = japanese;
  it("covers every existing situation and provides a reading for each native phrase", () => {
    expect(new Set(Object.keys(pack.romanization!))).toEqual(
      new Set(conceptMap.keys()),
    );
    for (const id of conceptMap.keys()) {
      expect(pack.phrases[id]).toMatch(/[ぁ-んァ-ン]/u);
      expect(accepts(pack, id, pack.phrases[id])).toBe(true);
      expect(accepts(pack, id, pack.romanization![id])).toBe(true);
    }
    expect(
      readSessions(
        JSON.stringify({
          ja: createLesson("ja", scenes[0], "Written answer", fresh()),
        }),
      ).ja.code,
    ).toBe("ja");
  });
  it("recognizes common long-vowel input without matching unrelated words", () => {
    for (const reply of [
      "Arigatō gozaimasu.",
      "arigatou gozaimasu",
      "ARIGATO GOZAIMASU",
      "arigatoogozaimasu",
    ])
      expect(accepts(pack, "thank-you", reply)).toBe(true);
    expect(accepts(pack, "ambulance", "Kyuukyuusha o yonde kudasai")).toBe(
      true,
    );
    expect(accepts(pack, "thank-you", "Arigat")).toBe(false);
    expect(accepts(pack, "right", pack.romanization!.left)).toBe(false);
  });
});
