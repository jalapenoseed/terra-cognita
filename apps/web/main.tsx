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
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  BookOpenText,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Flag,
  Globe2,
  GraduationCap,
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
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  Atlas,
  homeView,
  type View,
  type Layer,
  projection,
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
import notesData from "../../content/fieldnotes.json";
import plateData from "../../content/plates.json";
import {
  type Country,
  type HistoryEvent,
  type Pair,
  languageNames,
} from "./types";
import { ambient, chime } from "./audio";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "./style.css";
const Lingua = lazy(() => import("./Lingua"));
const Campaigns = lazy(() => import("./campaigns"));
type Screen =
  | "atlas"
  | "country"
  | "languages"
  | "geography"
  | "history"
  | "journal"
  | "settings"
  | "challenges"
  | "campaigns";
type Registry = {
  countries: Country[];
  sources: Record<string, { title: string; url: string; license: string }>;
  revision: string;
};
const events = historyData as HistoryEvent[],
  notes: Record<string, { title: string; text: string; source: string }> =
    notesData,
  plates: Record<
    string,
    { title: string; artist: string; source: string; license: string }
  > = plateData;
const featured = ["JPN", "ITA", "EGY", "FRA"];
const nav = [
  { screen: "atlas", label: "Explore", icon: Compass },
  { screen: "languages", label: "Languages", icon: Languages },
  { screen: "geography", label: "Geography", icon: Globe2 },
  { screen: "history", label: "History", icon: History },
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
  const [screen, setScreen] = useState<Screen>("atlas"),
    [selected, select] = useState("JPN"),
    [peek, showPeek] = useState(true),
    [search, query] = useState(""),
    [searchOpen, searching] = useState(false),
    [view, setView] = useState<View>(() =>
      innerWidth < 661 ? { ...homeView, lon: 129, lat: 28 } : homeView,
    ),
    [layer, setLayer] = useState<Layer>("Physical"),
    [layers, layersOpen] = useState(false),
    [water, toggleWater] = useState(false),
    [lang, startLang] = useState("es"),
    [hist, historyCountry] = useState("JP"),
    [marker, setMarker] = useState<Pair | undefined>(),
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
      .then(setDB)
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
  const modal = screen !== "atlas" && !mapRound;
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
  const searchResults = useMemo(() => {
    const s = search.trim().toLocaleLowerCase();
    if (!s)
      return featured
        .map((id) => countries.find((x) => x.id === id))
        .filter((x): x is Country => !!x)
        .map((c) => ({ c, label: c.name, detail: c.subregion, pt: c.center }));
    type Hit = { c: Country; label: string; detail: string; pt: Pair };
    const exact: Hit[] = [],
      rest: Hit[] = [];
    for (const c of countries) {
      const match = (q: string) => q.toLowerCase().includes(s);
      if (
        match(c.name) ||
        match(c.officialName) ||
        [c.iso2, c.id].some((x) => x?.toLowerCase() === s)
      ) {
        (c.name.toLowerCase().startsWith(s) ? exact : rest).push({
          c,
          label: c.name,
          detail: c.subregion,
          pt: c.center,
        });
      }
      for (const city of c.cities || [])
        if (match(city.name))
          (city.name.toLowerCase() === s ? exact : rest).push({
            c,
            label: city.name,
            detail: c.name,
            pt: city.center,
          });
      if (
        c.capital.some(match) &&
        !c.cities.some((x) => c.capital.includes(x.name) && match(x.name))
      )
        rest.push({
          c,
          label: c.capital.find(match)!,
          detail: c.name,
          pt: c.center,
        });
    }
    return [...exact, ...rest].slice(0, 9);
  }, [countries, search]);
  function open(s: Screen) {
    setScreen(s);
    layersOpen(false);
    searching(false);
    query("");
    setQuiz([]);
    setMarker(undefined);
    bump((n) => n + 1);
  }
  function close() {
    open("atlas");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (searchOpen) {
          searching(false);
          searchField.current?.blur();
        } else if (layers) layersOpen(false);
        else if (screen !== "atlas") close();
        else showPeek(false);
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
  }, [screen, layers, searchOpen, modal]);
  function visit(x: Country, focus = false, pt?: Pair) {
    select(x.id);
    showPeek(true);
    setMarker(pt);
    searching(false);
    query("");
    setScreen("atlas");
    setProfile((p) =>
      p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
    );
    if (focus)
      setView((v) => ({
        ...v,
        lon: (pt || x.center)[0],
        lat: (pt || x.center)[1],
        zoom: Math.max(v.zoom, 1.8),
      }));
  }
  function fieldGuide() {
    if (c) {
      visit(c);
      setScreen("country");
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
      setView(homeView);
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
  const eligibleHistory = [...new Set(events.map((e) => e.country))]
    .map((iso) => countries.find((c) => c.iso2 === iso))
    .filter((x): x is Country => !!x)
    .sort((a, b) => a.name.localeCompare(b.name));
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
  const field = notes[c.iso2];
  const csEvents = events.filter((e) => e.country === c.iso2);
  const changeFeatured = (dir: number) => {
    const n =
      (featured.indexOf(c.id) + dir + featured.length) % featured.length;
    const item = countries.find((x) => x.id === featured[n]);
    if (item) {
      visit(item);
      if (view.zoom > 1.3 || view.globe)
        setView((v) => ({ ...v, lon: item.center[0], lat: item.center[1] }));
    }
  };
  return (
    <div
      className={
        "app" +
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
      <header className="mast">
        <button
          className="brand"
          onClick={close}
          aria-label="Terra Cognita home"
        >
          <img src="./compass.svg" alt="" />
          <span>
            Terra Cognita<small>World Mastery</small>
          </span>
        </button>
        <nav className="nav">
          {nav.map(({ screen: s, icon: Icon, label }) => (
            <button
              key={s}
              aria-current={
                screen === s || (s === "atlas" && screen === "country")
                  ? "page"
                  : undefined
              }
              onClick={() => open(s)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <div className="account">
          <button className="journalBtn" onClick={() => open("journal")}>
            <BookOpenText size={17} />
            <span>Field journal</span>
          </button>
          <button
            className="icon ghost"
            aria-label="Settings"
            onClick={() => open("settings")}
          >
            <SlidersHorizontal size={18} />
          </button>
        </div>
      </header>
      <main className="mapstage">
        <Atlas
          water={water}
          countries={countries}
          view={view}
          setView={setView}
          selected={selected}
          mastered={mastered}
          hiddenLabels={!!mapRound}
          colorblind={profile.settings.colorblind}
          layer={layer}
          marker={marker}
          onSelect={(id) => {
            const x = countries.find((c) => c.id === id);
            if (x) {
              if (mapRound) respond(x.name);
              else visit(x);
            }
          }}
        />
        <div className="vignette" />
        <div className="grain" />
        {!mapRound && (
          <>
            <div className="maptitle">
              <div className="kicker">
                <i /> Exploration atlas
              </div>
              <h1>World Atlas</h1>
              <span>Explore countries, cultures, and civilizations.</span>
            </div>
            <div className="searchbox">
              <div className="searchinput">
                <Search size={17} />
                <input
                  aria-label="Search countries and cities"
                  placeholder="Find a country or city…"
                  value={search}
                  ref={searchField}
                  onFocus={() => searching(true)}
                  onChange={(e) => {
                    query(e.target.value);
                    searching(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchResults.length) {
                      const r = searchResults[0];
                      visit(r.c, true, r.pt);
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
                <div className="results">
                  <small>
                    {search ? "Atlas index" : "Featured destinations"}
                  </small>
                  {searchResults.map((r, i) => (
                    <button key={i} onClick={() => visit(r.c, true, r.pt)}>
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
        <div className="maptools">
          <button
            className="icon"
            aria-label="Zoom in"
            onClick={() =>
              setView((v) => ({ ...v, zoom: Math.min(8, v.zoom * 1.35) }))
            }
          >
            <Plus size={19} />
          </button>
          <button
            className="icon"
            aria-label="Zoom out"
            onClick={() =>
              setView((v) => ({ ...v, zoom: Math.max(0.78, v.zoom / 1.35) }))
            }
          >
            <Minus size={19} />
          </button>
          <button
            className="icon"
            aria-label="Reset map view"
            onClick={() => {
              setView(
                innerWidth < 661
                  ? { ...homeView, lon: 129, lat: 28 }
                  : homeView,
              );
              setMarker(undefined);
            }}
          >
            <LocateFixed size={18} />
          </button>
        </div>
        {!mapRound && (
          <div className="map-options">
            <div className="projection">
              <button
                aria-pressed={!view.globe}
                onClick={() => setView((v) => ({ ...v, globe: false }))}
              >
                <Map size={14} />
                Atlas
              </button>
              <button
                aria-pressed={view.globe}
                onClick={() => setView((v) => ({ ...v, globe: true }))}
              >
                <Globe2 size={14} />
                Globe
              </button>
            </div>
            <button
              className="layerBtn"
              aria-expanded={layers}
              onClick={() => layersOpen(!layers)}
            >
              <Layers size={15} /> Layers
            </button>
            {layers && (
              <div className="layerpanel">
                <strong>Map layers</strong>
                <button
                  aria-pressed={water}
                  onClick={() => toggleWater(!water)}
                >
                  Rivers &amp; lakes {water && <Check size={16} />}
                </button>
                {(["Physical", "Political", "Mastery"] as Layer[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => {
                      setLayer(l);
                      layersOpen(false);
                    }}
                  >
                    {l}
                    {l === layer && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {!modal && !mapRound && peek && (
          <section
            className={"peek" + (!plate ? " noPlate" : "")}
            aria-label="Selected country"
          >
            <div
              className="peekart"
              style={
                plate
                  ? { backgroundImage: "url(./plates/" + c.iso2 + ".webp)" }
                  : undefined
              }
            >
              <span className="plaque">
                <Bookmark size={12} /> Field guide
              </span>
              <button
                className="peekclose icon"
                aria-label="Minimize country card"
                onClick={() => showPeek(false)}
              >
                <X size={14} />
              </button>
              {plate && <small>{plate.artist}</small>}
            </div>
            <div className="peekbody">
              <div className="eyebrow">
                {c.region} <i /> {c.subregion || c.kind}
              </div>
              <div className="countryrow">
                <h2>{c.name}</h2>
                <span className="folio">{c.id}</span>
              </div>
              <div className="summary">
                {c.capital[0] || c.kind}
                {c.languageNames[0] && "　·　" + c.languageNames[0]}
              </div>
              <div className="peekfoot">
                <button onClick={fieldGuide}>
                  Open field guide <ArrowRight size={16} />
                </button>
                <div>
                  <button
                    className="icon"
                    aria-label="Previous featured country"
                    onClick={() => changeFeatured(-1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className="icon"
                    aria-label="Next featured country"
                    onClick={() => changeFeatured(1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
        {!modal && !mapRound && !peek && (
          <button className="reopen" onClick={() => showPeek(true)}>
            <BookOpen size={15} /> {c.name} field guide
          </button>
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
        {!mapRound && (
          <div className="rose" aria-hidden="true">
            <span>N</span>
            <img src="./compass.svg" alt="" />
          </div>
        )}
        <footer className="mapstatus">
          <span>
            <i /> {layer} atlas
          </span>
          <span className="coords">
            {pos(view.lat, "N", "S")} &nbsp; {pos(view.lon, "E", "W")}
          </span>
          <span className="credit">Cartography · Natural Earth</span>
          <button onClick={() => open("challenges")}>
            <Flag size={13} /> Daily challenge
          </button>
        </footer>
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
                languages: "Language studio",
                geography: "Geography challenges",
                history: "History atlas",
                journal: "Field journal",
                settings: "Settings",
                challenges: "Daily challenge",
                campaigns: "Strategy and simulation",
                atlas: "World atlas",
              }[screen]
            }
            className="sheet"
          >
            <button
              className="close icon"
              aria-label="Return to atlas"
              onClick={close}
            >
              <X size={18} />
            </button>
            {screen === "country" && (
              <>
                {plate && (
                  <div
                    className="guideplate"
                    style={{
                      backgroundImage: "url(./plates/" + c.iso2 + ".webp)",
                    }}
                  />
                )}
                <div className="eyebrow">
                  <MapPin size={14} />
                  Country field guide · {c.id}
                </div>
                <h2>{c.name}</h2>
                <p className="lede">
                  {c.officialName} · {c.subregion || c.region}
                </p>
                <div className="facts">
                  {[
                    ["Capital", c.capital.join(" / ")],
                    ["Languages", c.languageNames.join(", ")],
                    ["Currency", c.currencies.join(", ")],
                    ["Total area", c.areaKm2?.toLocaleString() + " km²"],
                    [
                      "Population" +
                        (c.population ? " · " + c.population.year : ""),
                      c.population?.value.toLocaleString(),
                    ],
                    ["Mapped as", c.kind],
                  ]
                    .filter(([, v]) => v && !String(v).startsWith("undefined"))
                    .map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <b>{v}</b>
                      </div>
                    ))}
                </div>
                {c.note && <p className="note">{c.note}</p>}
                {field && (
                  <article className="reading">
                    <div className="eyebrow">From the field notes</div>
                    <h3>{field.title}</h3>
                    <p>{field.text}</p>
                    {sourceLink(field.source, "Read the source")}
                  </article>
                )}
                <div className="actionrow">
                  {c.languages
                    .filter((l) => languageNames[l])
                    .map((l) => (
                      <button
                        key={l}
                        className="secondary"
                        onClick={() => {
                          startLang(l);
                          open("languages");
                        }}
                      >
                        <Languages size={15} />
                        {languageNames[l]} phrases
                      </button>
                    ))}
                  {csEvents.length > 0 && (
                    <button
                      className="secondary"
                      onClick={() => {
                        historyCountry(c.iso2);
                        open("history");
                      }}
                    >
                      <History size={15} />
                      Explore timeline
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => {
                      visit(c, true);
                      showPeek(false);
                    }}
                  >
                    <Crosshair size={15} />
                    Locate on map
                  </button>
                </div>
                <details>
                  <summary>Places, sources and map notes</summary>
                  <p>
                    Major places in this atlas:{" "}
                    {c.cities.map((x) => x.name).join(", ") || "No city record"}
                    .
                  </p>
                  <p>
                    Neighbors:{" "}
                    {c.neighbors
                      .map(
                        (id) => countries.find((x) => x.id === id)?.name || id,
                      )
                      .join(", ") || "None listed"}
                    .
                  </p>
                  <p>
                    Source-reported · Revised {db.revision}. Natural Earth uses
                    generalized, de facto boundaries. Mapped units include
                    territories and disputed areas.
                  </p>
                  {c.sources.map(
                    (id) =>
                      db.sources[id] && (
                        <p key={id}>
                          {sourceLink(db.sources[id].url, db.sources[id].title)}{" "}
                          · {db.sources[id].license}
                        </p>
                      ),
                  )}
                  {plate && (
                    <p>
                      {sourceLink(plate.source, plate.title)} · {plate.artist} ·{" "}
                      {plate.license}
                    </p>
                  )}
                </details>
              </>
            )}
            {screen === "languages" && (
              <Suspense fallback={<p>Opening phrasebook…</p>}>
                <Lingua
                  initial={lang}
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
            {screen === "history" && (
              <>
                <div className="eyebrow">
                  <History size={14} />
                  Chronos · Historical atlas
                </div>
                <h2>Through time</h2>
                {quiz.length ? (
                  qbody
                ) : (
                  <>
                    <div className="selectrow">
                      <label>
                        Country timeline
                        <select
                          value={hist}
                          onChange={(e) => historyCountry(e.target.value)}
                        >
                          {eligibleHistory.map((c) => (
                            <option key={c.id} value={c.iso2}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="timeline">
                      {events
                        .filter((e) => e.country === hist)
                        .map((e) => (
                          <article key={e.id}>
                            <small>{e.date}</small>
                            <h3>{e.title}</h3>
                            <p>{e.summary}</p>
                            <div className="actionrow">
                              <button
                                className="textbtn"
                                onClick={() => {
                                  const x = countries.find(
                                    (c) => c.iso2 === e.country,
                                  );
                                  if (x) {
                                    visit(x, true, [e.lon, e.lat]);
                                    showPeek(false);
                                  }
                                }}
                              >
                                <MapPin size={13} />
                                {e.place}
                              </button>
                              {sourceLink(e.source, e.attribution)}
                            </div>
                          </article>
                        ))}
                    </div>
                    <button
                      className="primary"
                      onClick={() => startQuiz("chronology")}
                    >
                      Play chronology challenge
                    </button>
                  </>
                )}
              </>
            )}
            {screen === "journal" && (
              <>
                <div className="eyebrow">
                  <BookOpenText size={14} />
                  Player profile
                </div>
                <h2>Field journal</h2>
                <p className="lede">
                  {rank} · Level {ranksIndex + 1} · {profile.xp} XP
                </p>
                <div className="meter">
                  <i style={{ width: (profile.xp % 100) + "%" }} />
                </div>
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
                  <Flag size={14} />
                  Field assignment
                </div>
                <h2>Daily challenge</h2>
                <p className="lede">
                  Identify five capital cities. Everyone receives the same set
                  for {new Date().toISOString().slice(0, 10)} UTC.
                </p>
                <button
                  className="primary"
                  onClick={() => startQuiz("capital", true)}
                >
                  Begin daily challenge
                </button>
                <button className="listbtn" onClick={() => open("campaigns")}>
                  <span>
                    <b>World systems lab</b>
                    <small>
                      Play a strategy match or an energy transition scenario.
                    </small>
                  </span>
                  <ArrowRight size={16} />
                </button>
              </>
            )}
            {screen === "campaigns" && (
              <Suspense fallback={<p>Opening scenarios…</p>}>
                <Campaigns
                  countries={countries}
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
                    ["sound", "Answer feedback sounds"],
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
                  <p>Jalapeño Seed Productions · First field edition</p>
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
