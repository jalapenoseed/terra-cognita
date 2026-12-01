import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Flag,
  Globe2,
  Lightbulb,
  MapPin,
  RotateCcw,
  ScanLine,
  Stamp,
  Volume2,
  X,
} from "lucide-react";
import type { Country, Pack } from "./types";
import { CountryFlag } from "./AtlasEmblem";
import {
  earnedCount,
  makeRun,
  newRun,
  nextPlace,
  practiceIndices,
  runLanguage,
  runStorageKey,
  type RunCard,
  type RunState,
} from "../../packages/country-run";
import "./country-run.css";

type Props = {
  country: Country;
  countries: Country[];
  onRecord: (key: string, correct: boolean) => void;
  onStamp: (id: string) => void;
  stamped: boolean;
  onFinish?: (score: number) => void;
  stampIds?: ReadonlySet<string>;
  onLanguage?: (code: string) => void;
  onTravel: (id: string) => void;
  onDossier: () => void;
  onLeave: () => void;
  onCue: (cue: "correct" | "miss" | "stamp" | "travel") => void;
  reducedMotion: boolean;
};
const packs = import.meta.glob<Pack>("../../content/lingua/??.json", {
  import: "default",
});
const available = Object.keys(packs).map((k) =>
  k.split("/").at(-1)!.slice(0, -5),
);
type Session = { state: RunState; deck: RunCard[]; signature: string };
const nextSeed = () => Math.floor(Math.random() * 2147483647);
function readSaved(id: string) {
  try {
    return JSON.parse(localStorage.getItem(runStorageKey(id)) || "null");
  } catch {
    return null;
  }
}
function validState(s: RunState | undefined, deck: RunCard[]): s is RunState {
  if (
    !s ||
    s.version !== 1 ||
    !Number.isInteger(s.seed) ||
    typeof s.done !== "boolean" ||
    typeof s.review !== "boolean" ||
    !Array.isArray(s.order) ||
    !s.order.length ||
    s.order.length > 3 ||
    new Set(s.order).size !== s.order.length ||
    s.order.some((i) => !Number.isInteger(i) || i < 0 || i > 2) ||
    !Number.isInteger(s.index) ||
    s.index < 0 ||
    s.index >= s.order.length
  )
    return false;
  if (
    !Array.isArray(s.picked) ||
    s.picked.length !== 3 ||
    !Array.isArray(s.hinted) ||
    s.hinted.length !== 3 ||
    s.hinted.some((x) => typeof x !== "boolean")
  )
    return false;
  if (
    s.picked.some(
      (a, i) =>
        a !== null &&
        (!Number.isInteger(a) || a < 0 || a >= deck[i].options.length),
    )
  )
    return false;
  if (!s.review && s.order.join(",") !== "0,1,2") return false;
  if ((s.done || s.review) && s.picked.some((p) => p === null)) return false;
  return (
    s.reviewPick === null ||
    (s.review &&
      Number.isInteger(s.reviewPick) &&
      s.reviewPick >= 0 &&
      s.reviewPick < deck[s.order[s.index]].options.length)
  );
}
function persist(id: string, s: Session) {
  try {
    localStorage.setItem(
      runStorageKey(id),
      JSON.stringify({ state: s.state, signature: s.signature }),
    );
  } catch {
    /* An unavailable browser store leaves the live game playable. */
  }
}
async function getGame(
  country: Country,
  countries: Country[],
  replaySeed: number | null,
) {
  const saved = replaySeed === null ? readSaved(country.id) : null;
  const seed =
    replaySeed ??
    (Number.isInteger(saved?.state?.seed) ? saved.state.seed : nextSeed());
  const language = runLanguage(country, available, seed);
  const pack = language
    ? await packs["../../content/lingua/" + language + ".json"]()
    : undefined;
  const deck = makeRun(country, countries, seed, pack);
  const signature = JSON.stringify(
    deck.map((c) => [
      c.key,
      c.options.map((o) => o.flagId || o.label),
      c.answer,
    ]),
  );
  const state =
    saved?.signature === signature && validState(saved.state, deck)
      ? saved.state
      : newRun(seed);
  return { deck, signature, state };
}
function SessionView({
  country,
  countries,
  onRecord,
  onStamp,
  stamped,
  onFinish,
  stampIds,
  onLanguage,
  onTravel,
  onDossier,
  onLeave,
  onCue,
  reducedMotion,
}: Props) {
  const [session, setSession] = useState<Session | null>(null),
    [replaySeed, setReplaySeed] = useState<number | null>(null),
    [retry, setRetry] = useState(0),
    [error, setError] = useState(false),
    [hintOpen, setHintOpen] = useState(false),
    [audioMessage, setAudioMessage] = useState("");
  const live = useRef<Session | null>(null),
    stampDelivery = useRef<number | undefined>(undefined),
    heading = useRef<HTMLHeadingElement>(null),
    moveFocus = useRef(false);
  useEffect(() => {
    let active = true;
    live.current = null;
    setSession(null);
    setError(false);
    setHintOpen(false);
    setAudioMessage("");
    getGame(country, countries, replaySeed)
      .then((s) => {
        if (active) {
          stampDelivery.current = undefined;
          live.current = s;
          setSession(s);
          persist(country.id, s);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      window.speechSynthesis?.cancel();
    };
  }, [country, countries, replaySeed, retry]);
  const s = session?.state,
    deck = session?.deck,
    slot = s?.order[s.index],
    card = slot === undefined ? undefined : deck?.[slot];
  useEffect(() => {
    if (moveFocus.current) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest(".cr-scroll")?.scrollTo(0, 0);
      moveFocus.current = false;
    }
  }, [s?.index, s?.done, s?.review, replaySeed]);
  function commit(state: RunState) {
    if (!live.current) return;
    const next = { ...live.current, state };
    live.current = next;
    persist(country.id, next);
    setSession(next);
  }
  useEffect(() => {
    if (
      !s ||
      !deck ||
      stamped ||
      stampDelivery.current === s.seed ||
      !s.picked.every((x) => x !== null) ||
      earnedCount(s, deck) < 2
    )
      return;
    stampDelivery.current = s.seed;
    if (!s.firstStamp) commit({ ...s, firstStamp: true });
    onStamp(country.id);
  }, [s, deck, stamped, onStamp, country.id]);
  function showHint() {
    if (!live.current || slot === undefined) return;
    const now = live.current.state;
    if (!hintOpen && !now.review) {
      const hinted = [...now.hinted];
      hinted[slot] = true;
      commit({ ...now, hinted });
    }
    setHintOpen(!hintOpen);
  }
  function choose(index: number) {
    if (!live.current || !card || slot === undefined) return;
    const now = live.current.state;
    if (now.done || (now.review ? now.reviewPick : now.picked[slot]) !== null)
      return;
    const correct = index === card.answer;
    if (now.review) {
      commit({ ...now, reviewPick: index });
    } else {
      const picks = [...now.picked];
      picks[slot] = index;
      const graded = { ...now, picked: picks };
      commit(graded);
      if (!correct || !now.hinted[slot]) onRecord(card.key, correct);
    }
    onCue(correct ? "correct" : "miss");
    setHintOpen(false);
  }
  function advance() {
    if (!live.current) return;
    const now = live.current.state;
    const pick = now.review ? now.reviewPick : now.picked[now.order[now.index]];
    if (pick === null || now.done) return;
    const final = now.index === now.order.length - 1;
    moveFocus.current = true;
    commit({
      ...now,
      index: final ? now.index : now.index + 1,
      done: final,
      reviewPick: null,
    });
    setHintOpen(false);
    setAudioMessage("");
    window.speechSynthesis?.cancel();
    if (final && !now.review) {
      onFinish?.(earnedCount(now, live.current.deck));
      if (now.firstStamp) onCue("stamp");
    }
  }
  function repeatMisses() {
    if (!s || !deck) return;
    const order = practiceIndices(s, deck);
    if (!order.length) return;
    moveFocus.current = true;
    commit({
      ...s,
      done: false,
      review: true,
      index: 0,
      order,
      reviewPick: null,
    });
    setHintOpen(false);
  }
  function replay() {
    moveFocus.current = true;
    setReplaySeed(nextSeed());
  }
  function pronounce() {
    if (!card?.phrase) return;
    const synth = window.speechSynthesis;
    const lang = card.phrase.locale,
      voices = synth?.getVoices() || [];
    const voice =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.split("-")[0] === lang.split("-")[0]);
    if (!voice) {
      setAudioMessage(
        "No " + card.phrase.language + " voice is installed on this device.",
      );
      return;
    }
    synth.cancel();
    const line = new SpeechSynthesisUtterance(card.phrase.native);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = 0.84;
    line.onerror = () => setAudioMessage("Voice playback was interrupted.");
    synth.speak(line);
  }
  const score = s && deck ? earnedCount(s, deck) : 0,
    earned = score >= 2;
  const next = s?.done
    ? nextPlace(country, countries, s.seed, stampIds)
    : undefined;
  const selected =
    s && slot !== undefined ? (s.review ? s.reviewPick : s.picked[slot]) : null;
  const flagCard = card?.category === "Flag match";
  const Mark = flagCard
    ? Flag
    : card?.phrase
      ? Volume2
      : card?.category === "Discovery"
        ? ScanLine
        : Globe2;
  const count = s?.order.length || 3;
  return (
    <section
      className={"country-run" + (reducedMotion ? " cr-still" : "")}
      aria-label={"Passport run in " + country.name}
    >
      <header className="cr-head">
        <span className="cr-topicon" aria-hidden="true">
          <Compass size={22} />
        </span>
        <div className="cr-place">
          <span>Passport run</span>
          <strong>{country.name}</strong>
        </div>
        <button
          className="cr-icon"
          onClick={onDossier}
          aria-label={"Read " + country.name + " field guide"}
          title="Field guide"
        >
          <BookOpen size={18} />
        </button>
        <button
          className="cr-icon"
          onClick={onLeave}
          aria-label="Back to map"
          title="Back to map"
        >
          <X size={18} />
        </button>
      </header>
      <div className="cr-scroll">
        {!s || !deck || !card || slot === undefined ? (
          <div className="cr-loading" role="status">
            {error ? (
              <>
                <p>This run could not open.</p>
                <button onClick={() => setRetry((n) => n + 1)}>
                  Try again
                </button>
              </>
            ) : (
              "Opening the route…"
            )}
          </div>
        ) : s.done ? (
          <div className="cr-result">
            <div className="cr-passport">
              <div
                className={"cr-seal" + (earned ? " cr-earned" : "")}
                aria-hidden="true"
              >
                <Stamp size={25} />
                <b>{country.id}</b>
              </div>
              <div>
                <span className="cr-eyebrow">
                  {s.review ? "Review complete" : "Route complete"}
                </span>
                <h2 ref={heading} tabIndex={-1}>
                  {s.review
                    ? "Review complete"
                    : s.firstStamp
                      ? "Stamp earned!"
                      : stamped
                        ? "Run complete"
                        : "One more run?"}
                </h2>
                <p>{score} of 3 unaided on the first pass.</p>
              </div>
            </div>
            <p className="cr-result-copy">
              {earned
                ? country.name + " is in your passport."
                : stamped
                  ? "Your earlier passport stamp is saved."
                  : "Two unaided answers earn a passport stamp."}
            </p>
            {next && (
              <button className="cr-travel" onClick={() => onTravel(next.id)}>
                <MapPin size={17} />
                <span>
                  <small>Next nearby stop</small>
                  <b>{next.name}</b>
                </span>
                <ArrowRight size={21} />
              </button>
            )}
            <div className="cr-result-links">
              {practiceIndices(s, deck).length > 0 && !s.review && (
                <button onClick={repeatMisses}>
                  <RotateCcw size={14} />
                  Review missed or assisted
                </button>
              )}
              <button onClick={replay}>
                <RotateCcw size={14} />
                Replay run
              </button>
              <button onClick={onLeave}>
                <ArrowLeft size={14} />
                Atlas
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="cr-progress">
              <div
                className="cr-pips"
                aria-label={`Challenge ${s.index + 1} of ${count}`}
              >
                {s.order.map((i, j) => (
                  <b
                    key={i}
                    data-state={
                      j < s.index
                        ? "passed"
                        : j === s.index
                          ? "active"
                          : "upcoming"
                    }
                  />
                ))}
              </div>
              {!s.review && (
                <small className="cr-target">
                  <Stamp size={12} />2 unaided for a stamp
                </small>
              )}
              <span>
                {s.review ? "Review" : "Stop"} {s.index + 1}
                <i> / {count}</i>
              </span>
            </div>
            <div className="cr-round" key={slot + "-" + s.review}>
              <div className="cr-kind">
                <Mark size={13} />
                {card.category}
                {card.location && <span> · {card.location}</span>}
              </div>
              {card.phrase && (
                <div className="cr-utterance">
                  <div>
                    <small>{card.phrase.language}</small>
                    <b lang={card.phrase.locale}>{card.phrase.native}</b>
                    {card.phrase.romanization && (
                      <em>{card.phrase.romanization}</em>
                    )}
                  </div>
                  <button
                    className="cr-icon"
                    aria-label="Hear the phrase"
                    onClick={pronounce}
                  >
                    <Volume2 size={19} />
                  </button>
                </div>
              )}
              {audioMessage && (
                <p className="cr-audio" role="status">
                  {audioMessage}
                </p>
              )}
              <h2 ref={heading} tabIndex={-1} className="cr-question">
                {card.prompt}
              </h2>
              {selected === null ? (
                <>
                  <div className={"cr-options" + (flagCard ? " cr-flags" : "")}>
                    {card.options.map((o, i) => {
                      const flag = o.flagId
                          ? countries.find((c) => c.id === o.flagId)
                          : undefined,
                        letter = String.fromCharCode(65 + i);
                      return (
                        <button
                          key={o.label}
                          className="cr-option"
                          onClick={() => choose(i)}
                          aria-label={
                            flag ? "Flag " + letter + ": " + o.label : o.label
                          }
                        >
                          {flag ? (
                            <>
                              <span aria-hidden="true" className="cr-graphic">
                                <CountryFlag country={flag} />
                              </span>
                              <span className="cr-flag-letter">{letter}</span>
                            </>
                          ) : (
                            <>
                              <span className="cr-letter" aria-hidden="true">
                                {letter}
                              </span>
                              <b>{o.label}</b>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    className="cr-hint"
                    onClick={showHint}
                    aria-expanded={hintOpen}
                  >
                    <Lightbulb size={14} />
                    {hintOpen ? "Hide hint" : "Use a hint · assisted"}
                  </button>
                  {hintOpen && (
                    <div className="cr-hint-card">
                      <span>Assisted answer</span>
                      <p>{card.fact}</p>
                      <Credit card={card} />
                    </div>
                  )}
                </>
              ) : (
                <div
                  className={
                    "cr-feedback " +
                    (selected === card.answer ? "right" : "missed")
                  }
                  role="status"
                >
                  <div className="cr-verdict">
                    {selected === card.answer ? (
                      <Check size={17} />
                    ) : (
                      <Compass size={17} />
                    )}
                    <strong>
                      {selected === card.answer
                        ? s.hinted[slot] && !s.review
                          ? "Got it with a hint"
                          : "Correct!"
                        : "Here’s the answer"}
                    </strong>
                  </div>
                  {selected !== card.answer && !flagCard && (
                    <small>Your pick: {card.options[selected]?.label}.</small>
                  )}
                  {flagCard && (
                    <div className="cr-reveal-flag">
                      <CountryFlag country={country} />
                      <b>{country.name}</b>
                    </div>
                  )}
                  <p>{card.fact}</p>
                  <Credit card={card} />
                  {card.phrase && onLanguage && (
                    <button
                      className="cr-language"
                      onClick={() => onLanguage(card.key.split(":")[1])}
                    >
                      <BookOpen size={13} />
                      Open {card.phrase.language} phrasebook
                    </button>
                  )}
                  <button className="cr-next" onClick={advance}>
                    {s.index === count - 1
                      ? s.review
                        ? "Finish review"
                        : "See passport result"
                      : "Next challenge"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
function Credit({ card }: { card: RunCard }) {
  return card.source.url ? (
    <a
      className="cr-credit"
      href={card.source.url}
      target="_blank"
      rel="noreferrer"
    >
      {card.source.title}
      <ChevronRight size={12} />
    </a>
  ) : (
    <small className="cr-credit">{card.source.title}</small>
  );
}
export default function CountryRun(props: Props) {
  return <SessionView key={props.country.id} {...props} />;
}
