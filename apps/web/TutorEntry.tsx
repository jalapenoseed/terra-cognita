import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Ticket } from "lucide-react";
import type { Country, Pack } from "./types";
import { languageNames } from "./types";
import WorldTutor from "./WorldTutor";
import "./tutor-entry.css";

const loaders = import.meta.glob<Pack>("../../content/lingua/??.json", { import: "default" });
type Props = {
  country: Country;
  mastery?: Record<string, number | {right: number; due?: number}>;
  reducedMotion: boolean;
  soundEnabled: boolean;
  onSoundChange: (enabled: boolean) => void;
  onRecord: (key: string, correct: boolean) => void;
  onLeave: () => void;
  onDossier: () => void;
  onLanguage: (code: string) => void;
  onCue: (cue: "correct" | "miss" | "stamp" | "travel") => void;
};
export default function TutorEntry(props: Props) {
  const choices = props.country.languages.filter(code => Object.hasOwn(languageNames, code));
  const [code, setCode] = useState(choices.length === 1 ? choices[0] : "");
  const [pack, setPack] = useState<Pack | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setPack(null);
    setFailed(false);
    if (code) loaders["../../content/lingua/" + code + ".json"]?.()
      .then(p => { if (active) setPack(p); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [code, attempt]);
  if (!code || !pack) return <div className="tutor-arrival">
    <div className="tutor-departure"><span><Ticket size={19} /> {props.country.id}</span>
    <h1>{props.country.name}</h1>
    {!choices.length ? <p>A local story is still being written for this place. Explore its field guide in the meantime.</p> : !code ? <>
      <p>Which language will you use tonight?</p>
      {choices.map(c => <button key={c} onClick={() => setCode(c)}>{languageNames[c]} <ArrowRight size={17} /></button>)}
    </> : <p role="status">{failed ? "Your story could not open." : "Lighting the streets…"}</p>}
    {failed && <button onClick={() => retry(n => n + 1)}>Try again</button>}
    <button className="tutor-back" onClick={props.onLeave}><ArrowLeft size={16} /> Back to map</button></div>
  </div>;
  return <WorldTutor {...props} pack={pack} onLanguage={() => props.onLanguage(code)} />;
}
