import { useEffect, useRef, useState } from "react";
import type { Pack } from "./types";

const recordings = new Map([
  ["駅はどこですか。", "train-station"],
  ["切符を一枚ください。", "one-ticket"],
  ["お水を一杯ください。", "water"],
  ["お会計をお願いします。", "bill"],
  ["こんばんは。", "good-evening"],
  ["また明日。", "see-you-tomorrow"],
]);

export function useTutorVoice(pack: Pack) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [message, setMessage] = useState("");
  const audio = useRef<AudioContext>();
  const player = useRef<AudioBufferSourceNode>();
  const buffers = useRef(new Map<string, AudioBuffer>());
  const request = useRef(0);

  function stop() {
    request.current++;
    if (player.current) {
      try { player.current.stop(); } catch { /* An ended source is already silent. */ }
      player.current.disconnect();
      player.current = undefined;
    }
    window.speechSynthesis?.cancel();
  }

  useEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(synth?.getVoices() || []);
    refresh();
    synth?.addEventListener("voiceschanged", refresh);
    return () => {
      synth?.removeEventListener("voiceschanged", refresh);
      stop();
      if (audio.current) void audio.current.close().catch(() => {});
    };
  }, []);

  function speak(text: string) {
    stop();
    setMessage("");
    const token = request.current;
    const voice = voices.find(v => v.lang.replace(/_/g, "-").toLowerCase() === pack.locale.toLowerCase())
      || voices.find(v => v.lang.split(/[-_]/)[0].toLowerCase() === pack.code);
    let triedDevice = false;
    function speakOnDevice() {
      if (token !== request.current || triedDevice) return;
      triedDevice = true;
      if (!voice) { setMessage(`This device has no ${pack.name} voice. Read the phrase below to keep practicing.`); return; }
      try {
        const speech = new SpeechSynthesisUtterance(text);
        speech.voice = voice;
        speech.lang = voice.lang;
        speech.rate = 0.82;
        speech.onerror = e => {
          if (token === request.current && !["canceled","interrupted"].includes(e.error)) setMessage("Playback was interrupted. Tap to listen again.");
        };
        window.speechSynthesis.speak(speech);
      } catch { setMessage("Voice playback is unavailable on this device."); }
    }
    const recording = pack.code === "ja" && recordings.get(text);
    if (!recording) { speakOnDevice(); return; }
    async function playRecording(id: string) {
      if (!audio.current || audio.current.state === "closed") audio.current = new AudioContext();
      const context = audio.current;
      // Start unlocking audio during the gesture, while fetching the recorded words.
      let timeout: number | undefined;
      const ready = context.state === "running" ? Promise.resolve() : Promise.race([
        context.resume(),
        new Promise<void>((_, reject) => { timeout = window.setTimeout(() => reject(new Error("Audio output unavailable")), 2200); }),
      ]);
      async function loadClip() {
        const cached = buffers.current.get(id);
        if (cached) return cached;
        const response = await fetch(`./voice/ja/${id}.pcm`);
        if (!response.ok) throw new Error("Recorded phrase unavailable");
        const samples = new DataView(await response.arrayBuffer());
        if (!samples.byteLength || samples.byteLength % 2) throw new Error("Invalid recorded phrase");
        const buffer = context.createBuffer(1, samples.byteLength / 2, 24000);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = samples.getInt16(i * 2, true) / 32768;
        buffers.current.set(id, buffer);
        return buffer;
      }
      const [buffer] = await Promise.all([loadClip(), ready]).finally(() => window.clearTimeout(timeout));
      if (token !== request.current || context.state !== "running") return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 0.90;
      source.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        if (player.current === source) player.current = undefined;
      };
      player.current = source;
      source.start();
    }
    void playRecording(recording).catch(speakOnDevice);
  }
  return { speak, message, clear: () => { stop(); setMessage(""); } };
}
