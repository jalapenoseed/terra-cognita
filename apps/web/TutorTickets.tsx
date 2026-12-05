import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, Coffee, Moon, RotateCcw, TrainFront, Volume2 } from "lucide-react";
import type { TutorScene, TutorSession } from "../../packages/expedition-tutor/model";
import "./tutor-tickets.css";

const stops = [
  { id: "station", label: "Station", serial: "01", icon: TrainFront },
  { id: "cafe", label: "Café", serial: "02", icon: Coffee },
  { id: "evening", label: "Evening", serial: "03", icon: Moon },
] as const;

export default function TutorTickets({ session, locale, onHear }: {
  session: TutorSession;
  locale: string;
  onHear: (value: string) => void;
}) {
  const [selected, setSelected] = useState<TutorScene>("station");
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();
  const concepts = Array.from(new Map(session.steps.map((step) => [step.conceptId, step])).values());
  const recalled = new Set(session.answers.filter((answer) => answer.correct && answer.unaided).map((answer) => answer.conceptId));
  const activeStop = stops.find((stop) => stop.id === selected)!;
  const cards = concepts.filter((step) => step.scene === selected);
  const recalledHere = cards.filter((step) => recalled.has(step.conceptId)).length;

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % stops.length;
    else if (event.key === "ArrowLeft") next = (index + stops.length - 1) % stops.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stops.length - 1;
    else return;
    event.preventDefault();
    setSelected(stops[next].id);
    tabs.current[next]?.focus();
  }

  return <section className="tutor-tickets" aria-label="Your collected phrase tickets">
    <p className="tt-instruction">Choose a stop. Tap a ticket to recall its phrase, then flip it.</p>
    <div className="tt-tabs" role="tablist" aria-label="Collected stops">
      {stops.map((stop, index) => {
        const Icon = stop.icon;
        return <button key={stop.id} type="button" role="tab" id={`${uid}-tab-${stop.id}`}
          aria-controls={`${uid}-panel-${stop.id}`} aria-selected={selected === stop.id}
          tabIndex={selected === stop.id ? 0 : -1} ref={(node) => { tabs.current[index] = node; }}
          onClick={() => setSelected(stop.id)} onKeyDown={(event) => navigateTabs(event, index)}>
          <Icon size={17} aria-hidden="true" /><span>{stop.label}</span>
        </button>;
      })}
    </div>
    {stops.filter((stop) => stop.id !== selected).map((stop) => <div key={stop.id} hidden role="tabpanel" id={`${uid}-panel-${stop.id}`} aria-labelledby={`${uid}-tab-${stop.id}`} />)}
    <div className={`tt-stack tt-${selected}`} role="tabpanel" id={`${uid}-panel-${selected}`}
      aria-labelledby={`${uid}-tab-${selected}`}>
      <div className="tt-sheet">
        <div className="tt-sheet-heading"><span>Terra Cognita <b>/{activeStop.serial}</b></span><small>{recalledHere}/{cards.length} recalled</small></div>
        {cards.map((step, index) => {
          const isFlipped = !!flipped[step.conceptId];
          const remembered = recalled.has(step.conceptId);
          return <article className={`tt-stub ${remembered ? "tt-recalled" : "tt-practiced"}`} key={step.conceptId}>
            <div className="tt-stub-rail" aria-hidden="true"><span>{activeStop.serial}—{String(index + 1).padStart(2, "0")}</span><i /></div>
            <div className="tt-stub-body">
              <button className="tt-flip" type="button" aria-pressed={isFlipped}
                aria-label={`${isFlipped ? "Show English" : "Reveal phrase"}: ${step.english}`}
                onClick={() => setFlipped((previous) => ({ ...previous, [step.conceptId]: !previous[step.conceptId] }))}>
                <span className="tt-face-label">{isFlipped ? "Your travel phrase" : "Bring the words back"}<RotateCcw size={12} aria-hidden="true" /></span>
                <strong lang={isFlipped ? locale : "en"}>{isFlipped ? step.native : step.english}</strong>
                {isFlipped && step.romanization && <em lang={`${session.code}-Latn`}>{step.romanization}</em>}
              </button>
              <div className="tt-stub-footer">
                <span className="tt-proof">{remembered ? <Check size={13} aria-hidden="true" /> : <RotateCcw size={13} aria-hidden="true" />}{remembered ? "Recalled" : "Practiced"}</span>
                <button type="button" className="tt-hear" onClick={() => onHear(step.native)} aria-label={`Hear phrase: ${step.english}`}><Volume2 size={15} aria-hidden="true" /> Hear</button>
              </div>
            </div>
          </article>;
        })}
      </div>
    </div>
  </section>;
}
