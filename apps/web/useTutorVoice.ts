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
  const player = useRef<HTMLAudioElement | null>(null);
  const request = useRef(0);

  function stop() {
    request.current++;
    if (player.current) {
      player.current.onerror = null;
      player.current.pause();
      player.current = null;
    }
    window.speechSynthesis?.cancel();
  }

  useEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(synth?.getVoices() || []);
    refresh();
    synth?.addEventListener("voiceschanged", refresh);
    return () => { synth?.removeEventListener("voiceschanged", refresh); stop(); };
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
    try {
      const clip = new Audio(`./voice/ja/${recording}.mp3`);
      player.current = clip;
      clip.playbackRate = 0.90;
      clip.onerror = speakOnDevice;
      void clip.play().catch(speakOnDevice);
    } catch { speakOnDevice(); }
  }
  return { speak, message, clear: () => { stop(); setMessage(""); } };
}
