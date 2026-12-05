import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './tutor-street.css';

export interface TutorStreetProps {
  scene: 'station' | 'cafe' | 'home';
  seed: string;
  reaction: 'idle' | 'correct' | 'miss' | 'stamp';
  onInteract: () => void;
  interactLabel: string;
  location: string;
  sound?: boolean;
}

function seeded(value: string) {
  let state = 2166136261;
  for (const character of value) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 13), 1597334677);
    state = Math.imul(state ^ (state >>> 16), 2246822507);
    return (state >>> 0) / 4294967296;
  };
}

function Person({ x, y, palette = 'clerk', small = false }: { x: number; y: number; palette?: 'clerk' | 'barista' | 'host' | 'visitor'; small?: boolean }) {
  const coat = palette === 'barista' ? '#c28755' : palette === 'host' ? '#718b83' : palette === 'visitor' ? '#b07464' : '#6086a1';
  return <g transform={`translate(${x} ${y})${small ? ' scale(.7)' : ''}`} className={small ? 'ts-street__walker-sprite' : 'ts-street__person'}>
    <ellipse cx="0" cy="27" rx="13" ry="3" fill="#0b1526" opacity=".65" />
    <g className="ts-street__person-body">
      <path d="M-7 13h6v13h-8v-4h2Zm9 0h6v9h2v4H2Z" fill="#17273a" />
      <path d="M-10 25h10v3h-12v-2Zm12 0h10v3H2Z" fill="#0c1829" />
      <path d="M-9-3H9V15H-9Z" fill={coat} />
      <path d="M-2-2h4v17h-4Z" fill="#dbc699" />
      {palette === 'barista' && <path d="M-6 3H6v13H-6Zm2-6h8v8h-8Z" fill="#e2c58a" />}
      <path d="M-13-1h4v13h-4v4h-3V7h3Zm22 0h4v8h3v6h-4v-4H9Z" fill={coat} />
      <path d="M-16 13h4v5h-4Zm28-2h5v5h-5Z" fill="#d79d78" />
      <path d="M-3-8h6v7h-6Z" fill="#b98061" />
      <path d="M-8-22H7v4h3v10H6v4H-6v-4H-9v-11h1Z" fill="#dfa77f" />
      <path d="M-9-23H6v3h4v4H5v-3H-5v7h-4Z" fill="#34313e" />
      <path d="M-5-14h2v2h-2Zm8 0h2v2H3Z" fill="#202638" />
      <path d="M-1-8h5v1h-5Z" fill="#8b4f4d" />
      <path className="ts-street__blink" d="M-5-14h2v2h-2Zm8 0h2v2H3Z" fill="#dfa77f" />
      {palette === 'clerk' && <><path d="M-10-24H8v4H-10Zm2-5H6v6H-8Z" fill="#36556c" /><path d="M-7-24H7v2H-7Z" fill="#e3bd71" /><rect x="4" y="1" width="3" height="3" fill="#efd193" /></>}
      {palette === 'host' && <path d="M-8-21h4v13h-5v-9Zm11 0h5v14H5Z" fill="#ddd1ae" />}
    </g>
  </g>;
}

/** Original pixel scenery: authored landmarks, deterministic incidental details. */
export function TutorStreet({ scene, seed, reaction, onInteract, interactLabel, location, sound = false }: TutorStreetProps) {
  const id = `street-${useId().replace(/:/g, '')}`;
  const [touched, setTouched] = useState(0);
  const [catPats, setCatPats] = useState(0);
  const [catAwake, setCatAwake] = useState(false);
  const audio = useRef<AudioContext>();
  const tone = useRef<OscillatorNode>();
  const soundAllowed = useRef(sound);
  soundAllowed.current = sound;
  const audioToken = useRef(0);
  function stopMeow() {
    audioToken.current += 1;
    try { tone.current?.stop(); } catch { /* A completed tone is already stopped. */ }
    tone.current = undefined;
  }
  useEffect(() => () => { stopMeow(); void audio.current?.close().catch(() => {}); }, []);
  useEffect(() => { if (!sound) stopMeow(); }, [sound]);
  useEffect(() => {
    if (!catPats) return;
    setCatAwake(true);
    const timer = window.setTimeout(() => setCatAwake(false), 2800);
    return () => window.clearTimeout(timer);
  }, [catPats]);
  useEffect(() => { setCatAwake(false); setCatPats(0); stopMeow(); }, [scene, seed]);
  const art = useMemo(() => {
    const random = seeded(`${seed}:${scene}:pixel-street-v1`);
    return {
      stars: Array.from({ length: 29 }, () => ({ x: Math.floor(random() * 480), y: Math.floor(random() * 99), bright: random() > .75 })),
      houses: Array.from({ length: 17 }, (_, index) => ({ x: index * 31 - 8, height: 20 + Math.floor(random() * 44), width: 22 + Math.floor(random() * 12) })),
      paving: Array.from({ length: 42 }, () => ({ x: Math.floor(random() * 480), y: 204 + Math.floor(random() * 88), width: 4 + Math.floor(random() * 16) })),
    };
  }, [seed, scene]);
  const isCafe = scene === 'cafe';
  const isHome = scene === 'home';
  const human = isCafe ? 'barista' : isHome ? 'host' : 'clerk';
  function interact() { setTouched(value => value + 1); onInteract(); }
  function petCat() {
    setCatAwake(true);
    setCatPats(value => value + 1);
    stopMeow();
    if (!soundAllowed.current || typeof AudioContext === 'undefined') return;
    const token = audioToken.current;
    try {
      if (!audio.current || audio.current.state === 'closed') audio.current = new AudioContext();
      const context = audio.current;
      const requestedAt = performance.now();
      const meow = () => {
        if (token !== audioToken.current || !soundAllowed.current || document.hidden || context.state !== 'running' || performance.now() - requestedAt > 250) return;
        const oscillator = context.createOscillator();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        const now = context.currentTime;
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(440, now);
        oscillator.frequency.exponentialRampToValueAtTime(740, now + .12);
        oscillator.frequency.exponentialRampToValueAtTime(490, now + .38);
        filter.type = 'bandpass'; filter.Q.value = 1.1;
        filter.frequency.setValueAtTime(1200, now);
        filter.frequency.linearRampToValueAtTime(690, now + .4);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(.045, now + .04);
        gain.gain.exponentialRampToValueAtTime(.0001, now + .43);
        oscillator.connect(filter).connect(gain).connect(context.destination);
        tone.current = oscillator;
        oscillator.onended = () => { oscillator.disconnect(); filter.disconnect(); gain.disconnect(); if (tone.current === oscillator) tone.current = undefined; };
        oscillator.start(now); oscillator.stop(now + .45);
      };
      if (context.state === 'running') meow();
      else void context.resume().then(meow).catch(() => {});
    } catch { /* The cat remains interactive when browser audio is unavailable. */ }
  }

  return <div className="ts-street" data-testid="tutor-street" data-scene={scene} data-reaction={reaction} data-cat={catAwake ? 'awake' : 'resting'}>
    <svg className="ts-street__art" viewBox="0 0 480 300" preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby={`${id}-title ${id}-desc`} shapeRendering="crispEdges">
      <title id={`${id}-title`}>{location}: a nighttime {isCafe ? 'café' : isHome ? 'neighborhood doorstep' : 'train platform'}</title>
      <desc id={`${id}-desc`}>An original pixel art travel scene. {isCafe ? 'A barista waits by a warm café window.' : isHome ? 'A host waits at the door under a lantern.' : 'A station clerk waits beside the ticket booth as a train glides past.'} Use the talk button to meet them. The location is an imagined teaching setting.</desc>
      <defs>
        <linearGradient id={`${id}-sky`} x2="0" y2="1"><stop stopColor="#070e26" /><stop offset=".64" stopColor="#1a2447" /><stop offset="1" stopColor="#7e4a64" /></linearGradient>
        <linearGradient id={`${id}-floor`} x2="0" y2="1"><stop stopColor="#26465b" /><stop offset="1" stopColor="#0b1b30" /></linearGradient>
        <radialGradient id={`${id}-glow`}><stop stopColor="#ffd990" stopOpacity=".6" /><stop offset="1" stopColor="#ffd990" stopOpacity="0" /></radialGradient>
        <pattern id={`${id}-brick`} width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 0h24M12 0v6M0 6h24M0 6v6M24 6v6" fill="none" stroke="#674f56" strokeWidth="1" opacity=".34" /></pattern>
        <pattern id={`${id}-tile`} width="48" height="16" patternUnits="userSpaceOnUse"><path d="M0 0h48M24 0v16" fill="none" stroke="#8d97a1" strokeWidth="1" opacity=".14" /></pattern>
      </defs>
      <rect width="480" height="300" fill={`url(#${id}-sky)`} />
      <g fill="#c5c9cf">{art.stars.map((star, index) => <rect key={index} x={star.x} y={star.y} width={star.bright ? 2 : 1} height={star.bright ? 2 : 1} opacity={star.bright ? .75 : .4} />)}</g>
      <path d="M378 28h12v3h6v14h-4v4h-14v-4h-4V32h4Z" fill="#e7d6b0" /><path d="M381 28h9v3h6v14h-4v4h-7v-4h-4Z" fill="#d1c6aa" />
      <g className="ts-street__clouds" fill="#69738c" opacity=".3"><path d="M16 56h29v-4h24v4h38v5H16Zm275 12h28v-4h32v4h45v5H291Z" /></g>
      <path d="M0 117h31v-9h35v8h23v-14h32v13h36v-8h23v12h33v-18h46v12h35v-10h31v13h50v-9h24v10h38v-8h29v10h45v44H0Z" fill="#17263e" />
      <g fill="#253951">{art.houses.map((house, index) => <g key={index}><rect x={house.x} y={155 - house.height} width={house.width} height={house.height} /><rect x={house.x + 5} y={162 - house.height} width="3" height="5" fill={index % 4 ? '#52667b' : '#c7a478'} /><rect x={house.x + 14} y={174 - house.height} width="3" height="5" fill="#617183" /></g>)}</g>
      <rect y="161" width="480" height="139" fill={`url(#${id}-floor)`} />
      <rect y="191" width="480" height="109" fill={`url(#${id}-tile)`} />
      <path d="M0 191h480v3H0Zm0 16h480v1H0Z" fill="#a3a398" opacity=".28" />
      <g fill="#9ba29e" opacity=".2">{art.paving.map((tile, index) => <rect key={index} x={tile.x} y={tile.y} width={tile.width} height="1" />)}</g>

      {!isCafe && !isHome && <>
        <path d="M0 157h480v9H0Zm0 13h480v2H0Z" fill="#172b43" />
        <g className="ts-street__train" aria-hidden="true">
          <path d="M-500 124h531l18 15v24h-549Z" fill="#a8b7bd" /><path d="M-500 151H49v9h-549Z" fill="#427583" />
          {Array.from({ length: 17 }, (_, index) => <g key={index}><rect x={-486 + index * 31} y="131" width="23" height="14" fill="#dfc68e" /><path d={`M${-474 + index * 31} 131v14`} stroke="#849caa" strokeWidth="2" /></g>)}
          <rect x="34" y="147" width="7" height="3" fill="#f5dfa4" />
        </g>
        <path d="M0 178h480v4H0Zm0 7h480v5H0Z" fill="#ceb983" /><path d="M0 180h480v2H0Z" fill="#766b65" />
        <g transform="translate(-31 -24) scale(1.13)"><path d="M107 113h271v71H107Z" fill="#9b5e69" /><path d="M107 113h271v71H107Z" fill={`url(#${id}-brick)`} />
        <path d="M99 105h285v11H99Zm11-7h266v7H110Z" fill="#165c71" /><path d="M99 113h285v3H99Z" fill="#72e6d4" />
        <rect x="210" y="122" width="80" height="55" fill="#203c53" /><rect x="215" y="126" width="70" height="46" fill="#ffd18c" /><path d="M250 126v46m-35-20h70" stroke="#466078" strokeWidth="3" />
        <rect x="307" y="124" width="41" height="61" fill="#243c54" /><rect x="313" y="130" width="29" height="42" fill="#1f6d80" /><rect x="334" y="161" width="3" height="2" fill="#e5c58b" />
        <rect x="138" y="126" width="46" height="31" fill="#253d54" /><rect x="141" y="129" width="40" height="25" fill="#d4c69e" /><path d="M147 135h27m-27 5h18m-18 5h24" stroke="#6a7b7e" strokeWidth="2" />
        <path d="M185 112V73m-3 0h6" stroke="#293e55" strokeWidth="4" /><rect x="174" y="71" width="22" height="26" fill="#293e55" /><rect x="178" y="75" width="14" height="18" fill="#d7c6a0" /><path d="M185 78v7l4 2" stroke="#354960" strokeWidth="2" fill="none" />
        <path d="M108 116v69m264-69v69" stroke="#214d65" strokeWidth="5" />
        <path d="M112 117h255v2H112Z" fill="#ffc782" />
        <path d="M201 121h99v4h-99Z" fill="#edab74" />
        <rect x="117" y="103" width="139" height="13" fill="#15394f" />
        <text x="124" y="112" fill="#8df2d6" fontSize="7" fontFamily="monospace" fontWeight="bold" letterSpacing="1.3">NIGHT LINE</text>
        <rect x="213" y="128" width="76" height="9" fill="#6f5360" />
        <text x="222" y="135" fill="#ffe5a6" fontSize="6" fontFamily="monospace" fontWeight="bold" letterSpacing="1">TICKETS</text>
        <path d="M218 162h64v9h-64Z" fill="#ecaa70" opacity=".6" />
        <rect x="100" y="134" width="26" height="35" fill="#163849" stroke="#64c9c1" strokeWidth="2" />
        <text x="104" y="156" fill="#ffe0a1" fontSize="17" fontFamily="monospace" fontWeight="bold">01</text>
        <g transform="translate(362 167)"><path d="M0 0h44v4H0Zm2-12h40v9H2Z" fill="#c59569" /><path d="M4 4v10m34-10v10" stroke="#243950" strokeWidth="3" /></g></g>
      </>}

      {isCafe && <>
        <path d="M99 92h283v100H99Z" fill="#a46068" /><path d="M99 92h283v100H99Z" fill={`url(#${id}-brick)`} />
        <path d="M92 86h297v9H92Z" fill="#e6a772" /><path d="M98 80h285v6H98Z" fill="#344f65" />
        <rect x="128" y="117" width="127" height="62" fill="#29475b" /><rect x="133" y="122" width="117" height="52" fill="#ffd58c" />
        <path d="M172 122v52m39-52v52m-78-30h117" stroke="#576b76" strokeWidth="3" />
        <rect x="284" y="122" width="54" height="71" fill="#2b4358" /><rect x="290" y="129" width="42" height="48" fill="#bc9f75" /><rect x="324" y="166" width="3" height="3" fill="#f5d69d" />
        <path d="M113 105h239l13 23H100Z" fill="#167a85" />
        {Array.from({ length: 9 }, (_, index) => <path key={index} d={`M${118 + index * 27} 105h12l5 23h-15Z`} fill="#efd19a" />)}
        <path d="M100 128h265v8H100Z" fill="#315c62" /><path d="M100 134h265v3H100Z" fill="#243e53" />
        <path d="M146 155h14v11h-14Zm17-6h15v17h-15Zm18 4h14v13h-14Z" fill="#8b715c" /><path d="M135 169h112v6H135Z" fill="#9f775c" />
        <path d="M365 96v56m-3-56h6" stroke="#273e55" strokeWidth="3" /><rect x="355" y="103" width="32" height="32" fill="#394c5e" /><path d="M362 113h14v11h-14Zm14 2h5v6h-5" fill="#dbc89a" /><path d="M366 109v-4m5 4v-4" stroke="#dbc89a" strokeWidth="1" />
        {[154, 362].map(x => <g key={x} transform={`translate(${x} 198)`}><path d="M-19-4h38v5h-38Zm17 5h4v24h-4Zm-10 22h24v3h-24Z" fill="#b19170" /><path d="m-30-6 3 25m-1-13h-10m10 0-5 20m61-32-3 25m1-13h10m-10 0 5 20" fill="none" stroke="#2a3c52" strokeWidth="3" /><rect x="-6" y="-11" width="7" height="7" fill="#e3d1aa" /><path d="M-3-15v-7h2v-3" stroke="#dfd1b2" strokeWidth="1" className="ts-street__steam" fill="none" /></g>)}
        <path d="M108 95q134-32 258 2" fill="none" stroke="#293d53" strokeWidth="1" />
        {Array.from({ length: 10 }, (_, index) => <rect key={index} x={115 + index * 27} y={92 - Math.round(Math.sin(index / 9 * Math.PI) * 15)} width="3" height="4" fill="#f2cc85" />)}
      </>}

      {isHome && <>
        <path d="M112 109h258v86H112Z" fill="#866978" /><path d="M112 109h258v86H112Z" fill={`url(#${id}-brick)`} />
        <path d="M102 111v-8l136-63h12l132 63v8Z" fill="#354b60" /><path d="m120 102 121-53 120 53h-18L241 58l-104 44Z" fill="#57707b" />
        <path d="M190 83h100v6H190Z" fill="#617a81" /><rect x="131" y="127" width="55" height="48" fill="#334d61" /><rect x="136" y="132" width="45" height="38" fill="#ffd18c" /><path d="M158 132v38m-22-19h45" stroke="#667d82" strokeWidth="3" />
        <rect x="299" y="127" width="51" height="48" fill="#334d61" /><rect x="304" y="132" width="41" height="38" fill="#ffd18c" /><path d="M324 132v38m-20-19h41" stroke="#667d82" strokeWidth="3" />
        <rect x="216" y="117" width="61" height="79" fill="#314a5d" /><path d="M223 124h47v70h-47Z" fill="#a18164" /><rect x="228" y="129" width="37" height="27" fill="#c6b68d" /><path d="M235 163h22v23h-22Z" fill="#7b6960" /><rect x="259" y="165" width="3" height="3" fill="#e9c78a" />
        <path d="M205 194h83v5h-83Zm-8 5h99v5h-99Zm-8 5h115v5H189Z" fill="#9a9c93" />
        <path d="M281 110h18v4h-18Zm7 4v12" stroke="#293e53" strokeWidth="3" /><rect x="281" y="125" width="17" height="24" fill="#d8b877" /><path d="M279 124h21v3h-21Zm0 24h21v3h-21Zm10-22h2v23h-2Z" fill="#354a57" />
        <g fill="#355e60"><path d="M111 178H81v-10h5v-10h13v7h12Zm248 4h34v-13h-8v-9h-16v11h-10Z" /><path d="M111 176H79v5h32Zm249 6h35v5h-35Z" fill="#b3886d" /></g>
        <path d="M0 197h135v5H0Zm333 0h147v5H333Z" fill="#8c928b" />
        {[14, 40, 66, 92, 359, 385, 411, 437, 463].map(x => <path key={x} d={`M${x} 184h4v31h-4Z`} fill="#8c928b" />)}
      </>}

      <path d="M193 188h107l48 56H155Z" fill="#ffbc7220" />
      <ellipse cx="258" cy="223" rx="62" ry="19" fill={`url(#${id}-glow)`} />
      <g transform="translate(258 185) scale(1.5)"><Person x={0} y={0} palette={human} /></g>
      <g className="ts-street__walker"><Person x={68} y={181} palette="visitor" small /></g>
      <g transform="translate(402 180)"><path d="M0-74h3v73H0Zm-4 73h11v3H-4Z" fill="#172e45" /><path d="M-7-88H10v15H-7Z" fill="#e5c182" /><path d="M-9-91h21v4H-9Zm1 18h19v3H-8Zm8-15h3v15H0Z" fill="#294258" /><ellipse cx="1" cy="-77" rx="49" ry="52" fill={`url(#${id}-glow)`} /><ellipse cx="1" cy="6" rx="35" ry="8" fill="#ddb679" opacity=".1" /></g>
      <g transform="translate(87 192)"><path d="M-11-10h21v10h-21Z" fill="#566d76" /><path d="M-13-13h25v4h-25Z" fill="#7c8a87" /><path d="M-4-26h6v13h-6Zm-8 5h20v5h-20Z" fill="#3a6060" /></g>
      <g fill="#f6dca4" className="ts-street__fireflies"><rect x="103" y="162" width="1" height="1" /><rect x="345" y="199" width="1" height="1" /><rect x="198" y="207" width="1" height="1" /></g>
      <ellipse cx="335" cy="230" rx="31" ry="12" fill={`url(#${id}-glow)`} /><g transform="translate(335 222) scale(1.5)"><ellipse cy="8" rx="19" ry="3" fill="#061426" opacity=".6" /><g key={catPats} className={`ts-street__cat${catAwake ? ' ts-street__cat--awake' : ''}`}>
        <path d={catAwake ? 'M-9-3H6v7H-9ZM1-11h8V0H1ZM1-14h2v5H1Zm6 0h2v5H7Z' : 'M-9 1h15v6H-9Zm10-8h8v10H1ZM1-10h2v5H1Zm6 0h2v5H7Z'} fill="#d8a16d" />
        <path d={catAwake ? 'M-9-1h-6v-11h2v9h4' : 'M-9 3h-6v-8h2v6h4'} fill="#d8a16d" />
        <path className="ts-street__cat-legs" d={catAwake ? 'M-8 3h3v5h-3Zm10 0h3v5H2Z' : ''} fill="#d8a16d" />
        <path d={catAwake ? 'M3-8h1v1H3Zm4 0h1v1H7Z' : 'M3-5h1v1H3Zm4 0h1v1H7Z'} fill="#192138" />
        {catAwake && <path className="ts-street__cat-heart" d="M0-22v-3h3v2h2v-2h3v3l-4 4Z" fill="#d3a47d" />}
      </g></g>
      <path d="M0 285h480v15H0Z" fill="#112137" opacity=".4" />
      <g className="ts-street__reaction-pixels" aria-hidden="true"><path d="M247 132v-5h3v5Zm19-3v-5h3v5Zm-9-10v-5h3v5Z" fill="currentColor" /></g>
    </svg>
    <div className="ts-street__location" aria-hidden="true"><span className="ts-street__location-dot" />{location}</div>
    <button type="button" className="ts-street__clerk-target" onClick={interact} aria-label={`Approach the ${human === 'clerk' ? 'station clerk' : human}`} data-testid="street-clerk" />
    <button type="button" className="ts-street__cat-target" onClick={petCat} aria-label="Pet the platform cat" data-testid="street-cat" title="Pet the cat">
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" shapeRendering="crispEdges"><path d="M5 8h6v2h2v4H3v-4h2ZM1 3h3v4H1Zm4-2h3v4H5Zm4 0h3v4H9Zm4 2h3v4h-3Z" fill="currentColor" /></svg>
    </button>
    <button className="ts-street__interact" type="button" onClick={interact} aria-label={interactLabel || 'Talk to the clerk'} data-testid="street-interact">
      <span className="ts-street__talk-icon" aria-hidden="true"><i /><i /><i /></span>
      <span className="ts-street__talk-label">{reaction === 'stamp' ? 'Map' : reaction !== 'idle' ? 'Continue' : interactLabel.includes('again') || interactLabel.includes('Replay') ? 'Listen' : interactLabel.includes('back') || interactLabel.includes('reply') ? 'Reply' : 'Talk'}</span>
    </button>
    {touched > 0 && <span key={touched} className="ts-street__touch-ring" aria-hidden="true" />}
    <div className="ts-street__vignette" aria-hidden="true" />
  </div>;
}

export default TutorStreet;
