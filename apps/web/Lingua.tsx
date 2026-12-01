import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CircleHelp,
  Coffee,
  Ear,
  Flag,
  Headphones,
  Hotel,
  MapPin,
  MessageCircle,
  Mic,
  ShoppingBasket,
  Smile,
  TrainFront,
  Volume2,
} from "lucide-react";
import concepts from "../../content/lingua/concepts.json";
import { languageNames, type Pack } from "./types";
import type { Journal } from "../../packages/progression";
import {
  accepts,
  conceptMap,
  createLesson,
  readSessions,
  scenes,
  storageKey,
  type Lesson,
  type Mode,
  type Saved,
} from "../../packages/lingua";
import { EncounterArt } from "./LinguaArt";
import "./lingua.css";

const loaders = import.meta.glob("../../content/lingua/[a-z][a-z].json", {
  import: "default",
});
const badges = {
  arrival: Smile,
  station: TrainFront,
  cafe: Coffee,
  hotel: Hotel,
  market: ShoppingBasket,
  conversation: MessageCircle,
  courtesy: Flag,
  help: CircleHelp,
};
function loadLocal() {
  try {
    return readSessions(localStorage.getItem(storageKey));
  } catch {
    return {};
  }
}
function useVoice(pack: Pack | null) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const refresh = () => setVoices(synth.getVoices());
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => {
      synth.removeEventListener("voiceschanged", refresh);
      synth.cancel();
    };
  }, []);
  useEffect(() => {
    setError("");
    return () => window.speechSynthesis?.cancel();
  }, [pack?.code]);
  const voice =
    pack &&
    (voices.find(
      (v) =>
        v.lang.replace(/_/g, "-").toLowerCase() === pack.locale.toLowerCase(),
    ) ??
      voices.find((v) => v.lang.split(/[-_]/)[0].toLowerCase() === pack.code));
  function speak(text: string, slow = false) {
    if (!voice || !pack) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.rate = slow ? 0.68 : 0.92;
      speech.onerror = (event) => {
        if (event.error !== "canceled" && event.error !== "interrupted")
          setError("Voice playback failed. Read the phrase aloud to continue.");
      };
      setError("");
      synth.speak(speech);
    } catch {
      setError("Voice playback failed. Read the phrase aloud to continue.");
    }
  }
  return { voice, speak, error };
}

export default function Lingua({
  initial,
  contextName,
  profile,
  grade,
  finish,
}: {
  initial: string;
  contextName?: string;
  profile: Journal;
  grade: (key: string, correct: boolean) => void;
  finish: (score: number) => void;
}) {
  const [code, setCode] = useState(languageNames[initial] ? initial : "es");
  const [pack, setPack] = useState<Pack | null>(null);
  const [loadingError, setLoadingError] = useState(false);
  const [saved, setSaved] = useState<Saved>(loadLocal);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [sceneId, setSceneId] = useState(scenes[0].id);
  const [mode, setMode] = useState<Mode>("Recognition");
  const [showBook, setShowBook] = useState(false);
  const [bookCategory, setBookCategory] = useState("All situations");
  const [saveError, setSaveError] = useState(false);
  const active = activeCode === code ? saved[code] : undefined;
  const lesson = pack?.code === code ? active : undefined;
  const scene =
    scenes.find((s) => s.id === (lesson?.scene ?? sceneId)) ?? scenes[0];
  const Badge = badges[scene.id as keyof typeof badges];
  const dialogue = pack?.dialogues.find(
    (item) => (item.situation ?? "hotel") === scene.id,
  );
  const card = lesson?.cards[lesson.index];
  const concept = card && conceptMap.get(card.id);
  const current = card && pack?.phrases[card.id];
  const { voice, speak, error: voiceError } = useVoice(pack);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const pendingLessons = Object.values(saved)
    .filter((s) => s.stage !== "complete")
    .sort((a, b) => b.touched - a.touched);
  const seen = concepts.filter(
    (c) => profile.recall["lang:" + code + ":" + c.id],
  ).length;
  const due = concepts.filter(
    (c) =>
      (profile.recall["lang:" + code + ":" + c.id]?.due ?? Infinity) <=
      Date.now(),
  ).length;
  const result = lesson?.answers[lesson.index];
  const listening = lesson?.mode === "Listening" && !!voice;

  useEffect(() => {
    let current = true;
    setPack(null);
    setLoadingError(false);
    loaders["../../content/lingua/" + code + ".json"]()
      .then((p) => {
        if (current) setPack(p as Pack);
      })
      .catch(() => {
        if (current) setLoadingError(true);
      });
    return () => {
      current = false;
    };
  }, [code]);
  useEffect(() => {
    window.speechSynthesis?.cancel();
    if (lesson) stepHeading.current?.focus({ preventScroll: false });
  }, [activeCode, lesson?.index, lesson?.stage]);
  function store(next: Lesson) {
    const merged = {
      ...saved,
      ...loadLocal(),
      [next.code]: { ...next, touched: Date.now() },
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(merged));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
    setSaved(merged);
  }
  function resume(next: Lesson) {
    setCode(next.code);
    setActiveCode(next.code);
    setShowBook(false);
    setSceneId(next.scene);
    setMode(next.mode);
  }
  function start(reviewIds?: string[]) {
    const next = createLesson(
      code,
      scene,
      mode === "Listening" && !voice ? "Recognition" : mode,
      profile,
      reviewIds,
      pack?.phrases,
    );
    store(next);
    resume(next);
  }
  function submit(value: string) {
    if (!lesson || lesson.stage !== "recall" || !card || !pack || !value.trim())
      return;
    const correct = accepts(pack, card.id, value);
    store({
      ...lesson,
      stage: "feedback",
      answers: [...lesson.answers, { value, correct }],
    });
    grade("lang:" + code + ":" + card.id, correct);
  }
  function advance() {
    if (!lesson || lesson.stage !== "feedback") return;
    if (lesson.index === lesson.cards.length - 1) {
      store({ ...lesson, stage: "complete" });
      finish(lesson.answers.filter((a) => a.correct).length);
    } else
      store({ ...lesson, index: lesson.index + 1, stage: "study", typed: "" });
  }
  const readButton = (id: string) => (
    <button
      type="button"
      disabled={!voice}
      aria-label={"Hear " + conceptMap.get(id)?.english}
      onClick={() => speak(pack!.phrases[id])}
    >
      <Volume2 size={16} />
    </button>
  );
  const reading = (id: string) =>
    pack?.romanization?.[id] ? (
      <span className="lingua-reading" lang={pack.code + "-Latn"}>
        {pack.romanization[id]}
      </span>
    ) : null;
  const audio = (text: string) => (
    <div className="lingua-audio">
      {voice ? (
        <>
          <button
            type="button"
            className="secondary"
            onClick={() => speak(text)}
          >
            <Headphones size={16} /> Hear it
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => speak(text, true)}
          >
            Slow playback
          </button>
        </>
      ) : (
        <span>
          <Ear size={15} /> No {pack?.name} voice available on this device.
        </span>
      )}
    </div>
  );
  const goHome = () => {
    setActiveCode(null);
    setShowBook(false);
  };
  return (
    <section className={"lingua" + (lesson ? " lingua-in-session" : "")}>
      <div className="eyebrow">
        <BookOpen size={14} /> Lingua · Travel phrasebooks
      </div>
      {!lesson && (
        <>
          <h2>Language studio</h2>
          <p className="lingua-intro">
            {contextName ? "From the " + contextName + " field guide. " : ""}
            Choose a situation you might actually find yourself in.
          </p>
        </>
      )}
      {(loadingError || saveError || voiceError) && (
        <p className="lingua-notice" role="status">
          {loadingError
            ? "This phrasebook could not load. Reopen it after reconnecting."
            : saveError
              ? "Device storage is unavailable. This visit’s lesson progress is temporary."
              : voiceError}
        </p>
      )}
      {!lesson && (
        <>
          {pendingLessons.length > 0 && (
            <section className="lingua-resumes" aria-label="Saved lessons">
              <span className="lingua-label">Pick up where you left off</span>
              {pendingLessons.map((s) => (
                <button
                  className="lingua-resume"
                  key={s.code}
                  onClick={() => resume(s)}
                  aria-label={"Resume " + languageNames[s.code] + " lesson"}
                >
                  <span>
                    <b>
                      {languageNames[s.code]} ·{" "}
                      {scenes.find((v) => v.id === s.scene)?.name}
                    </b>
                    <small>
                      Phrase {s.index + 1} of {s.cards.length} ·{" "}
                      {s.stage === "feedback"
                        ? "Answer saved"
                        : s.stage === "recall"
                          ? "Recall"
                          : "Read and say"}
                    </small>
                  </span>
                  <strong>Resume</strong>
                </button>
              ))}
            </section>
          )}
          <div className="selectrow lingua-select">
            <label>
              Phrasebook
              <select
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setActiveCode(null);
                }}
              >
                {Object.entries(languageNames).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Situation
              <select
                value={sceneId}
                onChange={(e) => setSceneId(e.target.value)}
              >
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!pack && !loadingError && <p role="status">Opening phrasebook…</p>}
          {pack?.code === code && (
            <>
              <div className="lingua-scene">
                <EncounterArt scene={scene.id} />
                <span className="lingua-label">
                  <MapPin size={13} /> {pack.name} · {pack.variety}
                </span>
                <h3>{scene.setting}</h3>
                <p>{scene.brief}</p>
                <div className="lingua-scene-meta">
                  <span>5 phrases</span>
                  <span>Guided practice</span>
                </div>
              </div>
              {dialogue && (
                <details className="lingua-dialogue">
                  <summary>
                    {scene.id === "hotel"
                      ? "Read the reception dialogue"
                      : dialogue.title + " · Read dialogue"}
                  </summary>
                  {dialogue.lines.map((l, i) => (
                    <div key={i}>
                      <small>{l.role}</small>
                      <b lang={pack.locale}>{l.text}</b>
                      {l.romanization && (
                        <span
                          className="lingua-reading"
                          lang={pack.code + "-Latn"}
                        >
                          {l.romanization}
                        </span>
                      )}
                      <span>{l.english}</span>
                    </div>
                  ))}
                </details>
              )}
              <label className="lingua-mode">
                Practice format
                <select
                  value={mode === "Listening" && !voice ? "Recognition" : mode}
                  onChange={(e) => setMode(e.target.value as Mode)}
                >
                  <option>Recognition</option>
                  <option>Written answer</option>
                  {voice && <option>Listening</option>}
                </select>
              </label>
              <div className="actionrow lingua-start">
                {saved[code] && saved[code].stage !== "complete" ? (
                  <button
                    className="primary"
                    onClick={() => resume(saved[code])}
                  >
                    Continue saved lesson
                  </button>
                ) : (
                  <button className="primary" onClick={() => start()}>
                    Start five phrases
                  </button>
                )}
                <button
                  className="secondary"
                  aria-expanded={showBook}
                  onClick={() => setShowBook(!showBook)}
                >
                  <BookOpen size={15} />
                  {showBook ? "Close phrasebook" : "Read phrasebook"}
                </button>
              </div>
              {saved[code] && saved[code].stage !== "complete" && (
                <details className="lingua-replace">
                  <summary>Start a different lesson</summary>
                  <p>
                    Replace your unfinished {pack.name} lesson with “
                    {scene.name}”? Answers already logged stay in your journal.
                  </p>
                  <button className="secondary" onClick={() => start()}>
                    Replace lesson and start
                  </button>
                </details>
              )}
              <p className="lingua-bookstatus">
                {seen} of 50 phrases practiced
                {due > 0 ? " · " + due + " due for review" : ""}
                <br />
                {pack.review}
              </p>
              {showBook && (
                <section className="booklist lingua-book">
                  <h3>{pack.name} phrasebook</h3>
                  <label className="lingua-mode">
                    Browse by category
                    <select
                      value={bookCategory}
                      onChange={(e) => setBookCategory(e.target.value)}
                    >
                      {[
                        "All situations",
                        ...new Set(concepts.map((c) => c.category)),
                      ].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  {!voice && (
                    <p className="muted">
                      Audio requires a {pack.name} device voice.
                    </p>
                  )}
                  {concepts
                    .filter(
                      (c) =>
                        bookCategory === "All situations" ||
                        bookCategory === c.category,
                    )
                    .map((c) => (
                      <article key={c.id}>
                        <small>{c.english}</small>
                        <div>
                          <strong lang={pack.locale}>
                            {pack.phrases[c.id]}
                          </strong>
                          {readButton(c.id)}
                        </div>
                        {reading(c.id)}
                        {pack.notes[c.id] && <p>{pack.notes[c.id]}</p>}
                      </article>
                    ))}
                </section>
              )}
            </>
          )}
        </>
      )}
      {lesson && pack && card && concept && current && (
        <>
          <div className="lingua-running">
            <button className="textbtn" onClick={goHome}>
              <ArrowLeft size={14} />
              {lesson.stage === "complete"
                ? "Lesson library"
                : "Save & leave lesson"}
            </button>
            <span>
              {pack.name} · {pack.variety}
            </span>
          </div>
          <div className="lingua-encounter-heading">
            <span className="lingua-encounter-icon">
              <Badge size={18} aria-hidden="true" /> {scene.setting}
            </span>
            <h2 className="lingua-scene-title">{scene.name}</h2>
            <EncounterArt scene={scene.id} />
          </div>
          <div
            className="lingua-markers"
            aria-label={
              "Phrase " + (lesson.index + 1) + " of " + lesson.cards.length
            }
          >
            {lesson.cards.map((c, i) => (
              <i
                key={c.id}
                className={
                  i < lesson.index || lesson.stage === "complete"
                    ? "past"
                    : i === lesson.index
                      ? "now"
                      : ""
                }
              />
            ))}
          </div>
          {lesson.stage !== "complete" && (
            <>
              <span className="lingua-label">
                Phrase {lesson.index + 1} of {lesson.cards.length} ·{" "}
                {lesson.stage === "study"
                  ? "Read and say"
                  : lesson.stage === "recall"
                    ? "Recall"
                    : "Field note"}
              </span>
              {lesson.stage === "study" ? (
                <>
                  <h3 ref={stepHeading} tabIndex={-1} className="lingua-prompt">
                    {scene.prompts[card.id]}
                  </h3>
                  <div className="lingua-flashcard">
                    <Mic size={19} />
                    <span className="lingua-label">Say it aloud</span>
                    <strong lang={pack.locale}>{current}</strong>
                    {reading(card.id)}
                    <span>{concept.english}</span>
                    {audio(current)}
                  </div>
                  {pack.notes[card.id] && (
                    <p className="lingua-note">{pack.notes[card.id]}</p>
                  )}
                  <button
                    className="primary lingua-wide"
                    onClick={() => store({ ...lesson, stage: "recall" })}
                  >
                    Try from memory
                  </button>
                </>
              ) : (
                <>
                  <h3 ref={stepHeading} tabIndex={-1} className="lingua-prompt">
                    {listening && lesson.stage === "recall"
                      ? "What did you hear?"
                      : concept.english}
                  </h3>
                  {lesson.stage === "recall" && (
                    <>
                      <p className="lingua-instruction">
                        {listening
                          ? "Play the phrase and choose its meaning."
                          : lesson.mode === "Written answer"
                            ? pack.code === "ko"
                              ? "Write in Hangul or use the romanized spelling shown during study."
                              : pack.code === "ja"
                                ? "Write in Japanese script or romaji. Long-vowel marks are optional."
                                : "Write the phrase you would say."
                            : "Choose the phrase you would say."}
                      </p>
                      {listening && audio(current)}
                      {listening && pack.romanization && (
                        <details className="lingua-latin-hint">
                          <summary>Show romanization</summary>
                          {reading(card.id)}
                        </details>
                      )}
                      {lesson.mode === "Listening" && !voice && (
                        <p className="muted">
                          Audio is unavailable here. Use written recognition to
                          finish this lesson.
                        </p>
                      )}
                      {lesson.mode !== "Written answer" ? (
                        <div className="options lingua-options">
                          {card.choices.map((id) => (
                            <button
                              key={id}
                              lang={listening ? "en" : pack.locale}
                              onClick={() => submit(pack.phrases[id])}
                            >
                              {listening
                                ? conceptMap.get(id)?.english
                                : pack.phrases[id]}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            submit(lesson.typed);
                          }}
                        >
                          <label>
                            Answer in {pack.name}
                            <input
                              lang={pack.locale}
                              autoComplete="off"
                              autoCapitalize="sentences"
                              spellCheck={false}
                              value={lesson.typed}
                              onChange={(e) =>
                                store({ ...lesson, typed: e.target.value })
                              }
                            />
                          </label>
                          <button
                            className="primary lingua-wide"
                            disabled={!lesson.typed.trim()}
                          >
                            Check answer
                          </button>
                        </form>
                      )}
                    </>
                  )}
                  {lesson.stage === "feedback" && result && (
                    <div
                      className={
                        "lingua-feedback " + (result.correct ? "right" : "miss")
                      }
                    >
                      <div role="status">
                        <span className="lingua-label">
                          {result.correct ? (
                            <Check size={16} />
                          ) : (
                            <BookOpen size={16} />
                          )}{" "}
                          {result.correct ? "Recalled" : "Review this phrase"}
                        </span>
                        {!result.correct && (
                          <p>
                            You answered <em>{result.value}</em>.
                          </p>
                        )}
                        <strong lang={pack.locale}>{current}</strong>
                        {reading(card.id)}
                        <p>{pack.notes[card.id] ?? scene.prompts[card.id]}</p>
                        {pack.variants[card.id]?.length > 0 && (
                          <p>
                            Also accepted:{" "}
                            <span lang={pack.locale}>
                              {pack.variants[card.id].join(" · ")}
                            </span>
                          </p>
                        )}
                      </div>
                      {audio(current)}
                      <button className="primary lingua-wide" onClick={advance}>
                        {lesson.index === lesson.cards.length - 1
                          ? "See result"
                          : "Continue"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {lesson.stage === "complete" && (
            <section className="lingua-complete">
              <span className="lingua-label">
                <Check size={15} /> Lesson logged
              </span>
              <h3 ref={stepHeading} tabIndex={-1}>
                Phrase practice complete
              </h3>
              <p>
                You recalled{" "}
                <b>
                  {lesson.answers.filter((a) => a.correct).length} of{" "}
                  {lesson.cards.length}
                </b>{" "}
                phrases in {pack.name}.
              </p>
              <ul>
                {lesson.cards.map((c, i) => (
                  <li key={c.id}>
                    <span>
                      <b lang={pack.locale}>{pack.phrases[c.id]}</b>
                      {reading(c.id)}
                      <small>{conceptMap.get(c.id)?.english}</small>
                    </span>
                    <span>
                      {lesson.answers[i].correct ? "Recalled" : "Review"}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="actionrow">
                {lesson.answers.some((a) => !a.correct) && (
                  <button
                    className="primary"
                    onClick={() =>
                      start(
                        lesson.cards
                          .filter((_, i) => !lesson.answers[i].correct)
                          .map((c) => c.id),
                      )
                    }
                  >
                    Review missed phrases
                  </button>
                )}
                <button className="secondary" onClick={goHome}>
                  Choose another lesson
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
