import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ExternalLink, Layers, RotateCcw, X } from "lucide-react";
import cases from "../../content/history-evidence.json";
import { shuffled } from "../../packages/quiz-engine";

type Case = typeof cases[number];
type Run = { file: Case; order: number[]; options: number[][]; position: number; picks: number[]; review: boolean };

function start(file: Case, order = file.questions.map((_, i) => i), review = false): Run {
  return { file, order, options: order.map(i => shuffled(file.questions[i].answers.map((_, a) => a))), position: 0, picks: [], review };
}

export default function HistoryEvidence({ iso }: { iso: string }) {
  const [run, setRun] = useState<Run | null>(null);
  const [returnTo, setReturnTo] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const caseButtons = useRef(new Map<string, HTMLButtonElement>());
  const preferred = cases.find(file => file.iso === iso);
  const files = preferred ? [preferred, ...cases.filter(file => file !== preferred)] : cases;
  const file = run?.file;
  const done = !!run && run.position >= run.order.length;
  const trial = run && !done ? run.file.questions[run.order[run.position]] : null;
  const pick = run?.picks[run.position];
  useEffect(() => {
    if (run) heading.current?.focus({ preventScroll: false });
    else if (returnTo) caseButtons.current.get(returnTo)?.focus({ preventScroll: true });
  }, [file, run?.position, run?.review, returnTo]);

  function leave() {
    setReturnTo(file?.id ?? "");
    setRun(null);
  }
  const missed = run?.order.filter((index, pos) => run.picks[pos] !== run.file.questions[index].correct) ?? [];

  return <section className="hr-evidence" aria-label="History investigations">
    <div className="hr-lab-heading"><Layers size={16} aria-hidden="true" /> Evidence room</div>
    {!run ? <>
      <h3>Read the evidence</h3>
      <p>Can the surviving evidence support the claim? Open a case and weigh the records.</p>
      <div className="hr-case-list">{files.map(f => <button type="button" key={f.id} ref={el => { if (el) caseButtons.current.set(f.id, el); else caseButtons.current.delete(f.id); }} onClick={() => setRun(start(f))}>
        <span><small>{f.country} · {f.place}</small><strong>{f.title}</strong></span><ArrowRight size={18} aria-hidden="true" />
      </button>)}</div>
    </> : done ? <>
      <h3 ref={heading} tabIndex={-1}>{run.file.title}</h3>
      <p className="hr-final-score">{run.order.length - missed.length} / {run.order.length} findings supported{run.review ? " in review" : " on your first pass"}.</p>
      {missed.length > 0 && <button className="hr-next" type="button" onClick={() => setRun(start(run.file, missed, true))}><RotateCcw size={16} /> Revisit missed evidence</button>}
      <button type="button" className="hr-shelf" onClick={leave}>Return to cases</button>
    </> : trial && <>
      <div className="hr-trial-meta"><span>{run.file.place} · {run.file.period}</span><span>{run.review ? "Review " : ""}{run.position + 1} / {run.order.length}</span></div>
      <h3 ref={heading} tabIndex={-1}>{trial.prompt}</h3>
      <div className="hr-exhibits" aria-label="Evidence records">
        {trial.exhibits.map(i => {
          const exhibit = run.file.exhibits[i];
          return <article key={i}>
            <h4>{exhibit.label}</h4><p>{exhibit.text}</p>
            <a href={exhibit.url} target="_blank" rel="noreferrer">{exhibit.source} <ExternalLink size={11} aria-hidden="true" /></a>
          </article>;
        })}
      </div>
      <div className="hr-claims" role="group" aria-label="Choose a finding">
        {run.options[run.position].map(i => <button type="button" key={i} disabled={pick !== undefined}
          data-mark={pick === undefined ? undefined : i === trial.correct ? "right" : pick === i ? "miss" : undefined}
          onClick={() => setRun(prev => prev && prev.picks.length === prev.position ? {...prev, picks: [...prev.picks, i]} : prev)}>
          {trial.answers[i]}{pick !== undefined && i === trial.correct ? <Check size={17} aria-label="Supported" /> : pick === i ? <X size={17} aria-label="Reconsider" /> : null}
        </button>)}
      </div>
      {pick !== undefined && <div className="hr-verdict">
        <div role="status"><strong>{pick === trial.correct ? "Supported by the evidence" : "Reconsider the evidence"}</strong>
          {pick !== trial.correct && <p>{trial.feedback[pick]}</p>}<p>{trial.why}</p></div>
        <button type="button" className="hr-next" onClick={() => setRun({...run, position: run.position + 1})}>{run.position + 1 === run.order.length ? "Close case" : "Next finding"} <ArrowRight size={16} /></button>
      </div>}
      <button type="button" className="hr-shelf" onClick={leave}>Return to cases</button>
    </>}
  </section>;
}
