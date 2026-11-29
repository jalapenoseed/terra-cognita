import React, { useEffect, useState } from "react";
import { BookOpen, Check, Headphones, Languages, Volume2 } from "lucide-react";
import concepts from "../../content/lingua/concepts.json";
import { languageNames, type Pack } from "./types";
import { chooseForStudy, type Journal } from "../../packages/progression";
import { shuffled } from "../../packages/quiz-engine";
const loaders = import.meta.glob("../../content/lingua/{es,fr,de,it,pt}.json", {
  import: "default",
});
export type Round = { id: string; choices: string[] };
export default function Lingua({
  initial,
  profile,
  grade,
  finish,
}: {
  initial: string;
  profile: Journal;
  grade: (k: string, b: boolean) => void;
  finish: (s: number) => void;
}) {
  const [code, setCode] = useState(initial),
    [pack, setPack] = useState<Pack | null>(null),
    [cat, category] = useState("All situations"),
    [mode, format] = useState("Recognition"),
    [round, setRound] = useState<Round[]>([]),
    [step, next] = useState(0),
    [answer, setAnswer] = useState<string | null>(null),
    [score, points] = useState(0),
    [typed, type] = useState(""),
    [failure, notice] = useState(""),
    [showBook, book] = useState(false);
  useEffect(() => {
    let active = true;
    setPack(null);
    setRound([]);
    notice("");
    loaders["../../content/lingua/" + code + ".json"]()
      .then((p) => {
        if (active) setPack(p as Pack);
      })
      .catch(() => {
        if (active)
          notice(
            "The phrasebook could not be loaded. Reopen it after reconnecting.",
          );
      });
    return () => {
      active = false;
      window.speechSynthesis?.cancel();
    };
  }, [code]);
  const categories = [...new Set(concepts.map((c) => c.category))],
    subset = concepts.filter(
      (c) => cat === "All situations" || c.category === cat,
    );
  function start() {
    if (!pack) return;
    setRound(
      chooseForStudy(
        subset.map((c) => c.id),
        profile,
        "lang:" + code + ":",
      )
        .slice(0, 5)
        .map((id) => ({
          id,
          choices: shuffled([
            pack.phrases[id],
            ...shuffled(
              [...new Set(Object.values(pack.phrases))].filter(
                (x) => x !== pack.phrases[id],
              ),
            ).slice(0, 3),
          ]),
        })),
    );
    next(0);
    points(0);
    setAnswer(null);
    type("");
    book(false);
  }
  function speak(text: string, slow = false) {
    const synth = window.speechSynthesis;
    if (!synth || !pack) {
      notice("Speech playback is unavailable in this browser.");
      return;
    }
    const voice =
      synth.getVoices().find((v) => v.lang === pack.locale) ||
      synth.getVoices().find((v) => v.lang.startsWith(code));
    if (!voice) {
      notice(
        "No " +
          pack.name +
          " voice is installed on this device. Written practice is available.",
      );
      return;
    }
    notice("");
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = pack.locale;
    u.rate = slow ? 0.65 : 0.9;
    u.onerror = () => notice("Voice playback was interrupted.");
    synth.speak(u);
  }
  function submit(text: string) {
    if (answer !== null || !pack) return;
    const id = round[step].id;
    const norm = (s: string) =>
      s
        .toLocaleLowerCase(pack.locale)
        .normalize("NFC")
        .replace(/[¿¡.!?,;:’'\-]/g, "")
        .replace(/\s+/g, " ")
        .trim();
    const ok = [pack.phrases[id], ...(pack.variants[id] || [])].some(
      (x) => norm(x) === norm(text),
    );
    setAnswer(ok ? "correct" : "incorrect");
    points(score + Number(ok));
    grade("lang:" + code + ":" + id, ok);
  }
  function advance() {
    if (step + 1 === round.length) finish(score);
    next(step + 1);
    setAnswer(null);
    type("");
  }
  const current = round[step],
    concept = concepts.find((c) => c.id === current?.id);
  return (
    <>
      <div className="eyebrow">
        <Languages size={14} /> Lingua · Travel phrasebooks
      </div>
      <h2>Language studio</h2>
      <div className="selectrow">
        <label>
          Phrasebook
          <select value={code} onChange={(e) => setCode(e.target.value)}>
            {Object.entries(languageNames).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {failure && <p role="status">{failure}</p>}
      {pack &&
        (!round.length ? (
          <>
            <p className="lede">
              Fifty things to say in {pack.name}. Practice a situation, then
              revisit it when your journal marks it due.
            </p>
            <div className="selectrow">
              <label>
                Situation
                <select value={cat} onChange={(e) => category(e.target.value)}>
                  {["All situations", ...categories].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
              <label>
                Exercise
                <select value={mode} onChange={(e) => format(e.target.value)}>
                  <option>Recognition</option>
                  <option>Written answer</option>
                </select>
              </label>
            </div>
            <button className="primary" onClick={start}>
              Start five phrases
            </button>{" "}
            <button className="secondary" onClick={() => book(!showBook)}>
              <BookOpen size={15} />
              {showBook ? "Close phrasebook" : "Read phrasebook"}
            </button>
            <p className="muted">
              {pack.variety} · {pack.review}
            </p>
            {showBook && (
              <div className="booklist">
                {subset.map((c) => (
                  <article key={c.id}>
                    <small>{c.english}</small>
                    <div>
                      <strong>{pack.phrases[c.id]}</strong>
                      <button
                        aria-label={"Hear " + c.english}
                        onClick={() => speak(pack.phrases[c.id])}
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                    {pack.notes[c.id] && <p>{pack.notes[c.id]}</p>}
                  </article>
                ))}
                <h3>{pack.dialogues[0].title}</h3>
                {pack.dialogues[0].lines.map((l, i) => (
                  <p key={i}>
                    <b>{l.role}</b> · {l.text}
                    <br />
                    <small>{l.english}</small>
                  </p>
                ))}
              </div>
            )}
          </>
        ) : current && concept ? (
          <>
            <div className="meter">
              <i style={{ width: (step + 1) * 20 + "%" }} />
            </div>
            <div className="eyebrow">
              Phrase {step + 1} of {round.length} · {concept.category}
            </div>
            <h3 className="prompt">{concept.english}</h3>
            {mode === "Recognition" ? (
              <div className="options">
                {current.choices.map((t) => (
                  <button
                    key={t}
                    disabled={answer !== null}
                    className={
                      answer && t === pack.phrases[current.id] ? "correct" : ""
                    }
                    onClick={() => submit(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(typed);
                }}
              >
                <label>
                  Answer in {pack.name}
                  <input
                    autoFocus
                    value={typed}
                    onChange={(e) => type(e.target.value)}
                  />
                </label>
                <button
                  disabled={!typed.trim() || answer !== null}
                  className="primary"
                >
                  Check answer
                </button>
              </form>
            )}
            {answer && (
              <div className="feedback" role="status">
                <b>
                  {answer === "correct" ? "Correct." : "The phrase is"}{" "}
                  {pack.phrases[current.id]}
                </b>
                <p>{pack.notes[current.id]}</p>
                <div className="actionrow">
                  <button
                    className="secondary"
                    onClick={() => speak(pack.phrases[current.id])}
                  >
                    <Headphones size={15} /> Hear it
                  </button>
                  <button
                    className="secondary"
                    onClick={() => speak(pack.phrases[current.id], true)}
                  >
                    Slow
                  </button>
                  <button className="primary" onClick={advance}>
                    {step === 4 ? "See result" : "Continue"}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="result">
            <Check />
            <h3>Phrase practice complete</h3>
            <p>
              {score} of {round.length} recalled. Your next review dates are in
              the journal.
            </p>
            <button className="primary" onClick={() => setRound([])}>
              Choose another lesson
            </button>
          </div>
        ))}
    </>
  );
}
