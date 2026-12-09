// 절차적 사운드 엔진 (audio-design 스킬).
// - 버스: Master ← Music ← MusicDuck, SFX, Ambience, UI, Voice(타자음), Speech(Gemini TTS 대사 음성). 설정 슬라이더는 버스 이득만 바꾼다.
// - 슬라이더 값은 제곱해 이득으로 쓰고, 0이면 완전히 끈다.
// - 대사가 타이핑되는 동안 MusicDuck 버스를 낮춰 음악이 대사 아래로 물러나게 한다(플레이어의 음악 설정은 건드리지 않는다).
// - 음악은 분위기(mood)마다 화음 진행이 있고, 분위기 전환은 다음 마디 경계에서 교차 페이드한다.
// - 마스터 뒤의 리미터는 안전장치이고, 각 소리는 처음부터 여유(headroom)를 두고 작게 낸다.
// 음원 파일 없이 합성하므로 라이선스 기록이 필요 없다.
import type { Volumes } from "./storage";

type Ctx = BaseAudioContext;

interface Bus {
  master: GainNode;
  music: GainNode;
  musicDuck: GainNode;
  sfx: GainNode;
  ambience: GainNode;
  ui: GainNode;
  voice: GainNode;
  speech: GainNode;
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Mood {
  bpm: number;
  chords: number[][]; // MIDI 음 (낮은 음부터)
  arp: number; // 한 마디 안에서 아르페지오가 울릴 확률(8분음표마다)
  bright: number; // 필터 차단 주파수
  level: number;
}

// 화음은 근음-3음-7음-9음 위주의 부드러운 7화음. 긴장 장면은 느리고 성기게, 낮게.
export const MOODS: Record<string, Mood> = {
  rain: { bpm: 64, chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], arp: 0.55, bright: 2400, level: 0.9 },
  bookstore: { bpm: 70, chords: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 52]], arp: 0.6, bright: 2800, level: 0.9 },
  warm: { bpm: 76, chords: [[41, 45, 48, 52], [43, 47, 50, 53], [40, 43, 47, 50], [45, 48, 52, 55]], arp: 0.7, bright: 3200, level: 1 },
  tension: { bpm: 56, chords: [[45, 52, 59, 60], [41, 48, 55, 59], [38, 45, 50, 53], [40, 47, 50, 56]], arp: 0.2, bright: 1300, level: 0.75 },
  night: { bpm: 62, chords: [[50, 53, 57, 60], [43, 47, 53, 57], [48, 52, 55, 59], [45, 48, 52, 55]], arp: 0.45, bright: 2000, level: 0.85 },
  home: { bpm: 72, chords: [[46, 50, 53, 57], [45, 48, 52, 55], [43, 46, 50, 53], [48, 53, 55, 58]], arp: 0.55, bright: 2600, level: 0.9 },
  reading: { bpm: 66, chords: [[51, 55, 58, 62], [48, 51, 55, 58], [44, 48, 51, 55], [46, 50, 53, 55]], arp: 0.6, bright: 3000, level: 0.95 },
  empty: { bpm: 52, chords: [[45, 52, 57, 60], [40, 47, 52, 55], [41, 48, 53, 57], [36, 43, 48, 52]], arp: 0.25, bright: 1500, level: 0.7 },
  ending: { bpm: 60, chords: [[48, 52, 55, 59, 62], [41, 45, 48, 52, 55], [45, 48, 52, 55, 59], [43, 47, 50, 53, 57]], arp: 0.5, bright: 3000, level: 1 },
};

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildBuses(ctx: Ctx): Bus {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(ctx.destination);
  const g = () => ctx.createGain();
  const b: Bus = { master: g(), music: g(), musicDuck: g(), sfx: g(), ambience: g(), ui: g(), voice: g(), speech: g() };
  b.master.connect(limiter);
  b.music.connect(b.musicDuck);
  b.musicDuck.connect(b.master);
  for (const k of ["sfx", "ambience", "ui", "voice", "speech"] as const) b[k].connect(b.master);
  return b;
}

export function applyVolumes(ctx: Ctx, b: Bus, v: Volumes) {
  const set = (node: GainNode, x: number) => {
    const gain = Math.max(0, Math.min(1, x));
    node.gain.setTargetAtTime(gain * gain, ctx.currentTime, 0.05);
  };
  set(b.master, v.master);
  set(b.music, v.music);
  set(b.sfx, v.sfx);
  set(b.ambience, v.ambience);
  set(b.ui, v.ui);
  set(b.voice, v.voice);
  set(b.speech, v.speech ?? 0.9);
}

function noiseBuffer(ctx: Ctx, seconds = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = mulberry(7);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  return buf;
}

// ── 음악 ────────────────────────────────────────────────
function piano(ctx: Ctx, out: AudioNode, note: number, t: number, vel: number, bright: number) {
  const f = midi(note);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.11 * vel, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = bright;
  const o1 = ctx.createOscillator();
  o1.type = "sine";
  o1.frequency.value = f;
  const o2 = ctx.createOscillator();
  o2.type = "triangle";
  o2.frequency.value = f * 2.001;
  const g2 = ctx.createGain();
  g2.gain.value = 0.25;
  o1.connect(env);
  o2.connect(g2).connect(env);
  env.connect(lp).connect(out);
  o1.start(t);
  o2.start(t);
  o1.stop(t + 2.7);
  o2.stop(t + 2.7);
}

function pad(ctx: Ctx, out: AudioNode, notes: number[], t: number, dur: number, bright: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.022, t + Math.min(1.6, dur * 0.4));
  env.gain.setValueAtTime(0.022, t + dur - 0.6);
  env.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = bright * 0.35;
  lp.Q.value = 0.5;
  env.connect(lp).connect(out);
  for (const n of notes) {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = midi(n);
      o.detune.value = det;
      o.connect(env);
      o.start(t);
      o.stop(t + dur + 0.5);
    }
  }
}

// [t0, t1) 구간의 음표를 미리 예약한다. 실시간 재생과 오프라인 측정이 같은 함수를 쓴다.
export function scheduleMusic(ctx: Ctx, out: AudioNode, mood: Mood, startAt: number, t0: number, t1: number, seed = 1) {
  const beat = 60 / mood.bpm;
  const eighth = beat / 2;
  const bar = beat * 4;
  const firstStep = Math.max(0, Math.ceil((t0 - startAt) / eighth - 1e-9));
  for (let step = firstStep; ; step++) {
    const t = startAt + step * eighth;
    if (t >= t1) break;
    const barIdx = Math.floor(step / 8);
    const inBar = step % 8;
    const chord = mood.chords[barIdx % mood.chords.length];
    const r = mulberry(seed * 9973 + step);
    if (inBar === 0) {
      pad(ctx, out, chord.slice(0, 3).map((n) => n - 12), t, bar, mood.bright);
      piano(ctx, out, chord[0] - 12, t, 0.55, mood.bright);
    }
    if (r() < mood.arp) {
      const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
      const n = chord[pattern[inBar] % chord.length] + (inBar >= 4 && r() < 0.35 ? 12 : 0);
      piano(ctx, out, n, t + (r() - 0.5) * 0.012, 0.32 + r() * 0.2, mood.bright);
    }
  }
}

// ── 환경음 ──────────────────────────────────────────────
function rainLayer(ctx: Ctx, out: AudioNode, noise: AudioBuffer, exterior: boolean) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = exterior ? 2200 : 900;
  bp.Q.value = 0.4;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = exterior ? 7000 : 1400;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(bp).connect(lp).connect(g).connect(out);
  src.start();
  return { src, gain: g, level: exterior ? 0.32 : 0.14 };
}

// ── 효과음 ──────────────────────────────────────────────
function tone(ctx: Ctx, out: AudioNode, freq: number, t: number, dur: number, level: number, type: OscillatorType = "sine") {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noiseBurst(ctx: Ctx, out: AudioNode, noise: AudioBuffer, t: number, dur: number, level: number, hp: number) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + dur + 0.02);
}

export function playSfx(ctx: Ctx, out: AudioNode, noise: AudioBuffer, name: string, t = ctx.currentTime) {
  switch (name) {
    case "door_bell":
      for (const [dt, base] of [[0, 1320], [0.13, 1568]]) for (const [p, lv] of [[1, 0.09], [2.76, 0.04], [5.4, 0.02]]) tone(ctx, out, base * p, t + dt, 1.8, lv);
      break;
    case "camera":
      noiseBurst(ctx, out, noise, t, 0.04, 0.18, 2500);
      noiseBurst(ctx, out, noise, t + 0.07, 0.03, 0.12, 3000);
      break;
    case "cup":
      tone(ctx, out, 2480, t, 0.45, 0.06);
      tone(ctx, out, 3720, t + 0.005, 0.3, 0.03);
      break;
    case "page":
      noiseBurst(ctx, out, noise, t, 0.25, 0.06, 1200);
      break;
    case "thud":
      tone(ctx, out, 110, t, 0.35, 0.16);
      tone(ctx, out, 70, t + 0.02, 0.4, 0.12);
      break;
    case "sparkle":
      [1760, 2217, 2637].forEach((f, i) => tone(ctx, out, f, t + i * 0.06, 0.5, 0.035));
      break;
  }
}

export function playUi(ctx: Ctx, out: AudioNode, sound: string, t = ctx.currentTime) {
  if (sound === "tick") tone(ctx, out, 1250, t, 0.035, 0.05);
  else if (sound === "confirm") {
    tone(ctx, out, 880, t, 0.12, 0.06);
    tone(ctx, out, 1320, t + 0.06, 0.16, 0.06);
  } else if (sound === "back") {
    tone(ctx, out, 660, t, 0.1, 0.05);
    tone(ctx, out, 495, t + 0.05, 0.14, 0.05);
  } else if (sound === "save") [784, 988, 1175].forEach((f, i) => tone(ctx, out, f, t + i * 0.07, 0.2, 0.05));
  else if (sound === "error") tone(ctx, out, 196, t, 0.22, 0.07, "triangle");
}

// ── 실시간 엔진 ──────────────────────────────────────────
class AudioEngine {
  private ctx: AudioContext | null = null;
  private bus: Bus | null = null;
  private noise: AudioBuffer | null = null;
  private volumes: Volumes | null = null;
  private mood: string | null = null;
  private musicGroup: GainNode | null = null;
  private musicStart = 0;
  private scheduledUntil = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private rain: ReturnType<typeof rainLayer> | null = null;
  private wantedMood: string | null = null;
  private ambience: { weather: string; exterior: boolean } | null = null;
  private lastBlip = 0;
  private speechSrc: AudioBufferSourceNode | null = null;

  get ready() {
    return !!this.ctx && this.ctx.state === "running";
  }

  // 브라우저 자동 재생 정책 때문에 첫 클릭·키 입력 때 시작한다.
  unlock() {
    if (typeof window === "undefined" || !("AudioContext" in window)) return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      this.bus = buildBuses(this.ctx);
      this.noise = noiseBuffer(this.ctx);
      if (this.volumes) applyVolumes(this.ctx, this.bus, this.volumes);
      this.timer = setInterval(() => this.tick(), 80);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (this.wantedMood !== this.mood) this.setMusic(this.wantedMood);
    if (this.ambience) this.setAmbience(this.ambience.weather, this.ambience.exterior);
  }

  setVolumes(v: Volumes) {
    this.volumes = v;
    if (this.ctx && this.bus) applyVolumes(this.ctx, this.bus, v);
  }

  setMusic(mood: string | null) {
    this.wantedMood = mood;
    if (!this.ctx || !this.bus || mood === this.mood) return;
    const ctx = this.ctx;
    // 다음 마디 경계에서 바꾼다
    let at = ctx.currentTime + 0.1;
    if (this.mood && MOODS[this.mood]) {
      const bar = (60 / MOODS[this.mood].bpm) * 4;
      const elapsed = at - this.musicStart;
      at = this.musicStart + Math.ceil(elapsed / bar) * bar;
      if (at - ctx.currentTime > 3) at = ctx.currentTime + 0.1;
    }
    if (this.musicGroup) {
      const old = this.musicGroup;
      old.gain.setTargetAtTime(0.0001, at, 0.6);
      setTimeout(() => old.disconnect(), (at - ctx.currentTime + 4) * 1000);
    }
    this.mood = mood;
    this.musicGroup = null;
    if (!mood || !MOODS[mood]) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.setTargetAtTime(MOODS[mood].level, at, 0.8);
    g.connect(this.bus.music);
    this.musicGroup = g;
    this.musicStart = at;
    this.scheduledUntil = at;
  }

  private tick() {
    if (!this.ctx || !this.musicGroup || !this.mood) return;
    const ahead = this.ctx.currentTime + 0.4;
    if (this.scheduledUntil < ahead) {
      scheduleMusic(this.ctx, this.musicGroup, MOODS[this.mood], this.musicStart, this.scheduledUntil, ahead, this.mood.length);
      this.scheduledUntil = ahead;
    }
  }

  setAmbience(weather: string, exterior: boolean) {
    this.ambience = { weather, exterior };
    if (!this.ctx || !this.bus || !this.noise) return;
    const t = this.ctx.currentTime;
    if (this.rain) {
      const old = this.rain;
      old.gain.gain.setTargetAtTime(0.0001, t, 0.5);
      setTimeout(() => old.src.stop(), 3000);
      this.rain = null;
    }
    if (weather === "rain") {
      this.rain = rainLayer(this.ctx, this.bus.ambience, this.noise, exterior);
      this.rain.gain.gain.setTargetAtTime(this.rain.level, t, 0.8);
    }
  }

  // 대사가 나오는 동안 음악을 약 5dB 낮춘다(빠르게 내리고 천천히 올린다).
  duck(active: boolean) {
    if (!this.ctx || !this.bus) return;
    const t = this.ctx.currentTime;
    this.bus.musicDuck.gain.setTargetAtTime(active ? 0.56 : 1, t, active ? 0.05 : 0.35);
  }

  // 대사 음성(WAV 바이트)을 재생한다. 새 대사가 오면 이전 음성은 짧게 줄이고 멈춘다.
  // 재생이 끝나면 resolve, 다른 음성에 밀려나도 resolve 한다.
  async decode(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      return await this.ctx.decodeAudioData(bytes.slice(0));
    } catch {
      return null;
    }
  }

  playSpeech(buf: AudioBuffer): Promise<void> {
    this.stopSpeech();
    if (!this.ctx || !this.bus) return Promise.resolve();
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const env = ctx.createGain();
    src.buffer = buf;
    src.connect(env).connect(this.bus.speech);
    this.speechSrc = src;
    this.duck(true);
    return new Promise((resolve) => {
      src.onended = () => {
        env.disconnect();
        if (this.speechSrc === src) {
          this.speechSrc = null;
          this.duck(false);
        }
        resolve();
      };
      src.start();
    });
  }

  stopSpeech() {
    const src = this.speechSrc;
    if (!src || !this.ctx) return;
    this.speechSrc = null;
    try {
      src.stop(this.ctx.currentTime + 0.04);
    } catch {
      // 이미 멈춘 소스
    }
    this.duck(false);
  }

  get speaking() {
    return !!this.speechSrc;
  }

  blip() {
    if (!this.ctx || !this.bus || this.speechSrc) return;
    const t = this.ctx.currentTime;
    if (t - this.lastBlip < 0.075) return;
    this.lastBlip = t;
    tone(this.ctx, this.bus.voice, 520 + Math.random() * 90, t, 0.04, 0.025, "triangle");
  }

  sfx(name: string) {
    if (this.ctx && this.bus && this.noise) playSfx(this.ctx, this.bus.sfx, this.noise, name);
  }

  ui(sound: string) {
    if (this.ctx && this.bus) playUi(this.ctx, this.bus.ui, sound);
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    void this.ctx?.close();
  }
}

export const audio = new AudioEngine();

// ── 측정 (audio-design 스킬 8단계) ───────────────────────────
// 기본 볼륨으로 음악·빗소리·효과음을 오프라인 렌더링해 최대 피크와 RMS(dBFS)를 잰다.
// LUFS 측정기는 아니지만, 클리핑 여부와 대략의 음량을 확인할 수 있다.
export async function meter(seconds = 20, mood = "rain", volumes?: Volumes) {
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, rate * seconds, rate);
  const bus = buildBuses(ctx);
  applyVolumes(ctx, bus, volumes ?? { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.7, ui: 0.6, voice: 0.5, speech: 0.9 });
  const noise = noiseBuffer(ctx);
  const rain = rainLayer(ctx, bus.ambience, noise, true);
  rain.gain.gain.value = rain.level;
  const g = ctx.createGain();
  g.gain.value = MOODS[mood].level;
  g.connect(bus.music);
  scheduleMusic(ctx, g, MOODS[mood], 0, 0, seconds - 3, mood.length);
  playSfx(ctx, bus.sfx, noise, "door_bell", 2);
  playSfx(ctx, bus.sfx, noise, "thud", 6);
  playUi(ctx, bus.ui, "confirm", 8);
  const buf = await ctx.startRendering();
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      sum += d[i] * d[i];
      n++;
    }
  }
  const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
  return { peakDb: db(peak), rmsDb: db(Math.sqrt(sum / n)) };
}
