import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import plates from "../../content/plates.json";
import type { Country } from "./types";

const routes = [
  { id: "JPN", plate: "JP", country: "Japan", language: "Japanese", code: "ja", city: "Tokyo" },
  { id: "MEX", plate: "MX", country: "Mexico", language: "Spanish", code: "es", city: "Mexico City" },
  { id: "KEN", plate: "KE", country: "Kenya", language: "Swahili", code: "sw", city: "Nairobi" },
  { id: "KOR", plate: "KR", country: "South Korea", language: "Korean", code: "ko", city: "Seoul" },
] as const;

function savedStop(route: typeof routes[number]) {
  try {
    const s = JSON.parse(localStorage.getItem(`terra-cognita.tutor.v1:${route.id}:${route.code}`) || "null");
    if (s?.version !== 1 || s.complete || s.code !== route.code) return "";
    const scene = s.steps[s.index].scene;
    return ({ station: "station", cafe: "café", evening: "evening visit" } as Record<string, string>)[scene] || "";
  } catch { return ""; }
}

export default function FeaturedTrips({ countries, onBoard }: { countries: Country[]; onBoard: (c: Country) => void }) {
  const [stops] = useState(() => routes.map(savedStop));
  const [index, setIndex] = useState(() => {
    let latest = "";
    try { latest = localStorage.getItem("terra-cognita.last-boarding") || ""; } catch { /* private browsing */ }
    const last = routes.findIndex((r,i) => r.id === latest && stops[i]);
    return last >= 0 ? last : Math.max(0, stops.findIndex(Boolean));
  });
  const route = routes[index];
  const place = countries.find(c => c.id === route.id);
  const plate = plates[route.plate];
  const stop = stops[index];
  function board() {
    if (!place) return;
    try { localStorage.setItem("terra-cognita.last-boarding", route.id); } catch { /* journey still opens */ }
    onBoard(place);
  }
  function cycle(delta: number) {
    setIndex(current => (current + delta + routes.length) % routes.length);
  }
  return <div className="tc-featured" aria-label="Featured destinations">
    <div className="tc-trip-card">
      <img src={`./plates/${route.plate}.webp`} alt="" />
      <button className="tc-trip-board" onClick={board} aria-label={`${stop ? "Resume" : "Start"} ${route.country} journey in ${route.language}`}>
        <span className="tc-trip-writing"><small>{route.country} · {route.language}</small>
          <strong>{route.city}</strong><span>{stop ? "Resume at the " + stop : "Board the Night Line"} <ArrowRight size={16}/></span>
        </span>
      </button>
      <a className="tc-trip-credit" href={plate.source} target="_blank" rel="noreferrer" aria-label={`Image credit for ${plate.title} by ${plate.artist} · ${plate.license}`} title={plate.artist + " · " + plate.license}>ⓘ</a>
    </div>
    <div className="tc-trip-picker">
      <button aria-label="Previous destination" onClick={() => cycle(-1)}><ChevronLeft size={20}/></button>
      <div aria-live="polite"><span className="tc-trip-dots" aria-hidden="true">{routes.map((r,i) => <i key={r.id} className={index === i ? "active" : ""}/>)}</span><span>{index + 1} of {routes.length} · {route.country}</span></div>
      <button aria-label="Next destination" onClick={() => cycle(1)}><ChevronRight size={20}/></button>
    </div>
  </div>;
}
