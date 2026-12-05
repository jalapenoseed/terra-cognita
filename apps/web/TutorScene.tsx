import { useId, useMemo } from 'react';
import './tutor-scene.css';

export interface TutorSceneProps {
  countryId: string;
  countryName: string;
  scene: 'station' | 'cafe' | 'evening';
  progress: number;
  reducedMotion: boolean;
}

/** Original, fictional travel vignettes. Seeds vary incidental art, never geography or lessons. */
function randomFor(value: string) {
  let state = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    state = Math.imul(state ^ value.charCodeAt(index), 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const palettes = [
  { sky: '#173c50', horizon: '#bf8276', facade: '#cc997b', trim: '#365e64', roof: '#69464b', hill: '#335864' },
  { sky: '#203c57', horizon: '#b49a7f', facade: '#c4a88d', trim: '#416875', roof: '#685c65', hill: '#3c5a68' },
  { sky: '#263951', horizon: '#bc897b', facade: '#c4a18b', trim: '#43636b', roof: '#74555b', hill: '#405c67' },
];

function Traveler({ x, y, scale = 1, coat = '#dab58b', luggage = false }: {
  x: number; y: number; scale?: number; coat?: string; luggage?: boolean;
}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cx="1" cy="32" rx="15" ry="4" fill="#091c28" opacity=".3" />
    <path d="M-4 16-7 30M5 16 9 30" stroke="#132c3b" strokeWidth="5" strokeLinecap="round" />
    <path d="M-8 2Q0-3 8 2L11 19H-11Z" fill={coat} />
    <circle cy="-7" r="6" fill="#d9a27e" />
    <path d="M-6-8Q-6-17 1-15 8-15 7-6L2-10Z" fill="#30363e" />
    <path d="M-8 4-13 17M8 4 15 14" stroke={coat} strokeWidth="4" strokeLinecap="round" />
    {luggage && <><path d="m16 14 4 9" stroke="#e4c49d" strokeWidth="2" /><rect x="17" y="21" width="13" height="14" rx="2" fill="#966a54" /><path d="M21 22v12m6-12v12" stroke="#c39872" /></>}
  </g>;
}

export default function TutorScene({ countryId, countryName, scene, progress, reducedMotion }: TutorSceneProps) {
  const uid = `tutor-${useId().replace(/:/g, '')}`;
  const completion = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const art = useMemo(() => {
    const random = randomFor(`${countryId}:${scene}:v1`);
    const palette = palettes[Math.floor(random() * palettes.length)];
    const buildings = Array.from({ length: 16 }, (_, index) => ({
      x: index * 87 - 35, width: 65 + random() * 30,
      height: 55 + random() * 100, roof: random() > .4,
    }));
    const specks = Array.from({ length: 16 }, () => ({
      x: 300 + random() * 850, y: 160 + random() * 300,
      radius: .6 + random() * 1.1, delay: `${-random() * 8}s`,
    }));
    return { palette, buildings, specks };
  }, [countryId, scene]);
  const p = art.palette;
  const url = (name: string) => `url(#${uid}-${name})`;
  const windowLight = (index: number) => index / 18 < completion ? '#f9d79b' : '#294451';

  return <svg className={`tutor-scene${reducedMotion ? ' tutor-scene--still' : ''}`}
    viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" role="img"
    aria-labelledby={`${uid}-title ${uid}-description`} focusable="false">
    <title id={`${uid}-title`}>{countryName} — {scene === 'station' ? 'arrival at the station' : scene === 'cafe' ? 'a café at dusk' : 'an evening walk'}</title>
    <desc id={`${uid}-description`}>An illustrated travel scene with warm lamps, distant rooftops and travelers. More windows glow as your journey progresses. This is an imagined setting.</desc>
    <defs>
      <linearGradient id={`${uid}-sky`} x2="0" y2="1"><stop stopColor={p.sky} /><stop offset=".68" stopColor={p.horizon} /><stop offset="1" stopColor="#e2b38b" /></linearGradient>
      <linearGradient id={`${uid}-ground`} x2="0" y2="1"><stop stopColor="#566771" /><stop offset="1" stopColor="#172e3d" /></linearGradient>
      <linearGradient id={`${uid}-wall`} x2=".6" y2="1"><stop stopColor={p.facade} /><stop offset="1" stopColor="#7b6967" /></linearGradient>
      <linearGradient id={`${uid}-water`} x2="0" y2="1"><stop stopColor="#64848c" /><stop offset="1" stopColor="#183647" /></linearGradient>
      <linearGradient id={`${uid}-shade`} x2="0" y2="1"><stop stopColor="#091925" stopOpacity="0" /><stop offset="1" stopColor="#091925" stopOpacity=".55" /></linearGradient>
      <radialGradient id={`${uid}-lamp`}><stop stopColor="#ffe0a1" stopOpacity=".5" /><stop offset="1" stopColor="#ffd086" stopOpacity="0" /></radialGradient>
      <radialGradient id={`${uid}-haze`}><stop stopColor="#edbd94" stopOpacity=".35" /><stop offset="1" stopColor="#edbd94" stopOpacity="0" /></radialGradient>
      <pattern id={`${uid}-paving`} width="90" height="34" patternUnits="userSpaceOnUse" patternTransform="skewX(-28)"><path d="M0 0h90M0 34h90M45 0v34" stroke="#c5b9a3" strokeWidth=".7" opacity=".1" /></pattern>
    </defs>

    <rect width="1200" height="700" fill={url('sky')} />
    <circle cx="918" cy="114" r="25" fill="#f1dbc0" opacity=".85" />
    <circle cx="918" cy="114" r="72" fill={url('haze')} />
    <g fill="#e1bdaf" opacity=".22" className="tutor-scene__clouds">
      <path d="M60 154q70-22 140-4t134-1q-42 18-120 12T60 154" />
      <path d="M670 90q73-20 115-4t137 0q-59 17-137 9T670 90" />
    </g>
    <path d="M0 330Q110 244 235 286T467 280 690 289 919 263 1200 280V430H0Z" fill={p.hill} opacity=".45" />
    <path d="M0 367Q180 305 336 334T644 319 956 338 1200 304V450H0Z" fill="#365260" opacity=".7" />
    <g fill="#304b59">
      {art.buildings.map((b, index) => <g key={index} opacity={.56 + (index % 3) * .08}>
        <rect x={b.x} y={395 - b.height} width={b.width} height={b.height + 22} />
        {b.roof && <path d={`M${b.x - 5} ${395 - b.height}l${b.width / 2 + 5} -26 ${b.width / 2 + 5} 26Z`} />}
        {[0, 1, 2].map(row => <rect key={row} x={b.x + 14} y={410 - b.height + row * 23} width="8" height="12" fill={index % 4 === 0 ? '#dfb895' : '#71818a'} opacity=".6" />)}
      </g>)}
    </g>
    <ellipse cx="780" cy="380" rx="410" ry="150" fill={url('haze')} />
    <path d="M0 425 1200 397V700H0Z" fill={url('ground')} />
    <path d="M0 425 1200 397V700H0Z" fill={url('paving')} />
    <path d="M360 700 731 411M1010 700 880 409" stroke="#9eafa8" strokeWidth="2" opacity=".12" />

    {scene === 'station' && <g>
      <path d="M507 389V221L663 173 819 221V389Z" fill={url('wall')} />
      <path d="m489 224 174-61 175 61-7 13-168-48-167 48Z" fill={p.roof} />
      <rect x="546" y="249" width="42" height="85" rx="21" fill="#294452" />
      <rect x="738" y="249" width="42" height="85" rx="21" fill="#294452" />
      <path d="M614 389V304a49 49 0 0 1 98 0v85Z" fill="#173442" />
      <path d="M623 389V307a40 40 0 0 1 80 0v82" fill="none" stroke="#dec6a2" strokeWidth="3" opacity=".5" />
      <path d="M663 269v121m-38-56h77" stroke="#8a8d83" strokeWidth="2" />
      <circle cx="663" cy="225" r="22" fill="#dfd0ae" stroke="#725e59" strokeWidth="5" />
      <path d="M663 211v14l11 7" fill="none" stroke="#334b54" strokeWidth="3" strokeLinecap="round" />
      <path d="M800 286h340l-52-51H815Z" fill={p.trim} />
      <path d="M800 286h340v10H800Z" fill="#91aaa5" />
      {[826, 965, 1110].map(x => <g key={x}><path d={`M${x} 294v126m-15-125 15 30 15-30`} fill="none" stroke="#2d4a54" strokeWidth="7" /></g>)}
      <rect x="856" y="318" width="279" height="80" rx="14" fill="#c3bc9e" />
      <path d="M856 371h279v18H856Z" fill={p.trim} />
      {[0, 1, 2, 3, 4].map(i => <rect key={i} x={874 + i * 48} y="332" width="33" height="27" rx="3" fill={windowLight(i * 3)} />)}
      <path d="m813 431 354-13m-343 23 352-13" stroke="#a9b0a7" strokeWidth="3" />
      <Traveler x={775} y={423} coat="#d5a575" luggage />
      <Traveler x={1020} y={410} scale={.72} coat="#849ca1" />
      <g transform="translate(523 370)"><rect width="55" height="38" rx="3" fill="#425c65" /><rect x="7" y="7" width="41" height="16" fill="#d3c5a3" /><path d="M12 10h30m-30 5h19m-19 5h25" stroke="#6b7773" strokeWidth="2" /><path d="M10 38v13m35-13v13" stroke="#263e4c" strokeWidth="4" /></g>
    </g>}

    {scene === 'cafe' && <g>
      <path d="M654 209 1087 231V432H654Z" fill={url('wall')} />
      <path d="m637 207 25-18 438 24 9 24Z" fill={p.roof} />
      <path d="M691 251h351v153H691Z" fill="#244655" />
      <rect x="802" y="275" width="70" height="154" fill="#c6ab86" />
      <rect x="811" y="286" width="52" height="100" fill="#65777a" />
      <circle cx="858" cy="366" r="3" fill="#e7c782" />
      {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={702 + (i < 3 ? i * 30 : (i - 3) * 30 + 183)} y="282" width="24" height="84" fill={i < 2 || i / 7 < completion ? '#d6b882' : '#6f8585'} />)}
      <path d="M675 254h388l24 50H652Z" fill={p.trim} />
      {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${686 + i * 53} 254h22l14 50h-32Z`} fill="#c4b590" opacity=".7" />)}
      <path d="M652 304h435v11q-16 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-31 0-15 18-32 0-15 18-16 0Z" fill={p.trim} />
      <path d="M696 386h100m86 0h150" stroke="#aa8970" strokeWidth="9" />
      {[737, 971].map(x => <g key={x} transform={`translate(${x} 435)`}>
        <ellipse rx="43" ry="12" fill="#c6aa87" /><path d="M0 8v45m-21 2h42" stroke="#243c47" strokeWidth="5" />
        <path d="m-57-9 9 44m-5-20h-22m22 0-13 28m122-52-9 44m5-20h22m-22 0 13 28" fill="none" stroke="#46515a" strokeWidth="4" />
        <path d="M-8-17H5v11H-8Zm13 2h5q5 6-5 7" fill="#f1ddba" stroke="#e6c49c" strokeWidth="2" />
        <path className="tutor-scene__steam" d="M-2-23q-6-7 0-13t0-13" fill="none" stroke="#eed9ba" strokeWidth="2" opacity=".5" />
      </g>)}
      <Traveler x={867} y={432} coat="#8fa3a0" />
      <Traveler x={704} y={458} scale={.9} coat="#ca9976" />
      <g transform="translate(1094 418)"><ellipse rx="24" ry="7" fill="#1f3845" /><path d="m-17-29 5 28h24l5-28Z" fill="#9a7260" /><path d="M0-26q-32-48-27-48 24 4 30 32 1-45 16-51 13 25-7 51 28-35 36-22-6 27-41 38" fill="#456b63" /></g>
      <path d="M650 232q213-65 469 8" fill="none" stroke="#344955" strokeWidth="2" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <circle key={i} cx={671 + i * 61} cy={227 - Math.sin(i / 7 * Math.PI) * 30} r="4" fill="#f2d09b" />)}
    </g>}

    {scene === 'evening' && <g>
      <path d="M750 417 1200 405V700H612Q675 573 750 417Z" fill={url('water')} />
      <path d="M750 417q-57 103-138 283" stroke="#bcb49c" strokeWidth="9" fill="none" />
      <path d="M753 431q-54 104-125 269" stroke="#344f5b" strokeWidth="13" fill="none" />
      {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${811 + i * 19} ${451 + i * 31}h${60 + i * 7}m29 8h54`} stroke={i < 3 ? '#b2a890' : '#77928f'} strokeWidth="2" opacity=".35" />)}
      <path d="M709 406Q882 321 1135 372L1154 406Q923 358 726 440Z" fill="#b3a18a" />
      <path d="M727 438q41-49 85-37v39h36v-47q56-19 113-9v41h36v-34q61-6 132 14l-3 32 30 4V397Q926 345 709 424Z" fill="#726f6b" />
      <path d="M701 399Q900 320 1155 373" fill="none" stroke="#cfbea0" strokeWidth="7" />
      <g fill={url('wall')}>
        <path d="M823 334V239h117v87Z" /><path d="M938 326V209h133v125Z" /><path d="M1065 340V256h107v102Z" />
      </g>
      <path d="m810 240 71-31 69 31Zm116-29 79-40 79 40Zm125 46 65-29 67 29Z" fill={p.roof} />
      {Array.from({ length: 15 }, (_, i) => <rect key={i} x={840 + (i % 5) * 62} y={263 + Math.floor(i / 5) * 24} width="13" height="16" fill={windowLight(i)} />)}
      <Traveler x={861} y={356} scale={.65} coat="#d7b391" />
      <Traveler x={888} y={351} scale={.6} coat="#819da3" />
      <g transform="translate(573 432)"><path d="M-53 0h106v13H-53Zm5-28h96v23h-96Z" fill="#a18569" /><path d="M-41 13v21m82-21v21m-87-61v30m92-30v30" stroke="#243d49" strokeWidth="5" /></g>
    </g>}

    <g className="tutor-scene__route" opacity={.12 + completion * .5}>
      <path d="M235 699Q377 505 553 495T780 445" fill="none" stroke="#e3c58e" strokeWidth="2" strokeDasharray="4 15" />
      <path d="M235 699Q377 505 553 495T780 445" fill="none" stroke="#ffe0a0" strokeWidth="3" pathLength="1" strokeDasharray={`${completion} 1`} />
    </g>
    {[{ x: 480, y: 437, s: 1 }, { x: 1144, y: 454, s: 1.12 }].map(({ x, y, s }) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cy="-68" rx="95" ry="113" fill={url('lamp')} />
      <ellipse cy="19" rx="50" ry="12" fill="#e8bc7b" opacity=".12" />
      <path d="M0-88V16m-9 3H9" stroke="#203a48" strokeWidth="6" />
      <path d="M-9-103H9L6-84H-6Z" fill="#ffe0a0" stroke="#364e56" strokeWidth="3" />
      <path d="m-13-104 13-10 13 10Z" fill="#243f4d" />
    </g>)}
    <g opacity=".55" fill="#f3d7ab">
      {art.specks.map((speck, index) => <circle key={index} className="tutor-scene__mote" cx={speck.x} cy={speck.y} r={speck.radius} style={{ animationDelay: speck.delay }} />)}
    </g>
    <g fill="#1d3c49" opacity=".9">
      <path d="M0 700V396q44-12 57 40 31-6 48 31 50-9 50 39 43 1 53 46L182 700Z" />
      <path d="M1200 700V475q-29-23-47 7-39-2-42 35-37-13-52 30-35-2-43 44l8 109Z" />
    </g>
    <rect width="1200" height="700" fill={url('shade')} pointerEvents="none" />
  </svg>;
}
