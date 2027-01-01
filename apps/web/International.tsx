import { useEffect, useMemo, useState, useRef } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronRight,
  Globe2,
  Languages,
  Volume2,
  X,
  Headphones,
  PenLine,
  ListChecks,
  RotateCcw,
  Download,
} from "lucide-react";
import type { Country } from "./types";
import type { Journal } from "../../packages/progression";
import {
  localCourse,
  choices,
  codes,
  direction,
  ids,
  keyFor,
  packs,
  selectRound,
  ui,
} from "../../packages/world-languages";
import { accepts } from "../../packages/lingua";
import { shuffled } from "../../packages/quiz-engine";
import { Atlas } from "../../packages/map-engine/Atlas";
import { useTutorVoice } from "./useTutorVoice";
import TutorStreet from "./TutorStreet";
import events from "../../content/history.json";
import "./international.css";

type Props = {
  portable?: boolean;
  countries: Country[];
  country: Country;
  base: string;
  profile: Journal;
  onRecord: (key: string, hit: boolean) => void;
  onClose: () => void;
};
type Page = "atlas" | "book" | "practice" | "review" | "capital" | "history";
export function remember(k: string, v: string) {
  try {
    localStorage.setItem("tc.world." + k, v);
  } catch {}
}
export function saved(k: string) {
  try {
    return localStorage.getItem("tc.world." + k) ?? "";
  } catch {
    return "";
  }
}
const preferred: Record<string, string> = {
  en: "US",
  pt: "BR",
  es: "ES",
  sw: "TZ",
  ar: "EG",
  zh: "CN",
  ur: "PK",
  he: "IL",
};
export default function International({
  portable,
  countries,
  country,
  base,
  profile,
  onRecord,
  onClose,
}: Props) {
  const [from, setFrom] = useState(base);
  const [to, setTo] = useState(() => {
    const p =
      new URLSearchParams(location.search).get("learn") ||
      (!location.hash.startsWith("#atlas/") ? saved("to") : "");
    return codes.includes(p) && p !== base
      ? p
      : country.languages.find((c) => codes.includes(c) && c !== base) ||
          (base === "ja" ? "es" : "ja");
  });
  const [page, setPage] = useState<Page>("atlas");
  const [run, rerun] = useState(0);
  const [immersion, immerse] = useState(saved("immersion") === "yes");
  const t = ui[from];
  const places = useMemo(() => {
    const names = new Intl.DisplayNames([packs[from].locale], {
      type: "region",
      fallback: "none",
    });
    return countries.map((c) => ({
      ...c,
      name: (/^[A-Z]{2}$/.test(c.iso2) && names.of(c.iso2)) || c.name,
    }));
  }, [countries, from]);
  const home = (code: string) =>
    places.find(
      (c) => c.iso2 === (preferred[code] || packs[code].locale.split("-")[1]),
    ) ||
    places.find((c) => c.languages.includes(code)) ||
    country;
  const [place, setPlace] = useState(() =>
    location.hash.startsWith("#atlas/")
      ? country.id
      : places.find((c) => c.id === saved("place") && c.languages.includes(to))
          ?.id || home(to).id,
  );
  const c = places.find((c) => c.id === place)!;
  const frame = (x: Country) => ({
    lon: x.center[0],
    lat: x.center[1],
    zoom: 1.08,
    globe: true,
  });
  const [view, setView] = useState(() => frame(c));

  const area = useRef<HTMLElement>(null);
  const open = (p: Page) => {
    setPage(p);
    rerun((v) => v + 1);
    area.current?.scrollTo(0, 0);
  };
  useEffect(() => {
    document.documentElement.lang = from;
    remember("from", from);
    remember("to", to);
    remember("place", place);
    return () => {
      document.documentElement.lang = "en";
    };
  }, [from, to, place]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") page === "atlas" ? onClose() : open("atlas");
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [page, onClose]);
  function pair(a: string, b: string) {
    setFrom(a);
    setTo(b);
    if (to !== b && !c.languages.includes(b)) {
      const h = home(b);
      setPlace(h.id);
      setView(frame(h));
    }
    open("atlas");
  }
  function visit(id: string) {
    const dest = places.find((x) => x.id === id);
    if (!dest) return;
    setPlace(id);
    setView(frame(dest));
    const local = dest.languages.filter((x) => codes.includes(x) && x !== from);
    if (local.length && !local.includes(to)) setTo(local[0]);
  }
  const options = codes.map((code) => (
    <option dir="auto" lang={code} key={code} value={code}>
      {ui[code].name}
    </option>
  ));
  const done = ids.filter((id) => profile.recall[keyFor(to, id)]?.right).length;
  const due = ids.filter(
    (id) => (profile.recall[keyFor(to, id)]?.due ?? Infinity) <= Date.now(),
  ).length;
  const course = localCourse(to, c.iso2);
  const props = { from, to, profile, onRecord, immersion, c, open };
  const langNames = new Intl.DisplayNames([packs[from].locale], {
    type: "language",
  });
  function exportPack() {
    const file = new Blob(
      [
        JSON.stringify(
          {
            locale: course.locale,
            review: packs[to].review,
            interface: ui[to],
            phrases: course.phrases,
            romanization: packs[to].romanization,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "Terra-Cognita-" + to + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  return (
    <main
      ref={area}
      className={
        "intl" +
        (profile.settings.large ? " big" : "") +
        (profile.settings.motion ? " still" : "")
      }
      dir={direction(from)}
      lang={from}
    >
      <header>
        <button onClick={() => open("atlas")}>
          <img src="./compass.svg" alt="" />
          Terra Cognita
        </button>
        <small>{profile.xp} XP</small>
        {(!portable || page !== "atlas") && (
          <button
            onClick={() => (page === "atlas" ? onClose() : open("atlas"))}
          >
            <X size={16} />
            {page === "atlas" ? <bdi lang="en">English</bdi> : t.atlas}
          </button>
        )}
      </header>
      {page === "atlas" ? (
        <div className="iw-layout">
          <div className="iw-globe" dir="ltr">
            <Atlas
              label={t.atlas}
              continentNames={[
                t.northAmerica,
                t.southAmerica,
                t.europe,
                t.africa,
                t.asia,
                t.australia,
              ]}
              water={false}
              countries={places}
              view={view}
              setView={setView}
              selected={place}
              layer="Physical"
              mastered={new Set()}
              hiddenLabels={false}
              colorblind={profile.settings.colorblind}
              reducedMotion={profile.settings.motion}
              onSelect={visit}
            />
          </div>
          <section className="iw-panel">
            <div className="iw-row">
              <Languages size={20} />
              <span>
                {t.atlas} · {codes.length}
              </span>
              <small>{t.draft}</small>
            </div>
            <div className="iw-pair">
              <label>
                {t.speak}
                <select
                  value={from}
                  onChange={(e) =>
                    pair(e.target.value, e.target.value === to ? from : to)
                  }
                >
                  {options}
                </select>
              </label>
              <button aria-label={t.swap} onClick={() => pair(to, from)}>
                <ArrowLeftRight size={21} />
              </button>
              <label>
                {t.learn}
                <select
                  value={to}
                  onChange={(e) =>
                    pair(e.target.value === from ? to : from, e.target.value)
                  }
                >
                  {options}
                </select>
              </label>
            </div>
            <label>
              {t.destination}
              <select value={place} onChange={(e) => visit(e.target.value)}>
                {[...places]
                  .sort((a, b) => a.name.localeCompare(b.name, from))
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="iw-info" aria-live="polite">
              {c.capital.length > 0 && (
                <span>
                  {t.capital} · <bdi>{c.capital.join(" / ")}</bdi>
                </span>
              )}
              {c.population && (
                <span>
                  {" "}
                  {c.population.value.toLocaleString(from)} ({c.population.year}
                  )
                </span>
              )}
            </div>
            <div className="iw-info">
              {c.languages.map((l) => (
                <bdi key={l}>
                  {/^[a-z]{2,3}$/.test(l) ? langNames.of(l) : l}
                </bdi>
              ))}
              {!c.languages.includes(to) && (
                <strong>
                  ↪ {t.learn} · {ui[to].name}
                </strong>
              )}
            </div>
            <button className="iw-main" onClick={() => open("practice")}>
              <Globe2 size={20} />
              {t.practice} · {langNames.of(course.locale)} <ChevronRight />
            </button>
            <div className="iw-grid">
              <button onClick={() => open("book")}>
                <BookOpen size={17} />
                {t.book} <bdi>{done}/50</bdi>
              </button>
              <button onClick={() => open("review")}>
                <RotateCcw size={17} />
                {t.review} {due || ""}
              </button>
              <button onClick={() => open("capital")}>{t.capital}</button>
              <button onClick={() => open("history")}>{t.history}</button>
            </div>
            <div className="iw-row">
              <label>
                <input
                  type="checkbox"
                  checked={immersion}
                  onChange={(e) => {
                    immerse(e.target.checked);
                    remember("immersion", e.target.checked ? "yes" : "no");
                  }}
                />{" "}
                {t.immerse}
              </label>
              <button onClick={exportPack}>
                <Download size={16} /> {to.toUpperCase()} JSON
              </button>
            </div>
            {portable && (
              <small className="iw-credit">
                NASA Earth Observatory · Natural Earth ·{" "}
                <a
                  href="https://github.com/jalapenoseed/terra-cognita/blob/main/content/world.json"
                  target="_blank"
                  rel="noreferrer"
                >
                  mledoze · ODbL 1.0
                </a>
              </small>
            )}
          </section>
        </div>
      ) : page === "capital" || page === "history" ? (
        <Field key={run} {...props} kind={page} places={places} />
      ) : (
        <Lesson key={run} {...props} page={page} />
      )}
    </main>
  );
}

type Session = Pick<Props, "profile" | "onRecord"> & {
  from: string;
  to: string;
  immersion: boolean;
  c: Country;
  open: (p: Page) => void;
};
function Lesson({
  from,
  to,
  profile,
  onRecord,
  immersion,
  c,
  page,
  open,
}: Session & { page: "practice" | "review" | "book" }) {
  const t = ui[from],
    p = localCourse(to, c.iso2),
    a = packs[from],
    voice = useTutorVoice(p);
  const [queue, setQueue] = useState(() =>
    selectRound(to, profile, page === "review"),
  );
  const [pos, step] = useState(0),
    [score, points] = useState(0),
    [value, type] = useState(""),
    [grade, setGrade] = useState<"hit" | "miss" | "help" | "">("");
  const [mode, change] = useState<"choose" | "write" | "listen">("choose");
  const [heard, hear] = useState("");
  const [help, assist] = useState(false);
  const id = queue[pos],
    word = p.phrases[id];
  const options = useMemo(
    () => (id ? choices(from, to, id) : []),
    [from, to, id],
  );
  const key = keyFor(to, id);
  const [known] = useState(
    () => new Set(ids.filter((k) => profile.recall[keyFor(to, k)]?.right)),
  );
  const familiar = known.has(id);
  const listeningRound = immersion && familiar && mode === "choose" && !help;
  const blind = listeningRound && !grade;
  const play = (s: string) => {
    hear(s);
    voice.speak(s);
  };
  const translation = (k: string) => (
    <bdi lang={to} dir={direction(to)}>
      {p.phrases[k]}
      {p.romanization?.[k] && <small dir="ltr">{p.romanization[k]}</small>}
    </bdi>
  );
  if (page === "book")
    return (
      <section className="iw-sheet">
        <h1>
          {t.book} · {ui[to].name}
        </h1>
        {ids.map((k) => (
          <button
            className="iw-entry"
            key={k}
            onClick={() => play(p.phrases[k])}
          >
            <Volume2 size={17} />
            <span>{a.phrases[k]}</span>
            {translation(k)}
            {heard === p.phrases[k] && voice.message && (
              <small>{t.silent}</small>
            )}
          </button>
        ))}
      </section>
    );
  if (!id)
    return (
      <section className="iw-sheet">
        <h1>
          {t[page]} · {score}/6
        </h1>
        <p>
          {ui[from].name} → {ui[to].name}
        </p>
        <button className="iw-main" onClick={() => open(page)}>
          {t.next}
        </button>
        <button onClick={() => open("book")}>{t.book}</button>
      </section>
    );
  function answer(hit: boolean, reveal = false) {
    if (grade) return;
    const first = pos < 6;
    setGrade(reveal ? "help" : hit ? "hit" : "miss");
    if (first && !reveal && !help) {
      onRecord(key, hit);
      if (hit) points((n) => n + 1);
    }
    if (first && (!hit || help)) setQueue((q) => [...q, id]);
  }
  function next() {
    step((n) => n + 1);
    type("");
    assist(false);
    setGrade("");
    voice.clear();
    hear("");
  }
  const index = ids.indexOf(id),
    scene =
      index >= 26 && index <= 31
        ? "cafe"
        : index >= 20 && index <= 25
          ? "station"
          : "home";
  const reverse = mode === "listen" || listeningRound;
  return (
    <div className="iw-layout lesson">
      <div
        className="iw-art"
        aria-hidden="true"
        ref={(el) => el?.setAttribute("inert", "")}
        dir="ltr"
      >
        <TutorStreet
          scene={scene}
          location={c.name}
          seed={c.id}
          interactLabel={t.listen}
          onInteract={() => {}}
          reaction={
            grade === "hit" ? "correct" : grade === "miss" ? "miss" : "idle"
          }
        />
      </div>
      <section className="iw-panel">
        <div className="iw-row">
          <bdi>
            {ui[to].name} · {p.locale}
          </bdi>
          <small>
            {pos >= 6 ? t.review : t[page]} ·{" "}
            <bdi>
              {pos + 1}/{queue.length}
            </bdi>
          </small>
        </div>
        <div className="iw-modes">
          {(
            [
              ["choose", ListChecks],
              ["write", PenLine],
              ["listen", Headphones],
            ] as const
          ).map(([m, Icon]) => (
            <button
              key={m}
              title={t[m]}
              aria-label={t[m]}
              aria-pressed={mode === m}
              disabled={!!grade}
              onClick={() => {
                change(m);
                type("");
                voice.clear();
                hear("");
              }}
            >
              <Icon size={19} />
            </button>
          ))}
        </div>
        <div className="iw-info">{t[mode]}</div>
        <h1>
          {reverse || blind ? (
            <button onClick={() => play(word)}>
              <Volume2 />
              {t.listen}
            </button>
          ) : (
            a.phrases[id]
          )}
        </h1>
        {voice.message && <small role="status">{t.silent}</small>}
        {blind && (
          <button onClick={() => assist(true)}>
            {t.speak} · {ui[from].name}
          </button>
        )}
        {reverse && voice.message && (
          <p lang={to} dir="auto">
            {word}
          </p>
        )}
        {mode === "write" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (value.trim()) answer(accepts(p, id, value));
            }}
          >
            <input
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label={t.write}
              lang={to}
              dir={direction(to)}
              disabled={!!grade}
              value={value}
              onChange={(e) => type(e.target.value)}
            />
            {!grade && (
              <button disabled={!value.trim()} className="iw-main">
                {t.check}
              </button>
            )}
          </form>
        ) : (
          options.map((k) => (
            <button
              className={
                "iw-choice " +
                (grade && k === id ? "good" : grade && value === k ? "bad" : "")
              }
              key={k}
              disabled={!!grade || (reverse && heard !== word)}
              onClick={() => {
                type(k);
                answer(k === id);
              }}
            >
              <bdi lang={reverse ? from : to}>
                {(reverse ? a : p).phrases[k]}
              </bdi>
              {grade && k === id && <Check size={18} />}
            </button>
          ))
        )}
        {!grade ? (
          <button className="iw-light" onClick={() => answer(false, true)}>
            {t.reveal}
          </button>
        ) : (
          <>
            <div role="status" className="iw-row">
              {grade === "hit" ? t.correct : t.review} · {a.phrases[id]}
            </div>
            <button className="iw-entry" onClick={() => play(word)}>
              <Volume2 size={18} />
              {translation(id)}
            </button>
            <button className="iw-main" autoFocus onClick={next}>
              {t.next}
              <ChevronRight />
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function Field({
  places,
  from,
  kind,
  c,
  onRecord,
  open,
}: Session & { places: Country[]; kind: "history" | "capital" }) {
  const t = ui[from],
    [turn, advance] = useState(0),
    [picked, pick] = useState(""),
    [score, points] = useState(0);
  const [cards] = useState(() => {
    const fmt = new Intl.DateTimeFormat(from, {
      year: "numeric",
      era: "short",
      calendar: "gregory",
      timeZone: "UTC",
    });
    const date = (year: number) => {
      const d = new Date(0);
      d.setUTCFullYear(year < 0 ? year + 1 : year);
      return fmt.format(d);
    };
    const pool =
      kind === "capital"
        ? places
            .filter((x) => x.quizCapital && x.capital.length === 1)
            .map((x) => ({
              id: x.id,
              title: x.name,
              answer: x.capital[0],
              url: "",
              text: "",
            }))
        : events.map((e) => ({
            id: e.id,
            title:
              e.place +
              " · " +
              (/^\d+$/.test(e.date) ? date(e.year) : "≈ " + date(e.year)),
            answer: places.find((x) => x.iso2 === e.country)?.name || e.country,
            url: e.source,
            text: e.title,
          }));
    return shuffled(pool)
      .sort((a, b) => Number(b.id === c.id) - Number(a.id === c.id))
      .slice(0, 5)
      .map((card) => {
        const answers = [...new Set(pool.map((x) => x.answer))].filter(
          (x) => x !== card.answer,
        );
        return {
          ...card,
          options: shuffled([card.answer, ...shuffled(answers).slice(0, 2)]),
        };
      });
  });
  const q = cards[turn];
  return (
    <section className="iw-sheet">
      <div className="iw-row">
        {t[kind]} <small>{turn + 1}/5</small>
      </div>
      <h1>{q.title}</h1>
      {q.text && <span>{t.destination}?</span>}
      {q.text && picked && (
        <p>
          <a href={q.url} lang="en" target="_blank" rel="noreferrer">
            {q.text} ↗ EN
          </a>
        </p>
      )}
      {q.options.map((x) => (
        <button
          className={
            "iw-choice " +
            (picked && x === q.answer ? "good" : picked === x ? "bad" : "")
          }
          disabled={!!picked}
          key={x}
          onClick={() => {
            pick(x);
            const hit = x === q.answer;
            if (hit) points((s) => s + 1);
            onRecord("world:" + kind + ":" + q.id, hit);
          }}
        >
          {x}
        </button>
      ))}
      {picked && (
        <>
          <p role="status">
            {picked === q.answer ? t.correct : t.review} · {score}/5
          </p>
          <button
            className="iw-main"
            onClick={() => {
              if (turn === 4) open("atlas");
              else {
                advance((v) => v + 1);
                pick("");
              }
            }}
          >
            {turn === 4 ? t.atlas : t.next}
          </button>
        </>
      )}
    </section>
  );
}
