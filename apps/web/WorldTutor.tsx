import { useTutorVoice } from "./useTutorVoice";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Coffee, Lightbulb, Moon, Radio, RotateCcw, MapPin, Ticket, TrainFront, Volume2, VolumeX } from "lucide-react";
import type { Country, Pack } from "./types";
import TutorStreet from "./TutorStreet";
import TutorRadio from "./TutorRadio";
import TutorTickets from "./TutorTickets";
import PhraseRehearsal from "./PhraseRehearsal";
import AtlasDispatch, { hasAtlasDispatch } from "./AtlasDispatch";
import { encounterReaction } from "./tutor-reactions";
import { playExpeditionCue, playTutorProp } from "./audio";
import {
  createTutorSession, hintTutor, answerTutor, advanceTutor, readTutorSession,
  type TutorSession,
} from "../../packages/expedition-tutor/model";
import "./world-tutor.css";

type Props = {
  country: Country; pack: Pack;
  onRecord: (key: string, correct: boolean) => void;
  onLeave: () => void; onDossier: () => void; onLanguage: () => void;
  onCue: (cue: "correct" | "miss" | "stamp" | "travel") => void;
  reducedMotion: boolean; soundEnabled: boolean;
  onSoundChange?: (enabled: boolean) => void;
  mastery?: Record<string, number | { right: number; due?: number }>;
};
const locations = [
  { id: "station", name: "The station", icon: TrainFront, goal: "Find your way into town" },
  { id: "cafe", name: "The café", icon: Coffee, goal: "Take a seat. Order something." },
  { id: "evening", name: "After sunset", icon: Moon, goal: "Make a connection before you go" },
] as const;

export default function WorldTutor(props: Props) {
  return <TutorJourney key={props.country.id + props.pack.code} {...props} />;
}
function TutorJourney({ country, pack, onRecord, onLeave, onDossier, onLanguage, onCue, reducedMotion, soundEnabled, onSoundChange, mastery }: Props) {
  const storageKey = `terra-cognita.tutor.v1:${country.id}:${pack.code}`;
  const [session, setSession] = useState<TutorSession | null>(() => {
    try { return readTutorSession(localStorage.getItem(storageKey), pack); } catch { return null; }
  });
  const step = session?.steps[session.index];
  const draftId = session && !session.complete && step ? `${session.index}:${step.id}` : "";
  const draftStorageKey = `${storageKey}:draft`;
  const [draft, setDraft] = useState<{ id: string; text: string }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftStorageKey) || "null");
      if (saved?.id === draftId && typeof saved.text === "string" && saved.text.length <= 350) return saved;
    } catch { /* A missing draft never prevents a lesson. */ }
    return { id: draftId, text: "" };
  });
  const typed = draft.id === draftId ? draft.text : "";
  const setTyped = (text: string) => setDraft({ id: draftId, text });
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const dispatchTrigger = useRef<HTMLButtonElement>(null);
  const [saveMessage, setSaveMessage] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [mode, setMode] = useState<"street" | "radio">(() =>
    new URLSearchParams(window.location.search).get("play") === "radio" ? "radio" : "street"
  );
  function switchMode(next: "street" | "radio") {
    if (mode === next) return;
    setMode(next);
    const url = new URL(window.location.href);
    url.searchParams.set("play", next);
    window.history.replaceState(window.history.state, "", url);
    playExpeditionCue("select", soundEnabled);
  }
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const live = useRef<TutorSession | null>(session);
  const voice = useTutorVoice(pack);
  const scene = step?.scene || "station";
  const location = locations.find(l => l.id === scene) || locations[0];
  const LocationIcon = location.icon;
  const progress = session ? session.complete ? 1 : session.index / session.steps.length : 0;
  function cue(type: "correct" | "miss" | "stamp" | "travel") { if (soundEnabled) onCue(type); }
  function commit(next: TutorSession) {
    live.current = next;
    setSession(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setSaveMessage(""); }
    catch { setSaveMessage("Your journey is playable, but this browser could not save it."); }
  }
  function start(difficulty: "guided" | "recall") {
    voice.clear(); setDraft({ id: "", text: "" }); setHintOpen(false); commit(createTutorSession(pack, difficulty, mastery)); cue("travel");
  }
  useEffect(() => {
    setHintOpen(false); voice.clear();
    if (session) heading.current?.focus({ preventScroll: true });
  }, [session?.index, session?.complete]);
  useEffect(() => {
    try {
      if (step?.kind === "recall" && !session?.feedback && !session?.complete) localStorage.setItem(draftStorageKey, JSON.stringify({ id: draftId, text: typed }));
      else localStorage.removeItem(draftStorageKey);
    } catch { /* The answer remains editable when browser storage is unavailable. */ }
  }, [typed, draftId, session?.feedback, session?.complete]);
  function closeDispatch() {
    setDispatchOpen(false);
    requestAnimationFrame(() => dispatchTrigger.current?.focus({ preventScroll: true }));
  }
  function reveal() {
    if (!live.current || !step || step.kind === "teach" || live.current.feedback) return;
    commit(hintTutor(live.current)); setHintOpen(true);
  }
  function openPhrasebook() {
    if (step?.kind === "recall" && !session?.feedback && !session?.complete) reveal();
    onLanguage();
  }
  function hear() {
    if (!step) return;
    if (step.kind !== "teach" && !session?.feedback) reveal();
    voice.speak(step.native);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const now = live.current;
    if (!now || now.complete || now.feedback || !typed.trim()) return;
    const next = answerTutor(now, typed.trim());
    const feedback = next.feedback;
    if (!feedback) return;
    commit(next);
    // Assisted attempts earn no mastery and return to the review schedule.
    onRecord(`lang:${pack.code}:${now.steps[now.index].conceptId}`, feedback.unaided);
    cue(feedback.correct ? "correct" : "miss");
  }
  function advance() {
    if (!live.current) return;
    const now = live.current;
    const next = advanceTutor(now);
    if (next === now) return;
    commit(next);
    if (next.complete && !now.complete) cue("stamp");
    else if (next.steps[next.index]?.scene !== now.steps[now.index]?.scene) cue("travel");
  }
  const feedback = session?.feedback;
  const radio = mode === "radio";
  const city = country.cities[0]?.name || country.capital[0] || country.name;
  const act = locations.findIndex(l => l.id === scene);
  const stopTitle = ["Night line", "Last orders", "Porch light"][act];
  const reaction = session?.complete ? "stamp" : feedback ? feedback.correct ? "correct" : "miss" : "idle";
  const interactLabel = session?.complete ? "Back to the map" : feedback ? feedback.correct ? "Pocket the phrase" : "Ask the guide" :
    !session ? radio ? "Answer the call" : "Talk to the guide" :
    step?.kind === "teach" ? radio ? "Replay broadcast" : "Listen again" : radio ? "Send a reply" : "Talk back";
  function interact() {
    if (!radio) playTutorProp(scene, soundEnabled);
    if (!session) return start("guided");
    if (session.complete) return onLeave();
    if (feedback) return advance();
    if (step?.kind === "teach") return hear();
    // Starting a conversation in the scene never spends a hint.
    input.current?.focus();
  }
  const stageProps = {
    scene: scene === "evening" ? "home" as const : scene,
    seed: country.id, reaction, location: city, onInteract: interact, interactLabel,
  } as const;
  return (
    <section data-mode={mode} data-phase={!session ? "arrival" : session.complete ? "complete" : step?.kind} className={`world-tutor ${reducedMotion ? "wt-still" : ""}`} aria-label={`Local story in ${country.name}`}>
      <div className="wt-game-content" ref={node => { if (node) node.inert = dispatchOpen; }} aria-hidden={dispatchOpen || undefined}>
      <header className="wt-header">
        <button className="wt-icon" onClick={onLeave} aria-label="Return to world map"><ArrowLeft size={19} /></button>
        <div className="wt-brand"><strong>{country.name}</strong><span>{pack.name}</span></div>
        <div className="wt-mode" role="group" aria-label="How to play">
          <button aria-pressed={!radio} onClick={() => switchMode("street")}><TrainFront size={15} />Street</button>
          <button aria-pressed={radio} onClick={() => switchMode("radio")}><Radio size={15} />Radio</button>
        </div>
        <button className="wt-icon" onClick={() => onSoundChange?.(!soundEnabled)} aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}>{soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
      </header>
      <div className="wt-playfield">
        <div className="wt-marquee"><div><span className="wt-country-tag">{country.id}</span><h1>{radio ? "Pocket Radio" : stopTitle}</h1></div>
          <ol className="wt-route" aria-label="Your evening route">{locations.map((l,i) => {
            const Icon = l.icon;
            return <li key={l.id} aria-label={l.name} aria-current={i === act ? "step" : undefined} title={l.name} className={i === act ? "active" : ""}><Icon size={16}/></li>;
          })}</ol>
        </div>
        <div className="wt-layout">
          <div className="wt-world">
            {radio ? <TutorRadio {...stageProps} sound={soundEnabled} compact={!!session} /> : <TutorStreet {...stageProps} sound={soundEnabled} />}
          </div>
          <div className="wt-encounter">
          {!session ? <div className="wt-arrival">
            <div className="wt-speaker"><LocationIcon size={17}/>{radio ? "Incoming call" : "Station guide"}<span>{city}</span></div>
            <h2 ref={heading} tabIndex={-1}>{radio ? "Can you hear me?" : "Catching the last train?"}</h2>
            <p>{radio ? "Find my frequency on the dial. I’ll talk you through your first stop." : "Come over to the platform. I’ll help you ask for a ticket in " + pack.name + "."}</p>
            <button className="wt-challenge" onClick={() => start("recall")}>I know some {pack.name}<ArrowRight size={16}/></button>
          </div> : session.complete ? <JourneyResult session={session} locale={pack.locale} onHear={voice.speak} onRestart={start} onLeave={onLeave} onLanguage={onLanguage} heading={heading} /> : step && <>
            <div className="wt-encounter-top"><span><LocationIcon size={16}/> {step.npc}</span><small>{session.index + 1} / {session.steps.length}</small></div>
            <div className="wt-progress" aria-label={`${Math.round(progress * 100)} percent through journey`}><span style={{ width: `${progress * 100}%` }} /></div>
            <div className="wt-dialogue" key={step.id + session.index} data-testid="tutor-step" data-concept={step.conceptId} data-kind={step.kind}>
              <div className="wt-turn-label"><span>{step.kind === "teach" ? "Meet the phrase" : feedback ? "The conversation continues" : "Your turn to speak"}</span>{step.kind === "recall" && !feedback && <small>From memory</small>}</div>
              <h2 ref={heading} tabIndex={-1}>{step.prompt}</h2>
              {step.kind === "teach" ? <>
                <PhraseRehearsal key={step.id + step.native} native={step.native} english={step.english} locale={pack.locale} storageKey={`${storageKey}:rehearsal:${step.id}`} onTap={() => playExpeditionCue("select", soundEnabled)} onHear={hear} onPocket={advance} model={<><Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} />{step.note && <p className="wt-language-note">{step.note}</p>}</>} />
              </> : !feedback ? <form onSubmit={submit}>
                <label className="wt-input-label" htmlFor="tutor-answer">Your reply in {pack.name}</label>
                <div className="wt-input-wrap"><input id="tutor-answer" ref={input} value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={350} placeholder={pack.romanization ? "Type in script or romanization…" : "What do you say?"} /><button type="submit" className="wt-send" aria-label="Check my reply" disabled={!typed.trim()}><ArrowRight size={21} /></button></div>
                <div className="wt-recall-tools"><button type="button" className="wt-subtle" onClick={reveal}><Lightbulb size={15} /> {session.hinted ? "Show phrase again" : "I need a phrase"}</button><button type="button" className="wt-subtle" onClick={hear}><Volume2 size={15} /> Hear it · assisted</button></div>
                {(hintOpen || session.hinted) && <div className="wt-hint" role="status"><span>Phrasebook open · practice attempt</span><Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} /></div>}
              </form> : <div className={`wt-feedback ${feedback.correct ? "right" : "miss"}`} role="status">
                <span className="wt-verdict">{feedback.correct ? <Ticket size={18} /> : <RotateCcw size={17} />}{feedback.correct ? feedback.unaided ? "From memory" : "With your phrasebook" : "Try this phrase"}</span>
                <p className="wt-reaction-line">{encounterReaction(step.conceptId, scene, feedback.correct ? feedback.unaided ? "unaided" : "assisted" : "miss")}</p>
                <Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} />
                <button className="wt-primary" onClick={advance}>{session.index === session.steps.length - 1 ? "Collect your ticket" : radio ? "Next transmission" : "Keep walking"} <ArrowRight size={17} /></button>
              </div>}
            </div>
          </>}
        </div>
        </div>
        <footer className="wt-footer">{hasAtlasDispatch(country.id, country) && <button ref={dispatchTrigger} onClick={() => { voice.clear(); setDispatchOpen(true); }}><MapPin size={16} /> Map challenge</button>}<button onClick={onDossier}><BookOpen size={14}/> {country.name} field guide</button><button onClick={openPhrasebook}>Open phrasebook <BookOpen size={14}/></button></footer>
        {(saveMessage || voice.message) && <p className="wt-device-message" role="status">{[saveMessage, voice.message].filter(Boolean).join(" ")}</p>}
      </div>
      </div>
      {dispatchOpen && <AtlasDispatch countryId={country.id} country={country} onCloseLabel="Return to your conversation" onClose={closeDispatch} onCue={cue} />}
    </section>
  );
}
function Phrase({ native, english, romanization, locale }: { native: string; english: string; romanization?: string; locale: string }) {
  return <div className="wt-phrase"><strong lang={locale}>{native}</strong>{romanization && <em>{romanization}</em>}<span>{english}</span></div>;
}
function JourneyResult({ session, locale, onHear, onRestart, onLeave, onLanguage, heading }: {session: TutorSession; locale: string; onHear: (value: string) => void; heading: React.RefObject<HTMLHeadingElement>; onRestart: (d: "guided" | "recall") => void; onLeave: () => void; onLanguage: () => void}) {
  const recalled = new Set(session.answers.filter(a => a.correct && a.unaided).map(a => a.conceptId));
  const total = new Set(session.steps.map(s => s.conceptId)).size;
  return <div className="wt-result" data-testid="tutor-summary">
    <span className="wt-eyebrow"><Ticket size={17} /> Route complete</span>
    <h2 ref={heading} tabIndex={-1}>{recalled.size} of {total} from memory.</h2>
    <TutorTickets session={session} locale={locale} onHear={onHear} />
    <button className="wt-primary" onClick={() => onRestart("recall")}>Next evening · recall mode <ArrowRight size={17} /></button>
    <div className="wt-result-links"><button onClick={onLanguage}>Keep learning</button><button onClick={onLeave}>Return to the world</button></div>
  </div>;
}
