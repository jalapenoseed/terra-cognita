import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, Coffee, Lightbulb, MapPin, Moon, RotateCcw, Sparkles, TrainFront, Volume2, VolumeX } from "lucide-react";
import type { Country, Pack } from "./types";
import TutorScene from "./TutorScene";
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

function useTutorVoice(pack: Pack) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const refresh = () => setVoices(synth.getVoices());
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => { synth.removeEventListener("voiceschanged", refresh); synth.cancel(); };
  }, []);
  const voice = voices.find(v => v.lang.replace(/_/g, "-").toLowerCase() === pack.locale.toLowerCase())
    || voices.find(v => v.lang.split(/[-_]/)[0].toLowerCase() === pack.code);
  function speak(text: string) {
    if (!voice) { setMessage(`This device has no ${pack.name} voice. You can still read and practice.`); return; }
    try {
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice; speech.lang = voice.lang; speech.rate = 0.82;
      speech.onerror = e => { if (!["canceled", "interrupted"].includes(e.error)) setMessage("Playback was interrupted. Try again or read the phrase."); };
      setMessage(""); window.speechSynthesis.speak(speech);
    } catch { setMessage("Voice playback is unavailable on this device."); }
  }
  return { speak, message, clear: () => { setMessage(""); window.speechSynthesis?.cancel(); } };
}

export default function WorldTutor(props: Props) {
  return <TutorJourney key={props.country.id + props.pack.code} {...props} />;
}
function TutorJourney({ country, pack, onRecord, onLeave, onDossier, onLanguage, onCue, reducedMotion, soundEnabled, onSoundChange, mastery }: Props) {
  const storageKey = `terra-cognita.tutor.v1:${country.id}:${pack.code}`;
  const [session, setSession] = useState<TutorSession | null>(() => {
    try { return readTutorSession(localStorage.getItem(storageKey), pack); } catch { return null; }
  });
  const [typed, setTyped] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [flash, setFlash] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const live = useRef<TutorSession | null>(session);
  const voice = useTutorVoice(pack);
  const step = session?.steps[session.index];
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
    voice.clear(); setTyped(""); setHintOpen(false); commit(createTutorSession(pack, difficulty, mastery)); cue("travel");
  }
  useEffect(() => {
    setTyped(""); setHintOpen(false); setFlash(""); voice.clear();
    if (session) heading.current?.focus({ preventScroll: true });
  }, [session?.index, session?.complete]);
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
    setFlash(feedback.correct ? "success" : "retry"); cue(feedback.correct ? "correct" : "miss");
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
  return (
    <section className={`world-tutor ${reducedMotion ? "wt-still" : ""} ${flash ? `wt-${flash}` : ""}`} aria-label={`Local story in ${country.name}`}>
      <div className="wt-world" aria-hidden="true">
        <TutorScene countryId={country.id} countryName={country.name} scene={scene} progress={progress} reducedMotion={reducedMotion} />
        <div className="wt-world-shade" />
      </div>
      <header className="wt-header">
        <button className="wt-icon" onClick={onLeave} aria-label="Return to world map"><ArrowLeft size={19} /></button>
        <div className="wt-brand"><span>Terra Cognita · local stories</span><strong>{country.name}<i> / {pack.name}</i></strong></div>
        <button className="wt-icon" onClick={() => onSoundChange?.(!soundEnabled)} aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}>{soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
        <button className="wt-icon" onClick={onDossier} aria-label={`Read ${country.name} field guide`}><BookOpen size={19} /></button>
      </header>
      <div className="wt-playfield">
        <div className="wt-setting">
          <span className="wt-coordinate"><MapPin size={13} /> {country.cities[0]?.name || country.capital[0] || country.name} · an imagined evening</span>
          <h1>{session?.complete ? "You found your words." : session ? location.name : "Every place has\na conversation."}</h1>
          <p>{session?.complete ? "Carry them into your next conversation." : session ? location.goal : "Step off the map. Meet the language."}</p>
        </div>
        {session && !session.complete && <nav className="wt-route" aria-label="Your evening route">
          {locations.map((l, i) => {
            const Icon = l.icon;
            const current = locations.findIndex(x => x.id === scene);
            return <div key={l.id} className={i === current ? "active" : i < current ? "visited" : ""} aria-current={i === current ? "step" : undefined}>
              <span><Icon size={17} /></span><b>{l.name}</b>{i < current && <Check size={13} />}
            </div>;
          })}
        </nav>}
        <div className="wt-encounter">
          {!session ? <div className="wt-arrival">
            <span className="wt-eyebrow"><Compass size={14} /> First evening · three places</span>
            <h2 ref={heading} tabIndex={-1}>Learn it here.<br />Use it out there.</h2>
            <p>A ticket, a café, a conversation after sunset. Learn useful {pack.name} phrases, then bring them back from memory.</p>
            <div className="wt-entry-choices">
              <button className="wt-primary" onClick={() => start("guided")}><span><b>Show me the way</b><small>Meet each phrase before you use it</small></span><ArrowRight size={20} /></button>
              <button className="wt-challenge" onClick={() => start("recall")}><span><b>I know some {pack.name}</b><small>Start with written recall</small></span><Sparkles size={18} /></button>
            </div>
            <p className="wt-fine">Native script or the taught romanization. Hints are always available.</p>
          </div> : session.complete ? <JourneyResult session={session} onRestart={start} onLeave={onLeave} onLanguage={onLanguage} heading={heading} /> : step && <>
            <div className="wt-encounter-top"><span><LocationIcon size={14} /> {step.npc}</span><small>{step.kind === "teach" ? "Listen & notice" : "Your turn"} · {session.index + 1}/{session.steps.length}</small></div>
            <div className="wt-progress" aria-label={`${Math.round(progress * 100)} percent through journey`}><span style={{ width: `${progress * 100}%` }} /></div>
            <div className="wt-dialogue" key={step.id + session.index} data-testid="tutor-step" data-concept={step.conceptId} data-kind={step.kind}>
              <p className="wt-context">{step.context}</p>
              <h2 ref={heading} tabIndex={-1}>{step.prompt}</h2>
              {step.kind === "teach" ? <>
                <Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} />
                {step.note && <p className="wt-language-note">{step.note}</p>}
                <div className="wt-study-actions"><button className="wt-subtle" onClick={hear}><Volume2 size={16} /> Hear it slowly</button><button className="wt-primary" onClick={advance}>I’m ready to try <ArrowRight size={17} /></button></div>
              </> : !feedback ? <form onSubmit={submit}>
                <label className="wt-input-label" htmlFor="tutor-answer">Your reply in {pack.name}</label>
                <div className="wt-input-wrap"><input id="tutor-answer" ref={input} value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault(); }} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={350} placeholder={pack.romanization ? "Native script or romanization…" : "Find your words…"} /><button type="submit" className="wt-send" aria-label="Check my reply" disabled={!typed.trim()}><ArrowRight size={21} /></button></div>
                <div className="wt-recall-tools"><button type="button" className="wt-subtle" onClick={reveal}><Lightbulb size={15} /> {session.hinted ? "Show phrase again" : "I need a phrase"}</button><button type="button" className="wt-subtle" onClick={hear}><Volume2 size={15} /> Hear it · assisted</button></div>
                {(hintOpen || session.hinted) && <div className="wt-hint" role="status"><span>Phrasebook open · practice attempt</span><Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} /></div>}
              </form> : <div className={`wt-feedback ${feedback.correct ? "right" : "miss"}`} role="status">
                <span className="wt-verdict">{feedback.correct ? <Check size={18} /> : <RotateCcw size={17} />}{feedback.correct ? feedback.unaided ? "You found it from memory." : "You used your phrasebook." : "A phrase to come back to."}</span>
                <Phrase native={step.native} english={step.english} romanization={step.romanization} locale={pack.locale} />
                {step.note && <p className="wt-language-note">{step.note}</p>}
                <p className="wt-feedback-note">{feedback.correct && feedback.unaided ? "The words are becoming yours." : step.retry ? "Keep this phrase in your phrasebook. Another visit will help." : "We’ll bring this phrase back later, without the phrasebook."}</p>
                <button className="wt-primary" onClick={advance}>{session.index === session.steps.length - 1 ? "See what you remembered" : "Keep walking"} <ArrowRight size={17} /></button>
              </div>}
              {voice.message && <p className="wt-device-message" role="status">{voice.message}</p>}
            </div>
          </>}
        </div>
      </div>
      <footer className="wt-footer"><span><span className="wt-live-dot" /> {saveMessage || (session ? "Your place in the story is saved on this device" : "Three places. Useful phrases. Your own pace.")}</span><button onClick={openPhrasebook}>Open phrasebook <BookOpen size={13} /></button></footer>
    </section>
  );
}
function Phrase({ native, english, romanization, locale }: { native: string; english: string; romanization?: string; locale: string }) {
  return <div className="wt-phrase"><strong lang={locale}>{native}</strong>{romanization && <em>{romanization}</em>}<span>{english}</span></div>;
}
function JourneyResult({ session, onRestart, onLeave, onLanguage, heading }: {session: TutorSession; heading: React.RefObject<HTMLHeadingElement>; onRestart: (d: "guided" | "recall") => void; onLeave: () => void; onLanguage: () => void}) {
  const recalled = new Set(session.answers.filter(a => a.correct && a.unaided).map(a => a.conceptId));
  const total = new Set(session.steps.map(s => s.conceptId)).size;
  return <div className="wt-result" data-testid="tutor-summary">
    <span className="wt-eyebrow"><Sparkles size={14} /> Evening complete</span>
    <h2 ref={heading} tabIndex={-1}>{recalled.size} phrases found<br />from memory.</h2>
    <p>You practiced {total} phrases across three places. A phrase recalled today is a beginning; another evening helps it stay.</p>
    <div className="wt-memory-collection">{Array.from(new Map(session.steps.map(s => [s.conceptId, s])).values()).map(s => <div key={s.conceptId} className={recalled.has(s.conceptId) ? "remembered" : "practice"}><span>{recalled.has(s.conceptId) ? <Check size={14} /> : <RotateCcw size={14} />}{s.english}</span><b>{s.native}</b></div>)}</div>
    <button className="wt-primary" onClick={() => onRestart("recall")}>Next evening · recall mode <ArrowRight size={17} /></button>
    <div className="wt-result-links"><button onClick={onLanguage}>Keep learning</button><button onClick={onLeave}>Return to the world</button></div>
  </div>;
}
