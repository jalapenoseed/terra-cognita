import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  ExternalLink,
  MapPin,
} from "lucide-react";
import trips from "../../content/fieldtrips.json";
import history from "../../content/history.json";
import relief from "../../assets/world-relief.webp?url";
import type { Country, HistoryEvent, Pair } from "./types";
import "./field-trips.css";

type Trip = (typeof trips)[number];
type Attempt = {
  index: number;
  phase: "read" | "recall" | "done";
  answers: (number | null)[];
};
type Passport = { active: string | null; attempts: Record<string, Attempt> };

const events = new Map<string, HistoryEvent>(
  history.map((event) => [event.id, event]),
);
const storageKey = "terra-cognita-field-trips-v1";
const empty = (): Passport => ({ active: null, attempts: {} });
const fresh = (trip: Trip): Attempt => ({
  index: 0,
  phase: "read",
  answers: trip.stops.map(() => null),
});

function readPassport(): Passport {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "null");
    const book = empty();
    if (!data || typeof data.attempts !== "object" || !data.attempts)
      return book;
    for (const trip of trips) {
      const a = data.attempts[trip.id];
      if (
        !a ||
        !Number.isInteger(a.index) ||
        a.index < 0 ||
        a.index >= trip.stops.length
      )
        continue;
      if (
        !["read", "recall", "done"].includes(a.phase) ||
        !Array.isArray(a.answers) ||
        a.answers.length !== trip.stops.length
      )
        continue;
      if (
        !a.answers.every(
          (v: unknown, i: number) =>
            v === null ||
            (typeof v === "number" &&
              Number.isInteger(v) &&
              v >= 0 &&
              v < trip.stops[i].choices.length),
        )
      )
        continue;
      if (a.answers.slice(0, a.index).some((v: unknown) => v === null))
        continue;
      if (a.phase === "done" && a.answers.some((v: unknown) => v === null))
        continue;
      book.attempts[trip.id] = a;
    }
    if (typeof data.active === "string" && book.attempts[data.active])
      book.active = data.active;
    return book;
  } catch {
    return empty();
  }
}

function save(book: Passport) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(book));
  } catch {
    /* The trip still works when browser storage is unavailable. */
  }
}

/** Three-stop diagram of the itinerary. It does not describe historical travel routes. */
function ItineraryMap({
  places,
  active,
}: {
  places: HistoryEvent[];
  active?: number;
}) {
  const id = useId().replace(/:/g, "");
  // Rotate the equirectangular sheet into the smallest longitudinal window containing all stops.
  const angles = places.map((e) => (e.lon + 360) % 360).sort((a, b) => a - b);
  let start = angles[0],
    maxGap = -1;
  angles.forEach((lon, i) => {
    const next =
      angles[(i + 1) % angles.length] + (i === angles.length - 1 ? 360 : 0);
    if (next - lon > maxGap) {
      maxGap = next - lon;
      start = next % 360;
    }
  });
  const points = places.map((e) => {
    const lon = (e.lon + 360) % 360;
    return [lon < start ? lon + 360 : lon, 90 - e.lat];
  });
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const width = Math.max(
    65,
    Math.max(...xs) - Math.min(...xs) + 28,
    (Math.max(...ys) - Math.min(...ys) + 14) * 1.68,
  );
  const height = width / 1.68;
  const left = (Math.min(...xs) + Math.max(...xs) - width) / 2;
  const top = (Math.min(...ys) + Math.max(...ys) - height) / 2;
  const dot = width * 0.023;
  return (
    <svg
      aria-hidden="true"
      className="trip-map-art"
      viewBox={`${left} ${top} ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern
          id={id}
          x="-180"
          y="0"
          width="360"
          height="180"
          patternUnits="userSpaceOnUse"
          viewBox="0 0 360 180"
        >
          <image
            href={relief}
            width="360"
            height="180"
            preserveAspectRatio="none"
          />
        </pattern>
      </defs>
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        fill={`url(#${id})`}
      />
      <polyline
        points={points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="#243d39"
        strokeWidth={width * 0.012}
        strokeLinejoin="round"
      />
      <polyline
        points={points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="#f5d99a"
        strokeWidth={width * 0.0055}
        strokeDasharray={`${dot * 1.4} ${dot * 0.8}`}
      />
      {points.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={active === i ? dot * 1.7 : dot}
          fill={active === i ? "#ffe0a3" : "#f8eaca"}
          stroke="#254c43"
          strokeWidth={dot * 0.55}
        />
      ))}
    </svg>
  );
}

type Props = {
  countries: Country[];
  onFocus: (country: Country, point: Pair, label: string) => void;
  onAnswer: (key: string, ok: boolean) => void;
  onFinish: (score: number) => void;
  onOpenGuide: (country: Country) => void;
};

export default function FieldTrips({
  countries,
  onFocus,
  onAnswer,
  onFinish,
  onOpenGuide,
}: Props) {
  const [book, setBook] = useState<Passport>(readPassport);
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const focus = useRef(onFocus);
  focus.current = onFocus;
  const countryIndex = new Map(
    countries.map((country) => [country.iso2, country]),
  );
  const trip = trips.find((t) => t.id === book.active);
  const attempt = trip && book.attempts[trip.id];
  const stop = trip && attempt ? trip.stops[attempt.index] : null;
  const site = stop && events.get(stop.event);
  const place = site && countryIndex.get(site.country);
  const countryId = place?.id;
  const siteId = site?.id;
  const ended = attempt?.phase === "done";

  useEffect(() => {
    if (site && place && !ended)
      focus.current(place, [site.lon, site.lat], site.place);
  }, [siteId, countryId, ended]);

  useEffect(() => {
    root.current?.scrollTo(0, 0);
    if (shouldFocusHeading.current)
      heading.current?.focus({ preventScroll: true });
  }, [book.active, attempt?.index, attempt?.phase]);

  function change(next: Passport, move = true) {
    shouldFocusHeading.current = move;
    save(next);
    setBook(next);
  }
  function start(t: Trip) {
    const previous = book.attempts[t.id];
    change({
      active: t.id,
      attempts: {
        ...book.attempts,
        [t.id]: previous && previous.phase !== "done" ? previous : fresh(t),
      },
    });
  }
  function update(patch: Partial<Attempt>, move = true) {
    if (trip && attempt)
      change(
        {
          ...book,
          attempts: { ...book.attempts, [trip.id]: { ...attempt, ...patch } },
        },
        move,
      );
  }
  function showList() {
    change({ ...book, active: null });
  }
  const placesFor = (t: Trip) => t.stops.map((s) => events.get(s.event)!);
  const trailFor = (t: Trip) =>
    placesFor(t)
      .map((e) => countryIndex.get(e.country)?.name || e.place)
      .join(" · ");

  if (!trip || !attempt || !site || !stop || !place)
    return (
      <section
        ref={root}
        className="trip-panel trip-list"
        aria-labelledby="trip-title"
      >
        <h2 id="trip-title" ref={heading} tabIndex={-1}>
          Field trips
        </h2>
        <p className="trip-intro">
          Travel to three sites on the map and test what you remember at each
          stop.
        </p>
        <div className="trip-routes">
          {trips.map((t) => {
            const a = book.attempts[t.id],
              action = !a ? "Start" : a.phase === "done" ? "Replay" : "Resume";
            return (
              <button
                key={t.id}
                className="trip-route"
                onClick={() => start(t)}
                aria-label={action + " " + t.title}
              >
                <span className="trip-thumb">
                  <ItineraryMap places={placesFor(t)} />
                </span>
                <span className="trip-route-copy">
                  <strong>{t.title}</strong>
                  <small>{trailFor(t)}</small>
                  <em>{t.intro}</em>
                  <span>
                    {action}
                    {action === "Resume"
                      ? " · stop " + (a.index + 1) + " of 3"
                      : " trip"}{" "}
                    <ArrowRight size={14} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );

  const answer = attempt.answers[attempt.index];
  const score = attempt.answers.reduce<number>(
    (n, a, i) => n + Number(a === trip.stops[i].answer),
    0,
  );
  function submitAnswer(choice: number) {
    if (answer !== null || !trip || !stop || !attempt) return;
    const answers = [...attempt.answers];
    answers[attempt.index] = choice;
    update({ answers }, false);
    onAnswer("trip:" + trip.id + ":" + stop.event, choice === stop.answer);
  }
  function advance() {
    if (!trip || !attempt || answer === null) return;
    if (attempt.index === trip.stops.length - 1) {
      update({ phase: "done" });
      onFinish(score);
    } else update({ index: attempt.index + 1, phase: "read" });
  }
  return (
    <section
      ref={root}
      className="trip-panel trip-reader"
      aria-labelledby="trip-title"
    >
      <button onClick={showList} className="trip-back">
        <ArrowLeft size={14} /> Field trips
      </button>
      <div className="trip-rubric">
        {trip.title} <span>·</span>{" "}
        {ended
          ? "Complete"
          : `Stop ${attempt.index + 1} of ${trip.stops.length}`}
      </div>
      {ended ? (
        <>
          <h2 id="trip-title" ref={heading} tabIndex={-1}>
            Journey complete
          </h2>
          <p className="trip-summary">
            {score} of {trip.stops.length} recalled on this trip.
          </p>
          <ol className="trip-recap">
            {trip.stops.map((s, i) => (
              <li key={s.event}>
                <span>
                  {attempt.answers[i] === s.answer ? (
                    <Check size={16} />
                  ) : (
                    <Compass size={16} />
                  )}
                </span>
                <div>
                  <strong>{events.get(s.event)?.place}</strong>
                  <small>{s.feedback}</small>
                </div>
              </li>
            ))}
          </ol>
          <button className="trip-primary" onClick={showList}>
            Choose another trip <ArrowRight size={16} />
          </button>
        </>
      ) : attempt.phase === "read" ? (
        <>
          <h2 id="trip-title" ref={heading} tabIndex={-1}>
            {site.place}
          </h2>
          <div className="trip-site">
            <MapPin size={13} />
            {place.name} <span>·</span> {site.date}
          </div>
          <h3 className="trip-story-title">{site.title}</h3>
          <p className="trip-summary">{site.summary}</p>
          <div className="trip-controls">
            <button
              className="trip-primary"
              onClick={() => update({ phase: "recall" })}
            >
              Check recall <ArrowRight size={16} />
            </button>
            <button
              className="trip-secondary"
              onClick={() => onOpenGuide(place)}
            >
              <BookOpen size={15} />
              Country field guide
            </button>
          </div>
          <a
            className="trip-source"
            href={site.source}
            target="_blank"
            rel="noreferrer"
          >
            {site.attribution}
            <ExternalLink size={11} />
          </a>
        </>
      ) : (
        <>
          <h2
            id="trip-title"
            ref={heading}
            tabIndex={-1}
            className="trip-question"
          >
            {stop.question}
          </h2>
          <div className="trip-choices">
            {stop.choices.map((choice, i) => (
              <button
                key={choice}
                disabled={answer !== null}
                onClick={() => submitAnswer(i)}
                className={
                  answer === null
                    ? ""
                    : i === stop.answer
                      ? "trip-right"
                      : i === answer
                        ? "trip-missed"
                        : ""
                }
              >
                {choice}
                {answer !== null && i === stop.answer && <Check size={16} />}
              </button>
            ))}
          </div>
          {answer !== null && (
            <div className="trip-feedback" role="status">
              <p>
                <b>{answer === stop.answer ? "Correct. " : "Review. "}</b>
                {stop.feedback}
              </p>
              <button className="trip-primary" onClick={advance}>
                {attempt.index === trip.stops.length - 1
                  ? "Finish trip"
                  : "Next stop"}{" "}
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
