// 게임 전체가 공유하는 데이터 모델. 클라이언트, 서버, 테스트가 같은 Zod 스키마를 쓴다.
import { z } from "zod";

export const CHARACTER_IDS = ["seoyeon", "jiwoo", "harin", "doyoon"] as const;
export const CharacterId = z.enum(CHARACTER_IDS);
export type CharacterId = z.infer<typeof CharacterId>;

export const EXPRESSIONS = [
  "neutral",
  "happy",
  "shy",
  "surprised",
  "worried",
  "sad",
  "angry",
  "affectionate",
] as const;
export const Expression = z.enum(EXPRESSIONS);
export type Expression = z.infer<typeof Expression>;

export const GESTURES = [
  "idle",
  "nod",
  "tilt_head",
  "look_away",
  "lean_in",
  "step_back",
  "small_laugh",
  "sigh",
  "fidget",
] as const;
export const Gesture = z.enum(GESTURES);
export type Gesture = z.infer<typeof Gesture>;

export const EMOTIONS = [
  "calm",
  "curious",
  "amused",
  "pleased",
  "flustered",
  "guarded",
  "uneasy",
  "hurt",
  "annoyed",
  "warm",
  "moved",
] as const;
export const Emotion = z.enum(EMOTIONS);
export type Emotion = z.infer<typeof Emotion>;

export const STAT_KEYS = ["attraction", "trust", "intimacy", "excitement", "conflict"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const Stats = z.object({
  attraction: z.number().min(0).max(100),
  trust: z.number().min(0).max(100),
  intimacy: z.number().min(0).max(100),
  excitement: z.number().min(0).max(100),
  conflict: z.number().min(0).max(100),
});
export type Stats = z.infer<typeof Stats>;

export const RELATIONSHIP_STAGES = ["stranger", "acquaintance", "friendly", "close", "romantic"] as const;
export const RelationshipStage = z.enum(RELATIONSHIP_STAGES);
export type RelationshipStage = z.infer<typeof RelationshipStage>;

export const MemoryTier = z.enum(["mid", "long"]);
export type MemoryTier = z.infer<typeof MemoryTier>;

export const Memory = z.object({
  id: z.string(),
  characterId: CharacterId,
  content: z.string(),
  importance: z.number().int().min(1).max(10),
  emotionalValence: z.number().min(-1).max(1),
  timestamp: z.number(),
  sourceEventId: z.string(),
  recallConditions: z.array(z.string()),
  tier: MemoryTier,
  // 같은 사건이 다시 들어오면 새로 만들지 않고 횟수만 올린다.
  occurrences: z.number().int().min(1).default(1),
});
export type Memory = z.infer<typeof Memory>;

export const Promise_ = z.object({
  id: z.string(),
  characterId: CharacterId,
  content: z.string(),
  dueEpisode: z.string().optional(),
  status: z.enum(["pending", "kept", "broken", "cancelled_with_notice"]),
  madeAt: z.number(),
});
export type PromiseRecord = z.infer<typeof Promise_>;

export const Conflict = z.object({
  id: z.string(),
  characterId: CharacterId,
  description: z.string(),
  severity: z.number().min(1).max(10),
  openedAt: z.number(),
  resolved: z.boolean(),
});
export type ConflictRecord = z.infer<typeof Conflict>;

export const KnownFact = z.object({
  key: z.string(),
  value: z.string(),
  // 누가 말한 사실인가: player(플레이어가 직접 말함) 또는 scenario(시나리오에서 공개됨)
  source: z.enum(["player", "scenario"]),
  learnedAt: z.number(),
});
export type KnownFact = z.infer<typeof KnownFact>;

export const Relationship = z.object({
  characterId: CharacterId,
  stats: Stats,
  relationshipStage: RelationshipStage,
  sharedMemories: z.array(Memory),
  unresolvedConflicts: z.array(Conflict),
  promises: z.array(Promise_),
  // 이 인물이 플레이어에 대해 알고 있는 사실
  knownFacts: z.array(KnownFact),
  // 이 인물이 플레이어에게 그은 선
  boundaries: z.array(z.string()),
  storyFlags: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])),
  // 반복 행동의 효과를 줄이기 위한 행동 횟수
  actCounts: z.record(z.string(), z.number()),
  // 관계 기록 화면에 남기는 태도 변화 일지
  journal: z.array(z.object({ at: z.number(), text: z.string() })),
});
export type Relationship = z.infer<typeof Relationship>;

export const DialogueTurn = z.object({
  speaker: z.enum(["player", "character", "narration"]),
  characterId: CharacterId.optional(),
  text: z.string(),
  expression: Expression.optional(),
  at: z.number(),
});
export type DialogueTurn = z.infer<typeof DialogueTurn>;

// ── AI 응답 구조 ──────────────────────────────────────────────
// 모델 출력은 신뢰할 수 없는 제안이다. 이 스키마는 "형식"만 검사하고,
// 허용 범위 검사는 engine/validator.ts가 따로 한다.
export const MemoryCandidate = z.object({
  content: z.string(),
  importance: z.number(),
  emotionalValence: z.number(),
  // 플레이어 발화에서 그대로 인용한 근거. 근거가 없으면 기억으로 받아들이지 않는다.
  evidence: z.string(),
  tags: z.array(z.string()),
});
export type MemoryCandidate = z.infer<typeof MemoryCandidate>;

export const RelationshipChangeProposal = z.object({
  attraction: z.number(),
  trust: z.number(),
  intimacy: z.number(),
  excitement: z.number(),
  conflict: z.number(),
  reason: z.string(),
});
export type RelationshipChangeProposal = z.infer<typeof RelationshipChangeProposal>;

export const AIResponse = z.object({
  dialogue: z.string(),
  expression: z.string(),
  gesture: z.string(),
  emotion: z.string(),
  memoryCandidates: z.array(MemoryCandidate),
  relationshipChangeProposal: RelationshipChangeProposal,
  eventSuggestion: z.string().nullable(),
});
export type AIResponse = z.infer<typeof AIResponse>;

// 모델에게 보내는 JSON 스키마 (structured outputs). 숫자 범위 제약은 API가 지원하지 않으므로 검증기에서 처리한다.
export const AI_RESPONSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "dialogue",
    "expression",
    "gesture",
    "emotion",
    "memoryCandidates",
    "relationshipChangeProposal",
    "eventSuggestion",
  ],
  properties: {
    dialogue: { type: "string", description: "인물이 실제로 말하는 대사. 지문이나 괄호 설명 없이 말만 쓴다." },
    expression: { type: "string", enum: [...EXPRESSIONS] },
    gesture: { type: "string", enum: [...GESTURES] },
    emotion: { type: "string", enum: [...EMOTIONS] },
    memoryCandidates: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["content", "importance", "emotionalValence", "evidence", "tags"],
        properties: {
          content: { type: "string" },
          importance: { type: "integer", description: "1~10" },
          emotionalValence: { type: "number", description: "-1~1" },
          evidence: { type: "string", description: "플레이어의 이번 발화에서 그대로 옮긴 구절" },
          tags: { type: "array", items: { type: "string" } },
        },
      },
    },
    relationshipChangeProposal: {
      type: "object",
      additionalProperties: false,
      required: ["attraction", "trust", "intimacy", "excitement", "conflict", "reason"],
      properties: {
        attraction: { type: "integer", description: "-3~3" },
        trust: { type: "integer", description: "-3~3" },
        intimacy: { type: "integer", description: "-3~3" },
        excitement: { type: "integer", description: "-3~3" },
        conflict: { type: "integer", description: "-3~3" },
        reason: { type: "string" },
      },
    },
    eventSuggestion: { type: ["string", "null"] },
  },
} as const;

// ── 클라이언트 → 서버 대화 요청 ─────────────────────────────────
// 외부 AI로 보내는 맥락은 이것이 전부다. 저장 데이터 전체를 보내지 않는다.
export const DialogueRequest = z.object({
  characterId: CharacterId,
  playerName: z.string().max(20),
  playerText: z.string().min(1).max(300),
  scene: z.object({
    id: z.string().max(60),
    locationId: z.string().max(40),
    timeOfDay: z.string().max(20),
    weather: z.string().max(20),
    situation: z.string().max(400),
    // 이 구간에서 인물이 제안할 수 있는 작은 사건들 (시나리오가 정한 화이트리스트)
    allowedEvents: z.array(z.string().max(40)).max(8),
  }),
  relationship: z.object({
    stage: RelationshipStage,
    // 수치 대신 태도 서술만 보낸다
    attitude: z.string().max(300),
    emotion: Emotion,
  }),
  memories: z.array(z.string().max(200)).max(6),
  promises: z.array(z.string().max(120)).max(4),
  playerFacts: z.array(z.string().max(120)).max(8),
  boundaries: z.array(z.string().max(120)).max(6),
  recentTurns: z
    .array(z.object({ speaker: z.enum(["player", "character", "narration"]), text: z.string().max(400) }))
    .max(10),
  // 엔진이 결정적으로 판별한 플레이어 의도. 모델이 맥락을 오해하지 않도록 함께 보낸다.
  detectedIntents: z.array(z.string().max(30)).max(8),
});
export type DialogueRequest = z.infer<typeof DialogueRequest>;

export const ValidatedAIResponse = z.object({
  dialogue: z.string(),
  expression: Expression,
  gesture: Gesture,
  emotion: Emotion,
  memoryCandidates: z.array(MemoryCandidate),
  relationshipChangeProposal: RelationshipChangeProposal,
  eventSuggestion: z.string().nullable(),
  // 검증기가 고치거나 버린 항목. 개발자 모드에서 확인한다.
  corrections: z.array(z.string()),
});
export type ValidatedAIResponse = z.infer<typeof ValidatedAIResponse>;

export const DialogueResponse = z.object({
  ok: z.boolean(),
  provider: z.string(),
  response: ValidatedAIResponse.optional(),
  error: z.string().optional(),
  retryable: z.boolean().optional(),
  // bad_code: 게임 암호가 없거나 틀림
  code: z.string().optional(),
});
export type DialogueResponse = z.infer<typeof DialogueResponse>;
