import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, ChevronDown, Droplets, ExternalLink, Layers, Map, Mountain, Route, RotateCcw } from "lucide-react";
import cases from "../../content/bolivia-investigations.json";
import { seeded, shuffled } from "../../packages/quiz-engine";
import BasinGauge from "./BasinGauge";
import BoliviaRelief from "./BoliviaRelief";
import "./bolivia-fieldwork.css";

const chapters = [
  { id: "water", title: "Where the water goes", icon: Droplets, blurb: "Follow water from the Altiplano into salt flats and floodplains." },
  { id: "power", title: "Who held power?", icon: Mountain, blurb: "Weigh the evidence left by cities, governments and empires." },
  { id: "exchange", title: "What moved the economy?", icon: Route, blurb: "Trace the links between resources, labor and trade." },
];
type Attempt = { chapter: string; ids: string[]; picks: number[]; position: number; seed: number; review: boolean };
type Notebook = { best: Record<string, number>; attempt: Attempt | null };
const storageKey = "terra-cognita.bolivia-fieldwork.v1";
const byId = new globalThis.Map(cases.map(item => [item.id, item]));
function restore(): Notebook {
  const empty: Notebook = { best: {}, attempt: null };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (!saved) return empty;
    for (const { id } of chapters) if (Number.isInteger(saved.best?.[id])) empty.best[id] = saved.best[id];
    const a = saved.attempt as Attempt | null;
    if (a && Array.isArray(a.ids) && a.ids.length && a.ids.every(id => byId.get(id)?.chapter === a.chapter)
        && Array.isArray(a.picks) && Number.isInteger(a.position) && a.position >= 0 && a.position <= a.ids.length
        && a.picks.length >= a.position && a.picks.length <= Math.min(a.ids.length, a.position + 1)
        && a.picks.every((v, i) => Number.isInteger(v) && v >= 0 && v < byId.get(a.ids[i])!.choices.length)
        && Number.isFinite(a.seed)) empty.attempt = a;
  } catch { /* Storage is optional. */ }
  return empty;
}

export default function BoliviaFieldwork({ onAnswer, onComplete }: {
  onAnswer: (key: string, correct: boolean) => void;
  onComplete: (score: number) => void;
}) {
  const [book, setBook] = useState(restore);
  const [site, setSite] = useState<string>();
  const [showMap, setShowMap] = useState(false);
  const chapterList = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const a = book.attempt;
  const chapter = chapters.find(c => c.id === a?.chapter);
  const card = a && byId.get(a.ids[a.position]);
  const picked = a?.picks[a.position];
  const missed = a?.ids.filter((id, i) => a.picks[i] !== byId.get(id)!.answer) ?? [];
  const choices = useMemo(() => a && card ? shuffled(card.choices.map((_, i) => i), seeded(a.seed + a.position)) : [], [a?.seed, a?.position, card]);
  function save(next: Notebook) {
    setBook(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep playing in memory. */ }
  }
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('[role="dialog"]')?.scrollTo(0, 0);
  }, [a?.chapter, a?.position, a?.seed]);
  function start(id: string, reviewIds?: string[]) {
    const ids = reviewIds || cases.filter(item => item.chapter === id).map(item => item.id);
    setShowMap(false); setSite(undefined);
    save({ ...book, attempt: { chapter: id, ids, picks: [], position: 0, seed: Math.floor(Math.random() * 0x7fffffff), review: !!reviewIds } });
  }
  function choose(i: number) {
    if (!a || !card || picked !== undefined) return;
    save({ ...book, attempt: { ...a, picks: [...a.picks, i] } });
    if (!a.review) onAnswer("geo:" + card.id + ":BOL", i === card.answer);
  }
  function next() {
    if (!a || picked === undefined) return;
    const position = a.position + 1;
    const best = { ...book.best };
    if (position === a.ids.length && !a.review) {
      const score = a.ids.length - missed.length;
      best[a.chapter] = Math.max(best[a.chapter] || 0, score);
      onComplete(score);
    }
    setShowMap(false); setSite(undefined);
    save({ best, attempt: { ...a, position } });
  }
  function overview() { setSite(undefined); setShowMap(false); save({ ...book, attempt: null }); }
  return <section className="bf" aria-label="Bolivia fieldwork">
    <header className="bf-mast"><Compass size={17} /> Field atlas <span>/</span> Bolivia</header>
    {!a ? <>
      <h2 tabIndex={-1} ref={heading}>Bolivia in relief</h2>
      <button className="bf-jump" onClick={() => { chapterList.current?.focus({ preventScroll: true }); chapterList.current?.scrollIntoView({ block: "start" }); }}>Choose an investigation <ChevronDown size={16}/></button>
      <BoliviaRelief selected={site} onSelect={setSite} />
      <h3 ref={chapterList} tabIndex={-1}>Investigations</h3>
      <div className="bf-chapters">{chapters.map(({ id, title, icon: Icon, blurb }) => <button key={id} onClick={() => start(id)}>
        <Icon aria-hidden="true" /><span><strong>{title}</strong><small>{blurb}</small>{book.best[id] !== undefined && <em>Personal best · {book.best[id]} / {cases.filter(c => c.chapter === id).length}</em>}</span><ArrowRight size={18} />
      </button>)}</div>
    </> : card && chapter ? <>
      <div className="bf-track"><span>{chapter.title}{a.review ? " · Review" : ""}</span><b>{a.position + 1} / {a.ids.length}</b></div>
      <progress aria-label="Investigation progress" value={a.position + 1} max={a.ids.length}/>
      <div className="bf-topic"><Layers size={15}/>{card.topic}</div>
      <h2 className="bf-question" tabIndex={-1} ref={heading}>{card.question}</h2>
      <button className="bf-map-toggle" onClick={() => setShowMap(!showMap)} aria-expanded={showMap}><Map size={16}/>{showMap ? "Fold map" : "Consult field map"}</button>
      {showMap && <BoliviaRelief key={picked === undefined ? "survey" : "finding"} initialLayer={card.id === "outlet" ? "rivers" : "relief"} selected={site} onSelect={setSite} />}
      {card.id === "shoreline" && <BasinGauge />}
      <div className="bf-options" role="group" aria-label="Choose an interpretation">{choices.map((i, row) => <button key={i} disabled={picked !== undefined}
          data-result={picked === undefined ? undefined : i === card.answer ? "correct" : i === picked ? "miss" : undefined}
          onClick={() => choose(i)}><b>{String.fromCharCode(65 + row)}</b><span>{card.choices[i]}</span></button>)}</div>
      {picked !== undefined && <div className="bf-finding" role="status"><strong>{picked === card.answer ? "That fits the evidence." : "Look at the evidence again."}</strong>
        <p>{card.explanation}</p>
        <button className="bf-map-toggle" onClick={() => { setSite(card.site); setShowMap(true); requestAnimationFrame(() => document.querySelector(".bf .bf-map-toggle")?.scrollIntoView({ block: "start" })); }}><Map size={15}/> Locate this case</button><a href={card.url} target="_blank" rel="noreferrer">{card.source} <ExternalLink size={13}/></a>
        <button className="bf-next" onClick={next}>{a.position + 1 === a.ids.length ? "Finish investigation" : "Next question"} <ArrowRight size={16}/></button>
      </div>}
      <button className="bf-back" onClick={overview}><ArrowLeft size={14}/> Leave investigation</button>
    </> : <>
      <div className="bf-topic"><Check size={16}/> Investigation complete</div>
      <h2 ref={heading} tabIndex={-1}>{chapter?.title}</h2>
      <p className="bf-score">{a.ids.length - missed.length} <span>/ {a.ids.length} correct {a.review ? "on review" : "on the first try"}</span></p>
      {missed.length > 0 && <button className="bf-next" onClick={() => start(a.chapter, missed)}><RotateCcw size={16}/> Revisit missed questions ({missed.length})</button>}
      <button className="bf-back" onClick={overview}><ArrowLeft size={16}/> Back to investigations</button>
    </>}
  </section>;
}
