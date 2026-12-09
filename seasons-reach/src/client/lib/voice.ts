// 인물 대사 음성 (Gemini TTS). 서버가 만든 WAV를 받아 Speech 버스로 재생한다.
// - 같은 대사는 다시 부르지 않도록 메모리에 담아 둔다(최근 60개).
// - 다음 대사가 확정되어 있으면 미리 받아 두어, 넘길 때 기다림을 줄인다.
// - 새 대사로 넘어가면 이전 음성은 끊는다. 실패하면 조용히 목소리 없이 진행한다.
import { useSyncExternalStore } from "react";
import { audio } from "./audio";
import { requestSpeech } from "./api";

export interface SpeechLine {
  characterId: string;
  text: string;
  expression?: string;
}

type VoiceStatus = "idle" | "loading" | "playing";

const LIMIT = 60;
const WAIT_MS = 8000; // 자동 진행이 음성을 기다리는 최대 시간
const cache = new Map<string, Promise<AudioBuffer | null>>();
let token = 0;
let status: VoiceStatus = "idle";
const listeners = new Set<() => void>();

function setStatus(s: VoiceStatus) {
  if (status === s) return;
  status = s;
  listeners.forEach((l) => l());
}

const keyOf = (l: SpeechLine) => `${l.characterId}\u0000${l.expression ?? ""}\u0000${l.text}`;

export function loadVoice(line: SpeechLine): Promise<AudioBuffer | null> {
  const key = keyOf(line);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const p = requestSpeech(line).then(async (bytes) => {
    const buf = bytes ? await audio.decode(bytes) : null;
    if (!buf) cache.delete(key); // 실패는 담아 두지 않는다
    return buf;
  });
  cache.set(key, p);
  while (cache.size > LIMIT) cache.delete(cache.keys().next().value!);
  return p;
}

export function prefetchVoice(line: SpeechLine) {
  void loadVoice(line);
}

export async function speak(line: SpeechLine) {
  const my = ++token;
  audio.stopSpeech();
  setStatus("loading");
  const giveUp = setTimeout(() => my === token && status === "loading" && setStatus("idle"), WAIT_MS);
  const buf = await loadVoice(line);
  clearTimeout(giveUp);
  if (my !== token) return;
  if (!buf) return setStatus("idle");
  setStatus("playing");
  await audio.playSpeech(buf);
  if (my === token) setStatus("idle");
}

export function stopVoice() {
  token++;
  audio.stopSpeech();
  setStatus("idle");
}

export function useVoiceStatus(): VoiceStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

export const voiceStatus = () => status;
