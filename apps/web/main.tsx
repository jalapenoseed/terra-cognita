import International, { remember, saved } from "./International";
import { codes, detect } from "../../packages/world-languages";
import "./tutor-entry.css";
import { hasAtlasDispatch } from "../../packages/atlas-dispatch/catalog";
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
  decodeLink,
  linkTo,
  pageLabel,
  type Screen,
  type Destination,
  type NavEntry,
  type AtlasLocation,
} from "./navigation";
import { CountryFlag } from "./AtlasEmblem";
import ExploreDesk, { AtlasTrail } from "./ExploreDesk";
import {
  arrivalGlobe,
  countryView,
  maxZoom,
  regionalView,
  regionOf,
  wholeEarth,
  type AtlasAddress,
} from "../../packages/map-engine/exploration";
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
import "./explore.css";
const AtlasDispatch = lazy(() => import("./AtlasDispatch"));
const TutorEntry = lazy(() => import("./TutorEntry"));
const CountryRun = lazy(() => import("./CountryRun"));
const Lingua = lazy(() => import("./Lingua"));
const Campaigns = lazy(() => import("./campaigns"));
const CountryGuide = lazy(() => import("./CountryGuide"));
const BoliviaFieldwork = lazy(() => import("./BoliviaFieldwork"));
const FieldExercise = lazy(() => import("./FieldExercise"));
const HistoryReader = lazy(() => import("./HistoryReader"));
const FieldTrips = lazy(() => import("./FieldTrips"));
const incoming = decodeLink(location.hash);
const savedEntry = history.state?.terra as NavEntry | undefined;
const initialEntry: NavEntry =
  location.hash &&
  savedEntry &&
  linkTo(savedEntry.destination) === location.hash
    ? savedEntry
    : { destination: incoming };
const initialAddress = initialEntry.location?.address ||
  initialEntry.destination.address || { level: "country" as const };
type Registry = {
  countries: Country[];
  sources: Record<string, { title: string; url: string; license: string }>;
  revision: string;
};
const events = historyData as HistoryEvent[];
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
const nav = [
  { screen: "atlas", label: "Explore", icon: Compass },
  { screen: "languages", label: "Languages", icon: Languages },
  { screen: "geography", label: "Geography", icon: Globe2 },
  { screen: "history", label: "History", icon: History },
] as const;
const pos = (n: number, positive: string, negative: string) =>
  Math.abs(n).toFixed(1) + "° " + (n < 0 ? negative : positive);
const requested = new URLSearchParams(location.search).get("world");
const base = [requested, saved("from")].find((v): v is string => !!v && codes.includes(v)) || detect(navigator.languages || [navigator.language]);
function App() {
  const [international, setInternational] = useState(initialEntry.destination.screen === "atlas" && (requested !== null || (!location.hash && (saved("active") ? saved("active")==="yes" : base!=="en"))));
  function switchAtlas(active:boolean) {
    setMenuOpen(false);
    remember("active",active?"yes":"no");
    setInternational(active);
    if (!active && requested !== null) {
      const url=new URL(location.href);
      url.searchParams.delete("world");
      url.searchParams.delete("learn");
      history.replaceState(history.state,"",url);
    }
  }
  const [db, setDB] = useState<Registry | null>(null),
    [loadError, fail] = useState(false),
    [showIdent, replayIdent] = useState(false),
    [address, setAddress] = useState<AtlasAddress>(initialAddress),
    [profile, setProfile] = useState<Journal>(() => {
      try {
        return read(localStorage.getItem("terra-cognita-v1"));
      } catch {
        return fresh();
      }
    }),
    [saveFail, saveError] = useState(false);
  const [screen, setScreen] = useState<Screen>(initialEntry.destination.screen),
    [selected, select] = useState(initialEntry.destination.id),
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
    [water, toggleWater] = useState(initialAddress.level === "country"),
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
  const mapFrame = useRef<HTMLDivElement>(null);
  const registry = useRef<Registry | null>(null);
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
        registry.current = data;
        const target =
          data.countries.find((x) => x.id === initialEntry.destination.id) ||
          data.countries[0];
        select(target.id);
        if (!initialEntry.location && incoming.screen !== "trips")
          frameAtlas(initialAddress, target, undefined, true);
        setDB(data);
      })
      .catch(() => fail(true));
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
  const simOpen = screen === "simulations" || screen === "campaigns";
  const tripOpen = screen === "trips";
  const tutorOpen = screen === "tutor";
  const runOpen = screen === "expedition";
  const dispatchOpen = screen === "dispatch";
  const modal = screen !== "atlas" && !mapRound && !tripOpen && !runOpen && !tutorOpen && !dispatchOpen;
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
    address,
  };
  const locationNow: AtlasLocation = {
    address,
    id: selected,
    view,
    point: marker,
    label: markerLabel,
  };
  const [simulationRecord, setSimulationRecord] = useState(() => {
    let saved;
    try {
      saved = JSON.parse(
        localStorage.getItem("terra-cognita.simulations.v1") || "null",
      );
    } catch {
      /* Private browsing */
    }
    return {
      strategyWins: Number.isSafeInteger(saved?.strategyWins)
        ? Number(saved.strategyWins)
        : profile.strategyWins,
      energyWins: Number.isSafeInteger(saved?.energyWins)
        ? Number(saved.energyWins)
        : profile.energyWins,
    };
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "terra-cognita.simulations.v1",
        JSON.stringify(simulationRecord),
      );
    } catch {
      /* The arcade still works for the current session. */
    }
  }, [simulationRecord]);
  const locationRef = useRef(locationNow);
  locationRef.current = locationNow;
  useEffect(() => {
    if (screen !== "atlas" || !db || !location.hash) return;
    const timer = setTimeout(() => {
      const loc = locationRef.current;
      const d: Destination = {
        screen: "atlas",
        id: loc.id,
        address: loc.address,
      };
      if (linkTo(d) === location.hash)
        history.replaceState(
          { terra: { destination: d, location: loc } },
          "",
          location.hash,
        );
    }, 200);
    return () => clearTimeout(timer);
  }, [screen, db, address, selected, markerLabel, view]);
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
  const flyTo = React.useCallback(
    (point: Pair, zoom: number, offset = 0, globe?: boolean) => {
      cancelAnimationFrame(flight.current);
      const start = locationRef.current.view;
      const end = {
        ...start,
        globe: globe ?? start.globe,
        lon: point[0],
        lat: Math.max(-89, Math.min(89, point[1] + offset)),
        zoom,
      };
      if (noMotion.current) {
        setView(end);
        return;
      }
      const delta = ((end.lon - start.lon + 540) % 360) - 180;
      const descending = start.globe && !end.globe;
      const ascending = !start.globe && end.globe;
      const duration = descending || ascending ? 760 : 440;
      const begin = performance.now();
      let previousFrame = -Infinity;
      const ease = (n: number) => n * n * (3 - 2 * n);
      const zoomBetween = (a: number, b: number, n: number) =>
        a * Math.pow(b / a, n);
      const animate = (t: number) => {
        const span = Math.min(1, (t - begin) / duration);
        if (span === 1) {
          setView(end);
          return;
        }
        const p = ease(span);
        let globe = end.globe,
          zoom = zoomBetween(start.zoom, end.zoom, p),
          travel = p;
        if (descending) {
          // Rotate and approach the selected land on the sphere, then resolve the regional relief.
          globe = span < 0.58;
          travel = ease(Math.min(1, span / 0.68));
          zoom = globe
            ? zoomBetween(start.zoom, 2.35, ease(span / 0.58))
            : zoomBetween(
                Math.min(end.zoom, 2.5),
                end.zoom,
                ease((span - 0.58) / 0.42),
              );
        } else if (ascending) {
          globe = span >= 0.35;
          travel = ease(Math.max(0, (span - 0.25) / 0.75));
          zoom = globe
            ? zoomBetween(2.35, end.zoom, ease((span - 0.35) / 0.65))
            : zoomBetween(
                start.zoom,
                Math.min(start.zoom, 2.5),
                ease(span / 0.35),
              );
        }
        if (!globe || t - previousFrame >= 32) {
          previousFrame = t;
          setView({
            globe,
            zoom,
            lon: ((start.lon + travel * delta + 540) % 360) - 180,
            lat: start.lat + (end.lat - start.lat) * travel,
          });
        }
        flight.current = requestAnimationFrame(animate);
      };
      flight.current = requestAnimationFrame(animate);
    },
    [],
  );
  useEffect(() => () => cancelAnimationFrame(flight.current), []);
  useEffect(() => {
    if (!c || screen !== "atlas" || address.level === "world") return;
    const turn = () => frameAtlas(address, c, marker, true);
    window.addEventListener("orientationchange", turn);
    return () => window.removeEventListener("orientationchange", turn);
  }, [screen, address, c, marker]);
  function frameAtlas(
    where: AtlasAddress,
    country: Country,
    point?: Pair,
    immediate = false,
  ) {
    cancelAnimationFrame(flight.current);
    // Measure after the layout has reserved space for the region or country desk.
    flight.current = requestAnimationFrame(() => {
      const w = mapFrame.current?.clientWidth || innerWidth,
        h = mapFrame.current?.clientHeight || innerHeight;
      let target =
        where.level === "world"
          ? arrivalGlobe
          : where.level === "region"
            ? regionalView(where.region, w, h)
            : countryView(country, w, h);
      if (point)
        target = {
          ...target,
          lon: point[0],
          lat: point[1],
          zoom: Math.min(100, Math.max(12, target.zoom * 1.35)),
        };
      if (immediate) setCamera(target);
      else flyTo([target.lon, target.lat], target.zoom, 0, target.globe);
    });
  }
  const focusTrip = React.useCallback(
    (x: Country, point: Pair, label: string) => {
      select(x.id);
      setAddress({ level: "country" });
      setMarker(point);
      setMarkerLabel(label);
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
    setAddress(loc.address || { level: "country" });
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
    else if (d.address) setAddress(d.address);
  }
  useEffect(() => {
    const back = () => {
      const entry = history.state?.terra as NavEntry | undefined;
      previousMap.current = null;
      if (entry?.destination) {
        applyEntry(entry);
        if (entry.destination.screen === "atlas" && !entry.location) {
          const target = registry.current?.countries.find(
            (c) => c.id === entry.destination.id,
          );
          if (target) {
            const place = entry.destination.address || {
              level: "country" as const,
            };
            setMarker(undefined);
            setMarkerLabel("");
            toggleWater(place.level === "country");
            frameAtlas(place, target);
          }
        }
      } else {
        const d = decodeLink(location.hash);
        applyEntry({ destination: d });
        const place = d.address || { level: "country" as const };
        setAddress(place);
        const target = registry.current?.countries.find((c) => c.id === d.id);
        if (target) frameAtlas(place, target, undefined, true);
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
    }
    const next: Destination = {
      ...destination,
      screen: s,
      id: loc.id,
      context: undefined,
      ...(s === "history" ? { historyCountry: c?.iso2 || c?.id || hist } : {}),
      ...changes,
    };
    if (changes.id && changes.id !== selected)
      next.address = { level: "country" };
    const entry: NavEntry = {
      destination: next,
      location: { ...loc, id: next.id, address: next.address },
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
    if (
      c &&
      (screen === "expedition" || screen === "tutor" || screen === "dispatch" ||
        screen === "trips" ||
        (screen !== "atlas" && address.level === "country" && !marker))
    ) {
      travelAtlas({ level: "country" }, c);
    } else open("atlas");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (international) return;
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
        } else if (c && address.level === "country") visitRegion(regionOf(c));
        else if (c && address.level === "region") travelAtlas(wholeEarth, c);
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
  }, [
    international,
    screen,
    layers,
    searchOpen,
    modal,
    backTo,
    menuOpen,
    controlsOpen,
    address,
    c,
    view,
  ]);
  function travelAtlas(
    where: AtlasAddress,
    x: Country,
    pt?: Pair,
    label?: string,
  ) {
    const next: Destination = { screen: "atlas", id: x.id, address: where };

    const old = linkTo(destination),
      url = linkTo(next);
    if (old !== url || screen !== "atlas") {
      history.replaceState(
        {
          terra: {
            destination,
            location: previousMap.current || locationRef.current,
            back: backTo,
          },
        },
        "",
        old,
      );
      history.pushState({ terra: { destination: next } }, "", url);
    } else history.replaceState({ terra: { destination: next } }, "", url);
    previousMap.current = null;
    applyEntry({ destination: next });
    setAddress(where);
    setMarker(pt);
    setMarkerLabel(label || "");
    setLayer("Physical");
    toggleWater(where.level === "country");
    playExpeditionCue(
      where.level === "world" ? "select" : "travel",
      profile.settings.sound,
    );
    frameAtlas(where, x, pt);
    if (where.level === "country")
      setProfile((p) =>
        p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
      );
  }
  function visit(x: Country, pt?: Pair, label?: string) {
    const isPin = !!label && label !== x.name;
    travelAtlas(
      { level: "country" },
      x,
      isPin ? pt : undefined,
      isPin ? label : undefined,
    );
  }
  function visitRegion(region: string) {
    const anchor = countries.find((x) => regionOf(x) === region);
    if (anchor) travelAtlas({ level: "region", region }, anchor);
  }
  function enterCountry(x: Country, travel = false, passport = false) {
    playExpeditionCue(travel ? "travel" : "select", profile.settings.sound);
    const hasCourse = x.languages.some((code) => Object.hasOwn(languageNames, code));
    open(hasCourse && !passport ? "tutor" : "expedition", { id: x.id, address: { level: "country" } });
    setMarker(undefined);
    setMarkerLabel("");
    setProfile((p) =>
      p.visits.includes(x.id) ? p : { ...p, visits: [...p.visits, x.id] },
    );
    frameAtlas({ level: "country" }, x);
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
  if(international && db && c) return <International countries={countries} country={c} base={saved("from") && codes.includes(saved("from")) && requested===null ? saved("from"):base} profile={profile} onRecord={(key,ok)=>setProfile(p=>record(p,key,ok))} onClose={()=>switchAtlas(false)}/>;
  if (!db || !c)
    return (
      <main className="loading">
        <img src="./compass.svg" alt="" />
        <h1>Terra Cognita</h1>
        <p>
          {international && !loadError ? "…" : loadError
            ? "The atlas could not be loaded."
            : "Opening the world atlas…"}
        </p>
        {loadError && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  return (
    <div
      className={
        "app expedition-app screen-" +
        screen +
        " scope-" +
        address.level +
        (profile.settings.contrast ? " contrast" : "") +
        (profile.settings.large ? " large" : "") +
        (profile.settings.motion ? " reduced" : "")
      }
    >
      {showIdent && (
        <div className="ident" aria-hidden="true">
          <img src="./compass.svg" alt="" />
          <span>Jalapeño Seed Productions</span>
          <b>Terra Cognita</b>
        </div>
      )}
      <header className="gamehud">
        <button
          className="gamebrand"
          onClick={() => travelAtlas(wholeEarth, c)}
          aria-label="Terra Cognita home"
        >
          <img src="./compass.svg" alt="" />
          <span>
            Terra <b>Cognita</b>
          </span>
        </button>
        {screen === "atlas" && (
          <div className="searchbox">
            <div className="searchinput">
              <Search size={17} />
              <input
                aria-label="Search countries and cities"
                placeholder="Find a country or city"
                value={search}
                ref={searchField}
                aria-controls={searchOpen ? "atlas-search-results" : undefined}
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
                    visit(r.c, r.pt, r.label);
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
                    onClick={() => visit(r.c, r.pt, r.label)}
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
        )}
        {!simOpen && (
          <div className="hudactions">
            <button
              className="sim-key"
              title="Simulations"
              aria-label="Simulations"
              onClick={() => open("simulations")}
            >
              <Gamepad2 size={17} />
              <span>Simulations</span>
            </button>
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
        )}
        {menuOpen && (
          <>
            <button
              className="menu-shade"
              tabIndex={-1}
              aria-label="Dismiss game menu"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="game-menu" aria-label="Game menu">
              {screen==="atlas" && <button onClick={()=>switchAtlas(true)}><Languages size={18}/> World languages <ChevronRight size={15}/></button>}
              {nav.map(({ screen: mode, icon: Icon, label }) => (
                <button
                  key={mode}
                  onClick={() =>
                    mode === "atlas" ? travelAtlas(wholeEarth, c) : open(mode)
                  }
                >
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
        <div className="atlas-frame" ref={mapFrame}>
          <Atlas
            water={water}
            countries={countries}
            view={view}
            setView={setCamera}
            selected={
              screen === "atlas" && address.level !== "country" ? "" : selected
            }
            scope={screen === "atlas" ? address : undefined}
            mastered={mastered}
            reducedMotion={noMotion.current}
            hiddenLabels={!!mapRound}
            colorblind={profile.settings.colorblind}
            layer={layer}
            marker={marker}
            markerLabel={markerLabel}
            onCity={
              tripOpen ||
              mapRound ||
              runOpen ||
              tutorOpen || dispatchOpen ||
              modal ||
              address.level !== "country"
                ? undefined
                : (x, city) => visit(x, city.center, city.name)
            }
            onSelect={(id) => {
              const x = countries.find((c) => c.id === id);
              if (x) {
                if (mapRound) respond(x.name);
                else if (screen === "atlas") {
                  if (
                    address.level === "world" ||
                    (address.level === "region" &&
                      regionOf(x) !== address.region)
                  )
                    visitRegion(regionOf(x));
                  else visit(x);
                }
              }
            }}
          />
        </div>
        <div className="vignette" />
        <div className="grain" />
        {screen === "atlas" && (
          <AtlasTrail
            address={address}
            country={c}
            onWorld={() => travelAtlas(wholeEarth, c)}
            onRegion={visitRegion}
          />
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
                        zoom: Math.min(maxZoom(view.globe), view.zoom * 1.35),
                      })
                    }
                  >
                    <Plus size={18} />
                  </button>
                  <button
                    aria-label="Reset map view"
                    onClick={() => {
                      if (screen === "atlas") frameAtlas(address, c);
                      else setCamera(homeView);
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
                        onClick={() =>
                          setCamera({
                            ...view,
                            zoom: Math.min(3, view.zoom),
                            globe: true,
                          })
                        }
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
        {screen === "atlas" && (
          <ExploreDesk
            onInternational={()=>switchAtlas(true)}
            address={address}
            country={c}
            countries={countries}
            marker={markerLabel}
            onRegion={visitRegion}
            onCountry={visit}
            onCity={(city) => visit(c, city.center, city.name)}
            onGuide={fieldGuide}
            onHistory={() =>
              open("history", { historyCountry: c.iso2 || c.id })
            }
            onGeography={() => open("practice")}
            onMapChallenge={hasAtlasDispatch(c.id, c) ? () => open("dispatch", {id:c.id, address:{level:"country"}}) : undefined}
            onPhrase={(code) =>
              open("languages", { lang: code, context: c.name })
            }
            onRun={() => enterCountry(c)}
            onStartStory={(country) => enterCountry(country)}
            onSite={(point, name) => visit(c, point, name)}
          />
        )}
        {dispatchOpen && (
          <section className="tutor-dock" aria-label={c.name + " map challenge"} key={c.id}>
            <Suspense fallback={<p className="run-loading">Unfolding your map…</p>}>
              {hasAtlasDispatch(c.id, c)
                ? <AtlasDispatch countryId={c.id} country={c} onCloseLabel="Back to map" onClose={close} onCue={(cue) => playExpeditionCue(cue, profile.settings.sound)} />
                : <div className="tutor-arrival"><div className="tutor-departure"><h1>{c.name}</h1><p>Explore this country’s field guide and try its geography questions.</p><button onClick={() => open("practice")}>Start field exercise</button><button className="tutor-back" onClick={close}>Back to map</button></div></div>}
            </Suspense>
          </section>
        )}
        {tutorOpen && (
          <section className="tutor-dock" aria-label={c.name + " local story"} key={c.id}>
            <Suspense fallback={<p className="run-loading">Arriving in {c.name}…</p>}>
              <TutorEntry
                country={c}
                mastery={profile.recall}
                reducedMotion={noMotion.current}
                soundEnabled={profile.settings.sound}
                onSoundChange={(enabled) => setProfile(p => ({...p, settings: {...p.settings, sound: enabled}}))}
                onRecord={(key, correct) => setProfile(p => record(p, key, correct))}
                onCue={(cue) => playExpeditionCue(cue, profile.settings.sound)}
                onLeave={close}
                onDossier={fieldGuide}
                onLanguage={(code) => open("languages", {lang: code, context: c.name})}
              />
            </Suspense>
          </section>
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
                  if (next) enterCountry(next, true, true);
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
          <span>
            {screen === "atlas" &&
            address.level === "world" &&
            view.globe &&
            layer === "Physical"
              ? "NASA Earth Observatory"
              : "Natural Earth"}
          </span>
        </div>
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
                simulations: "Simulations arcade",
                atlas: "World atlas",
                expedition: "Country expedition",
                tutor: "Local story",
                dispatch: "Map challenge",
              }[screen]
            }
            className={"sheet sheet-" + screen}
          >
            <button
              className="close icon"
              aria-label="Return to atlas"
              onClick={close}
            >
              {simOpen ? (
                <>
                  <Globe2 size={15} /> Back to atlas
                </>
              ) : (
                <X size={18} />
              )}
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
                      point,
                      label ||
                        x.cities.find(
                          (city) =>
                            city.center === point ||
                            (city.center[0] === point?.[0] &&
                              city.center[1] === point?.[1]),
                        )?.name,
                    );
                  }}
                />
              </Suspense>
            )}
            {screen === "practice" && (
              <Suspense fallback={<p>Preparing field check…</p>}>
                {c.id === "BOL" ? (
                  <BoliviaFieldwork onAnswer={grade} onComplete={finish} />
                ) : (
                  <FieldExercise
                    key={c.id}
                    country={c}
                    countries={countries}
                    onAnswer={grade}
                    onComplete={finish}
                    onReturn={() => open("country")}
                  />
                )}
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
                    {address.level === "country" && (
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
                    )}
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
                        visit(x, [e.lon, e.lat], e.place);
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
              </>
            )}
            {screen === "challenges" && (
              <>
                <div className="eyebrow">
                  <Gamepad2 size={15} />
                  Geography
                </div>
                <h2>Daily challenge</h2>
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
            {screen === "simulations" && (
              <>
                <div className="eyebrow">
                  <Gamepad2 size={16} />
                  Terra Cognita Arcade
                </div>
                <h2>Simulations</h2>
                <div className="scenario-library">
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
                </div>
                <div className="sim-record">
                  Trading victories · {simulationRecord.strategyWins}　 Energy
                  targets · {simulationRecord.energyWins}
                </div>
              </>
            )}
            {screen === "campaigns" && (
              <Suspense fallback={<p>Opening scenarios…</p>}>
                <Campaigns
                  countries={countries}
                  initialMode={campaign}
                  finish={(mode, win) => {
                    if (win)
                      setSimulationRecord((p) =>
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
                    replayIdent(true);
                    setTimeout(() => replayIdent(false), 2200);
                  }}
                >
                  Replay studio ident
                </button>
                <details>
                  <summary>Atlas credits and licensing</summary>
                  <p>Jalapeño Seed Productions · Living atlas</p>
                  <p>
                    {sourceLink(
                      "./licenses/earth-surfaces.md",
                      "Earth imagery, relief and credits",
                    )}
                  </p>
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
