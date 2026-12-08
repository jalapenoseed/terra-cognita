import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  RotateCcw,
  X,
} from "lucide-react";
import type { Country, Pair } from "./types";
import { fieldCards, type FieldCard } from "../../packages/quiz-engine/field";
import { geoEquirectangular, geoInterpolate, geoPath } from "d3-geo";
import { sphericalGeometry } from "../../packages/map-engine/geometry";
import terrain from "../../assets/earth-terrain.webp?url";
import "./field-exercise.css";

const W = 420, H = 254;
const outlinePath = geoPath(geoEquirectangular().translate([180, 90]).scale(180 / Math.PI)).digits(3);
const cachedWorld = new WeakMap<Country[], string>();
const longitudeFrom = (lon: number, origin: number) => ((lon - origin + 540) % 360) - 180;

function fitChart(points: Pair[], origin: Pair, world: boolean, minWidth: number) {
  if (world) return { lon: 0, lat: 0, sx: W / 360, sy: W / 360 };
  const xs = points.map(p => longitudeFrom(p[0], origin[0]));
  const ys = points.map(p => p[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const bottom = Math.min(...ys), top = Math.max(...ys);
  const lon = (origin[0] + (right + left) / 2 + 540) % 360 - 180;
  const lat = (top + bottom) / 2;
  const aspect = Math.max(0.32, Math.cos(lat * Math.PI / 180));
  const sx = Math.max(W / 360, Math.min(W / Math.max(minWidth, (right-left) * 1.45), (H-72) * aspect / Math.max(1, top-bottom)));
  const sy = sx / aspect;
  const margin = Math.min(90, H / sy / 2);
  return {lon, lat: Math.max(-90 + margin, Math.min(90 - margin, lat)), sx, sy};
}

function Locator({countries, place, card, reveal, onPick}: {
  countries: Country[]; place: Country; card?: FieldCard; reveal?: boolean; onPick?: (label: string) => void;
}) {
  const chartId = useId();
  const [world, setWorld] = useState(false);
  const [labels, setLabels] = useState(true);
  const outline = useMemo(() => {
    let d = cachedWorld.get(countries);
    if (d === undefined) {
      d = countries.map(c => c.geometry ? outlinePath(sphericalGeometry(c.geometry)) : "").join("");
      cachedWorld.set(countries, d);
    }
    return d;
  }, [countries]);
  const selectedOutline = useMemo(() => place.geometry ? outlinePath(sphericalGeometry(place.geometry)) || "" : "", [place]);
  const pins = card?.pins;
  const sites = card?.sites;
  const extent = useMemo(() => {
    if (pins) return pins.map(p => p.point);
    if (sites?.length) return sites.map(s => s.point);
    const g = place.geometry;
    if (!g) return [place.center];
    const rings = g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map(p => p[0]);
    // Frame the mainland near the country's map marker. Distant dependencies can be seen in World.
    const ring = [...rings].sort((a, b) => b.length - a.length).find(r =>
      r.some(([lon,lat]) => Math.abs(longitudeFrom(lon, place.center[0])) < 45 && Math.abs(lat - place.center[1]) < 35));
    return ring?.length ? ring as Pair[] : [place.center];
  }, [place, pins, sites]);
  const view = useMemo(() => fitChart(extent, place.center, world, pins || sites ? 2 : 5), [extent, place, world, pins, sites]);
  const {lon, lat, sx, sy} = view;
  const point = ([x,y]: Pair): Pair => [W/2 + longitudeFrom(x,lon)*sx, H/2 - (y-lat)*sy];
  const left = W/2 - (lon+180)*sx, top = H/2 - (90-lat)*sy;
  const showFocus = !pins || reveal;
  const reference = sites?.length ? sites : place.cities.map(c => ({name:c.name, point:c.center}));
  const markers = (sites ? reference : reference.slice(0, 10)).map(s => ({...s, xy:point(s.point)}));
  const blocked: {x:number,y:number,w:number,h:number}[] = [];
  function label(name:string, xy: Pair, neighbor=false) {
    const [x,y] = xy, w = Math.min(210, 7.2 * name.length + 6);
    if (x < 3 || x > W-3 || y < 6 || y > H-8) return null;
    for (const [dx,dy] of [[7,-5],[7,15],[-w-6,-5],[-w-6,15]]) {
      const box = {x:x+dx,y:y+dy-12,w,h:16};
      if (box.x<2 || box.y<2 || box.x+w>W-3 || box.y+box.h>H-5 || blocked.some(b => b.x<box.x+w && b.x+b.w>box.x && b.y<box.y+box.h && b.y+b.h>box.y)) continue;
      blocked.push(box);
      return <text key={name} className={neighbor ? "fx-border-label" : "fx-place-label"} x={box.x} y={y+dy}>{name}</text>;
    }
    return null;
  }
  const kmPerPixel = 111.195 * Math.cos(lat * Math.PI / 180) / sx;
  const scaleKm = [1,2,5,10,20,50,100,200,500,1000,2000,5000].filter(km => km/kmPerPixel < 85).pop() || 1;
  const scaleWidth = scaleKm/kmPerPixel;
  return <figure className="fx-chart">
    <svg className="fx-world" viewBox={`0 0 ${W} ${H}`} role={pins ? "group" : "img"}
      aria-label={pins ? "Relief map with answer pins. Tap a pin or choose its coordinates below." : "Terrain, borders and mapped settlements around " + place.name}>
      <defs><path id={chartId + "-borders"} d={outline} vectorEffect="non-scaling-stroke"/></defs>
      <rect width={W} height={H} fill="#193845"/>
      {[-1,0,1].filter(k => left + (k+1)*360*sx >= 0 && left + k*360*sx <= W).map(k =>
        <g key={k} transform={`translate(${left + k*360*sx} ${top}) scale(${sx} ${sy})`}>
          <image href={terrain} width="360" height="180" preserveAspectRatio="none"/>
          <use href={"#"+chartId+"-borders"} fill="none" stroke="#434957" strokeOpacity=".73" strokeWidth=".8" vectorEffect="non-scaling-stroke"/>
          {showFocus && <path d={selectedOutline} fill="#cc9b4433" stroke="#6a400d" strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>}
        </g>)}
      {sites?.length === 3 && sites.map((site, i) => {
        const arc = geoInterpolate(site.point, sites[(i + 1) % 3].point);
        const points = Array.from({length: 25}, (_, n) => point(arc(n / 24)));
        const route = points.map(([x,y], j) => ((j === 0 || Math.abs(x - points[j-1][0]) > 180*sx) ? "M" : "L") + x + "," + y).join(" ");
        return <path key={site.name} d={route} fill="none" stroke="#392f55" strokeWidth="1.5" strokeDasharray="4 4"/>;
      })}
      {!pins && !world && <>
        {markers.map(m => <circle key={m.name} cx={m.xy[0]} cy={m.xy[1]} r="3" fill="#fdf4cf" stroke="#17252e" strokeWidth="1.3"/>)}
        {labels && markers.map(m => label(m.name,m.xy))}
        {labels && (!sites || card?.kind === "border-corridor") && countries
          .filter(c => sites ? card?.options.includes(c.name) : place.neighbors.includes(c.id))
          .map(c => label(c.name, point(c.center), true))}
      </>}
      {(!selectedOutline || world) && showFocus && !pins && <circle cx={point(place.center)[0]} cy={point(place.center)[1]} r="4.5" fill="#e6ac52" stroke="#23303b"/>}
      {pins?.map(p => {
        const [x,y] = point(p.point), active = reveal && p.label === card?.answer;
        const select = () => { if (!reveal) onPick?.(p.label); };
        return <g key={p.label} transform={`translate(${x} ${y})`} role="button" tabIndex={reveal ? -1 : 0} aria-disabled={!!reveal}
          aria-label={`Map pin ${p.label}, ${coords(p.point)}`} onClick={select}
          onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select();}}}>
          <circle className="fx-pin-target" r="17" fill="transparent"/>
          <circle r="10" fill={active ? "#d2e6a2" : "#213c47"} stroke="#fff4ca" strokeWidth="1.6"/>
          <text y="4" textAnchor="middle" fontSize="12" fill={active ? "#142d28" : "#fff4ca"} fontWeight="700">{p.label}</text>
        </g>;
      })}
      <g className="fx-scale" transform={`translate(12 ${H-13})`}><rect x="-5" y="-14" width={Math.max(48,scaleWidth+11)} height="24" rx="3"/><text y="-2">{scaleKm.toLocaleString()} km</text><path d={`M0 3v3h${scaleWidth}v-3`}/></g>
      <g transform="translate(400 21)" className="fx-north"><path d="M0 -10L4 1 0 -1 -4 1Z"/><text y="13" textAnchor="middle">N</text></g>
    </svg>
    <figcaption className="fx-chart-controls">
      <button type="button" onClick={()=>setWorld(v=>!v)}>{world ? "Regional map" : "World map"}</button>
      {!pins && !world && <button type="button" aria-pressed={labels} onClick={()=>setLabels(v=>!v)}>Place names</button>}
      <small>Relief · Natural Earth</small>
    </figcaption>
  </figure>;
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
          <h2>{country.name} field survey</h2>
          <Locator place={country} countries={countries} />
          <p className="fx-brief">Read the terrain and borders. Use the evidence in each question to make your call.</p>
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
              ? "Try the questions you missed once more."
              : "You solved every question in this round."}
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
            data-size={order.length}
            aria-label={"Question " + (step + 1) + " of " + order.length}
          >
            {order.map((id, i) => (
              <span key={id} className={i <= step ? "filled" : ""} />
            ))}
          </div>
          <small className="fx-count">
            {review ? "Review" : "Survey"} · {step + 1} of {order.length} ·{" "}
            {card.topic}
          </small>
          <h2 tabIndex={-1} ref={heading}>
            {card.prompt}
          </h2>
          {card.evidence && <dl className="fx-evidence">{card.evidence.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>}
          {(card.pins || card.sites?.length) && (
            <Locator
              key={card.kind}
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
                  {pin && <small>{picked !== null ? pin.name : coords(pin.point)}</small>}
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
