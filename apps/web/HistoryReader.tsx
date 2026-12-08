import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  History,
  MapPin,
  ScrollText,
} from "lucide-react";
import historicalEvents from "../../content/history.json";
import {
  loadCountryGuide,
  type CountryGuide,
} from "../../packages/country-guide";
import HistoryEvidence from "./HistoryEvidence";
import { CountryFlag } from "./AtlasEmblem";
import type { Country, HistoryEvent } from "./types";
import "./history-reader.css";

type Props = {
  countries: Country[];
  iso: string;
  onChange: (iso: string) => void;
  onLocate: (e: HistoryEvent) => void;
  onQuiz: () => void;
  onGuide: (country: Country) => void;
};
type Entry = CountryGuide["sections"][number]["entries"][number];
const placeId = (c: Country) => c.iso2 || c.id;

function Reading({
  entry,
  source,
}: {
  entry: Entry;
  source: CountryGuide["source"];
}) {
  const paras = entry.text
    .split(/\n\s*\n/)
    .filter(Boolean)
    .flatMap((p) => {
      // Older WebViews can still read the source paragraphs without sentence segmentation.
      if (p.length < 640 || typeof Intl.Segmenter !== "function") return [p];
      const segments = new Intl.Segmenter("en", {
        granularity: "sentence",
      }).segment(p);
      let buffer = "";
      const blocks: string[] = [];
      for (const { segment } of segments) {
        buffer += segment;
        if (buffer.length > 380) {
          blocks.push(buffer.trim());
          buffer = "";
        }
      }
      if (buffer.trim()) blocks.push(buffer.trim());
      return blocks;
    });
  const [first, ...rest] = paras;
  const standard = entry.label === "Historical background";
  return (
    <section className={"hr-reading" + (standard ? " hr-main-reading" : "")}>
      {!standard && <h4>{entry.label}</h4>}
      <p>{first}</p>
      {rest.length > 0 && (
        <details className="hr-continued">
          <summary>
            Continue reading<span className="hr-sr"> {entry.label}</span>
          </summary>
          {rest.map((part, index) => (
            <p key={index}>{part}</p>
          ))}
        </details>
      )}
      {entry.sourceUrl && entry.sourceUrl !== source.url && (
        <a
          className="hr-link"
          href={entry.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Entry source <ExternalLink size={12} />
        </a>
      )}
    </section>
  );
}

function ReaderBody({
  country,
  onLocate,
  onGuide,
}: {
  country: Country;
  onLocate: Props["onLocate"];
  onGuide: Props["onGuide"];
}) {
  const [guide, setGuide] = useState<CountryGuide | null | undefined>(
    undefined,
  );
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    loadCountryGuide(country.id)
      .then((value) => {
        if (current) setGuide(value);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [country.id, attempt]);
  const readings =
    guide?.sections.find((section) => section.id === "history")?.entries ?? [];
  const events = historicalEvents.filter((e) => e.country === country.iso2);
  return (
    <>
      <div className="hr-place">
        <CountryFlag country={country} />
        <div>
          <small>{country.subregion || country.region}</small>
          <h3>{country.name}</h3>
        </div>
      </div>
      {events.length > 0 && (
        <section
          className="hr-events"
          aria-label={"Historical sites in " + country.name}
        >
          <h4>Places in time</h4>
          <div className="timeline">
            {events.map((event) => (
              <article key={event.id}>
                <small>{event.date}</small>
                <h3>{event.title}</h3>
                <p>{event.summary}</p>
                <div className="hr-event-links">
                  <button className="textbtn" onClick={() => onLocate(event)}>
                    <MapPin size={15} />
                    {event.place}
                  </button>
                  <a
                    className="hr-link"
                    href={event.source}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {event.attribution} <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {guide && readings.length > 0 && (
        <section className="hr-archive">
          <div className="hr-archive-credit">
            <BookOpen size={14} />
            {guide.source.edition}
          </div>
          <h3>
            {events.length ? "Beyond the timeline" : "The historical record"}
          </h3>
          <a
            className="hr-link"
            href={guide.source.url}
            target="_blank"
            rel="noreferrer"
          >
            {guide.source.title} <ExternalLink size={12} />
          </a>
          {readings.map((entry, index) => (
            <Reading
              key={entry.label + index}
              entry={entry}
              source={guide.source}
            />
          ))}
        </section>
      )}
      {!failed && guide === undefined && (
        <p role="status">Opening the historical record…</p>
      )}
      {failed && (
        <div className="hr-recovery">
          <p>The historical reading couldn’t be loaded.</p>
          <button className="secondary" onClick={() => retry((n) => n + 1)}>
            Retry historical reading
          </button>
        </div>
      )}
      {!failed && guide !== undefined && !readings.length && !events.length && (
        <section className="hr-archive">
          <h3>Available records</h3>
          <p>
            This edition covers {country.name} in the country guide. A
            historical reading and dated timeline for this place have yet to be
            added.
          </p>
          {guide?.sections.length ? (
            <p>
              Guide topics include{" "}
              {new Intl.ListFormat("en").format(
                guide.sections.map((s) => s.title.toLowerCase()),
              )}
              .
            </p>
          ) : null}
        </section>
      )}
      <button className="hr-guide" onClick={() => onGuide(country)}>
        <BookOpen size={16} />
        Open {country.name} field guide
        <ChevronRight size={14} />
      </button>
    </>
  );
}

export default function HistoryReader({
  countries,
  iso,
  onChange,
  onLocate,
  onQuiz,
  onGuide,
}: Props) {
  const country =
    countries.find((c) => c.iso2 === iso || c.id === iso) ??
    countries.find((c) => c.iso2 === "JP") ??
    countries[0];
  if (!country) return null;
  return (
    <section className="history-reader">
      <div className="eyebrow">
        <History size={15} />
        Chronos · Historical atlas
      </div>
      <h2>Through time</h2>
      <div className="hr-controls">
        <label>
          Country timeline
          <select
            value={placeId(country)}
            onChange={(e) => onChange(e.target.value)}
          >
            {[...countries]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={placeId(c)}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <button className="secondary" onClick={onQuiz}>
          <ScrollText size={16} />
          Play chronology challenge
        </button>
      </div>
      <HistoryEvidence key={"evidence-" + country.id} iso={country.iso2 ?? ""} />
      <ReaderBody
        key={country.id}
        country={country}
        onLocate={onLocate}
        onGuide={onGuide}
      />
    </section>
  );
}
