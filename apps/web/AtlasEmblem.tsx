import { useId, useEffect, useMemo, useRef, useState } from "react";
import { geoAzimuthalEqualArea, geoEquirectangular, geoPath, geoGraticule10 } from "d3-geo";
import type { Country } from "./types";
import { sphericalGeometry } from "../../packages/map-engine/geometry";
import flags from "../../content/flags.json";

const flagIndices = new Map(flags.codes.map((code, index) => [code, index]));
const atlasGrid = geoGraticule10();


function locator(country: Country, height: number) {
  const projection = geoEquirectangular().translate([150, height / 2]).scale(Math.min(42, height / 3.5));
  return { shape: null, grid: geoPath(projection)(atlasGrid), point: projection(country.center) };
}

function engraving(country: Country, height: number) {
  const frame: [[number, number], [number, number]] = [[21, height * .09], [279, height * .91]];
  if (!country.geometry) return locator(country, height);
  const geometry = sphericalGeometry(country.geometry);
  // Frame the local hemisphere so distant possessions do not shrink the main outline.
  const projection = geoAzimuthalEqualArea()
    .rotate([-country.center[0], -country.center[1]])
    .clipAngle(90)
    .fitExtent(frame, geometry);
  const project = geoPath(projection);
  const shape = project(geometry);
  if (!shape || !Number.isFinite(projection.scale()) || shape.includes("NaN")) {
    return locator(country, height);
  }
  // Clipping the grid to this small viewport keeps remote graticule segments out.
  projection.clipExtent([[0, 0], [300, height]]);
  return { shape, grid: project(atlasGrid), point: null };
}

/** Inset based on the same boundary geometry as the main atlas. */
export function AtlasEmblem({ country, compact = false }: { country: Country; compact?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [height, setHeight] = useState(150);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const resize = () => {
      const bounds = svg.getBoundingClientRect();
      if (bounds.width && bounds.height) setHeight(Math.round(300 * bounds.height / bounds.width));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const atlas = useMemo(() => engraving(country, height), [country, height]);
  const unique = useId().replaceAll(":", "");
  const hatch = "coast-hatch-" + unique;
  const caption = atlas.shape ? country.name + " mapped outline" : country.name + " map location";
  return (
    <svg ref={ref} className={"atlasEmblem" + (compact ? " compact" : "")} viewBox={`0 0 300 ${height}`} role="img" aria-label={caption}>
      <title>{caption}</title>
      <defs>
        <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M-1 1 1-1m-1 6 5-5m-1 6 2-2" fill="none" stroke="#6c765d" strokeWidth=".65" opacity=".45"/>
        </pattern>
      </defs>
      {atlas.grid && !compact && <path d={atlas.grid} fill="none" stroke="#c5d5b3" opacity=".22" strokeWidth=".55"/>}
      {atlas.shape ? (
        <>
          <path d={atlas.shape} fill="#132e36" stroke="#0c2932" strokeWidth="2.5" transform="translate(1.4 2.4)"/>
          <path d={atlas.shape} fill="#ddcf99" stroke="#fff0bd" strokeWidth="1.1" strokeLinejoin="round"/>
          {!compact && <path d={atlas.shape} fill={`url(#${hatch})`} />}
        </>
      ) : atlas.point && (
        <g transform={`translate(${atlas.point[0]} ${atlas.point[1]})`} fill="#f6de9e" stroke="#f6de9e">
          <circle r="3"/><circle r="7" fill="none"/>
          <path d="M-12 0h4m16 0h4M0-12v4m0 16v4" />
        </g>
      )}
    </svg>
  );
}

/** One decoded, locally cached flag image serves every ISO-coded profile. */
export function CountryFlag({ country }: { country: Country }) {
  const index = flagIndices.get(country.iso2);
  if (index === undefined) {
    return <span className="countryFlag outline"><AtlasEmblem compact country={country}/></span>;
  }
  const x = (index % flags.columns) * 100 / (flags.columns - 1);
  const y = Math.floor(index / flags.columns) * 100 / (flags.rows - 1);
  return <span className="countryFlag" role="img" aria-label={`Atlas flag for ${country.name}`}
    style={{ backgroundImage: "url(./atlas-flags.webp)", backgroundSize: `${flags.columns * 100}% ${flags.rows * 100}%`, backgroundPosition: `${x}% ${y}%` }}/>;
}
