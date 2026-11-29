let audio: AudioContext | undefined;
export function chime(correct = true) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [0, 1].forEach((i) => {
      const o = audio!.createOscillator(),
        g = audio!.createGain(),
        t = audio!.currentTime + i * 0.08;
      o.type = "sine";
      o.frequency.value =
        (correct ? 440 : 280) * (i ? (correct ? 1.5 : 0.9) : 1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + 0.34);
    });
  } catch {}
}
export function ambient() {
  let tick = 0;
  const tones = [220, 329.63, 293.66, 246.94, 196, 293.66, 261.63, 329.63];
  const play = () => {
    try {
      audio ??= new AudioContext();
      void audio.resume();
      const t = audio.currentTime,
        o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.value = tones[tick++ % tones.length];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.016, t + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
      o.connect(g).connect(audio.destination);
      o.start();
      o.stop(t + 3);
    } catch {}
  };
  play();
  const timer = setInterval(play, 2600);
  return () => clearInterval(timer);
}
