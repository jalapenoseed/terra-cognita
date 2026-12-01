import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  BookmarkCheck,
  RotateCcw,
  ScanLine,
  ChevronRight,
  Compass,
  Crosshair,
  ExternalLink,
  History,
  Languages,
  MapPin,
  Navigation,
  NotebookPen,
} from "lucide-react";
import { geoDistance } from "d3-geo";
import {
  loadCountryGuide,
  type CountryGuide as ArchiveGuide,
} from "../../packages/country-guide";
import { discoveryFor } from "../../packages/discoveries";
import fieldnotes from "../../content/fieldnotes.json";
import historyEvents from "../../content/history.json";
import artPlates from "../../content/plates.json";
import { AtlasEmblem, CountryFlag } from "./AtlasEmblem";
import { languageNames, type Country, type Pair } from "./types";
import "./country-guide.css";

type Props = {
  country: Country;
  countries: Country[];
  sources: Record<string, { title: string; url: string; license?: string }>;
  revision: string;
  onPractice: (country: Country) => void;
  onPlay?: () => void;
  onLanguage: (code: string) => void;
  onHistory: (iso2: string) => void;
  onLocate: (country: Country, point?: Pair, label?: string) => void;
  onDiscoveryRecall?: (id: string, correct: boolean) => void;
};

type Chapter = "overview" | "land" | "people" | "government";
type Entry = { label: string; text: string };
type Plate = {
  title: string;
  artist: string;
  source: string;
  license: string;
  licenseUrl?: string;
  adaptation: string;
};
type Note = { title: string; text: string; source: string };

const plates = artPlates as Record<string, Plate>;
const notes = fieldnotes as Record<string, Note>;
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const currency = new Intl.DisplayNames(["en"], { type: "currency" });
const formatter = new Intl.ListFormat("en");
const formatCoords = ([lon, lat]: Pair) =>
  `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? "S" : "N"} · ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? "W" : "E"}`;
function SourceLink({ href, children }: { href: string; children: string }) {
  return (
    <a className="cg-source" href={href} target="_blank" rel="noreferrer">
      {children}
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

function EntryText({ entry }: { entry: Entry }) {
  return (
    <div className="cg-entrytext">
      {entry.text
        .split(/\n\s*\n/g)
        .filter(Boolean)
        .map((section, index) => (
          <p key={index}>{section}</p>
        ))}
    </div>
  );
}

function ArchiveChapter({
  section,
  archive,
}: {
  section: ArchiveGuide["sections"][number];
  archive: ArchiveGuide;
}) {
  if (!section.entries.length) return null;
  return (
    <section className="cg-chapter">
      <h3>{section.title}</h3>
      <div className="cg-archiveby">
        <SourceLink href={archive.source.url}>
          {archive.source.title}
        </SourceLink>
        <span>{archive.source.edition}</span>
      </div>
      {section.entries.map((entry, index) => (
        <details
          className="cg-entry"
          key={entry.label + index}
          open={index === 0 || undefined}
        >
          <summary>
            {entry.label}
            <ChevronRight size={16} aria-hidden="true" />
          </summary>
          <EntryText entry={entry} />
          {entry.sourceUrl && (
            <SourceLink href={entry.sourceUrl}>Entry source</SourceLink>
          )}
        </details>
      ))}
    </section>
  );
}

export default function CountryGuide(props: Props) {
  return <GuideDocument key={props.country.id} {...props} />;
}

function GuideDocument({
  country: c,
  countries,
  sources,
  revision,
  onPractice,
  onPlay,
  onLanguage,
  onHistory,
  onLocate,
  onDiscoveryRecall,
}: Props) {
  const discovery = discoveryFor(c.iso2);
  const [recalling, setRecalling] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (recalling) questionHeading.current?.focus({ preventScroll: true });
  }, [recalling]);
  const [tab, setTab] = useState<Chapter>("overview");
  const [archive, setArchive] = useState<ArchiveGuide | null>(null);
  const [fetchStatus, setFetchStatus] = useState<
    "loading" | "ready" | "failed"
  >("loading");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setFetchStatus("loading");
    loadCountryGuide(c.id)
      .then((pack) => {
        if (!current) return;
        setArchive(pack);
        setFetchStatus("ready");
      })
      .catch(() => {
        if (current) setFetchStatus("failed");
      });
    return () => {
      current = false;
    };
  }, [c.id, attempt]);

  const note = notes[c.iso2],
    plate = plates[c.iso2];
  const events = historyEvents.filter((event) => event.country === c.iso2);
  const native = Object.entries(
    (c as Country & { nativeNames?: Record<string, string> }).nativeNames ?? {},
  ).filter(
    ([, name], i, list) =>
      name !== c.name &&
      name !== c.officialName &&
      list.findIndex(([, n]) => n === name) === i,
  );
  const phrases = c.languages.filter((code) => languageNames[code]);
  const neighbors = countries.filter((other) => c.neighbors.includes(other.id));
  const nearby = neighbors.length
    ? neighbors
    : countries
        .filter((other) => other.id !== c.id)
        .map((other) => ({
          other,
          distance: geoDistance(c.center, other.center),
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 3)
        .map(({ other }) => other);
  const chapters = archive?.sections ?? [];
  const has = (id: string) =>
    chapters.some((section) => section.id === id && section.entries.length);
  const region = [...new Set([c.region, c.subregion].filter(Boolean))].join(
    " / ",
  );
  const shortName = c.name;
  const reference =
    c.kind === "disputed"
      ? "Disputed map unit"
      : c.kind === "territory"
        ? "Territory"
        : c.kind === "region"
          ? "Region"
          : "Country";
  const currencyNames = c.currencies.map((code) => {
    try {
      return currency.of(code) || code;
    } catch {
      return code;
    }
  });
  const tabs: [Chapter, string][] = [
    ["overview", "Overview"],
    ["land", "Geography"],
  ];
  if (
    c.languageNames.length ||
    events.length ||
    note ||
    has("history") ||
    has("society")
  )
    tabs.push(["people", "People & history"]);
  if (has("government") || has("economy"))
    tabs.push(["government", "State & economy"]);
  const stats = [
    [
      c.kind === "disputed"
        ? "Listed capital"
        : c.capital.length > 1
          ? "Capitals"
          : "Capital",
      c.capital.join(" / "),
    ],
    ["Total area", c.areaKm2 != null ? number.format(c.areaKm2) + " km²" : ""],
    [
      c.population ? "Population · " + c.population.year : "Population",
      c.population ? number.format(c.population.value) : "",
    ],
    [
      currencyNames.length > 1 ? "Currencies" : "Currency",
      currencyNames.join(" / "),
    ],
  ].filter(([, value]) => value);
  const archiveSections = (ids: string[]) =>
    archive &&
    archive.sections
      .filter((s) => ids.includes(s.id))
      .map((section) => (
        <ArchiveChapter key={section.id} section={section} archive={archive} />
      ));
  const places = (
    <section className="cg-block">
      <h3>Explore nearby</h3>
      {c.cities.length > 0 && (
        <>
          <h4>Mapped cities and towns</h4>
          <div className="cg-places">
            {c.cities.map((city) => (
              <button
                key={city.name + city.center.join(",")}
                onClick={() => onLocate(c, city.center)}
              >
                <MapPin size={13} aria-hidden="true" />
                {city.name.replace(/\s+/g, " ")}
              </button>
            ))}
          </div>
        </>
      )}
      {nearby.length > 0 && (
        <>
          <h4>
            {neighbors.length
              ? "Land neighbours in the atlas"
              : "Nearby atlas locations"}
          </h4>
          <div className="cg-places">
            {nearby.map((other) => (
              <button key={other.id} onClick={() => onLocate(other)}>
                <Navigation size={13} aria-hidden="true" />
                {other.name}
              </button>
            ))}
          </div>
          {!neighbors.length && (
            <p className="cg-fine">
              Ordered by distance between map reference points.
            </p>
          )}
        </>
      )}
    </section>
  );
  const field = note && (
    <article className="cg-note">
      <div className="cg-kicker">
        <NotebookPen size={15} aria-hidden="true" />
        Field notes
      </div>
      <h3>{note.title}</h3>
      <p>{note.text}</p>
      <SourceLink href={note.source}>Read the source</SourceLink>
    </article>
  );
  const learning = (
    <div className="cg-learning" aria-label="Related lessons">
      {phrases.map((l) => (
        <button key={l} onClick={() => onLanguage(l)}>
          <Languages size={16} aria-hidden="true" />
          {languageNames[l]} phrases
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      ))}
      {events.length > 0 && (
        <button onClick={() => onHistory(c.iso2)}>
          <History size={16} aria-hidden="true" />
          Explore timeline
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
  const entries = chapters.flatMap((section) => section.entries);
  const overviewLead =
    entries.find(
      (entry) => entry.label === "Terrain" && entry.text.length < 500,
    ) ??
    entries.find(
      (entry) =>
        entry.label === "Origin of the name" && entry.text.length < 500,
    ) ??
    entries.find((entry) => entry.text.length < 650) ??
    entries[0];
  return (
    <article className="country-guide" aria-label={shortName + " field guide"}>
      <header>
        <div className={"cg-hero" + (plate ? "" : " cg-outline-hero")}>
          <figure className={"cg-cover " + (plate ? "cg-plate" : "cg-locator")}>
            {plate ? (
              <img
                src={"./plates/" + c.iso2 + ".webp"}
                alt={plate.title + " by " + plate.artist}
              />
            ) : (
              <AtlasEmblem country={c} />
            )}
          </figure>
          {plate && <span className="cg-plate-name">{plate.title}</span>}
          <div className="cg-head">
            <div className="cg-kicker">
              {reference} field guide <span>·</span> {c.id}
            </div>
            <div className="cg-title">
              <h2>{shortName}</h2>
              <span className="cg-flag">
                <CountryFlag country={c} />
              </span>
            </div>
            <div className="cg-subtitle">
              {c.officialName !== shortName && <span>{c.officialName}</span>}
              <span>{region}</span>
            </div>
          </div>
        </div>
        {plate && (
          <div className="cg-photo-credit">
            <a href={plate.source} target="_blank" rel="noreferrer">
              Image source
            </a>
            <span>
              {c.iso2 === "BR" ? (
                <a
                  href="https://arne-mueseler.com"
                  target="_blank"
                  rel="noreferrer"
                >
                  {plate.artist}
                </a>
              ) : (
                plate.artist
              )}
            </span>
            <span>
              {plate.licenseUrl ? (
                <a href={plate.licenseUrl} target="_blank" rel="noreferrer">
                  {plate.license}
                </a>
              ) : (
                plate.license
              )}
            </span>
          </div>
        )}
        <div className="cg-header-controls">
          {c.kind === "disputed" && c.note && (
            <p className="cg-status">{c.note}</p>
          )}
          <div className="cg-actionbar">
            {onPlay && (
              <button className="cg-practice" onClick={onPlay}>
                <Compass size={17} aria-hidden="true" />
                Play {shortName}
              </button>
            )}
            <button
              className={onPlay ? "cg-field-check" : "cg-practice"}
              onClick={() => onPractice(c)}
            >
              <Compass size={17} aria-hidden="true" />
              Practice this place
            </button>
            <button
              onClick={() => onLocate(c)}
              aria-label="Locate on map"
              title="Locate on map"
              className={onPlay ? "cg-map-shortcut" : ""}
            >
              <Crosshair size={16} aria-hidden="true" />
              <span>Locate on map</span>
            </button>
          </div>
        </div>
      </header>
      <div className="cg-tabs" role="group" aria-label="Field guide chapters">
        {tabs.map(([key, label]) => (
          <button
            aria-pressed={tab === key}
            key={key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="cg-body">
        {tab === "overview" && (
          <>
            {discovery ? (
              <section className="cg-discovery" aria-label="Discovery card">
                <div className="cg-card-label">
                  <BookmarkCheck size={16} aria-hidden="true" />
                  <span>Discovery card</span>
                  <i aria-hidden="true" />
                  {discovery.category}
                </div>
                {recalling ? (
                  <>
                    <h3 tabIndex={-1} ref={questionHeading}>
                      {discovery.prompt}
                    </h3>
                    <div className="cg-card-choices">
                      {discovery.choices.map((choice, index) => (
                        <button
                          key={choice}
                          disabled={selectedChoice !== null}
                          className={
                            selectedChoice !== null &&
                            index === discovery.answer
                              ? "cg-right"
                              : selectedChoice === index
                                ? "cg-wrong"
                                : ""
                          }
                          onClick={() => {
                            if (selectedChoice !== null) return;
                            setSelectedChoice(index);
                            onDiscoveryRecall?.(
                              discovery.id,
                              index === discovery.answer,
                            );
                          }}
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                    {selectedChoice !== null && (
                      <p role="status" className="cg-card-result">
                        {selectedChoice === discovery.answer
                          ? "You remembered."
                          : "The answer is " +
                            discovery.choices[discovery.answer] +
                            "."}
                      </p>
                    )}
                    <button
                      className="cg-card-flip"
                      onClick={() => setRecalling(false)}
                    >
                      <RotateCcw size={15} />
                      Read the card
                    </button>
                  </>
                ) : (
                  <>
                    <h3>{discovery.title}</h3>
                    <p>{discovery.hook}</p>
                    <div className="cg-card-actions">
                      <button
                        className="cg-card-flip"
                        onClick={() => setRecalling(true)}
                      >
                        <ScanLine size={15} />
                        {selectedChoice === null
                          ? "Test your recall"
                          : "View your answer"}
                      </button>
                      <button
                        className="cg-site-link"
                        onClick={() =>
                          onLocate(c, discovery.center, discovery.location)
                        }
                      >
                        <MapPin size={14} />
                        {discovery.location}
                      </button>
                    </div>
                  </>
                )}
              </section>
            ) : (
              field ||
              (overviewLead && (
                <section className="cg-note">
                  <div className="cg-kicker">
                    <BookOpen size={14} aria-hidden="true" />
                    {overviewLead.label}
                  </div>
                  <EntryText entry={overviewLead} />
                  {archive && (
                    <SourceLink
                      href={overviewLead.sourceUrl ?? archive.source.url}
                    >
                      {archive.source.title}
                    </SourceLink>
                  )}
                </section>
              ))
            )}
            {stats.length > 0 && (
              <dl className="cg-facts">
                {stats.map(([name, val]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{val}</dd>
                  </div>
                ))}
              </dl>
            )}
            {c.kind !== "disputed" && c.note && (
              <p className="cg-status">{c.note}</p>
            )}
            {(phrases.length > 0 || events.length > 0) && (
              <section className="cg-block">
                <h3>Study {shortName}</h3>
                {learning}
              </section>
            )}
            {places}
          </>
        )}
        {tab === "land" && (
          <>
            <section className="cg-block">
              <h3>Map reference</h3>
              <p>
                {shortName} is indexed under {c.subregion || c.region}. Its
                atlas reference point is{" "}
                <strong>{formatCoords(c.center)}</strong>.
              </p>
              <button className="cg-inline" onClick={() => onLocate(c)}>
                <Crosshair size={14} aria-hidden="true" />
                Locate on map
              </button>
            </section>
            {archiveSections(["geography"])}
            {places}
          </>
        )}
        {tab === "people" && (
          <>
            {(native.length > 0 || c.languageNames.length > 0) && (
              <section className="cg-block">
                <h3>Names & languages</h3>
                {native.length > 0 && (
                  <ul className="cg-native">
                    {native.map(([lang, name]) => (
                      <li key={lang}>
                        <b lang={lang} dir="auto">
                          {name}
                        </b>
                        <small>
                          {c.languageNames[c.languages.indexOf(lang)] || lang}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
                {c.languageNames.length > 0 && (
                  <p>
                    Languages listed in the atlas include{" "}
                    {formatter.format(c.languageNames)}.
                  </p>
                )}
                {phrases.length > 0 && (
                  <div className="cg-learning">
                    {phrases.map((l) => (
                      <button key={l} onClick={() => onLanguage(l)}>
                        <Languages size={15} aria-hidden="true" />
                        {languageNames[l]} phrases
                        <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
            {events.length > 0 && (
              <section className="cg-block">
                <h3>From the timeline</h3>
                <ol className="cg-timeline">
                  {events.map((event) => (
                    <li key={event.id}>
                      <small>
                        {event.date} · {event.place}
                      </small>
                      <b>{event.title}</b>
                      <p>{event.summary}</p>
                      <SourceLink href={event.source}>
                        {event.attribution}
                      </SourceLink>
                    </li>
                  ))}
                </ol>
                <button className="cg-inline" onClick={() => onHistory(c.iso2)}>
                  <History size={15} aria-hidden="true" />
                  Explore timeline
                </button>
              </section>
            )}
            {field}
            {archiveSections(["history", "society"])}
          </>
        )}
        {tab === "government" && archiveSections(["government", "economy"])}
        {fetchStatus === "loading" && (
          <p className="cg-fine" role="status">
            Opening the reference volume…
          </p>
        )}
        {fetchStatus === "failed" && (
          <div className="cg-retry">
            <p>Additional reference chapters couldn’t be loaded.</p>
            <button className="cg-inline" onClick={() => retry((n) => n + 1)}>
              Retry reference chapters
            </button>
          </div>
        )}
        <details className="cg-references">
          <summary>Places, sources and map notes</summary>
          <p>
            Atlas revision {revision}. Natural Earth generalizes coastlines and
            shows many borders according to control on the ground. Reference
            points locate map entries and may fall outside a particular
            settlement.
          </p>
          <ul>
            {c.sources
              .filter((id) => sources[id])
              .map((id) => (
                <li key={id}>
                  <SourceLink href={sources[id].url}>
                    {sources[id].title}
                  </SourceLink>
                  {sources[id].license && (
                    <small> · {sources[id].license}</small>
                  )}
                </li>
              ))}
          </ul>
          {discovery && (
            <p>
              Discovery card ·{" "}
              <SourceLink href={discovery.source}>
                {discovery.publisher}
              </SourceLink>{" "}
              · {discovery.revision}. {discovery.status}.
            </p>
          )}
          {archive && (
            <p>
              <SourceLink href={archive.source.url}>
                {archive.source.title}
              </SourceLink>{" "}
              · {archive.source.edition}. Dates within this archived edition
              identify the periods its entries describe.
            </p>
          )}
          {archive?.source.references?.length ? (
            <ul>
              {archive.source.references.map((ref) => (
                <li key={ref.url}>
                  <SourceLink href={ref.url}>{ref.title}</SourceLink>
                </li>
              ))}
            </ul>
          ) : null}
          {plate && (
            <p>
              <SourceLink href={plate.source}>{plate.title}</SourceLink> ·{" "}
              {plate.artist} ·{" "}
              {plate.licenseUrl ? (
                <SourceLink href={plate.licenseUrl}>{plate.license}</SourceLink>
              ) : (
                plate.license
              )}
              . {plate.adaptation}
            </p>
          )}
          <p>
            Flag illustrations from{" "}
            <SourceLink href="https://github.com/lipis/flag-icons">
              flag-icons
            </SourceLink>{" "}
            · MIT.
          </p>
        </details>
      </div>
    </article>
  );
}
