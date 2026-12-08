import { useId, useRef, useState } from "react";
import { Layers, MapPin, Waves, ZoomIn, ZoomOut } from "lucide-react";
import terrain from "../../assets/bolivia-relief.webp";
import "./bolivia-relief.css";

type Site = {
  id: string; name: string; short: string; coords: [number, number];
  label: [number, number]; width: number; note: string;
};

const sites: Site[] = [
  { id: "titicaca", name: "Lake Titicaca", short: "Titicaca", coords: [-69.25, -15.9], label: [42, 205], width: 74, note: "Trace the lakeshore across the Peru–Bolivia border. Both shores sit on the same high plateau." },
  { id: "tiwanaku", name: "Tiwanaku", short: "Tiwanaku", coords: [-68.67, -16.55], label: [45, 288], width: 83, note: "The ceremonial centre lies south of Lake Titicaca. At roughly 3,850 metres, this was an urban centre on the high plateau." },
  { id: "lapaz", name: "La Paz", short: "La Paz", coords: [-68.1519, -16.496], label: [144, 249], width: 65, note: "Follow the dark incision east of the plateau. La Paz occupies a valley below the plateau surface at El Alto." },
  { id: "uyuni", name: "Salar de Uyuni", short: "Salar de Uyuni", coords: [-67.58, -20.12], label: [88, 412], width: 105, note: "The ivory patch marks salt crust. Water collecting in this enclosed high basin evaporates and leaves dissolved minerals behind." },
  { id: "potosi", name: "Potosí", short: "Potosí", coords: [-65.75, -19.5696], label: [206, 387], width: 62, note: "Potosí sits in rugged Andean highlands. Cerro Rico's silver ore made this mountain the centre of a colonial mining system." },
  { id: "sucre", name: "Sucre", short: "Sucre", coords: [-65.2595, -19.041], label: [233, 337], width: 60, note: "Look northeast from Potosí. Sucre occupies lower intermontane terrain, yet both cities remain well west of the eastern plains." },
  { id: "santacruz", name: "Santa Cruz de la Sierra", short: "Santa Cruz", coords: [-63.18, -17.79], label: [310, 291], width: 92, note: "The Andean ridges break off west of the city. Follow the flatter terrain north to see how the lowlands open toward the Amazon." },
  { id: "moxos", name: "Llanos de Moxos", short: "Llanos de Moxos", coords: [-65.5, -14.4], label: [227, 178], width: 125, note: "The marker samples a broad region. Meandering rivers cross low-gradient plains where seasonal floods spread far beyond the channels." },
];

const waterways = [
  { x: 112, y: 130, angle: -64, name: "Río Beni" },
  { x: 191, y: 182, angle: -84, name: "Río Mamoré" },
  { x: 308, y: 155, angle: 27, name: "Río Iténez / Guaporé" },
  { x: 231, y: 405, angle: 48, name: "Río Pilcomayo" },
];

function position([lon, lat]: [number, number]) {
  return [(lon + 71) * (460 / 14.4), (-8.85 - lat) * 33.4];
}

type MapLayer = "relief" | "rivers";
type Props = { selected?: string; onSelect?: (id: string) => void; initialLayer?: MapLayer };

export default function BoliviaRelief({ selected, onSelect, initialLayer = "relief" }: Props) {
  const [localSite, setLocalSite] = useState<string>();
  const [layer, setLayer] = useState<MapLayer>(initialLayer);
  const chosen = sites.find(site => site.id === (selected ?? localSite));
  const [zoom, setZoom] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  function changeZoom() {
    setZoom(!zoom);
    requestAnimationFrame(() => {
      const node = viewport.current;
      if (!node || zoom) return;
      const [x,y] = chosen ? position(chosen.coords) : layer === "rivers" ? [100,282] : [205,250];
      node.scrollLeft = node.scrollWidth * x/460 - node.clientWidth/2;
      node.scrollTop = node.scrollHeight * y/472 - node.clientHeight/2;
    });
  }
  const title = useId();
  const caption = useId();
  function select(id: string) { setLocalSite(id); onSelect?.(id); }
  return <section className="br-map" aria-label="Bolivia terrain atlas">
    <div className="br-toolbar">
      <strong>Bolivia <span>/ Field atlas</span></strong>
      <div role="group" aria-label="Map layer">
        <button type="button" aria-pressed={layer === "relief"} onClick={() => setLayer("relief")}><Layers size={14}/>Relief</button>
        <button type="button" aria-pressed={layer === "rivers"} onClick={() => setLayer("rivers")}><Waves size={14}/>Rivers</button>
      </div>
    </div>
    <div className="br-sheet">
    <button className="br-zoom" type="button" aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={changeZoom}>{zoom ? <ZoomOut size={19}/> : <ZoomIn size={19}/>}</button>
    <div ref={viewport} className="br-viewport" data-zoom={zoom} tabIndex={zoom ? 0 : undefined} aria-label={zoom ? "Zoomed map. Scroll to explore." : undefined}>
    <svg className="br-plate" viewBox="0 0 460 472" role="group" aria-labelledby={title} aria-describedby={caption}>
      <title id={title}>Bolivia • terrain and drainage</title>
      <desc id={caption}>A north-up elevation map with the Andes in the southwest, descending into the eastern plains. In the relief layer, choose a named place to inspect its terrain.</desc>
      <image href={terrain} width="460" height="472"/>
      <g className="br-grid" aria-hidden="true">
        {[-68,-64,-60].map(lon => {const [x] = position([lon,0]); return <g key={lon}><path d={`M ${x} 0 V 472`}/><text x={x+3} y={13}>{Math.abs(lon)}°W</text></g>;})}
        {[-12,-16,-20].map(lat => {const [,y] = position([0,lat]); return <g key={lat}><path d={`M 0 ${y} H 460`}/><text x={455} y={y-4} textAnchor="end">{Math.abs(lat)}°S</text></g>;})}
      </g>
      <g aria-hidden="true" className="br-neighbors"><text x="22" y="138">PERU</text><text x="316" y="68">BRAZIL</text><text x="318" y="417">PARAGUAY</text><text x="219" y="457">ARGENTINA</text></g>
      {layer === "relief" ? <>
        <g aria-hidden="true" className="br-terrain-names">
          <text transform="translate(97 352) rotate(-71)">ALTIPLANO</text>
          <text transform="translate(132 280) rotate(37)">ANDES</text>
          <text x="296" y="249" textAnchor="middle">EASTERN PLAINS</text>
        </g>
        {sites.map(site => {
          const [x,y] = position(site.coords);
          const [lx,ly] = site.label;
          return <g key={site.id} className="br-site" role="button" tabIndex={0} aria-label={site.name} aria-pressed={chosen?.id === site.id}
            onClick={() => select(site.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(site.id); } }}>
            <line x1={x} y1={y} x2={lx} y2={ly} className="br-leader"/>
            <circle cx={x} cy={y} r="4" className="br-point"/>
            <rect x={lx-site.width/2-1} y={ly-20} width={site.width+2} height={40} fill="transparent"/>
            <rect className="br-badge" x={lx-site.width/2} y={ly-12} width={site.width} height={24} rx="6"/>
            <text x={lx} y={ly+4.6} textAnchor="middle">{site.short}</text>
          </g>;
        })}
      </> : <g aria-hidden="true" className="br-hydrology">
        {waterways.map(w => <text key={w.name} textAnchor="middle" transform={`translate(${w.x} ${w.y}) rotate(${w.angle})`}>{w.name}</text>)}
        <text className="br-basin" x="231" y="85">AMAZON DRAINAGE</text>
        <path className="br-desaguadero" d="M64.9,255.3 62.9,257.7 62.9,260.3 64.5,264.2 69,267 71.4,270.2 68.6,272.1 68.6,274.2 71.5,276.5 72.1,278.5 76.5,280.5 76.1,283 78.6,287.7 82.2,289 83.7,288 88.8,288.8 91.9,287.4 92.6,288.4 95.8,288 99.9,290.8 108,290.8 109.1,292 110,291.1 118.7,308.9 121.3,309.7 123.2,308.3 123.9,310.7 126.1,313.3 126.6,316.4"/>
        <path className="br-flow-arrow" d="M113 305l5.8 4.6.8-7.6z"/>
        <text x="13" y="224">L. Titicaca</text><text x="12" y="306" transform="rotate(-12 12 306)">Desaguadero</text>
        <text x="133" y="335">L. Poopó</text>
        <text className="br-basin" x="15" y="375">INTERIOR BASIN</text>
        <text className="br-basin" x="284" y="374">LA PLATA DRAINAGE</text>
      </g>}
      <g aria-hidden="true" className="br-furniture"><text x="433" y="40" textAnchor="middle">N</text><path fill="#fbf1d1" d="M433 46l-6 18 6-4 6 4z"/>
        <path fill="none" stroke="#f9f1d8" strokeWidth="2" d="M14 444v5h60v-5"/><text x="14" y="464">200 km</text></g>
    </svg></div></div>
    <div className="br-key"><span>Elevation</span><i aria-hidden="true"/><span>0 — 6,000 m</span></div>
    <div className="br-evidence" aria-live="polite">
      {layer === "rivers" ? <><Waves size={19}/><div><strong>Follow the current</strong><p>Trace the Desaguadero south from Lake Titicaca toward the shallow Lake Poopó basin, whose water coverage varies. Compare that enclosed system with the Beni and Mamoré flowing north toward the Amazon, and the Pilcomayo flowing southeast in the La Plata basin.</p></div></> :
        <><MapPin size={19}/><div><strong>{chosen?.name ?? "Read the terrain"}</strong><p>{chosen?.note ?? "Tap a place. Compare the high enclosed plateau in the west with the foothills and river plains to the east."}</p></div></>}
    </div>
    <details className="br-sources"><summary>Map data</summary><p>Elevation and hillshade derived from <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Mapzen Terrain Tiles</a> using global terrain data courtesy of the U.S. Geological Survey. The Desaguadero trace follows <a href="https://www.hydrosheds.org/products/hydrorivers" target="_blank" rel="noreferrer">HydroRIVERS v1 (Lehner &amp; Grill, 2013)</a>. Boundaries, rivers, lake and salt-flat outlines from <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>. Scale is approximate at 16°S.</p></details>
  </section>;
}
