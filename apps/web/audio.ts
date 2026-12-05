export type ExpeditionCue = "select" | "correct" | "miss" | "stamp" | "travel";

type Soundboard = {
  context: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
};

let board: Soundboard | undefined;
const lastPlayed = new Map<ExpeditionCue, number>();
const cooldown: Record<ExpeditionCue, number> = {
  select: 90, correct: 120, miss: 120, stamp: 320, travel: 350,
};

function instrument(): Soundboard | undefined {
  if (document.hidden || typeof AudioContext === "undefined") return;
  if (board && board.context.state !== "closed") return board;
  if (navigator.userActivation?.hasBeenActive === false) return;

  const context = new AudioContext({ latencyHint: "interactive" });
  const master = context.createGain();
  master.gain.value = 0.78;
  master.connect(context.destination);

  // Reuse a short, gently coloured noise source for paper, wind, and stamp transients.
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.85), context.sampleRate);
  const samples = noise.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < samples.length; i++) {
    previous = previous * 0.36 + (Math.random() * 2 - 1) * 0.64;
    samples[i] = previous;
  }
  board = { context, master, noise };
  return board;
}

function withAudio(play: (board: Soundboard) => void) {
  try {
    const instrumentBoard = instrument();
    if (!instrumentBoard) return;
    const { context } = instrumentBoard;
    if (context.state === "running") {
      play(instrumentBoard);
      return;
    }
    // A timer or saved preference must not queue stale effects behind an autoplay prompt.
    if (navigator.userActivation?.isActive === false) return;
    const requestedAt = performance.now();
    void context.resume().then(() => {
      if (context.state === "running" && !document.hidden && performance.now() - requestedAt < 200) {
        play(instrumentBoard);
      }
    }).catch(() => {});
  } catch {
    // Unavailable browser audio leaves the visual interaction usable.
  }
}

function envelope(context: AudioContext, output: AudioNode, time: number, attack: number, length: number, level: number) {
  const amp = context.createGain();
  amp.gain.setValueAtTime(0, time);
  amp.gain.linearRampToValueAtTime(level, time + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + length);
  amp.gain.linearRampToValueAtTime(0, time + length + 0.008);
  amp.connect(output);
  return amp;
}

function note(board: Soundboard, time: number, frequency: number, length: number, level: number,
  type: OscillatorType = "sine", attack = 0.008, endFrequency = frequency, output: AudioNode = board.master) {
  const tone = board.context.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(frequency, time);
  if (frequency !== endFrequency) tone.frequency.exponentialRampToValueAtTime(endFrequency, time + length);
  const amp = envelope(board.context, output, time, attack, length, level);
  tone.connect(amp);
  tone.onended = () => { tone.disconnect(); amp.disconnect(); };
  tone.start(time);
  tone.stop(time + length + 0.01);
}

function brush(board: Soundboard, time: number, length: number, level: number, from: number, to: number, attack = 0.008) {
  const sound = board.context.createBufferSource();
  sound.buffer = board.noise;
  const band = board.context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.85;
  band.frequency.setValueAtTime(from, time);
  band.frequency.exponentialRampToValueAtTime(to, time + length);
  const amp = envelope(board.context, board.master, time, attack, length, level);
  sound.connect(band).connect(amp);
  sound.onended = () => { sound.disconnect(); band.disconnect(); amp.disconnect(); };
  sound.start(time, Math.random() * Math.min(0.12, board.noise.duration - length));
  sound.stop(time + length + 0.01);
}

export function playExpeditionCue(cue: ExpeditionCue, enabled: boolean): void {
  if (!enabled) return;
  withAudio(board => {
    const now = performance.now();
    if (now - (lastPlayed.get(cue) ?? -Infinity) < cooldown[cue]) return;
    lastPlayed.set(cue, now);
    const time = board.context.currentTime + 0.006;
    const variation = 0.985 + Math.random() * 0.03;
    switch (cue) {
      case "select":
        brush(board, time, 0.085, 0.15, 3700 * variation, 1450);
        note(board, time + 0.014, 810 * variation, 0.052, 0.025, "triangle", 0.003, 650);
        break;
      case "correct":
        note(board, time, 587.33 * variation, 0.28, 0.095);
        note(board, time + 0.095, 880 * variation, 0.4, 0.08);
        note(board, time + 0.096, 1760 * variation, 0.09, 0.012);
        break;
      case "miss":
        note(board, time, 349.23 * variation, 0.18, 0.068, "triangle", 0.014);
        note(board, time + 0.12, 293.66 * variation, 0.29, 0.063, "sine", 0.019);
        break;
      case "stamp":
        brush(board, time, 0.12, 0.24, 2100, 450 * variation, 0.003);
        note(board, time, 143 * variation, 0.16, 0.15, "triangle", 0.003, 66);
        [293.66, 369.99, 440, 587.33].forEach((frequency, i) => {
          note(board, time + 0.035 + i * 0.078, frequency * variation, 0.39, 0.073);
        });
        break;
      case "travel":
        brush(board, time, 0.68, 0.175, 380 * variation, 1700, 0.19);
        note(board, time + 0.025, 220, 0.7, 0.046, "sine", 0.14);
        note(board, time + 0.14, 329.63 * variation, 0.65, 0.052, "sine", 0.15);
        break;
    }
  });
}

/** Tiny prop sounds for the three places on the tutor's night route. */
export function playTutorProp(scene: "station" | "cafe" | "evening", enabled: boolean) {
  if (!enabled) return;
  withAudio(board => {
    const t = board.context.currentTime + 0.005;
    if (scene === "station") {
      // The metal ticket-punch jaw closes, then springs back.
      brush(board, t, 0.065, 0.23, 3200, 730, 0.002);
      note(board, t, 195, 0.075, 0.11, "triangle", 0.002, 72);
      brush(board, t + 0.105, 0.05, 0.085, 2700, 1150);
    } else if (scene === "cafe") {
      // A service bell has a sustained fundamental and a short metallic overtone.
      note(board, t, 987.77, 0.54, 0.075, "sine", 0.003);
      note(board, t, 2567, 0.17, 0.025, "sine", 0.002);
    } else {
      for (const delay of [0, 0.14]) {
        brush(board, t + delay, 0.055, 0.12, 1400, 420, 0.002);
        note(board, t + delay, 162, 0.095, 0.12, "triangle", 0.003, 86);
      }
    }
  });
}

/** Compatibility entry point for existing question feedback. */
export function chime(correct = true): void {
  playExpeditionCue(correct ? "correct" : "miss", true);
}

export function ambient(): () => void {
  let stopped = false;
  let bus: GainNode | undefined;
  let step = 0;
  const melody = [293.66, 440, 369.99, 329.63, 246.94, 329.63, 293.66, 440];
  const play = () => withAudio(board => {
    if (stopped) return;
    if (!bus || bus.context !== board.context) {
      bus = board.context.createGain();
      bus.gain.value = 1;
      bus.connect(board.master);
    }
    const t = board.context.currentTime + 0.006;
    const pitch = melody[step % melody.length];
    note(board, t, pitch, 2.9, 0.031, "sine", 0.46, pitch, bus);
    if (step % 2 === 0) note(board, t + 0.06, pitch / 2, 3.8, 0.023, "sine", 0.65, pitch / 2, bus);
    step++;
  });
  play();
  // Music restored on a fresh visit waits for a real gesture before its first note.
  const unlock = () => { if (step === 0) play(); };
  window.addEventListener("pointerup", unlock);
  window.addEventListener("keydown", unlock);
  const timer = window.setInterval(play, 2850);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    window.removeEventListener("pointerup", unlock);
    window.removeEventListener("keydown", unlock);
    if (bus) {
      const output = bus;
      output.gain.setTargetAtTime(0, output.context.currentTime, 0.012);
      window.setTimeout(() => output.disconnect(), 90);
    }
  };
}
