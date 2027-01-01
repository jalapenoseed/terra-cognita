import { useEffect, useState } from "react";
import {
  AudioLines,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  Flag,
  Globe2,
  History,
  Languages,
  MapPin,
  Mountain,
  Orbit,
  Play,
  X,
} from "lucide-react";
import {
  areas,
  regionOf,
  type AtlasAddress,
} from "../../packages/map-engine/exploration";
import { discoveryFor } from "../../packages/discoveries";
import plateData from "../../content/plates.json";
import { loadCountryGuide } from "../../packages/country-guide";
import FeaturedTrips from "./FeaturedTrips";
import { CountryFlag } from "./AtlasEmblem";
import { languageNames, type Country, type Pair } from "./types";

type Props = {
  address: AtlasAddress;
  country: Country;
  countries: Country[];
  marker: string;
  onRegion: (region: string) => void;
  onCountry: (country: Country) => void;
  onCity: (city: Country["cities"][number]) => void;
  onSite: (pt: Pair, label: string) => void;
  onGuide: () => void;
  onHistory: () => void;
  onGeography: () => void;
  onMapChallenge?: () => void;
  onPhrase: (code: string) => void;
  onRun: () => void;
  onInternational:()=>void;
  onStartStory: (country: Country) => void;
};

function RegionPicker({
  onRegion,
  compact = false,
}: Pick<Props, "onRegion"> & { compact?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      className={"region-picker" + (compact ? " compact-picker" : "")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setExpanded(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          event.stopPropagation();
          setExpanded(false);
          event.currentTarget.querySelector("button")?.focus();
        }
      }}
    >
      <button
        className="atlas-cta"
        aria-label={compact ? "Change region" : "Browse regions"}
        title={compact ? "Change region" : undefined}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Compass size={18} />
        {!compact && (
          <>
            {" "}
            Browse regions{" "}
            {expanded ? <X size={15} /> : <ChevronDown size={15} />}
          </>
        )}
      </button>
      {expanded && (
        <div className="region-directory" aria-label="Region directory">
          {areas.map((area) => (
            <button
              key={area}
              onClick={() => {
                setExpanded(false);
                onRegion(area);
              }}
            >
              {area}
              <ChevronRight size={14} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function CountryDesk(p: Props) {
  const c = p.country;
  const [section, setSection] = useState<"learn" | "places" | "languages">(
    "learn",
  );
  const [terrain, setTerrain] = useState("");
  useEffect(() => {
    let active = true;
    loadCountryGuide(c.id)
      .then((guide) => {
        const land = guide?.sections.find((s) => s.id === "geography")?.entries;
        const entry = land?.find((e) => e.label === "Terrain");
        if (active) setTerrain(entry?.text || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [c.id]);
  const discovery = discoveryFor(c.iso2);
  const plate = plateData[c.iso2 as keyof typeof plateData];
  const packs = c.languages.filter((code) =>
    Object.hasOwn(languageNames, code),
  );
  return (
    <section
      className="explore-panel country-panel"
      aria-label="Selected country"
    >
      <div className="place-title countryrow">
        <CountryFlag country={c} />
        <h2>{c.name}</h2>
      </div>
      <div className="desk-tabs" aria-label="Country view">
        <button
          aria-pressed={section !== "places"}
          onClick={() => setSection("learn")}
        >
          <Compass size={15} />
          Explore
        </button>
        <button
          aria-pressed={section === "places"}
          onClick={() => setSection("places")}
        >
          <MapPin size={15} />
          Places{c.cities.length > 0 && <small>{c.cities.length}</small>}
        </button>
      </div>
      {section === "places" ? (
        <div className="place-list">
          {terrain && (
            <p className="terrain-note">
              <Mountain size={17} />
              {terrain}
            </p>
          )}
          {discovery && (
            <button
              className={p.marker === discovery.location ? "active" : ""}
              onClick={() => p.onSite(discovery.center, discovery.location)}
            >
              <Flag size={15} />
              <span>{discovery.location}</span>
              <small>Dossier</small>
              <ChevronRight size={14} />
            </button>
          )}
          {c.cities.length ? (
            c.cities.map((city) => (
              <button
                key={city.name + city.center.join(",")}
                className={p.marker === city.name ? "active" : ""}
                onClick={() => p.onCity(city)}
              >
                <MapPin size={15} />
                <span>{city.name}</span>
                {c.capital.includes(city.name) && <small>Capital</small>}
                <ChevronRight size={14} />
              </button>
            ))
          ) : (
            <p>No settlements are mapped for this entry.</p>
          )}
        </div>
      ) : section === "languages" ? (
        <div className="place-list country-languages">
          <h3>Languages of {c.name}</h3>
          <p>
            {c.languageNames.length
              ? c.languageNames.join(" · ")
              : "The atlas has no local language entry for this place."}
          </p>
          {packs.map((code) => (
            <button key={code} onClick={() => p.onPhrase(code)}>
              <AudioLines size={16} />
              {languageNames[code]} phrases <ChevronRight size={15} />
            </button>
          ))}
          <button onClick={p.onInternational}><Languages size={16}/>World languages<ChevronRight size={15}/></button>
        </div>
      ) : (
        <>
          {terrain && (
            <p className="terrain-note compact-terrain">
              <Mountain size={17} />
              <span>{terrain}</span>
            </p>
          )}
          <div className="learning-grid">
            <button onClick={p.onGeography}>
              <Mountain />
              <span>Geography</span>
            </button>
            <button onClick={p.onHistory}>
              <History />
              <span>History</span>
            </button>
            <button
              onClick={() =>
                packs.length === 1
                  ? p.onPhrase(packs[0])
                  : setSection("languages")
              }
            >
              <Languages />
              <span>Language</span>
            </button>
          </div>
          <div className="country-actions">
            <button
              className="atlas-cta"
              aria-label={"Play " + c.name}
              onClick={p.onRun}
            >
              <Play size={15} />
              {packs.length ? "Catch the Night Line" : "Passport run"}
            </button>
            <button
              className="dossier-link"
              aria-label="Open field guide"
              onClick={p.onGuide}
            >
              <BookOpen size={16} />
              Dossier
            </button>
          </div>
          {p.onMapChallenge && <button className="tc-country-challenge" onClick={p.onMapChallenge}>
            <MapPin size={20}/><span><strong>Map challenge</strong><small>Read the clue and pin the place</small></span><ChevronRight size={18}/>
          </button>}
          {discovery && (
            <article className="dossier-preview">
              {plate && (
                <div className="dossier-photo">
                  <img src={"./plates/" + c.iso2 + ".webp"} alt={plate.title} />
                  <a
                    href={plate.source}
                    target="_blank"
                    rel="noreferrer"
                    title={plate.artist + " · " + plate.license}
                    aria-label={
                      "Image credit: " + plate.artist + " · " + plate.license
                    }
                  >
                    ⓘ
                  </a>
                </div>
              )}
              <button onClick={p.onGuide}>
                <span>
                  <small>{discovery.category}</small>
                  <strong>{discovery.title}</strong>
                </span>
                <ChevronRight size={17} />
              </button>
            </article>
          )}
        </>
      )}
    </section>
  );
}
export default function ExploreDesk(p: Props) {
  const address = p.address;
  if (address.level === "world")
    return (
      <section className="earth-intro" aria-label="World atlas">
        <h1>Where to? <button className="intl-link" aria-label="World languages" onClick={p.onInternational}><Languages size={19}/>25</button></h1>
        <FeaturedTrips countries={p.countries} onBoard={p.onStartStory} />
        <RegionPicker onRegion={p.onRegion} />
      </section>
    );
  if (address.level === "country")
    return <CountryDesk key={p.country.id} {...p} />;
  const members = p.countries.filter((c) => regionOf(c) === address.region);
  return (
    <section
      className="explore-panel regional-panel"
      aria-label="Regional atlas"
    >
      <div className="atlas-overline">
        <Orbit size={16} />
        Regional atlas
      </div>
      <h2>{address.region}</h2>
      <p className="region-instruction">
        Choose a country on the map or below.
      </p>
      <div className="region-countries" aria-label="Countries and territories">
        {members.map((c) => (
          <button key={c.id} aria-label={c.name} onClick={() => p.onCountry(c)}>
            <CountryFlag country={c} />
            <span>{c.name}</span>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}
export function AtlasTrail({
  address,
  country,
  onWorld,
  onRegion,
}: {
  address: AtlasAddress;
  country: Country;
  onWorld: () => void;
  onRegion: (r: string) => void;
}) {
  if (address.level === "world") return null;
  const region =
    address.level === "region" ? address.region : regionOf(country);
  return (
    <nav className="atlas-trail" aria-label="Map navigation">
      <button onClick={onWorld} aria-label="Zoom back to world">
        <Globe2 size={16} />
        World
      </button>
      <ChevronRight size={13} />
      {address.level === "region" ? (
        <span>{region}</span>
      ) : (
        <button onClick={() => onRegion(region)}>{region}</button>
      )}
      {address.level === "country" && (
        <>
          <ChevronRight size={13} />
          <span aria-current="location" className="trail-country">
            {country.name}
          </span>
        </>
      )}
      <RegionPicker onRegion={onRegion} compact />
    </nav>
  );
}
