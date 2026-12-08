import { useState } from "react";

/** Idealized cross-sections in metres. Both transects share the same vertical scale. */
export default function BasinGauge() {
  const [level, setLevel] = useState(2);
  const [gentle, setGentle] = useState(true);
  const slope = gentle ? 50 : 10;
  const width = 2 * slope * level;
  return <section className="bf-gauge" aria-label="Lake cross-section experiment">
    <strong>Lake gauge</strong>
    <div className="bf-slopes" role="group" aria-label="Choose a bank profile">
      <button aria-pressed={gentle} onClick={() => setGentle(true)}>Gentle banks</button>
      <button aria-pressed={!gentle} onClick={() => setGentle(false)}>Steep banks</button>
    </div>
    <svg viewBox="0 0 320 77" role="img" aria-label={'Model lake width ' + width + ' metres at a depth of ' + level + ' metres'}>
      <rect width="320" height="77" rx="4" fill="#172a31"/>
      <path d={'M0 0 H' + (160 - slope * 3) + ' L160 69 L' + (160 + slope * 3) + ' 0 H320 V77 H0Z'} fill="#847763"/>
      <path d={'M' + (160 - width / 2) + ' ' + (69 - level * 23) + ' H' + (160 + width / 2) + ' L160 69Z'} fill="#64c0cd"/>
      <path d={'M0 ' + (69-level*23) + ' H320'} stroke="#c1edf1" strokeDasharray="3 5" opacity=".7"/>
    </svg>
    <label>Water depth <b>{level.toFixed(1)} m</b><input type="range" min="0.5" max="3" step="0.5" value={level} onChange={e => setLevel(Number(e.target.value))}/></label>
    <output>Shore to shore · {width} m</output>
    <small>Illustrative transect with exaggerated vertical scale.</small>
  </section>;
}
