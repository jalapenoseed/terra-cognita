import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Headphones, Signal, Volume2 } from "lucide-react";
import "./tutor-radio.css";

export type TutorRadioProps = {
  scene: "station" | "cafe" | "home";
  seed: string;
  reaction: "idle" | "correct" | "miss" | "stamp";
  onInteract: () => void;
  interactLabel: string;
  location: string;
  sound: boolean;
  compact?: boolean;
};

const channels = [88, 90, 92, 94, 96, 98, 100, 102, 104];
const channelNames = ["Rain on the rooftops", "A song from far away", "The evening forecast", "Last train home", "Postcards after dark", "The neighborhood hour", "A distant conversation", "Night market music", "Tomorrow's weather"];
const sceneNames = { station: "Platform frequency", cafe: "Café frequency", home: "Home frequency" };
function seedNumber(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  return hash >>> 0;
}

/** A self-contained receiver: tuning is local, and only a live target can be received. */
export default function TutorRadio(props: TutorRadioProps) {
  return <Receiver key={`${props.scene}:${props.seed}`} {...props} />;
}
function Receiver({ scene, seed, reaction, onInteract, interactLabel, location, sound, compact = false }: TutorRadioProps) {
  const identity = seedNumber(`${seed}:${scene}:receiver-v1`);
  const target = 1 + identity % 7;
  const firstStation = (target + 3 + identity % 2) % channels.length;
  const [station, setStation] = useState(firstStation);
  const [receiving, setReceiving] = useState(false);
  const stationRef = useRef(firstStation);
  const receivingRef = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout>>();
  const audio = useRef<AudioContext>();
  const activeSounds = useRef(new Set<OscillatorNode>());
  const soundToken = useRef(0);
  const mounted = useRef(true);
  const soundEnabled = useRef(sound);
  soundEnabled.current = sound;
  const uid = useId().replace(/:/g, "");
  const locked = station === target;
  const distance = Math.abs(station - target);
  const meter = locked ? 12 : distance === 1 ? 7 : distance === 2 ? 4 : 2;
  const frequency = (index: number) => channels[index].toFixed(1);

  function stopTones() {
    soundToken.current++;
    for (const oscillator of activeSounds.current) {
      try { oscillator.stop(); } catch { /* already ended */ }
    }
    activeSounds.current.clear();
  }
  function playTone(kind: "tune" | "lock" | "receive") {
    stopTones();
    if (!soundEnabled.current || typeof AudioContext === "undefined") return;
    const token = soundToken.current;
    try {
      if (!audio.current || audio.current.state === "closed") audio.current = new AudioContext();
      const context = audio.current;
      const started = performance.now();
      const emit = () => {
        if (!mounted.current || !soundEnabled.current || token !== soundToken.current || context.state !== "running" || performance.now() - started > 250) return;
        const values = kind === "tune" ? [260 + stationRef.current * 17] : kind === "lock" ? [660, 880] : [420, 660, 840];
        values.forEach((pitch, index) => {
          const tone = context.createOscillator();
          const gain = context.createGain();
          const now = context.currentTime + index * .065;
          const length = kind === "tune" ? .035 : .17;
          tone.type = kind === "tune" ? "triangle" : "sine";
          tone.frequency.setValueAtTime(pitch, now);
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(kind === "tune" ? .025 : .035, now + .005);
          gain.gain.exponentialRampToValueAtTime(.0001, now + length);
          tone.connect(gain).connect(context.destination);
          activeSounds.current.add(tone);
          tone.onended = () => { activeSounds.current.delete(tone); tone.disconnect(); gain.disconnect(); };
          tone.start(now); tone.stop(now + length + .01);
        });
      };
      if (context.state === "running") emit();
      else void context.resume().then(emit).catch(() => {});
    } catch { /* Audio is optional; every tuning state also has a visual signal. */ }
  }
  function tune(value: number) {
    const next = Math.max(0, Math.min(channels.length - 1, Math.round(value)));
    if (next === stationRef.current) return;
    stationRef.current = next;
    receivingRef.current = false;
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    setReceiving(false); setStation(next);
    playTone(next === target ? "lock" : "tune");
  }
  function receive() {
    if (stationRef.current !== target || receivingRef.current) return;
    receivingRef.current = true; setReceiving(true);
    playTone("receive");
    onInteract();
    releaseTimer.current = setTimeout(() => {
      receivingRef.current = false;
      if (mounted.current) setReceiving(false);
    }, 600);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false; stopTones();
      if (releaseTimer.current) clearTimeout(releaseTimer.current);
      void audio.current?.close().catch(() => {});
    };
  }, []);
  useEffect(() => { if (!sound) stopTones(); }, [sound]);

  return <div className={`tutor-radio tr-${scene} tr-${reaction}${compact ? " tr-compact" : ""}${locked ? " tr-locked" : ""}${receiving ? " tr-receiving" : ""}`} role="group" aria-label="Pocket radio" aria-describedby={`${uid}-instruction`} data-testid="tutor-radio" data-station={station} data-target={target} data-locked={locked}>
    <div className="tr-stars" aria-hidden="true"><i /><i /><i /><i /><i /></div>
    <div className="tr-object">
      <div className="tr-antenna" aria-hidden="true"><span /><i /></div>
      <div className="tr-handle" aria-hidden="true" />
      <div className="tr-shell">
        <span className="tr-screw tr-screw-tl" aria-hidden="true" /><span className="tr-screw tr-screw-tr" aria-hidden="true" /><span className="tr-screw tr-screw-bl" aria-hidden="true" /><span className="tr-screw tr-screw-br" aria-hidden="true" />
        <header className="tr-faceplate"><span className="tr-emblem" aria-hidden="true">TC</span><div><b>COGNITA</b><small>WORLD RECEIVER · № {String(identity % 1000).padStart(3, "0")}</small></div><span className="tr-power-light" aria-hidden="true" /></header>
        <div className="tr-frequency-note"><span className="tr-note-tape" aria-hidden="true" /><small>Tune to</small><strong>{frequency(target)} <i>FM</i></strong><span>{location}</span></div>
        <div className="tr-screen-frame">
          <div className="tr-screen" aria-live="polite" aria-atomic="true">
            <div className="tr-screen-top"><span><i /> FM / FIELD SIGNAL</span><span>{locked ? "● LIVE" : "SCANNING"}</span></div>
            <div className="tr-frequency"><strong>{frequency(station)}</strong><span>MHz</span><Signal size={25} /></div>
            <div className="tr-waveform" aria-hidden="true">{Array.from({ length: 32 }, (_, index) => <i key={index} style={{ height: `${locked ? 4 + ((identity + index * 13) % 22) : 2 + (index * 7 + station) % 7}px`, animationDelay: `${index * -.07}s` }} />)}</div>
            <div className="tr-screen-label">{locked ? sceneNames[scene] : channelNames[(station + identity % 9) % 9]}</div>
          </div>
        </div>
        <div className="tr-dial-band">
          <div className="tr-tuning-window" aria-hidden="true">
            <span className="tr-needle" style={{ left: `${8 + station * 10.5}%` }} />
            <div className="tr-frequencies">{channels.map(value => <span key={value}>{value}</span>)}</div>
            <div className="tr-ticks">{Array.from({ length: 41 }, (_, index) => <i key={index} className={index % 5 === 0 ? "major" : ""} />)}</div>
          </div>
          <label className="tr-slider-label" htmlFor={`${uid}-tune`}>Slide to tune <span>FM</span></label>
          <input id={`${uid}-tune`} className="tr-slider" type="range" min="0" max="8" step="1" value={station} aria-label="Tune receiver station" aria-valuetext={`${frequency(station)} megahertz${locked ? ", local signal found" : ", searching"}`} onChange={event => tune(Number(event.target.value))} />
        </div>
        <div className="tr-hardware">
          <div className="tr-speaker" aria-hidden="true"><div className="tr-speaker-grille" /><span><Volume2 size={11} /> {sound ? "SOUND ON" : "SILENT MODE"}</span></div>
          <div className="tr-knob-area">
            <span className="tr-knob-title">TUNING</span>
            <button type="button" className="tr-knob" aria-label="Turn tuning dial" title="Turn one station forward; use arrow keys to tune" onClick={() => tune((stationRef.current + 1) % channels.length)} onKeyDown={event => {
              if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(event.key)) {
                event.preventDefault(); tune(stationRef.current + (["ArrowLeft", "ArrowDown"].includes(event.key) ? -1 : 1));
              }
            }}><span style={{ transform: `rotate(${-120 + station * 30}deg)` }}><i /></span></button>
            <div className="tr-tune-buttons"><button type="button" onClick={() => tune(stationRef.current - 1)} disabled={station === 0} aria-label="Tune down"><ArrowDown size={15} /></button><button type="button" onClick={() => tune(stationRef.current + 1)} disabled={station === 8} aria-label="Tune up"><ArrowUp size={15} /></button></div>
          </div>
        </div>
        <div className="tr-signal"><span>SIGNAL</span><div className="tr-signal-meter" aria-label={`Signal strength ${meter} of 12`}>{Array.from({ length: 12 }, (_, index) => <i key={index} className={index < meter ? "lit" : ""} />)}</div><b>{locked ? "LOCKED" : "TUNE IN"}</b></div>
        <button type="button" className="tr-receive" data-testid="radio-interact" disabled={!locked || receiving} onClick={receive} aria-label={interactLabel}><Headphones size={17} /><span>{receiving ? "Receiving…" : locked ? interactLabel : "Find the local signal"}</span><i aria-hidden="true" /></button>
      </div>
      <div className="tr-object-shadow" aria-hidden="true" />
    </div>
    <p id={`${uid}-instruction`} className="tr-instruction" role="status">{receiving ? "Your turn to speak." : locked ? "Signal found. Press receive." : "Match the dial to your note."}</p>
  </div>;
}
