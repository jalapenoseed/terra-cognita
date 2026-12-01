import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Route,
  Gamepad2,
  Leaf,
  Landmark,
  BookOpen,
  Menu,
  Stamp,
  Navigation,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Globe2,
  History,
  Languages,
  Layers,
  LocateFixed,
  Map,
  MapPin,
  Minus,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Trophy,
  X,
} from "lucide-react";
import {
  Atlas,
  homeView,
  type View,
  type Layer,
} from "../../packages/map-engine/Atlas";
import {
  fresh,
  read,
  record,
  ranks,
  type Journal,
} from "../../packages/progression";
import {
  makeGeo,
  makeHistory,
  seeded,
  type Question,
} from "../../packages/quiz-engine";
import worldURL from "../../content/world.json?url";
import historyData from "../../content/history.json";
import {
  recallAtlas,
  rememberAtlas,
  decodeLink,
  linkTo,
  pageLabel,
  type Screen,
  type Destination,
  type NavEntry,
  type AtlasLocation,
} from "./navigation";
import { CountryFlag, AtlasEmblem } from "./AtlasEmblem";
import plateData from "../../content/plates.json";
import {
  type Country,
  type HistoryEvent,
  type Pair,
  languageNames,
} from "./types";
import { atlasIndex, searchAtlas } from "../../packages/map-engine/search";
import { ambient, chime, playExpeditionCue } from "./audio";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "./style.css";
import "./atlas-edition.css";
import "./journey.css";
import "./expedition.css";
const CountryRun = lazy(() => import("./CountryRun"));
const Lingua = lazy(() => import("./Lingua"));
const Campaigns = lazy(() => import("./campaigns"));
const CountryGuide = lazy(() => import("./CountryGuide"));
const FieldExercise = lazy(() => import("./FieldExercise"));
const HistoryReader = lazy(() => import("./HistoryReader"));
const FieldTrips = lazy(() => import("./FieldTrips"));
const remembered = location.hash ? undefined : recallAtlas();
const incoming = remembered
  ? { screen: "atlas" as const, id: remembered.id }
  : decodeLink(location.hash);
const initialEntry: NavEntry =
  history.state?.terra?.destination?.screen === incoming.screen &&
  history.state.terra.destination.id === incoming.id
    ? history.state.terra
    : { destination: incoming, location: remembered };
type Registry = {
  countries: Country[];
  sources: Record<string, { title: string; url: string; license: string }>;
  revision: string;
};
const events = historyData as HistoryEvent[],
  plates: Record<
    string,
    { title: string; artist: string; source: string; license: string }
  > = plateData;
const featured = [
  "JPN",
  "KEN",
  "KOR",
  "BRA",
  "EGY",
  "MEX",
  "ITA",
  "NZL",
  "NAM",
  "FRA",
];
const arrivalGlobe: View = {
  ...homeView,
  globe: true,
  lon: 119,
  lat: 25,
  zoom: 1.04,
};
const waypoints = new Set(featured);
const nav = [
  { screen: "atlas", label: "Explore", icon: Compass },
  { screen: "languages", label: "Languages", icon: Languages },
  { screen: "geography", label: "Geography", icon: Globe2 },
  { screen: "history", label: "History", icon: History },
  { screen: "challenges", label: "Play", icon: Gamepad2 },
] as const;
const pos = (n: number, positive: string, negative: string) =>
  Math.abs(n).toFixed(1) + "° " + (n < 0 ? negative : positive);
function App() {
  const [db, setDB] = useState<Registry | null>(null),
    [loadError, fail] = useState(false),
    [splash, splashSet] = useState(true),
    [profile, setProfile] = useState<Journal>(() => {
      try {
        return read(localStorage.getItem("terra-cognita-v1"));
      } catch {
        return fresh();
      }
    }),
    [saveFail, saveError] = useState(false);
  const [screen, setScreen] = useState<Screen>(incoming.screen),
    [selected, select] = useState(incoming.id),
    [peek, showPeek] = useState(true),
    [menuOpen, setMenuOpen] = useState(false),
    [controlsOpen, setControlsOpen] = useState(false),
    [search, query] = useState(""),
    [searchOpen, searching] = useState(false),
    [activeResult, highlightResult] = useState(0),
    [view, setView] = useState<View>(
      () => initialEntry.location?.view || arrivalGlobe,
    ),
    [layer, setLayer] = useState<Layer>("Physical"),
    [layers, layersOpen] = useState(false),
    [water, toggleWater] = useState(false),
    [lang, startLang] = useState(initialEntry.destination.lang || "es"),
    [langContext, setLangContext] = useState(
      initialEntry.destination.context || "",
    ),
    [campaign, startCampaign] = useState<"Strategy" | "Renewable adoption">(
      initialEntry.destination.campaign || "Strategy",
    ),
    [backTo, setBackTo] = useState(initialEntry.back || ""),
    [markerLabel, setMarkerLabel] = useState(
      initialEntry.location?.label || "",
    ),
    [hist, historyCountry] = useState(
      initialEntry.destination.historyCountry || "JP",
    ),
    [marker, setMarker] = useState<Pair | undefined>(
      initialEntry.location?.point,
    ),
    [quiz, setQuiz] = useState<Question[]>([]),
    [step, increment] = useState(0),
    [answer, setAnswer] = useState<string | null>(null),
    [score, setScore] = useState(0),
    [daily, setDaily] = useState(false),
    [timed, setTimed] = useState(false),
    [deadline, setDeadline] = useState(0),
    [clock, setClock] = useState(0),
    [region, chooseRegion] = useState("World"),
    [scrollToken, bump] = useState(0);
  const dialog = useRef<HTMLDivElement>(null),
    searchField = useRef<HTMLInputElement>(null),
    lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    fetch(worldURL)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data: Registry) => {
        const target = data.countries.find((x) => x.id === incoming.id);
        if (!target) select("JPN");
        else if (
          !initialEntry.location &&
          location.hash &&
          incoming.screen !== "trips"
        )
          setView({
            ...arrivalGlobe,
            lon: target.center[0],
            lat: target.center[1],
            zoom: 1.08,
          });
        setDB(data);
      })
      .catch(() => fail(true));
    const t = setTimeout(() => splashSet(false), 1200);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("terra-cognita-v1", JSON.stringify(profile));
      saveError(false);
    } catch {
      saveError(true);
    }
  }, [profile]);
  useEffect(
    () => (profile.settings.music ? ambient() : undefined),
    [profile.settings.music],
  );
  const countries = db?.countries || [];
  const c = countries.find((x) => x.id === selected);
  const current = quiz[step];
  const mapRound = screen === "geography" && current?.kind === "map";
  const tripOpen = screen === "trips";
  const runOpen = screen === "expedition";
  const modal = screen !== "atlas" && !mapRound && !tripOpen && !runOpen;
  const stampedPlaces = useMemo(
    () => new Set(profile.stamps),
    [profile.stamps],
  );
  const previousMap = useRef<AtlasLocation | null>(null);
  const destination: Destination = {
    screen,
    id: selected,
    lang,
    context: langContext,
    historyCountry: hist,
    campaign,
  };
  const locationNow: AtlasLocation = {
    id: selected,
    view,
    point: marker,
    label: markerLabel,
  };
  const locationRef = useRef(locationNow);
  locationRef.current = locationNow;
  // Keep the destination in view while travelling across the antimeridian.
  const flight = useRef(0);
  const noMotion = useRef(false);
  noMotion.current =
    profile.settings.motion ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setCamera(target: View) {
    cancelAnimationFrame(flight.current);
    setView(target);
  }
  const flyTo = React.useCallback((point: Pair, zoom: number, offset = 0) => {
    cancelAnimationFrame(flight.current);
    const start = locationRef.current.view;
    const end = {
      ...start,
      lon: point[0],
      lat: Math.max(-78, Math.min(78, point[1] + offset)),
      zoom,
    };
    if (noMotion.current) {
      setView(end);
      return;
    }
    const delta = ((end.lon - start.lon + 540) % 360) - 180,
      begin = performance.now();
    let previousFrame = -Infinity;
    const animate = (t: number) => {
      const span = Math.min(1, (t - begin) / (start.globe ? 550 : 420)),
        p = 1 - (1 - span) ** 3;
      if (start.globe && t - previousFrame < 32 && span < 1) {
        flight.current = requestAnimationFrame(animate);
        return;
      }
      previousFrame = t;
      setView(
        span === 1
          ? end
          : {
              ...start,
              lon: ((start.lon + p * delta + 540) % 360) - 180,
              lat: start.lat + (end.lat - start.lat) * p,
              zoom: start.zoom + (end.zoom - start.zoom) * p,
            },
      );
      if (span < 1) flight.current = requestAnimationFrame(animate);
    };
    flight.current = requestAnimationFrame(animate);
  }, []);
  useEffect(() => () => cancelAnimationFrame(flight.current), []);
  useEffect(() => {
    if (!db || (!profile.visits.length && !remembered) || mapRound) return;
    const timer = setTimeout(() => rememberAtlas(locationRef.current), 500);
    return () => clearTimeout(timer);
  }, [db, selected, view, markerLabel, profile.visits, mapRound]);
  const focusTrip = React.useCallback(
    (x: Country, point: Pair, label: string) => {
      select(x.id);
      setMarker(point);
      setMarkerLabel(label);
      showPeek(false);
      flyTo(point, 2.75, innerWidth < 661 ? -10 : 0);
      setProfile((p) =>
        p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
      );
    },
    [],
  );

  useEffect(() => {
    if (!modal) return;
    lastFocus.current = document.activeElement as HTMLElement;
    dialog.current?.focus();
    return () => {
      lastFocus.current?.focus?.();
    };
  }, [modal]);
  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [screen, scrollToken]);
  const mastered = useMemo(
    () =>
      new Set(
        Object.entries(profile.recall)
          .filter(([k, r]) => k.startsWith("geo:") && r.interval >= 2)
          .map(([k]) => k.split(":")[2]),
      ),
    [profile.recall],
  );
  const placeIndex = useMemo(() => atlasIndex(countries), [countries]);
  const searchResults = useMemo(
    () =>
      search.trim()
        ? searchAtlas(placeIndex, search)
        : featured.flatMap((id) => {
            const item = placeIndex.find(
              (p) => p.item.c.id === id && !p.item.city,
            );
            return item ? [item.item] : [];
          }),
    [placeIndex, search],
  );
  function restoreMap(loc: AtlasLocation) {
    select(loc.id);
    setMarker(loc.point);
    setMarkerLabel(loc.label || "");
    setCamera(loc.view);
  }
  function applyEntry(entry: NavEntry) {
    const d = entry.destination;
    setScreen(d.screen);
    select(d.id);
    setBackTo(entry.back || "");
    setLangContext(d.context || "");
    if (d.lang) startLang(d.lang);
    if (d.historyCountry) historyCountry(d.historyCountry);
    if (d.campaign) startCampaign(d.campaign);
    setControlsOpen(false);
    setMenuOpen(false);
    layersOpen(false);
    searching(false);
    query("");
    setQuiz([]);
    bump((n) => n + 1);
    if (entry.location) restoreMap(entry.location);
  }
  useEffect(() => {
    const back = () => {
      const entry = history.state?.terra as NavEntry | undefined;
      previousMap.current = null;
      if (entry?.destination) {
        applyEntry(entry);
      } else {
        const d = decodeLink(location.hash);
        applyEntry({ destination: d });
      }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function open(s: Screen, changes: Partial<Destination> = {}) {
    let loc = locationRef.current;
    if (previousMap.current) {
      loc = previousMap.current;
      previousMap.current = null;
      restoreMap(loc);
      showPeek(true);
    }
    const next: Destination = {
      ...destination,
      screen: s,
      id: loc.id,
      context: undefined,
      ...(s === "history" ? { historyCountry: c?.iso2 || c?.id || hist } : {}),
      ...changes,
    };
    const entry: NavEntry = {
      destination: next,
      back:
        screen !== "atlas" && s !== "atlas" && screen !== s
          ? pageLabel(destination, c?.name || selected)
          : undefined,
    };
    if (s !== screen || next.id !== selected) {
      history.replaceState(
        { terra: { destination, location: locationRef.current, back: backTo } },
        "",
        linkTo(destination),
      );
      history.pushState({ terra: entry }, "", linkTo(next));
    }
    applyEntry(entry);
  }
  function close() {
    open("atlas");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false);
        else if (controlsOpen && !layers) setControlsOpen(false);
        else if (searchOpen) {
          searching(false);
          searchField.current?.blur();
        } else if (layers) layersOpen(false);
        else if (screen !== "atlas") {
          if (backTo) history.back();
          else close();
        } else showPeek(false);
      }
      if (
        e.key === "/" &&
        !/input|textarea|select/i.test((e.target as Element).tagName) &&
        screen === "atlas"
      ) {
        e.preventDefault();
        searchField.current?.focus();
      }
      if (e.key === "Tab" && modal && dialog.current) {
        const items = Array.from(
          dialog.current.querySelectorAll<HTMLElement>(
            'button:not(:disabled),a[href],input,select,[tabindex="0"]',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (
          e.shiftKey &&
          (document.activeElement === items[0] ||
            document.activeElement === dialog.current)
        ) {
          e.preventDefault();
          items.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0]?.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [screen, layers, searchOpen, modal, backTo, menuOpen, controlsOpen]);
  function visit(x: Country, focus = false, pt?: Pair, label?: string) {
    if (screen !== "atlas") open("atlas", { id: x.id });
    else if (location.hash)
      history.replaceState(
        { terra: { destination: { screen: "atlas", id: x.id } } },
        "",
        linkTo({ screen: "atlas", id: x.id }),
      );
    playExpeditionCue("select", profile.settings.sound);
    setControlsOpen(false);
    setMenuOpen(false);
    setMarkerLabel(label || "");
    select(x.id);
    showPeek(true);
    setMarker(pt);
    searching(false);
    query("");
    setScreen("atlas");
    setProfile((p) =>
      p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
    );
    if (focus) {
      const zoom =
        pt && label && label !== x.name
          ? 4.1
          : Math.max(
              1.8,
              Math.min(
                6.5,
                3.8 - Math.log10(Math.max(1, (x.areaKm2 || 300000) / 30000)),
              ),
            );
      flyTo(pt || x.center, zoom);
    }
  }
  function enterCountry(x: Country, travel = false) {
    playExpeditionCue(travel ? "travel" : "select", profile.settings.sound);
    open("expedition", { id: x.id });
    setMarker(undefined);
    setMarkerLabel("");
    showPeek(true);
    setProfile((p) =>
      p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
    );
    flyTo(x.center, view.globe ? 1.12 : 1.8);
  }
  function awardStamp(id: string) {
    setProfile((p) =>
      p.stamps.includes(id) ? p : { ...p, stamps: [...p.stamps, id] },
    );
  }
  function fieldGuide() {
    if (c) {
      setProfile((p) =>
        p.visits.includes(c.id) ? p : { ...p, visits: [...p.visits, c.id] },
      );
      open("country");
    }
  }
  function grade(key: string, ok: boolean) {
    setProfile((p) => record(p, key, ok));
    if (profile.settings.sound) chime(ok);
  }
  function finish(n: number) {
    setProfile((p) => ({
      ...p,
      sessions: p.sessions + 1,
      best: Math.max(p.best, n),
    }));
  }
  function startQuiz(
    mode: "capital" | "region" | "map" | "chronology",
    day = false,
  ) {
    const rng = day
      ? seeded(
          Number(new Date().toISOString().slice(0, 10).replaceAll("-", "")),
        )
      : Math.random;
    const pool = countries.filter(
      (c) => day || region === "World" || c.region === region,
    );
    const qs =
      mode === "chronology"
        ? makeHistory(events, rng)
        : makeGeo(pool, mode, rng, countries, day ? undefined : profile.recall);
    if (!qs.length) return;
    setQuiz(qs);
    setScreen(mode === "chronology" ? "history" : "geography");
    increment(0);
    setAnswer(null);
    setScore(0);
    setDaily(day);
    setDeadline(timed && !day ? Date.now() + 30000 : 0);
    setClock(30);
    if (mode === "map") {
      previousMap.current = locationRef.current;
      setCamera(homeView);
      showPeek(false);
    }
    bump((n) => n + 1);
  }
  function respond(a: string) {
    if (!current || answer !== null) return;
    setAnswer(a);
    const ok = a === current.answer;
    setScore((n) => n + Number(ok));
    grade(current.key, ok);
  }
  function advance() {
    if (step + 1 === quiz.length) finish(score);
    increment((n) => n + 1);
    setAnswer(null);
    setClock(30);
    if (deadline) setDeadline(Date.now() + 30000);
  }
  useEffect(() => {
    if (!deadline || !current || answer !== null) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setClock(left);
      if (left === 0) respond("Time expired");
    }, 200);
    return () => clearInterval(timer);
  }, [deadline, current, answer]);
  function settings(key: keyof Journal["settings"]) {
    setProfile((p) => ({
      ...p,
      settings: { ...p.settings, [key]: !p.settings[key] },
    }));
  }
  const ranksIndex = Math.min(9, Math.floor(profile.xp / 100)),
    rank = ranks[ranksIndex];
  const qbody = current ? (
    <>
      <div className="eyebrow">
        <Flag size={14} />
        {daily
          ? "Daily challenge"
          : current.kind === "map"
            ? "Map challenge"
            : "Field exercise"}{" "}
        · {step + 1} / {quiz.length}
        {deadline > 0 ? " · " + clock + "s" : ""}
      </div>
      <div className="meter">
        <i style={{ width: ((step + 1) / quiz.length) * 100 + "%" }} />
      </div>
      <h3 className="prompt">{current.prompt}</h3>
      {current.kind !== "map" && (
        <div className="options">
          {current.options.map((a) => (
            <button
              key={a}
              disabled={answer !== null}
              className={
                answer !== null
                  ? a === current.answer
                    ? "correct"
                    : a === answer
                      ? "wrong"
                      : ""
                  : ""
              }
              onClick={() => respond(a)}
            >
              {a}
            </button>
          ))}
        </div>
      )}
      {answer !== null && (
        <div role="status" className="feedback">
          <strong>
            {answer === current.answer
              ? "Correct. "
              : answer === "Time expired"
                ? "Time elapsed. "
                : "You chose " + answer + ". "}
          </strong>
          {current.explanation}
          <button className="primary" onClick={advance}>
            {step + 1 === quiz.length ? "See result" : "Next question"}{" "}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </>
  ) : (
    <div className="result">
      <Trophy size={28} />
      <h3>Expedition complete</h3>
      <p>
        {score} of {quiz.length} correct. Your results are recorded in the field
        journal.
      </p>
      <button className="primary" onClick={() => setQuiz([])}>
        Choose an exercise
      </button>
    </div>
  );
  const dueItem = Object.entries(profile.recall)
    .filter(
      ([k, r]) =>
        r.due <= Date.now() && (k.startsWith("geo:") || k.startsWith("lang:")),
    )
    .sort((a, b) => a[1].due - b[1].due)[0]?.[0]
    ?.split(":");
  const dueCountry =
    dueItem?.[0] === "geo"
      ? countries.find((x) => x.id === dueItem[2])
      : undefined;
  const studyStreak = (() => {
    const d = new Date();
    if (!profile.days.includes(d.toLocaleDateString("en-CA")))
      d.setDate(d.getDate() - 1);
    let n = 0;
    while (profile.days.includes(d.toLocaleDateString("en-CA"))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  })();
  const sourceLink = (url: string, title: string) => (
    <a href={url} target="_blank" rel="noreferrer">
      {title}
    </a>
  );
  if (!db || !c)
    return (
      <main className="loading">
        <img src="./compass.svg" alt="" />
        <h1>Terra Cognita</h1>
        <p>
          {loadError
            ? "The atlas could not be loaded."
            : "Opening the world atlas…"}
        </p>
        {loadError && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  const plate = plates[c.iso2];

  const changeFeatured = (dir: number) => {
    const n =
      (featured.indexOf(c.id) + dir + featured.length) % featured.length;
    const item = countries.find((x) => x.id === featured[n]);
    if (item) {
      visit(item);
      if (innerWidth < 661 || view.zoom > 1.3 || view.globe)
        flyTo(item.center, view.zoom);
    }
  };
  return (
    <div
      className={
        "app expedition-app screen-" +
        screen +
        (profile.settings.contrast ? " contrast" : "") +
        (profile.settings.large ? " large" : "") +
        (profile.settings.motion ? " reduced" : "")
      }
    >
      {splash && !profile.settings.motion && (
        <div className="ident" aria-hidden="true">
          <img src="./compass.svg" alt="" />
          <span>Jalapeño Seed Productions</span>
          <b>Terra Cognita</b>
        </div>
      )}
      <header className="gamehud">
        <button
          className="gamebrand"
          onClick={close}
          aria-label="Terra Cognita home"
        >
          <img src="./compass.svg" alt="" />
          <span>
            Terra <b>Cognita</b>
          </span>
        </button>
        <div className="hudactions">
          <button
            className="passport-key"
            aria-label="Field journal"
            title="Open your passport"
            onClick={() => open("journal")}
          >
            <Stamp size={17} />
            <span>Passport</span>
            <b
              key={profile.stamps.length}
              className={profile.stamps.length ? "new-count" : ""}
            >
              {profile.stamps.length}
            </b>
          </button>
          <button
            className="menu-key"
            aria-label={menuOpen ? "Close game menu" : "Open game menu"}
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen(!menuOpen);
              setControlsOpen(false);
              searching(false);
            }}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        {menuOpen && (
          <>
            <button
              className="menu-shade"
              tabIndex={-1}
              aria-label="Dismiss game menu"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="game-menu" aria-label="Game menu">
              {nav.map(({ screen: mode, icon: Icon, label }) => (
                <button key={mode} onClick={() => open(mode)}>
                  <Icon size={18} />
                  {label}
                  <ChevronRight size={15} />
                </button>
              ))}
              <button onClick={() => open("trips")}>
                <Route size={18} />
                Field trips
                <ChevronRight size={15} />
              </button>
              <button onClick={() => open("challenges")}>
                <Flag size={18} />
                Daily challenge
                <ChevronRight size={15} />
              </button>
              <button onClick={() => open("settings")}>
                <Settings2 size={18} />
                Settings
                <ChevronRight size={15} />
              </button>
            </nav>
          </>
        )}
      </header>
      <main className="mapstage">
        <Atlas
          water={water}
          countries={countries}
          view={view}
          setView={setCamera}
          selected={selected}
          mastered={mastered}
          destinations={waypoints}
          stamped={stampedPlaces}
          reducedMotion={noMotion.current}
          hiddenLabels={!!mapRound}
          colorblind={profile.settings.colorblind}
          layer={layer}
          marker={marker}
          markerLabel={markerLabel}
          onCity={
            tripOpen || mapRound || runOpen || modal
              ? undefined
              : (x, city) => visit(x, true, city.center, city.name)
          }
          onSelect={(id) => {
            const x = countries.find((c) => c.id === id);
            if (x) {
              if (mapRound) respond(x.name);
              else if (screen === "atlas") enterCountry(x);
            }
          }}
        />
        <div className="vignette" />
        <div className="grain" />
        {screen === "atlas" && (
          <>
            <div className="map-whisper">
              <Navigation size={14} />
              <span>
                {profile.stamps.length
                  ? "Pick your next country"
                  : "Tap a country to play"}
              </span>
            </div>
            <div className="searchbox">
              <div className="searchinput">
                <Search size={17} />
                <input
                  aria-label="Search countries and cities"
                  placeholder="Find a country or city"
                  value={search}
                  ref={searchField}
                  aria-controls={
                    searchOpen ? "atlas-search-results" : undefined
                  }
                  aria-activedescendant={
                    searchOpen && searchResults[activeResult]
                      ? "atlas-result-" + activeResult
                      : undefined
                  }
                  onFocus={() => {
                    highlightResult(0);
                    searching(true);
                    setMenuOpen(false);
                    setControlsOpen(false);
                  }}
                  onChange={(e) => {
                    query(e.target.value);
                    highlightResult(0);
                    searching(true);
                  }}
                  onKeyDown={(e) => {
                    if (
                      (e.key === "ArrowDown" || e.key === "ArrowUp") &&
                      searchResults.length
                    ) {
                      e.preventDefault();
                      highlightResult(
                        (i) =>
                          (i +
                            (e.key === "ArrowDown" ? 1 : -1) +
                            searchResults.length) %
                          searchResults.length,
                      );
                      return;
                    }
                    if (e.key === "Enter" && searchResults.length) {
                      e.preventDefault();
                      const r = searchResults[activeResult] || searchResults[0];
                      visit(r.c, true, r.pt, r.label);
                      searchField.current?.blur();
                    }
                  }}
                />
                {searchOpen ? (
                  <button
                    className="icon"
                    aria-label="Close search"
                    onClick={() => {
                      searching(false);
                      query("");
                    }}
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <kbd>/</kbd>
                )}
              </div>
              {searchOpen && (
                <div className="results" id="atlas-search-results">
                  <small>{search ? "Places" : "Try a destination"}</small>
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      id={"atlas-result-" + i}
                      className={i === activeResult ? "search-active" : ""}
                      onMouseEnter={() => highlightResult(i)}
                      onClick={() => visit(r.c, true, r.pt, r.label)}
                    >
                      <MapPin size={15} />
                      <b>{r.label}</b>
                      <small>{r.detail}</small>
                    </button>
                  ))}
                  {!searchResults.length && (
                    <p>No matching place in this edition.</p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        {(screen === "atlas" || mapRound) && (
          <div className="atlas-tools">
            <button
              className="view-key"
              aria-label="Map controls"
              aria-expanded={controlsOpen}
              onClick={() => {
                setControlsOpen(!controlsOpen);
                layersOpen(false);
                searching(false);
                setMenuOpen(false);
              }}
            >
              <SlidersHorizontal size={18} />
            </button>
            {controlsOpen && (
              <div className="control-drawer">
                <div className="camera-keys">
                  <button
                    aria-label="Zoom out"
                    onClick={() =>
                      setCamera({
                        ...view,
                        zoom: Math.max(0.78, view.zoom / 1.35),
                      })
                    }
                  >
                    <Minus size={18} />
                  </button>
                  <button
                    aria-label="Zoom in"
                    onClick={() =>
                      setCamera({
                        ...view,
                        zoom: Math.min(8, view.zoom * 1.35),
                      })
                    }
                  >
                    <Plus size={18} />
                  </button>
                  <button
                    aria-label="Reset map view"
                    onClick={() => {
                      setCamera(homeView);
                      setMarker(undefined);
                      setMarkerLabel("");
                      setControlsOpen(false);
                    }}
                  >
                    <LocateFixed size={18} />
                  </button>
                </div>
                {!mapRound && (
                  <>
                    <div className="view-modes">
                      <button
                        aria-pressed={!view.globe}
                        onClick={() => setCamera({ ...view, globe: false })}
                      >
                        <Map size={15} />
                        Atlas
                      </button>
                      <button
                        aria-pressed={view.globe}
                        onClick={() => setCamera({ ...view, globe: true })}
                      >
                        <Globe2 size={15} />
                        Globe
                      </button>
                    </div>
                    <button
                      className="layers-key"
                      aria-expanded={layers}
                      onClick={() => layersOpen(!layers)}
                    >
                      <Layers size={15} />
                      Layers
                      <ChevronRight size={14} />
                    </button>
                    {layers && (
                      <div className="surface-options">
                        <button
                          aria-pressed={water}
                          onClick={() => toggleWater(!water)}
                        >
                          Rivers &amp; lakes {water && <Check size={14} />}
                        </button>
                        {(["Physical", "Political", "Mastery"] as Layer[]).map(
                          (l) => (
                            <button
                              key={l}
                              aria-pressed={l === layer}
                              onClick={() => {
                                setLayer(l);
                                setControlsOpen(false);
                                layersOpen(false);
                              }}
                            >
                              {l}
                              {l === layer && <Check size={14} />}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
        {screen === "atlas" && peek && (
          <section className="departure peek" aria-label="Selected country">
            <div
              className={"dest-art" + (plate ? "" : " outline-art")}
              key={c.id}
            >
              {plate ? (
                <img src={"./plates/" + c.iso2 + ".webp"} alt={plate.title} />
              ) : (
                <AtlasEmblem country={c} />
              )}
              <span className="dest-loc">
                <MapPin size={12} />
                {markerLabel && markerLabel !== c.name
                  ? markerLabel
                  : c.subregion || c.region}
              </span>
              {plate && (
                <a
                  className="art-credit"
                  href={plate.source}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={
                    "Artwork credit: " + plate.artist + " · " + plate.license
                  }
                  title={plate.artist + " · " + plate.license}
                >
                  ⓘ
                </a>
              )}
              <button
                className="dest-min"
                aria-label="Minimize country card"
                onClick={() => showPeek(false)}
              >
                <X size={16} />
              </button>
              <div
                className={
                  "countryrow dest-name" +
                  (c.name.length > 24 ? " extended-name" : "")
                }
              >
                <CountryFlag country={c} />
                <h2>{c.name}</h2>
                {stampedPlaces.has(c.id) && (
                  <Stamp size={19} aria-label="Stamp earned" />
                )}
              </div>
            </div>
            <div className="departure-actions">
              <button
                className="depart-play"
                onClick={() => enterCountry(c)}
                aria-label={"Play " + c.name}
              >
                {c.name.length > 18 ? "Start run" : "Play " + c.name}
                <ArrowRight size={19} />
              </button>
              <button
                className="depart-dossier"
                aria-label="Open field guide"
                title={"Open " + c.name + " dossier"}
                onClick={fieldGuide}
              >
                <BookOpen size={17} />
                <span>Dossier</span>
              </button>
              <button
                className="depart-next"
                aria-label="Next featured country"
                title="Try another country"
                onClick={() => changeFeatured(1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </section>
        )}
        {screen === "atlas" && !peek && (
          <button className="reopen" onClick={() => showPeek(true)}>
            <MapPin size={15} />
            {c.name}
          </button>
        )}
        {runOpen && (
          <section
            className="run-dock"
            aria-label={c.name + " expedition"}
            key={c.id}
          >
            <Suspense
              fallback={<p className="run-loading">Landing in {c.name}…</p>}
            >
              <CountryRun
                country={c}
                countries={countries}
                stamped={stampedPlaces.has(c.id)}
                reducedMotion={noMotion.current}
                onRecord={(key, correct) =>
                  setProfile((p) => record(p, key, correct))
                }
                onStamp={awardStamp}
                onFinish={finish}
                stampIds={stampedPlaces}
                onLanguage={(code) =>
                  open("languages", { lang: code, context: c.name })
                }
                onTravel={(id) => {
                  const next = countries.find((x) => x.id === id);
                  if (next) enterCountry(next, true);
                }}
                onCue={(cue) => playExpeditionCue(cue, profile.settings.sound)}
                onLeave={close}
                onDossier={fieldGuide}
              />
            </Suspense>
          </section>
        )}
        {tripOpen && (
          <section className="tripdesk" aria-label="Field trips">
            <button
              className="close icon"
              aria-label="Return to atlas"
              onClick={() => {
                close();
                showPeek(true);
              }}
            >
              <X size={18} />
            </button>
            <Suspense fallback={<p>Opening field trips…</p>}>
              <FieldTrips
                countries={countries}
                onFocus={focusTrip}
                onAnswer={grade}
                onFinish={finish}
                onOpenGuide={(x) => open("country", { id: x.id })}
              />
            </Suspense>
          </section>
        )}
        {mapRound && (
          <section className="mapquiz">
            <button
              className="close icon"
              aria-label="Exit map quiz"
              onClick={close}
            >
              <X size={18} />
            </button>
            {qbody}
          </section>
        )}
        <div className="game-mapfoot">
          <span className="coords">
            {pos(view.lat, "N", "S")}　{pos(view.lon, "E", "W")}
          </span>
          <span>Natural Earth</span>
        </div>
        {screen === "atlas" && (
          <button className="trip-shortcut" onClick={() => open("trips")}>
            <Route size={16} />
            Field trips
          </button>
        )}
      </main>
      {modal && (
        <div
          className="scrim"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={dialog}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={
              {
                country: "Country field guide",
                trips: "Guided field trips",
                practice: "Country field exercise",
                languages: "Language studio",
                geography: "Geography challenges",
                history: "History atlas",
                journal: "Field journal",
                settings: "Settings",
                challenges: "Daily challenge",
                campaigns: "Strategy and simulation",
                atlas: "World atlas",
                expedition: "Country expedition",
              }[screen]
            }
            className={"sheet sheet-" + screen}
          >
            <button
              className="close icon"
              aria-label="Return to atlas"
              onClick={close}
            >
              <X size={18} />
            </button>
            {backTo && (
              <button className="context-back" onClick={() => history.back()}>
                <ChevronLeft size={15} />
                {backTo}
              </button>
            )}
            {screen === "country" && (
              <Suspense fallback={<p>Opening {c.name}…</p>}>
                <CountryGuide
                  key={c.id}
                  country={c}
                  countries={countries}
                  sources={db.sources}
                  revision={db.revision}
                  onPlay={() => enterCountry(c)}
                  onDiscoveryRecall={(id, correct) =>
                    grade("culture:discovery:" + id, correct)
                  }
                  onPractice={(x) => open("practice", { id: x.id })}
                  onLanguage={(code) =>
                    open("languages", { lang: code, context: c.name })
                  }
                  onHistory={(iso) => open("history", { historyCountry: iso })}
                  onLocate={(x, point, label) => {
                    visit(
                      x,
                      true,
                      point,
                      label ||
                        x.cities.find(
                          (city) =>
                            city.center === point ||
                            (city.center[0] === point?.[0] &&
                              city.center[1] === point?.[1]),
                        )?.name,
                    );
                    showPeek(true);
                  }}
                />
              </Suspense>
            )}
            {screen === "practice" && (
              <Suspense fallback={<p>Preparing field check…</p>}>
                <FieldExercise
                  key={c.id}
                  country={c}
                  countries={countries}
                  onAnswer={grade}
                  onComplete={finish}
                  onReturn={() => open("country")}
                />
              </Suspense>
            )}
            {screen === "languages" && (
              <Suspense fallback={<p>Opening phrasebook…</p>}>
                <Lingua
                  initial={lang}
                  contextName={langContext || undefined}
                  profile={profile}
                  grade={grade}
                  finish={finish}
                />
              </Suspense>
            )}
            {screen === "geography" && (
              <>
                <div className="eyebrow">
                  <Globe2 size={14} />
                  Terra · Geography
                </div>
                <h2>Map room</h2>
                {quiz.length ? (
                  qbody
                ) : (
                  <>
                    <button
                      className="local-study"
                      onClick={() => open("practice")}
                    >
                      <CountryFlag country={c} />
                      <span>
                        <small>Selected on your atlas</small>
                        <b>Learn {c.name}</b>
                      </span>
                      <ArrowRight size={18} />
                    </button>
                    <p className="lede">
                      Choose an exercise with up to five questions. Missed facts
                      return for review.
                    </p>
                    <div className="selectrow">
                      <label>
                        Region
                        <select
                          value={region}
                          onChange={(e) => chooseRegion(e.target.value)}
                        >
                          {[
                            "World",
                            ...new Set(
                              countries
                                .filter((c) => c.quizCapital)
                                .map((c) => c.region),
                            ),
                          ].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Clock
                        <select
                          value={timed ? "Timed" : "Untimed"}
                          onChange={(e) => setTimed(e.target.value === "Timed")}
                        >
                          <option>Untimed</option>
                          <option>Timed</option>
                        </select>
                      </label>
                    </div>
                    {(
                      [
                        [
                          "capital",
                          "Capital cities",
                          "Identify the capital from four cities.",
                        ],
                        [
                          "map",
                          "Unlabeled atlas",
                          "Tap the requested country on the map.",
                        ],
                        [
                          "region",
                          "World regions",
                          "Place each country in its world region.",
                        ],
                      ] as const
                    )
                      .filter(
                        ([mode]) => mode !== "region" || region === "World",
                      )
                      .map(([mode, title, desc]) => (
                        <button
                          className="listbtn"
                          key={mode}
                          onClick={() => startQuiz(mode)}
                        >
                          <span>
                            <b>{title}</b>
                            <small>{desc}</small>
                          </span>
                          <ArrowRight size={17} />
                        </button>
                      ))}
                  </>
                )}
              </>
            )}
            {screen === "history" &&
              (quiz.length ? (
                <>
                  <div className="eyebrow">
                    <History size={14} />
                    Chronos
                  </div>
                  <h2>Through time</h2>
                  {qbody}
                </>
              ) : (
                <Suspense fallback={<p>Opening the historical atlas…</p>}>
                  <HistoryReader
                    countries={countries}
                    iso={hist}
                    onChange={historyCountry}
                    onQuiz={() => startQuiz("chronology")}
                    onGuide={(x) => open("country", { id: x.id })}
                    onLocate={(e) => {
                      const x = countries.find((c) => c.iso2 === e.country);
                      if (x) {
                        visit(x, true, [e.lon, e.lat], e.place);
                        showPeek(false);
                      }
                    }}
                  />
                </Suspense>
              ))}
            {screen === "journal" && (
              <>
                <div className="passport-cover">
                  <Stamp size={25} />
                  <h2>Your passport</h2>
                  <p>
                    {rank} · {profile.xp} XP
                  </p>
                </div>
                <section className="stamp-collection">
                  <h3>
                    {profile.stamps.length === 1
                      ? "1 country stamp"
                      : profile.stamps.length + " country stamps"}
                  </h3>
                  {profile.stamps.length ? (
                    <div className="stamp-grid">
                      {profile.stamps.map((id) => {
                        const place = countries.find((x) => x.id === id);
                        return (
                          place && (
                            <button
                              key={id}
                              onClick={() => enterCountry(place, true)}
                            >
                              <CountryFlag country={place} />
                              <strong>{place.name}</strong>
                            </button>
                          )
                        );
                      })}
                    </div>
                  ) : (
                    <p>
                      Play a country and recall two of its three clues to earn
                      your first stamp.
                    </p>
                  )}
                  <button
                    className="passport-play"
                    onClick={() => enterCountry(c)}
                  >
                    Play {c.name}
                    <ArrowRight size={16} />
                  </button>
                </section>
                {dueItem && (dueCountry || languageNames[dueItem[1]]) && (
                  <button
                    className="local-study"
                    onClick={() =>
                      dueCountry
                        ? open("practice", { id: dueCountry.id })
                        : open("languages", { lang: dueItem[1] })
                    }
                  >
                    <BookOpen size={20} />
                    <span>
                      <small>Due for review</small>
                      <b>
                        Revisit {dueCountry?.name || languageNames[dueItem[1]]}
                      </b>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                )}
                {profile.visits.length > 0 && (
                  <div className="recent-places">
                    <h3>Return to a place</h3>
                    {[...profile.visits]
                      .reverse()
                      .slice(0, 4)
                      .map((id) => {
                        const x = countries.find((c) => c.id === id);
                        return (
                          x && (
                            <button
                              key={id}
                              onClick={() => {
                                setView((v) => ({
                                  ...v,
                                  lon: x.center[0],
                                  lat: x.center[1],
                                  zoom: 1.8,
                                }));
                                setMarker(undefined);
                                setMarkerLabel("");
                                open("country", { id });
                              }}
                            >
                              <CountryFlag country={x} />
                              {x.name}
                              <ChevronRight size={14} />
                            </button>
                          )
                        );
                      })}
                  </div>
                )}
                <div className="facts">
                  {[
                    ["Countries explored", profile.visits.length],
                    ["Geography retained", mastered.size],
                    [
                      "Phrases retained",
                      Object.entries(profile.recall).filter(
                        ([k, r]) => k.startsWith("lang:") && r.interval >= 2,
                      ).length,
                    ],
                    ["Practice sessions", profile.sessions],
                    ["Best round", profile.best],
                    ["Study days", profile.days.length],
                    ["Current streak", studyStreak + " days"],
                    ["Strategy victories", profile.strategyWins],
                    ["Energy targets reached", profile.energyWins],
                    [
                      "Items due",
                      Object.values(profile.recall).filter(
                        (r) => r.due <= Date.now(),
                      ).length,
                    ],
                    [
                      "Quiz accuracy",
                      (() => {
                        const rr = Object.values(profile.recall);
                        const n = rr.reduce((s, r) => s + r.right + r.wrong, 0);
                        return n
                          ? Math.round(
                              (rr.reduce((s, r) => s + r.right, 0) / n) * 100,
                            ) + "%"
                          : "—";
                      })(),
                    ],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                <p>
                  Recall a fact correctly on a later scheduled review to earn
                  retention. Opening a guide records a visit.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    setLayer("Mastery");
                    close();
                  }}
                >
                  View mastery map
                </button>
                <button className="listbtn" onClick={() => open("challenges")}>
                  <span>
                    <b>Daily challenge</b>
                    <small>Five capitals, one shared daily draw.</small>
                  </span>
                  <Flag size={18} />
                </button>
                <button className="listbtn" onClick={() => open("campaigns")}>
                  <span>
                    <b>World systems lab</b>
                    <small>Strategy and simulation scenarios.</small>
                  </span>
                  <Compass size={18} />
                </button>
              </>
            )}
            {screen === "challenges" && (
              <>
                <div className="eyebrow">
                  <Gamepad2 size={15} />
                  Play
                </div>
                <h2>The games room</h2>
                <section className="daygame">
                  <Flag size={26} />
                  <small>{new Date().toISOString().slice(0, 10)} · UTC</small>
                  <h3>Daily capital challenge</h3>
                  <p>Five cities. One shared round for every player today.</p>
                  <button
                    className="primary"
                    onClick={() => startQuiz("capital", true)}
                  >
                    Begin daily challenge <ArrowRight size={15} />
                  </button>
                </section>
                <button
                  className="listbtn"
                  onClick={() => open("campaigns", { campaign: "Strategy" })}
                >
                  <Landmark />
                  <span>
                    <b>Dominion</b>
                    <small>
                      Build a European trade network in twelve turns against a
                      rival.
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
                <button
                  className="listbtn"
                  onClick={() =>
                    open("campaigns", { campaign: "Renewable adoption" })
                  }
                >
                  <Leaf />
                  <span>
                    <b>Energy transition</b>
                    <small>
                      Decide which countries get grants before the 24-month
                      deadline.
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
                <button className="listbtn" onClick={() => open("trips")}>
                  <Route />
                  <span>
                    <b>Field trips</b>
                    <small>
                      Follow a guided journey across three historical sites.
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              </>
            )}
            {screen === "campaigns" && (
              <Suspense fallback={<p>Opening scenarios…</p>}>
                <Campaigns
                  countries={countries}
                  initialMode={campaign}
                  finish={(mode, win) => {
                    if (win)
                      setProfile((p) =>
                        mode === "Strategy"
                          ? { ...p, strategyWins: p.strategyWins + 1 }
                          : { ...p, energyWins: p.energyWins + 1 },
                      );
                  }}
                />
              </Suspense>
            )}
            {screen === "settings" && (
              <>
                <div className="eyebrow">
                  <Settings2 size={14} />
                  Atlas preferences
                </div>
                <h2>Settings</h2>
                {(
                  [
                    ["sound", "Game sounds"],
                    ["music", "Ambient exploration music"],
                    ["motion", "Reduce motion"],
                    ["contrast", "High contrast"],
                    ["large", "Larger interface text"],
                    ["colorblind", "Stronger map boundaries"],
                  ] as const
                ).map(([key, title]) => (
                  <label className="toggle" key={key}>
                    <span>{title}</span>
                    <input
                      type="checkbox"
                      checked={profile.settings[key]}
                      onChange={() => settings(key)}
                    />
                  </label>
                ))}
                <p className="muted">
                  Your journal and preferences are saved on this browser.
                  Offline use becomes available after the first complete
                  download.
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    close();
                    splashSet(true);
                    setTimeout(() => splashSet(false), 2200);
                  }}
                >
                  Replay studio ident
                </button>
                <details>
                  <summary>Atlas credits and licensing</summary>
                  <p>Jalapeño Seed Productions · Passport edition</p>
                  {Object.values(db.sources).map((s) => (
                    <p key={s.title}>
                      {sourceLink(s.url, s.title)} · {s.license}
                    </p>
                  ))}
                  <p>
                    {sourceLink(
                      "https://github.com/jalapenoseed/terra-cognita/blob/main/docs/world-sources.md",
                      "Database downloads, attribution and map conventions",
                    )}
                  </p>
                </details>
              </>
            )}
          </div>
        </div>
      )}
      {saveFail && (
        <div className="savealert" role="status">
          Browser storage is unavailable. This session’s progress stays in
          memory.
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./sw.js").catch(() => {}),
  );
