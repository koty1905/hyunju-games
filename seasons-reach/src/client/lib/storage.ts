// IndexedDB 저장소. 저장 데이터와 대화 로그는 이 브라우저 안에만 남는다.
// save-systems 스킬에 따라: 쓰기 전에 이전 저장을 백업 칸에 남기고, 읽을 때는 버전 이전과 검증을 거치며,
// 본 저장이 깨졌으면 백업을 읽고 그 사실을 알린다.
import { openDB, type IDBPDatabase } from "idb";
import type { GameState, Presentation } from "../../engine/state";
import { CorruptSaveError, migrateSave, NewerSaveError } from "../../engine/saveMigration";

export type SlotId = "auto" | "quick" | "1" | "2" | "3" | "4" | "5" | "6";
export const MANUAL_SLOTS: SlotId[] = ["1", "2", "3", "4", "5", "6"];
export const SLOT_IDS: SlotId[] = ["auto", "quick", ...MANUAL_SLOTS];
export const SLOT_LABEL: Record<SlotId, string> = { auto: "자동", quick: "퀵", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6" };

export interface SaveMeta {
  slot: SlotId;
  savedAt: number;
  playerName: string;
  title: string;
  snippet: string;
  // 저장 칸 썸네일: 화면을 캡처하지 않고 장면 구성(배경, 인물, 표정, 시간대)으로 다시 그린다
  thumb: Pick<Presentation, "background" | "character" | "expression" | "timeOfDay">;
}

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  ui: number;
  voice: number;
  speech: number;
}

export interface Settings {
  textSpeed: number; // 초당 글자 수, 0이면 즉시
  autoDelay: number; // 자동 진행 대기(ms)
  textScale: number; // 글자 크기 배율 1~2
  skipUnseen: boolean; // false면 읽은 문장만 건너뛴다
  aiEnabled: boolean;
  voiceEnabled: boolean; // Gemini TTS 대사 음성 (서버에 GEMINI_API_KEY가 있고 암호가 맞을 때만 동작)
  devMode: boolean;
  shake: number; // 화면 흔들림 세기 0~1
  reduceFlash: boolean;
  reduceMotion: boolean;
  volumes: Volumes;
}

export const DEFAULT_SETTINGS: Settings = {
  textSpeed: 45,
  autoDelay: 1600,
  textScale: 1,
  skipUnseen: false,
  aiEnabled: true,
  voiceEnabled: true,
  devMode: false,
  shake: 0.7,
  reduceFlash: false,
  reduceMotion: false,
  volumes: { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.7, ui: 0.6, voice: 0.5, speech: 0.9 },
};

export interface Global {
  endingsSeen: string[];
  // 모든 저장 칸이 함께 쓰는 읽은 문장 ID (읽은 문장만 건너뛰기)
  seenLines: string[];
  album: string[];
}

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  dbp ??= openDB("seasons-reach", 1, {
    upgrade(d) {
      d.createObjectStore("saves");
      d.createObjectStore("meta");
    },
  });
  return dbp;
}

const backupKey = (slot: SlotId) => `${slot}.bak`;

export function metaFor(slot: SlotId, state: GameState): SaveMeta {
  const last = [...state.log].reverse().find((t) => t.speaker !== "player");
  const p = state.presentation;
  return {
    slot,
    savedAt: Date.now(),
    playerName: state.player.name,
    title: String(state.flags.__title ?? "봄 · 1화"),
    snippet: (last?.text ?? "").slice(0, 60),
    thumb: { background: p.background, character: p.character, expression: p.expression, timeOfDay: p.timeOfDay },
  };
}

// 한 트랜잭션 안에서 이전 저장을 백업 칸으로 옮기고 새 저장을 쓴다. 트랜잭션이 실패하면 둘 다 바뀌지 않는다.
export async function saveGame(slot: SlotId, state: GameState): Promise<SaveMeta> {
  const meta = metaFor(slot, state);
  const d = await db();
  const tx = d.transaction("saves", "readwrite");
  const prev = await tx.store.get(slot);
  if (prev) await tx.store.put(prev, backupKey(slot));
  await tx.store.put({ meta, state }, slot);
  await tx.done;
  return meta;
}

export { CorruptSaveError, NewerSaveError };

export interface Loaded {
  state: GameState;
  fromBackup: boolean;
}

export async function loadGame(slot: SlotId): Promise<Loaded | null> {
  const d = await db();
  const main = await d.get("saves", slot);
  const bak = await d.get("saves", backupKey(slot));
  if (!main && !bak) return null;
  try {
    if (!main) throw new CorruptSaveError("저장이 없습니다");
    return { state: migrateSave(main.state), fromBackup: false };
  } catch (err) {
    // 더 새 버전의 저장은 백업으로 대신하지 않고 그대로 거부한다
    if (err instanceof NewerSaveError || !bak) throw err;
    return { state: migrateSave(bak.state), fromBackup: true };
  }
}

export async function listSaves(): Promise<Partial<Record<SlotId, SaveMeta>>> {
  const d = await db();
  const out: Partial<Record<SlotId, SaveMeta>> = {};
  for (const slot of SLOT_IDS) {
    const rec = await d.get("saves", slot);
    if (rec?.meta) out[slot] = { thumb: { background: "bookstore_evening", character: null, expression: "neutral", timeOfDay: "evening" }, ...rec.meta };
  }
  return out;
}

export async function deleteSave(slot: SlotId) {
  const d = await db();
  await d.delete("saves", slot);
  await d.delete("saves", backupKey(slot));
}

export async function loadSettings(): Promise<Settings> {
  const s = await (await db()).get("meta", "settings");
  return { ...DEFAULT_SETTINGS, ...(s ?? {}), volumes: { ...DEFAULT_SETTINGS.volumes, ...(s?.volumes ?? {}) } };
}

export async function storeSettings(s: Settings) {
  await (await db()).put("meta", s, "settings");
}

export async function loadGlobal(): Promise<Global> {
  const g = await (await db()).get("meta", "global");
  return { endingsSeen: [], album: [], seenLines: [], ...(g ?? {}) };
}

export async function storeGlobal(g: Global) {
  await (await db()).put("meta", g, "global");
}

export async function wipeAll() {
  const d = await db();
  await d.clear("saves");
  await d.clear("meta");
}
