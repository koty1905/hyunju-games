import { z } from "zod";
import {
  CHARACTER_IDS,
  CharacterId,
  DialogueTurn,
  Emotion,
  Expression,
  Gesture,
  Relationship,
} from "../shared/schema";
import { EPISODES, START_CLOCK } from "../data/world";
import { createRelationship } from "./relationship";

// 저장 형식 버전. 형식을 바꾸면 올리고 saveMigration.ts에 이전 함수를 더한다.
// v2: episodeId 추가
export const SAVE_VERSION = 2;

export const Camera = z.enum(["wide", "medium", "close", "closeup", "pan"]);
export type Camera = z.infer<typeof Camera>;

export const Presentation = z.object({
  background: z.string(),
  timeOfDay: z.enum(["morning", "afternoon", "evening", "night"]),
  weather: z.enum(["clear", "rain", "cloudy", "snow"]),
  character: CharacterId.nullable(),
  expression: Expression,
  gesture: Gesture,
  // 같은 동작을 다시 재생하기 위한 일련번호
  gestureSeq: z.number(),
  emotion: Emotion,
  camera: Camera,
  transition: z.enum(["fade", "dip", "none"]),
  // 연출 명령: 장면 음악(분위기 이름)과 한 번 울리는 효과음. 소리를 내는 일은 클라이언트가 맡는다.
  music: z.string().nullable().default(null),
  sfx: z.string().nullable().default(null),
  sfxSeq: z.number().default(0),
});
export type Presentation = z.infer<typeof Presentation>;

export const GameState = z.object({
  version: z.literal(SAVE_VERSION),
  player: z.object({ name: z.string(), job: z.string() }),
  clock: z.object({
    day: z.number(),
    weekday: z.number(),
    hour: z.number(),
    season: z.enum(["spring", "summer", "autumn", "winter"]),
    weather: z.enum(["clear", "rain", "cloudy", "snow"]),
  }),
  scenarioId: z.string(),
  episodeId: z.string(),
  nodeId: z.string(),
  // 자유 대화 구간의 진행 상황
  freeTalk: z.object({ nodeId: z.string(), turns: z.number(), ended: z.boolean() }).nullable(),
  // 인물의 반응을 보여 준 뒤 다음 클릭에 처리할 일 (자유 입력 뒤의 시나리오 이동, 대화 중단 등)
  pending: z
    .object({ kind: z.enum(["goto", "abort", "end_free"]), nodeId: z.string().optional() })
    .nullable(),
  relationships: z.record(z.string(), Relationship),
  log: z.array(DialogueTurn),
  presentation: Presentation,
  flags: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])),
  album: z.array(z.string()),
  endingsSeen: z.array(z.string()),
  ending: z.string().nullable(),
  // 장면 단위로 쓰는 문맥 태그 (예: misunderstanding)
  sceneTags: z.array(z.string()),
  createdAt: z.number(),
  updatedAt: z.number(),
  playTimeMs: z.number(),
  // 개발자 모드용 최근 판정 기록
  debug: z.array(z.string()),
});
export type GameState = z.infer<typeof GameState>;

export function createGame(player: { name: string; job: string }, scenarioId: string, startNode: string, now = Date.now()): GameState {
  const relationships: Record<string, Relationship> = {};
  for (const id of CHARACTER_IDS) relationships[id] = createRelationship(id);
  return {
    version: SAVE_VERSION,
    player,
    clock: { ...START_CLOCK },
    scenarioId,
    episodeId: EPISODES.find((e) => e.scenarioId === scenarioId)?.id ?? scenarioId,
    nodeId: startNode,
    freeTalk: null,
    pending: null,
    relationships,
    log: [],
    presentation: {
      background: "street_rain",
      timeOfDay: "evening",
      weather: "rain",
      character: null,
      expression: "neutral",
      gesture: "idle",
      gestureSeq: 0,
      emotion: "calm",
      camera: "wide",
      transition: "fade",
      music: null,
      sfx: null,
      sfxSeq: 0,
    },
    flags: {},
    album: [],
    endingsSeen: [],
    ending: null,
    sceneTags: [],
    createdAt: now,
    updatedAt: now,
    playTimeMs: 0,
    debug: [],
  };
}

export function rel(state: GameState, id: CharacterId): Relationship {
  return state.relationships[id];
}

// 백로그(지난 대화)는 최근 200줄까지 남긴다 (visual-novel 스킬의 권장 범위 100~200줄)
export const SHORT_TERM_LIMIT = 200;
