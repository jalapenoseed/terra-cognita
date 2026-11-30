import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  RotateCcw,
  X,
} from "lucide-react";
import type { Country } from "./types";
import { fieldCards, type FieldCard } from "../../packages/quiz-engine/field";
import { geoEquirectangular, geoPath } from "d3-geo";
import { sphericalGeometry } from "../../packages/map-engine/geometry";
import "./field-exercise.css";

const projection = geoEquirectangular()
  .translate([180, 88])
  .scale(1 / (Math.PI / 180));
const path = geoPath(projection).digits(1);
const cachedWorld = new WeakMap<Country[], string>();
function Locator({
  countries,
  place,
  card,
  reveal,
  onPick,
}: {
  countries: Country[];
  place: Country;
  card?: FieldCard;
  reveal?: boolean;
  onPick?: (label: string) => void;
}) {
  const outline = useMemo(() => {
    const cached = cachedWorld.get(countries);
    if (cached) return cached;
    const d = countries
      .flatMap((c) => (c.geometry ? [path(sphericalGeometry(c.geometry))] : []))
      .join("");
    cachedWorld.set(countries, d);
    return d;
  }, [countries]);
  const pins = card?.pins ?? [
    { point: place.center, label: "", name: place.name },
  ];
  return (
    <svg
      className="fx-world"
      viewBox="-3 -4 366 186"
      role={onPick ? "group" : "img"}
      aria-label={
        card
          ? "World map with answer pins. Select a pin on the map or choose its coordinates below."
          : "World map highlighting " + place.name
      }
    >
      <defs>
        <pattern
          id="fx-grid"
          width="30"
          height="30"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 30V0H30"
            fill="none"
            stroke="#adc9bb"
            opacity=".22"
            strokeWidth=".7"
          />
        </pattern>
      </defs>
      <rect x="-3" y="-4" width="366" height="186" fill="#254e51" />
      <path d={outline} fill="#b7bda4" stroke="#5c7269" strokeWidth=".32" />
      <rect x="-3" y="-4" width="366" height="186" fill="url(#fx-grid)" />
      {pins.map((p) => {
        const [x, y] = projection(p.point)!;
        const active = (!card || reveal) && p.name === place.name;
        const interactive = Boolean(onPick && p.label);
        const selectPin = () => { if (!reveal) onPick?.(p.label); };
        return (
          <g
            key={p.name}
            transform={"translate(" + x + " " + y + ")"}
            role={interactive ? "button" : undefined}
            tabIndex={interactive && !reveal ? 0 : undefined}
            aria-label={interactive ? "Map pin " + p.label + ", " + coords(p.point) : undefined}
            aria-disabled={interactive ? Boolean(reveal) : undefined}
            onClick={interactive ? selectPin : undefined}
            onKeyDown={interactive ? event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectPin();
              }
            } : undefined}
          >
            {interactive && <circle className="fx-pin-target" r="18" fill="transparent" />}
            <circle
              r={p.label ? 7 : 6}
              fill={active ? "#f1cd81" : "#183a3d"}
              stroke="#f7ead0"
              strokeWidth="1.4"
            />
            {p.label && (
              <text
                y="3"
                textAnchor="middle"
                fill={active ? "#193a39" : "#fff6db"}
                fontSize="8.5"
                fontWeight="700"
              >
                {p.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
const coords = ([lon, lat]: number[]) =>
  Math.abs(lat).toFixed(1) +
  "°" +
  (lat < 0 ? "S" : "N") +
  " · " +
  Math.abs(lon).toFixed(1) +
  "°" +
  (lon < 0 ? "W" : "E");

export default function FieldExercise({
  country,
  countries,
  onAnswer,
  onComplete,
  onReturn,
}: {
  country: Country;
  countries: Country[];
  onAnswer: (key: string, correct: boolean) => void;
  onComplete: (score: number) => void;
  onReturn: () => void;
}) {
  const cards = useMemo(
    () => fieldCards(country, countries),
    [country, countries],
  );
  const [mode, setMode] = useState<"study" | "play" | "done">("study"),
    [order, setOrder] = useState<number[]>([]),
    [step, setStep] = useState(0),
    [picked, pick] = useState<string | null>(null),
    [missed, setMissed] = useState<number[]>([]),
    [score, setScore] = useState(0),
    [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (mode !== "study") {
      heading.current?.focus({ preventScroll: true });
      heading.current
        ?.closest("[role=dialog]")
        ?.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [mode, step]);
  const start = (indexes: number[], retry: boolean) => {
    setOrder(indexes);
    setStep(0);
    pick(null);
    setScore(0);
    setMissed([]);
    setReview(retry);
    setMode("play");
  };
  const card = cards[order[step]];
  function choose(answer: string) {
    if (picked !== null) return;
    const correct = answer === card.answer;
    pick(answer);
    if (correct) setScore(score + 1);
    else setMissed([...missed, order[step]]);
    if (!review) onAnswer("geo:" + card.kind + ":" + country.id, correct);
  }
  function next() {
    if (step + 1 === order.length) {
      if (!review) onComplete(score);
      setMode("done");
    } else {
      setStep(step + 1);
      pick(null);
    }
  }
  return (
    <div className="field-exercise">
      <header className="fx-top">
        <MapPin size={15} />
        <span>{country.name} / Field check</span>
      </header>
      {mode === "study" ? (
        <>
          <h2>Study the map</h2>
          <Locator place={country} countries={countries} />
          <ul className="fx-notes">
            {cards.map((c) => (
              <li key={c.kind}>
                <small>{c.topic}</small>
                <p>{c.fact}</p>
              </li>
            ))}
          </ul>
          <button
            className="primary"
            onClick={() =>
              start(
                cards.map((_, i) => i),
                false,
              )
            }
          >
            Begin field check <ArrowRight size={16} />
          </button>
          <small className="fx-count">{cards.length} questions · Untimed</small>
        </>
      ) : mode === "done" ? (
        <>
          <h2 tabIndex={-1} ref={heading}>
            Field check complete
          </h2>
          <strong className="fx-score">
            {score} <span>/ {order.length}</span>
          </strong>
          <p>
            {missed.length
              ? "Revisit the facts you missed while the map is fresh."
              : "You recalled every fact in this round."}
          </p>
          {missed.length > 0 && (
            <button className="primary" onClick={() => start(missed, true)}>
              <RotateCcw size={16} /> Review missed facts
            </button>
          )}
          <button className="secondary" onClick={onReturn}>
            <ArrowLeft size={16} /> Back to field guide
          </button>
        </>
      ) : (
        <>
          <div
            className="fx-progress"
            aria-label={"Question " + (step + 1) + " of " + order.length}
          >
            {order.map((id, i) => (
              <span key={id} className={i <= step ? "filled" : ""} />
            ))}
          </div>
          <small className="fx-count">
            {review ? "Review" : "Recall"} · {step + 1} of {order.length} ·{" "}
            {card.topic}
          </small>
          <h2 tabIndex={-1} ref={heading}>
            {card.prompt}
          </h2>
          {card.pins && (
            <Locator
              countries={countries}
              place={country}
              card={card}
              onPick={choose}
              reveal={picked !== null}
            />
          )}
          <div className={"fx-answers" + (card.pins ? " fx-pins" : "")}>
            {card.options.map((a) => {
              const pin = card.pins?.find((p) => p.label === a);
              return (
                <button
                  key={a}
                  disabled={picked !== null}
                  className={
                    picked !== null && a === card.answer
                      ? "right"
                      : picked === a
                        ? "miss"
                        : ""
                  }
                  onClick={() => choose(a)}
                >
                  <span>{pin ? "Pin " + a : a}</span>
                  {pin && <small>{coords(pin.point)}</small>}
                  {picked !== null && a === card.answer ? (
                    <Check size={15} />
                  ) : picked === a ? (
                    <X size={15} />
                  ) : null}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="fx-feedback" role="status">
              <b>
                {picked === card.answer
                  ? "Correct."
                  : card.pins
                    ? "Look for pin " + card.answer + "."
                    : "The answer is " + card.answer + "."}
              </b>{" "}
              {card.fact}
              <button className="primary" onClick={next}>
                {step + 1 === order.length ? "See field result" : "Next fact"}{" "}
                <ArrowRight size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
